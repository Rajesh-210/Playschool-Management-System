"""Add teacher_id assignment column to parent_feedback

Revision ID: 0006_feedback_teacher_id
Revises: 0005_teacher_student_leaves
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0006_feedback_teacher_id"
down_revision: Union[str, None] = "0005_teacher_student_leaves"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("parent_feedback") as batch_op:
        batch_op.add_column(sa.Column("teacher_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key("fk_parent_feedback_teacher_id", "users", ["teacher_id"], ["id"])
    op.create_index("ix_parent_feedback_teacher_id", "parent_feedback", ["teacher_id"])


def downgrade() -> None:
    op.drop_index("ix_parent_feedback_teacher_id", table_name="parent_feedback")
    with op.batch_alter_table("parent_feedback") as batch_op:
        batch_op.drop_constraint("fk_parent_feedback_teacher_id", type_="foreignkey")
        batch_op.drop_column("teacher_id")
