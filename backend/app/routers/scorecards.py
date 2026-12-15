"""Phase 4 Scorecards & Result Publication: Automatic Result Calculations, Analytics & Report Cards."""

from collections import Counter, defaultdict
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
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
    StudentMark,
    StudentResultSummary,
    Subject,
    User,
)
from app.routers.academics import (
    _ensure_default_academic_year,
    _ensure_default_grading_rules,
    _parent_room_ids,
    _teacher_room_ids,
    _to_schedule_out,
)
from app.routers.marks import _parse_skill_ratings
from app.schemas import (
    AcademicNotificationOut,
    AcademicPortalSummaryOut,
    ChildExamProgressPoint,
    ClassScorecardOverviewOut,
    ParentChildProgressOut,
    ResultPublishRequest,
    ResultRemarksUpdateRequest,
    ScorecardSubjectLine,
    StudentScorecardOut,
    SubjectPerformanceOut,
    TeacherAcademicSummaryOut,
)

router = APIRouter(prefix="/academics/scorecards", tags=["Scorecards & Results"])


def _check_class_access(db: Session, user: User, classroom: Classroom) -> None:
    if user.role == "ADMIN":
        return
    if user.role == "TEACHER":
        if classroom.lead_teacher_id == user.id:
            return
        assigned_sub = db.scalar(
            select(Subject.id)
            .where(Subject.classroom_id == classroom.id, Subject.teacher_id == user.id)
            .limit(1)
        )
        if assigned_sub is not None:
            return
    raise HTTPException(status_code=403, detail="Access restricted to assigned classes only")


def _resolve_primary_grade(rules: list[GradingRule], pct: float) -> tuple[str, str, bool]:
    primary_rules = sorted(
        [r for r in rules if r.applies_to == "PRIMARY"],
        key=lambda r: (r.sort_order, -r.min_percentage),
    )
    pct_int = int(round(pct))
    for r in primary_rules:
        if r.min_percentage <= pct_int <= r.max_percentage:
            return r.grade_label, r.remarks_hint, r.is_passing
    if primary_rules:
        last = primary_rules[-1]
        return last.grade_label, last.remarks_hint, last.is_passing
    return "", "", pct >= 35


def _build_student_scorecard(
    *,
    year: AcademicYear,
    pattern: ExamPattern,
    classroom: Classroom,
    child: Child,
    roll_no: int,
    marks: list[StudentMark],
    summary: StudentResultSummary | None,
    rules: list[GradingRule],
    principal_name: str,
) -> StudentScorecardOut:
    sorted_marks = sorted(marks, key=lambda m: (m.subject.name if m.subject else "", m.subject_id))
    subject_lines: list[ScorecardSubjectLine] = []

    total_max = 0
    total_obtained = 0.0
    all_required_passed = True
    any_evaluated = False
    skill_counts: Counter[str] = Counter()

    for m in sorted_marks:
        sub_name = m.subject.name if m.subject else f"Subject #{m.subject_id}"
        sub_code = m.subject.code if m.subject else ""
        marks_val = float(m.marks_obtained) if m.marks_obtained is not None else None
        pct: float | None = None
        passed: bool | None = None

        if m.assessment_type == "MARKS":
            if m.attendance_status == "PRESENT" and marks_val is not None:
                any_evaluated = True
                total_max += m.max_marks
                total_obtained += marks_val
                pct = round((marks_val / m.max_marks) * 100.0, 2) if m.max_marks > 0 else 0.0
                passed = marks_val >= m.passing_marks
                if not passed:
                    all_required_passed = False
            elif m.attendance_status == "AB":
                any_evaluated = True
                total_max += m.max_marks
                passed = False
                all_required_passed = False
            subject_lines.append(
                ScorecardSubjectLine(
                    subject_id=m.subject_id,
                    subject_name=sub_name,
                    subject_code=sub_code,
                    assessment_type="MARKS",
                    attendance_status=m.attendance_status,  # type: ignore[arg-type]
                    max_marks=m.max_marks,
                    passing_marks=m.passing_marks,
                    marks_obtained=marks_val,
                    percentage=pct,
                    grade=m.computed_grade or (m.attendance_status if m.attendance_status != "PRESENT" else ""),
                    passed=passed,
                    teacher_remarks=m.teacher_remarks,
                    status=m.status,  # type: ignore[arg-type]
                )
            )
        else:
            if m.attendance_status == "PRESENT" and m.skill_grade:
                any_evaluated = True
                skill_counts[m.skill_grade] += 1
                kg_match = next(
                    (
                        r
                        for r in rules
                        if r.applies_to == "KINDERGARTEN"
                        and r.grade_label.lower() == m.skill_grade.lower()
                    ),
                    None,
                )
                passed = kg_match.is_passing if kg_match else (m.skill_grade.lower() != "needs improvement")
            subject_lines.append(
                ScorecardSubjectLine(
                    subject_id=m.subject_id,
                    subject_name=sub_name,
                    subject_code=sub_code,
                    assessment_type="GRADE_SKILL",
                    attendance_status=m.attendance_status,  # type: ignore[arg-type]
                    max_marks=0,
                    passing_marks=0,
                    skill_grade=m.skill_grade,
                    skill_ratings=_parse_skill_ratings(m.skill_ratings_json),
                    grade=m.skill_grade or m.attendance_status,
                    passed=passed,
                    teacher_remarks=m.teacher_remarks,
                    status=m.status,  # type: ignore[arg-type]
                )
            )

    overall_pct: float | None = None
    overall_grade = ""
    remarks_hint = ""
    result_status = "PENDING"

    if pattern.assessment_type == "MARKS":
        if any_evaluated and total_max > 0:
            overall_pct = round((total_obtained / total_max) * 100.0, 2)
            overall_grade, remarks_hint, band_pass = _resolve_primary_grade(rules, overall_pct)
            result_status = "PASS" if (all_required_passed and band_pass) else "NEEDS_IMPROVEMENT"
    else:
        if any_evaluated:
            result_status = "COMPLETED"
            if skill_counts:
                overall_grade = skill_counts.most_common(1)[0][0]
                kg_rule = next(
                    (
                        r
                        for r in rules
                        if r.applies_to == "KINDERGARTEN"
                        and r.grade_label.lower() == overall_grade.lower()
                    ),
                    None,
                )
                remarks_hint = kg_rule.remarks_hint if kg_rule else ""

    is_pub = bool(pattern.is_result_published and ((summary and summary.is_published) or any(
        m.status == "PUBLISHED" for m in sorted_marks
    )))
    pub_at = (summary.published_at if summary and summary.published_at else pattern.result_published_at) if is_pub else None

    return StudentScorecardOut(
        academic_year_id=year.id,
        academic_year_name=year.name,
        exam_pattern_id=pattern.id,
        exam_pattern_name=pattern.name,
        assessment_type=pattern.assessment_type,  # type: ignore[arg-type]
        weightage_percent=pattern.weightage_percent,
        classroom_id=classroom.id,
        classroom_name=classroom.name,
        program_level=classroom.program_level,
        child_id=child.id,
        child_name=f"{child.first_name} {child.last_name}",
        admission_no=f"EV-{child.id:04d}",
        roll_no=roll_no,
        date_of_birth=child.date_of_birth,
        parent_name=child.parent.full_name if child.parent else "",
        subjects=subject_lines,
        total_max_marks=total_max,
        total_marks_obtained=round(total_obtained, 2),
        overall_percentage=overall_pct,
        overall_grade=overall_grade,
        grade_remarks_hint=remarks_hint,
        result_status=result_status,
        skill_summary=dict(skill_counts),
        class_teacher_name=classroom.lead_teacher.full_name if classroom.lead_teacher else "Class Teacher",
        class_teacher_remarks=summary.class_teacher_remarks if summary else "",
        principal_name=principal_name,
        principal_remarks=summary.principal_remarks if summary else "",
        is_published=is_pub,
        published_at=pub_at,
    )


def _assemble_class_overview(db: Session, year: AcademicYear, pattern: ExamPattern) -> ClassScorecardOverviewOut:
    classroom = db.scalar(
        select(Classroom)
        .options(joinedload(Classroom.lead_teacher))
        .where(Classroom.id == pattern.classroom_id)
    )
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")

    _ensure_default_grading_rules(db, year.id)
    rules = db.scalars(select(GradingRule).where(GradingRule.academic_year_id == year.id)).all()
    principal = db.scalar(select(User).where(User.role == "ADMIN").order_by(User.id.asc()).limit(1))
    principal_name = principal.full_name if principal else "School Principal"

    students = db.scalars(
        select(Child)
        .options(joinedload(Child.parent))
        .where(Child.classroom_id == classroom.id, Child.status == "ACTIVE")
        .order_by(Child.first_name.asc(), Child.last_name.asc(), Child.id.asc())
    ).unique().all()

    marks = db.scalars(
        select(StudentMark)
        .options(joinedload(StudentMark.subject))
        .where(
            StudentMark.academic_year_id == year.id,
            StudentMark.exam_pattern_id == pattern.id,
        )
    ).unique().all()

    summaries = db.scalars(
        select(StudentResultSummary).where(
            StudentResultSummary.academic_year_id == year.id,
            StudentResultSummary.exam_pattern_id == pattern.id,
        )
    ).all()
    summary_by_child = {s.child_id: s for s in summaries}

    marks_by_child: dict[int, list[StudentMark]] = defaultdict(list)
    marks_by_subject: dict[int, list[StudentMark]] = defaultdict(list)
    for m in marks:
        marks_by_child[m.child_id].append(m)
        marks_by_subject[m.subject_id].append(m)

    scorecards: list[StudentScorecardOut] = []
    for idx, child in enumerate(students, start=1):
        scorecards.append(
            _build_student_scorecard(
                year=year,
                pattern=pattern,
                classroom=classroom,
                child=child,
                roll_no=idx,
                marks=marks_by_child.get(child.id, []),
                summary=summary_by_child.get(child.id),
                rules=rules,
                principal_name=principal_name,
            )
        )

    evaluated = [sc for sc in scorecards if len(sc.subjects) > 0]
    pcts = [sc.overall_percentage for sc in evaluated if sc.overall_percentage is not None]
    passed = [sc for sc in evaluated if sc.result_status in ("PASS", "COMPLETED")]

    pending_review_count = sum(
        1 for m in marks if m.status in ("DRAFT", "SUBMITTED", "REJECTED")
    )
    approved_or_pub_count = sum(1 for m in marks if m.status in ("APPROVED", "PUBLISHED"))
    ready_to_publish = approved_or_pub_count > 0 and pending_review_count == 0

    subjects = db.scalars(
        select(Subject)
        .where(
            Subject.academic_year_id == year.id,
            Subject.classroom_id == classroom.id,
            Subject.is_active.is_(True),
        )
        .order_by(Subject.name.asc())
    ).all()

    subject_analytics: list[SubjectPerformanceOut] = []
    for sub in subjects:
        sub_marks = marks_by_subject.get(sub.id, [])
        if pattern.assessment_type == "MARKS":
            present_vals = [
                float(m.marks_obtained)
                for m in sub_marks
                if m.attendance_status == "PRESENT" and m.marks_obtained is not None
            ]
            pass_cnt = sum(
                1
                for m in sub_marks
                if m.attendance_status == "PRESENT"
                and m.marks_obtained is not None
                and float(m.marks_obtained) >= m.passing_marks
            )
            entered_cnt = len(sub_marks)
            avg_m = round(sum(present_vals) / len(present_vals), 2) if present_vals else None
            high_m = max(present_vals) if present_vals else None
            max_m = sub_marks[0].max_marks if sub_marks else pattern.default_max_marks
            pass_pct = round((pass_cnt / entered_cnt) * 100.0, 2) if entered_cnt > 0 else None
            subject_analytics.append(
                SubjectPerformanceOut(
                    subject_id=sub.id,
                    subject_name=sub.name,
                    subject_code=sub.code,
                    assessment_type="MARKS",
                    entered_count=entered_cnt,
                    max_marks=max_m,
                    average_marks=avg_m,
                    highest_marks=high_m,
                    pass_count=pass_cnt,
                    pass_percentage=pass_pct,
                )
            )
        else:
            dist = Counter(
                m.skill_grade for m in sub_marks if m.attendance_status == "PRESENT" and m.skill_grade
            )
            subject_analytics.append(
                SubjectPerformanceOut(
                    subject_id=sub.id,
                    subject_name=sub.name,
                    subject_code=sub.code,
                    assessment_type="GRADE_SKILL",
                    entered_count=len(sub_marks),
                    max_marks=0,
                    grade_distribution=dict(dist),
                )
            )

    return ClassScorecardOverviewOut(
        academic_year_id=year.id,
        academic_year_name=year.name,
        exam_pattern_id=pattern.id,
        exam_pattern_name=pattern.name,
        assessment_type=pattern.assessment_type,  # type: ignore[arg-type]
        classroom_id=classroom.id,
        classroom_name=classroom.name,
        program_level=classroom.program_level,
        is_result_published=pattern.is_result_published,
        result_published_at=pattern.result_published_at,
        total_students=len(students),
        evaluated_students=len(evaluated),
        published_students=sum(1 for sc in scorecards if sc.is_published),
        passed_students=len(passed),
        pass_percentage=round((len(passed) / len(evaluated)) * 100.0, 2) if evaluated else None,
        class_average_percentage=round(sum(pcts) / len(pcts), 2) if pcts else None,
        highest_percentage=max(pcts) if pcts else None,
        ready_to_publish=ready_to_publish,
        pending_review_count=pending_review_count,
        subject_analytics=subject_analytics,
        scorecards=scorecards,
    )


@router.get("/class", response_model=ClassScorecardOverviewOut)
def get_class_scorecards(
    academic_year_id: int,
    exam_pattern_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> ClassScorecardOverviewOut:
    """View class-wise scorecards & subject analytics (ADMIN: all; TEACHER: assigned classes)."""
    year = db.get(AcademicYear, academic_year_id)
    pattern = db.get(ExamPattern, exam_pattern_id)
    if not year or not pattern or pattern.academic_year_id != year.id:
        raise HTTPException(status_code=404, detail="Exam pattern not found for this academic year")
    classroom = db.get(Classroom, pattern.classroom_id)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    _check_class_access(db, current_user, classroom)
    return _assemble_class_overview(db, year, pattern)


@router.get("/my-children", response_model=list[StudentScorecardOut])
def list_my_children_published_scorecards(
    academic_year_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[StudentScorecardOut]:
    """List published scorecards for the logged-in Parent's children across current & historical classes."""
    if current_user.role != "PARENT":
        return []

    children = db.scalars(
        select(Child)
        .options(joinedload(Child.parent))
        .where(Child.parent_id == current_user.id, Child.status == "ACTIVE")
        .order_by(Child.id.asc())
    ).unique().all()
    if not children:
        return []

    child_map = {c.id: c for c in children}
    sum_stmt = (
        select(StudentResultSummary)
        .join(ExamPattern, StudentResultSummary.exam_pattern_id == ExamPattern.id)
        .options(
            joinedload(StudentResultSummary.exam_pattern).joinedload(ExamPattern.academic_year),
            joinedload(StudentResultSummary.exam_pattern)
            .joinedload(ExamPattern.classroom)
            .joinedload(Classroom.lead_teacher),
        )
        .where(
            StudentResultSummary.child_id.in_(list(child_map.keys())),
            StudentResultSummary.is_published.is_(True),
            ExamPattern.is_result_published.is_(True),
        )
        .order_by(StudentResultSummary.published_at.desc(), StudentResultSummary.id.desc())
    )
    if academic_year_id is not None:
        sum_stmt = sum_stmt.where(StudentResultSummary.academic_year_id == academic_year_id)
    summaries = db.scalars(sum_stmt).unique().all()
    if not summaries:
        return []

    principal = db.scalar(select(User).where(User.role == "ADMIN").order_by(User.id.asc()).limit(1))
    principal_name = principal.full_name if principal else "School Principal"
    rules_cache: dict[int, list[GradingRule]] = {}

    results: list[StudentScorecardOut] = []
    for summary in summaries:
        pat = summary.exam_pattern
        child = child_map.get(summary.child_id)
        if not pat or not child:
            continue
        if pat.academic_year_id not in rules_cache:
            _ensure_default_grading_rules(db, pat.academic_year_id)
            rules_cache[pat.academic_year_id] = list(
                db.scalars(
                    select(GradingRule).where(GradingRule.academic_year_id == pat.academic_year_id)
                ).all()
            )
        pub_marks = db.scalars(
            select(StudentMark)
            .options(joinedload(StudentMark.subject))
            .where(
                StudentMark.academic_year_id == pat.academic_year_id,
                StudentMark.exam_pattern_id == pat.id,
                StudentMark.child_id == child.id,
                StudentMark.status == "PUBLISHED",
            )
        ).unique().all()
        if not pub_marks:
            continue
        results.append(
            _build_student_scorecard(
                year=pat.academic_year,
                pattern=pat,
                classroom=pat.classroom,
                child=child,
                roll_no=child.id,
                marks=pub_marks,
                summary=summary,
                rules=rules_cache[pat.academic_year_id],
                principal_name=principal_name,
            )
        )
    return results


@router.get("/portal", response_model=AcademicPortalSummaryOut)
def get_academic_portal_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AcademicPortalSummaryOut:
    """Role-scoped academic hub summary: notifications, Parent progress tracker, Teacher queue & schedules."""
    _ensure_default_academic_year(db)
    current_year = db.scalar(
        select(AcademicYear).order_by(AcademicYear.is_current.desc(), AcademicYear.id.desc()).limit(1)
    )
    year_id = current_year.id if current_year else 0
    year_name = current_year.name if current_year else "2026-27"

    notifications: list[AcademicNotificationOut] = []
    parent_progress: list[ParentChildProgressOut] = []
    published_timetables = []
    teacher_summary: TeacherAcademicSummaryOut | None = None

    if current_user.role == "PARENT":
        room_ids = _parent_room_ids(db, current_user.id)
        if room_ids and year_id:
            pub_pats = db.scalars(
                select(ExamPattern)
                .options(joinedload(ExamPattern.classroom))
                .where(
                    ExamPattern.academic_year_id == year_id,
                    ExamPattern.classroom_id.in_(room_ids),
                    ExamPattern.is_active.is_(True),
                    ExamPattern.is_timetable_published.is_(True),
                )
                .order_by(ExamPattern.timetable_published_at.desc(), ExamPattern.id.desc())
            ).unique().all()
            for pat in pub_pats:
                notifications.append(
                    AcademicNotificationOut(
                        kind="TIMETABLE_PUBLISHED",
                        title=f"Exam Timetable Published · {pat.classroom.program_level}",
                        message=f"{pat.name} exam schedule is now available.",
                        target_sub_tab="timetable",
                        academic_year_id=pat.academic_year_id,
                        exam_pattern_id=pat.id,
                        classroom_id=pat.classroom_id,
                        program_level=pat.classroom.program_level,
                        timestamp=pat.timetable_published_at,
                    )
                )
            scheds = db.scalars(
                select(ExamSchedule)
                .join(ExamPattern, ExamSchedule.exam_pattern_id == ExamPattern.id)
                .options(
                    joinedload(ExamSchedule.exam_pattern),
                    joinedload(ExamSchedule.classroom),
                    joinedload(ExamSchedule.subject),
                    joinedload(ExamSchedule.teacher),
                )
                .where(
                    ExamSchedule.academic_year_id == year_id,
                    ExamSchedule.classroom_id.in_(room_ids),
                    ExamPattern.is_active.is_(True),
                    ExamPattern.is_timetable_published.is_(True),
                )
                .order_by(ExamSchedule.exam_date.asc(), ExamSchedule.start_time.asc())
                .limit(10)
            ).unique().all()
            published_timetables = [_to_schedule_out(s) for s in scheds]

        # Build cross-exam & historical progress per child from ALL published scorecards
        all_cards = list_my_children_published_scorecards(
            academic_year_id=None, db=db, current_user=current_user
        )
        cards_by_child: dict[int, list[StudentScorecardOut]] = defaultdict(list)
        for card in all_cards:
            cards_by_child[card.child_id].append(card)
            notifications.append(
                AcademicNotificationOut(
                    kind="RESULTS_PUBLISHED",
                    title=f"Scorecard Available · {card.child_name}",
                    message=(
                        f"{card.exam_pattern_name} ({card.academic_year_name}) result is published"
                        + (
                            f" — {card.overall_percentage}% (Grade {card.overall_grade})"
                            if card.overall_percentage is not None
                            else f" — {card.overall_grade}"
                        )
                    ),
                    target_sub_tab="scorecards",
                    academic_year_id=card.academic_year_id,
                    exam_pattern_id=card.exam_pattern_id,
                    classroom_id=card.classroom_id,
                    program_level=card.program_level,
                    timestamp=card.published_at,
                )
            )

        children = db.scalars(
            select(Child)
            .options(joinedload(Child.classroom))
            .where(Child.parent_id == current_user.id, Child.status == "ACTIVE")
            .order_by(Child.id.asc())
        ).unique().all()
        for child in children:
            child_cards = sorted(
                cards_by_child.get(child.id, []),
                key=lambda c: (c.academic_year_id, c.exam_pattern_id),
            )
            latest = child_cards[-1] if child_cards else None
            parent_progress.append(
                ParentChildProgressOut(
                    child_id=child.id,
                    child_name=f"{child.first_name} {child.last_name}",
                    program_level=child.classroom.program_level if child.classroom else "",
                    classroom_name=child.classroom.name if child.classroom else "",
                    published_exams_count=len(child_cards),
                    latest_grade=latest.overall_grade if latest else "",
                    latest_percentage=latest.overall_percentage if latest else None,
                    latest_result_status=latest.result_status if latest else "",
                    exam_history=[
                        ChildExamProgressPoint(
                            academic_year_id=c.academic_year_id,
                            academic_year_name=c.academic_year_name,
                            exam_pattern_id=c.exam_pattern_id,
                            exam_pattern_name=c.exam_pattern_name,
                            program_level=c.program_level,
                            assessment_type=c.assessment_type,
                            overall_percentage=c.overall_percentage,
                            overall_grade=c.overall_grade,
                            result_status=c.result_status,
                            published_at=c.published_at,
                        )
                        for c in child_cards
                    ],
                )
            )

    elif current_user.role == "TEACHER":
        room_ids = _teacher_room_ids(db, current_user.id)
        if year_id:
            assigned_subs = db.scalars(
                select(Subject).where(
                    Subject.academic_year_id == year_id,
                    Subject.is_active.is_(True),
                    (Subject.teacher_id == current_user.id)
                    | (Subject.classroom_id.in_(room_ids) if room_ids else False),
                )
            ).all()
            sub_ids = [s.id for s in assigned_subs]
            t_marks = (
                db.scalars(
                    select(StudentMark)
                    .options(joinedload(StudentMark.subject), joinedload(StudentMark.classroom))
                    .where(
                        StudentMark.academic_year_id == year_id,
                        StudentMark.subject_id.in_(sub_ids),
                    )
                )
                .unique()
                .all()
                if sub_ids
                else []
            )
            teacher_summary = TeacherAcademicSummaryOut(
                assigned_subjects_count=len(assigned_subs),
                assigned_classes_count=len(room_ids),
                draft_marks_count=sum(1 for m in t_marks if m.status == "DRAFT"),
                submitted_marks_count=sum(1 for m in t_marks if m.status == "SUBMITTED"),
                rejected_marks_count=sum(1 for m in t_marks if m.status == "REJECTED"),
                approved_marks_count=sum(1 for m in t_marks if m.status == "APPROVED"),
                published_marks_count=sum(1 for m in t_marks if m.status == "PUBLISHED"),
            )

            rejected_pairs: set[tuple[int, str, str, int]] = set()
            for m in t_marks:
                if m.status == "REJECTED":
                    rejected_pairs.add(
                        (
                            m.exam_pattern_id,
                            m.subject.name if m.subject else "Subject",
                            m.classroom.program_level if m.classroom else "",
                            m.classroom_id,
                        )
                    )
            for pat_id, sub_name, lvl, cid in sorted(rejected_pairs):
                notifications.append(
                    AcademicNotificationOut(
                        kind="MARKS_REJECTED",
                        title=f"Correction Needed · {lvl} {sub_name}",
                        message="Principal/Admin returned marks for correction. Review and resubmit.",
                        target_sub_tab="marks",
                        academic_year_id=year_id,
                        exam_pattern_id=pat_id,
                        classroom_id=cid,
                        program_level=lvl,
                    )
                )

            if room_ids:
                scheds = db.scalars(
                    select(ExamSchedule)
                    .join(ExamPattern, ExamSchedule.exam_pattern_id == ExamPattern.id)
                    .options(
                        joinedload(ExamSchedule.exam_pattern),
                        joinedload(ExamSchedule.classroom),
                        joinedload(ExamSchedule.subject),
                        joinedload(ExamSchedule.teacher),
                    )
                    .where(
                        ExamSchedule.academic_year_id == year_id,
                        ExamSchedule.classroom_id.in_(room_ids),
                        ExamPattern.is_active.is_(True),
                        ExamPattern.is_timetable_published.is_(True),
                    )
                    .order_by(ExamSchedule.exam_date.asc(), ExamSchedule.start_time.asc())
                    .limit(10)
                ).unique().all()
                published_timetables = [_to_schedule_out(s) for s in scheds]

    else:
        # ADMIN notifications: pending submitted marks batches + exams ready to publish
        if year_id:
            marks = db.scalars(
                select(StudentMark)
                .options(joinedload(StudentMark.exam_pattern), joinedload(StudentMark.classroom))
                .where(StudentMark.academic_year_id == year_id)
            ).unique().all()
            submitted_cnt = sum(1 for m in marks if m.status == "SUBMITTED")
            if submitted_cnt > 0:
                notifications.append(
                    AcademicNotificationOut(
                        kind="MARKS_SUBMITTED",
                        title=f"{submitted_cnt} Mark Entry(ies) Awaiting Approval",
                        message="Review and approve teacher-submitted marks under Marks Entry & Approval.",
                        target_sub_tab="marks",
                        academic_year_id=year_id,
                    )
                )
            pats = db.scalars(
                select(ExamPattern)
                .options(joinedload(ExamPattern.classroom))
                .where(
                    ExamPattern.academic_year_id == year_id,
                    ExamPattern.is_active.is_(True),
                    ExamPattern.is_result_published.is_(False),
                )
            ).unique().all()
            for pat in pats:
                pat_marks = [m for m in marks if m.exam_pattern_id == pat.id]
                if pat_marks and all(m.status in ("APPROVED", "PUBLISHED") for m in pat_marks):
                    notifications.append(
                        AcademicNotificationOut(
                            kind="READY_TO_PUBLISH",
                            title=f"Ready to Publish · {pat.classroom.program_level} {pat.name}",
                            message="All entered marks are approved. Publish results so parents can view scorecards.",
                            target_sub_tab="scorecards",
                            academic_year_id=year_id,
                            exam_pattern_id=pat.id,
                            classroom_id=pat.classroom_id,
                            program_level=pat.classroom.program_level,
                        )
                    )

    return AcademicPortalSummaryOut(
        current_year_id=current_year.id if current_year else None,
        current_year_name=year_name,
        notifications=notifications,
        parent_children_progress=parent_progress,
        published_timetables=published_timetables,
        teacher_summary=teacher_summary,
    )


@router.get("/student/{child_id}", response_model=StudentScorecardOut)
def get_student_scorecard(
    child_id: int,
    academic_year_id: int,
    exam_pattern_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StudentScorecardOut:
    """Get a single student's scorecard (Parents strictly restricted to own child + published results)."""
    child = db.scalar(
        select(Child).options(joinedload(Child.parent)).where(Child.id == child_id)
    )
    if not child:
        raise HTTPException(status_code=404, detail="Student not found")
    year = db.get(AcademicYear, academic_year_id)
    pattern = db.get(ExamPattern, exam_pattern_id)
    if not year or not pattern or pattern.academic_year_id != year.id:
        raise HTTPException(status_code=404, detail="Exam pattern not found for this academic year")
    classroom = db.scalar(
        select(Classroom)
        .options(joinedload(Classroom.lead_teacher))
        .where(Classroom.id == pattern.classroom_id)
    )
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")

    if current_user.role == "PARENT":
        if child.parent_id != current_user.id:
            raise HTTPException(status_code=403, detail="Parents can only view their own child's scorecard")
        if not pattern.is_result_published:
            raise HTTPException(status_code=403, detail="Exam results have not been published yet")
    else:
        _check_class_access(db, current_user, classroom)

    mark_stmt = (
        select(StudentMark)
        .options(joinedload(StudentMark.subject))
        .where(
            StudentMark.academic_year_id == year.id,
            StudentMark.exam_pattern_id == pattern.id,
            StudentMark.child_id == child.id,
        )
    )
    if current_user.role == "PARENT":
        mark_stmt = mark_stmt.where(StudentMark.status == "PUBLISHED")
    marks = db.scalars(mark_stmt).unique().all()

    summary = db.scalar(
        select(StudentResultSummary).where(
            StudentResultSummary.academic_year_id == year.id,
            StudentResultSummary.exam_pattern_id == pattern.id,
            StudentResultSummary.child_id == child.id,
        )
    )
    if current_user.role == "PARENT" and (not summary or not summary.is_published or not marks):
        raise HTTPException(status_code=403, detail="Scorecard is not published for this student yet")

    _ensure_default_grading_rules(db, year.id)
    rules = db.scalars(select(GradingRule).where(GradingRule.academic_year_id == year.id)).all()
    principal = db.scalar(select(User).where(User.role == "ADMIN").order_by(User.id.asc()).limit(1))
    principal_name = principal.full_name if principal else "School Principal"

    class_children = db.scalars(
        select(Child.id)
        .where(Child.classroom_id == classroom.id, Child.status == "ACTIVE")
        .order_by(Child.first_name.asc(), Child.last_name.asc(), Child.id.asc())
    ).all()
    roll_no = (class_children.index(child.id) + 1) if child.id in class_children else child.id

    return _build_student_scorecard(
        year=year,
        pattern=pattern,
        classroom=classroom,
        child=child,
        roll_no=roll_no,
        marks=marks,
        summary=summary,
        rules=rules,
        principal_name=principal_name,
    )


@router.put("/remarks", response_model=StudentScorecardOut)
def update_scorecard_remarks(
    payload: ResultRemarksUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN", "TEACHER")),
) -> StudentScorecardOut:
    """Save Class Teacher / Principal remarks on a student's scorecard."""
    if current_user.role == "TEACHER" and payload.principal_remarks is not None:
        raise HTTPException(
            status_code=403, detail="Only Admin / Principal can edit Principal Remarks"
        )

    year = db.get(AcademicYear, payload.academic_year_id)
    pattern = db.get(ExamPattern, payload.exam_pattern_id)
    child = db.get(Child, payload.child_id)
    if not (year and pattern and child):
        raise HTTPException(status_code=404, detail="Academic year, exam pattern, or student not found")
    if child.classroom_id != pattern.classroom_id:
        raise HTTPException(status_code=400, detail="Student does not belong to this exam pattern's class")
    classroom = db.get(Classroom, pattern.classroom_id)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    _check_class_access(db, current_user, classroom)

    summary = db.scalar(
        select(StudentResultSummary).where(
            StudentResultSummary.academic_year_id == year.id,
            StudentResultSummary.exam_pattern_id == pattern.id,
            StudentResultSummary.child_id == child.id,
        )
    )
    now = datetime.now(timezone.utc)
    if not summary:
        summary = StudentResultSummary(
            academic_year_id=year.id,
            exam_pattern_id=pattern.id,
            classroom_id=classroom.id,
            child_id=child.id,
            class_teacher_remarks=(payload.class_teacher_remarks or "").strip(),
            principal_remarks=(
                (payload.principal_remarks or "").strip() if current_user.role == "ADMIN" else ""
            ),
            is_published=pattern.is_result_published,
            published_at=pattern.result_published_at,
            updated_by=current_user.id,
            updated_at=now,
        )
        db.add(summary)
    else:
        if payload.class_teacher_remarks is not None:
            summary.class_teacher_remarks = payload.class_teacher_remarks.strip()
        if payload.principal_remarks is not None and current_user.role == "ADMIN":
            summary.principal_remarks = payload.principal_remarks.strip()
        summary.updated_by = current_user.id
        summary.updated_at = now

    db.commit()
    return get_student_scorecard(
        child_id=child.id,
        academic_year_id=year.id,
        exam_pattern_id=pattern.id,
        db=db,
        current_user=current_user,
    )


@router.post("/publish", response_model=ClassScorecardOverviewOut)
def publish_exam_results(
    payload: ResultPublishRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("ADMIN")),
) -> ClassScorecardOverviewOut:
    """Publish or unpublish exam results and scorecards for Parents (ADMIN only)."""
    year = db.get(AcademicYear, payload.academic_year_id)
    pattern = db.get(ExamPattern, payload.exam_pattern_id)
    if not year or not pattern or pattern.academic_year_id != year.id:
        raise HTTPException(status_code=404, detail="Exam pattern not found for this academic year")

    marks = db.scalars(
        select(StudentMark).where(
            StudentMark.academic_year_id == year.id,
            StudentMark.exam_pattern_id == pattern.id,
        )
    ).all()

    now = datetime.now(timezone.utc)
    if payload.published:
        approved_or_pub = [m for m in marks if m.status in ("APPROVED", "PUBLISHED")]
        if not approved_or_pub:
            raise HTTPException(
                status_code=400,
                detail="Approve submitted marks before publishing exam results",
            )
        pending = [m for m in marks if m.status in ("DRAFT", "SUBMITTED", "REJECTED")]
        if pending and not payload.allow_partial:
            raise HTTPException(
                status_code=400,
                detail=f"{len(pending)} mark entry(ies) are still Draft/Submitted/Rejected. Approve them first before publishing results.",
            )

        for m in approved_or_pub:
            m.status = "PUBLISHED"

        child_ids = {m.child_id for m in approved_or_pub}
        existing_summaries = {
            s.child_id: s
            for s in db.scalars(
                select(StudentResultSummary).where(
                    StudentResultSummary.academic_year_id == year.id,
                    StudentResultSummary.exam_pattern_id == pattern.id,
                )
            ).all()
        }
        for cid in child_ids:
            summ = existing_summaries.get(cid)
            if summ:
                summ.is_published = True
                summ.published_at = now
                summ.published_by = admin.id
            else:
                db.add(
                    StudentResultSummary(
                        academic_year_id=year.id,
                        exam_pattern_id=pattern.id,
                        classroom_id=pattern.classroom_id,
                        child_id=cid,
                        is_published=True,
                        published_at=now,
                        published_by=admin.id,
                        updated_by=admin.id,
                        updated_at=now,
                    )
                )

        pattern.is_result_published = True
        pattern.result_published_at = now
    else:
        for m in marks:
            if m.status == "PUBLISHED":
                m.status = "APPROVED"
        for s in db.scalars(
            select(StudentResultSummary).where(
                StudentResultSummary.academic_year_id == year.id,
                StudentResultSummary.exam_pattern_id == pattern.id,
            )
        ).all():
            s.is_published = False
        pattern.is_result_published = False
        pattern.result_published_at = None

    db.commit()
    db.refresh(pattern)
    return _assemble_class_overview(db, year, pattern)
