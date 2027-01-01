"""Synthetic fake-user generator & concurrent HTTP load tester for Place-U.

Usage examples (run from backend/):
  # 1) Seed 100 realistic fake students directly into PostgreSQL (idempotent)
  python -m app.scripts.seed_fake_users --mode seed --count 100

  # 2) Run a concurrent HTTP load test against a running API server
  python -m app.scripts.seed_fake_users --mode load --base-url http://127.0.0.1:8000 --concurrency 25 --requests 200

  # 3) Remove all synthetic @loadtest.place-u.local users (CASCADE deletes related rows)
  python -m app.scripts.seed_fake_users --mode cleanup
"""

from __future__ import annotations

import argparse
import asyncio
import random
import statistics
import time
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.database import async_session_factory, engine
from app.core.security import hash_password
from app.models.billing import CreditLedger, PaymentOrder, PaymentOrderStatus, PaymentProvider
from app.models.platform import (
    DsaSnapshot,
    DsaSource,
    PlatformConnection,
    PlatformType,
    SyncStatus,
)
from app.models.user import User

EMAIL_DOMAIN = "loadtest.place-u.local"
DEFAULT_PASSWORD = "LoadTest@2026!"

FIRST_NAMES = (
    "Aarav", "Vihaan", "Aditya", "Rohan", "Arjun", "Siddharth", "Karan", "Dev",
    "Ananya", "Diya", "Ishita", "Kavya", "Meera", "Priya", "Riya", "Sneha",
    "Tanvi", "Varun", "Nikhil", "Pranav", "Harsh", "Yash", "Shreya", "Aditi",
)
LAST_NAMES = (
    "Sharma", "Verma", "Singh", "Gupta", "Patel", "Kumar", "Mehta", "Joshi",
    "Mishra", "Tiwari", "Nair", "Reddy", "Iyer", "Bansal", "Agrawal", "Pandey",
)
COLLEGES = (
    "IIT Kanpur", "NIT Allahabad", "IIIT Lucknow", "IET Lucknow", "DTU Delhi",
    "NSUT Delhi", "VIT Vellore", "BITS Pilani", "SRM Institute", "HBTU Kanpur",
)
BRANCHES = (
    "Computer Science & Engineering",
    "Information Technology",
    "Electronics & Communication",
    "Artificial Intelligence & ML",
    "Data Science",
)
TARGET_TIERS = ("faang", "product", "mid_tier", "startup")
TOPICS = ("Arrays", "Strings", "DP", "Graphs", "Trees", "Greedy", "Binary Search", "Heaps")


def _build_fake_user_payload(idx: int, rng: random.Random) -> dict[str, Any]:
    first = rng.choice(FIRST_NAMES)
    last = rng.choice(LAST_NAMES)
    handle = f"{first.lower()}{last.lower()}{idx}"
    is_pro = rng.random() < 0.42
    now = datetime.now(UTC)
    return {
        "email": f"user{idx:05d}@{EMAIL_DOMAIN}",
        "full_name": f"{first} {last}",
        "college": rng.choice(COLLEGES),
        "branch": rng.choice(BRANCHES),
        "graduation_year": rng.choice((2026, 2027, 2028)),
        "target_tier": rng.choice(TARGET_TIERS),
        "onboarding_completed": True,
        "is_active": True,
        "plan_tier": "pro" if is_pro else "free",
        "premium_expires_at": now + timedelta(days=rng.randint(3, 30)) if is_pro else None,
        "handle": handle,
        "is_pro": is_pro,
    }


async def seed_fake_users(count: int, seed: int = 42, batch_size: int = 50) -> None:
    """Idempotently bulk-seed realistic synthetic students into PostgreSQL."""
    rng = random.Random(seed)
    t0 = time.perf_counter()
    # Hash once and reuse so seeding 1,000+ users completes in seconds.
    shared_hash = hash_password(DEFAULT_PASSWORD)
    now = datetime.now(UTC)
    created_total = 0

    async with async_session_factory() as session:
        for start in range(1, count + 1, batch_size):
            end = min(start + batch_size, count + 1)
            payloads = [_build_fake_user_payload(i, rng) for i in range(start, end)]

            user_rows = [
                {
                    "email": p["email"],
                    "password_hash": shared_hash,
                    "full_name": p["full_name"],
                    "college": p["college"],
                    "branch": p["branch"],
                    "graduation_year": p["graduation_year"],
                    "target_tier": p["target_tier"],
                    "onboarding_completed": p["onboarding_completed"],
                    "is_active": p["is_active"],
                    "plan_tier": p["plan_tier"],
                    "premium_expires_at": p["premium_expires_at"],
                }
                for p in payloads
            ]
            stmt = pg_insert(User).values(user_rows).on_conflict_do_nothing(index_elements=["email"])
            res = await session.execute(stmt)
            created_total += int(res.rowcount or 0)

            emails = [p["email"] for p in payloads]
            db_users = (
                await session.execute(select(User).where(User.email.in_(emails)))
            ).scalars().all()
            user_by_email = {u.email: u for u in db_users}

            conn_rows: list[dict[str, Any]] = []
            snap_rows: list[dict[str, Any]] = []
            order_rows: list[dict[str, Any]] = []
            ledger_rows: list[dict[str, Any]] = []

            for p in payloads:
                user = user_by_email.get(p["email"])
                if user is None:
                    continue

                for plat in (
                    PlatformType.LEETCODE,
                    PlatformType.CODEFORCES,
                    PlatformType.GITHUB,
                ):
                    conn_rows.append(
                        {
                            "user_id": user.id,
                            "platform": plat,
                            "username": p["handle"],
                            "last_synced_at": now - timedelta(minutes=rng.randint(5, 360)),
                            "sync_status": SyncStatus.SUCCESS,
                            "consecutive_failures": 0,
                        }
                    )

                easy = rng.randint(25, 220)
                medium = rng.randint(15, 260)
                hard = rng.randint(2, 70)
                total = easy + medium + hard
                topic_counts = {t: rng.randint(3, 55) for t in rng.sample(TOPICS, k=5)}
                snap_rows.append(
                    {
                        "user_id": user.id,
                        "source": DsaSource.MERGED,
                        "total_solved": total,
                        "easy_solved": easy,
                        "medium_solved": medium,
                        "hard_solved": hard,
                        "contest_rating": float(rng.randint(1150, 2150)),
                        "max_rating": float(rng.randint(1300, 2250)),
                        "topic_counts": topic_counts,
                        "difficulty_distribution": {
                            "easy": easy,
                            "medium": medium,
                            "hard": hard,
                        },
                        "recent_submissions": [],
                        "extra_metrics": {},
                        "captured_at": now,
                    }
                )

                if p["is_pro"]:
                    provider = PaymentProvider.CASHFREE
                    order_id = f"load_{provider.value}_{user.id.hex[:10]}"
                    order_rows.append(
                        {
                            "user_id": user.id,
                            "provider": provider,
                            "plan_id": "starter_30d",
                            "provider_order_id": order_id,
                            "provider_payment_id": f"pay_{user.id.hex[:10]}",
                            "amount_paise": 9900,
                            "currency": "INR",
                            "duration_days": 30,
                            "credits_granted": 100,
                            "status": PaymentOrderStatus.PAID,
                            "paid_at": now - timedelta(days=rng.randint(0, 14)),
                        }
                    )
                    ledger_rows.append(
                        {
                            "user_id": user.id,
                            "delta": 100,
                            "reason": "recharge:starter_30d",
                            "idempotency_key": f"load_credit_{order_id}",
                        }
                    )
                    spent = rng.choice((0, 5, 10, 15, 20, 30))
                    if spent > 0:
                        ledger_rows.append(
                            {
                                "user_id": user.id,
                                "delta": -spent,
                                "reason": "ai_readiness_evaluation",
                                "idempotency_key": f"load_debit_{order_id}",
                            }
                        )

            if conn_rows:
                await session.execute(
                    pg_insert(PlatformConnection)
                    .values(conn_rows)
                    .on_conflict_do_nothing(constraint="uq_platform_connections_user_platform")
                )
            if snap_rows:
                await session.execute(pg_insert(DsaSnapshot).values(snap_rows))
            if order_rows:
                await session.execute(
                    pg_insert(PaymentOrder)
                    .values(order_rows)
                    .on_conflict_do_nothing(index_elements=["provider_order_id"])
                )
            if ledger_rows:
                await session.execute(
                    pg_insert(CreditLedger)
                    .values(ledger_rows)
                    .on_conflict_do_nothing(index_elements=["idempotency_key"])
                )

            await session.commit()

    elapsed = time.perf_counter() - t0
    print(
        f"Seeded {created_total} new fake users (target={count}) in {elapsed:.2f}s. "
        f"Domain: @{EMAIL_DOMAIN} | Password: {DEFAULT_PASSWORD}"
    )


async def cleanup_fake_users() -> None:
    """Delete all synthetic @loadtest.place-u.local users (cascades related records)."""
    async with async_session_factory() as session:
        res = await session.execute(delete(User).where(User.email.like(f"%@{EMAIL_DOMAIN}")))
        await session.commit()
        print(f"Deleted {res.rowcount or 0} synthetic users.")


async def run_http_load_test(
    base_url: str,
    concurrency: int,
    total_requests: int,
    user_pool: int,
) -> None:
    """Stress-test a running Place-U backend with concurrent login + status requests."""
    sem = asyncio.Semaphore(concurrency)
    latencies_ms: list[float] = []
    status_counts: dict[str, int] = {}
    t_start = time.perf_counter()

    async with httpx.AsyncClient(base_url=base_url.rstrip("/"), timeout=15.0) as client:
        async def worker(i: int) -> None:
            async with sem:
                idx = (i % max(1, user_pool)) + 1
                email = f"user{idx:05d}@{EMAIL_DOMAIN}"
                req_start = time.perf_counter()
                try:
                    if i % 3 == 0:
                        resp = await client.get("/api/v1/health")
                    else:
                        resp = await client.post(
                            "/api/v1/auth/login",
                            json={"email": email, "password": DEFAULT_PASSWORD},
                        )
                        if resp.status_code == 200:
                            token = resp.json().get("access_token")
                            if token:
                                resp = await client.get(
                                    "/api/v1/billing/status",
                                    headers={"Authorization": f"Bearer {token}"},
                                )
                    code = str(resp.status_code)
                except Exception as exc:
                    code = f"ERR:{type(exc).__name__}"
                elapsed_ms = (time.perf_counter() - req_start) * 1000.0
                latencies_ms.append(elapsed_ms)
                status_counts[code] = status_counts.get(code, 0) + 1

        await asyncio.gather(*(worker(i) for i in range(total_requests)))

    total_s = max(0.001, time.perf_counter() - t_start)
    sorted_lat = sorted(latencies_ms)
    p50 = statistics.median(sorted_lat)
    p95 = sorted_lat[min(len(sorted_lat) - 1, int(len(sorted_lat) * 0.95))]
    p99 = sorted_lat[min(len(sorted_lat) - 1, int(len(sorted_lat) * 0.99))]
    print(f"Load Test Complete: {total_requests} requests in {total_s:.2f}s ({total_requests / total_s:.1f} RPS)")
    print(f"Latency (ms): p50={p50:.1f} | p95={p95:.1f} | p99={p99:.1f} | max={sorted_lat[-1]:.1f}")
    print(f"Status Breakdown: {status_counts}")


async def _main() -> None:
    parser = argparse.ArgumentParser(description="Place-U fake-user seeder & load tester")
    parser.add_argument("--mode", choices=("seed", "load", "cleanup"), default="seed")
    parser.add_argument("--count", type=int, default=100, help="Number of fake users to seed")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility")
    parser.add_argument("--base-url", type=str, default="http://127.0.0.1:8000")
    parser.add_argument("--concurrency", type=int, default=25)
    parser.add_argument("--requests", type=int, default=200)
    args = parser.parse_args()

    try:
        if args.mode == "seed":
            await seed_fake_users(args.count, seed=args.seed)
        elif args.mode == "cleanup":
            await cleanup_fake_users()
        else:
            await run_http_load_test(
                base_url=args.base_url,
                concurrency=args.concurrency,
                total_requests=args.requests,
                user_pool=args.count,
            )
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(_main())
