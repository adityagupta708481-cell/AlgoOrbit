import re
from datetime import datetime
from typing import Any
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.platform import PlatformType, SyncStatus

_HANDLE_RE = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$")
_URL_PREFIX_SEGMENTS = frozenset({"u", "profile", "users"})


def normalize_platform_handle(value: str) -> str:
    """Extract a clean username from raw handles, @mentions, or full profile URLs."""
    cleaned = value.strip()
    if not cleaned:
        return ""

    if "://" in cleaned or cleaned.lower().startswith(("github.com/", "www.", "hackerrank.com/")):
        parsed = urlparse(cleaned if "://" in cleaned else f"https://{cleaned}")
        segments = [seg for seg in parsed.path.split("/") if seg]
        if len(segments) >= 2 and segments[0].lower() in _URL_PREFIX_SEGMENTS:
            cleaned = segments[1]
        elif segments:
            cleaned = segments[-1]

    cleaned = cleaned.strip().lstrip("@").strip("/")
    return cleaned


class ConnectPlatformsRequest(BaseModel):
    """Connect or update handles for any subset of the 5 supported coding platforms."""

    leetcode: str | None = Field(default=None, max_length=200)
    codeforces: str | None = Field(default=None, max_length=200)
    codechef: str | None = Field(default=None, max_length=200)
    hackerrank: str | None = Field(default=None, max_length=200)
    github: str | None = Field(default=None, max_length=200)

    @field_validator("leetcode", "codeforces", "codechef", "hackerrank", "github")
    @classmethod
    def validate_handle(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = normalize_platform_handle(value)
        if not cleaned:
            return None
        if not _HANDLE_RE.match(cleaned):
            msg = f"Invalid handle format: '{cleaned}'."
            raise ValueError(msg)
        return cleaned

    @model_validator(mode="after")
    def require_at_least_one_handle(self) -> "ConnectPlatformsRequest":
        if not any([self.leetcode, self.codeforces, self.codechef, self.hackerrank, self.github]):
            msg = "Provide at least one coding platform handle to connect."
            raise ValueError(msg)
        return self


class PlatformConnectionResponse(BaseModel):
    """Serialized connection and sync state for one platform."""

    model_config = ConfigDict(from_attributes=True)

    platform: PlatformType
    username: str
    sync_status: SyncStatus
    last_synced_at: datetime | None
    error_code: str | None
    error_message: str | None
    consecutive_failures: int


class SyncStatusResponse(BaseModel):
    """Live status across all connected platforms plus cooldown timer."""

    connections: list[PlatformConnectionResponse]
    is_syncing: bool
    cooldown_remaining_seconds: int


class SyncTriggerResponse(BaseModel):
    """Response returned with HTTP 202 when a background sync job is enqueued."""

    job_id: str
    status: str = "queued"
    queued_platforms: list[PlatformType]


class DsaSnapshotSummary(BaseModel):
    """Latest merged DSA metrics snapshot."""

    model_config = ConfigDict(from_attributes=True)

    total_solved: int
    easy_solved: int
    medium_solved: int
    hard_solved: int
    contest_rating: float | None
    max_rating: float | None
    topic_counts: dict[str, int]
    captured_at: datetime


class GithubSnapshotSummary(BaseModel):
    """Latest GitHub activity snapshot."""

    model_config = ConfigDict(from_attributes=True)

    repo_count: int
    total_stars: int
    top_languages: dict[str, int]
    top_repos: list[dict[str, Any]]
    recent_commits_30d: int
    last_commit_at: datetime | None
    captured_at: datetime


class DsaTrendPoint(BaseModel):
    """Single historical point for 90-day DSA progress trendline."""

    captured_at: datetime
    total_solved: int
    easy_solved: int
    medium_solved: int
    hard_solved: int
    contest_rating: float | None


class PlatformSummaryResponse(BaseModel):
    """Combined cross-platform overview payload."""

    connections: list[PlatformConnectionResponse]
    merged_dsa: DsaSnapshotSummary | None
    github: GithubSnapshotSummary | None
    trend_90d: list[DsaTrendPoint]


class LeetCodeDetailResponse(BaseModel):
    """Dedicated LeetCode detail page payload."""

    connected: bool
    connection: PlatformConnectionResponse | None = None
    total_solved: int = 0
    easy_solved: int = 0
    medium_solved: int = 0
    hard_solved: int = 0
    contest_rating: float | None = None
    max_rating: float | None = None
    global_rank: int | None = None
    topic_counts: dict[str, int] = Field(default_factory=dict)
    tag_categories: dict[str, list[dict[str, Any]]] = Field(default_factory=dict)
    recent_submissions: list[dict[str, Any]] = Field(default_factory=list)
    captured_at: datetime | None = None


class CodeforcesDetailResponse(BaseModel):
    """Dedicated Codeforces detail page payload."""

    connected: bool
    connection: PlatformConnectionResponse | None = None
    total_solved: int = 0
    contest_rating: float | None = None
    max_rating: float | None = None
    rank_title: str | None = None
    difficulty_distribution: dict[str, int] = Field(default_factory=dict)
    topic_counts: dict[str, int] = Field(default_factory=dict)
    contest_history: list[dict[str, Any]] = Field(default_factory=list)
    recent_submissions: list[dict[str, Any]] = Field(default_factory=list)
    captured_at: datetime | None = None


class CodeChefDetailResponse(BaseModel):
    """Dedicated CodeChef detail page payload."""

    connected: bool
    connection: PlatformConnectionResponse | None = None
    total_solved: int = 0
    contest_rating: float | None = None
    max_rating: float | None = None
    rank_title: str | None = None
    global_rank: int | None = None
    country_rank: int | None = None
    contest_history: list[dict[str, Any]] = Field(default_factory=list)
    captured_at: datetime | None = None


class HackerRankDetailResponse(BaseModel):
    """Dedicated HackerRank detail page payload."""

    connected: bool
    connection: PlatformConnectionResponse | None = None
    profile: dict[str, Any] = Field(default_factory=dict)
    total_solved: int = 0
    total_badges: int = 0
    total_certificates: int = 0
    total_submissions: int = 0
    active_days: int = 0
    badges: list[dict[str, Any]] = Field(default_factory=list)
    certificates: list[dict[str, Any]] = Field(default_factory=list)
    track_scores: list[dict[str, Any]] = Field(default_factory=list)
    recent_challenges: list[dict[str, Any]] = Field(default_factory=list)
    captured_at: datetime | None = None


class GitHubDetailResponse(BaseModel):
    """Dedicated GitHub detail page payload."""

    connected: bool
    connection: PlatformConnectionResponse | None = None
    repo_count: int = 0
    total_stars: int = 0
    top_languages: dict[str, int] = Field(default_factory=dict)
    top_repos: list[dict[str, Any]] = Field(default_factory=list)
    recent_commits_30d: int = 0
    last_commit_at: datetime | None = None
    captured_at: datetime | None = None
