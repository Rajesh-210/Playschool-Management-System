"""Add school_homepage_config and parent_testimonials tables

Revision ID: 0013_homepage_cms
Revises: 0012_promo_studio
Create Date: 2026-12-16
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0013_homepage_cms"
down_revision: Union[str, None] = "0012_promo_studio"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "school_homepage_config",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("school_name", sa.String(length=160), nullable=False),
        sa.Column("short_name", sa.String(length=80), nullable=False),
        sa.Column("tagline", sa.String(length=200), nullable=False),
        sa.Column("logo_url", sa.String(length=300), nullable=False),
        sa.Column("hero_badge", sa.String(length=120), nullable=False),
        sa.Column("hero_subtitle", sa.Text(), nullable=False),
        sa.Column("hero_video_title", sa.String(length=140), nullable=False),
        sa.Column("hero_video_subtitle", sa.String(length=220), nullable=False),
        sa.Column("about_heading", sa.String(length=140), nullable=False),
        sa.Column("about_intro", sa.Text(), nullable=False),
        sa.Column("about_vision", sa.Text(), nullable=False),
        sa.Column("about_mission", sa.Text(), nullable=False),
        sa.Column("about_philosophy", sa.Text(), nullable=False),
        sa.Column("learning_environment_summary", sa.Text(), nullable=False),
        sa.Column("admissions_open", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("admissions_announcement", sa.String(length=240), nullable=False),
        sa.Column("address", sa.String(length=300), nullable=False),
        sa.Column("contact_phones", sa.String(length=120), nullable=False),
        sa.Column("contact_email", sa.String(length=120), nullable=False),
        sa.Column("school_timings", sa.String(length=140), nullable=False),
        sa.Column("map_embed_url", sa.String(length=500), nullable=False),
        sa.Column("instagram_url", sa.String(length=300), nullable=False),
        sa.Column("justdial_url", sa.String(length=400), nullable=False),
        sa.Column("rating_text", sa.String(length=20), nullable=False),
        sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "parent_testimonials",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("parent_name", sa.String(length=120), nullable=False),
        sa.Column("student_class", sa.String(length=60), nullable=False, server_default=""),
        sa.Column("quote", sa.Text(), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("is_sample", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_approved", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("parent_testimonials")
    op.drop_table("school_homepage_config")
