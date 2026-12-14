"""Student leave request workflow routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Child, LeaveRequest, User
from app.schemas import LeaveRequestCreate, LeaveRequestOut, LeaveStatusUpdate

router = APIRouter(prefix="/leaves", tags=["Leave Requests"])


def _to_leave_out(leave: LeaveRequest) -> LeaveRequestOut:
    child = leave.child
    return LeaveRequestOut(
        id=leave.id,
        child_id=leave.child_id,
        start_date=leave.start_date,
        end_date=leave.end_date,
        reason=leave.reason,
        status=leave.status,
        created_at=leave.created_at,
        child_name=f"{child.first_name} {child.last_name}" if child else "",
        classroom_name=child.classroom.name if child and child.classroom else "",
    )


@router.get("", response_model=list[LeaveRequestOut])
def list_leaves(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[LeaveRequestOut]:
    """List leave requests (parents only see requests for their children)."""
    stmt = (
        select(LeaveRequest)
        .join(Child)
        .options(joinedload(LeaveRequest.child).joinedload(Child.classroom))
        .order_by(LeaveRequest.created_at.desc(), LeaveRequest.id.desc())
    )
    if current_user.role == "PARENT":
        stmt = stmt.where(Child.parent_id == current_user.id)

    leaves = db.scalars(stmt).unique().all()
    return [_to_leave_out(item) for item in leaves]


@router.post("", response_model=LeaveRequestOut, status_code=status.HTTP_201_CREATED)
def create_leave_request(
    payload: LeaveRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LeaveRequestOut:
    """Submit a leave request for a student."""
    child = db.get(Child, payload.child_id)
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")
    if current_user.role == "PARENT" and child.parent_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only request leave for your own child")
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=400, detail="End date cannot be before start date")

    leave = LeaveRequest(**payload.model_dump())
    db.add(leave)
    db.commit()
    loaded = db.scalar(
        select(LeaveRequest)
        .options(joinedload(LeaveRequest.child).joinedload(Child.classroom))
        .where(LeaveRequest.id == leave.id)
    )
    return _to_leave_out(loaded)


@router.patch("/{leave_id}/status", response_model=LeaveRequestOut)
def update_leave_status(
    leave_id: int,
    payload: LeaveStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> LeaveRequestOut:
    """Approve or reject a leave request (ADMIN or TEACHER)."""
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
    return _to_leave_out(loaded)
