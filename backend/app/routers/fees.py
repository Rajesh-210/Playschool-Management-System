"""Fee billing and INR invoice management routes."""

from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Child, FeeInvoice, User
from app.schemas import FeeInvoiceCreate, FeeInvoiceOut, FeePaymentUpdate

router = APIRouter(prefix="/fees", tags=["Fees & Billing"])


def _to_invoice_out(inv: FeeInvoice) -> FeeInvoiceOut:
    child = inv.child
    return FeeInvoiceOut(
        id=inv.id,
        invoice_number=inv.invoice_number,
        child_id=inv.child_id,
        child_name=f"{child.first_name} {child.last_name}" if child else "",
        parent_name=child.parent.full_name if child and child.parent else "",
        classroom_name=child.classroom.name if child and child.classroom else "",
        billing_month=inv.billing_month,
        tuition_amount=float(inv.tuition_amount),
        meal_transport_amount=float(inv.meal_transport_amount),
        total_amount=float(inv.total_amount),
        due_date=inv.due_date,
        status=inv.status,
        paid_date=inv.paid_date,
        payment_method=inv.payment_method,
    )


@router.get("", response_model=list[FeeInvoiceOut])
def list_invoices(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[FeeInvoiceOut]:
    """List fee invoices (parents only see their own children's invoices)."""
    stmt = (
        select(FeeInvoice)
        .join(Child)
        .options(
            joinedload(FeeInvoice.child).joinedload(Child.parent),
            joinedload(FeeInvoice.child).joinedload(Child.classroom),
        )
        .order_by(FeeInvoice.id.desc())
    )
    if status_filter:
        stmt = stmt.where(FeeInvoice.status == status_filter.upper())
    if current_user.role == "PARENT":
        stmt = stmt.where(Child.parent_id == current_user.id)

    invoices = db.scalars(stmt).unique().all()
    return [_to_invoice_out(inv) for inv in invoices]


@router.post("", response_model=FeeInvoiceOut, status_code=status.HTTP_201_CREATED)
def create_invoice(
    payload: FeeInvoiceCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> FeeInvoiceOut:
    """Generate a new INR fee invoice for a student (ADMIN only)."""
    child = db.get(Child, payload.child_id)
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")

    next_seq = (db.scalar(select(func.max(FeeInvoice.id))) or 0) + 1201
    invoice_number = f"INV-{payload.due_date.year}-{next_seq}"
    total_amount = payload.tuition_amount + payload.meal_transport_amount

    invoice = FeeInvoice(
        invoice_number=invoice_number,
        child_id=payload.child_id,
        billing_month=payload.billing_month.strip(),
        tuition_amount=payload.tuition_amount,
        meal_transport_amount=payload.meal_transport_amount,
        total_amount=total_amount,
        due_date=payload.due_date,
        status="PENDING",
    )
    db.add(invoice)
    db.commit()
    loaded = db.scalar(
        select(FeeInvoice)
        .options(
            joinedload(FeeInvoice.child).joinedload(Child.parent),
            joinedload(FeeInvoice.child).joinedload(Child.classroom),
        )
        .where(FeeInvoice.id == invoice.id)
    )
    return _to_invoice_out(loaded)


@router.patch("/{invoice_id}/payment", response_model=FeeInvoiceOut)
def update_invoice_payment(
    invoice_id: int,
    payload: FeePaymentUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> FeeInvoiceOut:
    """Record payment or update invoice status (ADMIN only)."""
    invoice = db.get(FeeInvoice, invoice_id)
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    invoice.status = payload.status
    if payload.status == "PAID":
        invoice.payment_method = payload.payment_method or "UPI"
        invoice.paid_date = payload.paid_date or date.today()
    else:
        invoice.payment_method = ""
        invoice.paid_date = None

    db.commit()
    loaded = db.scalar(
        select(FeeInvoice)
        .options(
            joinedload(FeeInvoice.child).joinedload(Child.parent),
            joinedload(FeeInvoice.child).joinedload(Child.classroom),
        )
        .where(FeeInvoice.id == invoice.id)
    )
    return _to_invoice_out(loaded)
