"""Student (child) admissions and profile routes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Child, Classroom, User
from app.schemas import ChildCreate, ChildOut, ChildUpdate

router = APIRouter(prefix="/children", tags=["Students"])


def _to_child_out(child: Child) -> ChildOut:
    return ChildOut(
        id=child.id,
        first_name=child.first_name,
        last_name=child.last_name,
        date_of_birth=child.date_of_birth,
        gender=child.gender,
        blood_group=child.blood_group,
        allergies=child.allergies,
        medical_notes=child.medical_notes,
        emergency_contact_name=child.emergency_contact_name,
        emergency_contact_phone=child.emergency_contact_phone,
        authorized_pickup_persons=child.authorized_pickup_persons,
        parent_id=child.parent_id,
        classroom_id=child.classroom_id,
        status=child.status,
        enrolled_on=child.enrolled_on,
        parent_name=child.parent.full_name if child.parent else "",
        parent_phone=child.parent.phone if child.parent else "",
        classroom_name=child.classroom.name if child.classroom else "",
        program_level=child.classroom.program_level if child.classroom else "",
    )


@router.get("", response_model=list[ChildOut])
def list_children(
    classroom_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ChildOut]:
    """List students (parents only see their own children)."""
    stmt = (
        select(Child)
        .options(joinedload(Child.parent), joinedload(Child.classroom))
        .order_by(Child.first_name, Child.last_name)
    )
    if current_user.role == "PARENT":
        stmt = stmt.where(Child.parent_id == current_user.id)
    if classroom_id is not None:
        stmt = stmt.where(Child.classroom_id == classroom_id)

    children = db.scalars(stmt).unique().all()
    return [_to_child_out(c) for c in children]


@router.post("", response_model=ChildOut, status_code=status.HTTP_201_CREATED)
def admit_child(
    payload: ChildCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ChildOut:
    """Admit a new student into a classroom (ADMIN only)."""
    parent = db.get(User, payload.parent_id)
    if not parent or parent.role != "PARENT":
        raise HTTPException(status_code=400, detail="Valid parent user is required")

    classroom = db.get(Classroom, payload.classroom_id)
    if not classroom:
        raise HTTPException(status_code=400, detail="Classroom not found")

    child = Child(**payload.model_dump())
    db.add(child)
    db.commit()
    db.refresh(child)
    loaded = db.scalar(
        select(Child)
        .options(joinedload(Child.parent), joinedload(Child.classroom))
        .where(Child.id == child.id)
    )
    return _to_child_out(loaded)


@router.delete("/{child_id}")
def delete_child(
    child_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> dict[str, str]:
    """Permanently delete a student record and cascading child records (ADMIN only)."""
    child = db.get(Child, child_id)
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")

    db.delete(child)
    db.commit()
    return {"message": "Student record deleted successfully"}


@router.patch("/{child_id}", response_model=ChildOut)
def update_child(
    child_id: int,
    payload: ChildUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> ChildOut:
    """Update student safety, medical, or classroom details."""
    child = db.get(Child, child_id)
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(child, field, value)

    db.commit()
    loaded = db.scalar(
        select(Child)
        .options(joinedload(Child.parent), joinedload(Child.classroom))
        .where(Child.id == child.id)
    )
    return _to_child_out(loaded)


@router.delete("/{child_id}")
def delete_child(
    child_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> dict[str, str]:
    """Permanently delete a student record and cascading child records (ADMIN only)."""
    child = db.get(Child, child_id)
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")

    db.delete(child)
    db.commit()
    return {"message": "Student record deleted successfully"}
