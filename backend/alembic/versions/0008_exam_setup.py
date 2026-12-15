"""Add exam_patterns, grading_rules, and exam_schedules tables for Phase 2 Examination Setup

Revision ID: 0008_exam_setup
Revises: 0007_academic_foundation
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0008_exam_setup"
down_revision: Union[str, None] = "0007_academic_foundation"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "exam_patterns",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "academic_year_id",
            sa.Integer(),
            sa.ForeignKey("academic_years.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "classroom_id",
            sa.Integer(),
            sa.ForeignKey("classrooms.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("assessment_type", sa.String(length=20), nullable=False, server_default="MARKS"),
        sa.Column("default_max_marks", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("default_passing_marks", sa.Integer(), nullable=False, server_default="35"),
        sa.Column("weightage_percent", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("skill_categories_json", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("is_timetable_published", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("timetable_published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("academic_year_id", "classroom_id", "name", name="uq_exam_pattern_year_class_name"),
    )
    op.create_index("ix_exam_patterns_id", "exam_patterns", ["id"])
    op.create_index("ix_exam_patterns_academic_year_id", "exam_patterns", ["academic_year_id"])
    op.create_index("ix_exam_patterns_classroom_id", "exam_patterns", ["classroom_id"])

    op.create_table(
        "grading_rules",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "academic_year_id",
            sa.Integer(),
            sa.ForeignKey("academic_years.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("applies_to", sa.String(length=20), nullable=False, server_default="PRIMARY"),
        sa.Column("grade_label", sa.String(length=40), nullable=False),
        sa.Column("min_percentage", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("max_percentage", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("remarks_hint", sa.String(length=160), nullable=False, server_default=""),
        sa.Column("is_passing", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("academic_year_id", "applies_to", "grade_label", name="uq_grading_rule_year_scope_label"),
    )
    op.create_index("ix_grading_rules_id", "grading_rules", ["id"])
    op.create_index("ix_grading_rules_academic_year_id", "grading_rules", ["academic_year_id"])

    op.create_table(
        "exam_schedules",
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
        sa.Column("teacher_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("exam_date", sa.Date(), nullable=False),
        sa.Column("start_time", sa.String(length=10), nullable=False, server_default="09:30"),
        sa.Column("end_time", sa.String(length=10), nullable=False, server_default="11:00"),
        sa.Column("max_marks", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("passing_marks", sa.Integer(), nullable=False, default=35, server_default="35"),
        sa.Column("room_note", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("exam_pattern_id", "subject_id", name="uq_exam_schedule_pattern_subject"),
    )
    op.create_index("ix_exam_schedules_id", "exam_schedules", ["id"])
    op.create_index("ix_exam_schedules_academic_year_id", "exam_schedules", ["academic_year_id"])
    op.create_index("ix_exam_schedules_exam_pattern_id", "exam_schedules", ["exam_pattern_id"])
    op.create_index("ix_exam_schedules_classroom_id", "exam_schedules", ["classroom_id"])
    op.create_index("ix_exam_schedules_subject_id", "exam_schedules", ["subject_id"])
    op.create_index("ix_exam_schedules_teacher_id", "exam_schedules", ["teacher_id"])
    op.create_index("ix_exam_schedules_exam_date", "exam_schedules", ["exam_date"])


def downgrade() -> None:
    op.drop_table("exam_schedules")
    op.drop_table("grading_rules")
    op.drop_table("exam_patterns")
