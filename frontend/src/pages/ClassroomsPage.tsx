import React, { useEffect, useState } from "react";
import { Building2, Plus, Users } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Classroom, User } from "../types";

export const ClassroomsPage: React.FC = () => {
  const { user } = useAuth();
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    program_level: "Playgroup",
    age_group: "1.8 – 2.5 yrs",
    capacity: 15,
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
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
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Classrooms & Programs</h2>
          <p className="text-sm text-slate-500">
            Playgroup, Nursery, LKG, and UKG capacity and lead teacher assignments.
          </p>
        </div>
        {user?.role === "ADMIN" && (
          <button
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            {showForm ? "Close" : "Add Classroom"}
          </button>
        )}
      </div>

      {showForm && user?.role === "ADMIN" && (
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-amber-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
          <input
            required
            placeholder="Room Name (e.g. Blossom Room)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={form.program_level}
            onChange={(e) => setForm({ ...form, program_level: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="Playgroup">Playgroup</option>
            <option value="Nursery">Nursery</option>
            <option value="LKG">LKG</option>
            <option value="UKG">UKG</option>
          </select>
          <input
            required
            placeholder="Age Group"
            value={form.age_group}
            onChange={(e) => setForm({ ...form, age_group: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={form.lead_teacher_id}
            onChange={(e) => setForm({ ...form, lead_teacher_id: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Create
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {classrooms.map((room) => {
          const pct = Math.min(100, Math.round((room.enrolled_count / room.capacity) * 100));
          return (
            <div key={room.id} className="bg-white rounded-2xl border border-amber-100 p-5 shadow-xs space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-100 text-orange-600 flex items-center justify-center">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{room.name}</h3>
                    <p className="text-xs text-slate-500">
                      {room.program_level} · Age {room.age_group}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                  {room.lead_teacher_name || "Unassigned"}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> Enrolled Students
                  </span>
                  <span className="font-semibold">
                    {room.enrolled_count} / {room.capacity} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
