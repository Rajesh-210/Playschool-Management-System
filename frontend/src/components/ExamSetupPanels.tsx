import React, { useState } from "react";
import {
  Award,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Globe,
  Lock,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { StatusBadge } from "./StatusBadge";
import type {
  AssessmentType,
  Classroom,
  ExamPattern,
  ExamSchedule,
  GradingRule,
  GradingScope,
  Subject,
  User,
} from "../types";

const DEFAULT_SKILL_TEXT =
  "Oral Assessment, Reading Skills, Writing Skills, Recognition & Identification, Rhymes & Recitation, Classroom Participation, Creative Activities, Behaviour & Social Skills, Physical Activities";

interface SharedExamProps {
  isAdmin: boolean;
  selectedYearId: number;
  selectedYearName: string;
  classrooms: Classroom[];
  teachers: User[];
  subjects: Subject[];
  patterns: ExamPattern[];
  gradingRules: GradingRule[];
  schedules: ExamSchedule[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

export const ExamPatternsSection: React.FC<SharedExamProps> = ({
  isAdmin,
  selectedYearId,
  selectedYearName,
  classrooms,
  patterns,
  onRefresh,
  onError,
  onNotice,
}) => {
  const [classFilter, setClassFilter] = useState("ALL");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingPattern, setEditingPattern] = useState<ExamPattern | null>(null);

  const [form, setForm] = useState({
    name: "",
    classroom_ids: [] as number[],
    assessment_type: "MARKS" as AssessmentType,
    default_max_marks: "100",
    default_passing_marks: "35",
    weightage_percent: "25",
    start_date: "",
    end_date: "",
    skill_text: DEFAULT_SKILL_TEXT,
  });

  const [editForm, setEditForm] = useState({
    name: "",
    assessment_type: "MARKS" as AssessmentType,
    default_max_marks: "100",
    default_passing_marks: "35",
    weightage_percent: "25",
    start_date: "",
    end_date: "",
    skill_text: "",
    is_active: true,
  });

  const toggleClassId = (id: number) => {
    setForm((prev) => {
      const exists = prev.classroom_ids.includes(id);
      const nextIds = exists
        ? prev.classroom_ids.filter((x) => x !== id)
        : [...prev.classroom_ids, id];
      const firstRoom = classrooms.find((c) => c.id === nextIds[0]);
      const isKg = firstRoom
        ? ["Playgroup", "Nursery", "LKG", "UKG"].includes(firstRoom.program_level)
        : prev.assessment_type === "GRADE_SKILL";
      return {
        ...prev,
        classroom_ids: nextIds,
        assessment_type: nextIds.length > 0 ? (isKg ? "GRADE_SKILL" : "MARKS") : prev.assessment_type,
      };
    });
  };

  const selectGroup = (group: "KG" | "PRIMARY") => {
    const kgSet = new Set(["Playgroup", "Nursery", "LKG", "UKG"]);
    const matching = classrooms
      .filter((c) => (group === "KG" ? kgSet.has(c.program_level) : !kgSet.has(c.program_level)))
      .map((c) => c.id);
    setForm((prev) => ({
      ...prev,
      classroom_ids: matching,
      assessment_type: group === "KG" ? "GRADE_SKILL" : "MARKS",
      default_max_marks: group === "KG" ? "0" : "100",
      default_passing_marks: group === "KG" ? "0" : "35",
      weightage_percent: group === "KG" ? "50" : "25",
    }));
  };

  const handleSeedPatterns = async () => {
    if (!selectedYearId) return;
    onError("");
    onNotice("");
    try {
      const targetClassroom = classFilter !== "ALL" ? Number(classFilter) : null;
      const res = await apiRequest<ExamPattern[]>("/academics/exam-patterns/seed-defaults", {
        method: "POST",
        body: JSON.stringify({
          academic_year_id: selectedYearId,
          classroom_id: targetClassroom,
        }),
      });
      onNotice(
        `Loaded default Kindergarten activity assessments & Primary (Unit Test 1–3, Quarterly, Half-Yearly, Annual) exam patterns (${res.length} entries).`
      );
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to load exam patterns");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    onError("");
    onNotice("");
    if (form.classroom_ids.length === 0) {
      onError("Select at least one applicable class/standard for this exam pattern.");
      return;
    }
    try {
      await apiRequest<ExamPattern[]>("/academics/exam-patterns", {
        method: "POST",
        body: JSON.stringify({
          academic_year_id: selectedYearId,
          classroom_ids: form.classroom_ids,
          name: form.name,
          assessment_type: form.assessment_type,
          default_max_marks:
            form.assessment_type === "MARKS" ? Number(form.default_max_marks || 100) : 0,
          default_passing_marks:
            form.assessment_type === "MARKS" ? Number(form.default_passing_marks || 35) : 0,
          weightage_percent: Number(form.weightage_percent || 100),
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          skill_categories:
            form.assessment_type === "GRADE_SKILL"
              ? form.skill_text
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [],
          is_active: true,
        }),
      });
      setShowCreateForm(false);
      setForm((prev) => ({ ...prev, name: "", start_date: "", end_date: "" }));
      onNotice("Exam pattern created for the selected class(es).");
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to create exam pattern");
    }
  };

  const openEdit = (p: ExamPattern) => {
    onError("");
    setEditingPattern(p);
    setEditForm({
      name: p.name,
      assessment_type: p.assessment_type,
      default_max_marks: String(p.default_max_marks),
      default_passing_marks: String(p.default_passing_marks),
      weightage_percent: String(p.weightage_percent),
      start_date: p.start_date || "",
      end_date: p.end_date || "",
      skill_text: (p.skill_categories || []).join(", "),
      is_active: p.is_active,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPattern) return;
    onError("");
    try {
      await apiRequest<ExamPattern>(`/academics/exam-patterns/${editingPattern.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editForm.name,
          assessment_type: editForm.assessment_type,
          default_max_marks:
            editForm.assessment_type === "MARKS" ? Number(editForm.default_max_marks || 100) : 0,
          default_passing_marks:
            editForm.assessment_type === "MARKS" ? Number(editForm.default_passing_marks || 35) : 0,
          weightage_percent: Number(editForm.weightage_percent || 100),
          start_date: editForm.start_date || null,
          end_date: editForm.end_date || null,
          skill_categories:
            editForm.assessment_type === "GRADE_SKILL"
              ? editForm.skill_text
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [],
          is_active: editForm.is_active,
        }),
      });
      setEditingPattern(null);
      onNotice("Exam pattern updated.");
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update exam pattern");
    }
  };

  const handleToggleActive = async (p: ExamPattern) => {
    onError("");
    try {
      await apiRequest<ExamPattern>(`/academics/exam-patterns/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !p.is_active }),
      });
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update pattern status");
    }
  };

  const handleDelete = async (p: ExamPattern) => {
    onError("");
    try {
      await apiRequest<{ message: string }>(`/academics/exam-patterns/${p.id}`, {
        method: "DELETE",
      });
      onNotice(`Deleted exam pattern '${p.name}' for ${p.program_level}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to delete exam pattern");
    }
  };

  const visiblePatterns = patterns.filter(
    (p) => classFilter === "ALL" || String(p.classroom_id) === classFilter
  );

  return (
    <div className="space-y-4">
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-blue-600" />
            Exam Patterns · {selectedYearName}
          </h3>
          <p className="text-xs text-slate-600">
            Playgroup–UKG use descriptive skill assessments; 1st–5th Std support Unit Tests, Quarterly,
            Half-Yearly &amp; Annual exams with weightage.
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSeedPatterns}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:brightness-110"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load Default Patterns
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm((s) => !s)}
              className="glass-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              {showCreateForm ? "Close" : "New Exam Pattern"}
            </button>
          </div>
        )}
      </div>

      {isAdmin && showCreateForm && (
        <form onSubmit={handleCreate} className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-extrabold text-slate-900 text-sm">
              Create Exam Pattern for {selectedYearName}
            </h4>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => selectGroup("KG")}
                className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900"
              >
                Select Playgroup–UKG
              </button>
              <button
                type="button"
                onClick={() => selectGroup("PRIMARY")}
                className="rounded-xl border border-blue-300 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-900"
              >
                Select 1st–5th Std+
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {classrooms.map((c) => {
              const checked = form.classroom_ids.includes(c.id);
              return (
                <label
                  key={c.id}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    checked
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white/70 text-slate-700 border-slate-200"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() => toggleClassId(c.id)}
                  />
                  {c.program_level}
                </label>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              placeholder="Exam Name (e.g. Unit Test 1, Term 1 Assessment)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <select
              value={form.assessment_type}
              onChange={(e) =>
                setForm({ ...form, assessment_type: e.target.value as AssessmentType })
              }
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="MARKS">Marks-Based Exam (1st–5th Std)</option>
              <option value="GRADE_SKILL">Activity / Skill Grades (Kindergarten)</option>
            </select>
            <input
              type="number"
              required
              min={0}
              max={100}
              placeholder="Weightage % (e.g. 25)"
              value={form.weightage_percent}
              onChange={(e) => setForm({ ...form, weightage_percent: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            {form.assessment_type === "MARKS" && (
              <>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="Default Max Marks (e.g. 100)"
                  value={form.default_max_marks}
                  onChange={(e) => setForm({ ...form, default_max_marks: e.target.value })}
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Default Passing Marks (e.g. 35)"
                  value={form.default_passing_marks}
                  onChange={(e) => setForm({ ...form, default_passing_marks: e.target.value })}
                  className="glass-input rounded-2xl px-3.5 py-2 text-sm"
                />
              </>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                title="Exam Window Start Date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="glass-input rounded-2xl px-3 py-2 text-xs"
              />
              <input
                type="date"
                title="Exam Window End Date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="glass-input rounded-2xl px-3 py-2 text-xs"
              />
            </div>
            {form.assessment_type === "GRADE_SKILL" && (
              <input
                placeholder="Comma-separated skill categories"
                value={form.skill_text}
                onChange={(e) => setForm({ ...form, skill_text: e.target.value })}
                className="glass-input rounded-2xl px-3.5 py-2 text-xs md:col-span-3"
              />
            )}
          </div>

          <div className="flex justify-end">
            <button type="submit" className="glass-btn-primary rounded-2xl px-5 py-2 text-xs font-bold">
              Save Exam Pattern
            </button>
          </div>
        </form>
      )}

      {/* Class Filter */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setClassFilter("ALL")}
          className={`rounded-2xl px-3 py-1 text-xs font-bold ${
            classFilter === "ALL" ? "glass-btn-primary" : "glass-subcard text-slate-700"
          }`}
        >
          All Classes ({patterns.length})
        </button>
        {classrooms.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setClassFilter(String(c.id))}
            className={`rounded-2xl px-3 py-1 text-xs font-bold ${
              classFilter === String(c.id) ? "glass-btn-primary" : "glass-subcard text-slate-700"
            }`}
          >
            {c.program_level} ({patterns.filter((p) => p.classroom_id === c.id).length})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visiblePatterns.map((p) => (
          <div key={p.id} className="glass-panel rounded-3xl p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-extrabold text-blue-800 mb-1">
                    {p.program_level} · {p.classroom_name}
                  </span>
                  <h4 className="font-extrabold text-slate-900">{p.name}</h4>
                </div>
                <StatusBadge value={p.is_active ? "ACTIVE" : "INACTIVE"} />
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                {p.assessment_type === "GRADE_SKILL" ? (
                  <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-amber-900">
                    Activity &amp; Skill Grades ({p.skill_categories.length} skills)
                  </span>
                ) : (
                  <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-indigo-900">
                    Max {p.default_max_marks} · Pass {p.default_passing_marks}
                  </span>
                )}
                <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-slate-700">
                  Weight {p.weightage_percent}%
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 border ${
                    p.is_timetable_published
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-slate-50 border-slate-200 text-slate-500"
                  }`}
                >
                  {p.is_timetable_published ? "Timetable Published" : `Draft (${p.scheduled_count} papers)`}
                </span>
              </div>

              {(p.start_date || p.end_date) && (
                <p className="text-[11px] text-slate-600">
                  Window: {p.start_date || "TBD"} to {p.end_date || "TBD"}
                </p>
              )}

              {p.assessment_type === "GRADE_SKILL" && p.skill_categories.length > 0 && (
                <p className="text-[11px] text-slate-500 line-clamp-2">
                  Skills: {p.skill_categories.join(" · ")}
                </p>
              )}
            </div>

            {isAdmin && (
              <div className="flex flex-wrap justify-end gap-1.5 pt-2 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-bold text-blue-800"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleActive(p)}
                  className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  {p.is_active ? "Disable" : "Enable"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-500/15 border border-rose-300 px-2.5 py-1 text-[11px] font-bold text-rose-800"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            )}
          </div>
        ))}
        {visiblePatterns.length === 0 && (
          <div className="md:col-span-2 lg:col-span-3 glass-panel rounded-3xl p-8 text-center text-sm text-slate-500">
            No exam patterns configured yet.
            {isAdmin && " Click 'Load Default Patterns' or '+ New Exam Pattern' to configure exams."}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {isAdmin && editingPattern && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEdit}
            className="glass-panel bg-white/95 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">
                Edit Pattern · {editingPattern.program_level}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPattern(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Exam Name</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Mode</label>
                <select
                  value={editForm.assessment_type}
                  onChange={(e) =>
                    setEditForm({ ...editForm, assessment_type: e.target.value as AssessmentType })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                >
                  <option value="MARKS">Marks-Based</option>
                  <option value="GRADE_SKILL">Activity / Skill Grades</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Weightage %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editForm.weightage_percent}
                  onChange={(e) => setEditForm({ ...editForm, weightage_percent: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              {editForm.assessment_type === "MARKS" && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Max Marks</label>
                    <input
                      type="number"
                      min={1}
                      value={editForm.default_max_marks}
                      onChange={(e) =>
                        setEditForm({ ...editForm, default_max_marks: e.target.value })
                      }
                      className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Passing Marks</label>
                    <input
                      type="number"
                      min={0}
                      value={editForm.default_passing_marks}
                      onChange={(e) =>
                        setEditForm({ ...editForm, default_passing_marks: e.target.value })
                      }
                      className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                    />
                  </div>
                </>
              )}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Start Date</label>
                <input
                  type="date"
                  value={editForm.start_date}
                  onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">End Date</label>
                <input
                  type="date"
                  value={editForm.end_date}
                  onChange={(e) => setEditForm({ ...editForm, end_date: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              {editForm.assessment_type === "GRADE_SKILL" && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Skill Assessment Categories (comma-separated)
                  </label>
                  <input
                    value={editForm.skill_text}
                    onChange={(e) => setEditForm({ ...editForm, skill_text: e.target.value })}
                    className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPattern(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const GradingCriteriaSection: React.FC<SharedExamProps> = ({
  isAdmin,
  selectedYearId,
  selectedYearName,
  gradingRules,
  onRefresh,
  onError,
  onNotice,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [editingRule, setEditingRule] = useState<GradingRule | null>(null);
  const [newRule, setNewRule] = useState({
    applies_to: "PRIMARY" as GradingScope,
    grade_label: "",
    min_percentage: "75",
    max_percentage: "79",
    remarks_hint: "",
    is_passing: true,
    sort_order: "3",
  });
  const [editRule, setEditRule] = useState({
    grade_label: "",
    min_percentage: "0",
    max_percentage: "100",
    remarks_hint: "",
    is_passing: true,
    sort_order: "1",
  });

  const handleResetDefaults = async () => {
    onError("");
    onNotice("");
    try {
      await apiRequest<GradingRule[]>("/academics/grading-rules/seed-defaults", {
        method: "POST",
        body: JSON.stringify({ academic_year_id: selectedYearId }),
      });
      onNotice(`Restored recommended Primary (A+ to Needs Improvement) & Kindergarten grading scales for ${selectedYearName}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to restore grading rules");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    onError("");
    try {
      await apiRequest<GradingRule>("/academics/grading-rules", {
        method: "POST",
        body: JSON.stringify({
          academic_year_id: selectedYearId,
          applies_to: newRule.applies_to,
          grade_label: newRule.grade_label,
          min_percentage: Number(newRule.min_percentage),
          max_percentage: Number(newRule.max_percentage),
          remarks_hint: newRule.remarks_hint,
          is_passing: newRule.is_passing,
          sort_order: Number(newRule.sort_order || 1),
        }),
      });
      setShowAdd(false);
      setNewRule({ ...newRule, grade_label: "", remarks_hint: "" });
      onNotice("Custom grade band added.");
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to add grade band");
    }
  };

  const openEdit = (rule: GradingRule) => {
    onError("");
    setEditingRule(rule);
    setEditRule({
      grade_label: rule.grade_label,
      min_percentage: String(rule.min_percentage),
      max_percentage: String(rule.max_percentage),
      remarks_hint: rule.remarks_hint,
      is_passing: rule.is_passing,
      sort_order: String(rule.sort_order),
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule) return;
    onError("");
    try {
      await apiRequest<GradingRule>(`/academics/grading-rules/${editingRule.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          grade_label: editRule.grade_label,
          min_percentage: Number(editRule.min_percentage),
          max_percentage: Number(editRule.max_percentage),
          remarks_hint: editRule.remarks_hint,
          is_passing: editRule.is_passing,
          sort_order: Number(editRule.sort_order || 1),
        }),
      });
      setEditingRule(null);
      onNotice("Grading rule updated.");
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update grading rule");
    }
  };

  const handleDelete = async (rule: GradingRule) => {
    onError("");
    try {
      await apiRequest<{ message: string }>(`/academics/grading-rules/${rule.id}`, {
        method: "DELETE",
      });
      onNotice(`Removed grade '${rule.grade_label}'.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to delete grading rule");
    }
  };

  const primaryRules = gradingRules.filter((r) => r.applies_to === "PRIMARY");
  const kgRules = gradingRules.filter((r) => r.applies_to === "KINDERGARTEN");

  const renderScaleTable = (title: string, subtitle: string, list: GradingRule[], isKg: boolean) => (
    <div className="glass-panel rounded-3xl overflow-hidden">
      <div className="px-5 py-4 bg-white/60 border-b border-white/80">
        <h4 className="font-extrabold text-slate-900">{title}</h4>
        <p className="text-xs text-slate-600">{subtitle}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/40 text-[11px] font-bold uppercase text-slate-500 border-b border-white/70">
            <tr>
              <th className="px-4 py-2.5">Grade</th>
              <th className="px-4 py-2.5">{isKg ? "Level Score Band" : "Percentage Range"}</th>
              <th className="px-4 py-2.5">Remarks Hint</th>
              <th className="px-4 py-2.5">Status</th>
              {isAdmin && <th className="px-4 py-2.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/60">
            {list.map((r) => (
              <tr key={r.id} className="hover:bg-white/40">
                <td className="px-4 py-2.5 font-extrabold text-blue-900">{r.grade_label}</td>
                <td className="px-4 py-2.5 font-mono text-xs font-bold text-slate-700">
                  {r.min_percentage}% – {r.max_percentage}%
                </td>
                <td className="px-4 py-2.5 text-xs text-slate-600">{r.remarks_hint || "—"}</td>
                <td className="px-4 py-2.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      r.is_passing ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {r.is_passing ? "Passing" : "Needs Support"}
                  </span>
                </td>
                {isAdmin && (
                  <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="rounded-lg bg-blue-50 border border-blue-200 px-2 py-1 text-[11px] font-bold text-blue-800"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(r)}
                      className="rounded-lg bg-rose-500/15 border border-rose-300 px-2 py-1 text-[11px] font-bold text-rose-800"
                    >
                      Delete
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-blue-600" />
            Grading Criteria · {selectedYearName}
          </h3>
          <p className="text-xs text-slate-600">
            Configure percentage bands for 1st–5th Std marks and descriptive skill grades for Playgroup–UKG.
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:brightness-110"
            >
              <Sparkles className="h-3.5 w-3.5" /> Restore Default Scale
            </button>
            <button
              type="button"
              onClick={() => setShowAdd((s) => !s)}
              className="glass-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" /> {showAdd ? "Close" : "Add Grade Band"}
            </button>
          </div>
        )}
      </div>

      {isAdmin && showAdd && (
        <form onSubmit={handleCreate} className="glass-panel rounded-3xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3">
          <select
            value={newRule.applies_to}
            onChange={(e) => setNewRule({ ...newRule, applies_to: e.target.value as GradingScope })}
            className="glass-input rounded-2xl px-3 py-2 text-xs"
          >
            <option value="PRIMARY">Primary (1st–5th Std)</option>
            <option value="KINDERGARTEN">Kindergarten (PG–UKG)</option>
          </select>
          <input
            required
            placeholder="Grade Label (e.g. A+)"
            value={newRule.grade_label}
            onChange={(e) => setNewRule({ ...newRule, grade_label: e.target.value })}
            className="glass-input rounded-2xl px-3 py-2 text-xs"
          />
          <input
            type="number"
            min={0}
            max={100}
            required
            placeholder="Min %"
            value={newRule.min_percentage}
            onChange={(e) => setNewRule({ ...newRule, min_percentage: e.target.value })}
            className="glass-input rounded-2xl px-3 py-2 text-xs"
          />
          <input
            type="number"
            min={0}
            max={100}
            required
            placeholder="Max %"
            value={newRule.max_percentage}
            onChange={(e) => setNewRule({ ...newRule, max_percentage: e.target.value })}
            className="glass-input rounded-2xl px-3 py-2 text-xs"
          />
          <input
            placeholder="Report card remarks hint"
            value={newRule.remarks_hint}
            onChange={(e) => setNewRule({ ...newRule, remarks_hint: e.target.value })}
            className="glass-input rounded-2xl px-3 py-2 text-xs"
          />
          <button type="submit" className="glass-btn-primary rounded-2xl px-4 py-2 text-xs font-bold">
            Save Grade
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {renderScaleTable(
          "Primary Standards Grading Scale (1st–5th Std+)",
          "Percentage bands mapped automatically to grades and Pass / Needs Improvement status.",
          primaryRules,
          false
        )}
        {renderScaleTable(
          "Kindergarten Activity Assessment Scale (Playgroup–UKG)",
          "Descriptive observational scale used on Kindergarten developmental reports.",
          kgRules,
          true
        )}
      </div>

      {isAdmin && editingRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEdit}
            className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">Edit Grade: {editingRule.grade_label}</h3>
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="rounded-full p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Grade Label</label>
                <input
                  required
                  value={editRule.grade_label}
                  onChange={(e) => setEditRule({ ...editRule, grade_label: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Min %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editRule.min_percentage}
                  onChange={(e) => setEditRule({ ...editRule, min_percentage: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Max %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editRule.max_percentage}
                  onChange={(e) => setEditRule({ ...editRule, max_percentage: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Remarks Hint</label>
                <input
                  value={editRule.remarks_hint}
                  onChange={(e) => setEditRule({ ...editRule, remarks_hint: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <label className="col-span-2 inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={editRule.is_passing}
                  onChange={(e) => setEditRule({ ...editRule, is_passing: e.target.checked })}
                />
                Counts as Passing Grade
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Save Grade
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const ExamTimetableSection: React.FC<SharedExamProps> = ({
  isAdmin,
  selectedYearName,
  classrooms,
  teachers,
  subjects,
  patterns,
  schedules,
  onRefresh,
  onError,
  onNotice,
}) => {
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>("ALL");
  const [selectedPatternId, setSelectedPatternId] = useState<number>(0);

  const visiblePatterns = patterns.filter((p) => {
    const matchesRoom =
      selectedRoomFilter === "ALL" || String(p.classroom_id) === selectedRoomFilter;
    return isAdmin ? matchesRoom : matchesRoom && p.is_timetable_published;
  });

  const activePattern =
    visiblePatterns.find((p) => p.id === selectedPatternId) || visiblePatterns[0] || null;

  const [slotForm, setSlotForm] = useState({
    subject_id: 0,
    teacher_id: "",
    exam_date: "2026-12-20",
    start_time: "09:30",
    end_time: "11:00",
    max_marks: "",
    passing_marks: "",
    room_note: "",
  });

  const [autoDate, setAutoDate] = useState("2026-12-20");
  const [editingSlot, setEditingSlot] = useState<ExamSchedule | null>(null);
  const [editSlotForm, setEditSlotForm] = useState({
    teacher_id: "",
    exam_date: "",
    start_time: "09:30",
    end_time: "11:00",
    max_marks: "100",
    passing_marks: "35",
    room_note: "",
  });

  const classSubjects = activePattern
    ? subjects.filter((s) => s.classroom_id === activePattern.classroom_id && s.is_active)
    : [];

  const filteredSchedules = schedules.filter((s) => {
    if (activePattern) {
      return s.exam_pattern_id === activePattern.id;
    }
    return selectedRoomFilter === "ALL" || String(s.classroom_id) === selectedRoomFilter;
  });

  const publishedPatterns = patterns.filter((p) => p.is_timetable_published);

  const handleSchedulePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePattern) return;
    onError("");
    onNotice("");
    const subjectId = slotForm.subject_id || classSubjects[0]?.id;
    if (!subjectId) {
      onError("Add active subjects for this class in Phase 1 before scheduling.");
      return;
    }
    try {
      await apiRequest<ExamSchedule>("/academics/schedules", {
        method: "POST",
        body: JSON.stringify({
          exam_pattern_id: activePattern.id,
          subject_id: subjectId,
          teacher_id: slotForm.teacher_id ? Number(slotForm.teacher_id) : null,
          exam_date: slotForm.exam_date,
          start_time: slotForm.start_time,
          end_time: slotForm.end_time,
          max_marks:
            activePattern.assessment_type === "MARKS" && slotForm.max_marks
              ? Number(slotForm.max_marks)
              : null,
          passing_marks:
            activePattern.assessment_type === "MARKS" && slotForm.passing_marks
              ? Number(slotForm.passing_marks)
              : null,
          room_note: slotForm.room_note || activePattern.classroom_name,
        }),
      });
      onNotice("Subject exam paper scheduled.");
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to schedule subject exam");
    }
  };

  const handleAutoSchedule = async () => {
    if (!activePattern) return;
    onError("");
    onNotice("");
    try {
      const list = await apiRequest<ExamSchedule[]>(
        `/academics/exam-patterns/${activePattern.id}/auto-schedule`,
        {
          method: "POST",
          body: JSON.stringify({
            start_date: autoDate,
            start_time: "09:30",
            end_time: "11:00",
            room_note: activePattern.classroom_name,
          }),
        }
      );
      onNotice(`Auto-scheduled ${list.length} active subjects for ${activePattern.name}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to auto-schedule subjects");
    }
  };

  const handlePublishToggle = async (publish: boolean) => {
    if (!activePattern) return;
    onError("");
    onNotice("");
    try {
      const updated = await apiRequest<ExamPattern>(
        `/academics/exam-patterns/${activePattern.id}/publish-timetable`,
        {
          method: "POST",
          body: JSON.stringify({ published: publish }),
        }
      );
      onNotice(
        updated.is_timetable_published
          ? `Published timetable for ${updated.program_level} (${updated.name}). Teachers & Parents can now view it.`
          : `Moved ${updated.name} timetable back to Draft.`
      );
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update publish status");
    }
  };

  const openEditSlot = (slot: ExamSchedule) => {
    onError("");
    setEditingSlot(slot);
    setEditSlotForm({
      teacher_id: slot.teacher_id ? String(slot.teacher_id) : "",
      exam_date: slot.exam_date,
      start_time: slot.start_time,
      end_time: slot.end_time,
      max_marks: String(slot.max_marks),
      passing_marks: String(slot.passing_marks),
      room_note: slot.room_note,
    });
  };

  const handleSaveSlotEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlot) return;
    onError("");
    try {
      await apiRequest<ExamSchedule>(`/academics/schedules/${editingSlot.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          teacher_id: editSlotForm.teacher_id ? Number(editSlotForm.teacher_id) : null,
          clear_teacher: !editSlotForm.teacher_id,
          exam_date: editSlotForm.exam_date,
          start_time: editSlotForm.start_time,
          end_time: editSlotForm.end_time,
          max_marks: Number(editSlotForm.max_marks || 0),
          passing_marks: Number(editSlotForm.passing_marks || 0),
          room_note: editSlotForm.room_note,
        }),
      });
      setEditingSlot(null);
      onNotice("Exam timetable slot updated.");
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update timetable slot");
    }
  };

  const handleDeleteSlot = async (slot: ExamSchedule) => {
    onError("");
    try {
      await apiRequest<{ message: string }>(`/academics/schedules/${slot.id}`, {
        method: "DELETE",
      });
      onNotice(`Removed ${slot.subject_name} from timetable.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to delete slot");
    }
  };

  return (
    <div className="space-y-4">
      {!isAdmin && publishedPatterns.length > 0 && (
        <div className="rounded-2xl bg-sky-500/15 border border-sky-300/70 px-4 py-3 text-xs sm:text-sm font-semibold text-sky-950 flex items-center gap-2.5">
          <BellRing className="h-4 w-4 text-blue-700 shrink-0" />
          <span>
            Published Exam Timetables ({selectedYearName}):{" "}
            {publishedPatterns.map((p) => `${p.program_level} – ${p.name}`).join(" | ")}
          </span>
        </div>
      )}

      <div className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-blue-600" />
              Examination Timetable &amp; Scheduling · {selectedYearName}
            </h3>
            <p className="text-xs text-slate-600">
              {isAdmin
                ? "Schedule subject exam dates, timings, invigilators/subject teachers, and publish timetables to Teachers & Parents."
                : "Official published examination timetable for your classes."}
            </p>
          </div>
          {isAdmin && activePattern && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold border ${
                  activePattern.is_timetable_published
                    ? "bg-emerald-100 border-emerald-300 text-emerald-900"
                    : "bg-amber-100 border-amber-300 text-amber-900"
                }`}
              >
                {activePattern.is_timetable_published ? (
                  <>
                    <Globe className="h-3.5 w-3.5" /> Published
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" /> Draft (Hidden from Parents)
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => handlePublishToggle(!activePattern.is_timetable_published)}
                className={`rounded-2xl px-4 py-2 text-xs font-bold text-white shadow ${
                  activePattern.is_timetable_published
                    ? "bg-slate-700 hover:bg-slate-800"
                    : "bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110"
                }`}
              >
                {activePattern.is_timetable_published ? "Unpublish Timetable" : "Publish Timetable"}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Filter Class / Standard
            </label>
            <select
              value={selectedRoomFilter}
              onChange={(e) => {
                setSelectedRoomFilter(e.target.value);
                setSelectedPatternId(0);
              }}
              className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="ALL">All Accessible Classes</option>
              {classrooms.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.program_level} · {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Select Examination Pattern
            </label>
            <select
              value={activePattern?.id || 0}
              onChange={(e) => setSelectedPatternId(Number(e.target.value))}
              className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
            >
              {visiblePatterns.length === 0 && <option value={0}>No exam patterns available</option>}
              {visiblePatterns.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.program_level} — {p.name} ({p.is_timetable_published ? "Published" : "Draft"})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {isAdmin && activePattern && (
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="font-extrabold text-sm text-slate-900">
              Schedule Paper for {activePattern.program_level} · {activePattern.name}
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={autoDate}
                onChange={(e) => setAutoDate(e.target.value)}
                className="glass-input rounded-xl px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleAutoSchedule}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <Wand2 className="h-3.5 w-3.5" /> Auto-Schedule Subjects
              </button>
            </div>
          </div>

          <form onSubmit={handleSchedulePaper} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={slotForm.subject_id || classSubjects[0]?.id || 0}
              onChange={(e) => setSlotForm({ ...slotForm, subject_id: Number(e.target.value) })}
              className="glass-input rounded-2xl px-3 py-2 text-sm"
            >
              {classSubjects.length === 0 && <option value={0}>No active subjects in class</option>}
              {classSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={slotForm.exam_date}
              onChange={(e) => setSlotForm({ ...slotForm, exam_date: e.target.value })}
              className="glass-input rounded-2xl px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                required
                value={slotForm.start_time}
                onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })}
                className="glass-input rounded-2xl px-2.5 py-2 text-xs"
              />
              <input
                type="time"
                required
                value={slotForm.end_time}
                onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })}
                className="glass-input rounded-2xl px-2.5 py-2 text-xs"
              />
            </div>
            <select
              value={slotForm.teacher_id}
              onChange={(e) => setSlotForm({ ...slotForm, teacher_id: e.target.value })}
              className="glass-input rounded-2xl px-3 py-2 text-sm"
            >
              <option value="">Default Subject Teacher</option>
              {teachers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.full_name}
                </option>
              ))}
            </select>
            {activePattern.assessment_type === "MARKS" && (
              <>
                <input
                  type="number"
                  min={1}
                  placeholder={`Max Marks (Default ${activePattern.default_max_marks})`}
                  value={slotForm.max_marks}
                  onChange={(e) => setSlotForm({ ...slotForm, max_marks: e.target.value })}
                  className="glass-input rounded-2xl px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  placeholder={`Passing (Default ${activePattern.default_passing_marks})`}
                  value={slotForm.passing_marks}
                  onChange={(e) => setSlotForm({ ...slotForm, passing_marks: e.target.value })}
                  className="glass-input rounded-2xl px-3 py-2 text-sm"
                />
              </>
            )}
            <input
              placeholder="Room / Assessment Note"
              value={slotForm.room_note}
              onChange={(e) => setSlotForm({ ...slotForm, room_note: e.target.value })}
              className="glass-input rounded-2xl px-3 py-2 text-sm"
            />
            <button type="submit" className="glass-btn-primary rounded-2xl px-4 py-2 text-xs font-bold">
              + Add to Timetable
            </button>
          </form>
        </div>
      )}

      {/* Timetable Table */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/60 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
              <tr>
                <th className="px-5 py-3.5">Date &amp; Time</th>
                <th className="px-5 py-3.5">Class &amp; Exam</th>
                <th className="px-5 py-3.5">Subject</th>
                <th className="px-5 py-3.5">Marks / Mode</th>
                <th className="px-5 py-3.5">Teacher</th>
                <th className="px-5 py-3.5">Room / Note</th>
                {isAdmin && <th className="px-5 py-3.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/60">
              {filteredSchedules.map((slot) => (
                <tr key={slot.id} className="hover:bg-white/45">
                  <td className="px-5 py-3 text-xs">
                    <p className="font-extrabold text-slate-900">{slot.exam_date}</p>
                    <p className="text-slate-600">
                      {slot.start_time} – {slot.end_time}
                    </p>
                  </td>
                  <td className="px-5 py-3 text-xs">
                    <p className="font-bold text-blue-900">{slot.program_level}</p>
                    <p className="text-slate-600">{slot.exam_pattern_name}</p>
                  </td>
                  <td className="px-5 py-3">
                    <span className="font-bold text-slate-900">{slot.subject_name}</span>{" "}
                    <span className="font-mono text-[11px] text-blue-700">{slot.subject_code}</span>
                  </td>
                  <td className="px-5 py-3 text-xs font-bold">
                    {slot.assessment_type === "GRADE_SKILL" ? (
                      <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-amber-900">
                        Skill Assessment
                      </span>
                    ) : (
                      <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-blue-900">
                        Max {slot.max_marks} · Pass {slot.passing_marks}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-700">
                    {slot.teacher_name ? (
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" /> {slot.teacher_name}
                      </span>
                    ) : (
                      <span className="text-slate-400">Unassigned</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">{slot.room_note || "—"}</td>
                  {isAdmin && (
                    <td className="px-5 py-3 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditSlot(slot)}
                        className="rounded-xl bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-bold text-blue-800"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlot(slot)}
                        className="rounded-xl bg-rose-500/15 border border-rose-300 px-2.5 py-1 text-xs font-bold text-rose-800"
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {filteredSchedules.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-5 py-8 text-center text-sm text-slate-500">
                    {isAdmin
                      ? "No papers scheduled for this exam pattern yet. Add a paper or click 'Auto-Schedule Subjects'."
                      : "No published exam timetable is available for your classes yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isAdmin && editingSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveSlotEdit}
            className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">Edit Exam Slot · {editingSlot.subject_name}</h3>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="rounded-full p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Exam Date</label>
                <input
                  type="date"
                  required
                  value={editSlotForm.exam_date}
                  onChange={(e) => setEditSlotForm({ ...editSlotForm, exam_date: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Start Time</label>
                <input
                  type="time"
                  required
                  value={editSlotForm.start_time}
                  onChange={(e) => setEditSlotForm({ ...editSlotForm, start_time: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">End Time</label>
                <input
                  type="time"
                  required
                  value={editSlotForm.end_time}
                  onChange={(e) => setEditSlotForm({ ...editSlotForm, end_time: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Assigned Teacher</label>
                <select
                  value={editSlotForm.teacher_id}
                  onChange={(e) => setEditSlotForm({ ...editSlotForm, teacher_id: e.target.value })}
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
              {editingSlot.assessment_type === "MARKS" && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Max Marks</label>
                    <input
                      type="number"
                      min={1}
                      value={editSlotForm.max_marks}
                      onChange={(e) => setEditSlotForm({ ...editSlotForm, max_marks: e.target.value })}
                      className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Passing Marks</label>
                    <input
                      type="number"
                      min={0}
                      value={editSlotForm.passing_marks}
                      onChange={(e) =>
                        setEditSlotForm({ ...editSlotForm, passing_marks: e.target.value })
                      }
                      className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                    />
                  </div>
                </>
              )}
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Room / Note</label>
                <input
                  value={editSlotForm.room_note}
                  onChange={(e) => setEditSlotForm({ ...editSlotForm, room_note: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Save Timetable Slot
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
