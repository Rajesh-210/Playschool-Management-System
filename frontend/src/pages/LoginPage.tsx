import React, { useState } from "react";
import {
  ArrowRight,
  CalendarHeart,
  ExternalLink,
  Eye,
  EyeOff,
  Instagram,
  Lock,
  Mail,
  MapPin,
  Phone,
  Star,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { SCHOOL_INFO, STANDARD_CATALOG } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import type { UserRole } from "../types";

const ROLE_TABS: {
  role: UserRole;
  label: string;
  email: string;
  password: string;
  person: string;
}[] = [
  {
    role: "ADMIN",
    label: "Admin",
    email: "admin@eduvedha.edu",
    password: "Password123!",
    person: "Meera Nair",
  },
  {
    role: "TEACHER",
    label: "Teacher",
    email: "ananya.teacher@eduvedha.edu",
    password: "Password123!",
    person: "Ananya Sharma",
  },
  {
    role: "PARENT",
    label: "Parent",
    email: "rajesh.parent@example.com",
    password: "Password123!",
    person: "Rajesh Kumar",
  },
];

const PROGRAM_BADGE_STYLES: Record<string, string> = {
  Playgroup: "bg-sky-500/15 border-sky-300/70 text-sky-900",
  Nursery: "bg-emerald-500/15 border-emerald-300/70 text-emerald-900",
  LKG: "bg-violet-500/15 border-violet-300/70 text-violet-900",
  UKG: "bg-amber-500/15 border-amber-300/70 text-amber-900",
  "1st – 5th Std": "bg-teal-500/15 border-teal-300/70 text-teal-900",
};

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [selectedRole, setSelectedRole] = useState<UserRole>("PARENT");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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

  const activePreset = ROLE_TABS.find((t) => t.role === selectedRole) || ROLE_TABS[0];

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

  const handleQuickFillAndSignIn = async () => {
    setEmail(activePreset.email);
    setPassword(activePreset.password);
    setError("");
    setSubmitting(true);
    try {
      await login(activePreset.email, activePreset.password);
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
    <div className="relative min-h-screen flex flex-col justify-between p-4 md:p-6 overflow-hidden">
      {/* Top Minimal Brand Bar */}
      <header className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 py-1">
        <div className="flex items-center gap-2.5 glass-panel rounded-full px-3.5 py-1.5">
          <img
            src={SCHOOL_INFO.logoUrl}
            alt={SCHOOL_INFO.shortName}
            className="h-7 w-7 rounded-full object-cover"
          />
          <span className="text-xs font-extrabold text-slate-900">{SCHOOL_INFO.shortName}</span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setEnquirySuccess("");
              setEnquiryError("");
              setShowEnquiryModal(true);
            }}
            className="glass-panel rounded-full px-3.5 py-1.5 font-bold text-blue-900 hover:bg-white/90 transition"
          >
            Admissions
          </button>
          <a
            href={`tel:${SCHOOL_INFO.phones[0]}`}
            className="glass-panel rounded-full px-3.5 py-1.5 font-bold text-slate-800 hover:bg-white/90 transition"
          >
            {SCHOOL_INFO.phones[0]}
          </a>
          <a
            href={SCHOOL_INFO.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="glass-panel rounded-full px-3.5 py-1.5 font-bold text-pink-700 hover:bg-white/90 transition inline-flex items-center gap-1"
          >
            <Instagram className="h-3.5 w-3.5" />
            {SCHOOL_INFO.instagramHandle}
          </a>
        </div>
      </header>

      {/* Main Split 3D Glass Card */}
      <div className="relative max-w-5xl w-full mx-auto my-6">
        {/* Decorative floating 3D glass bubbles */}
        <div className="pointer-events-none hidden md:block glass-bubble animate-float-slow h-16 w-16 rounded-full absolute -bottom-5 -left-6 z-20" />
        <div className="pointer-events-none hidden md:block glass-bubble animate-float-slow h-12 w-12 rounded-2xl rotate-12 top-10 -right-5 absolute z-20" />

        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-[2.2rem] overflow-visible">
          {/* Left Pastel Mint & Aqua Pearl 3D Showcase */}
          <div className="lg:col-span-6 glass-mint-sidebar rounded-[2.2rem] lg:rounded-r-none p-7 md:p-10 text-slate-800 flex flex-col justify-between gap-6 z-10">
            <div className="flex flex-col items-center text-center space-y-4">
              {/* Exact School Logo Medallion (unchanged) */}
              <div className="logo-3d-medallion h-28 w-28 rounded-full p-1 overflow-hidden">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt={SCHOOL_INFO.name}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>

              <div className="space-y-1.5">
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight text-slate-900">
                  {SCHOOL_INFO.name}
                </h1>
                <p className="text-sm font-semibold text-teal-800">
                  {SCHOOL_INFO.tagline}
                </p>
              </div>

              <a
                href={SCHOOL_INFO.justdialUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/80 border border-white px-4 py-1 text-sm font-extrabold text-slate-900 shadow-xs hover:bg-white transition"
              >
                <span>{SCHOOL_INFO.rating}</span>
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="text-xs font-semibold text-teal-800">Justdial</span>
                <ExternalLink className="h-3 w-3 text-teal-700" />
              </a>

              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {SCHOOL_INFO.programs.map((prog) => (
                  <span
                    key={prog}
                    className={`rounded-full border px-3.5 py-1 text-xs font-bold backdrop-blur-sm shadow-xs ${
                      PROGRAM_BADGE_STYLES[prog] || "bg-white/75 border-white text-slate-800"
                    }`}
                  >
                    {prog}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-4 text-center">
              <p className="flex items-center justify-center gap-1.5 text-xs text-slate-700 font-medium">
                <MapPin className="h-4 w-4 text-teal-700 shrink-0" />
                <span>{SCHOOL_INFO.address}</span>
              </p>

              <button
                type="button"
                onClick={() => {
                  setEnquirySuccess("");
                  setEnquiryError("");
                  setShowEnquiryModal(true);
                }}
                className="glass-mint-active w-full inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition hover:brightness-105"
              >
                <CalendarHeart className="h-4 w-4 text-white" />
                Book a Campus Visit
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="flex flex-wrap justify-center gap-2 text-[11px] text-teal-900 font-semibold">
                {SCHOOL_INFO.phones.map((ph) => (
                  <a
                    key={ph}
                    href={`tel:${ph}`}
                    className="inline-flex items-center gap-1 rounded-full bg-white/75 border border-white px-3 py-1 hover:bg-white shadow-xs"
                  >
                    <Phone className="h-3 w-3 text-teal-600" /> +91 {ph}
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Right Frosted-White 3D Login Form */}
          <div className="lg:col-span-6 glass-panel rounded-[2.2rem] lg:rounded-l-none p-7 md:p-10 flex flex-col justify-center">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-extrabold text-slate-900">Welcome Back</h2>
              <p className="text-xs text-slate-600 mt-1">
                Please enter your details to sign in
              </p>
            </div>

            {/* Segmented Role Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-900/5 border border-white/80 mb-6">
              {ROLE_TABS.map((tab) => {
                const active = selectedRole === tab.role;
                return (
                  <button
                    key={tab.role}
                    type="button"
                    onClick={() => setSelectedRole(tab.role)}
                    className={`rounded-xl py-2 text-xs font-bold transition-all ${
                      active
                        ? "glass-btn-primary"
                        : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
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
                    placeholder={activePreset.email}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-sky-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="glass-input w-full rounded-2xl pl-10 pr-10 py-2.5 text-sm text-slate-900"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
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
                {submitting ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-white/70 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Quick {activePreset.label} sign in ({activePreset.person}):
              </span>
              <button
                type="button"
                disabled={submitting}
                onClick={handleQuickFillAndSignIn}
                className="font-extrabold text-blue-700 hover:text-blue-900 hover:underline"
              >
                Enter as {activePreset.label} →
              </button>
            </div>
          </div>
        </div>
      </div>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] text-slate-700 font-medium py-1">
        © {new Date().getFullYear()} {SCHOOL_INFO.name} · {SCHOOL_INFO.shortAddress}
      </footer>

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

            {enquiryError && <p className="text-xs font-semibold text-rose-700">{enquiryError}</p>}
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
                {["Pre-Primary", "Primary (1st – 5th Std)", "Middle & Senior (6th – 12th Std)"].map(
                  (stage) => (
                    <optgroup key={stage} label={stage}>
                      {STANDARD_CATALOG.filter((s) => s.stage === stage).map((std) => (
                        <option key={std.label} value={std.label}>
                          Program: {std.label}
                        </option>
                      ))}
                    </optgroup>
                  )
                )}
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
