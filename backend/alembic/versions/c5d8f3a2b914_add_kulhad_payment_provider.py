"""add_kulhad_payment_provider

Revision ID: c5d8f3a2b914
Revises: b4c9e2f1a703
Create Date: 2026-12-30 12:15:00.000000

"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c5d8f3a2b914"
down_revision: str | None = "b4c9e2f1a703"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TYPE payment_provider_enum ADD VALUE IF NOT EXISTS 'kulhad'")


def downgrade() -> None:
    # PostgreSQL does not support removing individual values from an enum type in place.
    pass
