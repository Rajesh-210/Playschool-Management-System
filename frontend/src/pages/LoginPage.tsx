import React, { useState } from "react";
import {
  Award,
  CalendarHeart,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Instagram,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { SCHOOL_INFO } from "../constants/school";
import { useAuth } from "../context/AuthContext";

const PORTAL_PRESETS = [
  {
    label: "Principal / Admin",
    name: "Meera Nair",
    email: "admin@eduvedha.edu",
    password: "Password123!",
    icon: ShieldCheck,
  },
  {
    label: "Class Teacher",
    name: "Ananya Sharma",
    email: "ananya.teacher@eduvedha.edu",
    password: "Password123!",
    icon: UserCheck,
  },
  {
    label: "Parent",
    name: "Rajesh Kumar",
    email: "rajesh.parent@example.com",
    password: "Password123!",
    icon: Users,
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showQuickAccess, setShowQuickAccess] = useState(false);

  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [enquirySuccess, setEnquirySuccess] = useState("");
  const [enquiryError, setEnquiryError] = useState("");
  const [enquiryForm, setEnquiryForm] = useState({
    child_name: "",
    date_of_birth: "2023-06-01",
    program_level: "Nursery",
    parent_name: "",
    parent_phone: "+91-",
    parent_email: "",
    preferred_visit_date: "2026-12-20",
    notes: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePresetLogin = async (presetEmail: string, presetPassword: string) => {
    setEmail(presetEmail);
    setPassword(presetPassword);
    setError("");
    setSubmitting(true);
    try {
      await login(presetEmail, presetPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnquiryError("");
    setEnquirySuccess("");
    try {
      await apiRequest("/enquiries", {
        method: "POST",
        body: JSON.stringify(enquiryForm),
      });
      setEnquirySuccess(
        "Thank you! Your campus visit & admission enquiry has been received by Edu Vedha International Play School."
      );
      setEnquiryForm({
        child_name: "",
        date_of_birth: "2023-06-01",
        program_level: "Nursery",
        parent_name: "",
        parent_phone: "+91-",
        parent_email: "",
        preferred_visit_date: "2026-12-20",
        notes: "",
      });
    } catch (err) {
      setEnquiryError(err instanceof Error ? err.message : "Failed to submit enquiry");
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 md:p-8 overflow-hidden">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left School Showcase Glass Card */}
        <div className="lg:col-span-7 glass-panel rounded-[2rem] p-7 md:p-9 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 border border-white px-3.5 py-1 text-xs font-bold text-blue-900 shadow-xs">
                <Award className="h-3.5 w-3.5 text-sky-600" />
                Campus Management & Parent Portal
              </span>
              <a
                href={SCHOOL_INFO.justdialUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/25 border border-amber-300/70 px-3 py-1 text-xs font-bold text-amber-950 hover:bg-amber-400/35 transition"
              >
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                {SCHOOL_INFO.rating}★ Rated on Justdial
              </a>
            </div>

            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
              <div className="logo-3d-medallion h-28 w-28 rounded-full p-1 shrink-0 overflow-hidden">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt={SCHOOL_INFO.name}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  {SCHOOL_INFO.name}
                </h1>
                <p className="text-sm md:text-base font-semibold text-sky-800">
                  “{SCHOOL_INFO.tagline}”
                </p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                  {SCHOOL_INFO.programs.map((prog) => (
                    <span
                      key={prog}
                      className="rounded-xl bg-white/85 border border-white px-3 py-1 text-xs font-bold text-blue-900 shadow-xs"
                    >
                      {prog}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="glass-subcard rounded-2xl p-3.5">
                <p className="text-xs font-bold text-blue-900">Child Safety First</p>
                <p className="text-[11px] text-slate-600 mt-1">
                  Allergy alerts, verified drop-off & authorized pickup tracking.
                </p>
              </div>
              <div className="glass-subcard rounded-2xl p-3.5">
                <p className="text-xs font-bold text-blue-900">Daily Parent Diary</p>
                <p className="text-[11px] text-slate-600 mt-1">
                  Meals, naps, classroom activities, and teacher updates in real time.
                </p>
              </div>
              <div className="glass-subcard rounded-2xl p-3.5">
                <p className="text-xs font-bold text-blue-900">Transparent Billing</p>
                <p className="text-[11px] text-slate-600 mt-1">
                  INR fee invoices, UPI tracking, and instant printable receipts.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 glass-subcard rounded-2xl p-4">
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  Admissions Open for 2026–27
                </p>
                <p className="text-[11px] text-slate-600">
                  Schedule a campus tour at Vanasthalipuram for Playgroup, Nursery, LKG & UKG.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEnquirySuccess("");
                  setEnquiryError("");
                  setShowEnquiryModal(true);
                }}
                className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shrink-0"
              >
                <CalendarHeart className="h-4 w-4" />
                Apply / Book Visit
              </button>
            </div>
          </div>

          <div className="glass-subcard rounded-2xl p-4 space-y-2.5 text-xs text-slate-700">
            <p className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
              <span className="font-medium">{SCHOOL_INFO.address}</span>
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {SCHOOL_INFO.phones.map((ph) => (
                  <a
                    key={ph}
                    href={`tel:${ph}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/85 border border-white px-3 py-1.5 font-bold text-blue-900 shadow-xs hover:bg-white"
                  >
                    <Phone className="h-3.5 w-3.5 text-sky-600" />
                    +91 {ph}
                  </a>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={SCHOOL_INFO.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-pink-700 hover:underline"
                >
                  <Instagram className="h-3.5 w-3.5" />
                  {SCHOOL_INFO.instagramHandle}
                </a>
                <a
                  href={SCHOOL_INFO.justdialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline"
                >
                  Justdial <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Right 3D Glass Login Form */}
        <div className="lg:col-span-5 glass-panel rounded-[2rem] p-7 md:p-9 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-xl font-extrabold text-slate-900">Portal Sign In</h2>
            <p className="text-xs text-slate-600 mt-1">
              Sign in with your school admin, teacher, or parent credentials.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-sky-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="glass-input w-full rounded-2xl pl-10 pr-4 py-2.5 text-sm text-slate-900"
                  placeholder="name@eduvedha.edu"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-sky-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="glass-input w-full rounded-2xl pl-10 pr-4 py-2.5 text-sm text-slate-900"
                  placeholder="Enter your password"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-rose-500/15 border border-rose-300/70 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="glass-btn-primary w-full rounded-2xl py-3 text-sm font-bold disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign In to Campus Portal"}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-white/60">
            <button
              type="button"
              onClick={() => setShowQuickAccess((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-600 hover:text-blue-900 transition"
            >
              <span>Quick Role Portal Access</span>
              {showQuickAccess ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {showQuickAccess && (
              <div className="mt-3 space-y-2">
                {PORTAL_PRESETS.map((preset) => {
                  const Icon = preset.icon;
                  return (
                    <button
                      key={preset.email}
                      type="button"
                      disabled={submitting}
                      onClick={() => handlePresetLogin(preset.email, preset.password)}
                      className="glass-subcard w-full flex items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-white/85 transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-sky-600 shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-slate-900">{preset.label}</p>
                          <p className="text-[11px] text-slate-500">
                            {preset.name} · {preset.email}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-blue-700">Enter →</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Public Admission Enquiry Modal */}
      {showEnquiryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleEnquirySubmit}
            className="glass-panel bg-white/95 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg">
                  Admission & Campus Visit Enquiry
                </h3>
                <p className="text-xs text-slate-500">{SCHOOL_INFO.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowEnquiryModal(false)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {enquiryError && (
              <p className="text-xs font-semibold text-rose-700">{enquiryError}</p>
            )}
            {enquirySuccess && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300/70 p-3 text-xs font-semibold text-emerald-900">
                {enquirySuccess}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Child's Full Name"
                value={enquiryForm.child_name}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, child_name: e.target.value })}
                className="glass-input rounded-2xl px-3.5 py-2 text-sm"
              />
              <input
                type="date"
                required
                value={enquiryForm.date_of_birth}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, date_of_birth: e.target.value })}
                className="glass-input rounded-2xl px-3.5 py-2 text-sm"
              />
              <select
                value={enquiryForm.program_level}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, program_level: e.target.value })}
                className="glass-input rounded-2xl px-3.5 py-2 text-sm"
              >
                {SCHOOL_INFO.programs.map((p) => (
                  <option key={p} value={p}>
                    Program: {p}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={enquiryForm.preferred_visit_date}
                onChange={(e) =>
                  setEnquiryForm({ ...enquiryForm, preferred_visit_date: e.target.value })
                }
                className="glass-input rounded-2xl px-3.5 py-2 text-sm"
              />
              <input
                required
                placeholder="Parent / Guardian Name"
                value={enquiryForm.parent_name}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, parent_name: e.target.value })}
                className="glass-input rounded-2xl px-3.5 py-2 text-sm"
              />
              <input
                required
                placeholder="Phone Number"
                value={enquiryForm.parent_phone}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, parent_phone: e.target.value })}
                className="glass-input rounded-2xl px-3.5 py-2 text-sm"
              />
              <input
                type="email"
                required
                placeholder="Parent Email"
                value={enquiryForm.parent_email}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, parent_email: e.target.value })}
                className="sm:col-span-2 glass-input rounded-2xl px-3.5 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Questions or preferred timing (morning / daycare)..."
                value={enquiryForm.notes}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, notes: e.target.value })}
                className="sm:col-span-2 glass-input rounded-2xl px-3.5 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEnquiryModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Close
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Submit Enquiry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
