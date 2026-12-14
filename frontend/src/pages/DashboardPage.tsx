import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Baby,
  Building2,
  CalendarCheck2,
  ClipboardList,
  IndianRupee,
  Megaphone,
} from "lucide-react";
import { apiRequest, formatINR } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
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
    return <div className="p-8 text-center text-slate-500">Loading dashboard...</div>;
  }

  const allergyKids = students.filter((s) => s.allergies && s.allergies.toLowerCase() !== "none");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          Welcome back, {user?.full_name}
        </h2>
        <p className="text-sm text-slate-500">
          {user?.role === "PARENT"
            ? "Here is today's summary for your children at LittleBloom Playschool."
            : "Live overview of classrooms, attendance, student safety, and INR billing."}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-amber-100 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-400">
              {user?.role === "PARENT" ? "My Children" : "Total Students"}
            </span>
            <Baby className="h-5 w-5 text-orange-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.total_students}</p>
          <p className="text-xs text-slate-500 mt-1">Across {stats.total_classrooms} classrooms</p>
        </div>

        <div className="bg-white rounded-2xl border border-amber-100 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-400">Attendance Today</span>
            <CalendarCheck2 className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.attendance_rate}%</p>
          <p className="text-xs text-slate-500 mt-1">
            {stats.present_today} Present · {stats.late_today} Late · {stats.absent_today} Absent
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-amber-100 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-400">
              {user?.role === "PARENT" ? "Pending Fees" : "Collected / Pending"}
            </span>
            <IndianRupee className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatINR(user?.role === "PARENT" ? stats.pending_fees_inr : stats.collected_fees_inr)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Pending / Overdue: {formatINR(stats.pending_fees_inr)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-amber-100 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-400">Pending Leaves</span>
            <ClipboardList className="h-5 w-5 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.pending_leave_requests}</p>
          <p className="text-xs text-slate-500 mt-1">{stats.total_announcements} active notices</p>
        </div>
      </div>

      {allergyKids.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-rose-900">Allergy & Safety Watch</h3>
            <p className="text-xs text-rose-800 mt-1">
              {allergyKids
                .map((k) => `${k.first_name} ${k.last_name} (${k.classroom_name}: ${k.allergies})`)
                .join(" · ")}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-amber-100 p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="h-4 w-4 text-orange-500" />
            <h3 className="font-bold text-slate-900">Latest Daily Activity Reports</h3>
          </div>
          <div className="space-y-3">
            {logs.slice(0, 4).map((log) => (
              <div key={log.id} className="rounded-xl border border-slate-100 bg-amber-50/30 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-slate-900">
                    {log.child_name} · <span className="text-slate-500 font-normal">{log.classroom_name}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge value={log.meal_status} />
                    <span className="text-xs text-slate-500">{log.log_date}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-700 mt-1.5">{log.activities_summary}</p>
                <p className="text-xs text-slate-500 mt-1 italic">"{log.teacher_notes}"</p>
              </div>
            ))}
            {logs.length === 0 && (
              <p className="text-sm text-slate-500">No daily activity logs recorded yet.</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-100 p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Megaphone className="h-4 w-4 text-orange-500" />
            <h3 className="font-bold text-slate-900">Recent Announcements</h3>
          </div>
          <div className="space-y-3">
            {announcements.slice(0, 4).map((notice) => (
              <div key={notice.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-sm text-slate-900">{notice.title}</h4>
                  <span className="text-xs rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 font-medium">
                    {notice.target_audience}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5">{notice.message}</p>
                <p className="text-[11px] text-slate-400 mt-1.5">Posted by {notice.author_name}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
