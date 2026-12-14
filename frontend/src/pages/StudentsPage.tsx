import React, { useEffect, useState } from "react";
import { AlertTriangle, Phone, Plus, Search, ShieldCheck, UserCheck } from "lucide-react";
import { apiRequest } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { Child, Classroom, User } from "../types";

export const StudentsPage: React.FC = () => {
  const { user } = useAuth();
  const [children, setChildren] = useState<Child[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [parents, setParents] = useState<User[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [roomFilter, setRoomFilter] = useState<string>("ALL");
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    date_of_birth: "2023-05-10",
    gender: "Female",
    blood_group: "O+",
    allergies: "None",
    medical_notes: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    authorized_pickup_persons: "",
    parent_id: 0,
    classroom_id: 0,
  });

  const loadData = async () => {
    const [kids, rooms] = await Promise.all([
      apiRequest<Child[]>("/children"),
      apiRequest<Classroom[]>("/classrooms"),
    ]);
    setChildren(kids);
    setClassrooms(rooms);
    if (rooms.length > 0 && form.classroom_id === 0) {
      setForm((prev) => ({ ...prev, classroom_id: rooms[0].id }));
    }
    if (user?.role === "ADMIN") {
      const parentList = await apiRequest<User[]>("/users?role=PARENT");
      setParents(parentList);
      if (parentList.length > 0 && form.parent_id === 0) {
        setForm((prev) => ({ ...prev, parent_id: parentList[0].id }));
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiRequest<Child>("/children", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setShowForm(false);
      setForm((prev) => ({
        ...prev,
        first_name: "",
        last_name: "",
        allergies: "None",
        medical_notes: "",
        emergency_contact_name: "",
        emergency_contact_phone: "",
        authorized_pickup_persons: "",
      }));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to admit student");
    }
  };

  const filteredChildren = children.filter((c) => {
    const fullName = `${c.first_name} ${c.last_name}`.toLowerCase();
    const matchesSearch = fullName.includes(searchQuery.toLowerCase());
    const matchesRoom = roomFilter === "ALL" || String(c.classroom_id) === roomFilter;
    return matchesSearch && matchesRoom;
  });

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Students & Safety Profiles</h2>
          <p className="text-sm text-slate-600">
            Allergies, emergency contacts, and authorized pickup guardians.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search student..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="glass-input rounded-2xl pl-9 pr-3.5 py-2 text-sm"
            />
          </div>
          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="glass-input rounded-2xl px-3 py-2 text-sm"
          >
            <option value="ALL">All Classrooms</option>
            {classrooms.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
          {user?.role === "ADMIN" && (
            <button
              onClick={() => setShowForm((s) => !s)}
              className="glass-btn-primary inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold"
            >
              <Plus className="h-4 w-4" />
              {showForm ? "Close Form" : "Admit Student"}
            </button>
          )}
        </div>
      </div>

      {showForm && user?.role === "ADMIN" && (
        <form onSubmit={handleAdmit} className="glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-extrabold text-slate-900">New Student Admission</h3>
          {error && <p className="text-sm text-rose-700 font-semibold">{error}</p>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              required
              placeholder="First Name"
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              required
              placeholder="Last Name"
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
            </select>
            <input
              placeholder="Blood Group (e.g. O+)"
              value={form.blood_group}
              onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              placeholder="Allergies (or None)"
              value={form.allergies}
              onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <select
              value={form.classroom_id}
              onChange={(e) => setForm({ ...form, classroom_id: Number(e.target.value) })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.program_level})
                </option>
              ))}
            </select>
            <select
              value={form.parent_id}
              onChange={(e) => setForm({ ...form, parent_id: Number(e.target.value) })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  Parent: {p.full_name}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Emergency Contact Name"
              value={form.emergency_contact_name}
              onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              required
              placeholder="Emergency Contact Phone"
              value={form.emergency_contact_phone}
              onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              required
              placeholder="Authorized Pickup Persons"
              value={form.authorized_pickup_persons}
              onChange={(e) => setForm({ ...form, authorized_pickup_persons: e.target.value })}
              className="md:col-span-2 glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="glass-btn-primary rounded-2xl px-5 py-2.5 text-sm font-bold"
          >
            Save Admission
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredChildren.map((child) => {
          const hasAllergy = child.allergies && child.allergies.toLowerCase() !== "none";
          return (
            <div key={child.id} className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {child.first_name} {child.last_name}
                  </h3>
                  <p className="text-xs font-medium text-slate-600">
                    {child.classroom_name} ({child.program_level}) · DOB: {child.date_of_birth} · Blood:{" "}
                    {child.blood_group}
                  </p>
                </div>
                <StatusBadge value={child.status} />
              </div>

              {hasAllergy ? (
                <div className="flex items-center gap-2 rounded-2xl bg-rose-500/15 border border-rose-300/70 px-3 py-2 text-xs text-rose-900 font-bold">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                  Allergy Alert: {child.allergies}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/12 border border-emerald-300/60 px-3 py-2 text-xs text-emerald-900 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  No known allergies
                </div>
              )}

              <div className="glass-subcard rounded-2xl p-3 text-xs text-slate-700 space-y-1.5">
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-sky-600" />
                  <span>
                    <strong>Parent:</strong> {child.parent_name} ({child.parent_phone})
                  </span>
                </p>
                <p>
                  <strong>Emergency Contact:</strong> {child.emergency_contact_name} (
                  {child.emergency_contact_phone})
                </p>
                <p className="flex items-center gap-2">
                  <UserCheck className="h-3.5 w-3.5 text-sky-600" />
                  <span>
                    <strong>Authorized Pickup:</strong> {child.authorized_pickup_persons}
                  </span>
                </p>
                {child.medical_notes && (
                  <p className="text-slate-500 italic pt-0.5">Note: {child.medical_notes}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
