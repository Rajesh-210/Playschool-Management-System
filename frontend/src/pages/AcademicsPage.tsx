import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileBadge2,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import {
  ExamPatternsSection,
  ExamTimetableSection,
  GradingCriteriaSection,
} from "../components/ExamSetupPanels";
import { MarksEntryPanel } from "../components/MarksEntryPanel";
import { ScorecardsPanel } from "../components/ScorecardsPanel";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type {
  AcademicSubTab,
  AcademicYear,
  AssessmentType,
  Child,
  Classroom,
  ExamPattern,
  ExamSchedule,
  GradingRule,
  MarkReviewBatch,
  StudentPromoteResult,
  Subject,
  User,
} from "../types";

const KINDERGARTEN_LEVELS = new Set(["Playgroup", "Nursery", "LKG", "UKG"]);

export const AcademicsPage: React.FC<{ initialSubTab?: AcademicSubTab }> = ({ initialSubTab }) => {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const isStaff = user?.role === "ADMIN" || user?.role === "TEACHER";

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<number>(0);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [patterns, setPatterns] = useState<ExamPattern[]>([]);
  const [gradingRules, setGradingRules] = useState<GradingRule[]>([]);
  const [schedules, setSchedules] = useState<ExamSchedule[]>([]);
  const [reviewQueue, setReviewQueue] = useState<MarkReviewBatch[]>([]);
  const [subTab, setSubTab] = useState<AcademicSubTab>(initialSubTab || "subjects");
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [promoteStudentsList, setPromoteStudentsList] = useState<Child[]>([]);
  const [promoteForm, setPromoteForm] = useState({
    from_classroom_id: 0,
    to_classroom_id: 0,
    child_ids: [] as number[],
    target_academic_year_id: "",
    set_target_year_current: false,
  });

  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showInactive, setShowInactive] = useState(true);

  const [showYearForm, setShowYearForm] = useState(false);
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [yearForm, setYearForm] = useState({
    name: "2027-28",
    start_date: "2027-06-01",
    end_date: "2028-04-30",
    is_current: false,
  });

  const [subjectForm, setSubjectForm] = useState({
    classroom_id: 0,
    teacher_id: "",
    name: "",
    code: "",
    assessment_type: "MARKS" as AssessmentType,
    max_marks: "100",
    passing_marks: "35",
  });

  const [editForm, setEditForm] = useState({
    classroom_id: 0,
    teacher_id: "",
    name: "",
    code: "",
    assessment_type: "MARKS" as AssessmentType,
    max_marks: "100",
    passing_marks: "35",
    is_active: true,
  });

  const loadBase = async () => {
    const [yrList, roomList, tList] = await Promise.all([
      apiRequest<AcademicYear[]>("/academics/years"),
      apiRequest<Classroom[]>("/classrooms"),
      isAdmin ? apiRequest<User[]>("/users?role=TEACHER") : Promise.resolve([]),
    ]);
    setYears(yrList);
    setClassrooms(roomList);
    setTeachers(tList);

    const currentYear = yrList.find((y) => y.is_current) || yrList[0];
    const targetYearId = selectedYearId || currentYear?.id || 0;
    if (targetYearId && selectedYearId === 0) {
      setSelectedYearId(targetYearId);
    }
    if (roomList.length > 0 && subjectForm.classroom_id === 0) {
      const firstRoom = roomList[0];
      const isKg = KINDERGARTEN_LEVELS.has(firstRoom.program_level);
      setSubjectForm((prev) => ({
        ...prev,
        classroom_id: firstRoom.id,
        assessment_type: isKg ? "GRADE_SKILL" : "MARKS",
        max_marks: isKg ? "0" : "100",
        passing_marks: isKg ? "0" : "35",
      }));
    }
    if (targetYearId) {
      await loadYearData(targetYearId, showInactive);
    }
  };

  const loadYearData = async (yearId: number, includeInact = showInactive) => {
    if (!yearId) return;
    const [subList, patList, gradeList, schedList, queueList] = await Promise.all([
      apiRequest<Subject[]>(
        `/academics/subjects?academic_year_id=${yearId}&include_inactive=${includeInact}`
      ),
      apiRequest<ExamPattern[]>(
        `/academics/exam-patterns?academic_year_id=${yearId}&include_inactive=${includeInact}`
      ),
      apiRequest<GradingRule[]>(`/academics/grading-rules?academic_year_id=${yearId}`),
      apiRequest<ExamSchedule[]>(`/academics/schedules?academic_year_id=${yearId}`),
      isStaff
        ? apiRequest<MarkReviewBatch[]>(`/academics/marks/review-queue?academic_year_id=${yearId}`)
        : Promise.resolve([]),
    ]);
    setSubjects(subList);
    setPatterns(patList);
    setGradingRules(gradeList);
    setSchedules(schedList);
    setReviewQueue(queueList);
  };

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  useEffect(() => {
    loadBase();
  }, [user?.role]);

  useEffect(() => {
    if (selectedYearId) {
      loadYearData(selectedYearId, showInactive);
    }
  }, [selectedYearId, showInactive]);

  const handleClassroomPick = (roomId: number) => {
    const room = classrooms.find((r) => r.id === roomId);
    const isKg = room ? KINDERGARTEN_LEVELS.has(room.program_level) : false;
    setSubjectForm((prev) => ({
      ...prev,
      classroom_id: roomId,
      assessment_type: isKg ? "GRADE_SKILL" : "MARKS",
      max_marks: isKg ? "0" : "100",
      passing_marks: isKg ? "0" : "35",
    }));
  };

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const created = await apiRequest<AcademicYear>("/academics/years", {
        method: "POST",
        body: JSON.stringify(yearForm),
      });
      setShowYearForm(false);
      setNotice(`Academic Year ${created.name} created.`);
      await loadBase();
      setSelectedYearId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create academic year");
    }
  };

  const handleSetCurrentYear = async (yearId: number) => {
    setError("");
    setNotice("");
    try {
      const updated = await apiRequest<AcademicYear>(`/academics/years/${yearId}`, {
        method: "PATCH",
        body: JSON.stringify({ is_current: true }),
      });
      setNotice(`${updated.name} is now set as the Current Academic Year.`);
      await loadBase();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update academic year");
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiRequest<Subject>("/academics/subjects", {
        method: "POST",
        body: JSON.stringify({
          academic_year_id: selectedYearId,
          classroom_id: subjectForm.classroom_id,
          teacher_id: subjectForm.teacher_id ? Number(subjectForm.teacher_id) : null,
          name: subjectForm.name,
          code: subjectForm.code,
          assessment_type: subjectForm.assessment_type,
          max_marks:
            subjectForm.assessment_type === "MARKS" ? Number(subjectForm.max_marks || 100) : 0,
          passing_marks:
            subjectForm.assessment_type === "MARKS" ? Number(subjectForm.passing_marks || 35) : 0,
          is_active: true,
        }),
      });
      setSubjectForm((prev) => ({ ...prev, name: "", code: "" }));
      setShowSubjectForm(false);
      setNotice("Subject added to class curriculum.");
      await loadSubjects(selectedYearId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add subject");
    }
  };

  const handleSeedDefaults = async () => {
    if (!selectedYearId) return;
    setError("");
    setNotice("");
    try {
      const targetClassroom = classFilter !== "ALL" ? Number(classFilter) : null;
      const list = await apiRequest<Subject[]>("/academics/subjects/seed-defaults", {
        method: "POST",
        body: JSON.stringify({
          academic_year_id: selectedYearId,
          classroom_id: targetClassroom,
        }),
      });
      setNotice(
        `Loaded recommended age-appropriate subjects (${list.length} active entries for ${
          targetClassroom
            ? classrooms.find((c) => c.id === targetClassroom)?.program_level
            : "all standards"
        }).`
      );
      await loadSubjects(selectedYearId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to seed subjects");
    }
  };

  const openEditModal = (sub: Subject) => {
    setError("");
    setEditingSubject(sub);
    setEditForm({
      classroom_id: sub.classroom_id,
      teacher_id: sub.teacher_id ? String(sub.teacher_id) : "",
      name: sub.name,
      code: sub.code,
      assessment_type: sub.assessment_type,
      max_marks: String(sub.max_marks),
      passing_marks: String(sub.passing_marks),
      is_active: sub.is_active,
    });
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject) return;
    setError("");
    try {
      await apiRequest<Subject>(`/academics/subjects/${editingSubject.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          classroom_id: editForm.classroom_id,
          teacher_id: editForm.teacher_id ? Number(editForm.teacher_id) : null,
          clear_teacher: !editForm.teacher_id,
          name: editForm.name,
          code: editForm.code,
          assessment_type: editForm.assessment_type,
          max_marks: editForm.assessment_type === "MARKS" ? Number(editForm.max_marks || 100) : 0,
          passing_marks:
            editForm.assessment_type === "MARKS" ? Number(editForm.passing_marks || 35) : 0,
          is_active: editForm.is_active,
        }),
      });
      setEditingSubject(null);
      setNotice("Subject updated.");
      await loadSubjects(selectedYearId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update subject");
    }
  };

  const handleToggleActive = async (sub: Subject) => {
    setError("");
    try {
      await apiRequest<Subject>(`/academics/subjects/${sub.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !sub.is_active }),
      });
      await loadSubjects(selectedYearId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update subject status");
    }
  };

  const openPromoteModal = async () => {
    setError("");
    try {
      const childrenList = await apiRequest<Child[]>("/children?status_filter=ACTIVE");
      setPromoteStudentsList(childrenList);
      const fromRoom = classrooms[0]?.id || 0;
      const toRoom = classrooms[1]?.id || classrooms[0]?.id || 0;
      setPromoteForm({
        from_classroom_id: fromRoom,
        to_classroom_id: toRoom,
        child_ids: childrenList.filter((c) => c.classroom_id === fromRoom).map((c) => c.id),
        target_academic_year_id: "",
        set_target_year_current: false,
      });
      setShowPromoteModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load active students");
    }
  };

  const handlePromoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (promoteForm.child_ids.length === 0) {
      setError("Select at least one student to promote.");
      return;
    }
    try {
      const res = await apiRequest<StudentPromoteResult>("/academics/promote-students", {
        method: "POST",
        body: JSON.stringify({
          from_classroom_id: promoteForm.from_classroom_id,
          to_classroom_id: promoteForm.to_classroom_id,
          child_ids: promoteForm.child_ids,
          target_academic_year_id: promoteForm.target_academic_year_id
            ? Number(promoteForm.target_academic_year_id)
            : null,
          set_target_year_current: promoteForm.set_target_year_current,
        }),
      });
      setShowPromoteModal(false);
      setNotice(
        `Promoted ${res.promoted_count} student(s) to ${res.to_program_level}. Previous academic years' marks & scorecards remain safely preserved.`
      );
      await loadBase();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to promote students");
    }
  };

  const handleDeleteSubject = async (sub: Subject) => {
    setError("");
    try {
      await apiRequest<{ message: string }>(`/academics/subjects/${sub.id}`, {
        method: "DELETE",
      });
      setNotice(`Removed subject ${sub.name} (${sub.program_level}).`);
      await loadSubjects(selectedYearId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete subject");
    }
  };

  const loadSubjects = async (yearId: number) => loadYearData(yearId, showInactive);

  const selectedYear = years.find((y) => y.id === selectedYearId) || years[0];
  const filteredSubjects = subjects.filter((s) => {
    const matchesClass = classFilter === "ALL" || String(s.classroom_id) === classFilter;
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.teacher_name || "").toLowerCase().includes(searchQuery.toLowerCase());
    return matchesClass && matchesSearch;
  });

  const activeSubjectCount = subjects.filter((s) => s.is_active).length;
  const activePatternCount = patterns.filter((p) => p.is_active).length;
  const publishedCount = patterns.filter((p) => p.is_timetable_published).length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Academics & Examinations · Complete Module"
        title={
          isAdmin
            ? "Academic Foundation & Exam Setup"
            : user?.role === "TEACHER"
              ? "My Subjects, Exam Patterns & Timetable"
              : "Curriculum, Grading & Exam Timetable"
        }
        subtitle={
          isAdmin
            ? "Configure multi-year subjects, Kindergarten skill assessments, 1st–5th Std exam patterns, grading scales, and published timetables."
            : user?.role === "TEACHER"
              ? "View assigned subjects, active assessment patterns, grading scales, and published exam timetables."
              : "View active class subjects, grading criteria, and published exam timetables for your children."
        }
        actions={
          isAdmin ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openPromoteModal}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-500/80 border border-white/25 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500 transition"
              >
                <ArrowUpRight className="h-4 w-4 text-sky-200" />
                Promote Students
              </button>
              <button
                type="button"
                onClick={() => setShowYearForm((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
              >
                <CalendarRange className="h-4 w-4 text-sky-300" />
                {showYearForm ? "Close Year Form" : "+ New Academic Year"}
              </button>
              {subTab === "subjects" && (
                <>
                  <button
                    type="button"
                    onClick={handleSeedDefaults}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-600 border border-white/30 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                  >
                    <Sparkles className="h-4 w-4" />
                    Load Recommended Subjects
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSubjectForm((s) => !s)}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg hover:brightness-110 transition"
                  >
                    <Plus className="h-4 w-4" />
                    {showSubjectForm ? "Close" : "Add Subject"}
                  </button>
                </>
              )}
            </div>
          ) : undefined
        }
        stats={[
          { label: "Academic Year", value: selectedYear?.name || "2026-27", tone: "cyan" },
          { label: "Active Subjects", value: activeSubjectCount, tone: "emerald" },
          { label: "Exam Patterns", value: activePatternCount, tone: "amber" },
          { label: "Published Timetables", value: `${publishedCount} / ${patterns.length}`, tone: "cyan" },
        ]}
      />

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-300/70 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300/70 px-4 py-2.5 text-sm font-semibold text-emerald-900 flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Academic Year Selector Bar */}
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600">
            <GraduationCap className="h-4 w-4 text-blue-600" /> Academic Year:
          </span>
          {years.map((yr) => {
            const active = yr.id === selectedYearId;
            return (
              <div key={yr.id} className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedYearId(yr.id)}
                  className={`rounded-2xl px-3.5 py-1.5 text-xs font-bold transition ${
                    active ? "glass-btn-primary" : "glass-subcard text-slate-700 hover:bg-white"
                  }`}
                >
                  {yr.name}
                  {yr.is_current ? " · Current" : ""}
                </button>
                {isAdmin && !yr.is_current && (
                  <button
                    type="button"
                    onClick={() => handleSetCurrentYear(yr.id)}
                    title="Mark as Current Academic Year"
                    className="rounded-xl border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-50"
                  >
                    Set Current
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search subject, code, teacher..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="glass-input rounded-2xl pl-9 pr-3.5 py-1.5 text-sm"
            />
          </div>
          {isAdmin && (
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
              />
              Show Inactive
            </label>
          )}
        </div>
      </div>

      {/* Add Academic Year Form */}
      {isAdmin && showYearForm && (
        <form onSubmit={handleCreateYear} className="glass-panel rounded-3xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
          <input
            required
            placeholder="Year Name (e.g. 2027-28)"
            value={yearForm.name}
            onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          />
          <input
            type="date"
            required
            value={yearForm.start_date}
            onChange={(e) => setYearForm({ ...yearForm, start_date: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          />
          <input
            type="date"
            required
            value={yearForm.end_date}
            onChange={(e) => setYearForm({ ...yearForm, end_date: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 px-2">
            <input
              type="checkbox"
              checked={yearForm.is_current}
              onChange={(e) => setYearForm({ ...yearForm, is_current: e.target.checked })}
            />
            Set as Current Year
          </label>
          <button type="submit" className="glass-btn-primary rounded-2xl px-4 py-2 text-sm font-bold">
            Save Academic Year
          </button>
        </form>
      )}

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "subjects", label: "Class Subjects", icon: BookOpen, count: subjects.length },
            { id: "patterns", label: "Exam Patterns", icon: ClipboardList, count: patterns.length },
            { id: "grading", label: "Grading Criteria", icon: Award, count: gradingRules.length },
            { id: "timetable", label: "Exam Timetable", icon: CalendarClock, count: schedules.length },
            ...(isStaff
              ? [
                  {
                    id: "marks" as const,
                    label: isAdmin ? "Marks Entry & Approval" : "Marks Entry",
                    icon: ClipboardCheck,
                    count: reviewQueue.reduce((acc, b) => acc + b.submitted_count, 0),
                  },
                ]
              : []),
            {
              id: "scorecards" as const,
              label: isAdmin ? "Scorecards & Publish" : "Scorecards",
              icon: FileBadge2,
              count: patterns.filter((p) => p.is_result_published).length,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
                active ? "glass-btn-primary shadow-md" : "glass-panel text-slate-700 hover:bg-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] ${
                  active ? "bg-white/25 text-white" : "bg-slate-200/70 text-slate-700"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {subTab === "scorecards" && user && (
        <ScorecardsPanel
          role={user.role}
          selectedYearId={selectedYearId}
          selectedYearName={selectedYear?.name || "2026-27"}
          classrooms={classrooms}
          patterns={patterns}
          onRefreshParentData={() => loadYearData(selectedYearId, showInactive)}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {subTab === "marks" && isStaff && (
        <MarksEntryPanel
          isAdmin={isAdmin}
          selectedYearId={selectedYearId}
          selectedYearName={selectedYear?.name || "2026-27"}
          classrooms={classrooms}
          subjects={subjects}
          patterns={patterns}
          gradingRules={gradingRules}
          reviewQueue={reviewQueue}
          onRefreshQueue={() => loadYearData(selectedYearId, showInactive)}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {subTab === "patterns" && (
        <ExamPatternsSection
          isAdmin={isAdmin}
          selectedYearId={selectedYearId}
          selectedYearName={selectedYear?.name || "2026-27"}
          classrooms={classrooms}
          teachers={teachers}
          subjects={subjects}
          patterns={patterns}
          gradingRules={gradingRules}
          schedules={schedules}
          onRefresh={() => loadYearData(selectedYearId, showInactive)}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {subTab === "grading" && (
        <GradingCriteriaSection
          isAdmin={isAdmin}
          selectedYearId={selectedYearId}
          selectedYearName={selectedYear?.name || "2026-27"}
          classrooms={classrooms}
          teachers={teachers}
          subjects={subjects}
          patterns={patterns}
          gradingRules={gradingRules}
          schedules={schedules}
          onRefresh={() => loadYearData(selectedYearId, showInactive)}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {subTab === "timetable" && (
        <ExamTimetableSection
          isAdmin={isAdmin}
          selectedYearId={selectedYearId}
          selectedYearName={selectedYear?.name || "2026-27"}
          classrooms={classrooms}
          teachers={teachers}
          subjects={subjects}
          patterns={patterns}
          gradingRules={gradingRules}
          schedules={schedules}
          onRefresh={() => loadYearData(selectedYearId, showInactive)}
          onError={setError}
          onNotice={setNotice}
        />
      )}

      {subTab === "subjects" && (
        <>
      {/* Add Subject Form */}
      {isAdmin && showSubjectForm && (
        <form onSubmit={handleCreateSubject} className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-blue-600" />
            <h3 className="font-extrabold text-slate-900">
              Add Subject for {selectedYear?.name || "Current Year"}
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={subjectForm.classroom_id}
              onChange={(e) => handleClassroomPick(Number(e.target.value))}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.program_level} · {c.name}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Subject Name (e.g. English, Mathematics)"
              value={subjectForm.name}
              onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              placeholder="Subject Code (optional, e.g. ENG-1)"
              value={subjectForm.code}
              onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value.toUpperCase() })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <select
              value={subjectForm.teacher_id}
              onChange={(e) => setSubjectForm({ ...subjectForm, teacher_id: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="">Assign Teacher (Optional)</option>
              {teachers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.full_name}
                </option>
              ))}
            </select>
            <select
              value={subjectForm.assessment_type}
              onChange={(e) =>
                setSubjectForm({ ...subjectForm, assessment_type: e.target.value as AssessmentType })
              }
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="GRADE_SKILL">Skill / Grade Assessment (Kindergarten)</option>
              <option value="MARKS">Marks-Based Assessment (1st–5th Std)</option>
            </select>
            {subjectForm.assessment_type === "MARKS" && (
              <>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="Max Marks (e.g. 100)"
                  value={subjectForm.max_marks}
                  onChange={(e) => setSubjectForm({ ...subjectForm, max_marks: e.target.value })}
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Passing Marks (e.g. 35)"
                  value={subjectForm.passing_marks}
                  onChange={(e) => setSubjectForm({ ...subjectForm, passing_marks: e.target.value })}
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm"
                />
              </>
            )}
            <button type="submit" className="glass-btn-primary rounded-2xl px-4 py-2 text-sm font-bold">
              Save Subject
            </button>
          </div>
        </form>
      )}

      {/* Class Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setClassFilter("ALL")}
          className={`rounded-2xl px-3.5 py-1.5 text-xs font-bold transition ${
            classFilter === "ALL" ? "glass-btn-primary" : "glass-subcard text-slate-700 hover:bg-white"
          }`}
        >
          All Classes ({subjects.length})
        </button>
        {classrooms.map((c) => {
          const count = subjects.filter((s) => s.classroom_id === c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setClassFilter(String(c.id))}
              className={`rounded-2xl px-3.5 py-1.5 text-xs font-bold transition ${
                classFilter === String(c.id)
                  ? "glass-btn-primary"
                  : "glass-subcard text-slate-700 hover:bg-white"
              }`}
            >
              {c.program_level} ({count})
            </button>
          );
        })}
      </div>

      {/* Subjects Table */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/60 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
              <tr>
                <th className="px-5 py-3.5">Subject</th>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Class / Standard</th>
                <th className="px-5 py-3.5">Assessment Mode</th>
                <th className="px-5 py-3.5">Assigned Teacher</th>
                <th className="px-5 py-3.5">Status</th>
                {isAdmin && <th className="px-5 py-3.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/60">
              {filteredSubjects.map((sub) => (
                <tr key={sub.id} className="hover:bg-white/45 transition-colors">
                  <td className="px-5 py-3.5 font-bold text-slate-900">{sub.name}</td>
                  <td className="px-5 py-3.5 font-mono text-xs font-bold text-blue-800">{sub.code}</td>
                  <td className="px-5 py-3.5 text-xs font-semibold text-slate-700">
                    {sub.program_level} · {sub.classroom_name}
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    {sub.assessment_type === "GRADE_SKILL" ? (
                      <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 font-bold text-amber-900">
                        Skill &amp; Grade (KG)
                      </span>
                    ) : (
                      <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-bold text-blue-900">
                        Max {sub.max_marks} · Pass {sub.passing_marks}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-xs font-semibold text-slate-700">
                    {sub.teacher_name ? (
                      <span className="inline-flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                        {sub.teacher_name}
                      </span>
                    ) : (
                      <span className="text-slate-400">Unassigned</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge value={sub.is_active ? "ACTIVE" : "INACTIVE"} />
                  </td>
                  {isAdmin && (
                    <td className="px-5 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(sub)}
                        className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-bold text-blue-800 hover:bg-blue-100"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(sub)}
                        className="inline-flex items-center gap-1 rounded-xl bg-white/80 border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-white"
                      >
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        {sub.is_active ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubject(sub)}
                        className="inline-flex items-center gap-1 rounded-xl bg-rose-500/15 border border-rose-300 px-2.5 py-1 text-xs font-bold text-rose-800 hover:bg-rose-500/25"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {filteredSubjects.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-5 py-8 text-center text-sm text-slate-500">
                    No subjects configured for this view yet.
                    {isAdmin &&
                      " Click 'Load Recommended Subjects' to populate Playgroup–UKG and 1st–5th Std curriculum, or click '+ Add Subject'."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Subject Modal */}
      {isAdmin && editingSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleEditSave}
            className="glass-panel bg-white/95 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-lg">
                Edit Subject: {editingSubject.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject Name</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject Code</label>
                <input
                  required
                  value={editForm.code}
                  onChange={(e) => setEditForm({ ...editForm, code: e.target.value.toUpperCase() })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Class / Standard</label>
                <select
                  value={editForm.classroom_id}
                  onChange={(e) => setEditForm({ ...editForm, classroom_id: Number(e.target.value) })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                >
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.program_level} · {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Assigned Teacher</label>
                <select
                  value={editForm.teacher_id}
                  onChange={(e) => setEditForm({ ...editForm, teacher_id: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Assessment Mode</label>
                <select
                  value={editForm.assessment_type}
                  onChange={(e) =>
                    setEditForm({ ...editForm, assessment_type: e.target.value as AssessmentType })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                >
                  <option value="GRADE_SKILL">Skill / Grade Assessment (Kindergarten)</option>
                  <option value="MARKS">Marks-Based Assessment (1st–5th Std)</option>
                </select>
              </div>
              {editForm.assessment_type === "MARKS" && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Max Marks</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={editForm.max_marks}
                      onChange={(e) => setEditForm({ ...editForm, max_marks: e.target.value })}
                      className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Passing Marks</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={editForm.passing_marks}
                      onChange={(e) => setEditForm({ ...editForm, passing_marks: e.target.value })}
                      className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Save Subject
              </button>
            </div>
          </form>
        </div>
      )}
        </>
      )}
      {/* Student Promotion Modal (ADMIN) */}
      {isAdmin && showPromoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handlePromoteSubmit}
            className="glass-panel bg-white/95 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg">Promote Students</h3>
                <p className="text-xs text-slate-600">
                  Moves selected students to the next class while preserving all historical scorecards.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPromoteModal(false)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">From Class</label>
                <select
                  value={promoteForm.from_classroom_id}
                  onChange={(e) => {
                    const fromId = Number(e.target.value);
                    setPromoteForm((prev) => ({
                      ...prev,
                      from_classroom_id: fromId,
                      child_ids: promoteStudentsList
                        .filter((c) => c.classroom_id === fromId)
                        .map((c) => c.id),
                    }));
                  }}
                  className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
                >
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.program_level} · {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Promote To Class</label>
                <select
                  value={promoteForm.to_classroom_id}
                  onChange={(e) =>
                    setPromoteForm({ ...promoteForm, to_classroom_id: Number(e.target.value) })
                  }
                  className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
                >
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.program_level} · {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 max-h-48 overflow-y-auto space-y-1.5">
              {promoteStudentsList
                .filter((s) => s.classroom_id === promoteForm.from_classroom_id)
                .map((s) => {
                  const checked = promoteForm.child_ids.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setPromoteForm((prev) => ({
                            ...prev,
                            child_ids: checked
                              ? prev.child_ids.filter((id) => id !== s.id)
                              : [...prev.child_ids, s.id],
                          }))
                        }
                      />
                      <span>
                        {s.first_name} {s.last_name}
                      </span>
                    </label>
                  );
                })}
              {promoteStudentsList.filter((s) => s.classroom_id === promoteForm.from_classroom_id)
                .length === 0 && (
                <p className="text-xs text-slate-500">No active students in this class.</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs items-center">
              <select
                value={promoteForm.target_academic_year_id}
                onChange={(e) =>
                  setPromoteForm({ ...promoteForm, target_academic_year_id: e.target.value })
                }
                className="glass-input rounded-2xl px-3 py-2 text-xs"
              >
                <option value="">Keep Current Academic Year</option>
                {years.map((y) => (
                  <option key={y.id} value={String(y.id)}>
                    Target Year: {y.name}
                  </option>
                ))}
              </select>
              {promoteForm.target_academic_year_id && (
                <label className="inline-flex items-center gap-2 font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={promoteForm.set_target_year_current}
                    onChange={(e) =>
                      setPromoteForm({
                        ...promoteForm,
                        set_target_year_current: e.target.checked,
                      })
                    }
                  />
                  Switch as Current Year
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPromoteModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Promote Selected Students
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
