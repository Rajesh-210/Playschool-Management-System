import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Moon,
  Palette,
  Plus,
  Smile,
  Sparkles,
  Utensils,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { useAuth } from "../context/AuthContext";
import type { Child, Classroom, DailyLog } from "../types";

const AVATAR_GRADIENTS = [
  "from-amber-400 to-orange-500",
  "from-sky-400 to-blue-600",
  "from-violet-400 to-purple-600",
  "from-emerald-400 to-teal-600",
];

const MOOD_PILLS: Record<string, string> = {
  Happy: "bg-amber-400/20 border-amber-300/70 text-amber-900",
  Calm: "bg-sky-400/20 border-sky-300/70 text-sky-900",
  Sleepy: "bg-violet-400/20 border-violet-300/70 text-violet-900",
  Fussy: "bg-rose-400/20 border-rose-300/70 text-rose-900",
};

export const DailyLogsPage: React.FC = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [roomFilter, setRoomFilter] = useState("ALL");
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
    const [logList, kids, rooms] = await Promise.all([
      apiRequest<DailyLog[]>("/daily-logs"),
      apiRequest<Child[]>("/children"),
      apiRequest<Classroom[]>("/classrooms"),
    ]);
    setLogs(logList);
    setChildren(kids);
    setClassrooms(rooms);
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

  const filteredLogs = logs.filter(
    (log) => roomFilter === "ALL" || log.classroom_name === roomFilter
  );

  const happyCount = logs.filter((l) => l.mood === "Happy").length;
  const fullMealCount = logs.filter((l) => l.meal_status === "All").length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Child Wellness & Activities"
        title="Parent Daily Activity Diary"
        subtitle="Meals, naps, potty updates, mood, and classroom learning highlights shared with parents."
        actions={
          canCreate ? (
            <button
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg hover:brightness-110 transition"
            >
              <Plus className="h-4 w-4" />
              {showForm ? "Close" : "Add Entry"}
            </button>
          ) : undefined
        }
        stats={[
          { label: "Total Entries", value: logs.length, tone: "cyan" },
          { label: "Happy Mood", value: happyCount, tone: "amber" },
          { label: "Full Meals", value: fullMealCount, tone: "emerald" },
          { label: "Classrooms", value: classrooms.length, tone: "cyan" },
        ]}
      />

      {/* Classroom Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setRoomFilter("ALL")}
          className={`rounded-2xl px-4 py-1.5 text-xs font-bold transition ${
            roomFilter === "ALL"
              ? "glass-btn-primary"
              : "glass-subcard text-slate-700 hover:bg-white/85"
          }`}
        >
          All Classrooms
        </button>
        {classrooms.map((room) => (
          <button
            key={room.id}
            onClick={() => setRoomFilter(room.name)}
            className={`rounded-2xl px-4 py-1.5 text-xs font-bold transition ${
              roomFilter === room.name
                ? "glass-btn-primary"
                : "glass-subcard text-slate-700 hover:bg-white/85"
            }`}
          >
            {room.program_level} · {room.name}
          </button>
        ))}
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

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredLogs.map((log, idx) => {
          const initials = log.child_name
            .split(" ")
            .map((w) => w[0])
            .slice(0, 2)
            .join("")
            .toUpperCase();
          const avatarGradient = AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length];
          const moodStyle = MOOD_PILLS[log.mood] || "bg-sky-400/20 border-sky-300/70 text-sky-900";

          return (
            <div key={log.id} className="glass-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className={`icon-3d-badge h-11 w-11 rounded-full bg-gradient-to-br ${avatarGradient} text-white font-extrabold text-sm flex items-center justify-center shrink-0 border-2 border-white/85`}
                  >
                    {initials}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900">{log.child_name}</h3>
                    <p className="text-xs font-medium text-slate-600">
                      {log.classroom_name} · {log.log_date}
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-bold ${moodStyle}`}
                >
                  <Smile className="h-3.5 w-3.5" />
                  {log.mood}
                </span>
              </div>

              {log.allergies && log.allergies.toLowerCase() !== "none" && (
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 bg-rose-500/15 border border-rose-300/70 rounded-2xl px-3 py-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> Allergy: {log.allergies}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                <div className="glass-subcard rounded-2xl p-2.5 flex items-start gap-2">
                  <Palette className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">Activities</p>
                    <p className="text-slate-600">{log.activities_summary || "—"}</p>
                  </div>
                </div>
                <div className="glass-subcard rounded-2xl p-2.5 flex items-start gap-2">
                  <Utensils className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">Meals ({log.meal_status})</p>
                    <p className="text-slate-600">{log.meal_notes || log.meal_status}</p>
                  </div>
                </div>
                <div className="glass-subcard rounded-2xl p-2.5 flex items-start gap-2">
                  <Moon className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">Nap Time</p>
                    <p className="text-slate-600">{log.nap_duration || "—"}</p>
                  </div>
                </div>
                <div className="glass-subcard rounded-2xl p-2.5 flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">Potty / Care</p>
                    <p className="text-slate-600">{log.potty_status || "—"}</p>
                  </div>
                </div>
              </div>

              {log.teacher_notes && (
                <div className="rounded-2xl bg-sky-500/10 border border-sky-200/70 p-3 text-xs text-slate-800 italic">
                  "{log.teacher_notes}"
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
