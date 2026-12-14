"""Daily activity report (Parent Diary) routes."""

from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Child, DailyLog, User
from app.schemas import DailyLogCreate, DailyLogOut

router = APIRouter(prefix="/daily-logs", tags=["Daily Activity Logs"])


def _to_daily_log_out(log: DailyLog) -> DailyLogOut:
    child = log.child
    return DailyLogOut(
        id=log.id,
        child_id=log.child_id,
        log_date=log.log_date,
        mood=log.mood,
        meal_status=log.meal_status,
        meal_notes=log.meal_notes,
        nap_duration=log.nap_duration,
        potty_status=log.potty_status,
        activities_summary=log.activities_summary,
        teacher_notes=log.teacher_notes,
        child_name=f"{child.first_name} {child.last_name}" if child else "",
        classroom_name=child.classroom.name if child and child.classroom else "",
        allergies=child.allergies if child else "None",
    )


@router.get("", response_model=list[DailyLogOut])
def list_daily_logs(
    target_date: date | None = Query(default=None),
    child_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[DailyLogOut]:
    """List daily activity reports (parents only see their own children)."""
    stmt = (
        select(DailyLog)
        .join(Child)
        .options(joinedload(DailyLog.child).joinedload(Child.classroom))
        .order_by(DailyLog.log_date.desc(), DailyLog.id.desc())
    )
    if target_date is not None:
        stmt = stmt.where(DailyLog.log_date == target_date)
    if child_id is not None:
        stmt = stmt.where(DailyLog.child_id == child_id)
    if current_user.role == "PARENT":
        stmt = stmt.where(Child.parent_id == current_user.id)

    logs = db.scalars(stmt).unique().all()
    return [_to_daily_log_out(log) for log in logs]


@router.post("", response_model=DailyLogOut, status_code=status.HTTP_201_CREATED)
def create_daily_log(
    payload: DailyLogCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> DailyLogOut:
    """Create a daily activity report for a student (ADMIN or TEACHER)."""
    child = db.get(Child, payload.child_id)
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")

    log = DailyLog(**payload.model_dump(), logged_by=current_user.id)
    db.add(log)
    db.commit()
    loaded = db.scalar(
        select(DailyLog)
        .options(joinedload(DailyLog.child).joinedload(Child.classroom))
        .where(DailyLog.id == log.id)
    )
    return _to_daily_log_out(loaded)
