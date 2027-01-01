"""initial_schema

Revision ID: dc32605e2538
Revises:
Create Date: 2026-12-08 11:34:48.630035

"""

from collections.abc import Sequence

import pgvector.sqlalchemy
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "dc32605e2538"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector;")

    op.create_table(
        "company_benchmarks",
        sa.Column("slug", sa.String(length=100), nullable=False),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("tier", sa.String(length=50), nullable=False),
        sa.Column("jd_text", sa.Text(), nullable=False),
        sa.Column("focus_topics", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("min_readiness", sa.Float(), nullable=False),
        sa.Column("embedding", pgvector.sqlalchemy.vector.VECTOR(dim=384), nullable=True),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_company_benchmarks_slug"), "company_benchmarks", ["slug"], unique=True)

    op.create_table(
        "users",
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("college", sa.String(length=200), nullable=True),
        sa.Column("branch", sa.String(length=120), nullable=True),
        sa.Column("graduation_year", sa.Integer(), nullable=True),
        sa.Column("target_tier", sa.String(length=50), nullable=True),
        sa.Column("onboarding_completed", sa.Boolean(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)

    op.create_table(
        "ai_evaluations",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("overall_score", sa.Float(), nullable=False),
        sa.Column("component_scores", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("tier_classification", sa.String(length=64), nullable=False),
        sa.Column("tier_probabilities", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("company_match_scores", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("weak_areas", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("action_plan_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "inference_mode",
            sa.Enum(
                "hybrid_llm",
                "local_onnx",
                "heuristic_fallback",
                name="inference_mode_enum",
            ),
            nullable=False,
        ),
        sa.Column("model_version", sa.String(length=100), nullable=False),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_ai_evaluations_user_created",
        "ai_evaluations",
        ["user_id", sa.literal_column("created_at DESC")],
        unique=False,
    )

    op.create_table(
        "aptitude_attempts",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column(
            "category",
            sa.Enum(
                "Quantitative",
                "Logical",
                "Verbal",
                "Data Interpretation",
                name="aptitude_category_enum",
            ),
            nullable=False,
        ),
        sa.Column("attempted", sa.Integer(), nullable=False),
        sa.Column("correct", sa.Integer(), nullable=False),
        sa.Column("accuracy", sa.Float(), nullable=False),
        sa.Column("avg_time_seconds", sa.Float(), nullable=False),
        sa.Column(
            "recorded_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_aptitude_attempts_user_created",
        "aptitude_attempts",
        ["user_id", sa.literal_column("created_at DESC")],
        unique=False,
    )

    op.create_table(
        "cs_topics",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column(
            "subject",
            sa.Enum("DBMS", "OS", "CN", "OOP", name="cs_subject_enum"),
            nullable=False,
        ),
        sa.Column("topic_name", sa.String(length=200), nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "not_started",
                "in_progress",
                "revised",
                "mastered",
                name="cs_topic_status_enum",
            ),
            nullable=False,
        ),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("last_reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id", "subject", "topic_name", name="uq_cs_topics_user_subject_name"
        ),
    )
    op.create_index(
        "ix_cs_topics_user_created",
        "cs_topics",
        ["user_id", sa.literal_column("created_at DESC")],
        unique=False,
    )

    op.create_table(
        "dsa_snapshots",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column(
            "source",
            sa.Enum(
                "leetcode",
                "codeforces",
                "codechef",
                "hackerrank",
                "merged",
                name="dsa_source_enum",
            ),
            nullable=False,
        ),
        sa.Column("total_solved", sa.Integer(), nullable=False),
        sa.Column("easy_solved", sa.Integer(), nullable=False),
        sa.Column("medium_solved", sa.Integer(), nullable=False),
        sa.Column("hard_solved", sa.Integer(), nullable=False),
        sa.Column("contest_rating", sa.Float(), nullable=True),
        sa.Column("max_rating", sa.Float(), nullable=True),
        sa.Column("global_rank", sa.Integer(), nullable=True),
        sa.Column("rank_title", sa.String(length=100), nullable=True),
        sa.Column("topic_counts", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "difficulty_distribution", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column("recent_submissions", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("extra_metrics", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "captured_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_dsa_snapshots_user_created",
        "dsa_snapshots",
        ["user_id", sa.literal_column("created_at DESC")],
        unique=False,
    )
    op.create_index(
        "ix_dsa_snapshots_user_source_captured",
        "dsa_snapshots",
        ["user_id", "source", sa.literal_column("captured_at DESC")],
        unique=False,
    )

    op.create_table(
        "github_snapshots",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("repo_count", sa.Integer(), nullable=False),
        sa.Column("total_stars", sa.Integer(), nullable=False),
        sa.Column("top_languages", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("top_repos", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("recent_commits_30d", sa.Integer(), nullable=False),
        sa.Column("last_commit_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "captured_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_github_snapshots_user_created",
        "github_snapshots",
        ["user_id", sa.literal_column("created_at DESC")],
        unique=False,
    )

    op.create_table(
        "interview_attempts",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("question_id", sa.String(length=100), nullable=True),
        sa.Column("question_text", sa.Text(), nullable=False),
        sa.Column("user_answer", sa.Text(), nullable=False),
        sa.Column("relevance_score", sa.Float(), nullable=False),
        sa.Column("missing_concepts", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("feedback_summary", sa.Text(), nullable=False),
        sa.Column(
            "inference_mode",
            postgresql.ENUM(
                "hybrid_llm",
                "local_onnx",
                "heuristic_fallback",
                name="inference_mode_enum",
                create_type=False,
            ),
            nullable=False,
        ),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_interview_attempts_user_created",
        "interview_attempts",
        ["user_id", sa.literal_column("created_at DESC")],
        unique=False,
    )

    op.create_table(
        "platform_connections",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column(
            "platform",
            sa.Enum(
                "leetcode",
                "codeforces",
                "codechef",
                "hackerrank",
                "github",
                name="platform_type_enum",
            ),
            nullable=False,
        ),
        sa.Column("username", sa.String(length=100), nullable=False),
        sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "sync_status",
            sa.Enum("idle", "queued", "syncing", "success", "error", name="sync_status_enum"),
            nullable=False,
        ),
        sa.Column("error_code", sa.String(length=64), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("consecutive_failures", sa.Integer(), nullable=False),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "platform", name="uq_platform_connections_user_platform"),
    )
    op.create_index(
        "ix_platform_connections_user_created",
        "platform_connections",
        ["user_id", sa.literal_column("created_at DESC")],
        unique=False,
    )

    op.create_table(
        "refresh_tokens",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("user_agent", sa.String(length=512), nullable=True),
        sa.Column("ip_address", sa.String(length=64), nullable=True),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_refresh_tokens_token_hash"), "refresh_tokens", ["token_hash"], unique=True
    )
    op.create_index(
        "ix_refresh_tokens_user_created",
        "refresh_tokens",
        ["user_id", sa.literal_column("created_at DESC")],
        unique=False,
    )

    op.create_table(
        "revision_items",
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("topic_name", sa.String(length=200), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False),
        sa.Column(
            "source",
            sa.Enum("manual", "auto_weak_area", name="revision_source_enum"),
            nullable=False,
        ),
        sa.Column("repetitions", sa.Integer(), nullable=False),
        sa.Column("interval_days", sa.Integer(), nullable=False),
        sa.Column("ease_factor", sa.Float(), nullable=False),
        sa.Column("next_revision_date", sa.Date(), nullable=False),
        sa.Column(
            "last_performance",
            sa.Enum("forgot", "hard", "good", "easy", name="revision_performance_enum"),
            nullable=True,
        ),
        sa.Column("id", sa.UUID(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id", "category", "topic_name", name="uq_revision_items_user_topic"
        ),
    )
    op.create_index(
        op.f("ix_revision_items_next_revision_date"),
        "revision_items",
        ["next_revision_date"],
        unique=False,
    )
    op.create_index(
        "ix_revision_items_user_created",
        "revision_items",
        ["user_id", sa.literal_column("created_at DESC")],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_revision_items_user_created", table_name="revision_items")
    op.drop_index(op.f("ix_revision_items_next_revision_date"), table_name="revision_items")
    op.drop_table("revision_items")
    op.drop_index("ix_refresh_tokens_user_created", table_name="refresh_tokens")
    op.drop_index(op.f("ix_refresh_tokens_token_hash"), table_name="refresh_tokens")
    op.drop_table("refresh_tokens")
    op.drop_index("ix_platform_connections_user_created", table_name="platform_connections")
    op.drop_table("platform_connections")
    op.drop_index("ix_interview_attempts_user_created", table_name="interview_attempts")
    op.drop_table("interview_attempts")
    op.drop_index("ix_github_snapshots_user_created", table_name="github_snapshots")
    op.drop_table("github_snapshots")
    op.drop_index("ix_dsa_snapshots_user_source_captured", table_name="dsa_snapshots")
    op.drop_index("ix_dsa_snapshots_user_created", table_name="dsa_snapshots")
    op.drop_table("dsa_snapshots")
    op.drop_index("ix_cs_topics_user_created", table_name="cs_topics")
    op.drop_table("cs_topics")
    op.drop_index("ix_aptitude_attempts_user_created", table_name="aptitude_attempts")
    op.drop_table("aptitude_attempts")
    op.drop_index("ix_ai_evaluations_user_created", table_name="ai_evaluations")
    op.drop_table("ai_evaluations")
    op.drop_index(op.f("ix_users_email"), table_name="users")
    op.drop_table("users")
    op.drop_index(op.f("ix_company_benchmarks_slug"), table_name="company_benchmarks")
    op.drop_table("company_benchmarks")

    for enum_name in (
        "revision_performance_enum",
        "revision_source_enum",
        "sync_status_enum",
        "platform_type_enum",
        "dsa_source_enum",
        "cs_topic_status_enum",
        "cs_subject_enum",
        "aptitude_category_enum",
        "inference_mode_enum",
    ):
        op.execute(f"DROP TYPE IF EXISTS {enum_name};")
