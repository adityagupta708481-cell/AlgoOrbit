import asyncio
import json
from pathlib import Path
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import async_session_factory, engine
from app.core.logging import configure_logging, get_logger
from app.repositories.ai_repo import AiRepository
from app.services.ai.embeddings import get_embedding_service

logger = get_logger("app.scripts.seed_benchmarks")

_BENCHMARKS_PATH = Path(__file__).resolve().parent.parent / "data" / "company_benchmarks.json"


async def _upsert_all(
    session: AsyncSession,
    benchmarks: list[dict[str, Any]],
    vectors: list[list[float]],
) -> None:
    repo = AiRepository(session)
    for bench, vector in zip(benchmarks, vectors, strict=True):
        await repo.upsert_company_benchmark(
            slug=str(bench["slug"]),
            name=str(bench["name"]),
            tier=str(bench["tier"]),
            jd_text=str(bench["jd_text"]),
            focus_topics=[str(t) for t in bench["focus_topics"]],
            min_readiness=float(bench["min_readiness"]),
            embedding=vector,
        )
    await session.commit()


async def seed_company_benchmarks(
    *,
    session: AsyncSession | None = None,
    force_heuristic: bool = False,
) -> int:
    """Load company_benchmarks.json, compute 384-dim embeddings, and upsert into PostgreSQL."""
    with _BENCHMARKS_PATH.open("r", encoding="utf-8") as fh:
        benchmarks: list[dict[str, Any]] = json.load(fh)

    texts = [
        f"{b['name']} ({b['tier']}): {b['jd_text']} Focus topics: {', '.join(b['focus_topics'])}"
        for b in benchmarks
    ]
    embedding_service = get_embedding_service()
    vectors, mode = await embedding_service.embed_texts(
        texts,
        force_heuristic=force_heuristic,
    )

    if session is not None:
        await _upsert_all(session, benchmarks, vectors)
    else:
        async with async_session_factory() as own_session:
            await _upsert_all(own_session, benchmarks, vectors)

    logger.info(
        "company_benchmarks_seeded",
        count=len(benchmarks),
        inference_mode=mode.value,
    )
    return len(benchmarks)


async def _main() -> None:
    configure_logging(log_level=settings.LOG_LEVEL, json_logs=False)
    try:
        count = await seed_company_benchmarks()
        print(f"Seeded {count} company benchmarks with pgvector embeddings.")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(_main())
