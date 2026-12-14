import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Baby,
  BookOpenCheck,
  CalendarCheck2,
  ClipboardList,
  IndianRupee,
  Megaphone,
} from "lucide-react";
import { apiRequest, formatINR } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import { SCHOOL_INFO } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import type { Announcement, Child, DailyLog, DashboardStats } from "../types";

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [students, setStudents] = useState<Child[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<DashboardStats>("/dashboard/stats"),
      apiRequest<Child[]>("/children"),
      apiRequest<DailyLog[]>("/daily-logs"),
      apiRequest<Announcement[]>("/announcements"),
    ])
      .then(([s, c, l, a]) => {
        setStats(s);
        setStudents(c);
        setLogs(l);
        setAnnouncements(a);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !stats) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center text-slate-600 font-medium">
        Loading Edu Vedha campus overview...
      </div>
    );
  }

  const allergyKids = students.filter((s) => s.allergies && s.allergies.toLowerCase() !== "none");

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
            {SCHOOL_INFO.name}
          </p>
          <h2 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            Welcome back, {user?.full_name}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {user?.role === "PARENT"
              ? "Live overview of your child's daily diary, attendance, and school notices."
              : "Real-time overview of classrooms, attendance, student safety, and INR billing."}
          </p>
        </div>
        <div className="flex items-center gap-3 glass-subcard rounded-2xl px-4 py-2.5">
          <div className="logo-3d-medallion h-11 w-11 rounded-full p-0.5 overflow-hidden">
            <img
              src={SCHOOL_INFO.logoUrl}
              alt={SCHOOL_INFO.shortName}
              className="h-full w-full rounded-full object-cover"
            />
          </div>
          <div className="text-xs">
            <p className="font-bold text-slate-900">{SCHOOL_INFO.shortName} Vanasthalipuram</p>
            <p className="text-slate-500">"{SCHOOL_INFO.tagline}"</p>
          </div>
        </div>
      </div>

      {/* 3D Glass KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {user?.role === "PARENT" ? "My Children" : "Total Students"}
            </span>
            <div className="icon-3d-badge h-10 w-10 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center">
              <Baby className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">{stats.total_students}</p>
          <p className="text-xs font-medium text-slate-600 mt-1">
            Across {stats.total_classrooms} classrooms
          </p>
        </div>

        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Attendance Today
            </span>
            <div className="icon-3d-badge h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">{stats.attendance_rate}%</p>
          <p className="text-xs font-medium text-slate-600 mt-1">
            {stats.present_today} Present · {stats.late_today} Late · {stats.absent_today} Absent
          </p>
        </div>

        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {user?.role === "PARENT" ? "Pending Fees" : "Collected / Pending"}
            </span>
            <div className="icon-3d-badge h-10 w-10 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center">
              <IndianRupee className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {formatINR(user?.role === "PARENT" ? stats.pending_fees_inr : stats.collected_fees_inr)}
          </p>
          <p className="text-xs font-medium text-slate-600 mt-1">
            Pending / Overdue: {formatINR(stats.pending_fees_inr)}
          </p>
        </div>

        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Pending Leaves
            </span>
            <div className="icon-3d-badge h-10 w-10 rounded-2xl bg-gradient-to-br from-violet-400 to-indigo-600 text-white flex items-center justify-center">
              <ClipboardList className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">{stats.pending_leave_requests}</p>
          <p className="text-xs font-medium text-slate-600 mt-1">
            {stats.total_announcements} active campus notices
          </p>
        </div>
      </div>

      {allergyKids.length > 0 && (
        <div className="rounded-3xl bg-rose-500/10 backdrop-blur-md border border-rose-300/70 p-4 flex items-start gap-3 shadow-sm">
          <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-rose-500 to-red-600 text-white flex items-center justify-center shrink-0">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-rose-950">Allergy & Child Safety Watch</h3>
            <p className="text-xs font-medium text-rose-900 mt-1">
              {allergyKids
                .map((k) => `${k.first_name} ${k.last_name} (${k.classroom_name}: ${k.allergies})`)
                .join(" · ")}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-3xl p-5">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="icon-3d-badge h-8 w-8 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center">
              <BookOpenCheck className="h-4 w-4" />
            </div>
            <h3 className="font-extrabold text-slate-900">Latest Daily Activity Reports</h3>
          </div>
          <div className="space-y-3">
            {logs.slice(0, 4).map((log) => (
              <div key={log.id} className="glass-subcard rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900">
                    {log.child_name} ·{" "}
                    <span className="text-sky-700 font-medium">{log.classroom_name}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge value={log.meal_status} />
                    <span className="text-xs text-slate-500">{log.log_date}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-700 mt-1.5">{log.activities_summary}</p>
                {log.teacher_notes && (
                  <p className="text-xs text-slate-500 mt-1 italic">"{log.teacher_notes}"</p>
                )}
              </div>
            ))}
            {logs.length === 0 && (
              <p className="text-sm text-slate-500">No daily activity logs recorded yet.</p>
            )}
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-5">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="icon-3d-badge h-8 w-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center">
              <Megaphone className="h-4 w-4" />
            </div>
            <h3 className="font-extrabold text-slate-900">Recent Announcements</h3>
          </div>
          <div className="space-y-3">
            {announcements.slice(0, 4).map((notice) => (
              <div key={notice.id} className="glass-subcard rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-slate-900">{notice.title}</h4>
                  <span className="text-xs rounded-full bg-sky-500/15 border border-sky-300/60 text-blue-900 px-2.5 py-0.5 font-semibold">
                    {notice.target_audience}
                  </span>
                </div>
                <p className="text-xs text-slate-700 mt-1.5">{notice.message}</p>
                <p className="text-[11px] text-slate-500 mt-1.5">Posted by {notice.author_name}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
