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

LEETCODE_GRAPHQL_URL = "https://leetcode.com/graphql"

_LEETCODE_QUERY = """
query userPlacementProfile($username: String!) {
  matchedUser(username: $username) {
    username
    profile {
      ranking
    }
    submitStatsGlobal {
      acSubmissionNum {
        difficulty
        count
      }
    }
    tagProblemCounts {
      fundamental {
        tagName
        problemsSolved
      }
      intermediate {
        tagName
        problemsSolved
      }
      advanced {
        tagName
        problemsSolved
      }
    }
  }
  userContestRanking(username: $username) {
    rating
    globalRanking
  }
  recentAcSubmissionList(username: $username, limit: 20) {
    id
    title
    titleSlug
    timestamp
  }
}
"""


async def fetch_leetcode_stats(
    username: str,
    *,
    client: httpx.AsyncClient | None = None,
) -> DsaScrapeResult:
    """Fetch LeetCode solved counts, contest rating, topic tags, and recent AC submissions."""
    owns_client = client is None
    http_client = client or build_async_client()
    try:
        response = await request_with_retry(
            http_client,
            "POST",
            LEETCODE_GRAPHQL_URL,
            headers={
                "Referer": "https://leetcode.com",
                "Origin": "https://leetcode.com",
                "Content-Type": "application/json",
            },
            json={
                "query": _LEETCODE_QUERY,
                "variables": {"username": username},
            },
        )
        if response.status_code == 404:
            raise InvalidHandleError(f"LeetCode user '{username}' was not found.")
        if response.status_code >= 400:
            raise PlatformUnavailableError(
                f"LeetCode returned unexpected HTTP {response.status_code}."
            )

        payload: dict[str, Any] = response.json()
        data: dict[str, Any] = payload.get("data") or {}
        matched_user = data.get("matchedUser")
        if not matched_user:
            raise InvalidHandleError(f"LeetCode user '{username}' does not exist.")

        ac_list: list[dict[str, Any]] = (matched_user.get("submitStatsGlobal") or {}).get(
            "acSubmissionNum"
        ) or []
        counts_by_diff = {
            str(entry.get("difficulty", "")).lower(): int(entry.get("count", 0))
            for entry in ac_list
        }
        easy = counts_by_diff.get("easy", 0)
        medium = counts_by_diff.get("medium", 0)
        hard = counts_by_diff.get("hard", 0)
        total = counts_by_diff.get("all", easy + medium + hard)

        contest = data.get("userContestRanking") or {}
        contest_rating = float(contest["rating"]) if contest.get("rating") is not None else None
        global_rank_raw = contest.get("globalRanking") or (
            (matched_user.get("profile") or {}).get("ranking")
        )
        global_rank = int(global_rank_raw) if global_rank_raw is not None else None

        raw_tags: dict[str, Any] = matched_user.get("tagProblemCounts") or {}
        topic_counts: dict[str, int] = {}
        tag_categories: dict[str, list[dict[str, Any]]] = {}

        for level in ("fundamental", "intermediate", "advanced"):
            entries = raw_tags.get(level) or []
            level_items: list[dict[str, Any]] = []
            for item in entries:
                tag_name = str(item.get("tagName", "")).strip()
                solved = int(item.get("problemsSolved", 0))
                if not tag_name or solved <= 0:
                    continue
                canonical = normalize_topic_tag(tag_name)
                topic_counts[canonical] = topic_counts.get(canonical, 0) + solved
                level_items.append({"tag": tag_name, "canonical": canonical, "solved": solved})
            tag_categories[level] = level_items

        recent_raw: list[dict[str, Any]] = data.get("recentAcSubmissionList") or []
        recent_submissions = [
            {
                "id": str(sub.get("id", "")),
                "title": str(sub.get("title", "")),
                "title_slug": str(sub.get("titleSlug", "")),
                "timestamp": str(sub.get("timestamp", "")),
            }
            for sub in recent_raw[:20]
        ]

        return DsaScrapeResult(
            total_solved=total,
            easy_solved=easy,
            medium_solved=medium,
            hard_solved=hard,
            contest_rating=round(contest_rating, 2) if contest_rating is not None else None,
            max_rating=round(contest_rating, 2) if contest_rating is not None else None,
            global_rank=global_rank,
            topic_counts=topic_counts,
            difficulty_distribution={"Easy": easy, "Medium": medium, "Hard": hard},
            recent_submissions=recent_submissions,
            extra_metrics={"tag_categories": tag_categories},
        )
    finally:
        if owns_client:
            await http_client.aclose()
