import json
import re
from typing import Any

import httpx
from bs4 import BeautifulSoup

from app.services.scrapers.base import (
    DsaScrapeResult,
    InvalidHandleError,
    PlatformUnavailableError,
    build_async_client,
    request_with_retry,
)

CODECHEF_PROFILE_URL = "https://www.codechef.com/users/{username}"

_HIGHEST_RATING_RE = re.compile(r"Highest\s+Rating\s+(\d+)", re.IGNORECASE)
_TOTAL_SOLVED_RE = re.compile(r"Total\s+Problems\s+Solved:\s*(\d+)", re.IGNORECASE)
_ALL_RATING_RE = re.compile(r"var\s+all_rating\s*=\s*(\[.*?\]);", re.DOTALL)


def _parse_int(text: str | None) -> int | None:
    if not text:
        return None
    digits = re.sub(r"[^\d]", "", text)
    return int(digits) if digits else None


async def fetch_codechef_stats(
    username: str,
    *,
    client: httpx.AsyncClient | None = None,
) -> DsaScrapeResult:
    """Scrape public CodeChef profile HTML for ratings, stars, ranks, solved count, and history."""
    owns_client = client is None
    http_client = client or build_async_client()
    try:
        url = CODECHEF_PROFILE_URL.format(username=username)
        response = await request_with_retry(http_client, "GET", url)
        if response.status_code == 404:
            raise InvalidHandleError(f"CodeChef user '{username}' was not found.")
        if response.status_code >= 400:
            raise PlatformUnavailableError(
                f"CodeChef returned HTTP {response.status_code} for '{username}'."
            )

        if "/users/" not in str(response.url):
            raise InvalidHandleError(f"CodeChef user '{username}' does not exist.")

        soup = BeautifulSoup(response.text, "lxml")
        rating_el = soup.select_one(".rating-number")
        user_header = soup.select_one(".user-details-container, .m-username--link")
        if rating_el is None and user_header is None:
            raise InvalidHandleError(f"CodeChef profile header missing for '{username}'.")

        rating_text = rating_el.get_text(strip=True) if rating_el else ""
        current_rating_int = _parse_int(rating_text)
        current_rating = float(current_rating_int) if current_rating_int is not None else None

        max_rating = current_rating
        highest_match = _HIGHEST_RATING_RE.search(soup.get_text(" ", strip=True))
        if highest_match:
            max_rating = float(int(highest_match.group(1)))

        star_spans = soup.select(".rating-star span")
        star_count = len(star_spans)
        rank_title = f"{star_count}★" if 1 <= star_count <= 7 else None

        global_rank: int | None = None
        country_rank: int | None = None
        rank_items = soup.select(".rating-ranks ul li")
        for idx, item in enumerate(rank_items):
            strong = item.select_one("strong")
            val = _parse_int(strong.get_text(strip=True) if strong else None)
            item_text = item.get_text(" ", strip=True).lower()
            if "global" in item_text or (idx == 0 and global_rank is None):
                global_rank = val
            elif "country" in item_text or (idx == 1 and country_rank is None):
                country_rank = val

        full_text = soup.get_text(" ", strip=True)
        solved_match = _TOTAL_SOLVED_RE.search(full_text)
        total_solved = int(solved_match.group(1)) if solved_match else 0

        contest_history: list[dict[str, Any]] = []
        history_match = _ALL_RATING_RE.search(response.text)
        if history_match:
            try:
                raw_history = json.loads(history_match.group(1))
                for entry in raw_history:
                    if not isinstance(entry, dict):
                        continue
                    contest_history.append(
                        {
                            "code": str(entry.get("code", "")),
                            "name": str(entry.get("name", "")),
                            "rating": _parse_int(str(entry.get("rating", ""))),
                            "rank": _parse_int(str(entry.get("rank", ""))),
                            "end_date": str(entry.get("end_date", "")),
                        }
                    )
            except json.JSONDecodeError:
                contest_history = []

        return DsaScrapeResult(
            total_solved=total_solved,
            contest_rating=current_rating,
            max_rating=max_rating,
            global_rank=global_rank,
            rank_title=rank_title,
            extra_metrics={
                "country_rank": country_rank,
                "contest_history": contest_history,
            },
        )
    finally:
        if owns_client:
            await http_client.aclose()
