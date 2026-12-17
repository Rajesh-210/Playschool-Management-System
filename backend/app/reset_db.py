"""Reset database to a clean production state (1 Admin + 9 Standards, zero demo records)."""

from datetime import date
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.migrate import run_migrations
from app.models import (
    AcademicYear,
    ActivityMedia,
    AdmissionEnquiry,
    Announcement,
    Attendance,
    AuthAuditLog,
    Child,
    Classroom,
    DailyLog,
    EmailOtp,
    ExamPattern,
    ExamSchedule,
    FeeInvoice,
    FeeReminderLog,
    GradingRule,
    Holiday,
    LeaveRequest,
    ParentFeedback,
    SchoolActivity,
    StudentMark,
    StudentResultSummary,
    Subject,
    TeacherAttendance,
    User,
)
from app.seed import DEFAULT_DEMO_PASSWORD, _ensure_primary_classrooms
from app.security import hash_password


def ensure_minimal_admin_and_classrooms(db: Session) -> None:
    """Ensure at least one ADMIN and the 9 standard classrooms exist without demo records."""
    if db.scalar(select(User.id).limit(1)) is None:
        db.add(
            User(
                full_name="School Principal",
                email="admin@eduvedha.edu",
                phone="+91-9666464601",
                role="ADMIN",
                password_hash=hash_password(DEFAULT_DEMO_PASSWORD),
            )
        )
        db.commit()

    if db.scalar(select(Classroom.id).limit(1)) is None:
        db.add_all(
            [
                Classroom(name="Sunshine Room", program_level="Playgroup", age_group="1.8 – 2.5 yrs", capacity=12),
                Classroom(name="Rainbow Room", program_level="Nursery", age_group="2.5 – 3.5 yrs", capacity=15),
                Classroom(name="Starlight Room", program_level="LKG", age_group="3.5 – 4.5 yrs", capacity=18),
                Classroom(name="Discovery Room", program_level="UKG", age_group="4.5 – 5.5 yrs", capacity=18),
            ]
        )
        db.commit()
        _ensure_primary_classrooms(db)

    if db.scalar(select(AcademicYear.id).limit(1)) is None:
        db.add(
            AcademicYear(
                name="2026-27",
                start_date=date(2026, 6, 1),
                end_date=date(2027, 4, 30),
                is_current=True,
                is_active=True,
            )
        )
        db.commit()


def reset_to_clean_school(db: Session) -> None:
    """Delete all students, parents, teachers, logs, fees, subjects, feedback, holidays, and enquiries while keeping Admin + classrooms."""
    db.execute(delete(ActivityMedia))
    db.execute(delete(SchoolActivity))
    db.execute(delete(StudentResultSummary))
    db.execute(delete(StudentMark))
    db.execute(delete(ExamSchedule))
    db.execute(delete(ExamPattern))
    db.execute(delete(GradingRule))
    db.execute(delete(Subject))
    db.execute(delete(AcademicYear))
    db.execute(delete(FeeReminderLog))
    db.execute(delete(ParentFeedback))
    db.execute(delete(TeacherAttendance))
    db.execute(delete(Holiday))
    db.execute(delete(DailyLog))
    db.execute(delete(Attendance))
    db.execute(delete(FeeInvoice))
    db.execute(delete(LeaveRequest))
    db.execute(delete(Announcement))
    db.execute(delete(AdmissionEnquiry))
    db.execute(delete(Child))
    db.execute(update(Classroom).values(lead_teacher_id=None))
    db.execute(delete(EmailOtp))
    db.execute(delete(AuthAuditLog))
    db.execute(delete(User).where(User.role != "ADMIN"))
    db.commit()
    ensure_minimal_admin_and_classrooms(db)


if __name__ == "__main__":
    run_migrations()
    with SessionLocal() as session:
        reset_to_clean_school(session)
    print("Database cleared! Kept ADMIN login (admin@eduvedha.edu) and clean classrooms.")
