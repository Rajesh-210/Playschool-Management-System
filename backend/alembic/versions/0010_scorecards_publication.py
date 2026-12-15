"""Add exam_patterns result publication columns and student_result_summaries table for Phase 4

Revision ID: 0010_scorecards_publication
Revises: 0009_marks_management
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0010_scorecards_publication"
down_revision: Union[str, None] = "0009_marks_management"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "exam_patterns",
        sa.Column("is_result_published", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "exam_patterns",
        sa.Column("result_published_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "student_result_summaries",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "academic_year_id",
            sa.Integer(),
            sa.ForeignKey("academic_years.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "exam_pattern_id",
            sa.Integer(),
            sa.ForeignKey("exam_patterns.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "classroom_id",
            sa.Integer(),
            sa.ForeignKey("classrooms.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "child_id",
            sa.Integer(),
            sa.ForeignKey("children.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("class_teacher_remarks", sa.Text(), nullable=False, server_default=""),
        sa.Column("principal_remarks", sa.Text(), nullable=False, server_default=""),
        sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("published_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint(
            "academic_year_id",
            "exam_pattern_id",
            "child_id",
            name="uq_result_summary_year_exam_child",
        ),
    )
    op.create_index("ix_student_result_summaries_id", "student_result_summaries", ["id"])
    op.create_index(
        "ix_student_result_summaries_academic_year_id",
        "student_result_summaries",
        ["academic_year_id"],
    )
    op.create_index(
        "ix_student_result_summaries_exam_pattern_id",
        "student_result_summaries",
        ["exam_pattern_id"],
    )
    op.create_index(
        "ix_student_result_summaries_classroom_id",
        "student_result_summaries",
        ["classroom_id"],
    )
    op.create_index(
        "ix_student_result_summaries_child_id",
        "student_result_summaries",
        ["child_id"],
    )
    op.create_index(
        "ix_student_result_summaries_is_published",
        "student_result_summaries",
        ["is_published"],
    )


def downgrade() -> None:
    op.drop_table("student_result_summaries")
    op.drop_column("exam_patterns", "result_published_at")
    op.drop_column("exam_patterns", "is_result_published")
