import React, { useState } from "react";
import {
  Baby,
  BookOpenCheck,
  Building2,
  CalendarCheck2,
  CalendarDays,
  Camera,
  ClipboardCheck,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  IndianRupee,
  Instagram,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquareHeart,
  Phone,
  Star,
  Users,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { SCHOOL_INFO } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import { validatePassword } from "../utils/validation";
import { PasswordCriteriaBox } from "./PasswordCriteriaBox";
import { StatusBadge } from "./StatusBadge";

export type NavTab =
  | "dashboard"
  | "students"
  | "classrooms"
  | "academics"
  | "activities"
  | "attendance"
  | "daily_logs"
  | "fees"
  | "notices"
  | "feedback"
  | "calendar"
  | "admissions"
  | "users"
  | "homepage_cms";

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onForgotOldPassword?: (email: string) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: Array<"ADMIN" | "TEACHER" | "PARENT">;
}[] = [
  { id: "dashboard", label: "Campus Hub", icon: LayoutDashboard },
  { id: "admissions", label: "Admissions", icon: ClipboardCheck, roles: ["ADMIN"] },
  { id: "students", label: "Students & Safety", icon: Baby },
  { id: "classrooms", label: "Classrooms", icon: Building2 },
  { id: "academics", label: "Academics & Exams", icon: GraduationCap },
  { id: "activities", label: "School Activities & Gallery", icon: Camera },
  { id: "attendance", label: "Attendance", icon: CalendarCheck2 },
  { id: "daily_logs", label: "Parent Diary", icon: BookOpenCheck },
  { id: "fees", label: "Fee Ledger", icon: IndianRupee, roles: ["ADMIN", "PARENT"] },
  { id: "notices", label: "Notices & Leaves", icon: Megaphone },
  { id: "feedback", label: "Parent Concerns", icon: MessageSquareHeart },
  { id: "calendar", label: "Holidays & Calendar", icon: CalendarDays },
  { id: "users", label: "Staff & Parents", icon: Users, roles: ["ADMIN"] },
  { id: "homepage_cms", label: "Homepage CMS", icon: Globe, roles: ["ADMIN"] },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  onForgotOldPassword,
  children,
}) => {
  const { user, logout } = useAuth();
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [pwForm, setPwForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [showCurPw, setShowCurPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfPw, setShowConfPw] = useState(false);
  const [pwMessage, setPwMessage] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwSubmitting, setPwSubmitting] = useState(false);

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError("");
    setPwMessage("");
    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwError("New password and confirm password do not match.");
      return;
    }
    const pwErr = validatePassword(pwForm.new_password);
    if (pwErr) {
      setPwError(pwErr);
      return;
    }
    setPwSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(pwForm),
      });
      setPwMessage(res.message);
      setPwForm({ current_password: "", new_password: "", confirm_password: "" });
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setPwSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="w-full px-3 sm:px-5 lg:px-6 py-3 sm:py-4 flex flex-col gap-5">
        {/* Floating Aurora Glass Topbar (Interactive Campus Hub) */}
        <header className="no-print aurora-topbar rounded-[1.75rem] px-4 py-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Exact Edu Vedha Crest Lockup */}
            <button
              type="button"
              onClick={() => onSelectTab("dashboard")}
              className="flex items-center gap-3 text-left group"
            >
              <div className="logo-3d-medallion h-12 w-12 rounded-full p-0.5 shrink-0 overflow-hidden transition-transform group-hover:scale-105">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt={SCHOOL_INFO.name}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <h1 className="school-brand-font text-xl sm:text-2xl text-blue-950 leading-none">
                  {SCHOOL_INFO.name}
                </h1>
                <p className="text-[11px] font-semibold text-blue-700 flex items-center gap-1.5 mt-1">
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]" />
                  {SCHOOL_INFO.shortAddress} · {SCHOOL_INFO.programsSummary}
                </p>
              </div>
            </button>

            {/* Right: Campus Quick Badges + User Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={SCHOOL_INFO.justdialUrl}
                target="_blank"
                rel="noreferrer"
                className="hidden xl:inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-300/70 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-400/25 transition"
              >
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                {SCHOOL_INFO.rating} Justdial
              </a>
              <a
                href={`tel:${SCHOOL_INFO.phones[0]}`}
                className="hidden md:inline-flex items-center gap-1 rounded-full bg-slate-100/90 border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-white transition"
              >
                <Phone className="h-3 w-3 text-blue-600" />
                {SCHOOL_INFO.phones[0]}
              </a>

              {user && (
                <div className="flex items-center gap-2 rounded-2xl bg-slate-50/90 border border-slate-200/80 pl-2 pr-2 py-1 shadow-xs">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs">
                    {user.full_name
                      .split(" ")
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join("")}
                  </div>
                  <div className="hidden sm:block min-w-0 pr-1">
                    <p className="text-xs font-extrabold text-slate-900 leading-tight truncate max-w-[135px]">
                      {user.full_name}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate max-w-[135px]">{user.email}</p>
                  </div>
                  <StatusBadge value={user.role} />
                  <button
                    type="button"
                    title="Change Password"
                    onClick={() => {
                      setPwMessage("");
                      setPwError("");
                      setShowPasswordModal(true);
                    }}
                    className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-blue-700 hover:border-blue-200 transition"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Sign out"
                    onClick={logout}
                    className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Horizontal Segmented Pill Navigation (Full Width Workspace) */}
          <nav className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-1 border-t border-slate-200/70">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                    active
                      ? "aurora-nav-active"
                      : "text-slate-600 hover:bg-blue-50/80 hover:text-blue-800"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-white" : "text-blue-600"}`} />
                  {item.id === "activities" && user?.role === "PARENT"
                    ? "My Child's Activities"
                    : item.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Full-Width Portal Workspace */}
        <main className="flex-1">{children}</main>

        {/* Unified Campus Footer */}
        <footer className="no-print glass-subcard rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-700">
              © {new Date().getFullYear()}{" "}
              <span className="school-brand-font text-base text-blue-950">{SCHOOL_INFO.name}</span>
            </span>
            <span className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-blue-600 shrink-0" />
              {SCHOOL_INFO.address}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`tel:${SCHOOL_INFO.phones[0]}`}
              className="inline-flex items-center gap-1 font-bold text-slate-700 hover:text-blue-700"
            >
              <Phone className="h-3.5 w-3.5 text-blue-600" />
              {SCHOOL_INFO.phones.join(" / ")}
            </a>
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
              Justdial ({SCHOOL_INFO.rating}★) <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </footer>
      </div>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handlePasswordChange}
            className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-slate-900">Change Password</h3>
                <p className="text-[11px] text-slate-500">
                  Update your password or recover access via Email OTP
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {pwError && (
              <div className="rounded-2xl bg-rose-500/15 border border-rose-300/70 px-3 py-2 text-xs font-semibold text-rose-800">
                {pwError}
              </div>
            )}
            {pwMessage && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300/70 px-3 py-2 text-xs font-semibold text-emerald-800">
                {pwMessage}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Old Password</label>
                <div className="relative">
                  <input
                    type={showCurPw ? "text" : "password"}
                    required
                    placeholder="Enter old password"
                    value={pwForm.current_password}
                    onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                    className="glass-input w-full rounded-2xl pl-3.5 pr-10 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurPw((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                    aria-label="Toggle old password visibility"
                  >
                    {showCurPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    required
                    minLength={8}
                    placeholder="Enter new password"
                    value={pwForm.new_password}
                    onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                    className="glass-input w-full rounded-2xl pl-3.5 pr-10 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                    aria-label="Toggle new password visibility"
                  >
                    {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfPw ? "text" : "password"}
                    required
                    minLength={8}
                    placeholder="Re-enter new password"
                    value={pwForm.confirm_password}
                    onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })}
                    className="glass-input w-full rounded-2xl pl-3.5 pr-10 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfPw((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {pwForm.confirm_password && pwForm.new_password !== pwForm.confirm_password && (
                  <p className="text-[11px] font-semibold text-rose-600 mt-1">
                    Passwords do not match.
                  </p>
                )}
              </div>
            </div>

            <PasswordCriteriaBox password={pwForm.new_password} compact />

            {onForgotOldPassword && user && (
              <div className="rounded-2xl bg-sky-500/10 border border-sky-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-700">
                  Forgot your old password?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordModal(false);
                    onForgotOldPassword(user.email);
                  }}
                  className="text-xs font-extrabold text-blue-700 hover:text-blue-900 hover:underline shrink-0"
                >
                  Reset using Email OTP →
                </button>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={pwSubmitting}
                className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-60"
              >
                {pwSubmitting ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
