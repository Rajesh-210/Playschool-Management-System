"""Add promo_config column to activity_media for School Promotion Studio

Revision ID: 0012_promo_studio
Revises: 0011_activities_gallery
Create Date: 2026-12-16
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0012_promo_studio"
down_revision: Union[str, None] = "0011_activities_gallery"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "activity_media",
        sa.Column("promo_config", sa.Text(), nullable=False, server_default=""),
    )


def downgrade() -> None:
    op.drop_column("activity_media", "promo_config")
