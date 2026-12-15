"""Role-aware dashboard statistics route."""

from datetime import date, timedelta
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import (
    AdmissionEnquiry,
    Announcement,
    Attendance,
    Child,
    Classroom,
    FeeInvoice,
    LeaveRequest,
    ParentFeedback,
    TeacherAttendance,
    User,
)
from app.schemas import DashboardStats
from app.seed import SEED_TODAY

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(
    target_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardStats:
    """Return key metrics scoped to the authenticated user's role."""
    stats_date = target_date or SEED_TODAY

    child_filter = [Child.status == "ACTIVE"]
    if current_user.role == "PARENT":
        child_ids = list(db.scalars(select(Child.id).where(Child.parent_id == current_user.id)).all())
        child_filter.append(Child.id.in_(child_ids) if child_ids else Child.id == -1)
    else:
        child_ids = list(db.scalars(select(Child.id).where(Child.status == "ACTIVE")).all())

    total_students = (
        0
        if current_user.role == "TEACHER"
        else (db.scalar(select(func.count(Child.id)).where(*child_filter)) or 0)
    )
    if current_user.role == "PARENT":
        total_classrooms = (
            db.scalar(
                select(func.count(func.distinct(Child.classroom_id))).where(
                    Child.parent_id == current_user.id,
                    Child.status == "ACTIVE",
                )
            )
            or 0
        )
    else:
        total_classrooms = db.scalar(select(func.count(Classroom.id))) or 0

    att_scope = [Attendance.attendance_date == stats_date]
    if current_user.role == "PARENT":
        att_scope.append(Attendance.child_id.in_(child_ids) if child_ids else Attendance.child_id == -1)

    if current_user.role == "TEACHER":
        present_today = 0
        absent_today = 0
        late_today = 0
        attendance_rate = 0.0
    else:
        att_rows = db.scalars(select(Attendance).where(*att_scope)).all()
        present_today = sum(1 for a in att_rows if a.status == "PRESENT")
        absent_today = sum(1 for a in att_rows if a.status == "ABSENT")
        late_today = sum(1 for a in att_rows if a.status == "LATE")
        attendance_rate = round(((present_today + late_today) / total_students) * 100, 1) if total_students else 0.0

    inv_scope = []
    leave_scope = [LeaveRequest.status == "PENDING"]
    if current_user.role == "PARENT":
        inv_scope.append(FeeInvoice.child_id.in_(child_ids) if child_ids else FeeInvoice.child_id == -1)
        leave_scope.append(
            or_(
                LeaveRequest.user_id == current_user.id,
                LeaveRequest.child_id.in_(child_ids) if child_ids else LeaveRequest.child_id == -1,
            )
        )
    elif current_user.role == "TEACHER":
        leave_scope.append(LeaveRequest.user_id == current_user.id)

    if current_user.role == "TEACHER":
        invoices = []
        pending_fees = 0.0
        collected_fees = 0.0
    else:
        invoices = db.scalars(select(FeeInvoice).where(*inv_scope)).all()
        pending_fees = sum(float(inv.total_amount) for inv in invoices if inv.status in {"PENDING", "OVERDUE"})
        collected_fees = sum(float(inv.total_amount) for inv in invoices if inv.status == "PAID")

    pending_leaves = db.scalar(select(func.count(LeaveRequest.id)).where(*leave_scope)) or 0
    total_announcements = db.scalar(select(func.count(Announcement.id))) or 0
    new_enquiries = (
        db.scalar(select(func.count(AdmissionEnquiry.id)).where(AdmissionEnquiry.status == "NEW")) or 0
        if current_user.role == "ADMIN"
        else 0
    )

    feedback_scope = [ParentFeedback.status != "RESOLVED"]
    if current_user.role == "PARENT":
        feedback_scope.append(ParentFeedback.parent_id == current_user.id)
    elif current_user.role == "TEACHER":
        feedback_scope.append(
            or_(
                ParentFeedback.teacher_id == current_user.id,
                ParentFeedback.teacher_id.is_(None),
            )
        )
    open_feedback_count = db.scalar(select(func.count(ParentFeedback.id)).where(*feedback_scope)) or 0

    today = date.today()
    reminder_cutoff = today + timedelta(days=3)
    upcoming_fee_reminders = (
        0
        if current_user.role == "TEACHER"
        else sum(
            1
            for inv in invoices
            if inv.status in {"PENDING", "OVERDUE"} and inv.due_date <= reminder_cutoff
        )
    )

    if current_user.role == "PARENT":
        total_teachers = 0
        teachers_present_today = 0
    else:
        total_teachers = (
            db.scalar(select(func.count(User.id)).where(User.role == "TEACHER", User.is_active.is_(True))) or 0
        )
        teachers_present_today = (
            db.scalar(
                select(func.count(TeacherAttendance.id)).where(
                    TeacherAttendance.attendance_date == today,
                    TeacherAttendance.status.in_(["PRESENT", "LATE", "HALF_DAY"]),
                )
            )
            or 0
        )

    return DashboardStats(
        total_students=total_students,
        total_classrooms=total_classrooms,
        present_today=present_today,
        absent_today=absent_today,
        late_today=late_today,
        attendance_rate=attendance_rate,
        pending_fees_inr=pending_fees,
        collected_fees_inr=collected_fees,
        pending_leave_requests=pending_leaves,
        total_announcements=total_announcements,
        new_enquiries=new_enquiries,
        open_feedback_count=open_feedback_count,
        upcoming_fee_reminders=upcoming_fee_reminders,
        teachers_present_today=teachers_present_today,
        total_teachers=total_teachers,
    )
