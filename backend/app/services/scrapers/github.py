from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import quote

import httpx

from app.core.config import settings
from app.schemas.platforms import normalize_platform_handle
from app.services.scrapers.base import (
    GithubScrapeResult,
    InvalidHandleError,
    PlatformRateLimitError,
    PlatformUnavailableError,
    ScraperError,
    build_async_client,
    request_with_retry,
)

GITHUB_API_BASE = "https://api.github.com"


def _parse_iso_dt(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def _safe_int(value: Any, default: int = 0) -> int:
    if value is None:
        return default
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _is_github_rate_limited(resp: httpx.Response) -> bool:
    if resp.status_code == 429:
        return True
    if resp.status_code == 403:
        if resp.headers.get("x-ratelimit-remaining") == "0":
            return True
        if "rate limit" in resp.text.lower():
            return True
    return False


def _raise_for_github_status(resp: httpx.Response, *, username: str, endpoint: str) -> None:
    if resp.status_code == 404:
        raise InvalidHandleError(f"GitHub user '{username}' was not found.")
    if _is_github_rate_limited(resp):
        raise PlatformRateLimitError(
            "GitHub API rate limit reached (60 req/hr unauthenticated). "
            "Add GITHUB_TOKEN in backend/.env or retry later."
        )
    if resp.status_code >= 400:
        raise PlatformUnavailableError(
            f"GitHub {endpoint} endpoint returned HTTP {resp.status_code}."
        )


def _safe_json(resp: httpx.Response, endpoint: str) -> Any:
    try:
        return resp.json()
    except ValueError as exc:
        raise PlatformUnavailableError(
            f"GitHub {endpoint} endpoint returned invalid JSON."
        ) from exc


async def _github_get(
    http_client: httpx.AsyncClient,
    url: str,
    *,
    headers: dict[str, str],
    params: dict[str, Any] | None = None,
) -> tuple[httpx.Response, dict[str, str]]:
    """Perform a GitHub GET request, automatically falling back to public access on 401."""
    resp = await request_with_retry(http_client, "GET", url, headers=headers, params=params)
    if resp.status_code == 401 and "Authorization" in headers:
        public_headers = {k: v for k, v in headers.items() if k != "Authorization"}
        resp = await request_with_retry(
            http_client, "GET", url, headers=public_headers, params=params
        )
        return resp, public_headers
    return resp, headers


async def fetch_github_stats(
    username: str,
    *,
    client: httpx.AsyncClient | None = None,
) -> GithubScrapeResult:
    """Fetch GitHub repos, stars, language breakdown, top repos, and 30-day commit activity."""
    clean_username = normalize_platform_handle(username)
    if not clean_username:
        raise InvalidHandleError("GitHub username is empty.")
    encoded_username = quote(clean_username, safe="")

    headers: dict[str, str] = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    token = settings.GITHUB_TOKEN.strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    owns_client = client is None
    http_client = client or build_async_client()
    try:
        user_resp, headers = await _github_get(
            http_client,
            f"{GITHUB_API_BASE}/users/{encoded_username}",
            headers=headers,
        )
        _raise_for_github_status(user_resp, username=clean_username, endpoint="user")

        user_json = _safe_json(user_resp, "user")
        if not isinstance(user_json, dict):
            raise PlatformUnavailableError("GitHub user endpoint returned unexpected data.")
        public_repos = _safe_int(user_json.get("public_repos"), 0)

        repos_resp, headers = await _github_get(
            http_client,
            f"{GITHUB_API_BASE}/users/{encoded_username}/repos",
            headers=headers,
            params={"per_page": 100, "sort": "updated"},
        )
        _raise_for_github_status(repos_resp, username=clean_username, endpoint="repos")

        repos_parsed = _safe_json(repos_resp, "repos")
        repos_raw: list[dict[str, Any]] = (
            [r for r in repos_parsed if isinstance(r, dict)]
            if isinstance(repos_parsed, list)
            else []
        )

        total_stars = 0
        top_languages: dict[str, int] = {}
        own_repo_summaries: list[dict[str, Any]] = []
        all_repo_summaries: list[dict[str, Any]] = []

        for repo in repos_raw:
            stars = _safe_int(repo.get("stargazers_count"), 0)
            total_stars += stars
            lang = repo.get("language")
            if isinstance(lang, str) and lang.strip():
                top_languages[lang] = top_languages.get(lang, 0) + 1

            summary = {
                "name": str(repo.get("name") or ""),
                "html_url": str(repo.get("html_url") or ""),
                "description": repo.get("description"),
                "language": lang,
                "stars": stars,
                "updated_at": repo.get("updated_at"),
            }
            all_repo_summaries.append(summary)
            if not repo.get("fork", False):
                own_repo_summaries.append(summary)

        repo_summaries = own_repo_summaries if own_repo_summaries else all_repo_summaries
        repo_summaries.sort(
            key=lambda r: (_safe_int(r.get("stars"), 0), str(r.get("updated_at") or "")),
            reverse=True,
        )

        recent_commits_30d = 0
        last_commit_at: datetime | None = None
        cutoff = datetime.now(UTC) - timedelta(days=30)

        try:
            events_resp, _ = await _github_get(
                http_client,
                f"{GITHUB_API_BASE}/users/{encoded_username}/events/public",
                headers=headers,
                params={"per_page": 100},
            )
            if events_resp.status_code == 200:
                events_parsed = _safe_json(events_resp, "events")
                if isinstance(events_parsed, list):
                    for event in events_parsed:
                        if not isinstance(event, dict) or event.get("type") != "PushEvent":
                            continue
                        created_at = _parse_iso_dt(event.get("created_at"))
                        if created_at is not None and (
                            last_commit_at is None or created_at > last_commit_at
                        ):
                            last_commit_at = created_at
                        if created_at is not None and created_at >= cutoff:
                            payload = event.get("payload")
                            if not isinstance(payload, dict):
                                payload = {}
                            commits = payload.get("commits")
                            if isinstance(commits, list):
                                recent_commits_30d += len(commits)
                            else:
                                recent_commits_30d += max(0, _safe_int(payload.get("size"), 1))
        except ScraperError:
            # Public events are optional; do not fail the whole GitHub profile sync.
            pass

        return GithubScrapeResult(
            repo_count=max(public_repos, len(repos_raw)),
            total_stars=total_stars,
            top_languages=top_languages,
            top_repos=repo_summaries[:8],
            recent_commits_30d=recent_commits_30d,
            last_commit_at=last_commit_at,
        )
    finally:
        if owns_client:
            await http_client.aclose()
