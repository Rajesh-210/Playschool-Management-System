"""User directory and creation routes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import require_roles
from app.database import get_db
from app.models import User
from app.schemas import UserCreate, UserOut
from app.security import hash_password

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=list[UserOut])
def list_users(
    role: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> list[UserOut]:
    """List users, optionally filtered by role (ADMIN or TEACHER only)."""
    stmt = select(User).order_by(User.full_name)
    if role:
        stmt = stmt.where(User.role == role.upper())
    users = db.scalars(stmt).all()
    return [UserOut.model_validate(u) for u in users]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> UserOut:
    """Create a new teacher, parent, or admin account (ADMIN only)."""
    normalized_email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == normalized_email)):
        raise HTTPException(status_code=400, detail="Email is already registered")

    user = User(
        full_name=payload.full_name.strip(),
        email=normalized_email,
        phone=payload.phone.strip(),
        role=payload.role,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)
