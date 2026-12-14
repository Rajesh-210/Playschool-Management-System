import React, { useState } from "react";
import {
  Award,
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
} from "lucide-react";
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

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 md:p-8 overflow-hidden">
      {/* 3D Floating ambient orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <div className="animate-float-slow absolute -top-24 -left-20 h-96 w-96 rounded-full bg-gradient-to-br from-sky-400/45 to-blue-600/25 blur-3xl" />
        <div className="animate-float-slow absolute top-1/4 -right-20 h-[28rem] w-[28rem] rounded-full bg-gradient-to-br from-amber-300/45 to-orange-400/25 blur-3xl" />
        <div className="animate-float-slow absolute -bottom-24 left-1/3 h-96 w-96 rounded-full bg-gradient-to-br from-emerald-300/35 to-cyan-400/20 blur-3xl" />
      </div>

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
                <p className="text-sm md:text-base font-semibold text-sky-700">
                  “{SCHOOL_INFO.tagline}”
                </p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                  {SCHOOL_INFO.programs.map((prog) => (
                    <span
                      key={prog}
                      className="rounded-xl bg-white/80 border border-white px-3 py-1 text-xs font-bold text-blue-900 shadow-xs"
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

          {/* Subtle Collapsible Staff / Parent Quick Access */}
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
    </div>
  );
};
