"""Teacher & student leave request workflow routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Child, LeaveRequest, User
from app.schemas import LeaveRequestCreate, LeaveRequestOut, LeaveStatusUpdate

router = APIRouter(prefix="/leaves", tags=["Leave Requests"])


def _to_leave_out(leave: LeaveRequest, users_by_id: dict[int, User]) -> LeaveRequestOut:
    child = leave.child
    requester = users_by_id.get(leave.user_id) if leave.user_id else None
    if not requester and child:
        requester = users_by_id.get(child.parent_id)
    return LeaveRequestOut(
        id=leave.id,
        child_id=leave.child_id,
        user_id=leave.user_id,
        requester_role=leave.requester_role,
        requester_name=requester.full_name if requester else "",
        start_date=leave.start_date,
        end_date=leave.end_date,
        reason=leave.reason,
        status=leave.status,  # type: ignore[arg-type]
        created_at=leave.created_at,
        child_name=f"{child.first_name} {child.last_name}" if child else (requester.full_name if requester else ""),
        classroom_name=child.classroom.name if child and child.classroom else ("Staff / Teacher" if leave.requester_role == "TEACHER" else ""),
    )


@router.get("", response_model=list[LeaveRequestOut])
def list_leaves(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[LeaveRequestOut]:
    """List leave requests: ADMIN sees all (teacher + student); teachers/parents see only their own."""
    stmt = (
        select(LeaveRequest)
        .outerjoin(Child)
        .options(joinedload(LeaveRequest.child).joinedload(Child.classroom))
        .order_by(LeaveRequest.created_at.desc(), LeaveRequest.id.desc())
    )
    if current_user.role == "TEACHER":
        stmt = stmt.where(LeaveRequest.user_id == current_user.id)
    elif current_user.role == "PARENT":
        stmt = stmt.where(
            or_(
                LeaveRequest.user_id == current_user.id,
                Child.parent_id == current_user.id,
            )
        )

    leaves = db.scalars(stmt).unique().all()
    users_by_id = {u.id: u for u in db.scalars(select(User)).all()}
    return [_to_leave_out(item, users_by_id) for item in leaves]


@router.post("", response_model=LeaveRequestOut, status_code=status.HTTP_201_CREATED)
def create_leave_request(
    payload: LeaveRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("TEACHER", "PARENT")),
) -> LeaveRequestOut:
    """Submit a leave request (TEACHER or PARENT only; ADMIN/Principal cannot raise leaves)."""
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=400, detail="End date cannot be before start date")

    child_id: int | None = None
    if current_user.role == "PARENT":
        if payload.child_id is None:
            raise HTTPException(status_code=400, detail="Please select your child for the leave request")
        child = db.get(Child, payload.child_id)
        if not child:
            raise HTTPException(status_code=404, detail="Student not found")
        if child.parent_id != current_user.id:
            raise HTTPException(status_code=403, detail="You can only request leave for your own child")
        child_id = child.id

    leave = LeaveRequest(
        child_id=child_id,
        user_id=current_user.id,
        requester_role=current_user.role,
        start_date=payload.start_date,
        end_date=payload.end_date,
        reason=payload.reason.strip(),
    )
    db.add(leave)
    db.commit()
    loaded = db.scalar(
        select(LeaveRequest)
        .options(joinedload(LeaveRequest.child).joinedload(Child.classroom))
        .where(LeaveRequest.id == leave.id)
    )
    users_by_id = {u.id: u for u in db.scalars(select(User)).all()}
    return _to_leave_out(loaded, users_by_id)


@router.patch("/{leave_id}/status", response_model=LeaveRequestOut)
def update_leave_status(
    leave_id: int,
    payload: LeaveStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN")),
) -> LeaveRequestOut:
    """Approve or reject a leave request (ADMIN / Principal only)."""
    leave = db.get(LeaveRequest, leave_id)
    if not leave:
        raise HTTPException(status_code=404, detail="Leave request not found")

    leave.status = payload.status
    leave.reviewed_by = current_user.id
    db.commit()
    loaded = db.scalar(
        select(LeaveRequest)
        .options(joinedload(LeaveRequest.child).joinedload(Child.classroom))
        .where(LeaveRequest.id == leave.id)
    )
    users_by_id = {u.id: u for u in db.scalars(select(User)).all()}
    return _to_leave_out(loaded, users_by_id)
