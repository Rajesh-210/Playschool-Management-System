import React from "react";
import {
  Baby,
  BookOpenCheck,
  Building2,
  CalendarCheck2,
  ExternalLink,
  IndianRupee,
  Instagram,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  Phone,
  Star,
} from "lucide-react";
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
  | "notices";

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "students", label: "Students & Safety", icon: Baby },
  { id: "classrooms", label: "Classrooms", icon: Building2 },
  { id: "attendance", label: "Attendance", icon: CalendarCheck2 },
  { id: "daily_logs", label: "Daily Diary", icon: BookOpenCheck },
  { id: "fees", label: "Fees & Billing", icon: IndianRupee },
  { id: "notices", label: "Notices & Leaves", icon: Megaphone },
];

export const Layout: React.FC<LayoutProps> = ({ activeTab, onSelectTab, children }) => {
  const { user, logout } = useAuth();

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Ambient 3D floating spheres for realistic glass refraction */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10 no-print">
        <div className="animate-float-slow absolute -top-20 -left-16 h-80 w-80 rounded-full bg-gradient-to-br from-sky-300/45 to-blue-500/25 blur-3xl" />
        <div className="animate-float-slow absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-gradient-to-br from-amber-300/40 to-orange-400/20 blur-3xl" />
        <div className="animate-float-slow absolute -bottom-24 left-1/3 h-80 w-80 rounded-full bg-gradient-to-br from-emerald-300/35 to-teal-400/20 blur-3xl" />
      </div>

      <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 p-3 md:p-6 max-w-[1440px] mx-auto">
        {/* 3D Floating Glass Sidebar */}
        <aside className="no-print w-full lg:w-72 shrink-0 glass-panel rounded-3xl flex flex-col justify-between p-4">
          <div className="space-y-4">
            {/* School Crest Lockup */}
            <div className="glass-subcard rounded-2xl p-3.5 flex items-center gap-3">
              <div className="logo-3d-medallion h-14 w-14 rounded-full p-0.5 shrink-0 overflow-hidden">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt={SCHOOL_INFO.name}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <h1 className="font-extrabold text-sm text-slate-900 leading-snug">
                  {SCHOOL_INFO.name}
                </h1>
                <p className="text-[11px] font-medium text-sky-700 truncate mt-0.5">
                  {SCHOOL_INFO.tagline}
                </p>
              </div>
            </div>

            {/* Navigation */}
            <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectTab(item.id)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold whitespace-nowrap transition-all ${
                      active
                        ? "glass-btn-primary"
                        : "text-slate-700 hover:bg-white/65 hover:text-blue-800"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? "text-white" : "text-sky-600"}`} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 mt-4">
            {/* Campus Info Card */}
            <div className="hidden lg:block glass-subcard rounded-2xl p-3.5 space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">Campus Desk</span>
                <a
                  href={SCHOOL_INFO.justdialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 border border-amber-300/60 px-2 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-400/35"
                >
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                  {SCHOOL_INFO.rating} Justdial
                </a>
              </div>
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-600">
                <MapPin className="h-3.5 w-3.5 text-sky-600 shrink-0 mt-0.5" />
                <span>{SCHOOL_INFO.address}</span>
              </p>
              <div className="flex flex-wrap gap-2 pt-0.5">
                {SCHOOL_INFO.phones.map((ph) => (
                  <a
                    key={ph}
                    href={`tel:${ph}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/75 border border-white px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-white"
                  >
                    <Phone className="h-3 w-3 text-sky-600" />
                    {ph}
                  </a>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <a
                  href={SCHOOL_INFO.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-pink-700 hover:underline"
                >
                  <Instagram className="h-3.5 w-3.5" />
                  {SCHOOL_INFO.instagramHandle}
                </a>
                <span className="text-slate-300">•</span>
                <a
                  href={SCHOOL_INFO.justdialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  Justdial <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            {/* User Session Card */}
            {user && (
              <div className="glass-subcard rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{user.full_name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                  </div>
                  <StatusBadge value={user.role} />
                </div>
                <button
                  onClick={logout}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/80 bg-white/75 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white shadow-xs transition"
                >
                  <LogOut className="h-3.5 w-3.5 text-rose-500" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col gap-5">
          {/* Top Glass Campus Header */}
          <header className="no-print glass-panel rounded-3xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.7)]" />
              <span className="text-xs font-semibold text-slate-700">
                {SCHOOL_INFO.shortAddress} · Playgroup · Nursery · LKG · UKG
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <a
                href={`tel:${SCHOOL_INFO.phones[0]}`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/75 border border-white px-3 py-1 font-semibold text-blue-900 shadow-xs hover:bg-white"
              >
                <Phone className="h-3.5 w-3.5 text-sky-600" />
                {SCHOOL_INFO.phones.join(" / ")}
              </a>
              <a
                href={SCHOOL_INFO.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-pink-500/15 to-amber-500/15 border border-pink-200/70 px-3 py-1 font-semibold text-pink-800 hover:from-pink-500/25 hover:to-amber-500/25"
              >
                <Instagram className="h-3.5 w-3.5" />
                {SCHOOL_INFO.instagramHandle}
              </a>
            </div>
          </header>

          <main className="flex-1">{children}</main>

          {/* Campus Footer */}
          <footer className="no-print glass-subcard rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">
              © {new Date().getFullYear()} {SCHOOL_INFO.name}
            </span>
            <span>{SCHOOL_INFO.address}</span>
          </footer>
        </div>
      </div>
    </div>
  );
};
