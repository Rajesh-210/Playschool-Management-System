"""School holidays & academic calendar routes."""

from datetime import date
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import Holiday, User
from app.schemas import HolidayCreate, HolidayOut

router = APIRouter(prefix="/holidays", tags=["Holidays & Calendar"])

STANDARD_HOLIDAYS: list[dict] = [
    {
        "title": "Christmas Holiday",
        "holiday_date": date(2026, 12, 25),
        "end_date": None,
        "category": "Festival",
        "description": "School closed for Christmas celebrations.",
    },
    {
        "title": "New Year's Day",
        "holiday_date": date(2027, 1, 1),
        "end_date": None,
        "category": "School Event",
        "description": "New Year holiday — campus reopens Jan 2.",
    },
    {
        "title": "Sankranti / Pongal Vacation",
        "holiday_date": date(2027, 1, 13),
        "end_date": date(2027, 1, 16),
        "category": "Vacation",
        "description": "Bhogi, Makar Sankranti & Kanuma festive break (Telangana).",
    },
    {
        "title": "Republic Day",
        "holiday_date": date(2027, 1, 26),
        "end_date": None,
        "category": "National",
        "description": "Flag hoisting at 9:00 AM followed by cultural program.",
    },
    {
        "title": "Maha Shivaratri",
        "holiday_date": date(2027, 3, 6),
        "end_date": None,
        "category": "Festival",
        "description": "Public festival holiday.",
    },
    {
        "title": "Holi",
        "holiday_date": date(2027, 3, 22),
        "end_date": None,
        "category": "Festival",
        "description": "School closed for Holi festival.",
    },
    {
        "title": "Ugadi (Telugu New Year)",
        "holiday_date": date(2027, 4, 7),
        "end_date": None,
        "category": "Festival",
        "description": "Telangana State Ugadi Festival Holiday.",
    },
]


@router.get("", response_model=list[HolidayOut])
def list_holidays(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[HolidayOut]:
    """List all scheduled school holidays and calendar events."""
    rows = db.scalars(select(Holiday).order_by(Holiday.holiday_date.asc(), Holiday.id.asc())).all()
    return [HolidayOut.model_validate(row) for row in rows]


@router.post("", response_model=HolidayOut, status_code=status.HTTP_201_CREATED)
def create_holiday(
    payload: HolidayCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN")),
) -> HolidayOut:
    """Add a holiday or event to the school calendar (ADMIN only)."""
    if payload.end_date is not None and payload.end_date < payload.holiday_date:
        raise HTTPException(status_code=400, detail="End date cannot be before start date")

    holiday = Holiday(
        title=payload.title.strip(),
        holiday_date=payload.holiday_date,
        end_date=payload.end_date,
        category=payload.category,
        description=payload.description.strip(),
        created_by=current_user.id,
    )
    db.add(holiday)
    db.commit()
    db.refresh(holiday)
    return HolidayOut.model_validate(holiday)


@router.post("/seed-standard", response_model=list[HolidayOut])
def seed_standard_holidays(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN")),
) -> list[HolidayOut]:
    """Load standard 2026-27 Telangana / Indian school holidays idempotently (ADMIN only)."""
    existing_keys = {
        (h.title, h.holiday_date) for h in db.scalars(select(Holiday)).all()
    }
    for item in STANDARD_HOLIDAYS:
        if (item["title"], item["holiday_date"]) not in existing_keys:
            db.add(Holiday(**item, created_by=current_user.id))
    db.commit()
    rows = db.scalars(select(Holiday).order_by(Holiday.holiday_date.asc(), Holiday.id.asc())).all()
    return [HolidayOut.model_validate(row) for row in rows]


@router.delete("/{holiday_id}")
def delete_holiday(
    holiday_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> dict[str, str]:
    """Delete a holiday entry (ADMIN only)."""
    holiday = db.get(Holiday, holiday_id)
    if not holiday:
        raise HTTPException(status_code=404, detail="Holiday not found")
    db.delete(holiday)
    db.commit()
    return {"message": "Holiday deleted successfully"}
