import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import type { NavTab } from "../components/Layout";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { Child, Classroom, User } from "../types";
import { validateAlphaName, validateAlphaPickup, validateTenDigitPhone } from "../utils/validation";

interface StudentsPageProps {
  onNavigate?: (tab: NavTab) => void;
}

const AVATAR_GRADIENTS = [
  "from-sky-400 to-blue-600",
  "from-violet-400 to-purple-600",
  "from-emerald-400 to-teal-600",
  "from-amber-400 to-orange-500",
];

export const StudentsPage: React.FC<StudentsPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [children, setChildren] = useState<Child[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [parents, setParents] = useState<User[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [roomFilter, setRoomFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ACTIVE");
  const [confirmDelete, setConfirmDelete] = useState<Child | null>(null);
  const [editingStudent, setEditingStudent] = useState<Child | null>(null);
  const [editForm, setEditForm] = useState({
    first_name: "",
    last_name: "",
    blood_group: "O+",
    allergies: "None",
    medical_notes: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    authorized_pickup_persons: "",
    classroom_id: 0,
  });
  const [editError, setEditError] = useState("");
  const [registeredStudent, setRegisteredStudent] = useState<{ id: number; name: string } | null>(null);
  const [proceedToFeeChecked, setProceedToFeeChecked] = useState(false);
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
    const contactNameErr = validateAlphaName(form.emergency_contact_name, "Emergency Contact Name");
    if (contactNameErr) {
      setError(contactNameErr);
      return;
    }
    const phoneErr = validateTenDigitPhone(form.emergency_contact_phone);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    const pickupErr = validateAlphaPickup(form.authorized_pickup_persons);
    if (pickupErr) {
      setError(pickupErr);
      return;
    }
    try {
      const created = await apiRequest<Child>("/children", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          emergency_contact_name: form.emergency_contact_name.trim(),
          emergency_contact_phone: form.emergency_contact_phone.trim(),
          authorized_pickup_persons: form.authorized_pickup_persons.trim(),
        }),
      });
      setRegisteredStudent({
        id: created.id,
        name: `${created.first_name} ${created.last_name}`,
      });
      setProceedToFeeChecked(false);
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

  const openEditStudent = (child: Child) => {
    setEditError("");
    setEditingStudent(child);
    setEditForm({
      first_name: child.first_name,
      last_name: child.last_name,
      blood_group: child.blood_group,
      allergies: child.allergies,
      medical_notes: child.medical_notes,
      emergency_contact_name: child.emergency_contact_name,
      emergency_contact_phone: child.emergency_contact_phone,
      authorized_pickup_persons: child.authorized_pickup_persons,
      classroom_id: child.classroom_id,
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setEditError("");
    const contactNameErr = validateAlphaName(editForm.emergency_contact_name, "Emergency Contact Name");
    if (contactNameErr) {
      setEditError(contactNameErr);
      return;
    }
    const phoneErr = validateTenDigitPhone(editForm.emergency_contact_phone);
    if (phoneErr) {
      setEditError(phoneErr);
      return;
    }
    const pickupErr = validateAlphaPickup(editForm.authorized_pickup_persons);
    if (pickupErr) {
      setEditError(pickupErr);
      return;
    }
    try {
      await apiRequest<Child>(`/children/${editingStudent.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...editForm,
          emergency_contact_name: editForm.emergency_contact_name.trim(),
          emergency_contact_phone: editForm.emergency_contact_phone.trim(),
          authorized_pickup_persons: editForm.authorized_pickup_persons.trim(),
        }),
      });
      setEditingStudent(null);
      await loadData();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update student");
    }
  };

  const handleToggleStatus = async (child: Child) => {
    setError("");
    const nextStatus = child.status === "ACTIVE" ? "LEFT" : "ACTIVE";
    try {
      await apiRequest<Child>(`/children/${child.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update student status");
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setError("");
    try {
      await apiRequest<{ message: string }>(`/children/${confirmDelete.id}`, {
        method: "DELETE",
      });
      setConfirmDelete(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete student");
    }
  };

  const filteredChildren = children.filter((c) => {
    const fullName = `${c.first_name} ${c.last_name}`.toLowerCase();
    const matchesSearch = fullName.includes(searchQuery.toLowerCase());
    const matchesRoom = roomFilter === "ALL" || String(c.classroom_id) === roomFilter;
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    return matchesSearch && matchesRoom && matchesStatus;
  });

  const activeCount = children.filter((c) => c.status === "ACTIVE").length;
  const leftCount = children.filter((c) => c.status === "LEFT").length;
  const allergyCount = children.filter(
    (c) => c.status === "ACTIVE" && c.allergies && c.allergies.toLowerCase() !== "none"
  ).length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Student Directory & Safety"
        title="Students & Safety Profiles"
        subtitle="Allergies, emergency contacts, authorized pickup guardians, and student status."
        actions={
          user?.role === "ADMIN" ? (
            <button
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg hover:brightness-110 transition"
            >
              <Plus className="h-4 w-4" />
              {showForm ? "Close Form" : "Admit Student"}
            </button>
          ) : undefined
        }
        stats={[
          { label: "Active Students", value: activeCount, tone: "emerald" },
          { label: "Allergy Alerts", value: allergyCount, tone: allergyCount > 0 ? "rose" : "cyan" },
          { label: "Standards", value: classrooms.length, tone: "cyan" },
          { label: "Alumni / Left", value: leftCount, tone: "amber" },
        ]}
      />

      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search student..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="glass-input w-full rounded-2xl pl-9 pr-3.5 py-2 text-sm"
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
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="glass-input rounded-2xl px-3 py-2 text-sm"
          >
            <option value="ACTIVE">Active Students</option>
            <option value="LEFT">Left / Alumni</option>
            <option value="ALL">All Statuses</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-300/70 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      {registeredStudent && (
        <div className="glass-panel rounded-3xl p-4 border-emerald-300 bg-emerald-50/90 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-emerald-950">
              Student Registration Saved: {registeredStudent.name}
            </p>
            <p className="text-xs text-emerald-800">
              Select the option below to proceed directly to Fee Ledger for joining-day billing.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 rounded-2xl bg-white border border-emerald-300 px-4 py-2 text-xs sm:text-sm font-extrabold text-blue-900 shadow-xs cursor-pointer hover:bg-blue-50 transition">
            <input
              type="checkbox"
              checked={proceedToFeeChecked}
              onChange={(e) => {
                setProceedToFeeChecked(e.target.checked);
                if (e.target.checked && onNavigate) {
                  onNavigate("fees");
                }
              }}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Proceed to Fee Payment
          </label>
        </div>
      )}

      {showForm && user?.role === "ADMIN" && (
        <form onSubmit={handleAdmit} className="glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-extrabold text-slate-900">New Student Admission</h3>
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
              placeholder="Emergency Contact Name (Alphabets only)"
              value={form.emergency_contact_name}
              onChange={(e) =>
                setForm({
                  ...form,
                  emergency_contact_name: e.target.value.replace(/[^A-Za-z .]/g, ""),
                })
              }
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <div>
              <input
                required
                type="tel"
                inputMode="numeric"
                maxLength={10}
                pattern="\d{10}"
                placeholder="Emergency Contact Phone (10 digits)"
                value={form.emergency_contact_phone}
                onChange={(e) =>
                  setForm({
                    ...form,
                    emergency_contact_phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <p className="text-[11px] font-semibold text-slate-500 mt-1 px-1">
                Exactly 10 digits required ({form.emergency_contact_phone.length}/10)
              </p>
            </div>
            <div className="md:col-span-2 space-y-1.5">
              <input
                required
                pattern="[A-Za-z ]+"
                placeholder="Authorized Pickup Relationship (e.g. Mother, Father, Brother, Sister)"
                value={form.authorized_pickup_persons}
                onChange={(e) =>
                  setForm({
                    ...form,
                    authorized_pickup_persons: e.target.value.replace(/[^A-Za-z ]/g, ""),
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <div className="flex flex-wrap items-center gap-1.5 px-1">
                <span className="text-[11px] font-semibold text-slate-500">Quick fill (alphabets only):</span>
                {["Mother", "Father", "Brother", "Sister"].map((rel) => (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => setForm({ ...form, authorized_pickup_persons: rel })}
                    className="rounded-full bg-white/80 border border-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-blue-800 hover:bg-blue-50 transition"
                  >
                    {rel}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <button
            type="submit"
            className="glass-btn-primary rounded-2xl px-5 py-2.5 text-sm font-bold"
          >
            Save Admission
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredChildren.map((child, idx) => {
          const hasAllergy = child.allergies && child.allergies.toLowerCase() !== "none";
          const initials = `${child.first_name[0] || ""}${child.last_name[0] || ""}`.toUpperCase();
          const avatarGradient = AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length];
          return (
            <div key={child.id} className="glass-card rounded-3xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`icon-3d-badge h-12 w-12 rounded-full bg-gradient-to-br ${avatarGradient} text-white font-extrabold text-sm flex items-center justify-center shrink-0 border-2 border-white/85`}
                  >
                    {initials}
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {child.first_name} {child.last_name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="rounded-full bg-sky-500/15 border border-sky-300/70 px-2.5 py-0.5 text-[11px] font-bold text-blue-900">
                        {child.program_level} · {child.classroom_name}
                      </span>
                      <span className="text-[11px] font-medium text-slate-600">
                        DOB: {child.date_of_birth} · {child.blood_group}
                      </span>
                    </div>
                  </div>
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

              {user?.role === "ADMIN" && (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => openEditStudent(child)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 shadow-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleToggleStatus(child)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/80 border border-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-white shadow-xs"
                  >
                    {child.status === "ACTIVE" ? (
                      <>
                        <Archive className="h-3.5 w-3.5 text-amber-600" /> Mark Left
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3.5 w-3.5 text-emerald-600" /> Reactivate
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(child)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 border border-rose-300/70 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {filteredChildren.length === 0 && (
          <div className="md:col-span-2 glass-panel rounded-3xl p-8 text-center text-sm text-slate-600">
            No students match the selected filter.
          </div>
        )}
      </div>

      {/* Edit Student Safety & Contact Modal */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleEditSubmit}
            className="glass-panel bg-white/95 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg">
                  Edit Student: {editingStudent.first_name} {editingStudent.last_name}
                </h3>
                <p className="text-xs text-slate-500">Update safety contacts, pickup &amp; allergies</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editError && (
              <div className="rounded-2xl bg-rose-500/15 border border-rose-300 px-3.5 py-2 text-xs font-bold text-rose-800">
                {editError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">First Name</label>
                <input
                  required
                  value={editForm.first_name}
                  onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Last Name</label>
                <input
                  required
                  value={editForm.last_name}
                  onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Classroom</label>
                <select
                  value={editForm.classroom_id}
                  onChange={(e) => setEditForm({ ...editForm, classroom_id: Number(e.target.value) })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                >
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.program_level})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Allergies</label>
                <input
                  value={editForm.allergies}
                  onChange={(e) => setEditForm({ ...editForm, allergies: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Emergency Contact Name (Alphabets only)
                </label>
                <input
                  required
                  value={editForm.emergency_contact_name}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      emergency_contact_name: e.target.value.replace(/[^A-Za-z .]/g, ""),
                    })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Emergency Phone (10 digits)
                </label>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={editForm.emergency_contact_phone}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      emergency_contact_phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                    })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Authorized Pickup (Alphabets only: Mother, Father, Brother, Sister)
                </label>
                <input
                  required
                  value={editForm.authorized_pickup_persons}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      authorized_pickup_persons: e.target.value.replace(/[^A-Za-z ]/g, ""),
                    })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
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

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">
                Delete {confirmDelete.first_name} {confirmDelete.last_name}?
              </h3>
              <button
                onClick={() => setConfirmDelete(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Permanently deleting this student will also delete all their attendance logs, daily
              diary entries, leave requests, and fee invoices. If you want to keep fee receipts and
              records for audit, use <strong>Mark Left</strong> instead.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setConfirmDelete(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
