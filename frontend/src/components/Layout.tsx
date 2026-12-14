import React, { useState } from "react";
import {
  Baby,
  BookOpenCheck,
  Building2,
  CalendarCheck2,
  ClipboardCheck,
  ExternalLink,
  IndianRupee,
  Instagram,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  Phone,
  Star,
  Users,
  X,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { SCHOOL_INFO } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import { StatusBadge } from "./StatusBadge";

export type NavTab =
  | "dashboard"
  | "students"
  | "classrooms"
  | "attendance"
  | "daily_logs"
  | "fees"
  | "notices"
  | "admissions"
  | "users";

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: Array<"ADMIN" | "TEACHER" | "PARENT">;
}[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "admissions", label: "Admissions", icon: ClipboardCheck, roles: ["ADMIN", "TEACHER"] },
  { id: "students", label: "Students & Safety", icon: Baby },
  { id: "classrooms", label: "Classrooms", icon: Building2 },
  { id: "attendance", label: "Attendance", icon: CalendarCheck2 },
  { id: "daily_logs", label: "Parent Diary", icon: BookOpenCheck },
  { id: "fees", label: "Fee Ledger", icon: IndianRupee },
  { id: "notices", label: "Notices & Leaves", icon: Megaphone },
  { id: "users", label: "Staff & Parents", icon: Users, roles: ["ADMIN", "TEACHER"] },
];

export const Layout: React.FC<LayoutProps> = ({ activeTab, onSelectTab, children }) => {
  const { user, logout } = useAuth();
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [pwForm, setPwForm] = useState({ current_password: "", new_password: "" });
  const [pwMessage, setPwMessage] = useState("");
  const [pwError, setPwError] = useState("");

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError("");
    setPwMessage("");
    try {
      const res = await apiRequest<{ message: string }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(pwForm),
      });
      setPwMessage(res.message);
      setPwForm({ current_password: "", new_password: "" });
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Could not update password");
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 p-3 md:p-6 max-w-[1460px] mx-auto">
        {/* Option 3: Pastel Mint & Aqua Pearl 3D Frosted Glass Sidebar */}
        <aside className="no-print w-full lg:w-72 shrink-0 glass-mint-sidebar rounded-[2rem] text-slate-800 flex flex-col justify-between p-4">
          <div className="space-y-5">
            {/* Exact School Crest Lockup */}
            <div className="flex items-center gap-3 px-1 pt-1">
              <div className="logo-3d-medallion h-14 w-14 rounded-full p-0.5 shrink-0 overflow-hidden">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt={SCHOOL_INFO.name}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <h1 className="font-extrabold text-sm text-slate-900 leading-snug tracking-tight">
                  {SCHOOL_INFO.name}
                </h1>
                <p className="text-[11px] font-semibold text-teal-700 truncate mt-0.5">
                  {SCHOOL_INFO.tagline}
                </p>
              </div>
            </div>

            <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectTab(item.id)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold whitespace-nowrap transition-all ${
                      active
                        ? "glass-mint-active"
                        : "text-slate-700 hover:bg-white/70 hover:text-teal-800"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? "text-white" : "text-teal-600"}`} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 mt-5">
            {/* Campus Desk Info inside Light Mint-Aqua Glass */}
            <div className="hidden lg:block glass-subcard rounded-2xl p-3.5 space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Campus Desk</span>
                <a
                  href={SCHOOL_INFO.justdialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/60 px-2 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-400/30"
                >
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                  {SCHOOL_INFO.rating} Justdial
                </a>
              </div>
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-600">
                <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                <span>{SCHOOL_INFO.address}</span>
              </p>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {SCHOOL_INFO.phones.map((ph) => (
                  <a
                    key={ph}
                    href={`tel:${ph}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/80 border border-white px-2 py-1 text-[11px] font-semibold text-teal-900 hover:bg-white shadow-xs"
                  >
                    <Phone className="h-3 w-3 text-teal-600" />
                    {ph}
                  </a>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1 text-[11px]">
                <a
                  href={SCHOOL_INFO.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-pink-700 hover:underline"
                >
                  <Instagram className="h-3.5 w-3.5" />
                  {SCHOOL_INFO.instagramHandle}
                </a>
                <span className="text-slate-300">•</span>
                <a
                  href={SCHOOL_INFO.justdialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                >
                  Justdial <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            {/* User Session Card */}
            {user && (
              <div className="glass-subcard rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-gradient-to-br from-teal-400 to-sky-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0 border border-white shadow-xs">
                      {user.full_name
                        .split(" ")
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join("")}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{user.full_name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                    </div>
                  </div>
                  <StatusBadge value={user.role} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setPwMessage("");
                      setPwError("");
                      setShowPasswordModal(true);
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/85 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white shadow-xs transition"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-teal-600" />
                    Password
                  </button>
                  <button
                    onClick={logout}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/85 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 shadow-xs transition"
                  >
                    <LogOut className="h-3.5 w-3.5 text-rose-500" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col gap-5">
          <header className="no-print glass-panel rounded-3xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.7)]" />
              <span className="text-xs font-bold text-slate-800">
                {SCHOOL_INFO.shortAddress} · {SCHOOL_INFO.programsSummary}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <a
                href={`tel:${SCHOOL_INFO.phones[0]}`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/80 border border-white px-3 py-1 font-bold text-blue-900 shadow-xs hover:bg-white"
              >
                <Phone className="h-3.5 w-3.5 text-teal-600" />
                {SCHOOL_INFO.phones.join(" / ")}
              </a>
              <a
                href={SCHOOL_INFO.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-pink-500/15 to-amber-500/15 border border-pink-200/80 px-3 py-1 font-bold text-pink-800 hover:from-pink-500/25 hover:to-amber-500/25"
              >
                <Instagram className="h-3.5 w-3.5" />
                {SCHOOL_INFO.instagramHandle}
              </a>
            </div>
          </header>

          <main className="flex-1">{children}</main>

          <footer className="no-print glass-subcard rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <span className="font-bold text-slate-900">
              © {new Date().getFullYear()} {SCHOOL_INFO.name}
            </span>
            <span>{SCHOOL_INFO.address}</span>
          </footer>
        </div>
      </div>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handlePasswordChange}
            className="glass-panel bg-white/95 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">Change Password</h3>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {pwError && <p className="text-xs font-semibold text-rose-700">{pwError}</p>}
            {pwMessage && <p className="text-xs font-semibold text-emerald-700">{pwMessage}</p>}
            <input
              type="password"
              required
              placeholder="Current Password"
              value={pwForm.current_password}
              onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
              className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="New Password (min 6 chars)"
              value={pwForm.new_password}
              onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
              className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Close
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
