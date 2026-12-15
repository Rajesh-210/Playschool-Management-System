"""Phase 1 Academic Foundation: Academic Years, Class-wise Subjects, and Teacher Assignments."""

from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import AcademicYear, Child, Classroom, Subject, User
from app.schemas import (
    AcademicYearCreate,
    AcademicYearOut,
    AcademicYearUpdate,
    SubjectCreate,
    SubjectOut,
    SubjectSeedRequest,
    SubjectUpdate,
)

router = APIRouter(prefix="/academics", tags=["Academics · Phase 1"])

KINDERGARTEN_LEVELS = {"Playgroup", "Nursery", "LKG", "UKG"}

KINDERGARTEN_SUBJECTS = [
    ("English", "ENG"),
    ("Telugu", "TEL"),
    ("Hindi", "HIN"),
    ("Mathematics", "MAT"),
    ("Environmental Awareness", "EVA"),
    ("Rhymes & Phonics", "RHY"),
    ("Art & Craft", "ART"),
    ("General Knowledge", "GK"),
    ("Physical Activities", "PHY"),
]

PRIMARY_LOWER_SUBJECTS = [
    ("English", "ENG"),
    ("Telugu", "TEL"),
    ("Hindi", "HIN"),
    ("Mathematics", "MAT"),
    ("Environmental Studies (EVS)", "EVS"),
    ("Computer Science", "CS"),
    ("General Knowledge", "GK"),
    ("Art & Craft", "ART"),
    ("Physical Education", "PE"),
]

PRIMARY_UPPER_SUBJECTS = [
    ("English", "ENG"),
    ("Telugu", "TEL"),
    ("Hindi", "HIN"),
    ("Mathematics", "MAT"),
    ("Environmental Studies (EVS)", "EVS"),
    ("Science", "SCI"),
    ("Social Studies", "SOC"),
    ("Computer Science", "CS"),
    ("General Knowledge", "GK"),
    ("Art & Craft", "ART"),
    ("Physical Education", "PE"),
]


def _ensure_default_academic_year(db: Session) -> None:
    if db.scalar(select(AcademicYear.id).limit(1)) is None:
        db.add(
            AcademicYear(
                name="2026-27",
                start_date=date(2026, 6, 1),
                end_date=date(2027, 4, 30),
                is_current=True,
                is_active=True,
            )
        )
        db.commit()


def _to_subject_out(sub: Subject) -> SubjectOut:
    return SubjectOut(
        id=sub.id,
        academic_year_id=sub.academic_year_id,
        academic_year_name=sub.academic_year.name if sub.academic_year else "",
        classroom_id=sub.classroom_id,
        classroom_name=sub.classroom.name if sub.classroom else "",
        program_level=sub.classroom.program_level if sub.classroom else "",
        teacher_id=sub.teacher_id,
        teacher_name=sub.teacher.full_name if sub.teacher else None,
        name=sub.name,
        code=sub.code,
        assessment_type=sub.assessment_type,  # type: ignore[arg-type]
        max_marks=sub.max_marks,
        passing_marks=sub.passing_marks,
        is_active=sub.is_active,
        created_at=sub.created_at,
    )


def _program_short_code(program_level: str) -> str:
    return (
        program_level.upper()
        .replace(" STD", "")
        .replace("PLAYGROUP", "PG")
        .replace("NURSERY", "NUR")
        .replace(" ", "")[:6]
    )


@router.get("/years", response_model=list[AcademicYearOut])
def list_academic_years(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[AcademicYearOut]:
    """List configured academic years (auto-initializes 2026-27 if empty)."""
    _ensure_default_academic_year(db)
    rows = db.scalars(select(AcademicYear).order_by(AcademicYear.start_date.desc(), AcademicYear.id.desc())).all()
    return [AcademicYearOut.model_validate(r) for r in rows]


@router.post("/years", response_model=AcademicYearOut, status_code=status.HTTP_201_CREATED)
def create_academic_year(
    payload: AcademicYearCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> AcademicYearOut:
    """Create a new academic year without overwriting historical records (ADMIN only)."""
    if payload.end_date <= payload.start_date:
        raise HTTPException(status_code=400, detail="End date must be after start date")

    clean_name = payload.name.strip()
    if db.scalar(select(AcademicYear).where(AcademicYear.name == clean_name)):
        raise HTTPException(status_code=400, detail="Academic year already exists")

    if payload.is_current:
        db.execute(update(AcademicYear).values(is_current=False))

    year = AcademicYear(
        name=clean_name,
        start_date=payload.start_date,
        end_date=payload.end_date,
        is_current=payload.is_current,
        is_active=payload.is_active,
    )
    db.add(year)
    db.commit()
    db.refresh(year)
    return AcademicYearOut.model_validate(year)


@router.patch("/years/{year_id}", response_model=AcademicYearOut)
def update_academic_year(
    year_id: int,
    payload: AcademicYearUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> AcademicYearOut:
    """Update an academic year or mark it as current (ADMIN only)."""
    year = db.get(AcademicYear, year_id)
    if not year:
        raise HTTPException(status_code=404, detail="Academic year not found")

    updates = payload.model_dump(exclude_unset=True)
    if updates.get("is_current") is True:
        db.execute(update(AcademicYear).values(is_current=False))

    for field, value in updates.items():
        setattr(year, field, value.strip() if isinstance(value, str) else value)

    if year.end_date <= year.start_date:
        raise HTTPException(status_code=400, detail="End date must be after start date")

    db.commit()
    db.refresh(year)
    return AcademicYearOut.model_validate(year)


@router.get("/subjects", response_model=list[SubjectOut])
def list_subjects(
    academic_year_id: int | None = Query(default=None),
    classroom_id: int | None = Query(default=None),
    include_inactive: bool = Query(default=True),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SubjectOut]:
    """List subjects scoped by role (ADMIN: all; TEACHER: assigned; PARENT: own children's classes)."""
    _ensure_default_academic_year(db)
    stmt = (
        select(Subject)
        .options(
            joinedload(Subject.academic_year),
            joinedload(Subject.classroom),
            joinedload(Subject.teacher),
        )
        .order_by(Subject.classroom_id.asc(), Subject.name.asc())
    )
    if academic_year_id is not None:
        stmt = stmt.where(Subject.academic_year_id == academic_year_id)
    if classroom_id is not None:
        stmt = stmt.where(Subject.classroom_id == classroom_id)

    if current_user.role == "ADMIN":
        if not include_inactive:
            stmt = stmt.where(Subject.is_active.is_(True))
    elif current_user.role == "TEACHER":
        lead_room_ids = list(
            db.scalars(select(Classroom.id).where(Classroom.lead_teacher_id == current_user.id)).all()
        )
        stmt = stmt.where(Subject.is_active.is_(True))
        if lead_room_ids:
            stmt = stmt.where(
                or_(
                    Subject.teacher_id == current_user.id,
                    Subject.classroom_id.in_(lead_room_ids),
                )
            )
        else:
            stmt = stmt.where(Subject.teacher_id == current_user.id)
    else:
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
        stmt = stmt.where(Subject.is_active.is_(True), Subject.classroom_id.in_(parent_room_ids))

    rows = db.scalars(stmt).unique().all()
    return [_to_subject_out(s) for s in rows]


@router.post("/subjects", response_model=SubjectOut, status_code=status.HTTP_201_CREATED)
def create_subject(
    payload: SubjectCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> SubjectOut:
    """Create a class-wise subject and optionally assign a teacher (ADMIN only)."""
    if not db.get(AcademicYear, payload.academic_year_id):
        raise HTTPException(status_code=404, detail="Academic year not found")
    classroom = db.get(Classroom, payload.classroom_id)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    if payload.teacher_id is not None:
        teacher = db.get(User, payload.teacher_id)
        if not teacher or teacher.role != "TEACHER":
            raise HTTPException(status_code=404, detail="Teacher account not found")
    if payload.assessment_type == "MARKS" and payload.max_marks <= 0:
        raise HTTPException(status_code=400, detail="Maximum marks must be greater than 0 for marks-based subjects")
    if payload.passing_marks > payload.max_marks:
        raise HTTPException(status_code=400, detail="Passing marks cannot exceed maximum marks")

    clean_name = payload.name.strip()
    dup = db.scalar(
        select(Subject).where(
            Subject.academic_year_id == payload.academic_year_id,
            Subject.classroom_id == payload.classroom_id,
            Subject.name == clean_name,
        )
    )
    if dup:
        raise HTTPException(status_code=400, detail="Subject already exists for this class and academic year")

    default_code = f"{clean_name[:3].upper()}-{_program_short_code(classroom.program_level)}"
    subject = Subject(
        academic_year_id=payload.academic_year_id,
        classroom_id=payload.classroom_id,
        teacher_id=payload.teacher_id,
        name=clean_name,
        code=(payload.code.strip().upper() or default_code),
        assessment_type=payload.assessment_type,
        max_marks=payload.max_marks if payload.assessment_type == "MARKS" else 0,
        passing_marks=payload.passing_marks if payload.assessment_type == "MARKS" else 0,
        is_active=payload.is_active,
    )
    db.add(subject)
    db.commit()
    loaded = db.scalar(
        select(Subject)
        .options(
            joinedload(Subject.academic_year),
            joinedload(Subject.classroom),
            joinedload(Subject.teacher),
        )
        .where(Subject.id == subject.id)
    )
    return _to_subject_out(loaded)


@router.patch("/subjects/{subject_id}", response_model=SubjectOut)
def update_subject(
    subject_id: int,
    payload: SubjectUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> SubjectOut:
    """Update subject details, teacher assignment, marks, or active status (ADMIN only)."""
    subject = db.get(Subject, subject_id)
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    updates = payload.model_dump(exclude_unset=True)
    clear_teacher = updates.pop("clear_teacher", False)

    if "classroom_id" in updates and not db.get(Classroom, updates["classroom_id"]):
        raise HTTPException(status_code=404, detail="Classroom not found")
    if "teacher_id" in updates and updates["teacher_id"] is not None:
        teacher = db.get(User, updates["teacher_id"])
        if not teacher or teacher.role != "TEACHER":
            raise HTTPException(status_code=404, detail="Teacher account not found")

    for field, value in updates.items():
        if field == "code" and isinstance(value, str):
            setattr(subject, field, value.strip().upper())
        else:
            setattr(subject, field, value.strip() if isinstance(value, str) else value)

    if clear_teacher:
        subject.teacher_id = None

    if subject.assessment_type == "MARKS" and subject.max_marks <= 0:
        raise HTTPException(status_code=400, detail="Maximum marks must be greater than 0 for marks-based subjects")
    if subject.passing_marks > subject.max_marks:
        raise HTTPException(status_code=400, detail="Passing marks cannot exceed maximum marks")

    db.commit()
    loaded = db.scalar(
        select(Subject)
        .options(
            joinedload(Subject.academic_year),
            joinedload(Subject.classroom),
            joinedload(Subject.teacher),
        )
        .where(Subject.id == subject.id)
    )
    return _to_subject_out(loaded)


@router.delete("/subjects/{subject_id}")
def delete_subject(
    subject_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> dict[str, str]:
    """Delete a subject (ADMIN only)."""
    subject = db.get(Subject, subject_id)
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    db.delete(subject)
    db.commit()
    return {"message": "Subject deleted successfully"}


@router.post("/subjects/seed-defaults", response_model=list[SubjectOut])
def seed_default_subjects(
    payload: SubjectSeedRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> list[SubjectOut]:
    """Load age-appropriate recommended subjects for Playgroup–UKG (skill grades) and 1st–5th Std (marks) idempotently."""
    year = db.get(AcademicYear, payload.academic_year_id)
    if not year:
        raise HTTPException(status_code=404, detail="Academic year not found")

    room_stmt = select(Classroom).order_by(Classroom.id.asc())
    if payload.classroom_id is not None:
        room_stmt = room_stmt.where(Classroom.id == payload.classroom_id)
    rooms = db.scalars(room_stmt).all()
    if not rooms:
        raise HTTPException(status_code=404, detail="Classroom not found")

    existing_keys = {
        (s.academic_year_id, s.classroom_id, s.name)
        for s in db.scalars(
            select(Subject).where(Subject.academic_year_id == year.id)
        ).all()
    }

    for room in rooms:
        is_kg = room.program_level in KINDERGARTEN_LEVELS
        if is_kg:
            catalog = KINDERGARTEN_SUBJECTS
            assessment_type = "GRADE_SKILL"
            max_marks = 0
            passing_marks = 0
        elif room.program_level in {"1st Std", "2nd Std"}:
            catalog = PRIMARY_LOWER_SUBJECTS
            assessment_type = "MARKS"
            max_marks = 100
            passing_marks = 35
        else:
            catalog = PRIMARY_UPPER_SUBJECTS
            assessment_type = "MARKS"
            max_marks = 100
            passing_marks = 35

        short_lvl = _program_short_code(room.program_level)
        for sub_name, sub_prefix in catalog:
            key = (year.id, room.id, sub_name)
            if key not in existing_keys:
                db.add(
                    Subject(
                        academic_year_id=year.id,
                        classroom_id=room.id,
                        teacher_id=room.lead_teacher_id,
                        name=sub_name,
                        code=f"{sub_prefix}-{short_lvl}",
                        assessment_type=assessment_type,
                        max_marks=max_marks,
                        passing_marks=passing_marks,
                        is_active=True,
                    )
                )
                existing_keys.add(key)

    db.commit()
    out_stmt = (
        select(Subject)
        .options(
            joinedload(Subject.academic_year),
            joinedload(Subject.classroom),
            joinedload(Subject.teacher),
        )
        .where(Subject.academic_year_id == year.id)
        .order_by(Subject.classroom_id.asc(), Subject.name.asc())
    )
    if payload.classroom_id is not None:
        out_stmt = out_stmt.where(Subject.classroom_id == payload.classroom_id)
    rows = db.scalars(out_stmt).unique().all()
    return [_to_subject_out(s) for s in rows]
