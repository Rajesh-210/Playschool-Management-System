"""School and classroom announcements routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Announcement, Child, Classroom, User
from app.schemas import AnnouncementCreate, AnnouncementOut

router = APIRouter(prefix="/announcements", tags=["Announcements"])


@router.get("", response_model=list[AnnouncementOut])
def list_announcements(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[AnnouncementOut]:
    """List announcements visible to the current user."""
    stmt = select(Announcement).order_by(Announcement.created_at.desc(), Announcement.id.desc())
    if current_user.role == "PARENT":
        classroom_ids = list(
            db.scalars(select(Child.classroom_id).where(Child.parent_id == current_user.id)).all()
        )
        if classroom_ids:
            stmt = stmt.where(
                or_(
                    Announcement.classroom_id.is_(None),
                    Announcement.classroom_id.in_(classroom_ids),
                )
            )
        else:
            stmt = stmt.where(Announcement.classroom_id.is_(None))

    notices = db.scalars(stmt).all()
    users_by_id = {u.id: u.full_name for u in db.scalars(select(User)).all()}
    return [
        AnnouncementOut(
            id=n.id,
            title=n.title,
            message=n.message,
            target_audience=n.target_audience,
            classroom_id=n.classroom_id,
            created_at=n.created_at,
            author_name=users_by_id.get(n.created_by, "LittleBloom Staff"),
        )
        for n in notices
    ]


@router.post("", response_model=AnnouncementOut, status_code=status.HTTP_201_CREATED)
def create_announcement(
    payload: AnnouncementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> AnnouncementOut:
    """Post a school-wide or classroom-specific announcement."""
    target_audience = payload.target_audience
    if payload.classroom_id is not None:
        classroom = db.get(Classroom, payload.classroom_id)
        if not classroom:
            raise HTTPException(status_code=404, detail="Classroom not found")
        target_audience = classroom.name

    notice = Announcement(
        title=payload.title.strip(),
        message=payload.message.strip(),
        target_audience=target_audience,
        classroom_id=payload.classroom_id,
        created_by=current_user.id,
    )
    db.add(notice)
    db.commit()
    db.refresh(notice)
    return AnnouncementOut(
        id=notice.id,
        title=notice.title,
        message=notice.message,
        target_audience=notice.target_audience,
        classroom_id=notice.classroom_id,
        created_at=notice.created_at,
        author_name=current_user.full_name,
    )
