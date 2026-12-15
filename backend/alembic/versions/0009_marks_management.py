"""Add student_marks table for Phase 3 Marks Management & Approval Workflow

Revision ID: 0009_marks_management
Revises: 0008_exam_setup
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0009_marks_management"
down_revision: Union[str, None] = "0008_exam_setup"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "student_marks",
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
            "subject_id",
            sa.Integer(),
            sa.ForeignKey("subjects.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "child_id",
            sa.Integer(),
            sa.ForeignKey("children.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("assessment_type", sa.String(length=20), nullable=False, server_default="MARKS"),
        sa.Column("attendance_status", sa.String(length=10), nullable=False, server_default="PRESENT"),
        sa.Column("marks_obtained", sa.Numeric(6, 2), nullable=True),
        sa.Column("max_marks", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("passing_marks", sa.Integer(), nullable=False, server_default="35"),
        sa.Column("skill_grade", sa.String(length=40), nullable=False, server_default=""),
        sa.Column("skill_ratings_json", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("computed_grade", sa.String(length=40), nullable=False, server_default=""),
        sa.Column("teacher_remarks", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="DRAFT"),
        sa.Column("review_note", sa.Text(), nullable=False, server_default=""),
        sa.Column("entered_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("reviewed_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint(
            "academic_year_id",
            "exam_pattern_id",
            "subject_id",
            "child_id",
            name="uq_student_mark_year_exam_sub_child",
        ),
    )
    op.create_index("ix_student_marks_id", "student_marks", ["id"])
    op.create_index("ix_student_marks_academic_year_id", "student_marks", ["academic_year_id"])
    op.create_index("ix_student_marks_exam_pattern_id", "student_marks", ["exam_pattern_id"])
    op.create_index("ix_student_marks_classroom_id", "student_marks", ["classroom_id"])
    op.create_index("ix_student_marks_subject_id", "student_marks", ["subject_id"])
    op.create_index("ix_student_marks_child_id", "student_marks", ["child_id"])
    op.create_index("ix_student_marks_status", "student_marks", ["status"])


def downgrade() -> None:
    op.drop_table("student_marks")
