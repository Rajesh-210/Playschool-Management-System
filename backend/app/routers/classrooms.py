"""Classroom management routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Child, Classroom, User
from app.schemas import ClassroomCreate, ClassroomOut, ClassroomUpdate

router = APIRouter(prefix="/classrooms", tags=["Classrooms"])


def _to_classroom_out(room: Classroom, current_user: User | None = None) -> ClassroomOut:
    is_parent = current_user is not None and current_user.role == "PARENT"
    enrolled = (
        sum(
            1
            for c in room.children
            if c.status == "ACTIVE" and c.parent_id == current_user.id
        )
        if is_parent and current_user is not None
        else sum(1 for c in room.children if c.status == "ACTIVE")
    )
    return ClassroomOut(
        id=room.id,
        name=room.name,
        program_level=room.program_level,
        age_group=room.age_group,
        capacity=max(1, enrolled) if is_parent else room.capacity,
        lead_teacher_id=room.lead_teacher_id,
        lead_teacher_name=room.lead_teacher.full_name if room.lead_teacher else None,
        enrolled_count=enrolled,
    )


@router.get("", response_model=list[ClassroomOut])
def list_classrooms(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ClassroomOut]:
    """List classrooms (parents see only classrooms their own children attend, without school-wide occupancy)."""
    stmt = (
        select(Classroom)
        .options(joinedload(Classroom.lead_teacher), joinedload(Classroom.children))
        .order_by(Classroom.id)
    )
    if current_user.role == "PARENT":
        parent_room_ids = list(
            db.scalars(
                select(Child.classroom_id).where(
                    Child.parent_id == current_user.id,
                    Child.status == "ACTIVE",
                )
            ).all()
        )
        if not parent_room_ids:
            return []
        stmt = stmt.where(Classroom.id.in_(parent_room_ids))

    rooms = db.scalars(stmt).unique().all()
    return [_to_classroom_out(room, current_user) for room in rooms]


@router.post("", response_model=ClassroomOut, status_code=status.HTTP_201_CREATED)
def create_classroom(
    payload: ClassroomCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ClassroomOut:
    """Create a new classroom (ADMIN only)."""
    if db.scalar(select(Classroom).where(Classroom.name == payload.name.strip())):
        raise HTTPException(status_code=400, detail="Classroom with this name already exists")

    room = Classroom(
        name=payload.name.strip(),
        program_level=payload.program_level.strip(),
        age_group=payload.age_group.strip(),
        capacity=payload.capacity,
        lead_teacher_id=payload.lead_teacher_id,
    )
    db.add(room)
    db.commit()
    db.refresh(room)
    room = db.scalar(
        select(Classroom)
        .options(joinedload(Classroom.lead_teacher), joinedload(Classroom.children))
        .where(Classroom.id == room.id)
    )
    return _to_classroom_out(room)


@router.patch("/{classroom_id}", response_model=ClassroomOut)
def update_classroom(
    classroom_id: int,
    payload: ClassroomUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ClassroomOut:
    """Update classroom name, capacity, or lead teacher assignment (ADMIN only)."""
    room = db.get(Classroom, classroom_id)
    if not room:
        raise HTTPException(status_code=404, detail="Classroom not found")

    updates = payload.model_dump(exclude_unset=True)
    if "lead_teacher_id" in updates and updates["lead_teacher_id"] is not None:
        teacher = db.get(User, updates["lead_teacher_id"])
        if not teacher or teacher.role not in {"TEACHER", "ADMIN"}:
            raise HTTPException(status_code=400, detail="Valid teacher user is required")

    for field, value in updates.items():
        setattr(room, field, value.strip() if isinstance(value, str) else value)

    db.commit()
    loaded = db.scalar(
        select(Classroom)
        .options(joinedload(Classroom.lead_teacher), joinedload(Classroom.children))
        .where(Classroom.id == room.id)
    )
    return _to_classroom_out(loaded)
