import math

from app.schemas.ai import ComponentScores, WeakAreaItem

_TIER_SATURATION_K: dict[str, float] = {
    "tier1_product": 0.0022,
    "mid_tier": 0.0030,
    "services": 0.0045,
}

_CORE_TOPIC_WEIGHTS: dict[str, float] = {
    "Dynamic Programming": 1.35,
    "Graphs": 1.35,
    "Trees": 1.25,
    "Arrays & Hashing": 1.20,
    "Binary Search": 1.15,
    "Sliding Window": 1.10,
    "Two Pointers": 1.05,
    "Heap / Priority Queue": 1.10,
    "Stack & Queue": 1.05,
    "Greedy": 1.05,
    "Linked List": 1.00,
    "Strings": 1.00,
    "Backtracking": 1.00,
    "Trie": 0.90,
    "Union Find": 0.90,
}

_TOPIC_TARGET_SOLVES = 25.0


def clamp_score(value: float) -> float:
    """Clamp any readiness or pillar score strictly to [0.0, 100.0]."""
    return round(max(0.0, min(100.0, float(value))), 2)


def compute_dsa_score(
    *,
    easy_solved: int,
    medium_solved: int,
    hard_solved: int,
    total_solved: int = 0,
    peak_contest_rating: float | None = None,
    hackerrank_badges_count: int = 0,
    recent_30d_activity: int = 0,
    target_tier: str | None = None,
) -> float:
    """Compute logistic-normalized DSA readiness incorporating all 4 DSA platforms.

    Weighted solved score: Easy=1.0, Medium=2.5, Hard=5.0, plus uncategorized credit
    (e.g. CodeChef/HackerRank total solved) at 1.5 and HackerRank badges at 12.0 each.
    Blended 80/20 with normalized peak contest rating and a 30-day recency factor.
    """
    categorized = easy_solved + medium_solved + hard_solved
    uncategorized = max(0, total_solved - categorized)
    weighted_score = (
        1.0 * max(0, easy_solved)
        + 2.5 * max(0, medium_solved)
        + 5.0 * max(0, hard_solved)
        + 1.5 * uncategorized
        + 12.0 * max(0, hackerrank_badges_count)
    )

    tier_key = target_tier if target_tier in _TIER_SATURATION_K else "mid_tier"
    k = _TIER_SATURATION_K[tier_key]
    solved_component = 100.0 * (1.0 - math.exp(-k * weighted_score))

    if peak_contest_rating is not None and peak_contest_rating > 0:
        # Normalize 1000..2200 contest rating range into 0..100
        rating_component = max(0.0, min(100.0, ((peak_contest_rating - 1000.0) / 1200.0) * 100.0))
        blended = 0.80 * solved_component + 0.20 * rating_component
    else:
        blended = solved_component

    # Gentle 30-day recency factor: 0.90 baseline up to 1.00 with active recent solves/commits
    recency_factor = 0.90 + 0.10 * min(1.0, max(0, recent_30d_activity) / 10.0)
    return clamp_score(blended * recency_factor)


def compute_composite_readiness(components: ComponentScores) -> float:
    """Exact Section 6 composite readiness formula clamped to [0, 100]."""
    raw = (
        0.40 * components.dsa
        + 0.25 * components.semantic
        + 0.15 * components.cs
        + 0.10 * components.aptitude
        + 0.10 * components.interview
    )
    return clamp_score(raw)


def classify_hireability_tier(
    *,
    overall_score: float,
    dsa_score: float,
    semantic_score: float,
) -> tuple[str, dict[str, float]]:
    """Deterministic calibrated 4-tier hireability classification with softmax probabilities."""
    composite_signal = 0.55 * overall_score + 0.30 * dsa_score + 0.15 * semantic_score

    centers = {
        "Tier-1 Ready": 84.0,
        "Mid-Tier Ready": 68.0,
        "Services Ready": 52.0,
        "Needs Foundation": 30.0,
    }
    temperature = 11.0
    logits = {
        label: -abs(composite_signal - center) / temperature for label, center in centers.items()
    }
    max_logit = max(logits.values())
    exps = {label: math.exp(val - max_logit) for label, val in logits.items()}
    total_exp = sum(exps.values())
    probabilities = {label: round(val / total_exp, 4) for label, val in exps.items()}

    # Ensure exact 1.0 sum by adjusting top bucket slightly for rounding drift
    top_label = max(probabilities, key=lambda k: probabilities[k])
    drift = round(1.0 - sum(probabilities.values()), 4)
    probabilities[top_label] = round(probabilities[top_label] + drift, 4)
    return top_label, probabilities


def compute_weak_areas(
    *,
    topic_counts: dict[str, int],
    days_since_last_solve: dict[str, int] | None = None,
    focus_topics: list[str] | None = None,
    top_n: int = 6,
) -> list[WeakAreaItem]:
    """Compute prioritized weak areas using the exact Section 6 recency-decay formula:

    Priority(t) = (100 - Proficiency_t) * W_t * (1 + (1 - exp(-delta_d_t / 30)))
    Any core topic with >=21 days since last solve (or 0 solves) is flagged severity="urgent".
    """
    recency_map = days_since_last_solve or {}
    candidate_topics = dict(_CORE_TOPIC_WEIGHTS)
    if focus_topics:
        for topic in focus_topics:
            if topic not in candidate_topics:
                candidate_topics[topic] = 1.15
            else:
                candidate_topics[topic] = round(candidate_topics[topic] * 1.1, 2)

    items: list[WeakAreaItem] = []
    for topic, weight in candidate_topics.items():
        solved = max(0, int(topic_counts.get(topic, 0)))
        proficiency = clamp_score((solved / _TOPIC_TARGET_SOLVES) * 100.0)
        delta_d = max(0, int(recency_map.get(topic, 30 if solved == 0 else 10)))

        decay_multiplier = 1.0 + (1.0 - math.exp(-delta_d / 30.0))
        priority = round((100.0 - proficiency) * weight * decay_multiplier, 2)

        if delta_d >= 21 or solved == 0:
            severity = "urgent"
        elif proficiency < 60.0:
            severity = "moderate"
        else:
            severity = "low"

        if proficiency < 90.0 or severity == "urgent":
            items.append(
                WeakAreaItem(
                    topic=topic,
                    proficiency=proficiency,
                    weight=weight,
                    days_since_last_solve=delta_d,
                    priority_score=priority,
                    severity=severity,
                )
            )

    items.sort(key=lambda x: x.priority_score, reverse=True)
    return items[:top_n]
