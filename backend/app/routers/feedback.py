"""Parent feedback, teacher assignment, concerns, and resolution routes."""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Child, ParentFeedback, User
from app.schemas import (
    FeedbackTeacherOut,
    ParentFeedbackCreate,
    ParentFeedbackOut,
    ParentFeedbackUpdate,
)

router = APIRouter(prefix="/feedback", tags=["Parent Feedback & Concerns"])


def _to_feedback_out(item: ParentFeedback, users_by_id: dict[int, User]) -> ParentFeedbackOut:
    parent = users_by_id.get(item.parent_id)
    teacher = users_by_id.get(item.teacher_id) if item.teacher_id else None
    responder = users_by_id.get(item.responded_by) if item.responded_by else None
    child = item.child
    return ParentFeedbackOut(
        id=item.id,
        child_id=item.child_id,
        child_name=f"{child.first_name} {child.last_name}" if child else "General / Campus",
        classroom_name=child.classroom.name if child and child.classroom else "",
        parent_id=item.parent_id,
        parent_name=parent.full_name if parent else "",
        parent_phone=parent.phone if parent else "",
        teacher_id=item.teacher_id,
        teacher_name=teacher.full_name if teacher else "Unassigned",
        category=item.category,
        subject=item.subject,
        message=item.message,
        status=item.status,  # type: ignore[arg-type]
        staff_response=item.staff_response,
        responder_name=responder.full_name if responder else "",
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


@router.get("/teachers", response_model=list[FeedbackTeacherOut])
def list_concern_teachers(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[FeedbackTeacherOut]:
    """List active teachers so parents can assign a concern to the relevant teacher."""
    teachers = db.scalars(
        select(User)
        .where(User.role == "TEACHER", User.is_active.is_(True))
        .order_by(User.full_name)
    ).all()
    return [FeedbackTeacherOut(id=t.id, full_name=t.full_name, email=t.email) for t in teachers]


@router.get("", response_model=list[ParentFeedbackOut])
def list_feedback(
    status_filter: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ParentFeedbackOut]:
    """List concerns: ADMIN sees all; TEACHER sees assigned/unassigned; PARENT sees own."""
    stmt = (
        select(ParentFeedback)
        .options(joinedload(ParentFeedback.child).joinedload(Child.classroom))
        .order_by(ParentFeedback.created_at.desc(), ParentFeedback.id.desc())
    )
    if current_user.role == "PARENT":
        stmt = stmt.where(ParentFeedback.parent_id == current_user.id)
    elif current_user.role == "TEACHER":
        stmt = stmt.where(
            or_(
                ParentFeedback.teacher_id == current_user.id,
                ParentFeedback.teacher_id.is_(None),
            )
        )
    if status_filter and status_filter != "ALL":
        stmt = stmt.where(ParentFeedback.status == status_filter)

    items = db.scalars(stmt).unique().all()
    users = {u.id: u for u in db.scalars(select(User)).all()}
    return [_to_feedback_out(item, users) for item in items]


@router.post("", response_model=ParentFeedbackOut, status_code=status.HTTP_201_CREATED)
def submit_feedback(
    payload: ParentFeedbackCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ParentFeedbackOut:
    """Submit a parent feedback note or concern with optional teacher assignment."""
    if payload.child_id is not None:
        child = db.get(Child, payload.child_id)
        if not child:
            raise HTTPException(status_code=404, detail="Student not found")
        if current_user.role == "PARENT" and child.parent_id != current_user.id:
            raise HTTPException(status_code=403, detail="You can only submit feedback for your own child")

    if payload.teacher_id is not None:
        teacher = db.get(User, payload.teacher_id)
        if not teacher or teacher.role != "TEACHER":
            raise HTTPException(status_code=404, detail="Selected teacher account not found")

    item = ParentFeedback(
        child_id=payload.child_id,
        parent_id=current_user.id,
        teacher_id=payload.teacher_id,
        category=payload.category.strip(),
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        status="OPEN",
    )
    db.add(item)
    db.commit()
    loaded = db.scalar(
        select(ParentFeedback)
        .options(joinedload(ParentFeedback.child).joinedload(Child.classroom))
        .where(ParentFeedback.id == item.id)
    )
    users = {u.id: u for u in db.scalars(select(User)).all()}
    return _to_feedback_out(loaded, users)


@router.patch("/{feedback_id}", response_model=ParentFeedbackOut)
def respond_to_feedback(
    feedback_id: int,
    payload: ParentFeedbackUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> ParentFeedbackOut:
    """Respond to a parent concern and update resolution status (ADMIN or assigned TEACHER)."""
    item = db.get(ParentFeedback, feedback_id)
    if not item:
        raise HTTPException(status_code=404, detail="Feedback record not found")

    if (
        current_user.role == "TEACHER"
        and item.teacher_id is not None
        and item.teacher_id != current_user.id
    ):
        raise HTTPException(
            status_code=403,
            detail="You can only update concerns assigned to you",
        )

    item.status = payload.status
    if payload.staff_response.strip():
        item.staff_response = payload.staff_response.strip()
    item.responded_by = current_user.id
    item.updated_at = datetime.now(timezone.utc)
    db.commit()
    loaded = db.scalar(
        select(ParentFeedback)
        .options(joinedload(ParentFeedback.child).joinedload(Child.classroom))
        .where(ParentFeedback.id == item.id)
    )
    users = {u.id: u for u in db.scalars(select(User)).all()}
    return _to_feedback_out(loaded, users)


@router.delete("/{feedback_id}")
def delete_feedback(
    feedback_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Delete a feedback entry (ADMIN or owning parent while OPEN)."""
    item = db.get(ParentFeedback, feedback_id)
    if not item:
        raise HTTPException(status_code=404, detail="Feedback record not found")
    if current_user.role != "ADMIN" and not (
        current_user.role == "PARENT" and item.parent_id == current_user.id and item.status == "OPEN"
    ):
        raise HTTPException(status_code=403, detail="Not permitted to delete this feedback entry")

    db.delete(item)
    db.commit()
    return {"message": "Feedback deleted successfully"}
