import json
import uuid
from functools import lru_cache
from pathlib import Path
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import NotFoundError, PaymentRequiredError, ValidationDomainError
from app.models.ai import AiEvaluation, InferenceMode
from app.models.platform import DsaSource
from app.models.user import User
from app.repositories.ai_repo import AiRepository
from app.repositories.billing_repo import BillingRepository
from app.repositories.platform_repo import PlatformRepository
from app.schemas.ai import (
    ActionPlanTask,
    AiEvaluationResponse,
    AiHistoryPoint,
    CompanyBenchmarkResponse,
    CompanyMatchItem,
    CompanyMatchResponse,
    ComponentScores,
    InterviewEvalRequest,
    InterviewEvalResponse,
    InterviewQuestionItem,
    WeakAreaItem,
)
from app.services.ai.embeddings import (
    EmbeddingService,
    calibrate_semantic_score,
    get_embedding_service,
)
from app.services.ai.llm_client import evaluate_interview_answer, generate_action_plan
from app.services.ai.scoring_service import (
    classify_hireability_tier,
    compute_composite_readiness,
    compute_dsa_score,
    compute_weak_areas,
)

_INTERVIEW_BANK_PATH = (
    Path(__file__).resolve().parent.parent.parent / "data" / "interview_bank.json"
)


@lru_cache(maxsize=1)
def _load_interview_bank() -> list[dict[str, Any]]:
    with _INTERVIEW_BANK_PATH.open("r", encoding="utf-8") as fh:
        data: list[dict[str, Any]] = json.load(fh)
    return data


def _serialize_evaluation(record: AiEvaluation) -> AiEvaluationResponse:
    return AiEvaluationResponse(
        id=record.id,
        overall_score=record.overall_score,
        component_scores=ComponentScores.model_validate(record.component_scores),
        tier_classification=record.tier_classification,
        tier_probabilities=record.tier_probabilities,
        company_match_scores=record.company_match_scores,
        weak_areas=[WeakAreaItem.model_validate(w) for w in record.weak_areas],
        action_plan=[ActionPlanTask.model_validate(t) for t in record.action_plan_json],
        inference_mode=record.inference_mode,
        model_version=record.model_version,
        created_at=record.created_at,
    )


AI_EVALUATION_CREDIT_COST = 10
INTERVIEW_EVAL_CREDIT_COST = 5


class AiEvaluationService:
    """Orchestrates readiness scoring, pgvector company matching, action plans, and interviews."""

    def __init__(
        self,
        session: AsyncSession,
        *,
        embedding_service: EmbeddingService | None = None,
    ) -> None:
        self.session = session
        self.ai_repo = AiRepository(session)
        self.billing_repo = BillingRepository(session)
        self.platform_repo = PlatformRepository(session)
        self.embeddings = embedding_service or get_embedding_service()

    async def _build_student_profile_context(
        self,
        user: User,
    ) -> tuple[str, dict[str, int], list[str], float, int]:
        """Collect student DSA topics, HackerRank badges, GitHub languages, and CS mastery."""
        merged = await self.platform_repo.get_latest_dsa_snapshot(user.id, DsaSource.MERGED)
        hr_snap = await self.platform_repo.get_latest_dsa_snapshot(user.id, DsaSource.HACKERRANK)
        gh_snap = await self.platform_repo.get_latest_github_snapshot(user.id)
        cs_score, strong_cs_subjects = await self.ai_repo.get_cs_mastery_stats(user.id)

        topic_counts: dict[str, int] = (
            {k: int(v) for k, v in (merged.topic_counts or {}).items()} if merged else {}
        )
        hr_badges = (hr_snap.extra_metrics or {}).get("badges", []) if hr_snap else []
        hr_badge_names = [str(b.get("name", "")) for b in hr_badges if isinstance(b, dict)]
        gh_langs = list((gh_snap.top_languages or {}).keys()) if gh_snap else []
        recent_activity = (gh_snap.recent_commits_30d if gh_snap else 0) + (
            len(merged.recent_submissions or []) if merged else 0
        )

        top_topics = sorted(topic_counts.items(), key=lambda kv: kv[1], reverse=True)
        strong_topics = [name for name, count in top_topics if count >= 5]

        profile_parts = [
            f"Candidate targeting {user.target_tier or 'mid_tier'} software engineering roles.",
            "DSA topics practiced: "
            f"{', '.join(f'{k} ({v})' for k, v in top_topics[:12]) or 'none'}.",
            f"HackerRank skill badges: {', '.join(hr_badge_names) or 'none'}.",
            f"GitHub programming languages: {', '.join(gh_langs) or 'none'}.",
            f"CS fundamentals strong areas: {', '.join(strong_cs_subjects) or 'none'}.",
        ]
        profile_text = " ".join(profile_parts)
        return (
            profile_text,
            topic_counts,
            strong_topics + strong_cs_subjects,
            cs_score,
            recent_activity,
        )

    async def evaluate_user(
        self,
        user: User,
        *,
        target_company_slug: str | None = None,
        force_heuristic: bool = False,
    ) -> AiEvaluationResponse:
        """Run full AI readiness pipeline, debit credits atomically, and persist report."""
        balance = await self.billing_repo.get_credit_balance(user.id)
        if balance < AI_EVALUATION_CREDIT_COST:
            raise PaymentRequiredError(
                f"Insufficient AI credits. An AI Readiness evaluation requires "
                f"{AI_EVALUATION_CREDIT_COST} credits, but you have {balance}. "
                "Top up on the Billing page to continue.",
                extra={
                    "required_credits": AI_EVALUATION_CREDIT_COST,
                    "credit_balance": balance,
                },
            )
        merged = await self.platform_repo.get_latest_dsa_snapshot(user.id, DsaSource.MERGED)
        hr_snap = await self.platform_repo.get_latest_dsa_snapshot(user.id, DsaSource.HACKERRANK)
        hr_badges_count = len((hr_snap.extra_metrics or {}).get("badges", [])) if hr_snap else 0

        (
            profile_text,
            topic_counts,
            _strengths,
            cs_score,
            recent_activity,
        ) = await self._build_student_profile_context(user)

        aptitude_score = await self.ai_repo.get_aptitude_average(user.id)
        interview_score = await self.ai_repo.get_interview_average(user.id)

        dsa_score = compute_dsa_score(
            easy_solved=merged.easy_solved if merged else 0,
            medium_solved=merged.medium_solved if merged else 0,
            hard_solved=merged.hard_solved if merged else 0,
            total_solved=merged.total_solved if merged else 0,
            peak_contest_rating=(merged.max_rating or merged.contest_rating if merged else None),
            hackerrank_badges_count=hr_badges_count,
            recent_30d_activity=recent_activity,
            target_tier=user.target_tier,
        )

        vectors, emb_mode = await self.embeddings.embed_texts(
            [profile_text],
            force_heuristic=force_heuristic,
        )
        profile_vec = vectors[0]

        ranked_companies = await self.ai_repo.rank_companies_by_pgvector(profile_vec)
        company_match_scores: dict[str, float] = {}
        focus_topics: list[str] = []

        for bench, raw_sim in ranked_companies:
            score = calibrate_semantic_score(raw_sim)
            company_match_scores[bench.slug] = score
            if target_company_slug and bench.slug == target_company_slug:
                focus_topics = list(bench.focus_topics or [])

        if target_company_slug and target_company_slug in company_match_scores:
            semantic_score = company_match_scores[target_company_slug]
        elif company_match_scores:
            top_three = sorted(company_match_scores.values(), reverse=True)[:3]
            semantic_score = round(sum(top_three) / len(top_three), 2)
        else:
            semantic_score = 0.0

        components = ComponentScores(
            dsa=dsa_score,
            semantic=semantic_score,
            cs=cs_score,
            aptitude=aptitude_score,
            interview=interview_score,
        )
        overall_score = compute_composite_readiness(components)
        tier_label, tier_probs = classify_hireability_tier(
            overall_score=overall_score,
            dsa_score=dsa_score,
            semantic_score=semantic_score,
        )
        weak_areas = compute_weak_areas(
            topic_counts=topic_counts,
            focus_topics=focus_topics,
        )

        action_plan, final_mode = await generate_action_plan(
            weak_areas=weak_areas,
            target_tier=user.target_tier,
            overall_score=overall_score,
            base_inference_mode=emb_mode,
        )
        if force_heuristic:
            final_mode = InferenceMode.HEURISTIC_FALLBACK

        model_version = (
            f"{settings.EMBEDDING_MODEL}+{settings.LLM_PROVIDER}"
            if final_mode == InferenceMode.HYBRID_LLM
            else f"{settings.EMBEDDING_MODEL}:{final_mode.value}"
        )

        record = await self.ai_repo.create_evaluation(
            user_id=user.id,
            overall_score=overall_score,
            component_scores=components.model_dump(),
            tier_classification=tier_label,
            tier_probabilities=tier_probs,
            company_match_scores=company_match_scores,
            weak_areas=[w.model_dump() for w in weak_areas],
            action_plan_json=[t.model_dump() for t in action_plan],
            inference_mode=final_mode,
            model_version=model_version,
        )
        await self.billing_repo.consume_credits(
            user.id,
            cost=AI_EVALUATION_CREDIT_COST,
            reason="ai_readiness_evaluation",
            idempotency_key=f"ai_eval_{record.id}",
        )
        await self.session.commit()
        return _serialize_evaluation(record)

    async def get_latest_report(self, user_id: uuid.UUID) -> AiEvaluationResponse:
        record = await self.ai_repo.get_latest_evaluation(user_id)
        if record is None:
            raise NotFoundError("No AI readiness evaluation found yet. Run an evaluation first.")
        return _serialize_evaluation(record)

    async def get_history(self, user_id: uuid.UUID) -> list[AiHistoryPoint]:
        records = await self.ai_repo.list_evaluation_history(user_id)
        return [
            AiHistoryPoint(
                id=r.id,
                overall_score=r.overall_score,
                tier_classification=r.tier_classification,
                inference_mode=r.inference_mode,
                created_at=r.created_at,
            )
            for r in records
        ]

    async def toggle_action_plan_task(
        self,
        *,
        user_id: uuid.UUID,
        eval_id: uuid.UUID,
        task_id: str,
        completed: bool,
    ) -> AiEvaluationResponse:
        record = await self.ai_repo.get_evaluation_by_id(user_id, eval_id)
        if record is None:
            raise NotFoundError("AI evaluation not found.")

        updated_tasks: list[dict[str, Any]] = []
        found = False
        for raw_task in record.action_plan_json or []:
            task_copy = dict(raw_task)
            if task_copy.get("task_id") == task_id:
                task_copy["completed"] = completed
                found = True
            updated_tasks.append(task_copy)

        if not found:
            raise NotFoundError(f"Action plan task '{task_id}' not found.")

        record.action_plan_json = updated_tasks
        await self.session.commit()
        await self.session.refresh(record)
        return _serialize_evaluation(record)

    async def list_companies(self) -> list[CompanyBenchmarkResponse]:
        records = await self.ai_repo.list_company_benchmarks()
        return [CompanyBenchmarkResponse.model_validate(r) for r in records]

    async def match_companies(
        self,
        user: User,
        *,
        company_slug: str | None = None,
        force_heuristic: bool = False,
    ) -> CompanyMatchResponse:
        (
            profile_text,
            topic_counts,
            strong_areas,
            _cs_score,
            _recent,
        ) = await self._build_student_profile_context(user)

        vectors, mode = await self.embeddings.embed_texts(
            [profile_text],
            force_heuristic=force_heuristic,
        )
        ranked = await self.ai_repo.rank_companies_by_pgvector(
            vectors[0],
            company_slug=company_slug,
        )
        if company_slug and not ranked:
            raise NotFoundError(f"Company benchmark '{company_slug}' not found.")

        strong_set = {s.lower() for s in strong_areas}
        matches: list[CompanyMatchItem] = []
        for bench, raw_sim in ranked:
            focus = list(bench.focus_topics or [])
            matched_strengths = [
                topic
                for topic in focus
                if topic.lower() in strong_set or topic_counts.get(topic, 0) >= 5
            ]
            missing_gaps = [topic for topic in focus if topic not in matched_strengths]
            matches.append(
                CompanyMatchItem(
                    slug=bench.slug,
                    name=bench.name,
                    tier=bench.tier,
                    min_readiness=bench.min_readiness,
                    match_score=calibrate_semantic_score(raw_sim),
                    matched_strengths=matched_strengths,
                    missing_gaps=missing_gaps,
                    focus_topics=focus,
                )
            )
        return CompanyMatchResponse(inference_mode=mode, matches=matches)

    def list_interview_questions(
        self,
        *,
        category: str | None = None,
    ) -> list[InterviewQuestionItem]:
        bank = _load_interview_bank()
        items = [
            InterviewQuestionItem(
                id=str(q["id"]),
                category=str(q["category"]),
                difficulty=str(q["difficulty"]),
                question=str(q["question"]),
                rubric_keywords=[str(k) for k in q.get("rubric_keywords", [])],
            )
            for q in bank
            if not category or str(q["category"]).upper() == category.strip().upper()
        ]
        return items

    async def evaluate_interview(
        self,
        user: User,
        payload: InterviewEvalRequest,
        *,
        force_heuristic: bool = False,
    ) -> InterviewEvalResponse:
        balance = await self.billing_repo.get_credit_balance(user.id)
        if balance < INTERVIEW_EVAL_CREDIT_COST:
            raise PaymentRequiredError(
                f"Insufficient AI credits. Grading a mock interview answer requires "
                f"{INTERVIEW_EVAL_CREDIT_COST} credits, but you have {balance}. "
                "Top up on the Billing page to continue.",
                extra={
                    "required_credits": INTERVIEW_EVAL_CREDIT_COST,
                    "credit_balance": balance,
                },
            )
        bank_by_id = {str(q["id"]): q for q in _load_interview_bank()}
        question_entry = bank_by_id.get(payload.question_id) if payload.question_id else None

        if payload.question_id and question_entry is None:
            raise NotFoundError(f"Interview question '{payload.question_id}' not found.")

        question_text = (
            str(question_entry["question"])
            if question_entry is not None
            else (payload.question_text or "").strip()
        )
        if not question_text:
            raise ValidationDomainError(
                "Provide either a valid question_id or a custom question_text."
            )

        model_answer = str(question_entry["model_answer"]) if question_entry else None
        rubric_keywords = (
            [str(k) for k in question_entry.get("rubric_keywords", [])] if question_entry else []
        )

        grading = await evaluate_interview_answer(
            question_text=question_text,
            user_answer=payload.user_answer,
            model_answer=model_answer,
            rubric_keywords=rubric_keywords,
            embedding_service=self.embeddings,
            force_heuristic=force_heuristic,
        )

        attempt = await self.ai_repo.create_interview_attempt(
            user_id=user.id,
            question_id=payload.question_id,
            question_text=question_text,
            user_answer=payload.user_answer,
            relevance_score=grading.relevance_score,
            missing_concepts=grading.missing_concepts,
            feedback_summary=grading.feedback_summary,
            inference_mode=grading.inference_mode,
        )
        await self.billing_repo.consume_credits(
            user.id,
            cost=INTERVIEW_EVAL_CREDIT_COST,
            reason="mock_interview_evaluation",
            idempotency_key=f"interview_eval_{attempt.id}",
        )
        await self.session.commit()

        return InterviewEvalResponse(
            id=attempt.id,
            question_id=attempt.question_id,
            question_text=attempt.question_text,
            user_answer=attempt.user_answer,
            relevance_score=attempt.relevance_score,
            matched_concepts=grading.matched_concepts,
            missing_concepts=attempt.missing_concepts,
            feedback_summary=attempt.feedback_summary,
            sample_answer=model_answer,
            inference_mode=attempt.inference_mode,
            created_at=attempt.created_at,
        )
