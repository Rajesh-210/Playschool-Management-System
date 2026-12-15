"""Tiered fee structure, 3-term billing, and INR invoice management routes."""

from datetime import date, timedelta
from decimal import Decimal
from email.message import EmailMessage
import smtplib
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.auth import require_roles
from app.config import get_settings
from app.database import get_db
from app.models import Child, FeeInvoice, FeeReminderLog, User
from app.schemas import (
    FeeInvoiceCreate,
    FeeInvoiceOut,
    FeeInvoiceUpdate,
    FeePaymentUpdate,
    FeePlanGenerateRequest,
    FeeReminderDispatchOut,
    FeeReminderOut,
    FeeTierOut,
)

router = APIRouter(prefix="/fees", tags=["Fees & Billing"])

FEE_TIERS: list[dict] = [
    {
        "tier_name": "Pre-Primary (Playgroup – UKG)",
        "standards": ["Playgroup", "Nursery", "LKG", "UKG"],
        "annual_tuition": Decimal("40000.00"),
        "term_1_tuition": Decimal("14000.00"),
        "term_2_tuition": Decimal("13000.00"),
        "term_3_tuition": Decimal("13000.00"),
        "admission_fee": Decimal("5000.00"),
        "books_uniform_fee": Decimal("10000.00"),
        "activity_fee": Decimal("3000.00"),
    },
    {
        "tier_name": "Primary Junior (1st & 2nd Std)",
        "standards": ["1st Std", "2nd Std"],
        "annual_tuition": Decimal("46000.00"),
        "term_1_tuition": Decimal("16000.00"),
        "term_2_tuition": Decimal("15000.00"),
        "term_3_tuition": Decimal("15000.00"),
        "admission_fee": Decimal("5000.00"),
        "books_uniform_fee": Decimal("11000.00"),
        "activity_fee": Decimal("3500.00"),
    },
    {
        "tier_name": "Primary Middle (3rd & 4th Std)",
        "standards": ["3rd Std", "4th Std"],
        "annual_tuition": Decimal("50000.00"),
        "term_1_tuition": Decimal("18000.00"),
        "term_2_tuition": Decimal("16000.00"),
        "term_3_tuition": Decimal("16000.00"),
        "admission_fee": Decimal("5000.00"),
        "books_uniform_fee": Decimal("12000.00"),
        "activity_fee": Decimal("4000.00"),
    },
    {
        "tier_name": "Primary Senior (5th Std)",
        "standards": ["5th Std"],
        "annual_tuition": Decimal("54000.00"),
        "term_1_tuition": Decimal("18000.00"),
        "term_2_tuition": Decimal("18000.00"),
        "term_3_tuition": Decimal("18000.00"),
        "admission_fee": Decimal("5000.00"),
        "books_uniform_fee": Decimal("12500.00"),
        "activity_fee": Decimal("4000.00"),
    },
    {
        "tier_name": "Middle School (6th – 8th Std)",
        "standards": ["6th Std", "7th Std", "8th Std"],
        "annual_tuition": Decimal("60000.00"),
        "term_1_tuition": Decimal("20000.00"),
        "term_2_tuition": Decimal("20000.00"),
        "term_3_tuition": Decimal("20000.00"),
        "admission_fee": Decimal("5000.00"),
        "books_uniform_fee": Decimal("13500.00"),
        "activity_fee": Decimal("4500.00"),
    },
    {
        "tier_name": "High & Senior (9th – 12th Std)",
        "standards": ["9th Std", "10th Std", "11th Std", "12th Std"],
        "annual_tuition": Decimal("68000.00"),
        "term_1_tuition": Decimal("24000.00"),
        "term_2_tuition": Decimal("22000.00"),
        "term_3_tuition": Decimal("22000.00"),
        "admission_fee": Decimal("5000.00"),
        "books_uniform_fee": Decimal("15000.00"),
        "activity_fee": Decimal("5000.00"),
    },
]


def _get_tier_for_program(program_level: str) -> dict:
    for tier in FEE_TIERS:
        if program_level in tier["standards"]:
            return tier
    return FEE_TIERS[0]


def _to_invoice_out(inv: FeeInvoice) -> FeeInvoiceOut:
    child = inv.child
    return FeeInvoiceOut(
        id=inv.id,
        invoice_number=inv.invoice_number,
        child_id=inv.child_id,
        child_name=f"{child.first_name} {child.last_name}" if child else "",
        parent_name=child.parent.full_name if child and child.parent else "",
        classroom_name=child.classroom.name if child and child.classroom else "",
        program_level=child.classroom.program_level if child and child.classroom else "",
        invoice_type=inv.invoice_type,
        billing_month=inv.billing_month,
        admission_fee=float(inv.admission_fee),
        books_uniform_fee=float(inv.books_uniform_fee),
        activity_fee=float(inv.activity_fee),
        tuition_amount=float(inv.tuition_amount),
        meal_transport_amount=float(inv.meal_transport_amount),
        total_amount=float(inv.total_amount),
        due_date=inv.due_date,
        status=inv.status,
        paid_date=inv.paid_date,
        payment_method=inv.payment_method,
        notes=inv.notes,
    )


@router.get("/structure", response_model=list[FeeTierOut])
def get_fee_structure(_: User = Depends(require_roles("ADMIN", "PARENT"))) -> list[FeeTierOut]:
    """Return official Edu Vedha tiered fee structure per standard."""
    out: list[FeeTierOut] = []
    for t in FEE_TIERS:
        total_y1 = (
            t["annual_tuition"] + t["admission_fee"] + t["books_uniform_fee"] + t["activity_fee"]
        )
        out.append(
            FeeTierOut(
                tier_name=t["tier_name"],
                standards=t["standards"],
                annual_tuition=float(t["annual_tuition"]),
                term_1_tuition=float(t["term_1_tuition"]),
                min_joining_tuition=float(t["term_1_tuition"] / Decimal("2")),
                term_2_tuition=float(t["term_2_tuition"]),
                term_3_tuition=float(t["term_3_tuition"]),
                admission_fee=float(t["admission_fee"]),
                books_uniform_fee=float(t["books_uniform_fee"]),
                activity_fee=float(t["activity_fee"]),
                total_year_1=float(total_y1),
            )
        )
    return out


def _build_reminder_message(
    child_name: str, billing_month: str, total_amount: float, due_date: date, days_until_due: int
) -> tuple[str, str]:
    amount_str = f"₹{total_amount:,.0f}"
    if days_until_due < 0:
        return (
            "OVERDUE",
            f"Overdue Alert: Term fee ({billing_month}) of {amount_str} for {child_name} was due on {due_date.isoformat()}. Please pay at the earliest.",
        )
    if days_until_due == 0:
        return (
            "DUE_TODAY",
            f"Due Today: Term fee ({billing_month}) of {amount_str} for {child_name} is due on {due_date.isoformat()}. Please make an on-time payment.",
        )
    return (
        "DUE_SOON",
        f"Reminder: Term fee ({billing_month}) of {amount_str} for {child_name} is due on {due_date.isoformat()} (in {days_until_due} day(s)). Please make an on-time payment.",
    )


def _evaluate_reminders(
    db: Session,
    current_user: User,
    check_date: date,
    days_before: int,
    auto_log: bool = False,
) -> list[FeeReminderOut]:
    cutoff_date = check_date + timedelta(days=days_before)
    stmt = (
        select(FeeInvoice)
        .join(Child)
        .options(
            joinedload(FeeInvoice.child).joinedload(Child.parent),
            joinedload(FeeInvoice.child).joinedload(Child.classroom),
        )
        .where(
            FeeInvoice.status.in_(["PENDING", "OVERDUE"]),
            FeeInvoice.due_date <= cutoff_date,
        )
        .order_by(FeeInvoice.due_date.asc(), FeeInvoice.id.asc())
    )
    if current_user.role == "PARENT":
        stmt = stmt.where(Child.parent_id == current_user.id)

    due_invoices = db.scalars(stmt).unique().all()
    if not due_invoices:
        return []

    invoice_ids = [inv.id for inv in due_invoices]
    existing_logs = {
        log.invoice_id: log
        for log in db.scalars(
            select(FeeReminderLog)
            .where(FeeReminderLog.invoice_id.in_(invoice_ids))
            .order_by(FeeReminderLog.sent_at.asc())
        ).all()
    }
    today_logged_ids = {
        log.invoice_id
        for log in db.scalars(
            select(FeeReminderLog).where(
                FeeReminderLog.invoice_id.in_(invoice_ids),
                FeeReminderLog.reminder_date == check_date,
            )
        ).all()
    }

    reminders: list[FeeReminderOut] = []
    created_logs = False
    for inv in due_invoices:
        child = inv.child
        parent = child.parent if child else None
        if not child or not parent:
            continue
        child_name = f"{child.first_name} {child.last_name}"
        days_until_due = (inv.due_date - check_date).days
        urgency, msg = _build_reminder_message(
            child_name, inv.billing_month, float(inv.total_amount), inv.due_date, days_until_due
        )

        if auto_log and inv.id not in today_logged_ids:
            new_log = FeeReminderLog(
                invoice_id=inv.id,
                child_id=child.id,
                parent_id=parent.id,
                reminder_date=check_date,
                due_date=inv.due_date,
                message=msg,
                channel="IN_APP",
            )
            db.add(new_log)
            existing_logs[inv.id] = new_log
            today_logged_ids.add(inv.id)
            created_logs = True

        logged = existing_logs.get(inv.id)
        reminders.append(
            FeeReminderOut(
                invoice_id=inv.id,
                invoice_number=inv.invoice_number,
                child_id=child.id,
                child_name=child_name,
                classroom_name=child.classroom.name if child.classroom else "",
                parent_id=parent.id,
                parent_name=parent.full_name,
                parent_email=parent.email,
                parent_phone=parent.phone,
                billing_month=inv.billing_month,
                total_amount=float(inv.total_amount),
                due_date=inv.due_date,
                days_until_due=days_until_due,
                urgency=urgency,  # type: ignore[arg-type]
                message=msg,
                notified_at=logged.sent_at if logged else None,
            )
        )

    if created_logs:
        db.commit()
    return reminders


def _send_smtp_reminder(to_email: str, subject: str, body: str) -> bool:
    settings = get_settings()
    if not settings.smtp_host or not settings.smtp_from:
        return False
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from
    msg["To"] = to_email
    msg.set_content(body)
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
            server.starttls()
            if settings.smtp_user and settings.smtp_password:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        return True
    except OSError:
        return False


@router.get("/reminders", response_model=list[FeeReminderOut])
def get_upcoming_fee_reminders(
    as_of_date: date | None = Query(default=None),
    days_before: int = Query(default=3, ge=0, le=30),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "PARENT")),
) -> list[FeeReminderOut]:
    """Return automated 3-day-advance and overdue term fee reminders for parents & staff."""
    check_date = as_of_date or date.today()
    return _evaluate_reminders(db, current_user, check_date, days_before, auto_log=True)


@router.post("/reminders/dispatch", response_model=FeeReminderDispatchOut)
def dispatch_fee_reminders(
    as_of_date: date | None = Query(default=None),
    days_before: int = Query(default=3, ge=0, le=30),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN")),
) -> FeeReminderDispatchOut:
    """Trigger/sync automated 3-day term fee reminders (and send emails if SMTP is configured)."""
    check_date = as_of_date or date.today()
    reminders = _evaluate_reminders(db, current_user, check_date, days_before, auto_log=True)
    email_sent = 0
    for rem in reminders:
        sent = _send_smtp_reminder(
            rem.parent_email,
            f"Edu Vedha Fee Reminder: {rem.billing_month} due on {rem.due_date.isoformat()}",
            f"Dear {rem.parent_name},\n\n{rem.message}\n\nThank you,\nEdu Vedha International Play School",
        )
        if sent:
            email_sent += 1
    return FeeReminderDispatchOut(
        as_of_date=check_date,
        days_before=days_before,
        dispatched_count=len(reminders),
        email_sent_count=email_sent,
        reminders=reminders,
    )


@router.get("", response_model=list[FeeInvoiceOut])
def list_invoices(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "PARENT")),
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
    """Generate a new itemized INR fee invoice for a student (ADMIN only)."""
    child = db.get(Child, payload.child_id)
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")

    next_seq = (db.scalar(select(func.max(FeeInvoice.id))) or 0) + 1201
    invoice_number = f"INV-{payload.due_date.year}-{next_seq}"
    total_amount = (
        payload.admission_fee
        + payload.books_uniform_fee
        + payload.activity_fee
        + payload.tuition_amount
        + payload.meal_transport_amount
    )

    invoice = FeeInvoice(
        invoice_number=invoice_number,
        child_id=payload.child_id,
        invoice_type=payload.invoice_type,
        billing_month=payload.billing_month.strip(),
        admission_fee=payload.admission_fee,
        books_uniform_fee=payload.books_uniform_fee,
        activity_fee=payload.activity_fee,
        tuition_amount=payload.tuition_amount,
        meal_transport_amount=payload.meal_transport_amount,
        total_amount=total_amount,
        due_date=payload.due_date,
        status="PENDING",
        notes=payload.notes.strip(),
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


@router.post("/generate-plan", response_model=list[FeeInvoiceOut], status_code=status.HTTP_201_CREATED)
def generate_joining_and_term_plan(
    payload: FeePlanGenerateRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> list[FeeInvoiceOut]:
    """Generate Joining Day + 3-Term tuition schedule automatically for a student's standard."""
    child = db.scalar(
        select(Child).options(joinedload(Child.classroom)).where(Child.id == payload.child_id)
    )
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")

    program_level = child.classroom.program_level if child.classroom else "Playgroup"
    tier = _get_tier_for_program(program_level)

    annual_tuition = payload.custom_annual_tuition or tier["annual_tuition"]
    term_1_full = (
        (annual_tuition * Decimal("0.35")).quantize(Decimal("1."))
        if payload.custom_annual_tuition
        else tier["term_1_tuition"]
    )
    min_joining_tuition = (term_1_full / Decimal("2")).quantize(Decimal("0.01"))

    if payload.joining_tuition_amount is not None:
        if payload.joining_tuition_amount < min_joining_tuition:
            raise HTTPException(
                status_code=400,
                detail=f"Joining day tuition must be at least 50% of Term 1 (₹{min_joining_tuition})",
            )
        if payload.joining_tuition_amount > annual_tuition:
            raise HTTPException(
                status_code=400,
                detail="Joining day tuition cannot exceed annual tuition",
            )
        joining_tuition = payload.joining_tuition_amount
        remaining_tuition = annual_tuition - joining_tuition
        term_2_tuition = (remaining_tuition / Decimal("2")).quantize(Decimal("0.01"))
        term_3_tuition = remaining_tuition - term_2_tuition
        joining_label = "Joining Day (1st Term + Adm + Books/Uniform + Activity)"
        joining_note = (
            f"₹{joining_tuition} 1st Term tuition paid on joining day; remaining tuition split across Term 2 & Term 3."
        )
    elif payload.joining_tuition_mode == "HALF_TERM_1":
        joining_tuition = min_joining_tuition
        remaining_tuition = annual_tuition - joining_tuition
        term_2_tuition = (remaining_tuition / Decimal("2")).quantize(Decimal("0.01"))
        term_3_tuition = remaining_tuition - term_2_tuition
        joining_label = "Joining Day (50% 1st Term + Adm + Books/Uniform + Activity)"
        joining_note = "Includes 50% of Term 1 tuition; remaining tuition split across Term 2 & Term 3."
    else:
        joining_tuition = term_1_full
        remaining_tuition = annual_tuition - joining_tuition
        term_2_tuition = (
            (remaining_tuition / Decimal("2")).quantize(Decimal("0.01"))
            if payload.custom_annual_tuition
            else tier["term_2_tuition"]
        )
        term_3_tuition = remaining_tuition - term_2_tuition
        joining_label = "Joining Day (1st Term + Adm + Books/Uniform + Activity)"
        joining_note = "Includes full 1st Term tuition; Term 2 & Term 3 due every 3 months."

    adm_fee = tier["admission_fee"] if payload.include_admission_fee else Decimal("0.00")
    books_fee = tier["books_uniform_fee"]
    act_fee = tier["activity_fee"]

    base_seq = (db.scalar(select(func.max(FeeInvoice.id))) or 0) + 1201
    year = payload.joining_date.year

    items = [
        FeeInvoice(
            invoice_number=f"INV-{year}-{base_seq}",
            child_id=child.id,
            invoice_type="JOINING_DAY",
            billing_month=joining_label,
            admission_fee=adm_fee,
            books_uniform_fee=books_fee,
            activity_fee=act_fee,
            tuition_amount=joining_tuition,
            meal_transport_amount=Decimal("0.00"),
            total_amount=adm_fee + books_fee + act_fee + joining_tuition,
            due_date=payload.joining_date,
            status="PENDING",
            notes=f"{program_level}: {joining_note} Activities: Tours, Picnics, Drawing, Dance & Taekwondo.",
        ),
        FeeInvoice(
            invoice_number=f"INV-{year}-{base_seq + 1}",
            child_id=child.id,
            invoice_type="TERM_2",
            billing_month="Term 2 Tuition (Month 4–6)",
            admission_fee=Decimal("0.00"),
            books_uniform_fee=Decimal("0.00"),
            activity_fee=Decimal("0.00"),
            tuition_amount=term_2_tuition,
            meal_transport_amount=Decimal("0.00"),
            total_amount=term_2_tuition,
            due_date=payload.joining_date + timedelta(days=90),
            status="PENDING",
            notes=f"{program_level}: 2nd Term tuition installment (every 3 months).",
        ),
        FeeInvoice(
            invoice_number=f"INV-{year}-{base_seq + 2}",
            child_id=child.id,
            invoice_type="TERM_3",
            billing_month="Term 3 Tuition (Month 7–9)",
            admission_fee=Decimal("0.00"),
            books_uniform_fee=Decimal("0.00"),
            activity_fee=Decimal("0.00"),
            tuition_amount=term_3_tuition,
            meal_transport_amount=Decimal("0.00"),
            total_amount=term_3_tuition,
            due_date=payload.joining_date + timedelta(days=180),
            status="PENDING",
            notes=f"{program_level}: 3rd Term final tuition installment.",
        ),
    ]
    db.add_all(items)
    db.commit()

    created_ids = [inv.id for inv in items]
    loaded = db.scalars(
        select(FeeInvoice)
        .options(
            joinedload(FeeInvoice.child).joinedload(Child.parent),
            joinedload(FeeInvoice.child).joinedload(Child.classroom),
        )
        .where(FeeInvoice.id.in_(created_ids))
        .order_by(FeeInvoice.id)
    ).unique().all()
    return [_to_invoice_out(inv) for inv in loaded]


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


@router.patch("/{invoice_id}", response_model=FeeInvoiceOut)
def update_invoice(
    invoice_id: int,
    payload: FeeInvoiceUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> FeeInvoiceOut:
    """Edit an invoice's amounts, due date, status, or notes and recalculate total (ADMIN only)."""
    invoice = db.get(FeeInvoice, invoice_id)
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(invoice, field, value.strip() if isinstance(value, str) else value)

    invoice.total_amount = (
        invoice.admission_fee
        + invoice.books_uniform_fee
        + invoice.activity_fee
        + invoice.tuition_amount
        + invoice.meal_transport_amount
    )

    if invoice.status == "PAID":
        if not invoice.payment_method:
            invoice.payment_method = "UPI"
        if invoice.paid_date is None:
            invoice.paid_date = date.today()
    elif "status" in updates:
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


@router.delete("/{invoice_id}")
def delete_invoice(
    invoice_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> dict[str, str]:
    """Delete a mistaken fee invoice (ADMIN only)."""
    invoice = db.get(FeeInvoice, invoice_id)
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    db.delete(invoice)
    db.commit()
    return {"message": "Invoice deleted successfully"}
