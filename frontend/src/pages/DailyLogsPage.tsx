import React, { useEffect, useState } from "react";
import { AlertTriangle, BookOpenCheck, Plus, Utensils } from "lucide-react";
import { apiRequest } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { Child, DailyLog } from "../types";

export const DailyLogsPage: React.FC = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    child_id: 0,
    log_date: "2026-12-14",
    mood: "Happy",
    meal_status: "All" as "All" | "Half" | "None",
    meal_notes: "",
    nap_duration: "",
    potty_status: "",
    activities_summary: "",
    teacher_notes: "",
  });

  const loadData = async () => {
    const [logList, kids] = await Promise.all([
      apiRequest<DailyLog[]>("/daily-logs"),
      apiRequest<Child[]>("/children"),
    ]);
    setLogs(logList);
    setChildren(kids);
    if (kids.length > 0 && form.child_id === 0) {
      setForm((prev) => ({ ...prev, child_id: kids[0].id }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const canCreate = user?.role === "ADMIN" || user?.role === "TEACHER";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest<DailyLog>("/daily-logs", {
      method: "POST",
      body: JSON.stringify(form),
    });
    setShowForm(false);
    setForm((prev) => ({
      ...prev,
      meal_notes: "",
      nap_duration: "",
      potty_status: "",
      activities_summary: "",
      teacher_notes: "",
    }));
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Daily Activity Diary</h2>
          <p className="text-sm text-slate-600">
            Meals, naps, potty updates, mood, and classroom learning notes shared with parents.
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowForm((s) => !s)}
            className="glass-btn-primary inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold"
          >
            <Plus className="h-4 w-4" />
            {showForm ? "Close" : "Add Daily Report"}
          </button>
        )}
      </div>

      {showForm && canCreate && (
        <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-extrabold text-slate-900">Log Daily Activity</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={form.child_id}
              onChange={(e) => setForm({ ...form, child_id: Number(e.target.value) })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name} ({c.classroom_name})
                </option>
              ))}
            </select>
            <input
              type="date"
              value={form.log_date}
              onChange={(e) => setForm({ ...form, log_date: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <select
              value={form.mood}
              onChange={(e) => setForm({ ...form, mood: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="Happy">Happy</option>
              <option value="Calm">Calm</option>
              <option value="Sleepy">Sleepy</option>
              <option value="Fussy">Fussy</option>
            </select>
            <select
              value={form.meal_status}
              onChange={(e) =>
                setForm({ ...form, meal_status: e.target.value as "All" | "Half" | "None" })
              }
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="All">Meals: All</option>
              <option value="Half">Meals: Half</option>
              <option value="None">Meals: None</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              placeholder="Meal notes (e.g. Ate fruit salad & idli)"
              value={form.meal_notes}
              onChange={(e) => setForm({ ...form, meal_notes: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              placeholder="Nap duration (e.g. 11:30 AM - 12:20 PM)"
              value={form.nap_duration}
              onChange={(e) => setForm({ ...form, nap_duration: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              placeholder="Potty / diaper status"
              value={form.potty_status}
              onChange={(e) => setForm({ ...form, potty_status: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              required
              placeholder="Activities summary (painting, rhymes, blocks...)"
              value={form.activities_summary}
              onChange={(e) => setForm({ ...form, activities_summary: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Teacher notes for parents"
            value={form.teacher_notes}
            onChange={(e) => setForm({ ...form, teacher_notes: e.target.value })}
            className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
          />

          <button type="submit" className="glass-btn-primary rounded-2xl px-5 py-2.5 text-sm font-bold">
            Publish to Parent Diary
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {logs.map((log) => (
          <div key={log.id} className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center shrink-0">
                  <BookOpenCheck className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900">{log.child_name}</h3>
                  <p className="text-xs text-slate-600">
                    {log.classroom_name} · {log.log_date} · Mood: <strong>{log.mood}</strong>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Utensils className="h-3.5 w-3.5 text-slate-500" />
                <StatusBadge value={log.meal_status} />
              </div>
            </div>

            {log.allergies && log.allergies.toLowerCase() !== "none" && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 bg-rose-500/15 border border-rose-300/70 rounded-2xl px-3 py-1.5">
                <AlertTriangle className="h-3.5 w-3.5" /> Allergy: {log.allergies}
              </div>
            )}

            <div className="glass-subcard rounded-2xl p-3.5 text-xs text-slate-700 space-y-1.5">
              <p>
                <strong>Meals:</strong> {log.meal_notes || log.meal_status}
              </p>
              <p>
                <strong>Nap:</strong> {log.nap_duration || "—"}
              </p>
              <p>
                <strong>Potty / Diaper:</strong> {log.potty_status || "—"}
              </p>
              <p>
                <strong>Activities:</strong> {log.activities_summary || "—"}
              </p>
              {log.teacher_notes && (
                <p className="rounded-xl bg-white/75 border border-white p-2.5 text-slate-700 italic mt-1">
                  "{log.teacher_notes}"
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
