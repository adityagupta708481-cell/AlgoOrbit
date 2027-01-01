from typing import Any

import httpx

from app.services.scrapers.base import (
    DsaScrapeResult,
    InvalidHandleError,
    PlatformUnavailableError,
    build_async_client,
    normalize_topic_tag,
    request_with_retry,
)

CODEFORCES_API_BASE = "https://codeforces.com/api"


def _rating_bucket(rating: int | None) -> str:
    if rating is None:
        return "Unrated"
    if rating >= 2400:
        return "2400+"
    bucket = max(800, (rating // 100) * 100)
    return str(bucket)


async def fetch_codeforces_stats(
    username: str,
    *,
    client: httpx.AsyncClient | None = None,
) -> DsaScrapeResult:
    """Fetch Codeforces profile, contest history, and deduplicated OK submissions."""
    owns_client = client is None
    http_client = client or build_async_client()
    try:
        info_resp = await request_with_retry(
            http_client,
            "GET",
            f"{CODEFORCES_API_BASE}/user.info",
            params={"handles": username},
        )
        if info_resp.status_code == 400:
            raise InvalidHandleError(f"Codeforces handle '{username}' was not found.")
        if info_resp.status_code >= 400:
            raise PlatformUnavailableError(
                f"Codeforces user.info returned HTTP {info_resp.status_code}."
            )

        info_json: dict[str, Any] = info_resp.json()
        if info_json.get("status") != "OK" or not info_json.get("result"):
            comment = str(info_json.get("comment", ""))
            if "not found" in comment.lower():
                raise InvalidHandleError(f"Codeforces handle '{username}' does not exist.")
            raise PlatformUnavailableError(f"Codeforces user.info failed: {comment}")

        user_info: dict[str, Any] = info_json["result"][0]
        contest_rating = float(user_info["rating"]) if user_info.get("rating") is not None else None
        max_rating = (
            float(user_info["maxRating"]) if user_info.get("maxRating") is not None else None
        )
        rank_title = str(user_info.get("rank", "")).title() or None

        rating_resp = await request_with_retry(
            http_client,
            "GET",
            f"{CODEFORCES_API_BASE}/user.rating",
            params={"handle": username},
        )
        contest_history: list[dict[str, Any]] = []
        if rating_resp.status_code == 200:
            rating_json: dict[str, Any] = rating_resp.json()
            if rating_json.get("status") == "OK":
                for entry in rating_json.get("result") or []:
                    contest_history.append(
                        {
                            "contest_id": entry.get("contestId"),
                            "contest_name": str(entry.get("contestName", "")),
                            "rank": entry.get("rank"),
                            "old_rating": entry.get("oldRating"),
                            "new_rating": entry.get("newRating"),
                            "timestamp": entry.get("ratingUpdateTimeSeconds"),
                        }
                    )

        status_resp = await request_with_retry(
            http_client,
            "GET",
            f"{CODEFORCES_API_BASE}/user.status",
            params={"handle": username, "from": 1, "count": 1000},
        )
        if status_resp.status_code >= 400:
            raise PlatformUnavailableError(
                f"Codeforces user.status returned HTTP {status_resp.status_code}."
            )
        status_json: dict[str, Any] = status_resp.json()
        if status_json.get("status") != "OK":
            raise PlatformUnavailableError("Codeforces user.status returned non-OK status.")

        seen_problems: set[tuple[Any, Any]] = set()
        topic_counts: dict[str, int] = {}
        difficulty_distribution: dict[str, int] = {}
        recent_submissions: list[dict[str, Any]] = []
        easy = 0
        medium = 0
        hard = 0

        for sub in status_json.get("result") or []:
            if sub.get("verdict") != "OK":
                continue
            problem: dict[str, Any] = sub.get("problem") or {}
            key = (problem.get("contestId"), problem.get("index"))
            if key in seen_problems:
                continue
            seen_problems.add(key)

            prob_rating = problem.get("rating")
            prob_rating_int = int(prob_rating) if prob_rating is not None else None
            bucket = _rating_bucket(prob_rating_int)
            difficulty_distribution[bucket] = difficulty_distribution.get(bucket, 0) + 1

            if prob_rating_int is None or prob_rating_int <= 1200:
                easy += 1
            elif prob_rating_int <= 1700:
                medium += 1
            else:
                hard += 1

            tags = problem.get("tags") or []
            for raw_tag in tags:
                canonical = normalize_topic_tag(str(raw_tag))
                topic_counts[canonical] = topic_counts.get(canonical, 0) + 1

            if len(recent_submissions) < 20:
                recent_submissions.append(
                    {
                        "contest_id": problem.get("contestId"),
                        "index": str(problem.get("index", "")),
                        "name": str(problem.get("name", "")),
                        "rating": prob_rating_int,
                        "tags": [str(t) for t in tags],
                        "timestamp": sub.get("creationTimeSeconds"),
                    }
                )

        return DsaScrapeResult(
            total_solved=len(seen_problems),
            easy_solved=easy,
            medium_solved=medium,
            hard_solved=hard,
            contest_rating=contest_rating,
            max_rating=max_rating,
            rank_title=rank_title,
            topic_counts=topic_counts,
            difficulty_distribution=difficulty_distribution,
            recent_submissions=recent_submissions,
            extra_metrics={"contest_history": contest_history},
        )
    finally:
        if owns_client:
            await http_client.aclose()
