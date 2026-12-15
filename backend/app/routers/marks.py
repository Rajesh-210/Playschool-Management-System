"""Phase 3 Marks Management: Teacher Marks/Skill Entry, Validation, Draft & Approval Workflow."""

from collections import defaultdict
from datetime import datetime, timezone
from decimal import Decimal
import json
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import require_roles
from app.database import get_db
from app.models import (
    Child,
    Classroom,
    ExamPattern,
    ExamSchedule,
    GradingRule,
    StudentMark,
    Subject,
    User,
)
from app.routers.academics import _ensure_default_grading_rules, _parse_skill_categories
from app.schemas import (
    MarkReviewBatchOut,
    MarkSheetOut,
    StudentMarkBulkSaveRequest,
    StudentMarkOut,
    StudentMarkReviewRequest,
    StudentMarkSingleUpdate,
)

router = APIRouter(prefix="/academics/marks", tags=["Marks Management"])


def _parse_skill_ratings(raw: str) -> dict[str, str]:
    try:
        parsed = json.loads(raw or "{}")
        if isinstance(parsed, dict):
            return {str(k): str(v) for k, v in parsed.items() if str(v).strip()}
    except Exception:
        pass
    return {}


def _resolve_effective_marks_bounds(
    db: Session, pattern: ExamPattern, subject: Subject
) -> tuple[int, int]:
    if pattern.assessment_type == "GRADE_SKILL":
        return 0, 0
    schedule = db.scalar(
        select(ExamSchedule).where(
            ExamSchedule.exam_pattern_id == pattern.id,
            ExamSchedule.subject_id == subject.id,
        )
    )
    if schedule and schedule.max_marks > 0:
        return schedule.max_marks, schedule.passing_marks
    if pattern.default_max_marks > 0:
        return pattern.default_max_marks, pattern.default_passing_marks
    return subject.max_marks, subject.passing_marks


def _check_teacher_subject_access(user: User, subject: Subject, classroom: Classroom) -> None:
    if user.role == "ADMIN":
        return
    if user.role == "TEACHER":
        if subject.teacher_id == user.id or classroom.lead_teacher_id == user.id:
            return
        raise HTTPException(
            status_code=403,
            detail="You can only view or enter marks for classes and subjects assigned to you",
        )
    raise HTTPException(status_code=403, detail="Insufficient permissions")


def _compute_grade_and_pass(
    rules: list[GradingRule],
    assessment_type: str,
    attendance_status: str,
    marks_obtained: float | None,
    max_marks: int,
    passing_marks: int,
    skill_grade: str,
) -> tuple[float | None, bool | None, str]:
    if attendance_status != "PRESENT":
        return None, None, attendance_status

    if assessment_type == "GRADE_SKILL":
        clean_grade = skill_grade.strip()
        kg_rules = [r for r in rules if r.applies_to == "KINDERGARTEN"]
        matched = next((r for r in kg_rules if r.grade_label.lower() == clean_grade.lower()), None)
        is_passed = matched.is_passing if matched else (clean_grade.lower() != "needs improvement")
        return None, is_passed, (matched.grade_label if matched else clean_grade)

    if marks_obtained is None or max_marks <= 0:
        return None, None, ""
    pct = round((float(marks_obtained) / max_marks) * 100.0, 2)
    pct_floor = int(round(pct))
    primary_rules = sorted(
        [r for r in rules if r.applies_to == "PRIMARY"],
        key=lambda r: (r.sort_order, -r.min_percentage),
    )
    grade_label = ""
    for r in primary_rules:
        if r.min_percentage <= pct_floor <= r.max_percentage:
            grade_label = r.grade_label
            break
    if not grade_label and primary_rules:
        grade_label = primary_rules[-1].grade_label
    return pct, float(marks_obtained) >= passing_marks, grade_label


def _mark_to_out(
    mark: StudentMark,
    pattern: ExamPattern,
    subject: Subject,
    classroom: Classroom,
    child: Child,
) -> StudentMarkOut:
    marks_val = float(mark.marks_obtained) if mark.marks_obtained is not None else None
    pct = (
        round((marks_val / mark.max_marks) * 100.0, 2)
        if mark.assessment_type == "MARKS"
        and mark.attendance_status == "PRESENT"
        and marks_val is not None
        and mark.max_marks > 0
        else None
    )
    is_passed: bool | None = None
    if mark.attendance_status == "PRESENT":
        if mark.assessment_type == "MARKS" and marks_val is not None:
            is_passed = marks_val >= mark.passing_marks
        elif mark.assessment_type == "GRADE_SKILL" and mark.skill_grade:
            is_passed = mark.skill_grade.lower() != "needs improvement"

    return StudentMarkOut(
        id=mark.id,
        academic_year_id=mark.academic_year_id,
        exam_pattern_id=mark.exam_pattern_id,
        exam_pattern_name=pattern.name,
        classroom_id=mark.classroom_id,
        classroom_name=classroom.name,
        program_level=classroom.program_level,
        subject_id=mark.subject_id,
        subject_name=subject.name,
        subject_code=subject.code,
        child_id=child.id,
        child_name=f"{child.first_name} {child.last_name}",
        admission_no=f"EV-{child.id:04d}",
        assessment_type=mark.assessment_type,  # type: ignore[arg-type]
        attendance_status=mark.attendance_status,  # type: ignore[arg-type]
        marks_obtained=marks_val,
        max_marks=mark.max_marks,
        passing_marks=mark.passing_marks,
        percentage=pct,
        is_passed=is_passed,
        skill_grade=mark.skill_grade,
        skill_ratings=_parse_skill_ratings(mark.skill_ratings_json),
        computed_grade=mark.computed_grade,
        teacher_remarks=mark.teacher_remarks,
        status=mark.status,  # type: ignore[arg-type]
        review_note=mark.review_note,
        entered_by=mark.entered_by,
        entered_by_name=mark.entered_by_user.full_name if mark.entered_by_user else None,
        updated_by=mark.updated_by,
        updated_by_name=mark.updated_by_user.full_name if mark.updated_by_user else None,
        reviewed_by=mark.reviewed_by,
        reviewed_by_name=mark.reviewed_by_user.full_name if mark.reviewed_by_user else None,
        submitted_at=mark.submitted_at,
        reviewed_at=mark.reviewed_at,
        updated_at=mark.updated_at,
    )


def _validate_and_normalize_entry(
    *,
    assessment_type: str,
    attendance_status: str,
    marks_obtained: float | None,
    max_marks: int,
    passing_marks: int,
    skill_grade: str,
    skill_ratings: dict[str, str],
    rules: list[GradingRule],
    child_name: str,
) -> tuple[Decimal | None, str, str, str]:
    if attendance_status in ("AB", "NA"):
        return None, "", json.dumps({}), attendance_status

    if assessment_type == "MARKS":
        if marks_obtained is None:
            raise HTTPException(
                status_code=400,
                detail=f"Enter marks (or select AB / NA) for {child_name}",
            )
        if marks_obtained < 0:
            raise HTTPException(
                status_code=400,
                detail=f"Negative marks are not allowed for {child_name}",
            )
        if marks_obtained > max_marks:
            raise HTTPException(
                status_code=400,
                detail=f"Marks ({marks_obtained}) exceed maximum marks ({max_marks}) for {child_name}",
            )
        rounded = Decimal(str(round(float(marks_obtained), 2)))
        _, _, computed = _compute_grade_and_pass(
            rules,
            assessment_type,
            attendance_status,
            float(rounded),
            max_marks,
            passing_marks,
            "",
        )
        return rounded, "", json.dumps({}), computed

    # Kindergarten GRADE_SKILL
    clean_grade = skill_grade.strip()
    if not clean_grade:
        raise HTTPException(
            status_code=400,
            detail=f"Select an assessment grade (e.g. Excellent, Very Good) for {child_name}",
        )
    kg_labels = {r.grade_label.lower(): r.grade_label for r in rules if r.applies_to == "KINDERGARTEN"}
    if kg_labels and clean_grade.lower() not in kg_labels:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid Kindergarten grade '{clean_grade}'. Allowed: {', '.join(kg_labels.values())}",
        )
    normalized_grade = kg_labels.get(clean_grade.lower(), clean_grade)
    cleaned_ratings = {k.strip(): v.strip() for k, v in skill_ratings.items() if k.strip() and v.strip()}
    return None, normalized_grade, json.dumps(cleaned_ratings), normalized_grade


@router.get("/sheet", response_model=MarkSheetOut)
def get_marks_sheet(
    academic_year_id: int,
    exam_pattern_id: int,
    subject_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> MarkSheetOut:
    """Return active students and saved marks/grades for a given (year, exam pattern, subject)."""
    pattern = db.get(ExamPattern, exam_pattern_id)
    if not pattern or pattern.academic_year_id != academic_year_id:
        raise HTTPException(status_code=404, detail="Exam pattern not found for this academic year")
    subject = db.get(Subject, subject_id)
    if not subject or subject.academic_year_id != academic_year_id:
        raise HTTPException(status_code=404, detail="Subject not found for this academic year")
    if subject.classroom_id != pattern.classroom_id:
        raise HTTPException(status_code=400, detail="Subject and exam pattern must belong to the same class")

    classroom = db.get(Classroom, pattern.classroom_id)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    _check_teacher_subject_access(current_user, subject, classroom)

    max_marks, passing_marks = _resolve_effective_marks_bounds(db, pattern, subject)
    students = db.scalars(
        select(Child)
        .where(Child.classroom_id == classroom.id, Child.status == "ACTIVE")
        .order_by(Child.first_name.asc(), Child.last_name.asc())
    ).all()

    existing_marks = db.scalars(
        select(StudentMark)
        .options(
            joinedload(StudentMark.entered_by_user),
            joinedload(StudentMark.updated_by_user),
            joinedload(StudentMark.reviewed_by_user),
        )
        .where(
            StudentMark.academic_year_id == academic_year_id,
            StudentMark.exam_pattern_id == exam_pattern_id,
            StudentMark.subject_id == subject_id,
        )
    ).unique().all()
    mark_by_child = {m.child_id: m for m in existing_marks}

    rows: list[StudentMarkOut] = []
    for child in students:
        existing = mark_by_child.get(child.id)
        if existing:
            rows.append(_mark_to_out(existing, pattern, subject, classroom, child))
        else:
            rows.append(
                StudentMarkOut(
                    id=None,
                    academic_year_id=academic_year_id,
                    exam_pattern_id=exam_pattern_id,
                    exam_pattern_name=pattern.name,
                    classroom_id=classroom.id,
                    classroom_name=classroom.name,
                    program_level=classroom.program_level,
                    subject_id=subject.id,
                    subject_name=subject.name,
                    subject_code=subject.code,
                    child_id=child.id,
                    child_name=f"{child.first_name} {child.last_name}",
                    admission_no=f"EV-{child.id:04d}",
                    assessment_type=pattern.assessment_type,  # type: ignore[arg-type]
                    attendance_status="PRESENT",
                    marks_obtained=None,
                    max_marks=max_marks,
                    passing_marks=passing_marks,
                    skill_grade="",
                    skill_ratings={},
                    computed_grade="",
                    teacher_remarks="",
                    status="DRAFT",
                    review_note="",
                )
            )

    return MarkSheetOut(
        academic_year_id=academic_year_id,
        exam_pattern_id=pattern.id,
        exam_pattern_name=pattern.name,
        classroom_id=classroom.id,
        classroom_name=classroom.name,
        program_level=classroom.program_level,
        subject_id=subject.id,
        subject_name=subject.name,
        subject_code=subject.code,
        assessment_type=pattern.assessment_type,  # type: ignore[arg-type]
        max_marks=max_marks,
        passing_marks=passing_marks,
        skill_categories=_parse_skill_categories(pattern.skill_categories_json),
        rows=rows,
    )


@router.post("/bulk", response_model=list[StudentMarkOut])
def bulk_save_marks(
    payload: StudentMarkBulkSaveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> list[StudentMarkOut]:
    """Save marks as Draft or Submit for Approval (ADMIN can also directly Approve)."""
    if payload.action == "APPROVE" and current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Only Admin / Principal can approve marks")

    pattern = db.get(ExamPattern, payload.exam_pattern_id)
    if not pattern or pattern.academic_year_id != payload.academic_year_id:
        raise HTTPException(status_code=404, detail="Exam pattern not found for this academic year")
    subject = db.get(Subject, payload.subject_id)
    if not subject or subject.academic_year_id != payload.academic_year_id:
        raise HTTPException(status_code=404, detail="Subject not found for this academic year")
    if subject.classroom_id != pattern.classroom_id:
        raise HTTPException(status_code=400, detail="Subject and exam pattern must belong to the same class")

    classroom = db.get(Classroom, pattern.classroom_id)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    _check_teacher_subject_access(current_user, subject, classroom)

    seen_child_ids: set[int] = set()
    for item in payload.entries:
        if item.child_id in seen_child_ids:
            raise HTTPException(
                status_code=400,
                detail="Duplicate student entry found in marks submission payload",
            )
        seen_child_ids.add(item.child_id)

    students = db.scalars(
        select(Child).where(
            Child.id.in_(seen_child_ids),
            Child.classroom_id == classroom.id,
            Child.status == "ACTIVE",
        )
    ).all()
    student_map = {c.id: c for c in students}
    if len(student_map) != len(seen_child_ids):
        raise HTTPException(
            status_code=400,
            detail="All students in marks entry must be ACTIVE members of the selected class",
        )

    _ensure_default_grading_rules(db, payload.academic_year_id)
    rules = db.scalars(
        select(GradingRule).where(GradingRule.academic_year_id == payload.academic_year_id)
    ).all()
    max_marks, passing_marks = _resolve_effective_marks_bounds(db, pattern, subject)

    existing_rows = db.scalars(
        select(StudentMark).where(
            StudentMark.academic_year_id == payload.academic_year_id,
            StudentMark.exam_pattern_id == pattern.id,
            StudentMark.subject_id == subject.id,
            StudentMark.child_id.in_(seen_child_ids),
        )
    ).all()
    existing_map = {m.child_id: m for m in existing_rows}

    now = datetime.now(timezone.utc)
    target_status = (
        "APPROVED"
        if payload.action == "APPROVE"
        else ("SUBMITTED" if payload.action == "SUBMIT" else "DRAFT")
    )

    for entry in payload.entries:
        child = student_map[entry.child_id]
        child_name = f"{child.first_name} {child.last_name}"
        marks_dec, clean_skill_grade, ratings_json, computed = _validate_and_normalize_entry(
            assessment_type=pattern.assessment_type,
            attendance_status=entry.attendance_status,
            marks_obtained=entry.marks_obtained,
            max_marks=max_marks,
            passing_marks=passing_marks,
            skill_grade=entry.skill_grade,
            skill_ratings=entry.skill_ratings,
            rules=rules,
            child_name=child_name,
        )
        clean_remarks = entry.teacher_remarks.strip()

        existing = existing_map.get(entry.child_id)
        if existing:
            if existing.status == "PUBLISHED":
                raise HTTPException(
                    status_code=403,
                    detail=f"Published marks for {child_name} are locked and cannot be overwritten",
                )
            if current_user.role == "TEACHER" and existing.status in ("SUBMITTED", "APPROVED"):
                # Allow unchanged locked rows to pass through if resubmitted untouched, block any change
                changed = (
                    existing.attendance_status != entry.attendance_status
                    or existing.marks_obtained != marks_dec
                    or existing.skill_grade != clean_skill_grade
                    or existing.skill_ratings_json != ratings_json
                    or existing.teacher_remarks != clean_remarks
                )
                if changed:
                    raise HTTPException(
                        status_code=403,
                        detail=f"Marks for {child_name} are already {existing.status} and cannot be edited unless rejected for correction",
                    )
                continue

            existing.assessment_type = pattern.assessment_type
            existing.attendance_status = entry.attendance_status
            existing.marks_obtained = marks_dec
            existing.max_marks = max_marks
            existing.passing_marks = passing_marks
            existing.skill_grade = clean_skill_grade
            existing.skill_ratings_json = ratings_json
            existing.computed_grade = computed
            existing.teacher_remarks = clean_remarks
            existing.updated_by = current_user.id
            existing.updated_at = now
            existing.status = target_status
            if target_status == "SUBMITTED":
                existing.submitted_at = now
                existing.review_note = ""
            elif target_status == "APPROVED":
                existing.reviewed_by = current_user.id
                existing.reviewed_at = now
            elif target_status == "DRAFT":
                existing.review_note = ""
        else:
            row = StudentMark(
                academic_year_id=payload.academic_year_id,
                exam_pattern_id=pattern.id,
                classroom_id=classroom.id,
                subject_id=subject.id,
                child_id=child.id,
                assessment_type=pattern.assessment_type,
                attendance_status=entry.attendance_status,
                marks_obtained=marks_dec,
                max_marks=max_marks,
                passing_marks=passing_marks,
                skill_grade=clean_skill_grade,
                skill_ratings_json=ratings_json,
                computed_grade=computed,
                teacher_remarks=clean_remarks,
                status=target_status,
                entered_by=current_user.id,
                updated_by=current_user.id,
                submitted_at=now if target_status == "SUBMITTED" else None,
                reviewed_by=current_user.id if target_status == "APPROVED" else None,
                reviewed_at=now if target_status == "APPROVED" else None,
            )
            db.add(row)

    db.commit()
    saved = db.scalars(
        select(StudentMark)
        .options(
            joinedload(StudentMark.entered_by_user),
            joinedload(StudentMark.updated_by_user),
            joinedload(StudentMark.reviewed_by_user),
        )
        .where(
            StudentMark.academic_year_id == payload.academic_year_id,
            StudentMark.exam_pattern_id == pattern.id,
            StudentMark.subject_id == subject.id,
        )
    ).unique().all()
    saved_map = {m.child_id: m for m in saved}
    return [
        _mark_to_out(saved_map[c_id], pattern, subject, classroom, student_map[c_id])
        for c_id in seen_child_ids
        if c_id in saved_map
    ]


@router.patch("/{mark_id}", response_model=StudentMarkOut)
def update_single_mark(
    mark_id: int,
    payload: StudentMarkSingleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> StudentMarkOut:
    """Authorized single-row mark correction prior to publication."""
    mark = db.get(StudentMark, mark_id)
    if not mark:
        raise HTTPException(status_code=404, detail="Mark entry not found")
    if mark.status == "PUBLISHED":
        raise HTTPException(status_code=403, detail="Published marks cannot be modified")

    pattern = db.get(ExamPattern, mark.exam_pattern_id)
    subject = db.get(Subject, mark.subject_id)
    classroom = db.get(Classroom, mark.classroom_id)
    child = db.get(Child, mark.child_id)
    if not (pattern and subject and classroom and child):
        raise HTTPException(status_code=404, detail="Linked academic record missing")

    _check_teacher_subject_access(current_user, subject, classroom)
    if current_user.role == "TEACHER" and mark.status in ("SUBMITTED", "APPROVED"):
        raise HTTPException(
            status_code=403,
            detail="Teachers cannot edit submitted or approved marks unless rejected for correction",
        )

    _ensure_default_grading_rules(db, mark.academic_year_id)
    rules = db.scalars(
        select(GradingRule).where(GradingRule.academic_year_id == mark.academic_year_id)
    ).all()

    new_att = payload.attendance_status or mark.attendance_status
    new_marks = (
        payload.marks_obtained
        if payload.marks_obtained is not None
        else (float(mark.marks_obtained) if mark.marks_obtained is not None else None)
    )
    new_skill = payload.skill_grade if payload.skill_grade is not None else mark.skill_grade
    new_ratings = (
        payload.skill_ratings
        if payload.skill_ratings is not None
        else _parse_skill_ratings(mark.skill_ratings_json)
    )
    new_remarks = payload.teacher_remarks if payload.teacher_remarks is not None else mark.teacher_remarks

    marks_dec, clean_skill_grade, ratings_json, computed = _validate_and_normalize_entry(
        assessment_type=mark.assessment_type,
        attendance_status=new_att,
        marks_obtained=new_marks,
        max_marks=mark.max_marks,
        passing_marks=mark.passing_marks,
        skill_grade=new_skill,
        skill_ratings=new_ratings,
        rules=rules,
        child_name=f"{child.first_name} {child.last_name}",
    )

    mark.attendance_status = new_att
    mark.marks_obtained = marks_dec
    mark.skill_grade = clean_skill_grade
    mark.skill_ratings_json = ratings_json
    mark.computed_grade = computed
    mark.teacher_remarks = new_remarks.strip()
    mark.updated_by = current_user.id
    mark.updated_at = datetime.now(timezone.utc)
    if mark.status == "REJECTED" and current_user.role == "TEACHER":
        mark.status = "DRAFT"

    db.commit()
    reloaded = db.scalar(
        select(StudentMark)
        .options(
            joinedload(StudentMark.entered_by_user),
            joinedload(StudentMark.updated_by_user),
            joinedload(StudentMark.reviewed_by_user),
        )
        .where(StudentMark.id == mark.id)
    )
    return _mark_to_out(reloaded, pattern, subject, classroom, child)


@router.post("/review", response_model=list[StudentMarkOut])
def review_submitted_marks(
    payload: StudentMarkReviewRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("ADMIN")),
) -> list[StudentMarkOut]:
    """Approve or Reject submitted marks with optional/required review note (ADMIN only)."""
    clean_note = payload.review_note.strip()
    if payload.decision == "REJECTED" and not clean_note:
        raise HTTPException(
            status_code=400,
            detail="Please provide a review note explaining why the marks are rejected for correction",
        )

    marks = db.scalars(
        select(StudentMark)
        .options(
            joinedload(StudentMark.exam_pattern),
            joinedload(StudentMark.subject),
            joinedload(StudentMark.classroom),
            joinedload(StudentMark.child),
            joinedload(StudentMark.entered_by_user),
            joinedload(StudentMark.updated_by_user),
            joinedload(StudentMark.reviewed_by_user),
        )
        .where(StudentMark.id.in_(payload.mark_ids))
    ).unique().all()

    if len(marks) != len(set(payload.mark_ids)):
        raise HTTPException(status_code=404, detail="One or more selected mark entries were not found")

    now = datetime.now(timezone.utc)
    for m in marks:
        if m.status == "PUBLISHED":
            raise HTTPException(
                status_code=400,
                detail="Cannot review already published marks",
            )
        m.status = payload.decision
        m.review_note = clean_note
        m.reviewed_by = admin.id
        m.reviewed_at = now

    db.commit()
    refreshed = db.scalars(
        select(StudentMark)
        .options(
            joinedload(StudentMark.exam_pattern),
            joinedload(StudentMark.subject),
            joinedload(StudentMark.classroom),
            joinedload(StudentMark.child),
            joinedload(StudentMark.entered_by_user),
            joinedload(StudentMark.updated_by_user),
            joinedload(StudentMark.reviewed_by_user),
        )
        .where(StudentMark.id.in_(payload.mark_ids))
    ).unique().all()
    return [_mark_to_out(m, m.exam_pattern, m.subject, m.classroom, m.child) for m in refreshed]


@router.get("/review-queue", response_model=list[MarkReviewBatchOut])
def list_marks_review_queue(
    academic_year_id: int,
    classroom_id: int | None = Query(default=None),
    exam_pattern_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> list[MarkReviewBatchOut]:
    """Summarize submission & approval counts grouped by (exam_pattern, subject)."""
    stmt = (
        select(StudentMark)
        .options(
            joinedload(StudentMark.exam_pattern),
            joinedload(StudentMark.subject),
            joinedload(StudentMark.classroom),
            joinedload(StudentMark.entered_by_user),
        )
        .where(StudentMark.academic_year_id == academic_year_id)
    )
    if classroom_id is not None:
        stmt = stmt.where(StudentMark.classroom_id == classroom_id)
    if exam_pattern_id is not None:
        stmt = stmt.where(StudentMark.exam_pattern_id == exam_pattern_id)

    marks = db.scalars(stmt).unique().all()

    active_counts_rows = db.execute(
        select(Child.classroom_id).where(Child.status == "ACTIVE")
    ).scalars().all()
    class_student_counts: dict[int, int] = defaultdict(int)
    for r_id in active_counts_rows:
        class_student_counts[r_id] += 1

    grouped: dict[tuple[int, int], list[StudentMark]] = defaultdict(list)
    for m in marks:
        if current_user.role == "TEACHER":
            if m.subject.teacher_id != current_user.id and m.classroom.lead_teacher_id != current_user.id:
                continue
        grouped[(m.exam_pattern_id, m.subject_id)].append(m)

    batches: list[MarkReviewBatchOut] = []
    for (pat_id, sub_id), group in grouped.items():
        sample = group[0]
        names = sorted({m.entered_by_user.full_name for m in group if m.entered_by_user})
        batches.append(
            MarkReviewBatchOut(
                academic_year_id=academic_year_id,
                exam_pattern_id=pat_id,
                exam_pattern_name=sample.exam_pattern.name,
                classroom_id=sample.classroom_id,
                classroom_name=sample.classroom.name,
                program_level=sample.classroom.program_level,
                subject_id=sub_id,
                subject_name=sample.subject.name,
                subject_code=sample.subject.code,
                assessment_type=sample.assessment_type,  # type: ignore[arg-type]
                total_students=class_student_counts.get(sample.classroom_id, len(group)),
                entered_count=len(group),
                draft_count=sum(1 for m in group if m.status == "DRAFT"),
                submitted_count=sum(1 for m in group if m.status == "SUBMITTED"),
                approved_count=sum(1 for m in group if m.status == "APPROVED"),
                rejected_count=sum(1 for m in group if m.status == "REJECTED"),
                published_count=sum(1 for m in group if m.status == "PUBLISHED"),
                mark_ids=[m.id for m in group],
                submitted_mark_ids=[m.id for m in group if m.status == "SUBMITTED"],
                entered_by_names=names,
                last_updated_at=max((m.updated_at for m in group), default=None),
            )
        )

    batches.sort(key=lambda b: (-b.submitted_count, b.classroom_id, b.exam_pattern_id, b.subject_name))
    return batches
