"""Admissions enquiry and 1-click student conversion routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import require_roles
from app.database import get_db
from app.models import AdmissionEnquiry, Child, Classroom, User
from app.schemas import (
    AdmissionEnquiryConvert,
    AdmissionEnquiryCreate,
    AdmissionEnquiryOut,
    AdmissionEnquiryUpdate,
    ChildOut,
)
from app.security import hash_password

router = APIRouter(prefix="/enquiries", tags=["Admissions Enquiries"])


@router.post("", response_model=AdmissionEnquiryOut, status_code=status.HTTP_201_CREATED)
def submit_enquiry(
    payload: AdmissionEnquiryCreate,
    db: Session = Depends(get_db),
) -> AdmissionEnquiryOut:
    """Public endpoint allowing prospective parents to submit an admission enquiry."""
    enquiry = AdmissionEnquiry(
        child_name=payload.child_name.strip(),
        date_of_birth=payload.date_of_birth,
        program_level=payload.program_level.strip(),
        parent_name=payload.parent_name.strip(),
        parent_phone=payload.parent_phone.strip(),
        parent_email=payload.parent_email.strip().lower(),
        preferred_visit_date=payload.preferred_visit_date,
        notes=payload.notes.strip(),
        status="NEW",
    )
    db.add(enquiry)
    db.commit()
    db.refresh(enquiry)
    return AdmissionEnquiryOut.model_validate(enquiry)


@router.get("", response_model=list[AdmissionEnquiryOut])
def list_enquiries(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> list[AdmissionEnquiryOut]:
    """List all admission enquiries (ADMIN or TEACHER)."""
    enquiries = db.scalars(
        select(AdmissionEnquiry).order_by(AdmissionEnquiry.created_at.desc(), AdmissionEnquiry.id.desc())
    ).all()
    return [AdmissionEnquiryOut.model_validate(e) for e in enquiries]


@router.patch("/{enquiry_id}", response_model=AdmissionEnquiryOut)
def update_enquiry(
    enquiry_id: int,
    payload: AdmissionEnquiryUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> AdmissionEnquiryOut:
    """Update admission enquiry status or follow-up notes."""
    enquiry = db.get(AdmissionEnquiry, enquiry_id)
    if not enquiry:
        raise HTTPException(status_code=404, detail="Enquiry not found")

    enquiry.status = payload.status
    if payload.notes is not None:
        enquiry.notes = payload.notes.strip()
    db.commit()
    db.refresh(enquiry)
    return AdmissionEnquiryOut.model_validate(enquiry)


@router.post("/{enquiry_id}/convert", response_model=ChildOut, status_code=status.HTTP_201_CREATED)
def convert_enquiry_to_student(
    enquiry_id: int,
    payload: AdmissionEnquiryConvert,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ChildOut:
    """Convert an admission enquiry into a parent account + enrolled student (ADMIN only)."""
    enquiry = db.get(AdmissionEnquiry, enquiry_id)
    if not enquiry:
        raise HTTPException(status_code=404, detail="Enquiry not found")
    if enquiry.status == "ENROLLED":
        raise HTTPException(status_code=400, detail="Enquiry has already been enrolled")

    classroom = db.get(Classroom, payload.classroom_id)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")

    parent = db.scalar(select(User).where(User.email == enquiry.parent_email.lower()))
    if not parent:
        parent = User(
            full_name=enquiry.parent_name,
            email=enquiry.parent_email.lower(),
            phone=enquiry.parent_phone,
            role="PARENT",
            password_hash=hash_password(payload.default_password),
        )
        db.add(parent)
        db.flush()

    parts = enquiry.child_name.strip().split(maxsplit=1)
    first_name = parts[0]
    last_name = parts[1] if len(parts) > 1 else "Student"

    child = Child(
        first_name=first_name,
        last_name=last_name,
        date_of_birth=enquiry.date_of_birth,
        gender="Not Specified",
        blood_group="O+",
        allergies=payload.allergies.strip() or "None",
        medical_notes=enquiry.notes,
        emergency_contact_name=payload.emergency_contact_name.strip(),
        emergency_contact_phone=payload.emergency_contact_phone.strip(),
        authorized_pickup_persons=payload.authorized_pickup_persons.strip(),
        parent_id=parent.id,
        classroom_id=classroom.id,
        status="ACTIVE",
    )
    db.add(child)
    enquiry.status = "ENROLLED"
    db.commit()

    loaded = db.scalar(
        select(Child)
        .options(joinedload(Child.parent), joinedload(Child.classroom))
        .where(Child.id == child.id)
    )
    return ChildOut(
        id=loaded.id,
        first_name=loaded.first_name,
        last_name=loaded.last_name,
        date_of_birth=loaded.date_of_birth,
        gender=loaded.gender,
        blood_group=loaded.blood_group,
        allergies=loaded.allergies,
        medical_notes=loaded.medical_notes,
        emergency_contact_name=loaded.emergency_contact_name,
        emergency_contact_phone=loaded.emergency_contact_phone,
        authorized_pickup_persons=loaded.authorized_pickup_persons,
        parent_id=loaded.parent_id,
        classroom_id=loaded.classroom_id,
        status=loaded.status,
        enrolled_on=loaded.enrolled_on,
        parent_name=loaded.parent.full_name if loaded.parent else "",
        parent_phone=loaded.parent.phone if loaded.parent else "",
        classroom_name=loaded.classroom.name if loaded.classroom else "",
        program_level=loaded.classroom.program_level if loaded.classroom else "",
    )
