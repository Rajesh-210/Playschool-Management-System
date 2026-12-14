"""Widen fee_invoices.billing_month to 120 characters

Revision ID: 0003_widen_billing_month
Revises: 0002_itemized_fee_structure
Create Date: 2026-12-14
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0003_widen_billing_month"
down_revision: Union[str, None] = "0002_itemized_fee_structure"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("fee_invoices") as batch_op:
        batch_op.alter_column(
            "billing_month",
            existing_type=sa.String(length=40),
            type_=sa.String(length=120),
            existing_nullable=False,
        )


def downgrade() -> None:
    with op.batch_alter_table("fee_invoices") as batch_op:
        batch_op.alter_column(
            "billing_month",
            existing_type=sa.String(length=120),
            type_=sa.String(length=40),
            existing_nullable=False,
        )
