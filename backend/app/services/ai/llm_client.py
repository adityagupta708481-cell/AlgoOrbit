import json
import re
from dataclasses import dataclass

import httpx
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.logging import get_logger
from app.models.ai import InferenceMode
from app.schemas.ai import ActionPlanTask, WeakAreaItem
from app.services.ai.embeddings import (
    EmbeddingService,
    calibrate_semantic_score,
    cosine_similarity,
)

logger = get_logger("app.services.ai.llm_client")

LLM_TIMEOUT_SECONDS = 8.0


class _LlmActionPlanPayload(BaseModel):
    tasks: list[ActionPlanTask] = Field(..., min_length=1, max_length=14)


class _LlmInterviewPayload(BaseModel):
    relevance_score: float = Field(..., ge=0.0, le=100.0)
    matched_concepts: list[str] = Field(default_factory=list)
    missing_concepts: list[str] = Field(default_factory=list)
    feedback_summary: str = Field(..., min_length=10)


@dataclass(slots=True)
class InterviewGradingResult:
    relevance_score: float
    matched_concepts: list[str]
    missing_concepts: list[str]
    feedback_summary: str
    inference_mode: InferenceMode


def _extract_json_block(raw_text: str) -> str:
    """Strip optional Markdown code fences around a JSON object."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fence_match:
        return fence_match.group(1)
    return cleaned


async def _call_configured_llm(system_prompt: str, user_prompt: str) -> str | None:
    """Invoke the configured LLM provider with a strict 8-second timeout."""
    provider = settings.LLM_PROVIDER
    if provider == "none":
        return None
    if provider != "ollama" and not settings.LLM_API_KEY.strip():
        return None

    timeout = httpx.Timeout(connect=3.0, read=LLM_TIMEOUT_SECONDS, write=5.0, pool=3.0)
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if provider in ("openai", "groq"):
                base_url = (
                    "https://api.openai.com/v1/chat/completions"
                    if provider == "openai"
                    else "https://api.groq.com/openai/v1/chat/completions"
                )
                model = settings.LLM_MODEL or (
                    "gpt-4o-mini" if provider == "openai" else "llama-3.1-8b-instant"
                )
                resp = await client.post(
                    base_url,
                    headers={
                        "Authorization": f"Bearer {settings.LLM_API_KEY.strip()}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model,
                        "response_format": {"type": "json_object"},
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                        "temperature": 0.2,
                    },
                )
                resp.raise_for_status()
                return str(resp.json()["choices"][0]["message"]["content"])

            if provider == "gemini":
                model = settings.LLM_MODEL or "gemini-2.0-flash"
                url = (
                    f"https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{model}:generateContent"
                )
                resp = await client.post(
                    url,
                    params={"key": settings.LLM_API_KEY.strip()},
                    json={
                        "contents": [{"parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}]}],
                        "generationConfig": {"responseMimeType": "application/json"},
                    },
                )
                resp.raise_for_status()
                return str(resp.json()["candidates"][0]["content"]["parts"][0]["text"])

            if provider == "ollama":
                model = settings.LLM_MODEL or "llama3.2"
                resp = await client.post(
                    "http://localhost:11434/api/chat",
                    json={
                        "model": model,
                        "format": "json",
                        "stream": False,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                    },
                )
                resp.raise_for_status()
                return str(resp.json()["message"]["content"])
    except Exception as exc:
        logger.warning("llm_provider_call_failed", provider=provider, error=str(exc))
        return None
    return None


def _build_deterministic_action_plan(
    weak_areas: list[WeakAreaItem],
    target_tier: str | None,
) -> list[ActionPlanTask]:
    """Generate a structured 7-day checkable placement study plan offline."""
    topics = [w.topic for w in weak_areas] or [
        "Dynamic Programming",
        "Graphs",
        "Trees",
        "Arrays & Hashing",
        "Binary Search",
    ]
    tier_label = (target_tier or "mid_tier").replace("_", " ").title()
    templates = [
        (1, "Practice 3 medium problems + timed review", 60, "coding_practice"),
        (2, "Deep-dive core patterns & edge cases", 50, "concept_review"),
        (3, "Solve 2 medium + 1 hard timed problem", 75, "coding_practice"),
        (4, "Revise CS Fundamentals (DBMS/OS) + notes", 45, "cs_revision"),
        (5, "Timed mixed problem set & complexity audit", 60, "coding_practice"),
        (6, f"Mock interview drill tailored for {tier_label}", 45, "mock_interview"),
        (7, "Spaced repetition review & weekly readiness re-eval", 40, "revision_queue"),
    ]
    tasks: list[ActionPlanTask] = []
    for idx, (day, action, minutes, res_type) in enumerate(templates):
        topic = topics[idx % len(topics)]
        tasks.append(
            ActionPlanTask(
                task_id=f"day-{day}-task-1",
                day=day,
                topic=topic,
                title=f"{topic}: {action}",
                estimated_minutes=minutes,
                resource_type=res_type,
                completed=False,
            )
        )
    return tasks


async def generate_action_plan(
    *,
    weak_areas: list[WeakAreaItem],
    target_tier: str | None,
    overall_score: float,
    base_inference_mode: InferenceMode,
) -> tuple[list[ActionPlanTask], InferenceMode]:
    """Generate a 7-day checkable action plan with LLM -> deterministic fallback."""
    system_prompt = (
        "You are a technical placement coach. Return strict JSON matching "
        '{"tasks": [{"task_id": "day-1-task-1", "day": 1, "topic": "...", '
        '"title": "...", "estimated_minutes": 45, "resource_type": "coding_practice", '
        '"completed": false}]} with 7 daily tasks.'
    )
    user_prompt = json.dumps(
        {
            "overall_score": overall_score,
            "target_tier": target_tier or "mid_tier",
            "weak_areas": [w.model_dump() for w in weak_areas[:5]],
        }
    )

    raw_llm = await _call_configured_llm(system_prompt, user_prompt)
    if raw_llm is not None:
        try:
            parsed = _LlmActionPlanPayload.model_validate_json(_extract_json_block(raw_llm))
            return parsed.tasks, InferenceMode.HYBRID_LLM
        except Exception as exc:
            logger.warning("llm_action_plan_validation_failed", error=str(exc))

    return _build_deterministic_action_plan(weak_areas, target_tier), base_inference_mode


async def evaluate_interview_answer(
    *,
    question_text: str,
    user_answer: str,
    model_answer: str | None,
    rubric_keywords: list[str],
    embedding_service: EmbeddingService,
    force_heuristic: bool = False,
) -> InterviewGradingResult:
    """Grade an interview answer via 3-tier chain: hybrid_llm -> local_onnx -> heuristic."""
    if not force_heuristic:
        system_prompt = (
            "You are a senior software engineering interviewer. Grade the candidate's answer "
            "strictly on correctness, complexity analysis, edge cases, and terminology coverage. "
            'Return strict JSON: {"relevance_score": 0-100, "matched_concepts": [...], '
            '"missing_concepts": [...], "feedback_summary": "..."}.'
        )
        user_prompt = json.dumps(
            {
                "question": question_text,
                "rubric_keywords": rubric_keywords,
                "reference_answer": model_answer or "",
                "candidate_answer": user_answer,
            }
        )
        raw_llm = await _call_configured_llm(system_prompt, user_prompt)
        if raw_llm is not None:
            try:
                parsed = _LlmInterviewPayload.model_validate_json(_extract_json_block(raw_llm))
                return InterviewGradingResult(
                    relevance_score=round(parsed.relevance_score, 2),
                    matched_concepts=parsed.matched_concepts,
                    missing_concepts=parsed.missing_concepts,
                    feedback_summary=parsed.feedback_summary,
                    inference_mode=InferenceMode.HYBRID_LLM,
                )
            except Exception as exc:
                logger.warning("llm_interview_eval_validation_failed", error=str(exc))

    answer_lower = user_answer.lower()
    matched = [kw for kw in rubric_keywords if kw.lower() in answer_lower]
    missing = [kw for kw in rubric_keywords if kw.lower() not in answer_lower]

    keyword_score = (len(matched) / len(rubric_keywords) * 100.0) if rubric_keywords else 65.0
    word_count = len(user_answer.split())
    depth_score = min(100.0, (word_count / 60.0) * 100.0)

    reference_text = model_answer or question_text
    vectors, emb_mode = await embedding_service.embed_texts(
        [user_answer, reference_text],
        force_heuristic=force_heuristic,
    )
    sim = cosine_similarity(vectors[0], vectors[1])
    semantic_score = calibrate_semantic_score(sim)

    if emb_mode == InferenceMode.LOCAL_ONNX:
        final_score = round(
            max(0.0, min(100.0, 0.50 * semantic_score + 0.35 * keyword_score + 0.15 * depth_score)),
            2,
        )
    else:
        final_score = round(
            max(0.0, min(100.0, 0.55 * keyword_score + 0.25 * semantic_score + 0.20 * depth_score)),
            2,
        )

    strengths_text = (
        f"Covered key concepts: {', '.join(matched[:4])}."
        if matched
        else "Demonstrated initial structure."
    )
    gaps_text = (
        f" Strengthen by explicitly addressing: {', '.join(missing[:4])}."
        if missing
        else " Strong concept coverage across all rubric points."
    )
    length_tip = (
        " Add concrete time/space complexity or a brief edge-case example."
        if word_count < 35
        else ""
    )

    return InterviewGradingResult(
        relevance_score=final_score,
        matched_concepts=matched,
        missing_concepts=missing,
        feedback_summary=f"{strengths_text}{gaps_text}{length_tip}".strip(),
        inference_mode=emb_mode,
    )
