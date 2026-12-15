"""Daily teaching staff attendance routes."""

from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import require_roles
from app.database import get_db
from app.models import TeacherAttendance, User
from app.schemas import TeacherAttendanceOut, TeacherAttendanceUpsert

router = APIRouter(prefix="/teacher-attendance", tags=["Teacher Attendance"])


def _to_out(record: TeacherAttendance, teacher: User | None) -> TeacherAttendanceOut:
    return TeacherAttendanceOut(
        id=record.id,
        teacher_id=record.teacher_id,
        teacher_name=teacher.full_name if teacher else "",
        teacher_email=teacher.email if teacher else "",
        teacher_phone=teacher.phone if teacher else "",
        attendance_date=record.attendance_date,
        status=record.status,  # type: ignore[arg-type]
        check_in_time=record.check_in_time,
        check_out_time=record.check_out_time,
        remarks=record.remarks,
    )


@router.get("", response_model=list[TeacherAttendanceOut])
def list_teacher_attendance(
    target_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> list[TeacherAttendanceOut]:
    """List teacher attendance records (ADMIN sees all; TEACHER sees own attendance)."""
    stmt = select(TeacherAttendance).order_by(
        TeacherAttendance.attendance_date.desc(), TeacherAttendance.teacher_id.asc()
    )
    if target_date is not None:
        stmt = stmt.where(TeacherAttendance.attendance_date == target_date)
    if current_user.role == "TEACHER":
        stmt = stmt.where(TeacherAttendance.teacher_id == current_user.id)

    records = db.scalars(stmt).all()
    teachers = {
        u.id: u for u in db.scalars(select(User).where(User.role == "TEACHER")).all()
    }
    return [_to_out(rec, teachers.get(rec.teacher_id)) for rec in records]


@router.post("", response_model=TeacherAttendanceOut)
def upsert_teacher_attendance(
    payload: TeacherAttendanceUpsert,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> TeacherAttendanceOut:
    """Mark or update teacher attendance (ADMIN for any teacher; TEACHER for self check-in)."""
    if current_user.role == "TEACHER" and payload.teacher_id != current_user.id:
        raise HTTPException(status_code=403, detail="Teachers can only mark their own attendance")

    teacher = db.get(User, payload.teacher_id)
    if not teacher or teacher.role != "TEACHER":
        raise HTTPException(status_code=404, detail="Teacher account not found")

    existing = db.scalar(
        select(TeacherAttendance).where(
            TeacherAttendance.teacher_id == payload.teacher_id,
            TeacherAttendance.attendance_date == payload.attendance_date,
        )
    )
    if existing:
        existing.status = payload.status
        existing.check_in_time = payload.check_in_time.strip()
        existing.check_out_time = payload.check_out_time.strip()
        existing.remarks = payload.remarks.strip()
        existing.marked_by = current_user.id
        record = existing
    else:
        record = TeacherAttendance(
            teacher_id=payload.teacher_id,
            attendance_date=payload.attendance_date,
            status=payload.status,
            check_in_time=payload.check_in_time.strip(),
            check_out_time=payload.check_out_time.strip(),
            remarks=payload.remarks.strip(),
            marked_by=current_user.id,
        )
        db.add(record)

    db.commit()
    db.refresh(record)
    return _to_out(record, teacher)
