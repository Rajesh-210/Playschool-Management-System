"""Add itemized joining-day and term fee columns

Revision ID: 0002_itemized_fee_structure
Revises: 0001_initial_schema
Create Date: 2026-12-14
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0002_itemized_fee_structure"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "fee_invoices",
        sa.Column("invoice_type", sa.String(length=30), nullable=False, server_default="TERM_1"),
    )
    op.add_column(
        "fee_invoices",
        sa.Column("admission_fee", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
    )
    op.add_column(
        "fee_invoices",
        sa.Column("books_uniform_fee", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
    )
    op.add_column(
        "fee_invoices",
        sa.Column("activity_fee", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
    )
    op.add_column(
        "fee_invoices",
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
    )


def downgrade() -> None:
    op.drop_column("fee_invoices", "notes")
    op.drop_column("fee_invoices", "activity_fee")
    op.drop_column("fee_invoices", "books_uniform_fee")
    op.drop_column("fee_invoices", "admission_fee")
    op.drop_column("fee_invoices", "invoice_type")
