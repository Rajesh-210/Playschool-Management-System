import React, { useEffect, useState } from "react";
import { AlertTriangle, Phone, Plus, ShieldAlert, UserCheck } from "lucide-react";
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Students & Safety Profiles</h2>
          <p className="text-sm text-slate-500">
            Allergies, emergency contacts, and authorized pickup guardians.
          </p>
        </div>
        {user?.role === "ADMIN" && (
          <button
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            {showForm ? "Close Form" : "Admit Student"}
          </button>
        )}
      </div>

      {showForm && user?.role === "ADMIN" && (
        <form onSubmit={handleAdmit} className="bg-white rounded-2xl border border-amber-200 p-5 space-y-4 shadow-xs">
          <h3 className="font-bold text-slate-900">New Student Admission</h3>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              required
              placeholder="First Name"
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Last Name"
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
            </select>
            <input
              placeholder="Blood Group (e.g. O+)"
              value={form.blood_group}
              onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="Allergies (or None)"
              value={form.allergies}
              onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={form.classroom_id}
              onChange={(e) => setForm({ ...form, classroom_id: Number(e.target.value) })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Emergency Contact Phone"
              value={form.emergency_contact_phone}
              onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Authorized Pickup Persons"
              value={form.authorized_pickup_persons}
              onChange={(e) => setForm({ ...form, authorized_pickup_persons: e.target.value })}
              className="md:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Save Admission
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {children.map((child) => {
          const hasAllergy = child.allergies && child.allergies.toLowerCase() !== "none";
          return (
            <div key={child.id} className="bg-white rounded-2xl border border-amber-100 p-5 shadow-xs space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {child.first_name} {child.last_name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {child.classroom_name} ({child.program_level}) · DOB: {child.date_of_birth} · Blood: {child.blood_group}
                  </p>
                </div>
                <StatusBadge value={child.status} />
              </div>

              {hasAllergy ? (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                  Allergy Alert: {child.allergies}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
                  <ShieldAlert className="h-4 w-4 text-emerald-600 shrink-0" />
                  No known allergies
                </div>
              )}

              <div className="text-xs text-slate-600 space-y-1.5 pt-1">
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span>
                    <strong>Parent:</strong> {child.parent_name} ({child.parent_phone})
                  </span>
                </p>
                <p>
                  <strong>Emergency Contact:</strong> {child.emergency_contact_name} ({child.emergency_contact_phone})
                </p>
                <p className="flex items-center gap-2">
                  <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                  <span>
                    <strong>Authorized Pickup:</strong> {child.authorized_pickup_persons}
                  </span>
                </p>
                {child.medical_notes && (
                  <p className="text-slate-500 italic">Note: {child.medical_notes}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
