"""Initial playschool schema

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-14
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=180), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_role", "users", ["role"], unique=False)

    op.create_table(
        "classrooms",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=80), nullable=False, unique=True),
        sa.Column("program_level", sa.String(length=40), nullable=False),
        sa.Column("age_group", sa.String(length=40), nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=False, server_default="15"),
        sa.Column("lead_teacher_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
    )

    op.create_table(
        "children",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("first_name", sa.String(length=80), nullable=False),
        sa.Column("last_name", sa.String(length=80), nullable=False),
        sa.Column("date_of_birth", sa.Date(), nullable=False),
        sa.Column("gender", sa.String(length=20), nullable=False),
        sa.Column("blood_group", sa.String(length=10), nullable=False),
        sa.Column("allergies", sa.String(length=255), nullable=False),
        sa.Column("medical_notes", sa.Text(), nullable=False),
        sa.Column("emergency_contact_name", sa.String(length=120), nullable=False),
        sa.Column("emergency_contact_phone", sa.String(length=30), nullable=False),
        sa.Column("authorized_pickup_persons", sa.String(length=255), nullable=False),
        sa.Column("parent_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("classroom_id", sa.Integer(), sa.ForeignKey("classrooms.id"), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("enrolled_on", sa.Date(), nullable=False),
    )
    op.create_index("ix_children_parent_id", "children", ["parent_id"], unique=False)
    op.create_index("ix_children_classroom_id", "children", ["classroom_id"], unique=False)

    op.create_table(
        "attendance",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("child_id", sa.Integer(), sa.ForeignKey("children.id"), nullable=False),
        sa.Column("attendance_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("check_in_time", sa.String(length=20), nullable=False),
        sa.Column("check_out_time", sa.String(length=20), nullable=False),
        sa.Column("dropped_by", sa.String(length=120), nullable=False),
        sa.Column("picked_up_by", sa.String(length=120), nullable=False),
        sa.Column("marked_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.UniqueConstraint("child_id", "attendance_date", name="uq_child_attendance_date"),
    )
    op.create_index("ix_attendance_child_id", "attendance", ["child_id"], unique=False)
    op.create_index("ix_attendance_date", "attendance", ["attendance_date"], unique=False)

    op.create_table(
        "daily_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("child_id", sa.Integer(), sa.ForeignKey("children.id"), nullable=False),
        sa.Column("log_date", sa.Date(), nullable=False),
        sa.Column("mood", sa.String(length=30), nullable=False),
        sa.Column("meal_status", sa.String(length=30), nullable=False),
        sa.Column("meal_notes", sa.Text(), nullable=False),
        sa.Column("nap_duration", sa.String(length=80), nullable=False),
        sa.Column("potty_status", sa.String(length=160), nullable=False),
        sa.Column("activities_summary", sa.Text(), nullable=False),
        sa.Column("teacher_notes", sa.Text(), nullable=False),
        sa.Column("logged_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
    )
    op.create_index("ix_daily_logs_child_id", "daily_logs", ["child_id"], unique=False)
    op.create_index("ix_daily_logs_log_date", "daily_logs", ["log_date"], unique=False)

    op.create_table(
        "fee_invoices",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("invoice_number", sa.String(length=40), nullable=False, unique=True),
        sa.Column("child_id", sa.Integer(), sa.ForeignKey("children.id"), nullable=False),
        sa.Column("billing_month", sa.String(length=40), nullable=False),
        sa.Column("tuition_amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("meal_transport_amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("total_amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("paid_date", sa.Date(), nullable=True),
        sa.Column("payment_method", sa.String(length=40), nullable=False),
    )
    op.create_index("ix_fee_invoices_child_id", "fee_invoices", ["child_id"], unique=False)

    op.create_table(
        "announcements",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("target_audience", sa.String(length=80), nullable=False),
        sa.Column("classroom_id", sa.Integer(), sa.ForeignKey("classrooms.id"), nullable=True),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "leave_requests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("child_id", sa.Integer(), sa.ForeignKey("children.id"), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("reviewed_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_leave_requests_child_id", "leave_requests", ["child_id"], unique=False)

    op.create_table(
        "admission_enquiries",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("child_name", sa.String(length=120), nullable=False),
        sa.Column("date_of_birth", sa.Date(), nullable=False),
        sa.Column("program_level", sa.String(length=40), nullable=False),
        sa.Column("parent_name", sa.String(length=120), nullable=False),
        sa.Column("parent_phone", sa.String(length=30), nullable=False),
        sa.Column("parent_email", sa.String(length=180), nullable=False),
        sa.Column("preferred_visit_date", sa.Date(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("admission_enquiries")
    op.drop_index("ix_leave_requests_child_id", table_name="leave_requests")
    op.drop_table("leave_requests")
    op.drop_table("announcements")
    op.drop_index("ix_fee_invoices_child_id", table_name="fee_invoices")
    op.drop_table("fee_invoices")
    op.drop_index("ix_daily_logs_log_date", table_name="daily_logs")
    op.drop_index("ix_daily_logs_child_id", table_name="daily_logs")
    op.drop_table("daily_logs")
    op.drop_index("ix_attendance_date", table_name="attendance")
    op.drop_index("ix_attendance_child_id", table_name="attendance")
    op.drop_table("attendance")
    op.drop_index("ix_children_classroom_id", table_name="children")
    op.drop_index("ix_children_parent_id", table_name="children")
    op.drop_table("children")
    op.drop_table("classrooms")
    op.drop_index("ix_users_role", table_name="users")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
