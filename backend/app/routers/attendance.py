"""Attendance and safe check-in/check-out routes."""

from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Attendance, Child, User
from app.schemas import AttendanceOut, AttendanceUpsert

router = APIRouter(prefix="/attendance", tags=["Attendance"])


def _to_attendance_out(record: Attendance) -> AttendanceOut:
    child = record.child
    return AttendanceOut(
        id=record.id,
        child_id=record.child_id,
        attendance_date=record.attendance_date,
        status=record.status,
        check_in_time=record.check_in_time,
        check_out_time=record.check_out_time,
        dropped_by=record.dropped_by,
        picked_up_by=record.picked_up_by,
        child_name=f"{child.first_name} {child.last_name}" if child else "",
        classroom_id=child.classroom_id if child else None,
        classroom_name=child.classroom.name if child and child.classroom else "",
    )


@router.get("", response_model=list[AttendanceOut])
def list_attendance(
    target_date: date | None = Query(default=None),
    classroom_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[AttendanceOut]:
    """List attendance records filtered by date, classroom, or parent ownership."""
    stmt = (
        select(Attendance)
        .join(Child)
        .options(joinedload(Attendance.child).joinedload(Child.classroom))
        .order_by(Attendance.attendance_date.desc(), Child.first_name)
    )
    if target_date is not None:
        stmt = stmt.where(Attendance.attendance_date == target_date)
    if classroom_id is not None:
        stmt = stmt.where(Child.classroom_id == classroom_id)
    if current_user.role == "PARENT":
        stmt = stmt.where(Child.parent_id == current_user.id)

    records = db.scalars(stmt).unique().all()
    return [_to_attendance_out(r) for r in records]


@router.post("", response_model=AttendanceOut)
def upsert_attendance(
    payload: AttendanceUpsert,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> AttendanceOut:
    """Create or update a child's attendance and check-in/out log for a date."""
    child = db.get(Child, payload.child_id)
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")

    record = db.scalar(
        select(Attendance).where(
            Attendance.child_id == payload.child_id,
            Attendance.attendance_date == payload.attendance_date,
        )
    )
    if record:
        record.status = payload.status
        record.check_in_time = payload.check_in_time
        record.check_out_time = payload.check_out_time
        record.dropped_by = payload.dropped_by
        record.picked_up_by = payload.picked_up_by
        record.marked_by = current_user.id
    else:
        record = Attendance(**payload.model_dump(), marked_by=current_user.id)
        db.add(record)

    db.commit()
    loaded = db.scalar(
        select(Attendance)
        .options(joinedload(Attendance.child).joinedload(Child.classroom))
        .where(Attendance.id == record.id)
    )
    return _to_attendance_out(loaded)
