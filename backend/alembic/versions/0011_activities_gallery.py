"""Add school_activities and activity_media tables for School Activities & Gallery

Revision ID: 0011_activities_gallery
Revises: 0010_scorecards_publication
Create Date: 2026-12-16
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0011_activities_gallery"
down_revision: Union[str, None] = "0010_scorecards_publication"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "school_activities",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(length=140), nullable=False),
        sa.Column("category", sa.String(length=60), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("activity_date", sa.Date(), nullable=False),
        sa.Column("classroom_id", sa.Integer(), sa.ForeignKey("classrooms.id", ondelete="SET NULL"), nullable=True),
        sa.Column("visibility", sa.String(length=25), nullable=False, server_default="PARENTS"),
        sa.Column("approval_status", sa.String(length=20), nullable=False, server_default="APPROVED"),
        sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("is_sample_illustrative", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("review_note", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("approved_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_school_activities_id", "school_activities", ["id"])
    op.create_index("ix_school_activities_category", "school_activities", ["category"])
    op.create_index("ix_school_activities_activity_date", "school_activities", ["activity_date"])
    op.create_index("ix_school_activities_classroom_id", "school_activities", ["classroom_id"])
    op.create_index("ix_school_activities_approval_status", "school_activities", ["approval_status"])
    op.create_index(
        "ix_school_activities_is_sample_illustrative", "school_activities", ["is_sample_illustrative"]
    )

    op.create_table(
        "activity_media",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "activity_id",
            sa.Integer(),
            sa.ForeignKey("school_activities.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("media_type", sa.String(length=15), nullable=False, server_default="PHOTO"),
        sa.Column("title", sa.String(length=140), nullable=False, server_default=""),
        sa.Column("caption", sa.Text(), nullable=False, server_default=""),
        sa.Column("file_url", sa.String(length=500), nullable=False),
        sa.Column("stored_filename", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("thumbnail_url", sa.String(length=500), nullable=False, server_default=""),
        sa.Column("mime_type", sa.String(length=80), nullable=False, server_default="image/png"),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("visibility", sa.String(length=25), nullable=False, server_default="PARENTS"),
        sa.Column("approval_status", sa.String(length=20), nullable=False, server_default="APPROVED"),
        sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("is_sample_illustrative", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("uploaded_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_activity_media_id", "activity_media", ["id"])
    op.create_index("ix_activity_media_activity_id", "activity_media", ["activity_id"])
    op.create_index("ix_activity_media_approval_status", "activity_media", ["approval_status"])
    op.create_index(
        "ix_activity_media_is_sample_illustrative", "activity_media", ["is_sample_illustrative"]
    )


def downgrade() -> None:
    op.drop_table("activity_media")
    op.drop_table("school_activities")
