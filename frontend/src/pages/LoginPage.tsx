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
import { PasswordCriteriaBox } from "../components/PasswordCriteriaBox";
import { SCHOOL_INFO, STANDARD_CATALOG } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import type { UserRole } from "../types";
import { validatePassword } from "../utils/validation";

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
  Playgroup: "bg-sky-400/20 border-sky-200/50 text-sky-50",
  Nursery: "bg-emerald-400/20 border-emerald-200/50 text-emerald-50",
  LKG: "bg-violet-400/20 border-violet-200/50 text-violet-50",
  UKG: "bg-amber-400/20 border-amber-200/50 text-amber-50",
  "1st – 5th Std": "bg-cyan-400/20 border-cyan-200/50 text-cyan-50",
};

export const LoginPage: React.FC<{ onBackToHome?: () => void }> = ({ onBackToHome }) => {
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
    const pwErr = validatePassword(password);
    if (pwErr) {
      setError(pwErr);
      return;
    }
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
    <div className="liquid-glass-stage relative min-h-screen flex flex-col justify-between p-4 md:p-6 overflow-hidden">
      {/* Ambient Liquid Light Orbs Behind Glass for Optical Refraction */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-float-slow absolute -top-24 -left-20 h-96 w-96 rounded-full bg-gradient-to-br from-sky-400/45 to-blue-600/35 blur-3xl" />
        <div className="animate-float-slow absolute top-1/3 -right-24 h-[26rem] w-[26rem] rounded-full bg-gradient-to-br from-teal-300/45 to-cyan-500/35 blur-3xl" />
        <div className="animate-float-slow absolute -bottom-28 left-1/3 h-80 w-80 rounded-full bg-gradient-to-br from-indigo-400/35 to-violet-400/30 blur-3xl" />
      </div>

      {/* Top Minimal Liquid Glass Brand Bar */}
      <header className="relative z-10 max-w-[1440px] w-full mx-auto flex flex-wrap items-center justify-between gap-3 py-1">
        <div className="flex items-center gap-2.5">
          {onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="liquid-glass-pill rounded-full px-3.5 py-1.5 text-xs font-extrabold text-blue-950 hover:bg-white/80 transition"
            >
              ← School Homepage
            </button>
          )}
          <div className="flex items-center gap-2.5 liquid-glass-pill rounded-full px-3.5 py-1.5">
            <img
              src={SCHOOL_INFO.logoUrl}
              alt={SCHOOL_INFO.shortName}
              className="h-7 w-7 rounded-full object-cover"
            />
            <span className="school-brand-font text-lg text-blue-950 leading-none">
              {SCHOOL_INFO.shortName}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setEnquirySuccess("");
              setEnquiryError("");
              setShowEnquiryModal(true);
            }}
            className="liquid-glass-pill rounded-full px-3.5 py-1.5 font-bold text-blue-950 hover:bg-white/75 transition"
          >
            Admissions
          </button>
          <a
            href={`tel:${SCHOOL_INFO.phones[0]}`}
            className="liquid-glass-pill rounded-full px-3.5 py-1.5 font-bold text-slate-800 hover:bg-white/75 transition"
          >
            {SCHOOL_INFO.phones[0]}
          </a>
          <a
            href={SCHOOL_INFO.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="liquid-glass-pill rounded-full px-3.5 py-1.5 font-bold text-pink-700 hover:bg-white/75 transition inline-flex items-center gap-1"
          >
            <Instagram className="h-3.5 w-3.5" />
            {SCHOOL_INFO.instagramHandle}
          </a>
        </div>
      </header>

      {/* Main Split Liquid Glass Capsule */}
      <div className="relative z-10 max-w-[1440px] w-full mx-auto my-6">
        {/* Refractive Liquid Glass Droplets */}
        <div className="pointer-events-none hidden md:block liquid-droplet animate-float-slow h-20 w-20 rounded-full -bottom-7 -left-8 absolute z-20" />
        <div className="pointer-events-none hidden md:block liquid-droplet animate-float-slow h-14 w-14 rounded-[1.4rem] rotate-12 top-8 -right-6 absolute z-20" />
        <div className="pointer-events-none hidden lg:block liquid-droplet animate-float-slow h-9 w-9 rounded-full -top-4 left-1/2 absolute z-20" />

        <div className="liquid-glass-shell grid grid-cols-1 lg:grid-cols-12 items-stretch overflow-hidden">
          {/* Left Deep Aurora Liquid Glass Showcase */}
          <div className="lg:col-span-6 liquid-glass-left rounded-t-[2.4rem] lg:rounded-tr-none lg:rounded-l-[2.4rem] p-7 md:p-10 text-white flex flex-col justify-between gap-6 z-10">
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
                <h1 className="school-brand-font text-3xl md:text-4xl leading-tight text-white drop-shadow-sm">
                  {SCHOOL_INFO.name}
                </h1>
                <p className="text-sm font-semibold text-cyan-200">
                  {SCHOOL_INFO.tagline}
                </p>
              </div>

              <a
                href={SCHOOL_INFO.justdialUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/18 backdrop-blur-md border border-white/40 px-4 py-1 text-sm font-extrabold text-white shadow-md hover:bg-white/28 transition"
              >
                <span>{SCHOOL_INFO.rating}</span>
                <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                <span className="text-xs font-semibold text-cyan-100">Justdial</span>
                <ExternalLink className="h-3 w-3 text-cyan-200" />
              </a>

              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {SCHOOL_INFO.programs.map((prog) => (
                  <span
                    key={prog}
                    className={`rounded-full border px-3.5 py-1 text-xs font-bold backdrop-blur-md shadow-xs ${
                      PROGRAM_BADGE_STYLES[prog] || "bg-white/20 border-white/40 text-white"
                    }`}
                  >
                    {prog}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-4 text-center">
              <p className="flex items-center justify-center gap-1.5 text-xs text-slate-100/90 font-medium">
                <MapPin className="h-4 w-4 text-cyan-300 shrink-0" />
                <span>{SCHOOL_INFO.address}</span>
              </p>

              <button
                type="button"
                onClick={() => {
                  setEnquirySuccess("");
                  setEnquiryError("");
                  setShowEnquiryModal(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400/90 via-sky-400/90 to-blue-500/90 border border-white/50 px-5 py-3 text-sm font-extrabold text-white shadow-[0_14px_30px_-8px_rgba(34,211,238,0.55),inset_0_1.5px_1px_rgba(255,255,255,0.75)] transition hover:brightness-110"
              >
                <CalendarHeart className="h-4 w-4 text-white" />
                Book a Campus Visit
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="flex flex-wrap justify-center gap-2 text-[11px] text-white font-semibold">
                {SCHOOL_INFO.phones.map((ph) => (
                  <a
                    key={ph}
                    href={`tel:${ph}`}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-md border border-white/35 px-3 py-1 hover:bg-white/25 transition"
                  >
                    <Phone className="h-3 w-3 text-cyan-200" /> +91 {ph}
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Right Crystal Liquid Glass Login Form */}
          <div className="lg:col-span-6 liquid-glass-right rounded-b-[2.4rem] lg:rounded-bl-none lg:rounded-r-[2.4rem] p-7 md:p-10 flex flex-col justify-center">
            <div className="text-center mb-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 border border-white px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-800 shadow-xs mb-2">
                Edu Vedha Campus Portal
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900">Welcome Back</h2>
              <p className="text-xs text-slate-600 mt-1">
                Please enter your details to sign in
              </p>
            </div>

            {/* Liquid Segmented Role Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-white/45 backdrop-blur-md border border-white/80 shadow-inner mb-6">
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
                        : "text-slate-700 hover:text-slate-900 hover:bg-white/65"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-blue-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="liquid-glass-input w-full rounded-2xl pl-10 pr-4 py-2.5 text-sm text-slate-900"
                    placeholder={activePreset.email}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-blue-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="liquid-glass-input w-full rounded-2xl pl-10 pr-10 py-2.5 text-sm text-slate-900"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {password.length > 0 && (
                  <div className="mt-2">
                    <PasswordCriteriaBox password={password} compact />
                  </div>
                )}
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

            <div className="mt-5 pt-4 border-t border-white/75 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-700 font-medium">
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

      <footer className="relative z-10 max-w-[1440px] w-full mx-auto text-center text-[11px] text-slate-700 font-semibold py-1">
        © {new Date().getFullYear()}{" "}
        <span className="school-brand-font text-base text-blue-950">{SCHOOL_INFO.name}</span> ·{" "}
        {SCHOOL_INFO.shortAddress}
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
