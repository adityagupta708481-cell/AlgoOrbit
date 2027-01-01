import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.academics import AptitudeCategory, CsSubject, CsTopic, CsTopicStatus
from app.repositories.academic_repo import AcademicRepository
from app.schemas.academics import (
    AptitudeAttemptResponse,
    AptitudeCategoryAggregate,
    AptitudeStatsResponse,
    AptitudeSubmitRequest,
    CsSubjectGroupResponse,
    CsTopicResponse,
    CsTopicsOverviewResponse,
    CsTopicUpdateRequest,
)


class AcademicService:
    """Business logic for CS fundamentals mastery tracking and aptitude analytics."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = AcademicRepository(session)

    async def get_cs_topics(self, user_id: uuid.UUID) -> CsTopicsOverviewResponse:
        topics = await self.repo.list_cs_topics(user_id)
        grouped: dict[CsSubject, list[CsTopic]] = {subj: [] for subj in CsSubject}
        for topic in topics:
            grouped[topic.subject].append(topic)

        subject_groups: list[CsSubjectGroupResponse] = []
        total_all = 0
        completed_all = 0

        for subject in (CsSubject.DBMS, CsSubject.OS, CsSubject.CN, CsSubject.OOP):
            subj_topics = grouped[subject]
            total = len(subj_topics)
            completed = sum(
                1
                for t in subj_topics
                if t.status in (CsTopicStatus.REVISED, CsTopicStatus.MASTERED)
            )
            mastered = sum(1 for t in subj_topics if t.status == CsTopicStatus.MASTERED)
            pct = round((completed / total) * 100.0, 2) if total > 0 else 0.0
            total_all += total
            completed_all += completed
            subject_groups.append(
                CsSubjectGroupResponse(
                    subject=subject,
                    total_topics=total,
                    completed_topics=completed,
                    mastered_topics=mastered,
                    completion_percentage=pct,
                    topics=[CsTopicResponse.model_validate(t) for t in subj_topics],
                )
            )

        overall_pct = round((completed_all / total_all) * 100.0, 2) if total_all > 0 else 0.0
        return CsTopicsOverviewResponse(
            overall_completion_percentage=overall_pct,
            subjects=subject_groups,
        )

    async def update_cs_topic(
        self,
        user_id: uuid.UUID,
        topic_id: uuid.UUID,
        payload: CsTopicUpdateRequest,
    ) -> CsTopicResponse:
        topic = await self.repo.get_cs_topic(user_id, topic_id)
        if topic is None:
            raise NotFoundError("CS fundamentals topic not found.")

        reviewed_at = datetime.now(UTC)
        updated = await self.repo.update_cs_topic(
            topic,
            status=payload.status,
            notes=payload.notes,
            last_reviewed_at=reviewed_at,
        )
        await self.session.commit()
        return CsTopicResponse.model_validate(updated)

    async def submit_aptitude(
        self,
        user_id: uuid.UUID,
        payload: AptitudeSubmitRequest,
    ) -> AptitudeAttemptResponse:
        accuracy = round((payload.correct / payload.attempted) * 100.0, 2)
        attempt = await self.repo.create_aptitude_attempt(
            user_id=user_id,
            category=payload.category,
            attempted=payload.attempted,
            correct=payload.correct,
            accuracy=accuracy,
            avg_time_seconds=round(payload.avg_time_seconds, 2),
        )
        await self.session.commit()
        return AptitudeAttemptResponse.model_validate(attempt)

    async def get_aptitude_stats(self, user_id: uuid.UUID) -> AptitudeStatsResponse:
        attempts = await self.repo.list_aptitude_attempts(user_id)
        by_category: dict[AptitudeCategory, list[AptitudeAttemptResponse]] = {
            cat: [] for cat in AptitudeCategory
        }
        serialized_history: list[AptitudeAttemptResponse] = []
        for attempt in attempts:
            dto = AptitudeAttemptResponse.model_validate(attempt)
            serialized_history.append(dto)
            by_category[attempt.category].append(dto)

        aggregates: list[AptitudeCategoryAggregate] = []
        for category in AptitudeCategory:
            cat_attempts = by_category[category]
            sessions_count = len(cat_attempts)
            total_attempted = sum(a.attempted for a in cat_attempts)
            total_correct = sum(a.correct for a in cat_attempts)
            avg_accuracy = (
                round((total_correct / total_attempted) * 100.0, 2) if total_attempted > 0 else 0.0
            )
            avg_time = (
                round(sum(a.avg_time_seconds for a in cat_attempts) / sessions_count, 2)
                if sessions_count > 0
                else 0.0
            )
            aggregates.append(
                AptitudeCategoryAggregate(
                    category=category,
                    sessions_count=sessions_count,
                    total_attempted=total_attempted,
                    total_correct=total_correct,
                    average_accuracy=avg_accuracy,
                    average_time_seconds=avg_time,
                )
            )

        total_attempted_all = sum(a.attempted for a in attempts)
        total_correct_all = sum(a.correct for a in attempts)
        overall_accuracy = (
            round((total_correct_all / total_attempted_all) * 100.0, 2)
            if total_attempted_all > 0
            else 0.0
        )

        return AptitudeStatsResponse(
            overall_accuracy=overall_accuracy,
            total_sessions=len(attempts),
            categories=aggregates,
            history=serialized_history,
        )
