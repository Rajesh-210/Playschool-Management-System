import React, { useEffect, useState } from "react";
import { Calendar, Mail, Phone, Sparkles, UserCheck, UserPlus, X } from "lucide-react";
import { apiRequest } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { PasswordCriteriaBox } from "../components/PasswordCriteriaBox";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { AdmissionEnquiry, Classroom, EnquiryStatus } from "../types";
import { validateAlphaName, validateAlphaPickup, validatePassword, validateTenDigitPhone } from "../utils/validation";

export const AdmissionsPage: React.FC = () => {
  const { user } = useAuth();
  const [enquiries, setEnquiries] = useState<AdmissionEnquiry[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [converting, setConverting] = useState<AdmissionEnquiry | null>(null);
  const [convertForm, setConvertForm] = useState({
    classroom_id: 0,
    emergency_contact_name: "",
    emergency_contact_phone: "",
    authorized_pickup_persons: "",
    allergies: "None",
    default_password: "Password123!",
  });
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadData = async () => {
    const [enqList, roomList] = await Promise.all([
      apiRequest<AdmissionEnquiry[]>("/enquiries"),
      apiRequest<Classroom[]>("/classrooms"),
    ]);
    setEnquiries(enqList);
    setClassrooms(roomList);
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateStatus = async (id: number, status: EnquiryStatus) => {
    setError("");
    await apiRequest<AdmissionEnquiry>(`/enquiries/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const openConvertModal = (enq: AdmissionEnquiry) => {
    const matchedRoom =
      classrooms.find((r) => r.program_level.toLowerCase() === enq.program_level.toLowerCase()) ||
      classrooms[0];
    setConverting(enq);
    setError("");
    setConvertForm({
      classroom_id: matchedRoom ? matchedRoom.id : 1,
      emergency_contact_name: enq.parent_name.replace(/[^A-Za-z .]/g, ""),
      emergency_contact_phone: enq.parent_phone.replace(/\D/g, "").slice(-10),
      authorized_pickup_persons: "Mother",
      allergies: "None",
      default_password: "Password123!",
    });
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!converting) return;
    setError("");
    const contactNameErr = validateAlphaName(convertForm.emergency_contact_name, "Emergency Contact Name");
    if (contactNameErr) {
      setError(contactNameErr);
      return;
    }
    const phoneErr = validateTenDigitPhone(convertForm.emergency_contact_phone);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    const pickupErr = validateAlphaPickup(convertForm.authorized_pickup_persons);
    if (pickupErr) {
      setError(pickupErr);
      return;
    }
    const pwErr = validatePassword(convertForm.default_password);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    try {
      await apiRequest(`/enquiries/${converting.id}/convert`, {
        method: "POST",
        body: JSON.stringify(convertForm),
      });
      setSuccessMsg(
        `${converting.child_name} enrolled! Parent login created for ${converting.parent_email}.`
      );
      setConverting(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enroll student");
    }
  };

  const counts = {
    newCount: enquiries.filter((e) => e.status === "NEW").length,
    visitedCount: enquiries.filter((e) => e.status === "VISITED").length,
    enrolledCount: enquiries.filter((e) => e.status === "ENROLLED").length,
  };

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Admissions Pipeline"
        title="Admissions & Campus Enquiries"
        subtitle="Track prospective Vanasthalipuram parent visits and enroll students in 1 click."
        stats={[
          { label: "Total Enquiries", value: enquiries.length, tone: "cyan" },
          { label: "New", value: counts.newCount, tone: "amber" },
          { label: "Campus Visited", value: counts.visitedCount, tone: "cyan" },
          { label: "Enrolled", value: counts.enrolledCount, tone: "emerald" },
        ]}
      />

      {successMsg && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300/70 px-4 py-3 text-sm font-semibold text-emerald-900 flex items-center justify-between">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg("")} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {enquiries.map((enq) => (
          <div key={enq.id} className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{enq.child_name}</h3>
                <p className="text-xs font-semibold text-sky-800">
                  Program: {enq.program_level} · DOB: {enq.date_of_birth}
                </p>
              </div>
              <StatusBadge value={enq.status} />
            </div>

            <div className="glass-subcard rounded-2xl p-3.5 text-xs text-slate-700 space-y-1.5">
              <p className="flex items-center gap-2">
                <UserCheck className="h-3.5 w-3.5 text-sky-600" />
                <span>
                  <strong>Parent:</strong> {enq.parent_name}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-sky-600" />
                <span>{enq.parent_phone}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-sky-600" />
                <span>{enq.parent_email}</span>
              </p>
              {enq.preferred_visit_date && (
                <p className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-sky-600" />
                  <span>Preferred Campus Visit: {enq.preferred_visit_date}</span>
                </p>
              )}
              {enq.notes && <p className="italic text-slate-600 pt-1">"{enq.notes}"</p>}
            </div>

            {enq.status !== "ENROLLED" && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap gap-1.5">
                  {(["CONTACTED", "VISITED", "CLOSED"] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => updateStatus(enq.id, st)}
                      className={`rounded-xl px-2.5 py-1 text-xs font-bold border transition ${
                        enq.status === st
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white/75 text-slate-700 border-white hover:bg-white"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                {user?.role === "ADMIN" && (
                  <button
                    onClick={() => openConvertModal(enq)}
                    className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Enroll Student
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {converting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleConvert}
            className="glass-panel bg-white/90 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-sky-600" />
                <h3 className="font-extrabold text-slate-900">
                  Enroll {converting.child_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConverting(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Assign Classroom
                </label>
                <select
                  value={convertForm.classroom_id}
                  onChange={(e) =>
                    setConvertForm({ ...convertForm, classroom_id: Number(e.target.value) })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                >
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.program_level})
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                placeholder="Emergency Contact Name (Alphabets only)"
                value={convertForm.emergency_contact_name}
                onChange={(e) =>
                  setConvertForm({
                    ...convertForm,
                    emergency_contact_name: e.target.value.replace(/[^A-Za-z .]/g, ""),
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <input
                required
                type="tel"
                inputMode="numeric"
                maxLength={10}
                pattern="\d{10}"
                placeholder="Emergency Contact Phone (10 digits)"
                value={convertForm.emergency_contact_phone}
                onChange={(e) =>
                  setConvertForm({
                    ...convertForm,
                    emergency_contact_phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <input
                required
                placeholder="Authorized Pickup (e.g. Mother, Father)"
                value={convertForm.authorized_pickup_persons}
                onChange={(e) =>
                  setConvertForm({
                    ...convertForm,
                    authorized_pickup_persons: e.target.value.replace(/[^A-Za-z ]/g, ""),
                  })
                }
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <input
                placeholder="Allergies (or None)"
                value={convertForm.allergies}
                onChange={(e) => setConvertForm({ ...convertForm, allergies: e.target.value })}
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
              />
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Initial Parent Portal Password (if new parent)
                </label>
                <input
                  required
                  minLength={8}
                  value={convertForm.default_password}
                  onChange={(e) =>
                    setConvertForm({ ...convertForm, default_password: e.target.value })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
                <div className="mt-2">
                  <PasswordCriteriaBox password={convertForm.default_password} compact />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConverting(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Confirm Enrollment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
