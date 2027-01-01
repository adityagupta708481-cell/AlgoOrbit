from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

import httpx
from tenacity import (
    AsyncRetrying,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

DEFAULT_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)

RETRY_ATTEMPTS = 3
RETRY_MIN_WAIT = 0.5
RETRY_MAX_WAIT = 4.0


class ScraperError(Exception):
    """Base error raised by platform scrapers."""

    error_code: str = "SCRAPER_ERROR"

    def __init__(self, message: str, *, error_code: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        if error_code is not None:
            self.error_code = error_code


class InvalidHandleError(ScraperError):
    error_code = "INVALID_HANDLE"


class PlatformRateLimitError(ScraperError):
    error_code = "RATE_LIMITED"


class PlatformUnavailableError(ScraperError):
    error_code = "PLATFORM_UNAVAILABLE"


class _RetryableHttpError(Exception):
    """Internal marker for transient 429/5xx responses."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@dataclass(slots=True)
class DsaScrapeResult:
    """Normalized DSA metrics returned by LeetCode, Codeforces, CodeChef, or HackerRank scrapers."""

    total_solved: int = 0
    easy_solved: int = 0
    medium_solved: int = 0
    hard_solved: int = 0
    contest_rating: float | None = None
    max_rating: float | None = None
    global_rank: int | None = None
    rank_title: str | None = None
    topic_counts: dict[str, int] = field(default_factory=dict)
    difficulty_distribution: dict[str, int] = field(default_factory=dict)
    recent_submissions: list[dict[str, Any]] = field(default_factory=list)
    extra_metrics: dict[str, Any] = field(default_factory=dict)


@dataclass(slots=True)
class GithubScrapeResult:
    """Normalized GitHub activity metrics."""

    repo_count: int = 0
    total_stars: int = 0
    top_languages: dict[str, int] = field(default_factory=dict)
    top_repos: list[dict[str, Any]] = field(default_factory=list)
    recent_commits_30d: int = 0
    last_commit_at: datetime | None = None


_TOPIC_TAXONOMY: dict[str, str] = {
    "array": "Arrays & Hashing",
    "arrays": "Arrays & Hashing",
    "hash table": "Arrays & Hashing",
    "hashing": "Arrays & Hashing",
    "data structures": "Arrays & Hashing",
    "two pointers": "Two Pointers",
    "sliding window": "Sliding Window",
    "stack": "Stack & Queue",
    "queue": "Stack & Queue",
    "monotonic stack": "Stack & Queue",
    "binary search": "Binary Search",
    "linked list": "Linked List",
    "tree": "Trees",
    "trees": "Trees",
    "binary tree": "Trees",
    "binary search tree": "Trees",
    "graph": "Graphs",
    "graphs": "Graphs",
    "dfs and similar": "Graphs",
    "depth-first search": "Graphs",
    "breadth-first search": "Graphs",
    "shortest paths": "Graphs",
    "shortest path": "Graphs",
    "topological sort": "Graphs",
    "dynamic programming": "Dynamic Programming",
    "dp": "Dynamic Programming",
    "greedy": "Greedy",
    "backtracking": "Backtracking",
    "recursion": "Backtracking",
    "heap (priority queue)": "Heap / Priority Queue",
    "priority queue": "Heap / Priority Queue",
    "trie": "Trie",
    "bit manipulation": "Bit Manipulation",
    "bitmasks": "Bit Manipulation",
    "math": "Math & Number Theory",
    "number theory": "Math & Number Theory",
    "combinatorics": "Math & Number Theory",
    "string": "Strings",
    "strings": "Strings",
    "union find": "Union Find",
    "dsu": "Union Find",
    "segment tree": "Segment Tree / BIT",
    "binary indexed tree": "Segment Tree / BIT",
    "sorting": "Sorting",
    "sortings": "Sorting",
    "implementation": "Implementation",
    "constructive algorithms": "Implementation",
    "brute force": "Implementation",
    "problem solving": "Problem Solving",
    "algorithms": "Problem Solving",
    "sql": "SQL & Databases",
}


def normalize_topic_tag(raw_tag: str) -> str:
    """Map platform-specific problem tags into a canonical placement taxonomy."""
    cleaned = raw_tag.strip()
    if not cleaned:
        return "General"
    return _TOPIC_TAXONOMY.get(cleaned.lower(), cleaned.title())


def build_async_client(*, headers: dict[str, str] | None = None) -> httpx.AsyncClient:
    """Build a pooled httpx.AsyncClient with production timeouts and browser User-Agent."""
    merged_headers = {"User-Agent": DEFAULT_USER_AGENT}
    if headers:
        merged_headers.update(headers)
    return httpx.AsyncClient(
        timeout=httpx.Timeout(connect=5.0, read=15.0, write=10.0, pool=5.0),
        headers=merged_headers,
        follow_redirects=True,
    )


async def request_with_retry(
    client: httpx.AsyncClient,
    method: str,
    url: str,
    *,
    headers: dict[str, str] | None = None,
    json: dict[str, Any] | None = None,
    params: dict[str, Any] | None = None,
) -> httpx.Response:
    """Execute an HTTP request with tenacity exponential backoff on 429, 5xx, and timeouts."""
    last_status: int | None = None

    try:
        async for attempt in AsyncRetrying(
            stop=stop_after_attempt(RETRY_ATTEMPTS),
            wait=wait_exponential(multiplier=0.5, min=RETRY_MIN_WAIT, max=RETRY_MAX_WAIT),
            retry=retry_if_exception_type(
                (_RetryableHttpError, httpx.TimeoutException, httpx.TransportError)
            ),
            reraise=True,
        ):
            with attempt:
                response = await client.request(
                    method,
                    url,
                    headers=headers,
                    json=json,
                    params=params,
                )
                if response.status_code == 429:
                    last_status = 429
                    raise _RetryableHttpError(429, f"Rate limited by {url}")
                if response.status_code >= 500:
                    last_status = response.status_code
                    raise _RetryableHttpError(
                        response.status_code,
                        f"Upstream error {response.status_code} from {url}",
                    )
                return response
    except _RetryableHttpError as exc:
        if exc.status_code == 429 or last_status == 429:
            raise PlatformRateLimitError(exc.message) from exc
        raise PlatformUnavailableError(exc.message) from exc
    except (httpx.TimeoutException, httpx.TransportError) as exc:
        raise PlatformUnavailableError(f"Network error contacting {url}: {exc}") from exc

    raise PlatformUnavailableError(f"Exhausted retries contacting {url}")
