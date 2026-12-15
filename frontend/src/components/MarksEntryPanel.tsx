import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { StatusBadge } from "./StatusBadge";
import type {
  Classroom,
  ExamPattern,
  GradingRule,
  MarkAttendanceStatus,
  MarkReviewBatch,
  MarkSheet,
  StudentMarkEntry,
  Subject,
} from "../types";

interface MarksEntryPanelProps {
  isAdmin: boolean;
  selectedYearId: number;
  selectedYearName: string;
  classrooms: Classroom[];
  subjects: Subject[];
  patterns: ExamPattern[];
  gradingRules: GradingRule[];
  reviewQueue: MarkReviewBatch[];
  onRefreshQueue: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

interface DraftRowState {
  child_id: number;
  attendance_status: MarkAttendanceStatus;
  marks_input: string;
  skill_grade: string;
  skill_ratings: Record<string, string>;
  teacher_remarks: string;
}

const DEFAULT_KG_GRADES = ["Excellent", "Very Good", "Good", "Needs Improvement"];

export const MarksEntryPanel: React.FC<MarksEntryPanelProps> = ({
  isAdmin,
  selectedYearId,
  selectedYearName,
  classrooms,
  subjects,
  patterns,
  gradingRules,
  reviewQueue,
  onRefreshQueue,
  onError,
  onNotice,
}) => {
  const [selectedRoomId, setSelectedRoomId] = useState<number>(0);
  const [selectedPatternId, setSelectedPatternId] = useState<number>(0);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(0);

  const [sheet, setSheet] = useState<MarkSheet | null>(null);
  const [drafts, setDrafts] = useState<Record<number, DraftRowState>>({});
  const [expandedSkillsChild, setExpandedSkillsChild] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [rejectTargetIds, setRejectTargetIds] = useState<number[] | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const activeRooms = classrooms.filter((c) => {
    const hasSub = subjects.some((s) => s.classroom_id === c.id && s.is_active);
    const hasPat = patterns.some((p) => p.classroom_id === c.id && p.is_active);
    return isAdmin ? true : hasSub || hasPat;
  });

  const effectiveRoomId =
    activeRooms.find((r) => r.id === selectedRoomId)?.id || activeRooms[0]?.id || 0;

  const roomPatterns = patterns.filter(
    (p) => p.classroom_id === effectiveRoomId && p.is_active
  );
  const effectivePatternId =
    roomPatterns.find((p) => p.id === selectedPatternId)?.id || roomPatterns[0]?.id || 0;

  const roomSubjects = subjects.filter(
    (s) => s.classroom_id === effectiveRoomId && s.is_active
  );
  const effectiveSubjectId =
    roomSubjects.find((s) => s.id === selectedSubjectId)?.id || roomSubjects[0]?.id || 0;

  const kgGrades = gradingRules
    .filter((g) => g.applies_to === "KINDERGARTEN")
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((g) => g.grade_label);
  const kgGradeOptions = kgGrades.length > 0 ? kgGrades : DEFAULT_KG_GRADES;

  const primaryRules = gradingRules
    .filter((g) => g.applies_to === "PRIMARY")
    .sort((a, b) => a.sort_order - b.sort_order);

  const previewGrade = (marksStr: string, maxMarks: number, att: MarkAttendanceStatus): string => {
    if (att !== "PRESENT") return att;
    const val = Number(marksStr);
    if (!marksStr || Number.isNaN(val) || maxMarks <= 0) return "—";
    const pct = Math.round((val / maxMarks) * 100);
    const matched = primaryRules.find((r) => pct >= r.min_percentage && pct <= r.max_percentage);
    return matched ? `${pct}% · ${matched.grade_label}` : `${pct}%`;
  };

  const loadSheet = async (yearId: number, patId: number, subId: number) => {
    if (!yearId || !patId || !subId) {
      setSheet(null);
      return;
    }
    try {
      const data = await apiRequest<MarkSheet>(
        `/academics/marks/sheet?academic_year_id=${yearId}&exam_pattern_id=${patId}&subject_id=${subId}`
      );
      setSheet(data);
      const nextDrafts: Record<number, DraftRowState> = {};
      for (const r of data.rows) {
        nextDrafts[r.child_id] = {
          child_id: r.child_id,
          attendance_status: r.attendance_status,
          marks_input: r.marks_obtained !== null ? String(r.marks_obtained) : "",
          skill_grade: r.skill_grade || "",
          skill_ratings: r.skill_ratings || {},
          teacher_remarks: r.teacher_remarks || "",
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setSheet(null);
      onError(err instanceof Error ? err.message : "Failed to load marks sheet");
    }
  };

  useEffect(() => {
    if (selectedYearId && effectivePatternId && effectiveSubjectId) {
      loadSheet(selectedYearId, effectivePatternId, effectiveSubjectId);
    } else {
      setSheet(null);
    }
  }, [selectedYearId, effectivePatternId, effectiveSubjectId]);

  const isRowLockedForCaller = (row: StudentMarkEntry): boolean => {
    if (row.status === "PUBLISHED") return true;
    if (!isAdmin && (row.status === "SUBMITTED" || row.status === "APPROVED")) return true;
    return false;
  };

  const updateDraft = (childId: number, patch: Partial<DraftRowState>) => {
    setDrafts((prev) => ({
      ...prev,
      [childId]: {
        ...(prev[childId] || {
          child_id: childId,
          attendance_status: "PRESENT",
          marks_input: "",
          skill_grade: "",
          skill_ratings: {},
          teacher_remarks: "",
        }),
        ...patch,
      },
    }));
  };

  const handleBulkSave = async (action: "DRAFT" | "SUBMIT" | "APPROVE") => {
    if (!sheet) return;
    onError("");
    onNotice("");

    const editableRows = sheet.rows.filter((r) => !isRowLockedForCaller(r));
    if (editableRows.length === 0) {
      onError("No editable student entries found in the current view.");
      return;
    }

    const entries = [];
    for (const row of editableRows) {
      const d = drafts[row.child_id];
      if (!d) continue;
      if (d.attendance_status === "PRESENT") {
        if (sheet.assessment_type === "MARKS") {
          if (d.marks_input.trim() === "") {
            onError(`Enter marks or select AB / NA for ${row.child_name}.`);
            return;
          }
          const num = Number(d.marks_input);
          if (Number.isNaN(num) || num < 0 || num > sheet.max_marks) {
            onError(
              `Marks for ${row.child_name} must be between 0 and ${sheet.max_marks}.`
            );
            return;
          }
          entries.push({
            child_id: row.child_id,
            attendance_status: d.attendance_status,
            marks_obtained: num,
            skill_grade: "",
            skill_ratings: {},
            teacher_remarks: d.teacher_remarks,
          });
        } else {
          if (!d.skill_grade.trim()) {
            onError(`Select a skill grade or AB / NA for ${row.child_name}.`);
            return;
          }
          entries.push({
            child_id: row.child_id,
            attendance_status: d.attendance_status,
            marks_obtained: null,
            skill_grade: d.skill_grade,
            skill_ratings: d.skill_ratings,
            teacher_remarks: d.teacher_remarks,
          });
        }
      } else {
        entries.push({
          child_id: row.child_id,
          attendance_status: d.attendance_status,
          marks_obtained: null,
          skill_grade: "",
          skill_ratings: {},
          teacher_remarks: d.teacher_remarks,
        });
      }
    }

    setSaving(true);
    try {
      await apiRequest("/academics/marks/bulk", {
        method: "POST",
        body: JSON.stringify({
          academic_year_id: selectedYearId,
          exam_pattern_id: sheet.exam_pattern_id,
          subject_id: sheet.subject_id,
          action,
          entries,
        }),
      });
      const verb =
        action === "APPROVE"
          ? "saved & approved"
          : action === "SUBMIT"
            ? "submitted for Admin/Principal approval"
            : "saved as draft";
      onNotice(`Marks for ${sheet.subject_name} (${sheet.program_level}) ${verb}.`);
      await Promise.all([
        loadSheet(selectedYearId, sheet.exam_pattern_id, sheet.subject_id),
        onRefreshQueue(),
      ]);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save marks");
    } finally {
      setSaving(false);
    }
  };

  const handleReviewMarks = async (markIds: number[], decision: "APPROVED" | "REJECTED", note = "") => {
    if (markIds.length === 0) return;
    onError("");
    onNotice("");
    try {
      await apiRequest("/academics/marks/review", {
        method: "POST",
        body: JSON.stringify({
          mark_ids: markIds,
          decision,
          review_note: note,
        }),
      });
      setRejectTargetIds(null);
      setRejectNote("");
      onNotice(
        decision === "APPROVED"
          ? `Approved ${markIds.length} mark entry(ies). Ready for Phase 4 scorecards.`
          : `Returned ${markIds.length} mark entry(ies) to teacher for correction.`
      );
      await Promise.all([
        sheet ? loadSheet(selectedYearId, sheet.exam_pattern_id, sheet.subject_id) : Promise.resolve(),
        onRefreshQueue(),
      ]);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to review marks");
    }
  };

  const handleBatchClick = (b: MarkReviewBatch) => {
    setSelectedRoomId(b.classroom_id);
    setSelectedPatternId(b.exam_pattern_id);
    setSelectedSubjectId(b.subject_id);
  };

  const submittedIdsOnSheet =
    sheet?.rows.filter((r) => r.id !== null && r.status === "SUBMITTED").map((r) => r.id as number) ||
    [];

  return (
    <div className="space-y-5">
      {/* Submission & Approval Queue Summary */}
      <div className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-blue-600" />
              {isAdmin ? "Admin / Principal Approval Queue" : "My Marks Submissions & Status"} ·{" "}
              {selectedYearName}
            </h3>
            <p className="text-xs text-slate-600">
              {isAdmin
                ? "Review teacher-submitted marks, approve for report cards, or reject with correction notes."
                : "Track Draft, Submitted, Approved, and Rejected mark sheets across your assigned subjects."}
            </p>
          </div>
        </div>

        {reviewQueue.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {reviewQueue.map((batch) => {
              const isSelected =
                sheet?.exam_pattern_id === batch.exam_pattern_id &&
                sheet?.subject_id === batch.subject_id;
              return (
                <div
                  key={`${batch.exam_pattern_id}-${batch.subject_id}`}
                  className={`rounded-2xl border p-3.5 transition ${
                    isSelected
                      ? "bg-blue-50/90 border-blue-400 shadow-sm"
                      : "bg-white/75 border-white/90 hover:bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleBatchClick(batch)}
                      className="text-left flex-1"
                    >
                      <p className="text-[11px] font-bold text-blue-800">
                        {batch.program_level} · {batch.exam_pattern_name}
                      </p>
                      <p className="font-extrabold text-slate-900 text-sm">
                        {batch.subject_name}{" "}
                        <span className="font-mono text-[11px] text-slate-500">
                          ({batch.subject_code})
                        </span>
                      </p>
                    </button>
                    <span className="text-[11px] font-bold text-slate-600">
                      {batch.entered_count}/{batch.total_students}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                    {batch.draft_count > 0 && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
                        {batch.draft_count} Draft
                      </span>
                    )}
                    {batch.submitted_count > 0 && (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-900">
                        {batch.submitted_count} Submitted
                      </span>
                    )}
                    {batch.approved_count > 0 && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">
                        {batch.approved_count} Approved
                      </span>
                    )}
                    {batch.rejected_count > 0 && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-rose-800">
                        {batch.rejected_count} Rejected
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500 truncate">
                      {batch.entered_by_names.length > 0
                        ? `By ${batch.entered_by_names.join(", ")}`
                        : "Ready"}
                    </span>
                    {isAdmin && batch.submitted_mark_ids.length > 0 && (
                      <div className="flex gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReviewMarks(batch.submitted_mark_ids, "APPROVED")}
                          className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectTargetIds(batch.submitted_mark_ids);
                            setRejectNote("");
                          }}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 py-2">
            No marks entered yet for {selectedYearName}. Select a Class, Exam Pattern, and Subject below to begin.
          </p>
        )}
      </div>

      {/* Selector Bar */}
      <div className="glass-panel rounded-3xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            1. Class / Standard
          </label>
          <select
            value={effectiveRoomId}
            onChange={(e) => {
              setSelectedRoomId(Number(e.target.value));
              setSelectedPatternId(0);
              setSelectedSubjectId(0);
            }}
            className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
          >
            {activeRooms.length === 0 && <option value={0}>No assigned classes</option>}
            {activeRooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.program_level} · {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            2. Examination Pattern
          </label>
          <select
            value={effectivePatternId}
            onChange={(e) => setSelectedPatternId(Number(e.target.value))}
            className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
          >
            {roomPatterns.length === 0 && <option value={0}>No exam patterns in class</option>}
            {roomPatterns.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.assessment_type === "GRADE_SKILL" ? "KG Skill Grades" : `Max ${p.default_max_marks}`})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            3. Subject
          </label>
          <select
            value={effectiveSubjectId}
            onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
            className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
          >
            {roomSubjects.length === 0 && <option value={0}>No active subjects in class</option>}
            {roomSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Marks / Skill Entry Table */}
      {sheet ? (
        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="px-5 py-4 bg-white/60 border-b border-white/80 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-extrabold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-blue-600" />
                {sheet.program_level} · {sheet.subject_name} — {sheet.exam_pattern_name}
              </h4>
              <div className="mt-1 flex flex-wrap gap-2 text-xs font-bold">
                {sheet.assessment_type === "GRADE_SKILL" ? (
                  <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-amber-900">
                    Kindergarten Skill &amp; Activity Assessment
                  </span>
                ) : (
                  <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-blue-900">
                    Max Marks: {sheet.max_marks} · Passing Marks: {sheet.passing_marks}
                  </span>
                )}
                <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-slate-700">
                  {sheet.rows.length} Active Students
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving || sheet.rows.length === 0}
                onClick={() => handleBulkSave("DRAFT")}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-blue-600" />
                Save Draft
              </button>
              {!isAdmin && (
                <button
                  type="button"
                  disabled={saving || sheet.rows.length === 0}
                  onClick={() => handleBulkSave("SUBMIT")}
                  className="glass-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  Submit for Approval
                </button>
              )}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    disabled={saving || sheet.rows.length === 0}
                    onClick={() => handleBulkSave("APPROVE")}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow hover:brightness-110 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Save &amp; Approve
                  </button>
                  {submittedIdsOnSheet.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRejectTargetIds(submittedIdsOnSheet);
                        setRejectNote("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject Submitted
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/45 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Presence</th>
                  <th className="px-4 py-3">
                    {sheet.assessment_type === "GRADE_SKILL" ? "Skill Grade" : `Marks (/${sheet.max_marks})`}
                  </th>
                  <th className="px-4 py-3">Result / Grade</th>
                  <th className="px-4 py-3">Teacher Remarks</th>
                  <th className="px-4 py-3">Workflow Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/60">
                {sheet.rows.map((row) => {
                  const d = drafts[row.child_id] || {
                    child_id: row.child_id,
                    attendance_status: row.attendance_status,
                    marks_input: row.marks_obtained !== null ? String(row.marks_obtained) : "",
                    skill_grade: row.skill_grade || "",
                    skill_ratings: row.skill_ratings || {},
                    teacher_remarks: row.teacher_remarks || "",
                  };
                  const locked = isRowLockedForCaller(row);
                  const isPresent = d.attendance_status === "PRESENT";
                  const numVal = Number(d.marks_input);
                  const invalidNum =
                    sheet.assessment_type === "MARKS" &&
                    isPresent &&
                    d.marks_input !== "" &&
                    (Number.isNaN(numVal) || numVal < 0 || numVal > sheet.max_marks);

                  return (
                    <React.Fragment key={row.child_id}>
                      <tr className="hover:bg-white/40">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{row.child_name}</p>
                          <p className="font-mono text-[11px] text-slate-500">{row.admission_no}</p>
                        </td>

                        <td className="px-4 py-3">
                          <select
                            disabled={locked}
                            value={d.attendance_status}
                            onChange={(e) =>
                              updateDraft(row.child_id, {
                                attendance_status: e.target.value as MarkAttendanceStatus,
                              })
                            }
                            className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold disabled:opacity-60"
                          >
                            <option value="PRESENT">Present</option>
                            <option value="AB">AB (Absent)</option>
                            <option value="NA">NA (Exempt)</option>
                          </select>
                        </td>

                        <td className="px-4 py-3">
                          {!isPresent ? (
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                              Marked {d.attendance_status}
                            </span>
                          ) : sheet.assessment_type === "MARKS" ? (
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={sheet.max_marks}
                              disabled={locked}
                              placeholder={`0 – ${sheet.max_marks}`}
                              value={d.marks_input}
                              onChange={(e) =>
                                updateDraft(row.child_id, { marks_input: e.target.value })
                              }
                              className={`glass-input w-28 rounded-xl px-3 py-1.5 text-sm font-bold disabled:opacity-60 ${
                                invalidNum ? "border-rose-500 ring-2 ring-rose-300" : ""
                              }`}
                            />
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                disabled={locked}
                                value={d.skill_grade}
                                onChange={(e) =>
                                  updateDraft(row.child_id, { skill_grade: e.target.value })
                                }
                                className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold disabled:opacity-60"
                              >
                                <option value="">Select Grade</option>
                                {kgGradeOptions.map((g) => (
                                  <option key={g} value={g}>
                                    {g}
                                  </option>
                                ))}
                              </select>
                              {sheet.skill_categories.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedSkillsChild((prev) =>
                                      prev === row.child_id ? null : row.child_id
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200 px-2 py-1 text-[11px] font-bold text-amber-900"
                                >
                                  <Sparkles className="h-3 w-3" />
                                  Skills ({Object.keys(d.skill_ratings || {}).length})
                                </button>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 text-xs font-bold">
                          {sheet.assessment_type === "MARKS" ? (
                            <span
                              className={`rounded-full px-2.5 py-0.5 ${
                                !isPresent
                                  ? "bg-slate-100 text-slate-600"
                                  : invalidNum
                                    ? "bg-rose-100 text-rose-800"
                                    : d.marks_input !== "" && Number(d.marks_input) < sheet.passing_marks
                                      ? "bg-amber-100 text-amber-900"
                                      : "bg-emerald-50 text-emerald-800"
                              }`}
                            >
                              {invalidNum
                                ? `Exceeds ${sheet.max_marks}`
                                : previewGrade(d.marks_input, sheet.max_marks, d.attendance_status)}
                            </span>
                          ) : (
                            <span className="text-slate-700">{isPresent ? d.skill_grade || "—" : d.attendance_status}</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <input
                            type="text"
                            disabled={locked}
                            placeholder="Optional remarks..."
                            value={d.teacher_remarks}
                            onChange={(e) =>
                              updateDraft(row.child_id, { teacher_remarks: e.target.value })
                            }
                            className="glass-input w-full min-w-[160px] rounded-xl px-3 py-1.5 text-xs disabled:opacity-60"
                          />
                        </td>

                        <td className="px-4 py-3 space-y-1">
                          <StatusBadge value={row.status} />
                          {row.review_note && (
                            <p className="text-[11px] text-rose-700 font-semibold flex items-center gap-1">
                              <ShieldAlert className="h-3 w-3 shrink-0" />
                              {row.review_note}
                            </p>
                          )}
                          {row.updated_by_name && (
                            <p className="text-[10px] text-slate-500">
                              Updated by {row.updated_by_name}
                            </p>
                          )}
                        </td>
                      </tr>

                      {expandedSkillsChild === row.child_id &&
                        sheet.assessment_type === "GRADE_SKILL" &&
                        isPresent && (
                          <tr className="bg-amber-50/60">
                            <td colSpan={6} className="px-5 py-3">
                              <p className="text-[11px] font-extrabold text-amber-950 mb-2">
                                Developmental Skill Ratings · {row.child_name}
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {sheet.skill_categories.map((cat) => (
                                  <div
                                    key={cat}
                                    className="flex items-center justify-between gap-2 rounded-xl bg-white/85 border border-amber-200 px-3 py-1.5"
                                  >
                                    <span className="text-xs font-semibold text-slate-800">{cat}</span>
                                    <select
                                      disabled={locked}
                                      value={d.skill_ratings?.[cat] || ""}
                                      onChange={(e) =>
                                        updateDraft(row.child_id, {
                                          skill_ratings: {
                                            ...(d.skill_ratings || {}),
                                            [cat]: e.target.value,
                                          },
                                        })
                                      }
                                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold"
                                    >
                                      <option value="">—</option>
                                      {kgGradeOptions.map((g) => (
                                        <option key={g} value={g}>
                                          {g}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                    </React.Fragment>
                  );
                })}
                {sheet.rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                      No active students enrolled in {sheet.program_level} yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-500">
          Select an active Class, Exam Pattern, and Subject above to enter or review marks.
          {isAdmin &&
            " If none appear, configure Subjects (Phase 1) and Exam Patterns (Phase 2) first."}
        </div>
      )}

      {/* Reject Reason Modal */}
      {isAdmin && rejectTargetIds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleReviewMarks(rejectTargetIds, "REJECTED", rejectNote);
            }}
            className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">Return Marks for Correction</h3>
              <button
                type="button"
                onClick={() => setRejectTargetIds(null)}
                className="rounded-full p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Enter a brief instruction explaining what needs correction so the teacher can update and resubmit.
            </p>
            <textarea
              required
              rows={3}
              placeholder="e.g. Please re-verify Roll No. 3 marks against answer sheet."
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTargetIds(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
