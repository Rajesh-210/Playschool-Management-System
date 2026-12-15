import React, { useEffect, useState } from "react";
import { Building2, Plus, Users } from "lucide-react";
import { apiRequest } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { STANDARD_CATALOG } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import type { Classroom, User } from "../types";

const POD_STYLES = [
  { card: "pod-mint", bar: "from-emerald-500 to-teal-500", icon: "bg-emerald-600 text-white" },
  { card: "pod-sky", bar: "from-sky-500 to-blue-600", icon: "bg-blue-600 text-white" },
  { card: "pod-amber", bar: "from-amber-500 to-orange-500", icon: "bg-amber-600 text-white" },
  { card: "pod-violet", bar: "from-violet-500 to-purple-600", icon: "bg-violet-600 text-white" },
  { card: "pod-rose", bar: "from-rose-500 to-pink-600", icon: "bg-rose-600 text-white" },
];
const STAGES = [
  "Pre-Primary",
  "Primary (1st – 5th Std)",
  "Middle & Senior (6th – 12th Std)",
] as const;

export const ClassroomsPage: React.FC = () => {
  const { user } = useAuth();
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    program_level: "1st Std",
    age_group: "5.5 – 6.5 yrs",
    capacity: 25,
    lead_teacher_id: 0,
  });

  const loadData = async () => {
    const rooms = await apiRequest<Classroom[]>("/classrooms");
    setClassrooms(rooms);
    if (user?.role === "ADMIN") {
      const tList = await apiRequest<User[]>("/users?role=TEACHER");
      setTeachers(tList);
      if (tList.length > 0 && form.lead_teacher_id === 0) {
        setForm((prev) => ({ ...prev, lead_teacher_id: tList[0].id }));
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleProgramChange = (level: string) => {
    const matched = STANDARD_CATALOG.find((s) => s.label === level);
    setForm((prev) => ({
      ...prev,
      program_level: level,
      age_group: matched ? matched.defaultAgeGroup : prev.age_group,
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiRequest<Classroom>("/classrooms", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          lead_teacher_id: form.lead_teacher_id || null,
        }),
      });
      setShowForm(false);
      setForm((prev) => ({ ...prev, name: "" }));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create classroom");
    }
  };

  const handleAssignTeacher = async (classroomId: number, teacherId: string) => {
    setError("");
    try {
      await apiRequest<Classroom>(`/classrooms/${classroomId}`, {
        method: "PATCH",
        body: JSON.stringify({
          lead_teacher_id: teacherId ? Number(teacherId) : null,
        }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign teacher");
    }
  };

  const totalEnrolled = classrooms.reduce((s, r) => s + r.enrolled_count, 0);
  const totalCapacity = classrooms.reduce((s, r) => s + r.capacity, 0);
  const occupancyPct = totalCapacity > 0 ? Math.round((totalEnrolled / totalCapacity) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Standards & Capacity"
        title="Classrooms & Standards"
        subtitle="Pre-Primary (Playgroup–UKG) & Primary (1st–5th Std), ready to expand up to 12th Std."
        actions={
          user?.role === "ADMIN" ? (
            <button
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg hover:brightness-110 transition"
            >
              <Plus className="h-4 w-4" />
              {showForm ? "Close" : "Add Classroom / Std"}
            </button>
          ) : undefined
        }
        stats={[
          { label: "Active Standards", value: classrooms.length, tone: "cyan" },
          { label: "Enrolled Learners", value: totalEnrolled, tone: "emerald" },
          { label: "Total Seat Capacity", value: totalCapacity, tone: "amber" },
          { label: "Campus Occupancy", value: `${occupancyPct}%`, tone: "emerald" },
        ]}
      />

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-300/70 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      {showForm && user?.role === "ADMIN" && (
        <form
          onSubmit={handleCreate}
          className="glass-panel rounded-3xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3"
        >
          <input
            required
            placeholder="Room Name (e.g. Pioneer Room)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm md:col-span-2"
          />
          <select
            value={form.program_level}
            onChange={(e) => handleProgramChange(e.target.value)}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          >
            {STAGES.map((stage) => (
              <optgroup key={stage} label={stage}>
                {STANDARD_CATALOG.filter((s) => s.stage === stage).map((std) => (
                  <option key={std.label} value={std.label}>
                    {std.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <input
            required
            placeholder="Age Group"
            value={form.age_group}
            onChange={(e) => setForm({ ...form, age_group: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            max={100}
            required
            placeholder="Capacity"
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          />
          <div className="flex gap-2">
            <select
              value={form.lead_teacher_id}
              onChange={(e) => setForm({ ...form, lead_teacher_id: Number(e.target.value) })}
              className="glass-input flex-1 rounded-2xl px-3 py-2 text-sm min-w-0"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
            <button type="submit" className="glass-btn-primary rounded-2xl px-4 py-2 text-sm font-bold shrink-0">
              Add
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
        {classrooms.map((room, idx) => {
          const pct = room.capacity > 0 ? Math.min(100, Math.round((room.enrolled_count / room.capacity) * 100)) : 0;
          const style = POD_STYLES[idx % POD_STYLES.length];
          return (
            <div key={room.id} className={`${style.card} rounded-[1.8rem] p-5 text-slate-900 space-y-4`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className={`h-11 w-11 rounded-2xl ${style.icon} flex items-center justify-center shrink-0 shadow-sm`}>
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-lg leading-tight text-slate-900">{room.program_level}</h3>
                    <p className="text-xs font-semibold text-slate-600">
                      {room.name} · Age {room.age_group}
                    </p>
                  </div>
                </div>
                {user?.role === "ADMIN" ? (
                  <select
                    value={room.lead_teacher_id ? String(room.lead_teacher_id) : ""}
                    onChange={(e) => handleAssignTeacher(room.id, e.target.value)}
                    className="rounded-full bg-white/85 border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-800 focus:outline-none shadow-xs"
                    title="Assign Lead Teacher"
                  >
                    <option value="">Unassigned</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.full_name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="rounded-full bg-white/85 border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-800 shrink-0 shadow-xs">
                    {room.lead_teacher_name || "Unassigned"}
                  </span>
                )}
              </div>

              <div className="rounded-2xl bg-white/75 border border-white/90 p-3.5 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-800 mb-2">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Users className="h-3.5 w-3.5 text-slate-600" /> Enrolled Students
                  </span>
                  <span className="font-extrabold">
                    {room.enrolled_count} / {room.capacity} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
                  <div className={`h-full rounded-full bg-gradient-to-r ${style.bar}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
