"""Support teacher and parent leave requests with nullable child_id

Revision ID: 0005_teacher_student_leaves
Revises: 0004_feedback_holidays_att
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0005_teacher_student_leaves"
down_revision: Union[str, None] = "0004_feedback_holidays_att"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("leave_requests") as batch_op:
        batch_op.alter_column("child_id", existing_type=sa.Integer(), nullable=True)
        batch_op.add_column(sa.Column("user_id", sa.Integer(), nullable=True))
        batch_op.add_column(
            sa.Column("requester_role", sa.String(length=20), nullable=False, server_default="PARENT")
        )
        batch_op.create_foreign_key("fk_leave_requests_user_id", "users", ["user_id"], ["id"])
    op.create_index("ix_leave_requests_user_id", "leave_requests", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_leave_requests_user_id", table_name="leave_requests")
    with op.batch_alter_table("leave_requests") as batch_op:
        batch_op.drop_constraint("fk_leave_requests_user_id", type_="foreignkey")
        batch_op.drop_column("requester_role")
        batch_op.drop_column("user_id")
        batch_op.alter_column("child_id", existing_type=sa.Integer(), nullable=False)
