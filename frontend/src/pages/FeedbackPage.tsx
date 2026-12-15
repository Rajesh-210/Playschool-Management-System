import React, { useEffect, useState } from "react";
import { CheckCircle2, Clock, MessageSquareHeart, Plus, Send, Trash2, UserCheck } from "lucide-react";
import { apiRequest } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { Child, FeedbackStatus, FeedbackTeacher, ParentFeedback } from "../types";

const CATEGORIES = [
  "Academics",
  "Care & Safety",
  "Meals & Hygiene",
  "Transport & Pickup",
  "Fees & Admin",
  "General",
];

const STATUS_LABELS: Record<FeedbackStatus, string> = {
  OPEN: "Pending",
  IN_REVIEW: "In Progress",
  RESOLVED: "Resolved",
};

export const FeedbackPage: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<ParentFeedback[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [teachers, setTeachers] = useState<FeedbackTeacher[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  const [form, setForm] = useState({
    child_id: "",
    teacher_id: "",
    category: "Academics",
    subject: "",
    message: "",
  });

  const loadData = async () => {
    const [fbList, kids, tList] = await Promise.all([
      apiRequest<ParentFeedback[]>("/feedback"),
      apiRequest<Child[]>("/children"),
      apiRequest<FeedbackTeacher[]>("/feedback/teachers"),
    ]);
    setItems(fbList);
    setChildren(kids);
    setTeachers(tList);
    setForm((prev) => ({
      ...prev,
      child_id: prev.child_id || (kids.length > 0 ? String(kids[0].id) : ""),
      teacher_id: prev.teacher_id || (tList.length > 0 ? String(tList[0].id) : ""),
    }));
  };

  useEffect(() => {
    loadData();
  }, []);

  const isStaff = user?.role === "ADMIN" || user?.role === "TEACHER";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiRequest<ParentFeedback>("/feedback", {
        method: "POST",
        body: JSON.stringify({
          child_id: form.child_id ? Number(form.child_id) : null,
          teacher_id: form.teacher_id ? Number(form.teacher_id) : null,
          category: form.category,
          subject: form.subject,
          message: form.message,
        }),
      });
      setForm((prev) => ({ ...prev, subject: "", message: "" }));
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit feedback");
    }
  };

  const handleReply = async (id: number, status: FeedbackStatus) => {
    setError("");
    try {
      await apiRequest<ParentFeedback>(`/feedback/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          staff_response: replyDrafts[id] || "",
        }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update feedback");
    }
  };

  const handleDelete = async (id: number) => {
    setError("");
    try {
      await apiRequest<{ message: string }>(`/feedback/${id}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete feedback");
    }
  };

  const filtered = items.filter((i) => statusFilter === "ALL" || i.status === statusFilter);
  const openCount = items.filter((i) => i.status === "OPEN").length;
  const reviewCount = items.filter((i) => i.status === "IN_REVIEW").length;
  const resolvedCount = items.filter((i) => i.status === "RESOLVED").length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Parent Care & Communication"
        title="Parent Feedback & Concerns"
        subtitle={
          user?.role === "ADMIN"
            ? "Monitor all school-wide parent concerns, assigned teachers, statuses, and resolutions."
            : user?.role === "TEACHER"
              ? "Review parent concerns assigned to you and update progress or resolution notes."
              : "Select your child's concerned teacher and share academic or care feedback."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-2xl bg-white/95 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none"
            >
              <option value="ALL">All Concerns</option>
              <option value="OPEN">Pending</option>
              <option value="IN_REVIEW">In Progress</option>
              <option value="RESOLVED">Resolved</option>
            </select>
            {user?.role === "PARENT" && (
              <button
                type="button"
                onClick={() => setShowForm((s) => !s)}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg hover:brightness-110 transition"
              >
                <Plus className="h-4 w-4" />
                {showForm ? "Close Form" : "Share Feedback / Concern"}
              </button>
            )}
          </div>
        }
        stats={[
          { label: "Total Concerns", value: items.length, tone: "cyan" },
          { label: "Pending", value: openCount, tone: openCount > 0 ? "rose" : "emerald" },
          { label: "In Progress", value: reviewCount, tone: "amber" },
          { label: "Resolved", value: resolvedCount, tone: "emerald" },
        ]}
      />

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-300/70 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      {user?.role === "PARENT" && (showForm || items.length === 0) && (
        <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white flex items-center justify-center">
              <MessageSquareHeart className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900">Submit Parent Feedback or Concern</h3>
              <p className="text-xs text-slate-500">
                Select the concerned teacher so they can review and respond directly (monitored by Principal).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={form.child_id}
              onChange={(e) => setForm({ ...form, child_id: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="">General / Campus Feedback</option>
              {children.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  Student: {c.first_name} {c.last_name} ({c.program_level})
                </option>
              ))}
            </select>
            <select
              value={form.teacher_id}
              onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="">Teacher: Any / Principal</option>
              {teachers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  Teacher: {t.full_name}
                </option>
              ))}
            </select>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  Category: {cat}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Subject (e.g. Reading Fluency Support)"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
          </div>

          <textarea
            required
            rows={3}
            placeholder="Write your concern or feedback (e.g., My child is not reading properly, please take special care and share daily practice tips...)"
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              className="glass-btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold"
            >
              <Send className="h-4 w-4" /> Submit Concern
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((item) => (
          <div key={item.id} className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-extrabold text-blue-800">
                    {item.category}
                  </span>
                  <h3 className="font-extrabold text-base text-slate-900 mt-1">{item.subject}</h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <StatusBadge value={STATUS_LABELS[item.status] || item.status} />
                  {(user?.role === "ADMIN" || (user?.role === "PARENT" && item.status === "OPEN")) && (
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => handleDelete(item.id)}
                      className="rounded-xl p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-3 text-[11px] space-y-1 text-slate-700">
                <p>
                  <strong>Parent:</strong> {item.parent_name}
                </p>
                <p>
                  <strong>Student:</strong> {item.child_name}
                  {item.classroom_name ? ` (${item.classroom_name})` : ""}
                </p>
                <p className="flex items-center gap-1.5 text-blue-900 font-semibold">
                  <UserCheck className="h-3.5 w-3.5 text-blue-600" />
                  <span>
                    <strong>Assigned Teacher:</strong> {item.teacher_name || "Unassigned"}
                  </span>
                </p>
                {item.responder_name && (
                  <p className="text-emerald-800 font-semibold">
                    <strong>Resolved / Updated By:</strong> {item.responder_name}
                  </p>
                )}
              </div>

              <div className="glass-subcard rounded-2xl p-3.5 text-xs text-slate-700 leading-relaxed">
                {item.message}
              </div>

              {item.staff_response && (
                <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 p-3.5 text-xs space-y-1">
                  <p className="font-extrabold text-emerald-900">
                    Resolution Details {item.responder_name ? `(${item.responder_name})` : ""}
                  </p>
                  <p className="text-emerald-950">{item.staff_response}</p>
                </div>
              )}
            </div>

            {isStaff && (
              <div className="pt-2 border-t border-slate-200/70 space-y-2">
                <input
                  placeholder="Write teacher/principal resolution note..."
                  value={replyDrafts[item.id] ?? item.staff_response}
                  onChange={(e) => setReplyDrafts({ ...replyDrafts, [item.id]: e.target.value })}
                  className="glass-input w-full rounded-xl px-3 py-1.5 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleReply(item.id, "IN_REVIEW")}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 transition"
                  >
                    <Clock className="h-3 w-3" /> In Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReply(item.id, "RESOLVED")}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 transition"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Resolve
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-500 col-span-full">
            No parent feedback or concerns in this view yet.
          </div>
        )}
      </div>
    </div>
  );
};
