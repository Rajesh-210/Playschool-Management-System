import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Award,
  BarChart3,
  BellRing,
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Lock,
  MessageSquarePlus,
  Printer,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { SCHOOL_INFO } from "../constants/school";
import { StatusBadge } from "./StatusBadge";
import type {
  ClassScorecardOverview,
  Classroom,
  ExamPattern,
  StudentScorecard,
} from "../types";

interface ScorecardsPanelProps {
  role: "ADMIN" | "TEACHER" | "PARENT";
  selectedYearId: number;
  selectedYearName: string;
  classrooms: Classroom[];
  patterns: ExamPattern[];
  onRefreshParentData: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

export const ScorecardsPanel: React.FC<ScorecardsPanelProps> = ({
  role,
  selectedYearId,
  selectedYearName,
  classrooms,
  patterns,
  onRefreshParentData,
  onError,
  onNotice,
}) => {
  const isAdmin = role === "ADMIN";
  const isParent = role === "PARENT";

  const [selectedRoomId, setSelectedRoomId] = useState<number>(0);
  const [selectedPatternId, setSelectedPatternId] = useState<number>(0);
  const [overview, setOverview] = useState<ClassScorecardOverview | null>(null);
  const [parentCards, setParentCards] = useState<StudentScorecard[]>([]);
  const [parentAllYears, setParentAllYears] = useState<boolean>(true);
  const [selectedChildId, setSelectedChildId] = useState<number>(0);

  const [activeScorecard, setActiveScorecard] = useState<StudentScorecard | null>(null);
  const [remarksTarget, setRemarksTarget] = useState<StudentScorecard | null>(null);
  const [remarksForm, setRemarksForm] = useState({
    class_teacher_remarks: "",
    principal_remarks: "",
  });

  const activeRooms = classrooms.filter(
    (c) => isAdmin || patterns.some((p) => p.classroom_id === c.id && p.is_active)
  );
  const effectiveRoomId =
    activeRooms.find((r) => r.id === selectedRoomId)?.id || activeRooms[0]?.id || 0;
  const roomPatterns = patterns.filter(
    (p) => p.classroom_id === effectiveRoomId && p.is_active
  );
  const effectivePatternId =
    roomPatterns.find((p) => p.id === selectedPatternId)?.id || roomPatterns[0]?.id || 0;

  const loadStaffOverview = async (yearId: number, patId: number) => {
    if (!yearId || !patId) {
      setOverview(null);
      return;
    }
    try {
      const data = await apiRequest<ClassScorecardOverview>(
        `/academics/scorecards/class?academic_year_id=${yearId}&exam_pattern_id=${patId}`
      );
      setOverview(data);
    } catch (err) {
      setOverview(null);
      onError(err instanceof Error ? err.message : "Failed to load class scorecards");
    }
  };

  const loadParentScorecards = async (yearId: number, allYears = parentAllYears) => {
    try {
      const qs = !allYears && yearId ? `?academic_year_id=${yearId}` : "";
      const data = await apiRequest<StudentScorecard[]>(`/academics/scorecards/my-children${qs}`);
      setParentCards(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to load published scorecards");
    }
  };

  useEffect(() => {
    if (activeScorecard) {
      document.body.classList.add("has-printable-modal");
    } else {
      document.body.classList.remove("has-printable-modal");
    }
    return () => document.body.classList.remove("has-printable-modal");
  }, [activeScorecard]);

  useEffect(() => {
    if (!selectedYearId) return;
    if (isParent) {
      loadParentScorecards(selectedYearId, parentAllYears);
    } else if (effectivePatternId) {
      loadStaffOverview(selectedYearId, effectivePatternId);
    } else {
      setOverview(null);
    }
  }, [role, selectedYearId, effectivePatternId, parentAllYears]);

  const handlePublishResults = async (publish: boolean) => {
    if (!overview) return;
    onError("");
    onNotice("");
    try {
      const updated = await apiRequest<ClassScorecardOverview>("/academics/scorecards/publish", {
        method: "POST",
        body: JSON.stringify({
          academic_year_id: selectedYearId,
          exam_pattern_id: overview.exam_pattern_id,
          published: publish,
          allow_partial: false,
        }),
      });
      setOverview(updated);
      onNotice(
        updated.is_result_published
          ? `Results published for ${updated.program_level} (${updated.exam_pattern_name}). Parents can now view & download scorecards.`
          : `Results unpublished for ${updated.exam_pattern_name}.`
      );
      await onRefreshParentData();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update result publication status");
    }
  };

  const openRemarksModal = (sc: StudentScorecard) => {
    onError("");
    setRemarksTarget(sc);
    setRemarksForm({
      class_teacher_remarks: sc.class_teacher_remarks || "",
      principal_remarks: sc.principal_remarks || "",
    });
  };

  const handleSaveRemarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remarksTarget) return;
    onError("");
    try {
      await apiRequest<StudentScorecard>("/academics/scorecards/remarks", {
        method: "PUT",
        body: JSON.stringify({
          academic_year_id: remarksTarget.academic_year_id,
          exam_pattern_id: remarksTarget.exam_pattern_id,
          child_id: remarksTarget.child_id,
          class_teacher_remarks: remarksForm.class_teacher_remarks,
          ...(isAdmin ? { principal_remarks: remarksForm.principal_remarks } : {}),
        }),
      });
      setRemarksTarget(null);
      onNotice(`Saved report card remarks for ${remarksTarget.child_name}.`);
      await loadStaffOverview(selectedYearId, effectivePatternId);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save remarks");
    }
  };

  // Unique children list for Parent selector
  const parentChildrenOptions = Array.from(
    new Map(parentCards.map((c) => [c.child_id, { id: c.child_id, name: c.child_name, cls: c.program_level }])).values()
  );
  const visibleParentCards =
    selectedChildId === 0
      ? parentCards
      : parentCards.filter((c) => c.child_id === selectedChildId);

  return (
    <div className="space-y-5">
      {/* PARENT VIEW: Published Scorecards Only */}
      {isParent ? (
        <div className="space-y-4">
          {parentCards.length > 0 && (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300/70 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-950 flex items-center gap-2.5">
              <BellRing className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>
                {parentCards.length} published exam scorecard(s) ready for {selectedYearName}. Click
                &ldquo;View / Print PDF&rdquo; to view or save a school-branded report card.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {parentChildrenOptions.length > 1 ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedChildId(0)}
                  className={`rounded-2xl px-3.5 py-1.5 text-xs font-bold ${
                    selectedChildId === 0 ? "glass-btn-primary" : "glass-subcard text-slate-700"
                  }`}
                >
                  All Children ({parentCards.length})
                </button>
                {parentChildrenOptions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedChildId(c.id)}
                    className={`rounded-2xl px-3.5 py-1.5 text-xs font-bold ${
                      selectedChildId === c.id ? "glass-btn-primary" : "glass-subcard text-slate-700"
                    }`}
                  >
                    {c.name} ({c.cls})
                  </button>
                ))}
              </div>
            ) : (
              <div />
            )}

            <div className="inline-flex rounded-2xl bg-white/80 border border-slate-200 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setParentAllYears(true)}
                className={`rounded-xl px-3 py-1 transition ${
                  parentAllYears ? "bg-blue-600 text-white shadow-xs" : "text-slate-600"
                }`}
              >
                All Years (Incl. Historical)
              </button>
              <button
                type="button"
                onClick={() => setParentAllYears(false)}
                className={`rounded-xl px-3 py-1 transition ${
                  !parentAllYears ? "bg-blue-600 text-white shadow-xs" : "text-slate-600"
                }`}
              >
                {selectedYearName} Only
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleParentCards.map((sc) => (
              <div
                key={`${sc.exam_pattern_id}-${sc.child_id}`}
                className="glass-panel rounded-3xl p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-extrabold text-blue-800">
                        {sc.program_level} · {sc.academic_year_name}
                      </span>
                      <h4 className="font-extrabold text-slate-900 mt-1">{sc.child_name}</h4>
                      <p className="text-xs font-semibold text-slate-600">{sc.exam_pattern_name}</p>
                    </div>
                    <StatusBadge value="PUBLISHED" />
                  </div>

                  {sc.assessment_type === "MARKS" ? (
                    <div className="rounded-2xl bg-white/75 border border-white p-3 flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold text-slate-500">Total Score</p>
                        <p className="text-lg font-black text-slate-900">
                          {sc.total_marks_obtained} / {sc.total_max_marks}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-black text-blue-800">
                          {sc.overall_percentage ?? 0}%
                        </p>
                        <p className="text-xs font-extrabold text-emerald-700">
                          Grade {sc.overall_grade} · {sc.result_status}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-amber-50/90 border border-amber-200 p-3">
                      <p className="text-[11px] font-bold text-amber-800">
                        Developmental Progress Summary
                      </p>
                      <p className="text-base font-black text-amber-950">
                        Overall: {sc.overall_grade || "Evaluated"}
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveScorecard(sc)}
                  className="glass-btn-primary w-full inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View / Download PDF Scorecard
                </button>
              </div>
            ))}
            {visibleParentCards.length === 0 && (
              <div className="md:col-span-2 xl:col-span-3 glass-panel rounded-3xl p-8 text-center text-sm text-slate-500">
                No exam results have been published for your children in {selectedYearName} yet.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ADMIN & TEACHER VIEW */
        <>
          <div className="glass-panel rounded-3xl p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                1. Select Class / Standard
              </label>
              <select
                value={effectiveRoomId}
                onChange={(e) => {
                  setSelectedRoomId(Number(e.target.value));
                  setSelectedPatternId(0);
                }}
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              >
                {activeRooms.length === 0 && <option value={0}>No accessible classes</option>}
                {activeRooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.program_level} · {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                2. Select Examination Pattern
              </label>
              <select
                value={effectivePatternId}
                onChange={(e) => setSelectedPatternId(Number(e.target.value))}
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              >
                {roomPatterns.length === 0 && <option value={0}>No exam patterns configured</option>}
                {roomPatterns.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.is_result_published ? "Results Published" : "Unpublished"})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {overview ? (
            <>
              {/* Analytics & Publication Header */}
              <div className="glass-panel rounded-3xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-blue-600" />
                      {overview.program_level} · {overview.exam_pattern_name} — Class Results &amp;
                      Analytics
                    </h3>
                    <p className="text-xs text-slate-600">
                      {overview.is_result_published
                        ? "Results are PUBLISHED and visible in Parent Scorecards."
                        : overview.ready_to_publish
                          ? "All entered marks are Approved. Ready to publish results to Parents."
                          : `${overview.pending_review_count} mark entry(ies) still need Teacher submission or Admin approval before publication.`}
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold border ${
                          overview.is_result_published
                            ? "bg-emerald-100 border-emerald-300 text-emerald-900"
                            : "bg-amber-100 border-amber-300 text-amber-900"
                        }`}
                      >
                        {overview.is_result_published ? (
                          <>
                            <Globe className="h-3.5 w-3.5" /> Results Published
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5" /> Unpublished
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handlePublishResults(!overview.is_result_published)}
                        className={`rounded-2xl px-4 py-2 text-xs font-bold text-white shadow ${
                          overview.is_result_published
                            ? "bg-slate-700 hover:bg-slate-800"
                            : "bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110"
                        }`}
                      >
                        {overview.is_result_published ? "Unpublish Results" : "Publish Results"}
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="glass-subcard rounded-2xl p-3">
                    <p className="text-[11px] font-bold text-slate-500">Evaluated Students</p>
                    <p className="text-xl font-black text-slate-900">
                      {overview.evaluated_students} / {overview.total_students}
                    </p>
                  </div>
                  <div className="glass-subcard rounded-2xl p-3">
                    <p className="text-[11px] font-bold text-slate-500">
                      {overview.assessment_type === "MARKS" ? "Pass Rate" : "Evaluated Rate"}
                    </p>
                    <p className="text-xl font-black text-emerald-700">
                      {overview.pass_percentage !== null ? `${overview.pass_percentage}%` : "—"}
                    </p>
                  </div>
                  <div className="glass-subcard rounded-2xl p-3">
                    <p className="text-[11px] font-bold text-slate-500">Class Average</p>
                    <p className="text-xl font-black text-blue-800">
                      {overview.class_average_percentage !== null
                        ? `${overview.class_average_percentage}%`
                        : overview.assessment_type === "GRADE_SKILL"
                          ? "Skill Grades"
                          : "—"}
                    </p>
                  </div>
                  <div className="glass-subcard rounded-2xl p-3">
                    <p className="text-[11px] font-bold text-slate-500">Highest Score</p>
                    <p className="text-xl font-black text-indigo-800">
                      {overview.highest_percentage !== null ? `${overview.highest_percentage}%` : "—"}
                    </p>
                  </div>
                </div>

                {/* Subject-wise Performance Analytics */}
                {overview.subject_analytics.length > 0 && (
                  <div className="pt-1">
                    <p className="text-xs font-extrabold uppercase text-slate-500 mb-2">
                      Subject-wise Performance Analytics
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {overview.subject_analytics.map((sa) => (
                        <div
                          key={sa.subject_id}
                          className="rounded-2xl bg-white/75 border border-white px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex justify-between font-bold text-slate-900">
                            <span>{sa.subject_name}</span>
                            <span className="font-mono text-blue-700">{sa.subject_code}</span>
                          </div>
                          {sa.assessment_type === "MARKS" ? (
                            <p className="text-slate-600 mt-1">
                              Avg: <strong>{sa.average_marks ?? "—"}/{sa.max_marks}</strong> · High:{" "}
                              <strong>{sa.highest_marks ?? "—"}</strong> · Pass:{" "}
                              <strong>{sa.pass_percentage ?? "—"}%</strong>
                            </p>
                          ) : (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {Object.entries(sa.grade_distribution).map(([lbl, cnt]) => (
                                <span
                                  key={lbl}
                                  className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                                >
                                  {lbl}: {cnt}
                                </span>
                              ))}
                              {Object.keys(sa.grade_distribution).length === 0 && (
                                <span className="text-slate-400">No entries yet</span>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Individual Student Scorecards List */}
              <div className="glass-panel rounded-3xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/60 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
                      <tr>
                        <th className="px-5 py-3.5">Roll &amp; Student</th>
                        <th className="px-5 py-3.5">Subjects</th>
                        <th className="px-5 py-3.5">
                          {overview.assessment_type === "MARKS" ? "Marks & %" : "Overall Skill Grade"}
                        </th>
                        <th className="px-5 py-3.5">Result Status</th>
                        <th className="px-5 py-3.5">Publication</th>
                        <th className="px-5 py-3.5 text-right">Scorecard Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/60">
                      {overview.scorecards.map((sc) => (
                        <tr key={sc.child_id} className="hover:bg-white/45">
                          <td className="px-5 py-3">
                            <p className="font-bold text-slate-900">
                              #{sc.roll_no} · {sc.child_name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">{sc.admission_no}</p>
                          </td>
                          <td className="px-5 py-3 text-xs font-semibold text-slate-700">
                            {sc.subjects.length} subject(s)
                          </td>
                          <td className="px-5 py-3 text-xs font-bold">
                            {sc.assessment_type === "MARKS" ? (
                              sc.total_max_marks > 0 ? (
                                <span className="text-slate-900">
                                  {sc.total_marks_obtained}/{sc.total_max_marks} (
                                  {sc.overall_percentage}%) · Grade{" "}
                                  <span className="text-blue-800">{sc.overall_grade}</span>
                                </span>
                              ) : (
                                <span className="text-slate-400">Pending marks</span>
                              )
                            ) : (
                              <span className="text-amber-900">
                                {sc.overall_grade || "Pending assessment"}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge value={sc.result_status} />
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge value={sc.is_published ? "PUBLISHED" : "DRAFT"} />
                          </td>
                          <td className="px-5 py-3 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openRemarksModal(sc)}
                              className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              <MessageSquarePlus className="h-3 w-3 text-blue-600" />
                              Remarks
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveScorecard(sc)}
                              className="glass-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-bold"
                            >
                              <FileText className="h-3 w-3" />
                              View / Print PDF
                            </button>
                          </td>
                        </tr>
                      ))}
                      {overview.scorecards.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                            No active students enrolled in {overview.program_level} yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-500">
              Select a Class and Examination Pattern above to view scorecards and publish results.
            </div>
          )}
        </>
      )}

      {/* Remarks Modal (Class Teacher / Principal) */}
      {remarksTarget && !isParent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveRemarks}
            className="glass-panel bg-white/95 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">
                Report Card Remarks · {remarksTarget.child_name}
              </h3>
              <button
                type="button"
                onClick={() => setRemarksTarget(null)}
                className="rounded-full p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Class Teacher Remarks
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Demonstrates consistent focus and neat presentation in class."
                  value={remarksForm.class_teacher_remarks}
                  onChange={(e) =>
                    setRemarksForm({ ...remarksForm, class_teacher_remarks: e.target.value })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              {isAdmin && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Principal Remarks
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Keep up the commendable progress!"
                    value={remarksForm.principal_remarks}
                    onChange={(e) =>
                      setRemarksForm({ ...remarksForm, principal_remarks: e.target.value })
                    }
                    className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemarksTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Save Remarks
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Official School-Branded Printable / PDF Scorecard Modal */}
      {activeScorecard &&
        createPortal(
          <div className="print-portal-overlay fixed inset-0 z-50 flex items-start justify-center bg-slate-900/55 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="printable-receipt relative bg-white rounded-3xl max-w-3xl w-full p-7 print:p-5 shadow-2xl border border-slate-200 space-y-5 print:space-y-3.5 my-4 print:my-0 overflow-hidden">
              {/* Subtle Official School Watermark */}
              <img
                src={SCHOOL_INFO.logoUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-72 w-72 rounded-full object-cover opacity-[0.055]"
              />

              {/* Header with School Logo & Cursive Identity */}
              <div className="relative flex items-start justify-between gap-4 border-b-2 border-blue-900/15 pb-4 print:pb-3">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-full p-0.5 border-2 border-blue-200 bg-white shadow-sm shrink-0 overflow-hidden">
                    <img
                      src={SCHOOL_INFO.logoUrl}
                      alt={SCHOOL_INFO.name}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                  <div>
                    <h2 className="school-brand-font text-3xl text-blue-950 leading-tight">
                      {activeScorecard.school_name}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">{activeScorecard.school_address}</p>
                    <p className="text-xs font-bold text-blue-800">
                      Contact: {activeScorecard.school_phones.join(", ")}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2 shrink-0">
                  <div className="-rotate-6 rounded-xl border-2 border-blue-700 bg-blue-50 px-3 py-1.5 text-center">
                    <p className="text-[10px] font-black tracking-wider text-blue-900 uppercase">
                      Report Card
                    </p>
                    <p className="text-[11px] font-extrabold text-blue-700">
                      {activeScorecard.academic_year_name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveScorecard(null)}
                    className="no-print rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Examination Title Banner */}
              <div className="relative flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-blue-900 bg-gradient-to-r from-blue-900 to-indigo-900 px-5 py-3 print:py-2.5 text-white">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-sky-300">
                  Official Academic Progress Report
                </p>
                <h3 className="text-base sm:text-lg font-extrabold">
                  {activeScorecard.exam_pattern_name}
                </h3>
              </div>
              <span className="rounded-full bg-white/15 border border-white/25 px-3 py-1 text-xs font-bold">
                {activeScorecard.program_level} · {activeScorecard.classroom_name}
              </span>
            </div>

            {/* Student Metadata Grid */}
            <div className="relative grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-xs">
              <div>
                <p className="text-slate-500 font-semibold">Student Name</p>
                <p className="font-extrabold text-slate-900 text-sm">{activeScorecard.child_name}</p>
              </div>
              <div>
                <p className="text-slate-500 font-semibold">Admission Number</p>
                <p className="font-mono font-bold text-slate-900">{activeScorecard.admission_no}</p>
              </div>
              <div>
                <p className="text-slate-500 font-semibold">Roll Number</p>
                <p className="font-bold text-slate-900">#{activeScorecard.roll_no}</p>
              </div>
              <div>
                <p className="text-slate-500 font-semibold">Class &amp; Section</p>
                <p className="font-bold text-slate-900">
                  {activeScorecard.program_level} · {activeScorecard.classroom_name}
                </p>
              </div>
              <div>
                <p className="text-slate-500 font-semibold">Academic Year</p>
                <p className="font-bold text-slate-900">{activeScorecard.academic_year_name}</p>
              </div>
              <div>
                <p className="text-slate-500 font-semibold">Parent / Guardian</p>
                <p className="font-bold text-slate-900">{activeScorecard.parent_name || "—"}</p>
              </div>
            </div>

            {/* Subject Performance Table */}
            <div className="relative rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-100 text-[11px] font-extrabold uppercase text-slate-600 border-b border-slate-200">
                  {activeScorecard.assessment_type === "MARKS" ? (
                    <tr>
                      <th className="px-4 py-2.5">Subject</th>
                      <th className="px-4 py-2.5 text-right">Max Marks</th>
                      <th className="px-4 py-2.5 text-right">Passing</th>
                      <th className="px-4 py-2.5 text-right">Obtained</th>
                      <th className="px-4 py-2.5 text-center">Grade</th>
                      <th className="px-4 py-2.5">Remarks</th>
                    </tr>
                  ) : (
                    <tr>
                      <th className="px-4 py-2.5">Learning Area / Subject</th>
                      <th className="px-4 py-2.5">Assessment Grade</th>
                      <th className="px-4 py-2.5">Developmental Observations</th>
                    </tr>
                  )}
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {activeScorecard.subjects.map((line) =>
                    activeScorecard.assessment_type === "MARKS" ? (
                      <tr key={line.subject_id}>
                        <td className="px-4 py-2.5 font-bold text-slate-900">
                          {line.subject_name}{" "}
                          <span className="font-mono text-[10px] text-slate-500">
                            ({line.subject_code})
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-600">
                          {line.attendance_status === "NA" ? "NA" : line.max_marks}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-600">
                          {line.attendance_status === "NA" ? "—" : line.passing_marks}
                        </td>
                        <td className="px-4 py-2.5 text-right font-extrabold text-slate-900">
                          {line.attendance_status === "PRESENT"
                            ? line.marks_obtained
                            : line.attendance_status}
                        </td>
                        <td className="px-4 py-2.5 text-center font-extrabold text-blue-800">
                          {line.grade || "—"}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {line.teacher_remarks || "—"}
                        </td>
                      </tr>
                    ) : (
                      <tr key={line.subject_id}>
                        <td className="px-4 py-2.5 font-bold text-slate-900">{line.subject_name}</td>
                        <td className="px-4 py-2.5 font-extrabold text-amber-900">
                          {line.attendance_status === "PRESENT"
                            ? line.skill_grade
                            : line.attendance_status}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700 space-y-1">
                          {Object.keys(line.skill_ratings).length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {Object.entries(line.skill_ratings).map(([k, v]) => (
                                <span
                                  key={k}
                                  className="rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900"
                                >
                                  {k}: {v}
                                </span>
                              ))}
                            </div>
                          )}
                          {line.teacher_remarks && <p>{line.teacher_remarks}</p>}
                        </td>
                      </tr>
                    )
                  )}
                  {activeScorecard.subjects.length === 0 && (
                    <tr>
                      <td
                        colSpan={activeScorecard.assessment_type === "MARKS" ? 6 : 3}
                        className="px-4 py-6 text-center text-xs text-slate-500"
                      >
                        No subject assessments recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Overall Performance Summary */}
            {activeScorecard.assessment_type === "MARKS" ? (
              <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl bg-blue-50/90 border border-blue-200 p-4 text-xs">
                <div>
                  <p className="text-slate-600 font-semibold">Total Maximum Marks</p>
                  <p className="text-lg font-black text-slate-900">
                    {activeScorecard.total_max_marks}
                  </p>
                </div>
                <div>
                  <p className="text-slate-600 font-semibold">Total Marks Obtained</p>
                  <p className="text-lg font-black text-blue-900">
                    {activeScorecard.total_marks_obtained}
                  </p>
                </div>
                <div>
                  <p className="text-slate-600 font-semibold">Overall Percentage</p>
                  <p className="text-lg font-black text-indigo-900">
                    {activeScorecard.overall_percentage !== null
                      ? `${activeScorecard.overall_percentage}%`
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-slate-600 font-semibold">Overall Grade &amp; Result</p>
                  <p className="text-base font-black text-emerald-800 flex items-center gap-1">
                    <Award className="h-4 w-4 text-emerald-600" />
                    {activeScorecard.overall_grade || "—"} ({activeScorecard.result_status})
                  </p>
                </div>
              </div>
            ) : (
              <div className="relative rounded-2xl bg-amber-50/90 border border-amber-200 p-4 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-extrabold text-amber-950 text-sm">
                    Overall Developmental Assessment:{" "}
                    <span className="text-blue-900">{activeScorecard.overall_grade || "Evaluated"}</span>
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {activeScorecard.result_status}
                  </span>
                </div>
                {activeScorecard.grade_remarks_hint && (
                  <p className="text-slate-700 italic">{activeScorecard.grade_remarks_hint}</p>
                )}
              </div>
            )}

            {/* Remarks */}
            <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl border border-slate-200 p-3 bg-slate-50/70">
                <p className="font-bold text-slate-500 uppercase text-[10px]">Class Teacher Remarks</p>
                <p className="mt-1 text-slate-800">
                  {activeScorecard.class_teacher_remarks ||
                    activeScorecard.grade_remarks_hint ||
                    "Consistent effort observed."}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-3 bg-slate-50/70">
                <p className="font-bold text-slate-500 uppercase text-[10px]">Principal Remarks</p>
                <p className="mt-1 text-slate-800">
                  {activeScorecard.principal_remarks || "Best wishes for continued growth and excellence."}
                </p>
              </div>
            </div>

            {/* Official School Stamp & Signatories */}
            <div className="relative grid grid-cols-3 items-end gap-4 border-t border-slate-200 pt-5 text-xs">
              <div>
                <div className="h-8 border-b border-slate-400/70 mb-1" />
                <p className="font-bold text-slate-800">{activeScorecard.class_teacher_name}</p>
                <p className="text-[10px] text-slate-500 uppercase">Class Teacher Signature</p>
              </div>

              <div className="flex flex-col items-center text-center">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt="Official School Stamp"
                  className="h-12 w-12 rounded-full object-cover border-2 border-blue-200"
                />
                <p className="text-[10px] font-extrabold uppercase text-blue-900 mt-1">
                  Official School Stamp
                </p>
                <p className="school-brand-font text-sm text-slate-700 leading-none">
                  {SCHOOL_INFO.shortName}
                </p>
              </div>

              <div className="text-right">
                <div className="h-8 border-b border-slate-400/70 mb-1" />
                <p className="font-bold text-slate-800">{activeScorecard.principal_name}</p>
                <p className="text-[10px] text-slate-500 uppercase">Principal Signature</p>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveScorecard(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save as PDF
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
};
