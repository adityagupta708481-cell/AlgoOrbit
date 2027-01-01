from typing import Any
from urllib.parse import quote

import httpx

from app.schemas.platforms import normalize_platform_handle
from app.services.scrapers.base import (
    DsaScrapeResult,
    InvalidHandleError,
    PlatformUnavailableError,
    ScraperError,
    build_async_client,
    normalize_topic_tag,
    request_with_retry,
)

HACKERRANK_MASTER_BASE = "https://www.hackerrank.com/rest/contests/master/hackers"
HACKERRANK_BASE = "https://www.hackerrank.com/rest/hackers"
HACKERRANK_CERTS_URL = "https://www.hackerrank.com/community/v1/test_results/hacker_certificate"


def _safe_int(value: Any, default: int = 0) -> int:
    if value is None:
        return default
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _safe_float(value: Any, default: float = 0.0) -> float:
    if value is None:
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _safe_json(resp: httpx.Response) -> Any | None:
    try:
        return resp.json()
    except ValueError:
        return None


def _build_hackerrank_headers(encoded_username: str) -> dict[str, str]:
    return {
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
        "Origin": "https://www.hackerrank.com",
        "Referer": f"https://www.hackerrank.com/profile/{encoded_username}",
        "X-Requested-With": "XMLHttpRequest",
    }


async def _get_with_fallback(
    http_client: httpx.AsyncClient,
    urls: list[str],
    *,
    headers: dict[str, str],
    params: dict[str, Any] | None = None,
) -> httpx.Response | None:
    """Try candidate HackerRank URLs in order until one returns HTTP 200."""
    last_resp: httpx.Response | None = None
    for url in urls:
        try:
            resp = await request_with_retry(
                http_client,
                "GET",
                url,
                headers=headers,
                params=params,
            )
            last_resp = resp
            if resp.status_code == 200:
                return resp
            if resp.status_code not in (403, 404):
                return resp
        except ScraperError:
            continue
    return last_resp


async def fetch_hackerrank_stats(
    username: str,
    *,
    client: httpx.AsyncClient | None = None,
) -> DsaScrapeResult:
    """Fetch HackerRank public profile, skill badges, certificates, track scores, and activity."""
    clean_username = normalize_platform_handle(username)
    if not clean_username:
        raise InvalidHandleError("HackerRank username is empty.")
    encoded_username = quote(clean_username, safe="")
    headers = _build_hackerrank_headers(encoded_username)

    owns_client = client is None
    http_client = client or build_async_client(headers=headers)
    try:
        # 1. Public Profile (lives under /rest/contests/master/hackers/{user}/profile)
        profile_resp = await request_with_retry(
            http_client,
            "GET",
            f"{HACKERRANK_MASTER_BASE}/{encoded_username}/profile",
            headers=headers,
        )
        if profile_resp.status_code == 403:
            alt_resp = await request_with_retry(
                http_client,
                "GET",
                f"{HACKERRANK_BASE}/{encoded_username}/profile",
                headers=headers,
            )
            if alt_resp.status_code != 403:
                profile_resp = alt_resp

        if profile_resp.status_code == 404:
            raise InvalidHandleError(f"HackerRank user '{clean_username}' was not found.")
        if profile_resp.status_code == 403:
            raise PlatformUnavailableError(
                "HackerRank blocked the profile request (HTTP 403). Please retry shortly."
            )
        if profile_resp.status_code >= 400:
            raise PlatformUnavailableError(
                f"HackerRank profile returned HTTP {profile_resp.status_code}."
            )

        profile_json = _safe_json(profile_resp)
        if not isinstance(profile_json, dict):
            raise PlatformUnavailableError(
                "HackerRank returned a non-JSON response (profile may be temporarily blocked)."
            )

        model = profile_json.get("model")
        if not isinstance(model, dict) or not model:
            raise InvalidHandleError(f"HackerRank user '{clean_username}' does not exist.")

        profile_meta = {
            "name": str(model.get("name") or "").strip() or None,
            "country": str(model.get("country") or "").strip() or None,
            "school": str(model.get("school") or "").strip() or None,
            "level": _safe_int(model.get("level"), 0) or None,
            "followers_count": _safe_int(model.get("followers_count"), 0),
        }

        # 2. Verified Certificates (merge both profile.certificates and community v1 API)
        certificates: list[dict[str, Any]] = []
        seen_cert_names: set[str] = set()

        def _add_cert(
            name: str,
            *,
            verified: bool,
            issued_at: Any = None,
            url: str | None = None,
            level: str | None = None,
        ) -> None:
            clean = name.strip()
            if not clean:
                return
            key = clean.lower()
            if key in seen_cert_names:
                return
            seen_cert_names.add(key)
            certificates.append(
                {
                    "name": clean,
                    "verified": verified,
                    "issued_at": issued_at,
                    "url": url,
                    "level": level,
                }
            )

        raw_certs = model.get("certificates") or []
        if isinstance(raw_certs, list):
            for cert in raw_certs:
                if not isinstance(cert, dict):
                    continue
                cert_name = str(cert.get("label") or cert.get("name") or "").strip()
                cert_id = str(cert.get("id") or "").strip()
                cert_url = f"https://www.hackerrank.com/certificates/{cert_id}" if cert_id else None
                _add_cert(
                    cert_name,
                    verified=bool(cert.get("verified", True)),
                    issued_at=cert.get("issued_at") or cert.get("alloted_at"),
                    url=cert_url,
                )

        # Always query newer HackerRank certificate API so skill/role certs are never missed
        try:
            certs_resp = await request_with_retry(
                http_client,
                "GET",
                HACKERRANK_CERTS_URL,
                headers=headers,
                params={"username": clean_username},
            )
            if certs_resp.status_code == 200:
                certs_json = _safe_json(certs_resp)
                cert_items = certs_json.get("data") if isinstance(certs_json, dict) else []
                if isinstance(cert_items, list):
                    for item in cert_items:
                        if not isinstance(item, dict):
                            continue
                        attrs = item.get("attributes")
                        source = attrs if isinstance(attrs, dict) else item
                        status_val = str(source.get("status") or "test_passed").lower()
                        if status_val not in ("test_passed", "passed", "awarded"):
                            continue

                        cert_obj = source.get("certificate")
                        formatted_list = source.get("certificates")
                        cert_level = (
                            str(cert_obj.get("level") or "").strip()
                            if isinstance(cert_obj, dict)
                            else ""
                        ) or None

                        if isinstance(formatted_list, list) and formatted_list:
                            cert_name = str(formatted_list[0] or "").strip()
                        else:
                            base_label = str(
                                (cert_obj.get("label") if isinstance(cert_obj, dict) else None)
                                or source.get("label")
                                or source.get("name")
                                or ""
                            ).strip()
                            if (
                                base_label
                                and cert_level
                                and f"({cert_level.lower()})" not in base_label.lower()
                            ):
                                cert_name = f"{base_label} ({cert_level})"
                            else:
                                cert_name = base_label

                        cert_id = str(item.get("id") or "").strip()
                        cert_url = (
                            f"https://www.hackerrank.com/certificates/{cert_id}"
                            if cert_id
                            else None
                        )
                        _add_cert(
                            cert_name,
                            verified=True,
                            issued_at=source.get("alloted_at")
                            or source.get("completed_at")
                            or source.get("issued_at"),
                            url=cert_url,
                            level=cert_level,
                        )
        except ScraperError:
            pass

        # 3. Skill Badges (live endpoint is /rest/hackers/{user}/badges; fallback to master)
        badges: list[dict[str, Any]] = []
        topic_counts: dict[str, int] = {}
        total_solved = 0
        badges_resp = await _get_with_fallback(
            http_client,
            [
                f"{HACKERRANK_BASE}/{encoded_username}/badges",
                f"{HACKERRANK_MASTER_BASE}/{encoded_username}/badges",
            ],
            headers=headers,
        )
        if badges_resp is not None and badges_resp.status_code == 200:
            badges_json = _safe_json(badges_resp)
            raw_badges = (
                badges_json.get("models") if isinstance(badges_json, dict) else []
            ) or []
            if isinstance(raw_badges, list):
                for item in raw_badges:
                    if not isinstance(item, dict):
                        continue
                    badge_name = str(
                        item.get("badge_name")
                        or item.get("name")
                        or item.get("badge_short_name")
                        or ""
                    ).strip()
                    if not badge_name:
                        continue
                    stars = _safe_int(item.get("stars"), 0)
                    total_stars = max(5, _safe_int(item.get("total_stars"), 5), stars)
                    current_points = _safe_float(item.get("current_points"), 0.0)
                    solved = _safe_int(item.get("solved"), 0)
                    total_challenges = _safe_int(item.get("total_challenges"), 0)
                    hacker_rank = _safe_int(item.get("hacker_rank"), 0) or None
                    badges.append(
                        {
                            "name": badge_name,
                            "stars": stars,
                            "total_stars": total_stars,
                            "current_points": current_points,
                            "solved": solved,
                            "total_challenges": total_challenges,
                            "rank": hacker_rank,
                        }
                    )
                    total_solved += solved
                    if solved > 0:
                        canonical = normalize_topic_tag(badge_name)
                        topic_counts[canonical] = topic_counts.get(canonical, 0) + solved

        badges.sort(key=lambda b: (b["stars"], b["current_points"], b["solved"]), reverse=True)

        # 4. Practice & Contest Track Scores (live endpoint is /rest/hackers/{user}/scores_elo)
        track_scores: list[dict[str, Any]] = []
        best_contest_score: float | None = None
        scores_resp = await _get_with_fallback(
            http_client,
            [
                f"{HACKERRANK_BASE}/{encoded_username}/scores_elo",
                f"{HACKERRANK_MASTER_BASE}/{encoded_username}/scores_elo",
            ],
            headers=headers,
        )
        if scores_resp is not None and scores_resp.status_code == 200:
            scores_json = _safe_json(scores_resp)
            entries = scores_json if isinstance(scores_json, list) else []
            for track in entries:
                if not isinstance(track, dict):
                    continue
                practice = track.get("practice")
                if not isinstance(practice, dict):
                    practice = {}
                contest = track.get("contest")
                if not isinstance(contest, dict):
                    contest = {}

                practice_score = _safe_float(
                    practice.get("score")
                    if practice.get("score") is not None
                    else track.get("score"),
                    0.0,
                )
                contest_score = _safe_float(contest.get("score"), 0.0)
                if contest_score > 0 and (
                    best_contest_score is None or contest_score > best_contest_score
                ):
                    best_contest_score = contest_score

                display_score = practice_score if practice_score > 0 else contest_score
                raw_rank = practice.get("rank")
                rank_int = _safe_int(raw_rank, 0) or None
                track_name = str(track.get("name") or "").strip()
                if track_name and display_score > 0:
                    track_scores.append(
                        {
                            "name": track_name,
                            "score": round(display_score, 2),
                            "contest_score": round(contest_score, 2) if contest_score > 0 else None,
                            "rank": rank_int,
                        }
                    )

        track_scores.sort(key=lambda t: t["score"], reverse=True)

        # 5. Recent Solved Challenges (/rest/hackers/{user}/recent_challenges)
        recent_challenges: list[dict[str, Any]] = []
        recent_resp = await _get_with_fallback(
            http_client,
            [f"{HACKERRANK_BASE}/{encoded_username}/recent_challenges"],
            headers=headers,
            params={"limit": 15, "response_version": "v1"},
        )
        if recent_resp is not None and recent_resp.status_code == 200:
            recent_json = _safe_json(recent_resp)
            raw_recent = (
                recent_json.get("models") if isinstance(recent_json, dict) else []
            ) or []
            if isinstance(raw_recent, list):
                for ch in raw_recent[:15]:
                    if not isinstance(ch, dict):
                        continue
                    ch_name = str(ch.get("name") or "").strip()
                    if not ch_name:
                        continue
                    rel_url = str(ch.get("url") or "").strip()
                    full_url = (
                        rel_url
                        if rel_url.startswith("http")
                        else (f"https://www.hackerrank.com{rel_url}" if rel_url else None)
                    )
                    recent_challenges.append(
                        {
                            "name": ch_name,
                            "url": full_url,
                            "created_at": ch.get("created_at"),
                        }
                    )

        # 6. Submission History (/rest/hackers/{user}/submission_histories)
        total_submissions = 0
        active_days = 0
        hist_resp = await _get_with_fallback(
            http_client,
            [f"{HACKERRANK_BASE}/{encoded_username}/submission_histories"],
            headers=headers,
        )
        if hist_resp is not None and hist_resp.status_code == 200:
            hist_json = _safe_json(hist_resp)
            if isinstance(hist_json, dict):
                for count_val in hist_json.values():
                    cnt = _safe_int(count_val, 0)
                    if cnt > 0:
                        total_submissions += cnt
                        active_days += 1

        return DsaScrapeResult(
            total_solved=total_solved,
            contest_rating=best_contest_score,
            topic_counts=topic_counts,
            recent_submissions=recent_challenges,
            extra_metrics={
                "profile": profile_meta,
                "badges": badges,
                "certificates": certificates,
                "track_scores": track_scores,
                "recent_challenges": recent_challenges,
                "total_submissions": total_submissions,
                "active_days": active_days,
            },
        )
    finally:
        if owns_client:
            await http_client.aclose()
