"""add_cashfree_payment_provider

Revision ID: b4c9e2f1a703
Revises: 865466c88d82
Create Date: 2026-12-26 20:30:00.000000

"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b4c9e2f1a703"
down_revision: str | None = "865466c88d82"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TYPE payment_provider_enum ADD VALUE IF NOT EXISTS 'cashfree'")


def downgrade() -> None:
    # PostgreSQL does not support removing individual values from an enum type in place.
    pass
