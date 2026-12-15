"""Add parent feedback, teacher attendance, holidays calendar, and fee reminder logs

Revision ID: 0004_feedback_teacher_att_holidays
Revises: 0003_widen_billing_month
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0004_feedback_teacher_att_holidays"
down_revision: Union[str, None] = "0003_widen_billing_month"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "parent_feedback",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("child_id", sa.Integer(), sa.ForeignKey("children.id"), nullable=True),
        sa.Column("parent_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("category", sa.String(length=40), nullable=False, server_default="Academics"),
        sa.Column("subject", sa.String(length=160), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="OPEN"),
        sa.Column("staff_response", sa.Text(), nullable=False, server_default=""),
        sa.Column("responded_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_parent_feedback_id", "parent_feedback", ["id"])
    op.create_index("ix_parent_feedback_child_id", "parent_feedback", ["child_id"])
    op.create_index("ix_parent_feedback_parent_id", "parent_feedback", ["parent_id"])

    op.create_table(
        "teacher_attendance",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("teacher_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("attendance_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="PRESENT"),
        sa.Column("check_in_time", sa.String(length=20), nullable=False, server_default=""),
        sa.Column("check_out_time", sa.String(length=20), nullable=False, server_default=""),
        sa.Column("remarks", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("marked_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.UniqueConstraint("teacher_id", "attendance_date", name="uq_teacher_attendance_date"),
    )
    op.create_index("ix_teacher_attendance_id", "teacher_attendance", ["id"])
    op.create_index("ix_teacher_attendance_teacher_id", "teacher_attendance", ["teacher_id"])
    op.create_index("ix_teacher_attendance_attendance_date", "teacher_attendance", ["attendance_date"])

    op.create_table(
        "holidays",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("holiday_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("category", sa.String(length=40), nullable=False, server_default="Festival"),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_holidays_id", "holidays", ["id"])
    op.create_index("ix_holidays_holiday_date", "holidays", ["holiday_date"])

    op.create_table(
        "fee_reminder_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("invoice_id", sa.Integer(), sa.ForeignKey("fee_invoices.id", ondelete="CASCADE"), nullable=False),
        sa.Column("child_id", sa.Integer(), sa.ForeignKey("children.id", ondelete="CASCADE"), nullable=False),
        sa.Column("parent_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("reminder_date", sa.Date(), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("channel", sa.String(length=30), nullable=False, server_default="IN_APP"),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("invoice_id", "reminder_date", name="uq_fee_reminder_invoice_date"),
    )
    op.create_index("ix_fee_reminder_logs_id", "fee_reminder_logs", ["id"])
    op.create_index("ix_fee_reminder_logs_invoice_id", "fee_reminder_logs", ["invoice_id"])
    op.create_index("ix_fee_reminder_logs_reminder_date", "fee_reminder_logs", ["reminder_date"])


def downgrade() -> None:
    op.drop_table("fee_reminder_logs")
    op.drop_table("holidays")
    op.drop_table("teacher_attendance")
    op.drop_table("parent_feedback")
