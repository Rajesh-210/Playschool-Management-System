"""Idempotent database seeder matching the approved Playschool dataset."""

from datetime import date
from decimal import Decimal
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    AdmissionEnquiry,
    Announcement,
    Attendance,
    Child,
    Classroom,
    DailyLog,
    FeeInvoice,
    LeaveRequest,
    User,
)
from app.security import hash_password

DEFAULT_DEMO_PASSWORD = "Password123!"
SEED_TODAY = date(2026, 12, 14)


def seed_database(db: Session) -> None:
    """Populate initial demo data if the database has no users yet."""
    if db.scalar(select(User.id).limit(1)) is not None:
        legacy_map = {
            "admin@littlebloom.edu": "admin@eduvedha.edu",
            "ananya.teacher@littlebloom.edu": "ananya.teacher@eduvedha.edu",
            "priya.teacher@littlebloom.edu": "priya.teacher@eduvedha.edu",
        }
        changed = False
        for old_email, new_email in legacy_map.items():
            legacy_user = db.scalar(select(User).where(User.email == old_email))
            if legacy_user and not db.scalar(select(User).where(User.email == new_email)):
                legacy_user.email = new_email
                changed = True
        if changed:
            db.commit()
        _ensure_primary_classrooms(db)
        _sync_legacy_seeded_invoices(db)
        _seed_enquiries_if_empty(db)
        return

    demo_hash = hash_password(DEFAULT_DEMO_PASSWORD)

    users = [
        User(
            full_name="Meera Nair",
            email="admin@eduvedha.edu",
            phone="+91-9666464601",
            role="ADMIN",
            password_hash=demo_hash,
        ),
        User(
            full_name="Ananya Sharma",
            email="ananya.teacher@eduvedha.edu",
            phone="+91-9666464689",
            role="TEACHER",
            password_hash=demo_hash,
        ),
        User(
            full_name="Priya Verma",
            email="priya.teacher@eduvedha.edu",
            phone="+91-9876500003",
            role="TEACHER",
            password_hash=demo_hash,
        ),
        User(
            full_name="Rajesh Kumar",
            email="rajesh.parent@example.com",
            phone="+91-9876501001",
            role="PARENT",
            password_hash=demo_hash,
        ),
        User(
            full_name="Sneha Patel",
            email="sneha.parent@example.com",
            phone="+91-9876501002",
            role="PARENT",
            password_hash=demo_hash,
        ),
        User(
            full_name="Vikram Reddy",
            email="vikram.parent@example.com",
            phone="+91-9876501003",
            role="PARENT",
            password_hash=demo_hash,
        ),
        User(
            full_name="Divya Iyer",
            email="divya.parent@example.com",
            phone="+91-9876501004",
            role="PARENT",
            password_hash=demo_hash,
        ),
    ]
    db.add_all(users)
    db.flush()

    admin, ananya, priya, rajesh, sneha, vikram, divya = users

    sunshine = Classroom(
        name="Sunshine Room",
        program_level="Playgroup",
        age_group="1.8 – 2.5 yrs",
        capacity=12,
        lead_teacher_id=ananya.id,
    )
    rainbow = Classroom(
        name="Rainbow Room",
        program_level="Nursery",
        age_group="2.5 – 3.5 yrs",
        capacity=15,
        lead_teacher_id=ananya.id,
    )
    starlight = Classroom(
        name="Starlight Room",
        program_level="LKG",
        age_group="3.5 – 4.5 yrs",
        capacity=18,
        lead_teacher_id=priya.id,
    )
    discovery = Classroom(
        name="Discovery Room",
        program_level="UKG",
        age_group="4.5 – 5.5 yrs",
        capacity=18,
        lead_teacher_id=priya.id,
    )
    db.add_all([sunshine, rainbow, starlight, discovery])
    db.flush()

    aarav = Child(
        first_name="Aarav",
        last_name="Kumar",
        date_of_birth=date(2023, 6, 15),
        gender="Male",
        blood_group="B+",
        allergies="Peanuts",
        medical_notes="Strict peanut-free snack policy; carries pediatric antihistamine.",
        emergency_contact_name="Kavita Kumar",
        emergency_contact_phone="+91-9876501099",
        authorized_pickup_persons="Rajesh Kumar, Kavita Kumar",
        parent_id=rajesh.id,
        classroom_id=rainbow.id,
        enrolled_on=date(2026, 6, 1),
    )
    diya = Child(
        first_name="Diya",
        last_name="Kumar",
        date_of_birth=date(2024, 4, 10),
        gender="Female",
        blood_group="B+",
        allergies="None",
        medical_notes="",
        emergency_contact_name="Kavita Kumar",
        emergency_contact_phone="+91-9876501099",
        authorized_pickup_persons="Rajesh Kumar, Kavita Kumar",
        parent_id=rajesh.id,
        classroom_id=sunshine.id,
        enrolled_on=date(2026, 7, 15),
    )
    vivaan = Child(
        first_name="Vivaan",
        last_name="Patel",
        date_of_birth=date(2022, 9, 22),
        gender="Male",
        blood_group="O+",
        allergies="Lactose / Dairy",
        medical_notes="Provide soy milk or dairy-free snacks only.",
        emergency_contact_name="Amit Patel",
        emergency_contact_phone="+91-9876501088",
        authorized_pickup_persons="Sneha Patel, Amit Patel",
        parent_id=sneha.id,
        classroom_id=starlight.id,
        enrolled_on=date(2026, 6, 1),
    )
    reyansh = Child(
        first_name="Reyansh",
        last_name="Reddy",
        date_of_birth=date(2023, 2, 5),
        gender="Male",
        blood_group="A+",
        allergies="None",
        medical_notes="",
        emergency_contact_name="Lakshmi Reddy",
        emergency_contact_phone="+91-9876501077",
        authorized_pickup_persons="Vikram Reddy, Lakshmi Reddy",
        parent_id=vikram.id,
        classroom_id=rainbow.id,
        enrolled_on=date(2026, 6, 10),
    )
    anvi = Child(
        first_name="Anvi",
        last_name="Iyer",
        date_of_birth=date(2021, 11, 18),
        gender="Female",
        blood_group="AB+",
        allergies="Dust / Pollen",
        medical_notes="Avoid dusty outdoor play on high-pollen days.",
        emergency_contact_name="Karthik Iyer",
        emergency_contact_phone="+91-9876501066",
        authorized_pickup_persons="Divya Iyer, Karthik Iyer",
        parent_id=divya.id,
        classroom_id=discovery.id,
        enrolled_on=date(2026, 6, 1),
    )
    kabir = Child(
        first_name="Kabir",
        last_name="Patel",
        date_of_birth=date(2024, 1, 30),
        gender="Male",
        blood_group="O+",
        allergies="None",
        medical_notes="",
        emergency_contact_name="Amit Patel",
        emergency_contact_phone="+91-9876501088",
        authorized_pickup_persons="Sneha Patel, Amit Patel",
        parent_id=sneha.id,
        classroom_id=sunshine.id,
        enrolled_on=date(2026, 8, 1),
    )
    db.add_all([aarav, diya, vivaan, reyansh, anvi, kabir])
    db.flush()

    attendance_rows = [
        Attendance(
            child_id=aarav.id,
            attendance_date=SEED_TODAY,
            status="PRESENT",
            check_in_time="08:55 AM",
            check_out_time="12:45 PM",
            dropped_by="Rajesh Kumar",
            picked_up_by="Kavita Kumar",
            marked_by=ananya.id,
        ),
        Attendance(
            child_id=diya.id,
            attendance_date=SEED_TODAY,
            status="PRESENT",
            check_in_time="08:55 AM",
            check_out_time="12:45 PM",
            dropped_by="Rajesh Kumar",
            picked_up_by="Kavita Kumar",
            marked_by=ananya.id,
        ),
        Attendance(
            child_id=vivaan.id,
            attendance_date=SEED_TODAY,
            status="PRESENT",
            check_in_time="09:10 AM",
            check_out_time="01:00 PM",
            dropped_by="Sneha Patel",
            picked_up_by="Sneha Patel",
            marked_by=priya.id,
        ),
        Attendance(
            child_id=reyansh.id,
            attendance_date=SEED_TODAY,
            status="ABSENT",
            marked_by=ananya.id,
        ),
        Attendance(
            child_id=anvi.id,
            attendance_date=SEED_TODAY,
            status="LATE",
            check_in_time="09:40 AM",
            check_out_time="01:15 PM",
            dropped_by="Divya Iyer",
            picked_up_by="Karthik Iyer",
            marked_by=priya.id,
        ),
        Attendance(
            child_id=kabir.id,
            attendance_date=SEED_TODAY,
            status="PRESENT",
            check_in_time="09:05 AM",
            check_out_time="12:30 PM",
            dropped_by="Sneha Patel",
            picked_up_by="Sneha Patel",
            marked_by=ananya.id,
        ),
    ]
    db.add_all(attendance_rows)

    logs = [
        DailyLog(
            child_id=aarav.id,
            log_date=SEED_TODAY,
            mood="Happy",
            meal_status="All",
            meal_notes="Ate full bowl of fruit salad & idli (peanut-free kitchen verified)",
            nap_duration="11:30 AM - 12:20 PM (50 mins)",
            potty_status="Used restroom independently twice",
            activities_summary="Finger painting (Winter Tree), ABC phonics song, outdoor sandpit play",
            teacher_notes="Aarav shared colors kindly with his table group today!",
            logged_by=ananya.id,
        ),
        DailyLog(
            child_id=diya.id,
            log_date=SEED_TODAY,
            mood="Calm",
            meal_status="Half",
            meal_notes="Finished banana, ate half portion of khichdi",
            nap_duration="11:00 AM - 12:15 PM (75 mins)",
            potty_status="Diaper changed at 10:15 AM and 12:25 PM",
            activities_summary="Shape sorting blocks, sensory water play, story time",
            teacher_notes="Settled in quickly after morning drop-off.",
            logged_by=ananya.id,
        ),
        DailyLog(
            child_id=vivaan.id,
            log_date=SEED_TODAY,
            mood="Happy",
            meal_status="All",
            meal_notes="Dairy-free vegetable pulao & apple slices",
            nap_duration="11:45 AM - 12:30 PM (45 mins)",
            potty_status="Independent restroom use",
            activities_summary="Number counting 1-30, clay modeling, group rhyme circle",
            teacher_notes="Very enthusiastic during puzzle time.",
            logged_by=priya.id,
        ),
        DailyLog(
            child_id=anvi.id,
            log_date=SEED_TODAY,
            mood="Happy",
            meal_status="All",
            meal_notes="Finished full tiffin of poha & orange wedges",
            nap_duration="No nap (quiet reading time)",
            potty_status="Independent",
            activities_summary="Sight-word flashcards, craft origami, show-and-tell practice",
            teacher_notes="Anvi helped arrange the classroom library neatly.",
            logged_by=priya.id,
        ),
    ]
    db.add_all(logs)

    invoices = [
        FeeInvoice(
            invoice_number="INV-2026-1201",
            child_id=aarav.id,
            invoice_type="JOINING_DAY",
            billing_month="Joining Day (1st Term + Adm + Books/Uniform + Activity)",
            admission_fee=Decimal("5000.00"),
            books_uniform_fee=Decimal("10000.00"),
            activity_fee=Decimal("3000.00"),
            tuition_amount=Decimal("14000.00"),
            meal_transport_amount=Decimal("0.00"),
            total_amount=Decimal("32000.00"),
            due_date=date(2026, 12, 10),
            status="PAID",
            paid_date=date(2026, 12, 5),
            payment_method="UPI",
            notes="Nursery: Joining Day package + 1st Term tuition; Activities cover Tours, Picnics, Drawing, Dance & Taekwondo.",
        ),
        FeeInvoice(
            invoice_number="INV-2026-1202",
            child_id=diya.id,
            invoice_type="JOINING_DAY",
            billing_month="Joining Day (1st Term + Adm + Books/Uniform + Activity)",
            admission_fee=Decimal("5000.00"),
            books_uniform_fee=Decimal("10000.00"),
            activity_fee=Decimal("3000.00"),
            tuition_amount=Decimal("14000.00"),
            meal_transport_amount=Decimal("0.00"),
            total_amount=Decimal("32000.00"),
            due_date=date(2026, 12, 10),
            status="PAID",
            paid_date=date(2026, 12, 5),
            payment_method="UPI",
            notes="Playgroup: Joining Day package + 1st Term tuition.",
        ),
        FeeInvoice(
            invoice_number="INV-2026-1203",
            child_id=vivaan.id,
            invoice_type="TERM_2",
            billing_month="Term 2 Tuition (Month 4–6)",
            admission_fee=Decimal("0.00"),
            books_uniform_fee=Decimal("0.00"),
            activity_fee=Decimal("0.00"),
            tuition_amount=Decimal("13000.00"),
            meal_transport_amount=Decimal("0.00"),
            total_amount=Decimal("13000.00"),
            due_date=date(2026, 12, 10),
            status="PENDING",
            notes="LKG: Term 2 tuition installment (every 3 months).",
        ),
        FeeInvoice(
            invoice_number="INV-2026-1204",
            child_id=reyansh.id,
            invoice_type="TERM_2",
            billing_month="Term 2 Tuition (Month 4–6)",
            admission_fee=Decimal("0.00"),
            books_uniform_fee=Decimal("0.00"),
            activity_fee=Decimal("0.00"),
            tuition_amount=Decimal("13000.00"),
            meal_transport_amount=Decimal("0.00"),
            total_amount=Decimal("13000.00"),
            due_date=date(2026, 12, 10),
            status="OVERDUE",
            notes="Nursery: Term 2 tuition installment.",
        ),
        FeeInvoice(
            invoice_number="INV-2026-1205",
            child_id=anvi.id,
            invoice_type="JOINING_DAY",
            billing_month="Joining Day (1st Term + Adm + Books/Uniform + Activity)",
            admission_fee=Decimal("5000.00"),
            books_uniform_fee=Decimal("10000.00"),
            activity_fee=Decimal("3000.00"),
            tuition_amount=Decimal("14000.00"),
            meal_transport_amount=Decimal("0.00"),
            total_amount=Decimal("32000.00"),
            due_date=date(2026, 12, 10),
            status="PAID",
            paid_date=date(2026, 12, 8),
            payment_method="Card",
            notes="UKG: Joining Day package + 1st Term tuition.",
        ),
        FeeInvoice(
            invoice_number="INV-2026-1206",
            child_id=kabir.id,
            invoice_type="JOINING_DAY",
            billing_month="Joining Day (1st Term + Adm + Books/Uniform + Activity)",
            admission_fee=Decimal("5000.00"),
            books_uniform_fee=Decimal("10000.00"),
            activity_fee=Decimal("3000.00"),
            tuition_amount=Decimal("14000.00"),
            meal_transport_amount=Decimal("0.00"),
            total_amount=Decimal("32000.00"),
            due_date=date(2026, 12, 10),
            status="PENDING",
            notes="Playgroup: Joining Day package + 1st Term tuition.",
        ),
    ]
    db.add_all(invoices)

    announcements = [
        Announcement(
            title="Winter Carnival & Sports Day at Vanasthalipuram Campus",
            message="Scheduled for Dec 20, 2026 from 10:00 AM to 1:00 PM at Edu Vedha International Play School, Sama Nagar. Parents and grandparents are warmly invited!",
            target_audience="ALL",
            created_by=admin.id,
        ),
        Announcement(
            title="Rainbow Room Show & Tell",
            message="Please send your child with their favorite storybook this Friday morning for our circle-time activity.",
            target_audience="Rainbow Room",
            classroom_id=rainbow.id,
            created_by=ananya.id,
        ),
    ]
    db.add_all(announcements)

    leaves = [
        LeaveRequest(
            child_id=reyansh.id,
            start_date=date(2026, 12, 14),
            end_date=date(2026, 12, 15),
            reason="Mild fever, visiting pediatrician.",
            status="APPROVED",
            reviewed_by=ananya.id,
        ),
        LeaveRequest(
            child_id=vivaan.id,
            start_date=date(2026, 12, 18),
            end_date=date(2026, 12, 19),
            reason="Family wedding out of town.",
            status="PENDING",
        ),
    ]
    db.add_all(leaves)
    db.commit()
    _ensure_primary_classrooms(db)
    _seed_enquiries_if_empty(db)


def _ensure_primary_classrooms(db: Session) -> None:
    """Idempotently add 1st to 5th Standard classrooms if not already present."""
    existing_levels = {c.program_level for c in db.scalars(select(Classroom)).all()}
    existing_names = {c.name for c in db.scalars(select(Classroom)).all()}
    teachers = list(db.scalars(select(User).where(User.role == "TEACHER").order_by(User.id)).all())
    default_teacher_id = teachers[0].id if teachers else None
    second_teacher_id = teachers[1].id if len(teachers) > 1 else default_teacher_id

    primary_standards = [
        ("Lotus Room", "1st Std", "5.5 – 6.5 yrs", 25, default_teacher_id),
        ("Horizon Room", "2nd Std", "6.5 – 7.5 yrs", 25, default_teacher_id),
        ("Sapphire Room", "3rd Std", "7.5 – 8.5 yrs", 25, second_teacher_id),
        ("Emerald Room", "4th Std", "8.5 – 9.5 yrs", 25, second_teacher_id),
        ("Summit Room", "5th Std", "9.5 – 10.5 yrs", 25, second_teacher_id),
    ]
    added = False
    for name, level, age_group, capacity, teacher_id in primary_standards:
        if level not in existing_levels and name not in existing_names:
            db.add(
                Classroom(
                    name=name,
                    program_level=level,
                    age_group=age_group,
                    capacity=capacity,
                    lead_teacher_id=teacher_id,
                )
            )
            added = True
    if added:
        db.commit()


def _sync_legacy_seeded_invoices(db: Session) -> None:
    """Upgrade legacy Dec 2026 demo invoices on existing DBs to the new Edu Vedha fee structure."""
    legacy_updates = {
        "INV-2026-1201": {
            "old_total": Decimal("7000.00"),
            "invoice_type": "JOINING_DAY",
            "billing_month": "Joining Day (1st Term + Adm + Books/Uniform + Activity)",
            "admission_fee": Decimal("5000.00"),
            "books_uniform_fee": Decimal("10000.00"),
            "activity_fee": Decimal("3000.00"),
            "tuition_amount": Decimal("14000.00"),
            "meal_transport_amount": Decimal("0.00"),
            "total_amount": Decimal("32000.00"),
            "notes": "Nursery: Joining Day package + 1st Term tuition; Activities cover Tours, Picnics, Drawing, Dance & Taekwondo.",
        },
        "INV-2026-1202": {
            "old_total": Decimal("6000.00"),
            "invoice_type": "JOINING_DAY",
            "billing_month": "Joining Day (1st Term + Adm + Books/Uniform + Activity)",
            "admission_fee": Decimal("5000.00"),
            "books_uniform_fee": Decimal("10000.00"),
            "activity_fee": Decimal("3000.00"),
            "tuition_amount": Decimal("14000.00"),
            "meal_transport_amount": Decimal("0.00"),
            "total_amount": Decimal("32000.00"),
            "notes": "Playgroup: Joining Day package + 1st Term tuition.",
        },
        "INV-2026-1203": {
            "old_total": Decimal("7500.00"),
            "invoice_type": "TERM_2",
            "billing_month": "Term 2 Tuition (Month 4–6)",
            "admission_fee": Decimal("0.00"),
            "books_uniform_fee": Decimal("0.00"),
            "activity_fee": Decimal("0.00"),
            "tuition_amount": Decimal("13000.00"),
            "meal_transport_amount": Decimal("0.00"),
            "total_amount": Decimal("13000.00"),
            "notes": "LKG: Term 2 tuition installment (every 3 months).",
        },
        "INV-2026-1204": {
            "old_total": Decimal("7000.00"),
            "invoice_type": "TERM_2",
            "billing_month": "Term 2 Tuition (Month 4–6)",
            "admission_fee": Decimal("0.00"),
            "books_uniform_fee": Decimal("0.00"),
            "activity_fee": Decimal("0.00"),
            "tuition_amount": Decimal("13000.00"),
            "meal_transport_amount": Decimal("0.00"),
            "total_amount": Decimal("13000.00"),
            "notes": "Nursery: Term 2 tuition installment.",
        },
        "INV-2026-1205": {
            "old_total": Decimal("8000.00"),
            "invoice_type": "JOINING_DAY",
            "billing_month": "Joining Day (1st Term + Adm + Books/Uniform + Activity)",
            "admission_fee": Decimal("5000.00"),
            "books_uniform_fee": Decimal("10000.00"),
            "activity_fee": Decimal("3000.00"),
            "tuition_amount": Decimal("14000.00"),
            "meal_transport_amount": Decimal("0.00"),
            "total_amount": Decimal("32000.00"),
            "notes": "UKG: Joining Day package + 1st Term tuition.",
        },
        "INV-2026-1206": {
            "old_total": Decimal("6000.00"),
            "invoice_type": "JOINING_DAY",
            "billing_month": "Joining Day (1st Term + Adm + Books/Uniform + Activity)",
            "admission_fee": Decimal("5000.00"),
            "books_uniform_fee": Decimal("10000.00"),
            "activity_fee": Decimal("3000.00"),
            "tuition_amount": Decimal("14000.00"),
            "meal_transport_amount": Decimal("0.00"),
            "total_amount": Decimal("32000.00"),
            "notes": "Playgroup: Joining Day package + 1st Term tuition.",
        },
    }

    changed = False
    for inv_num, values in legacy_updates.items():
        inv = db.scalar(select(FeeInvoice).where(FeeInvoice.invoice_number == inv_num))
        if inv and inv.notes == "" and inv.total_amount == values["old_total"]:
            for key, val in values.items():
                if key != "old_total":
                    setattr(inv, key, val)
            changed = True

    if changed:
        db.commit()


def _seed_enquiries_if_empty(db: Session) -> None:
    """Seed sample Vanasthalipuram admission enquiries if none exist yet."""
    if db.scalar(select(AdmissionEnquiry.id).limit(1)) is not None:
        return

    enquiries = [
        AdmissionEnquiry(
            child_name="Advik Rao",
            date_of_birth=date(2023, 8, 12),
            program_level="Nursery",
            parent_name="Suresh Rao",
            parent_phone="+91-9848011223",
            parent_email="suresh.rao@example.com",
            preferred_visit_date=date(2026, 12, 17),
            notes="Looking for morning batch near Sama Nagar, Vanasthalipuram.",
            status="NEW",
        ),
        AdmissionEnquiry(
            child_name="Myra Kulkarni",
            date_of_birth=date(2024, 3, 25),
            program_level="Playgroup",
            parent_name="Neha Kulkarni",
            parent_phone="+91-9848099887",
            parent_email="neha.kulkarni@example.com",
            preferred_visit_date=date(2026, 12, 16),
            notes="Interested in Playgroup admission starting January.",
            status="VISITED",
        ),
    ]
    db.add_all(enquiries)
    db.commit()
