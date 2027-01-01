import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import desc, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.academics import AptitudeAttempt, CsTopic, CsTopicStatus
from app.models.ai import AiEvaluation, CompanyBenchmark, InferenceMode, InterviewAttempt


class AiRepository:
    """Pure async data-access layer for pgvector company benchmarks, evaluations, and interviews."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def upsert_company_benchmark(
        self,
        *,
        slug: str,
        name: str,
        tier: str,
        jd_text: str,
        focus_topics: list[str],
        min_readiness: float,
        embedding: list[float],
    ) -> CompanyBenchmark:
        stmt = (
            pg_insert(CompanyBenchmark)
            .values(
                slug=slug,
                name=name,
                tier=tier,
                jd_text=jd_text,
                focus_topics=focus_topics,
                min_readiness=min_readiness,
                embedding=embedding,
            )
            .on_conflict_do_update(
                index_elements=["slug"],
                set_={
                    "name": name,
                    "tier": tier,
                    "jd_text": jd_text,
                    "focus_topics": focus_topics,
                    "min_readiness": min_readiness,
                    "embedding": embedding,
                    "updated_at": datetime.now(UTC),
                },
            )
            .returning(CompanyBenchmark)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one()

    async def list_company_benchmarks(self) -> list[CompanyBenchmark]:
        stmt = select(CompanyBenchmark).order_by(
            CompanyBenchmark.min_readiness.desc(),
            CompanyBenchmark.name.asc(),
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_company_by_slug(self, slug: str) -> CompanyBenchmark | None:
        stmt = select(CompanyBenchmark).where(CompanyBenchmark.slug == slug)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def rank_companies_by_pgvector(
        self,
        profile_embedding: list[float],
        *,
        company_slug: str | None = None,
    ) -> list[tuple[CompanyBenchmark, float]]:
        """Query PostgreSQL pgvector cosine similarity (1 - cosine_distance) ordered DESC."""
        similarity_expr = (
            1.0 - CompanyBenchmark.embedding.cosine_distance(profile_embedding)
        ).label("similarity")

        stmt = select(CompanyBenchmark, similarity_expr).where(
            CompanyBenchmark.embedding.is_not(None)
        )
        if company_slug:
            stmt = stmt.where(CompanyBenchmark.slug == company_slug)
        stmt = stmt.order_by(desc(similarity_expr))

        result = await self.session.execute(stmt)
        return [(row[0], float(row[1])) for row in result.all()]

    async def create_evaluation(
        self,
        *,
        user_id: uuid.UUID,
        overall_score: float,
        component_scores: dict[str, Any],
        tier_classification: str,
        tier_probabilities: dict[str, float],
        company_match_scores: dict[str, float],
        weak_areas: list[dict[str, Any]],
        action_plan_json: list[dict[str, Any]],
        inference_mode: InferenceMode,
        model_version: str,
    ) -> AiEvaluation:
        record = AiEvaluation(
            user_id=user_id,
            overall_score=overall_score,
            component_scores=component_scores,
            tier_classification=tier_classification,
            tier_probabilities=tier_probabilities,
            company_match_scores=company_match_scores,
            weak_areas=weak_areas,
            action_plan_json=action_plan_json,
            inference_mode=inference_mode,
            model_version=model_version,
        )
        self.session.add(record)
        await self.session.flush()
        await self.session.refresh(record)
        return record

    async def get_latest_evaluation(self, user_id: uuid.UUID) -> AiEvaluation | None:
        stmt = (
            select(AiEvaluation)
            .where(AiEvaluation.user_id == user_id)
            .order_by(desc(AiEvaluation.created_at))
            .limit(1)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_evaluation_by_id(
        self,
        user_id: uuid.UUID,
        eval_id: uuid.UUID,
    ) -> AiEvaluation | None:
        stmt = select(AiEvaluation).where(
            AiEvaluation.id == eval_id,
            AiEvaluation.user_id == user_id,
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_evaluation_history(
        self,
        user_id: uuid.UUID,
        *,
        limit: int = 30,
    ) -> list[AiEvaluation]:
        stmt = (
            select(AiEvaluation)
            .where(AiEvaluation.user_id == user_id)
            .order_by(AiEvaluation.created_at.asc())
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def create_interview_attempt(
        self,
        *,
        user_id: uuid.UUID,
        question_id: str | None,
        question_text: str,
        user_answer: str,
        relevance_score: float,
        missing_concepts: list[str],
        feedback_summary: str,
        inference_mode: InferenceMode,
    ) -> InterviewAttempt:
        attempt = InterviewAttempt(
            user_id=user_id,
            question_id=question_id,
            question_text=question_text,
            user_answer=user_answer,
            relevance_score=relevance_score,
            missing_concepts=missing_concepts,
            feedback_summary=feedback_summary,
            inference_mode=inference_mode,
        )
        self.session.add(attempt)
        await self.session.flush()
        await self.session.refresh(attempt)
        return attempt

    async def get_cs_mastery_stats(self, user_id: uuid.UUID) -> tuple[float, list[str]]:
        """Return (0..100 mastery score, mastered/revised subject list) for a user."""
        stmt = select(CsTopic).where(CsTopic.user_id == user_id)
        topics = list((await self.session.execute(stmt)).scalars().all())
        if not topics:
            return 0.0, []

        status_weights = {
            CsTopicStatus.NOT_STARTED: 0.0,
            CsTopicStatus.IN_PROGRESS: 0.35,
            CsTopicStatus.REVISED: 0.75,
            CsTopicStatus.MASTERED: 1.0,
        }
        total_points = sum(status_weights.get(t.status, 0.0) for t in topics)
        score = round((total_points / len(topics)) * 100.0, 2)
        strong_subjects = sorted(
            {
                t.subject.value
                for t in topics
                if t.status in (CsTopicStatus.REVISED, CsTopicStatus.MASTERED)
            }
        )
        return score, strong_subjects

    async def get_aptitude_average(self, user_id: uuid.UUID) -> float:
        stmt = select(func.avg(AptitudeAttempt.accuracy)).where(AptitudeAttempt.user_id == user_id)
        avg_val = (await self.session.execute(stmt)).scalar_one_or_none()
        return round(float(avg_val), 2) if avg_val is not None else 0.0

    async def get_interview_average(self, user_id: uuid.UUID) -> float:
        stmt = select(func.avg(InterviewAttempt.relevance_score)).where(
            InterviewAttempt.user_id == user_id
        )
        avg_val = (await self.session.execute(stmt)).scalar_one_or_none()
        return round(float(avg_val), 2) if avg_val is not None else 0.0
