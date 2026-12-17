"""SQLAlchemy ORM models for the Playschool Management System."""

from datetime import date, datetime, timezone
from decimal import Decimal
from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class User(Base):
    """System user: ADMIN, TEACHER, or PARENT."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(180), unique=True, index=True, nullable=False)
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False, index=True)  # ADMIN, TEACHER, PARENT
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    token_version: Mapped[int] = mapped_column(Integer, default=1, server_default="1", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    children: Mapped[list["Child"]] = relationship("Child", back_populates="parent")
    classrooms: Mapped[list["Classroom"]] = relationship("Classroom", back_populates="lead_teacher")


class Classroom(Base):
    """Age-group classroom / batch."""

    __tablename__ = "classrooms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    program_level: Mapped[str] = mapped_column(String(40), nullable=False)  # Playgroup, Nursery, LKG, UKG
    age_group: Mapped[str] = mapped_column(String(40), nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=15)
    lead_teacher_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    lead_teacher: Mapped["User | None"] = relationship("User", back_populates="classrooms")
    children: Mapped[list["Child"]] = relationship("Child", back_populates="classroom")


class Child(Base):
    """Enrolled student profile."""

    __tablename__ = "children"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    first_name: Mapped[str] = mapped_column(String(80), nullable=False)
    last_name: Mapped[str] = mapped_column(String(80), nullable=False)
    date_of_birth: Mapped[date] = mapped_column(Date, nullable=False)
    gender: Mapped[str] = mapped_column(String(20), nullable=False)
    blood_group: Mapped[str] = mapped_column(String(10), nullable=False, default="O+")
    allergies: Mapped[str] = mapped_column(String(255), nullable=False, default="None")
    medical_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    emergency_contact_name: Mapped[str] = mapped_column(String(120), nullable=False)
    emergency_contact_phone: Mapped[str] = mapped_column(String(30), nullable=False)
    authorized_pickup_persons: Mapped[str] = mapped_column(String(255), nullable=False)
    parent_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    classroom_id: Mapped[int] = mapped_column(ForeignKey("classrooms.id"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")
    enrolled_on: Mapped[date] = mapped_column(Date, default=date.today, nullable=False)

    parent: Mapped["User"] = relationship("User", back_populates="children")
    classroom: Mapped["Classroom"] = relationship("Classroom", back_populates="children")
    attendance_records: Mapped[list["Attendance"]] = relationship(
        "Attendance", back_populates="child", cascade="all, delete-orphan"
    )
    daily_logs: Mapped[list["DailyLog"]] = relationship(
        "DailyLog", back_populates="child", cascade="all, delete-orphan"
    )
    fee_invoices: Mapped[list["FeeInvoice"]] = relationship(
        "FeeInvoice", back_populates="child", cascade="all, delete-orphan"
    )
    leave_requests: Mapped[list["LeaveRequest"]] = relationship(
        "LeaveRequest", back_populates="child", cascade="all, delete-orphan"
    )
    feedback_items: Mapped[list["ParentFeedback"]] = relationship(
        "ParentFeedback", back_populates="child", cascade="all, delete-orphan"
    )


class Attendance(Base):
    """Daily attendance & drop-off/pick-up record."""

    __tablename__ = "attendance"
    __table_args__ = (UniqueConstraint("child_id", "attendance_date", name="uq_child_attendance_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    child_id: Mapped[int] = mapped_column(ForeignKey("children.id"), nullable=False, index=True)
    attendance_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="PRESENT")  # PRESENT, ABSENT, LATE
    check_in_time: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    check_out_time: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    dropped_by: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    picked_up_by: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    marked_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    child: Mapped["Child"] = relationship("Child", back_populates="attendance_records")


class DailyLog(Base):
    """Daily activity report shared with parents."""

    __tablename__ = "daily_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    child_id: Mapped[int] = mapped_column(ForeignKey("children.id"), nullable=False, index=True)
    log_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    mood: Mapped[str] = mapped_column(String(30), nullable=False, default="Happy")
    meal_status: Mapped[str] = mapped_column(String(30), nullable=False, default="All")  # All, Half, None
    meal_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    nap_duration: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    potty_status: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    activities_summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    teacher_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    logged_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    child: Mapped["Child"] = relationship("Child", back_populates="daily_logs")


class FeeInvoice(Base):
    """Itemized tuition, joining-day & term fee invoice in INR."""

    __tablename__ = "fee_invoices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invoice_number: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    child_id: Mapped[int] = mapped_column(ForeignKey("children.id"), nullable=False, index=True)
    invoice_type: Mapped[str] = mapped_column(String(30), nullable=False, default="TERM_1")
    billing_month: Mapped[str] = mapped_column(String(120), nullable=False)
    admission_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    books_uniform_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    activity_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    tuition_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    meal_transport_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="PENDING")  # PAID, PENDING, OVERDUE
    paid_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    payment_method: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    child: Mapped["Child"] = relationship("Child", back_populates="fee_invoices")


class Announcement(Base):
    """School-wide or classroom-specific notice."""

    __tablename__ = "announcements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    target_audience: Mapped[str] = mapped_column(String(80), nullable=False, default="ALL")
    classroom_id: Mapped[int | None] = mapped_column(ForeignKey("classrooms.id"), nullable=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class LeaveRequest(Base):
    """Teacher or parent-submitted absence/leave request."""

    __tablename__ = "leave_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    child_id: Mapped[int | None] = mapped_column(ForeignKey("children.id"), nullable=True, index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    requester_role: Mapped[str] = mapped_column(String(20), nullable=False, default="PARENT")
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="PENDING")  # PENDING, APPROVED, REJECTED
    reviewed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    child: Mapped["Child | None"] = relationship("Child", back_populates="leave_requests")


class AdmissionEnquiry(Base):
    """Prospective parent admission / campus visit enquiry."""

    __tablename__ = "admission_enquiries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    child_name: Mapped[str] = mapped_column(String(120), nullable=False)
    date_of_birth: Mapped[date] = mapped_column(Date, nullable=False)
    program_level: Mapped[str] = mapped_column(String(40), nullable=False)
    parent_name: Mapped[str] = mapped_column(String(120), nullable=False)
    parent_phone: Mapped[str] = mapped_column(String(30), nullable=False)
    parent_email: Mapped[str] = mapped_column(String(180), nullable=False)
    preferred_visit_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="NEW")  # NEW, CONTACTED, VISITED, ENROLLED, CLOSED
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class ParentFeedback(Base):
    """Parent feedback or concern about a student with assigned teacher & resolution tracking."""

    __tablename__ = "parent_feedback"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    child_id: Mapped[int | None] = mapped_column(ForeignKey("children.id"), nullable=True, index=True)
    parent_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="Academics")
    subject: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="OPEN")  # OPEN, IN_REVIEW, RESOLVED
    staff_response: Mapped[str] = mapped_column(Text, nullable=False, default="")
    responded_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    child: Mapped["Child | None"] = relationship("Child", back_populates="feedback_items")


class TeacherAttendance(Base):
    """Daily attendance log for teaching staff."""

    __tablename__ = "teacher_attendance"
    __table_args__ = (UniqueConstraint("teacher_id", "attendance_date", name="uq_teacher_attendance_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    attendance_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="PRESENT")  # PRESENT, LATE, HALF_DAY, ABSENT
    check_in_time: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    check_out_time: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    remarks: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    marked_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)


class Holiday(Base):
    """School holiday and academic calendar event."""

    __tablename__ = "holidays"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    holiday_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="Festival")
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class FeeReminderLog(Base):
    """Audit log of automated or manual term-fee reminders sent to parents."""

    __tablename__ = "fee_reminder_logs"
    __table_args__ = (UniqueConstraint("invoice_id", "reminder_date", name="uq_fee_reminder_invoice_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invoice_id: Mapped[int] = mapped_column(ForeignKey("fee_invoices.id", ondelete="CASCADE"), nullable=False, index=True)
    child_id: Mapped[int] = mapped_column(ForeignKey("children.id", ondelete="CASCADE"), nullable=False, index=True)
    parent_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    reminder_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    channel: Mapped[str] = mapped_column(String(30), nullable=False, default="IN_APP")
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class AcademicYear(Base):
    """Academic year configuration preserving multi-year historical academic records."""

    __tablename__ = "academic_years"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)  # e.g. 2026-27
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    is_current: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    subjects: Mapped[list["Subject"]] = relationship(
        "Subject", back_populates="academic_year", cascade="all, delete-orphan"
    )
    exam_patterns: Mapped[list["ExamPattern"]] = relationship(
        "ExamPattern", back_populates="academic_year", cascade="all, delete-orphan"
    )
    grading_rules: Mapped[list["GradingRule"]] = relationship(
        "GradingRule", back_populates="academic_year", cascade="all, delete-orphan"
    )


class Subject(Base):
    """Class-wise and year-wise subject configuration with assigned teacher."""

    __tablename__ = "subjects"
    __table_args__ = (
        UniqueConstraint("academic_year_id", "classroom_id", "name", name="uq_subject_year_class_name"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    academic_year_id: Mapped[int] = mapped_column(
        ForeignKey("academic_years.id", ondelete="CASCADE"), nullable=False, index=True
    )
    classroom_id: Mapped[int] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(24), nullable=False, default="")
    assessment_type: Mapped[str] = mapped_column(String(20), nullable=False, default="MARKS")  # MARKS, GRADE_SKILL
    max_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    passing_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=35)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    academic_year: Mapped["AcademicYear"] = relationship("AcademicYear", back_populates="subjects")
    classroom: Mapped["Classroom"] = relationship("Classroom")
    teacher: Mapped["User | None"] = relationship("User")


class ExamPattern(Base):
    """Class-wise examination pattern (skill-based for Kindergarten, marks-based for Primary)."""

    __tablename__ = "exam_patterns"
    __table_args__ = (
        UniqueConstraint("academic_year_id", "classroom_id", "name", name="uq_exam_pattern_year_class_name"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    academic_year_id: Mapped[int] = mapped_column(
        ForeignKey("academic_years.id", ondelete="CASCADE"), nullable=False, index=True
    )
    classroom_id: Mapped[int] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    assessment_type: Mapped[str] = mapped_column(String(20), nullable=False, default="MARKS")  # MARKS, GRADE_SKILL
    default_max_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    default_passing_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=35)
    weightage_percent: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    skill_categories_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_timetable_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    timetable_published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_result_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    result_published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    academic_year: Mapped["AcademicYear"] = relationship("AcademicYear", back_populates="exam_patterns")
    classroom: Mapped["Classroom"] = relationship("Classroom")
    schedules: Mapped[list["ExamSchedule"]] = relationship(
        "ExamSchedule", back_populates="exam_pattern", cascade="all, delete-orphan"
    )


class GradingRule(Base):
    """Configurable percentage-to-grade or kindergarten skill-grade scale per academic year."""

    __tablename__ = "grading_rules"
    __table_args__ = (
        UniqueConstraint("academic_year_id", "applies_to", "grade_label", name="uq_grading_rule_year_scope_label"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    academic_year_id: Mapped[int] = mapped_column(
        ForeignKey("academic_years.id", ondelete="CASCADE"), nullable=False, index=True
    )
    applies_to: Mapped[str] = mapped_column(String(20), nullable=False, default="PRIMARY")  # PRIMARY, KINDERGARTEN
    grade_label: Mapped[str] = mapped_column(String(40), nullable=False)
    min_percentage: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_percentage: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    remarks_hint: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    is_passing: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    academic_year: Mapped["AcademicYear"] = relationship("AcademicYear", back_populates="grading_rules")


class ExamSchedule(Base):
    """Scheduled examination paper slot linking exam pattern, subject, date/time, and teacher."""

    __tablename__ = "exam_schedules"
    __table_args__ = (
        UniqueConstraint("exam_pattern_id", "subject_id", name="uq_exam_schedule_pattern_subject"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    academic_year_id: Mapped[int] = mapped_column(
        ForeignKey("academic_years.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_pattern_id: Mapped[int] = mapped_column(
        ForeignKey("exam_patterns.id", ondelete="CASCADE"), nullable=False, index=True
    )
    classroom_id: Mapped[int] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subject_id: Mapped[int] = mapped_column(
        ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    exam_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    start_time: Mapped[str] = mapped_column(String(10), nullable=False, default="09:30")
    end_time: Mapped[str] = mapped_column(String(10), nullable=False, default="11:00")
    max_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    passing_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=35)
    room_note: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    exam_pattern: Mapped["ExamPattern"] = relationship("ExamPattern", back_populates="schedules")
    classroom: Mapped["Classroom"] = relationship("Classroom")
    subject: Mapped["Subject"] = relationship("Subject")
    teacher: Mapped["User | None"] = relationship("User")


class StudentMark(Base):
    """Subject-wise marks (Primary) or skill/grade assessments (Kindergarten) with approval audit trail."""

    __tablename__ = "student_marks"
    __table_args__ = (
        UniqueConstraint(
            "academic_year_id",
            "exam_pattern_id",
            "subject_id",
            "child_id",
            name="uq_student_mark_year_exam_sub_child",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    academic_year_id: Mapped[int] = mapped_column(
        ForeignKey("academic_years.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_pattern_id: Mapped[int] = mapped_column(
        ForeignKey("exam_patterns.id", ondelete="CASCADE"), nullable=False, index=True
    )
    classroom_id: Mapped[int] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subject_id: Mapped[int] = mapped_column(
        ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    child_id: Mapped[int] = mapped_column(
        ForeignKey("children.id", ondelete="CASCADE"), nullable=False, index=True
    )
    assessment_type: Mapped[str] = mapped_column(String(20), nullable=False, default="MARKS")
    attendance_status: Mapped[str] = mapped_column(
        String(10), nullable=False, default="PRESENT"
    )  # PRESENT, AB, NA
    marks_obtained: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)
    max_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    passing_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=35)
    skill_grade: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    skill_ratings_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    computed_grade: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    teacher_remarks: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="DRAFT", index=True
    )  # DRAFT, SUBMITTED, APPROVED, REJECTED, PUBLISHED
    review_note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    entered_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    updated_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    reviewed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    academic_year: Mapped["AcademicYear"] = relationship("AcademicYear")
    exam_pattern: Mapped["ExamPattern"] = relationship("ExamPattern")
    classroom: Mapped["Classroom"] = relationship("Classroom")
    subject: Mapped["Subject"] = relationship("Subject")
    child: Mapped["Child"] = relationship("Child")
    entered_by_user: Mapped["User | None"] = relationship("User", foreign_keys=[entered_by])
    updated_by_user: Mapped["User | None"] = relationship("User", foreign_keys=[updated_by])
    reviewed_by_user: Mapped["User | None"] = relationship("User", foreign_keys=[reviewed_by])


class StudentResultSummary(Base):
    """Per-student examination result publication status and overall Class Teacher / Principal remarks."""

    __tablename__ = "student_result_summaries"
    __table_args__ = (
        UniqueConstraint(
            "academic_year_id",
            "exam_pattern_id",
            "child_id",
            name="uq_result_summary_year_exam_child",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    academic_year_id: Mapped[int] = mapped_column(
        ForeignKey("academic_years.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_pattern_id: Mapped[int] = mapped_column(
        ForeignKey("exam_patterns.id", ondelete="CASCADE"), nullable=False, index=True
    )
    classroom_id: Mapped[int] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    child_id: Mapped[int] = mapped_column(
        ForeignKey("children.id", ondelete="CASCADE"), nullable=False, index=True
    )
    class_teacher_remarks: Mapped[str] = mapped_column(Text, nullable=False, default="")
    principal_remarks: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    published_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    updated_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    child: Mapped["Child"] = relationship("Child")
    exam_pattern: Mapped["ExamPattern"] = relationship("ExamPattern")
    published_by_user: Mapped["User | None"] = relationship("User", foreign_keys=[published_by])
    updated_by_user: Mapped["User | None"] = relationship("User", foreign_keys=[updated_by])


class SchoolActivity(Base):
    """School event / activity container holding photos, videos, visibility, and approval status."""

    __tablename__ = "school_activities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    activity_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    classroom_id: Mapped[int | None] = mapped_column(
        ForeignKey("classrooms.id", ondelete="SET NULL"), nullable=True, index=True
    )
    visibility: Mapped[str] = mapped_column(
        String(25), nullable=False, default="PARENTS"
    )  # ADMIN_ONLY, PARENTS, PUBLIC_PROMO
    approval_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="APPROVED", index=True
    )  # PENDING, APPROVED, REJECTED
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_sample_illustrative: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    review_note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    approved_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    classroom: Mapped["Classroom | None"] = relationship("Classroom")
    created_by_user: Mapped["User | None"] = relationship("User", foreign_keys=[created_by])
    approved_by_user: Mapped["User | None"] = relationship("User", foreign_keys=[approved_by])
    media_items: Mapped[list["ActivityMedia"]] = relationship(
        "ActivityMedia", back_populates="activity", cascade="all, delete-orphan"
    )


class ActivityMedia(Base):
    """Individual photo, video, or animated sample asset belonging to a SchoolActivity."""

    __tablename__ = "activity_media"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    activity_id: Mapped[int] = mapped_column(
        ForeignKey("school_activities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    media_type: Mapped[str] = mapped_column(String(15), nullable=False, default="PHOTO")  # PHOTO, VIDEO
    title: Mapped[str] = mapped_column(String(140), nullable=False, default="")
    caption: Mapped[str] = mapped_column(Text, nullable=False, default="")
    file_url: Mapped[str] = mapped_column(String(500), nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    thumbnail_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    mime_type: Mapped[str] = mapped_column(String(80), nullable=False, default="image/png")
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    promo_config: Mapped[str] = mapped_column(Text, nullable=False, default="")
    visibility: Mapped[str] = mapped_column(String(25), nullable=False, default="PARENTS")
    approval_status: Mapped[str] = mapped_column(String(20), nullable=False, default="APPROVED", index=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_sample_illustrative: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    uploaded_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    activity: Mapped["SchoolActivity"] = relationship("SchoolActivity", back_populates="media_items")
    uploaded_by_user: Mapped["User | None"] = relationship("User", foreign_keys=[uploaded_by])


class HomepageConfig(Base):
    """Singleton public homepage & school branding configuration manageable by Admin."""

    __tablename__ = "school_homepage_config"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    school_name: Mapped[str] = mapped_column(String(160), nullable=False)
    short_name: Mapped[str] = mapped_column(String(80), nullable=False)
    tagline: Mapped[str] = mapped_column(String(200), nullable=False)
    logo_url: Mapped[str] = mapped_column(String(300), nullable=False)
    hero_badge: Mapped[str] = mapped_column(String(120), nullable=False)
    hero_subtitle: Mapped[str] = mapped_column(Text, nullable=False)
    hero_video_title: Mapped[str] = mapped_column(String(140), nullable=False)
    hero_video_subtitle: Mapped[str] = mapped_column(String(220), nullable=False)
    about_heading: Mapped[str] = mapped_column(String(140), nullable=False)
    about_intro: Mapped[str] = mapped_column(Text, nullable=False)
    about_vision: Mapped[str] = mapped_column(Text, nullable=False)
    about_mission: Mapped[str] = mapped_column(Text, nullable=False)
    about_philosophy: Mapped[str] = mapped_column(Text, nullable=False)
    learning_environment_summary: Mapped[str] = mapped_column(Text, nullable=False)
    admissions_open: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    admissions_announcement: Mapped[str] = mapped_column(String(240), nullable=False)
    address: Mapped[str] = mapped_column(String(300), nullable=False)
    contact_phones: Mapped[str] = mapped_column(String(120), nullable=False)
    contact_email: Mapped[str] = mapped_column(String(120), nullable=False)
    school_timings: Mapped[str] = mapped_column(String(140), nullable=False)
    map_embed_url: Mapped[str] = mapped_column(String(500), nullable=False)
    instagram_url: Mapped[str] = mapped_column(String(300), nullable=False)
    justdial_url: Mapped[str] = mapped_column(String(400), nullable=False)
    rating_text: Mapped[str] = mapped_column(String(20), nullable=False)
    updated_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class ParentTestimonial(Base):
    """Approved parent testimonials or clearly labelled illustrative preview cards."""

    __tablename__ = "parent_testimonials"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    parent_name: Mapped[str] = mapped_column(String(120), nullable=False)
    student_class: Mapped[str] = mapped_column(String(60), nullable=False, default="")
    quote: Mapped[str] = mapped_column(Text, nullable=False)
    rating: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_approved: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class CreatorProfile(Base):
    """Singleton Meet the Creator personal branding profile manageable by Admin."""

    __tablename__ = "creator_profile"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    is_visible: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    professional_title: Mapped[str] = mapped_column(String(160), nullable=False)
    main_headline: Mapped[str] = mapped_column(String(220), nullable=False)
    tagline: Mapped[str] = mapped_column(String(280), nullable=False)
    sub_tagline: Mapped[str] = mapped_column(String(240), nullable=False)
    signature_statement: Mapped[str] = mapped_column(String(280), nullable=False)
    introduction: Mapped[str] = mapped_column(Text, nullable=False)
    photo_url: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    photo_stored_filename: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    skills_json: Mapped[str] = mapped_column(Text, nullable=False)
    project_title: Mapped[str] = mapped_column(String(160), nullable=False)
    project_description: Mapped[str] = mapped_column(Text, nullable=False)
    project_modules_json: Mapped[str] = mapped_column(Text, nullable=False)
    contact_email: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    contact_phone: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    github_url: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    linkedin_url: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    updated_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class EmailOtp(Base):
    """Hashed, single-use Email OTP challenges & short-lived password recovery tokens."""

    __tablename__ = "email_otps"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    otp_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    purpose: Mapped[str] = mapped_column(String(30), nullable=False, index=True)  # login | password_reset
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    max_attempts: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    invalidated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reset_token_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    reset_token_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reset_token_used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    request_ip: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    user: Mapped["User"] = relationship("User")


class AuthSettings(Base):
    """Singleton Admin-configurable OTP & authentication policy settings (no SMTP secrets stored)."""

    __tablename__ = "auth_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    enable_email_otp_login: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    enable_otp_password_reset: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    otp_expiry_minutes: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    resend_cooldown_seconds: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    max_verification_attempts: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    max_resend_requests_per_window: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    resend_window_minutes: Mapped[int] = mapped_column(Integer, default=15, nullable=False)
    updated_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class AuthAuditLog(Base):
    """Non-sensitive authentication security audit events (never logs OTPs or passwords)."""

    __tablename__ = "auth_audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    email: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    purpose: Mapped[str] = mapped_column(String(30), nullable=False, default="")
    success: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    ip_address: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    detail: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

