"""Add creator_profile table for Meet the Creator section

Revision ID: 0014_creator_profile
Revises: 0013_homepage_cms
Create Date: 2026-12-16
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0014_creator_profile"
down_revision: Union[str, None] = "0013_homepage_cms"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "creator_profile",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("is_visible", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("professional_title", sa.String(length=160), nullable=False),
        sa.Column("main_headline", sa.String(length=220), nullable=False),
        sa.Column("tagline", sa.String(length=280), nullable=False),
        sa.Column("sub_tagline", sa.String(length=240), nullable=False),
        sa.Column("signature_statement", sa.String(length=280), nullable=False),
        sa.Column("introduction", sa.Text(), nullable=False),
        sa.Column("photo_url", sa.String(length=300), nullable=False, server_default=""),
        sa.Column("photo_stored_filename", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("skills_json", sa.Text(), nullable=False),
        sa.Column("project_title", sa.String(length=160), nullable=False),
        sa.Column("project_description", sa.Text(), nullable=False),
        sa.Column("project_modules_json", sa.Text(), nullable=False),
        sa.Column("contact_email", sa.String(length=160), nullable=False, server_default=""),
        sa.Column("contact_phone", sa.String(length=40), nullable=False, server_default=""),
        sa.Column("github_url", sa.String(length=300), nullable=False, server_default=""),
        sa.Column("linkedin_url", sa.String(length=300), nullable=False, server_default=""),
        sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("creator_profile")
