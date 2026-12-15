"""Academic Management (Phase 1 Foundation & Phase 2 Examination Setup)."""

from datetime import date, datetime, timedelta, timezone
import json
import re
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, or_, select, update
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import (
    AcademicYear,
    Child,
    Classroom,
    ExamPattern,
    ExamSchedule,
    GradingRule,
    Subject,
    User,
)
from app.schemas import (
    AcademicYearCreate,
    AcademicYearOut,
    AcademicYearUpdate,
    AutoScheduleRequest,
    ExamPatternCreate,
    ExamPatternOut,
    ExamPatternSeedRequest,
    ExamPatternUpdate,
    ExamScheduleCreate,
    ExamScheduleOut,
    ExamScheduleUpdate,
    GradingRuleCreate,
    GradingRuleOut,
    GradingRuleUpdate,
    GradingSeedRequest,
    StudentPromoteOut,
    StudentPromoteRequest,
    SubjectCreate,
    SubjectOut,
    SubjectSeedRequest,
    SubjectUpdate,
    TimetablePublishRequest,
)

router = APIRouter(prefix="/academics", tags=["Academics"])

KINDERGARTEN_LEVELS = {"Playgroup", "Nursery", "LKG", "UKG"}

KINDERGARTEN_SKILL_CATEGORIES = [
    "Oral Assessment",
    "Reading Skills",
    "Writing Skills",
    "Recognition & Identification",
    "Rhymes & Recitation",
    "Classroom Participation",
    "Creative Activities",
    "Behaviour & Social Skills",
    "Physical Activities",
]

PRIMARY_DEFAULT_PATTERNS = [
    ("Unit Test 1", 25, 9, 10),
    ("Unit Test 2", 25, 9, 10),
    ("Quarterly Examination", 50, 18, 20),
    ("Half-Yearly Examination", 100, 35, 25),
    ("Unit Test 3", 25, 9, 10),
    ("Annual Examination", 100, 35, 25),
]

KINDERGARTEN_DEFAULT_PATTERNS = [
    ("Term 1 Developmental Assessment", 100),
    ("Term 2 Developmental Assessment", 100),
]

DEFAULT_PRIMARY_GRADES = [
    ("A+", 90, 100, "Outstanding academic mastery", True, 1),
    ("A", 80, 89, "Excellent understanding and performance", True, 2),
    ("B+", 70, 79, "Very good progress across subjects", True, 3),
    ("B", 60, 69, "Good effort and steady learning", True, 4),
    ("C", 50, 59, "Satisfactory; practice regularly for stronger clarity", True, 5),
    ("D", 35, 49, "Basic passing grade; needs guided revision", True, 6),
    ("Needs Improvement", 0, 34, "Below passing threshold; extra support recommended", False, 7),
]

DEFAULT_KINDERGARTEN_GRADES = [
    ("Excellent", 85, 100, "Demonstrates joyful mastery and confident participation", True, 1),
    ("Very Good", 70, 84, "Consistently engages well in class activities", True, 2),
    ("Good", 50, 69, "Shows steady developmental growth", True, 3),
    ("Needs Improvement", 0, 49, "Requires gentle encouragement and extra practice", True, 4),
]

TIME_RE = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")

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


# ---------------------------------------------------------------------------
# Phase 2 Helpers
# ---------------------------------------------------------------------------


def _parse_skill_categories(raw: str) -> list[str]:
    try:
        parsed = json.loads(raw or "[]")
        if isinstance(parsed, list):
            return [str(item).strip() for item in parsed if str(item).strip()]
    except Exception:
        pass
    return []


def _validate_time_range(start_time: str, end_time: str) -> tuple[str, str]:
    st = start_time.strip()
    et = end_time.strip()
    if not TIME_RE.match(st) or not TIME_RE.match(et):
        raise HTTPException(status_code=400, detail="Start and end times must use 24-hour HH:MM format")
    if et <= st:
        raise HTTPException(status_code=400, detail="End time must be after start time")
    return st, et


def _validate_marks_pair(assessment_type: str, max_marks: int, passing_marks: int) -> tuple[int, int]:
    if assessment_type == "GRADE_SKILL":
        return 0, 0
    if max_marks <= 0:
        raise HTTPException(status_code=400, detail="Maximum marks must be greater than 0 for marks-based exams")
    if passing_marks < 0 or passing_marks > max_marks:
        raise HTTPException(status_code=400, detail="Passing marks cannot exceed maximum marks")
    return max_marks, passing_marks


def _to_pattern_out(pattern: ExamPattern) -> ExamPatternOut:
    return ExamPatternOut(
        id=pattern.id,
        academic_year_id=pattern.academic_year_id,
        academic_year_name=pattern.academic_year.name if pattern.academic_year else "",
        classroom_id=pattern.classroom_id,
        classroom_name=pattern.classroom.name if pattern.classroom else "",
        program_level=pattern.classroom.program_level if pattern.classroom else "",
        name=pattern.name,
        assessment_type=pattern.assessment_type,  # type: ignore[arg-type]
        default_max_marks=pattern.default_max_marks,
        default_passing_marks=pattern.default_passing_marks,
        weightage_percent=pattern.weightage_percent,
        start_date=pattern.start_date,
        end_date=pattern.end_date,
        skill_categories=_parse_skill_categories(pattern.skill_categories_json),
        is_active=pattern.is_active,
        is_timetable_published=pattern.is_timetable_published,
        timetable_published_at=pattern.timetable_published_at,
        is_result_published=pattern.is_result_published,
        result_published_at=pattern.result_published_at,
        scheduled_count=len(pattern.schedules or []),
        created_at=pattern.created_at,
    )


def _load_pattern_or_404(db: Session, pattern_id: int) -> ExamPattern:
    pattern = db.scalar(
        select(ExamPattern)
        .options(
            joinedload(ExamPattern.academic_year),
            joinedload(ExamPattern.classroom),
            joinedload(ExamPattern.schedules),
        )
        .where(ExamPattern.id == pattern_id)
    )
    if not pattern:
        raise HTTPException(status_code=404, detail="Exam pattern not found")
    return pattern


def _to_schedule_out(slot: ExamSchedule) -> ExamScheduleOut:
    return ExamScheduleOut(
        id=slot.id,
        academic_year_id=slot.academic_year_id,
        exam_pattern_id=slot.exam_pattern_id,
        exam_pattern_name=slot.exam_pattern.name if slot.exam_pattern else "",
        assessment_type=(slot.exam_pattern.assessment_type if slot.exam_pattern else "MARKS"),  # type: ignore[arg-type]
        is_timetable_published=bool(slot.exam_pattern.is_timetable_published) if slot.exam_pattern else False,
        classroom_id=slot.classroom_id,
        classroom_name=slot.classroom.name if slot.classroom else "",
        program_level=slot.classroom.program_level if slot.classroom else "",
        subject_id=slot.subject_id,
        subject_name=slot.subject.name if slot.subject else "",
        subject_code=slot.subject.code if slot.subject else "",
        teacher_id=slot.teacher_id,
        teacher_name=slot.teacher.full_name if slot.teacher else None,
        exam_date=slot.exam_date,
        start_time=slot.start_time,
        end_time=slot.end_time,
        max_marks=slot.max_marks,
        passing_marks=slot.passing_marks,
        room_note=slot.room_note,
        created_at=slot.created_at,
    )


def _load_schedule_or_404(db: Session, schedule_id: int) -> ExamSchedule:
    slot = db.scalar(
        select(ExamSchedule)
        .options(
            joinedload(ExamSchedule.exam_pattern),
            joinedload(ExamSchedule.classroom),
            joinedload(ExamSchedule.subject),
            joinedload(ExamSchedule.teacher),
        )
        .where(ExamSchedule.id == schedule_id)
    )
    if not slot:
        raise HTTPException(status_code=404, detail="Exam schedule entry not found")
    return slot


def _teacher_room_ids(db: Session, user_id: int) -> list[int]:
    lead_ids = set(db.scalars(select(Classroom.id).where(Classroom.lead_teacher_id == user_id)).all())
    subject_room_ids = set(db.scalars(select(Subject.classroom_id).where(Subject.teacher_id == user_id)).all())
    return sorted(lead_ids | subject_room_ids)


def _parent_room_ids(db: Session, user_id: int) -> list[int]:
    return sorted(
        set(
            db.scalars(
                select(Child.classroom_id).where(
                    Child.parent_id == user_id,
                    Child.status == "ACTIVE",
                )
            ).all()
        )
    )


def _ensure_default_grading_rules(db: Session, academic_year_id: int, reset: bool = False) -> None:
    if reset:
        db.execute(delete(GradingRule).where(GradingRule.academic_year_id == academic_year_id))
        db.commit()

    existing = db.scalar(
        select(GradingRule.id).where(GradingRule.academic_year_id == academic_year_id).limit(1)
    )
    if existing is not None:
        return

    for label, mn, mx, hint, passing, order in DEFAULT_PRIMARY_GRADES:
        db.add(
            GradingRule(
                academic_year_id=academic_year_id,
                applies_to="PRIMARY",
                grade_label=label,
                min_percentage=mn,
                max_percentage=mx,
                remarks_hint=hint,
                is_passing=passing,
                sort_order=order,
            )
        )
    for label, mn, mx, hint, passing, order in DEFAULT_KINDERGARTEN_GRADES:
        db.add(
            GradingRule(
                academic_year_id=academic_year_id,
                applies_to="KINDERGARTEN",
                grade_label=label,
                min_percentage=mn,
                max_percentage=mx,
                remarks_hint=hint,
                is_passing=passing,
                sort_order=order,
            )
        )
    db.commit()


# ---------------------------------------------------------------------------
# Phase 2 · Exam Patterns
# ---------------------------------------------------------------------------


@router.get("/exam-patterns", response_model=list[ExamPatternOut])
def list_exam_patterns(
    academic_year_id: int | None = Query(default=None),
    classroom_id: int | None = Query(default=None),
    include_inactive: bool = Query(default=True),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ExamPatternOut]:
    """List exam patterns scoped by role."""
    _ensure_default_academic_year(db)
    stmt = (
        select(ExamPattern)
        .options(
            joinedload(ExamPattern.academic_year),
            joinedload(ExamPattern.classroom),
            joinedload(ExamPattern.schedules),
        )
        .order_by(ExamPattern.classroom_id.asc(), ExamPattern.start_date.asc(), ExamPattern.id.asc())
    )
    if academic_year_id is not None:
        stmt = stmt.where(ExamPattern.academic_year_id == academic_year_id)
    if classroom_id is not None:
        stmt = stmt.where(ExamPattern.classroom_id == classroom_id)

    if current_user.role == "ADMIN":
        if not include_inactive:
            stmt = stmt.where(ExamPattern.is_active.is_(True))
    elif current_user.role == "TEACHER":
        room_ids = _teacher_room_ids(db, current_user.id)
        if not room_ids:
            return []
        stmt = stmt.where(ExamPattern.is_active.is_(True), ExamPattern.classroom_id.in_(room_ids))
    else:
        room_ids = _parent_room_ids(db, current_user.id)
        if not room_ids:
            return []
        stmt = stmt.where(ExamPattern.is_active.is_(True), ExamPattern.classroom_id.in_(room_ids))

    rows = db.scalars(stmt).unique().all()
    return [_to_pattern_out(p) for p in rows]


@router.post("/exam-patterns", response_model=list[ExamPatternOut], status_code=status.HTTP_201_CREATED)
def create_exam_patterns(
    payload: ExamPatternCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> list[ExamPatternOut]:
    """Create a class-wise or multi-class examination pattern (ADMIN only)."""
    if not db.get(AcademicYear, payload.academic_year_id):
        raise HTTPException(status_code=404, detail="Academic year not found")
    if payload.start_date and payload.end_date and payload.end_date < payload.start_date:
        raise HTTPException(status_code=400, detail="End date must be on or after start date")

    clean_name = payload.name.strip()
    unique_room_ids = list(dict.fromkeys(payload.classroom_ids))
    rooms = db.scalars(select(Classroom).where(Classroom.id.in_(unique_room_ids))).all()
    room_map = {r.id: r for r in rooms}
    if len(room_map) != len(unique_room_ids):
        raise HTTPException(status_code=404, detail="One or more selected classrooms were not found")

    created_ids: list[int] = []
    for room_id in unique_room_ids:
        room = room_map[room_id]
        dup = db.scalar(
            select(ExamPattern).where(
                ExamPattern.academic_year_id == payload.academic_year_id,
                ExamPattern.classroom_id == room_id,
                ExamPattern.name == clean_name,
            )
        )
        if dup:
            raise HTTPException(
                status_code=400,
                detail=f"Exam pattern '{clean_name}' already exists for {room.program_level}",
            )

        inferred_type = payload.assessment_type or (
            "GRADE_SKILL" if room.program_level in KINDERGARTEN_LEVELS else "MARKS"
        )
        max_m, pass_m = _validate_marks_pair(
            inferred_type, payload.default_max_marks, payload.default_passing_marks
        )
        categories = (
            [c.strip() for c in payload.skill_categories if c.strip()]
            if inferred_type == "GRADE_SKILL"
            else []
        )
        if inferred_type == "GRADE_SKILL" and not categories:
            categories = list(KINDERGARTEN_SKILL_CATEGORIES)

        pattern = ExamPattern(
            academic_year_id=payload.academic_year_id,
            classroom_id=room_id,
            name=clean_name,
            assessment_type=inferred_type,
            default_max_marks=max_m,
            default_passing_marks=pass_m,
            weightage_percent=payload.weightage_percent,
            start_date=payload.start_date,
            end_date=payload.end_date,
            skill_categories_json=json.dumps(categories),
            is_active=payload.is_active,
        )
        db.add(pattern)
        db.flush()
        created_ids.append(pattern.id)

    db.commit()
    loaded = db.scalars(
        select(ExamPattern)
        .options(
            joinedload(ExamPattern.academic_year),
            joinedload(ExamPattern.classroom),
            joinedload(ExamPattern.schedules),
        )
        .where(ExamPattern.id.in_(created_ids))
        .order_by(ExamPattern.classroom_id.asc())
    ).unique().all()
    return [_to_pattern_out(p) for p in loaded]


@router.patch("/exam-patterns/{pattern_id}", response_model=ExamPatternOut)
def update_exam_pattern(
    pattern_id: int,
    payload: ExamPatternUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ExamPatternOut:
    """Update an exam pattern (ADMIN only)."""
    pattern = db.get(ExamPattern, pattern_id)
    if not pattern:
        raise HTTPException(status_code=404, detail="Exam pattern not found")

    updates = payload.model_dump(exclude_unset=True)
    skill_cats = updates.pop("skill_categories", None)

    for field, value in updates.items():
        setattr(pattern, field, value.strip() if isinstance(value, str) else value)

    if skill_cats is not None:
        cleaned = [c.strip() for c in skill_cats if c.strip()]
        pattern.skill_categories_json = json.dumps(cleaned if pattern.assessment_type == "GRADE_SKILL" else [])

    if pattern.start_date and pattern.end_date and pattern.end_date < pattern.start_date:
        raise HTTPException(status_code=400, detail="End date must be on or after start date")

    max_m, pass_m = _validate_marks_pair(
        pattern.assessment_type, pattern.default_max_marks, pattern.default_passing_marks
    )
    pattern.default_max_marks = max_m
    pattern.default_passing_marks = pass_m

    if updates.get("is_timetable_published") is True and pattern.timetable_published_at is None:
        pattern.timetable_published_at = datetime.now(timezone.utc)
    elif updates.get("is_timetable_published") is False:
        pattern.timetable_published_at = None

    db.commit()
    return _to_pattern_out(_load_pattern_or_404(db, pattern.id))


@router.delete("/exam-patterns/{pattern_id}")
def delete_exam_pattern(
    pattern_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> dict[str, str]:
    """Delete an exam pattern and its timetable entries (ADMIN only)."""
    pattern = db.get(ExamPattern, pattern_id)
    if not pattern:
        raise HTTPException(status_code=404, detail="Exam pattern not found")
    db.delete(pattern)
    db.commit()
    return {"message": "Exam pattern deleted successfully"}


@router.post("/exam-patterns/seed-defaults", response_model=list[ExamPatternOut])
def seed_default_exam_patterns(
    payload: ExamPatternSeedRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> list[ExamPatternOut]:
    """Seed Kindergarten activity-based patterns and 1st–5th Std exam patterns idempotently."""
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
        (p.academic_year_id, p.classroom_id, p.name)
        for p in db.scalars(select(ExamPattern).where(ExamPattern.academic_year_id == year.id)).all()
    }

    for room in rooms:
        is_kg = room.program_level in KINDERGARTEN_LEVELS
        if is_kg:
            for name, weight in KINDERGARTEN_DEFAULT_PATTERNS:
                key = (year.id, room.id, name)
                if key not in existing_keys:
                    db.add(
                        ExamPattern(
                            academic_year_id=year.id,
                            classroom_id=room.id,
                            name=name,
                            assessment_type="GRADE_SKILL",
                            default_max_marks=0,
                            default_passing_marks=0,
                            weightage_percent=weight if weight == 50 else 50,
                            skill_categories_json=json.dumps(KINDERGARTEN_SKILL_CATEGORIES),
                            is_active=True,
                        )
                    )
                    existing_keys.add(key)
        else:
            for name, max_m, pass_m, weight in PRIMARY_DEFAULT_PATTERNS:
                key = (year.id, room.id, name)
                if key not in existing_keys:
                    db.add(
                        ExamPattern(
                            academic_year_id=year.id,
                            classroom_id=room.id,
                            name=name,
                            assessment_type="MARKS",
                            default_max_marks=max_m,
                            default_passing_marks=pass_m,
                            weightage_percent=weight,
                            skill_categories_json="[]",
                            is_active=True,
                        )
                    )
                    existing_keys.add(key)

    db.commit()
    stmt = (
        select(ExamPattern)
        .options(
            joinedload(ExamPattern.academic_year),
            joinedload(ExamPattern.classroom),
            joinedload(ExamPattern.schedules),
        )
        .where(ExamPattern.academic_year_id == year.id)
        .order_by(ExamPattern.classroom_id.asc(), ExamPattern.id.asc())
    )
    if payload.classroom_id is not None:
        stmt = stmt.where(ExamPattern.classroom_id == payload.classroom_id)
    rows = db.scalars(stmt).unique().all()
    return [_to_pattern_out(p) for p in rows]


@router.post("/exam-patterns/{pattern_id}/publish-timetable", response_model=ExamPatternOut)
def publish_exam_timetable(
    pattern_id: int,
    payload: TimetablePublishRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ExamPatternOut:
    """Publish or unpublish an exam timetable for teachers and parents (ADMIN only)."""
    pattern = _load_pattern_or_404(db, pattern_id)
    if payload.published and len(pattern.schedules or []) == 0:
        raise HTTPException(
            status_code=400,
            detail="Add at least one scheduled subject paper before publishing the timetable",
        )
    pattern.is_timetable_published = payload.published
    pattern.timetable_published_at = datetime.now(timezone.utc) if payload.published else None
    db.commit()
    return _to_pattern_out(_load_pattern_or_404(db, pattern.id))


# ---------------------------------------------------------------------------
# Phase 2 · Grading Configuration
# ---------------------------------------------------------------------------


@router.get("/grading-rules", response_model=list[GradingRuleOut])
def list_grading_rules(
    academic_year_id: int,
    applies_to: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[GradingRuleOut]:
    """List grading criteria for an academic year (auto-initializes defaults if empty)."""
    if not db.get(AcademicYear, academic_year_id):
        raise HTTPException(status_code=404, detail="Academic year not found")
    _ensure_default_grading_rules(db, academic_year_id)

    stmt = (
        select(GradingRule)
        .where(GradingRule.academic_year_id == academic_year_id)
        .order_by(GradingRule.applies_to.asc(), GradingRule.sort_order.asc(), GradingRule.min_percentage.desc())
    )
    if applies_to:
        stmt = stmt.where(GradingRule.applies_to == applies_to)
    rows = db.scalars(stmt).all()
    return [GradingRuleOut.model_validate(r) for r in rows]


@router.post("/grading-rules", response_model=GradingRuleOut, status_code=status.HTTP_201_CREATED)
def create_grading_rule(
    payload: GradingRuleCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> GradingRuleOut:
    """Create a custom grade rule for an academic year (ADMIN only)."""
    if not db.get(AcademicYear, payload.academic_year_id):
        raise HTTPException(status_code=404, detail="Academic year not found")
    if payload.min_percentage > payload.max_percentage:
        raise HTTPException(status_code=400, detail="Minimum percentage cannot exceed maximum percentage")

    label = payload.grade_label.strip()
    dup = db.scalar(
        select(GradingRule).where(
            GradingRule.academic_year_id == payload.academic_year_id,
            GradingRule.applies_to == payload.applies_to,
            GradingRule.grade_label == label,
        )
    )
    if dup:
        raise HTTPException(status_code=400, detail="Grade label already exists in this grading scale")

    rule = GradingRule(
        academic_year_id=payload.academic_year_id,
        applies_to=payload.applies_to,
        grade_label=label,
        min_percentage=payload.min_percentage,
        max_percentage=payload.max_percentage,
        remarks_hint=payload.remarks_hint.strip(),
        is_passing=payload.is_passing,
        sort_order=payload.sort_order,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return GradingRuleOut.model_validate(rule)


@router.patch("/grading-rules/{rule_id}", response_model=GradingRuleOut)
def update_grading_rule(
    rule_id: int,
    payload: GradingRuleUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> GradingRuleOut:
    """Update a grading rule (ADMIN only)."""
    rule = db.get(GradingRule, rule_id)
    if not rule:
        raise HTTPException(status_code=404, detail="Grading rule not found")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(rule, field, value.strip() if isinstance(value, str) else value)

    if rule.min_percentage > rule.max_percentage:
        raise HTTPException(status_code=400, detail="Minimum percentage cannot exceed maximum percentage")

    db.commit()
    db.refresh(rule)
    return GradingRuleOut.model_validate(rule)


@router.delete("/grading-rules/{rule_id}")
def delete_grading_rule(
    rule_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> dict[str, str]:
    """Delete a grading rule (ADMIN only)."""
    rule = db.get(GradingRule, rule_id)
    if not rule:
        raise HTTPException(status_code=404, detail="Grading rule not found")
    db.delete(rule)
    db.commit()
    return {"message": "Grading rule deleted successfully"}


@router.post("/grading-rules/seed-defaults", response_model=list[GradingRuleOut])
def reset_default_grading_rules(
    payload: GradingSeedRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> list[GradingRuleOut]:
    """Restore recommended Primary & Kindergarten grading criteria for an academic year (ADMIN only)."""
    if not db.get(AcademicYear, payload.academic_year_id):
        raise HTTPException(status_code=404, detail="Academic year not found")
    _ensure_default_grading_rules(db, payload.academic_year_id, reset=True)
    rows = db.scalars(
        select(GradingRule)
        .where(GradingRule.academic_year_id == payload.academic_year_id)
        .order_by(GradingRule.applies_to.asc(), GradingRule.sort_order.asc())
    ).all()
    return [GradingRuleOut.model_validate(r) for r in rows]


# ---------------------------------------------------------------------------
# Phase 2 · Exam Timetable / Scheduling
# ---------------------------------------------------------------------------


@router.get("/schedules", response_model=list[ExamScheduleOut])
def list_exam_schedules(
    academic_year_id: int | None = Query(default=None),
    classroom_id: int | None = Query(default=None),
    exam_pattern_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ExamScheduleOut]:
    """List exam timetable entries (ADMIN: all; TEACHER/PARENT: published timetables in their scope)."""
    stmt = (
        select(ExamSchedule)
        .join(ExamPattern, ExamSchedule.exam_pattern_id == ExamPattern.id)
        .options(
            joinedload(ExamSchedule.exam_pattern),
            joinedload(ExamSchedule.classroom),
            joinedload(ExamSchedule.subject),
            joinedload(ExamSchedule.teacher),
        )
        .order_by(ExamSchedule.exam_date.asc(), ExamSchedule.start_time.asc(), ExamSchedule.id.asc())
    )
    if academic_year_id is not None:
        stmt = stmt.where(ExamSchedule.academic_year_id == academic_year_id)
    if classroom_id is not None:
        stmt = stmt.where(ExamSchedule.classroom_id == classroom_id)
    if exam_pattern_id is not None:
        stmt = stmt.where(ExamSchedule.exam_pattern_id == exam_pattern_id)

    if current_user.role == "ADMIN":
        pass
    elif current_user.role == "TEACHER":
        room_ids = _teacher_room_ids(db, current_user.id)
        stmt = stmt.where(
            ExamPattern.is_active.is_(True),
            ExamPattern.is_timetable_published.is_(True),
        )
        if room_ids:
            stmt = stmt.where(
                or_(
                    ExamSchedule.teacher_id == current_user.id,
                    ExamSchedule.classroom_id.in_(room_ids),
                )
            )
        else:
            stmt = stmt.where(ExamSchedule.teacher_id == current_user.id)
    else:
        room_ids = _parent_room_ids(db, current_user.id)
        if not room_ids:
            return []
        stmt = stmt.where(
            ExamPattern.is_active.is_(True),
            ExamPattern.is_timetable_published.is_(True),
            ExamSchedule.classroom_id.in_(room_ids),
        )

    rows = db.scalars(stmt).unique().all()
    return [_to_schedule_out(s) for s in rows]


@router.post("/schedules", response_model=ExamScheduleOut, status_code=status.HTTP_201_CREATED)
def create_exam_schedule(
    payload: ExamScheduleCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ExamScheduleOut:
    """Schedule a subject exam date, time slot, teacher, and marks under an exam pattern (ADMIN only)."""
    pattern = db.get(ExamPattern, payload.exam_pattern_id)
    if not pattern:
        raise HTTPException(status_code=404, detail="Exam pattern not found")

    subject = db.get(Subject, payload.subject_id)
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    if subject.academic_year_id != pattern.academic_year_id or subject.classroom_id != pattern.classroom_id:
        raise HTTPException(
            status_code=400,
            detail="Selected subject must belong to the same class and academic year as the exam pattern",
        )

    if pattern.start_date and payload.exam_date < pattern.start_date:
        raise HTTPException(status_code=400, detail="Exam date cannot be before the pattern start date")
    if pattern.end_date and payload.exam_date > pattern.end_date:
        raise HTTPException(status_code=400, detail="Exam date cannot be after the pattern end date")

    start_t, end_t = _validate_time_range(payload.start_time, payload.end_time)

    teacher_id = payload.teacher_id if payload.teacher_id is not None else subject.teacher_id
    if teacher_id is not None:
        teacher = db.get(User, teacher_id)
        if not teacher or teacher.role != "TEACHER":
            raise HTTPException(status_code=404, detail="Assigned teacher account not found")

    dup = db.scalar(
        select(ExamSchedule).where(
            ExamSchedule.exam_pattern_id == pattern.id,
            ExamSchedule.subject_id == subject.id,
        )
    )
    if dup:
        raise HTTPException(status_code=400, detail="This subject is already scheduled in this exam timetable")

    raw_max = payload.max_marks if payload.max_marks is not None else pattern.default_max_marks
    raw_pass = payload.passing_marks if payload.passing_marks is not None else pattern.default_passing_marks
    max_m, pass_m = _validate_marks_pair(pattern.assessment_type, raw_max, raw_pass)

    slot = ExamSchedule(
        academic_year_id=pattern.academic_year_id,
        exam_pattern_id=pattern.id,
        classroom_id=pattern.classroom_id,
        subject_id=subject.id,
        teacher_id=teacher_id,
        exam_date=payload.exam_date,
        start_time=start_t,
        end_time=end_t,
        max_marks=max_m,
        passing_marks=pass_m,
        room_note=payload.room_note.strip(),
    )
    db.add(slot)
    db.commit()
    return _to_schedule_out(_load_schedule_or_404(db, slot.id))


@router.patch("/schedules/{schedule_id}", response_model=ExamScheduleOut)
def update_exam_schedule(
    schedule_id: int,
    payload: ExamScheduleUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> ExamScheduleOut:
    """Update an exam timetable entry (ADMIN only)."""
    slot = db.get(ExamSchedule, schedule_id)
    if not slot:
        raise HTTPException(status_code=404, detail="Exam schedule entry not found")
    pattern = db.get(ExamPattern, slot.exam_pattern_id)
    if not pattern:
        raise HTTPException(status_code=404, detail="Exam pattern not found")

    updates = payload.model_dump(exclude_unset=True)
    clear_teacher = updates.pop("clear_teacher", False)

    if "teacher_id" in updates and updates["teacher_id"] is not None:
        teacher = db.get(User, updates["teacher_id"])
        if not teacher or teacher.role != "TEACHER":
            raise HTTPException(status_code=404, detail="Assigned teacher account not found")

    for field, value in updates.items():
        setattr(slot, field, value.strip() if isinstance(value, str) else value)

    if clear_teacher:
        slot.teacher_id = None

    slot.start_time, slot.end_time = _validate_time_range(slot.start_time, slot.end_time)
    if pattern.start_date and slot.exam_date < pattern.start_date:
        raise HTTPException(status_code=400, detail="Exam date cannot be before the pattern start date")
    if pattern.end_date and slot.exam_date > pattern.end_date:
        raise HTTPException(status_code=400, detail="Exam date cannot be after the pattern end date")

    slot.max_marks, slot.passing_marks = _validate_marks_pair(
        pattern.assessment_type, slot.max_marks, slot.passing_marks
    )

    db.commit()
    return _to_schedule_out(_load_schedule_or_404(db, slot.id))


@router.delete("/schedules/{schedule_id}")
def delete_exam_schedule(
    schedule_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> dict[str, str]:
    """Remove an exam timetable entry (ADMIN only)."""
    slot = db.get(ExamSchedule, schedule_id)
    if not slot:
        raise HTTPException(status_code=404, detail="Exam schedule entry not found")
    db.delete(slot)
    db.commit()
    return {"message": "Exam schedule entry deleted successfully"}


@router.post("/exam-patterns/{pattern_id}/auto-schedule", response_model=list[ExamScheduleOut])
def auto_schedule_pattern(
    pattern_id: int,
    payload: AutoScheduleRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> list[ExamScheduleOut]:
    """Auto-schedule all active subjects for an exam pattern across consecutive weekdays (ADMIN only)."""
    pattern = db.get(ExamPattern, pattern_id)
    if not pattern:
        raise HTTPException(status_code=404, detail="Exam pattern not found")

    start_t, end_t = _validate_time_range(payload.start_time, payload.end_time)
    subjects = db.scalars(
        select(Subject)
        .where(
            Subject.academic_year_id == pattern.academic_year_id,
            Subject.classroom_id == pattern.classroom_id,
            Subject.is_active.is_(True),
        )
        .order_by(Subject.name.asc())
    ).all()
    if not subjects:
        raise HTTPException(
            status_code=400,
            detail="No active subjects found for this class and academic year. Load or add subjects first.",
        )

    existing_subject_ids = set(
        db.scalars(select(ExamSchedule.subject_id).where(ExamSchedule.exam_pattern_id == pattern.id)).all()
    )
    cursor = payload.start_date
    for subject in subjects:
        if subject.id in existing_subject_ids:
            continue
        while cursor.weekday() == 6:  # skip Sundays
            cursor += timedelta(days=1)
        max_m, pass_m = _validate_marks_pair(
            pattern.assessment_type, pattern.default_max_marks, pattern.default_passing_marks
        )
        db.add(
            ExamSchedule(
                academic_year_id=pattern.academic_year_id,
                exam_pattern_id=pattern.id,
                classroom_id=pattern.classroom_id,
                subject_id=subject.id,
                teacher_id=subject.teacher_id,
                exam_date=cursor,
                start_time=start_t,
                end_time=end_t,
                max_marks=max_m,
                passing_marks=pass_m,
                room_note=payload.room_note.strip(),
            )
        )
        cursor += timedelta(days=1)

    if not pattern.start_date:
        pattern.start_date = payload.start_date
    if cursor > payload.start_date and (not pattern.end_date or pattern.end_date < cursor - timedelta(days=1)):
        pattern.end_date = cursor - timedelta(days=1)

    db.commit()
    rows = db.scalars(
        select(ExamSchedule)
        .options(
            joinedload(ExamSchedule.exam_pattern),
            joinedload(ExamSchedule.classroom),
            joinedload(ExamSchedule.subject),
            joinedload(ExamSchedule.teacher),
        )
        .where(ExamSchedule.exam_pattern_id == pattern.id)
        .order_by(ExamSchedule.exam_date.asc(), ExamSchedule.start_time.asc())
    ).unique().all()
    return [_to_schedule_out(s) for s in rows]


@router.post("/promote-students", response_model=StudentPromoteOut)
def promote_students(
    payload: StudentPromoteRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("ADMIN")),
) -> StudentPromoteOut:
    """Promote active students to the next classroom/standard while preserving historical exam records (ADMIN only)."""
    if payload.from_classroom_id == payload.to_classroom_id:
        raise HTTPException(
            status_code=400, detail="Destination classroom must differ from source classroom"
        )
    from_room = db.get(Classroom, payload.from_classroom_id)
    to_room = db.get(Classroom, payload.to_classroom_id)
    if not from_room or not to_room:
        raise HTTPException(status_code=404, detail="Source or destination classroom not found")

    if payload.target_academic_year_id is not None:
        target_yr = db.get(AcademicYear, payload.target_academic_year_id)
        if not target_yr:
            raise HTTPException(status_code=404, detail="Target academic year not found")
        if payload.set_target_year_current:
            db.execute(update(AcademicYear).values(is_current=False))
            target_yr.is_current = True

    unique_ids = list(dict.fromkeys(payload.child_ids))
    students = db.scalars(
        select(Child).where(
            Child.id.in_(unique_ids),
            Child.classroom_id == payload.from_classroom_id,
            Child.status == "ACTIVE",
        )
    ).all()
    if len(students) != len(unique_ids):
        raise HTTPException(
            status_code=400,
            detail="All selected students must be ACTIVE members of the source classroom",
        )

    for stu in students:
        stu.classroom_id = payload.to_classroom_id

    db.commit()
    return StudentPromoteOut(
        promoted_count=len(students),
        from_classroom_id=from_room.id,
        to_classroom_id=to_room.id,
        to_program_level=to_room.program_level,
        child_ids=unique_ids,
    )
