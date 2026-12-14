import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarCheck2,
  ClipboardCheck,
  IndianRupee,
  Megaphone,
  Moon,
  Plus,
  Smile,
  Sparkles,
  Utensils,
} from "lucide-react";
import { apiRequest, formatINR } from "../api/client";
import type { NavTab } from "../components/Layout";
import { StatusBadge } from "../components/StatusBadge";
import { SCHOOL_INFO } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import type { Announcement, Child, Classroom, DailyLog, DashboardStats } from "../types";

interface DashboardPageProps {
  onNavigate?: (tab: NavTab) => void;
}

const POD_CLASSES = ["pod-amber", "pod-sky", "pod-violet", "pod-emerald"];
const POD_RING_COLORS = ["#fbbf24", "#38bdf8", "#c084fc", "#34d399"];
const AVATAR_BG = [
  "from-amber-400 to-orange-500",
  "from-sky-400 to-blue-600",
  "from-violet-400 to-purple-600",
  "from-emerald-400 to-teal-600",
];

function RadialDonut({
  percent,
  color,
  glowColor,
  size = 86,
  strokeWidth = 9,
  centerLabel,
}: {
  percent: number;
  color: string;
  glowColor: string;
  size?: number;
  strokeWidth?: number;
  centerLabel?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ filter: `drop-shadow(0 0 8px ${glowColor})` }}
        />
      </svg>
      {centerLabel && (
        <span className="absolute text-xs font-extrabold text-white">{centerLabel}</span>
      )}
    </div>
  );
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [students, setStudents] = useState<Child[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<DashboardStats>("/dashboard/stats"),
      apiRequest<Child[]>("/children"),
      apiRequest<Classroom[]>("/classrooms"),
      apiRequest<DailyLog[]>("/daily-logs"),
      apiRequest<Announcement[]>("/announcements"),
    ])
      .then(([s, c, r, l, a]) => {
        setStats(s);
        setStudents(c);
        setClassrooms(r);
        setLogs(l);
        setAnnouncements(a);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !stats) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center text-slate-700 font-semibold">
        Loading Edu Vedha creative bento dashboard...
      </div>
    );
  }

  const allergyKids = students.filter((s) => s.allergies && s.allergies.toLowerCase() !== "none");
  const totalFeeBilled = stats.collected_fees_inr + stats.pending_fees_inr;
  const collectionPct =
    totalFeeBilled > 0 ? Math.round((stats.collected_fees_inr / totalFeeBilled) * 100) : 0;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  return (
    <div className="space-y-5">
      {/* Hero Welcome Banner + Quick Action Pills */}
      <div className="glass-smoke rounded-[2rem] p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-sky-200 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            {SCHOOL_INFO.name} · Academic Year 2026–27
          </p>
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mt-1">
            {greeting}, {user?.full_name}!
          </h2>
          <p className="text-xs md:text-sm text-slate-100/85 mt-1">
            {user?.role === "PARENT"
              ? "Stay connected with your child's meals, naps, activities, and fee receipts."
              : `${stats.total_students} active little learners across ${stats.total_classrooms} classrooms · ${stats.new_enquiries} new enquiries`}
          </p>
        </div>

        {onNavigate && (
          <div className="flex flex-wrap gap-2">
            {user?.role === "ADMIN" && (
              <button
                onClick={() => onNavigate("students")}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 border border-white/40 px-4 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
              >
                <Plus className="h-3.5 w-3.5" /> New Admission
              </button>
            )}
            {user?.role !== "PARENT" && (
              <>
                <button
                  onClick={() => onNavigate("attendance")}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 border border-white/40 px-4 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                >
                  <CalendarCheck2 className="h-3.5 w-3.5" /> Mark Attendance
                </button>
                <button
                  onClick={() => onNavigate("daily_logs")}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-br from-violet-400 to-purple-600 border border-white/40 px-4 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                >
                  <BookOpenCheck className="h-3.5 w-3.5" /> Post Diary
                </button>
              </>
            )}
            <button
              onClick={() => onNavigate("fees")}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 border border-white/40 px-4 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
            >
              <IndianRupee className="h-3.5 w-3.5" /> {user?.role === "PARENT" ? "Fee Receipts" : "Collect Fee"}
            </button>
          </div>
        )}
      </div>

      {/* Two Large Glowing Radial Donut KPI Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-smoke rounded-[2rem] p-6 text-white flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-200">
              Attendance Today
            </p>
            <p className="text-4xl font-extrabold tracking-tight">{stats.attendance_rate}%</p>
            <p className="text-xs text-slate-100/85">
              {stats.present_today} Present · {stats.late_today} Late · {stats.absent_today} Absent
            </p>
          </div>
          <RadialDonut
            percent={stats.attendance_rate}
            color="#38bdf8"
            glowColor="rgba(56, 189, 248, 0.75)"
            size={92}
            strokeWidth={10}
          />
        </div>

        <div className="glass-smoke rounded-[2rem] p-6 text-white flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-200">
              {user?.role === "PARENT" ? "Fee Summary" : "Fee Collection"}
            </p>
            <p className="text-4xl font-extrabold tracking-tight">
              {formatINR(user?.role === "PARENT" ? stats.pending_fees_inr : stats.collected_fees_inr)}
            </p>
            <p className="text-xs text-slate-100/85">
              {collectionPct}% Collected · Pending / Overdue: {formatINR(stats.pending_fees_inr)}
            </p>
          </div>
          <RadialDonut
            percent={collectionPct}
            color="#fbbf24"
            glowColor="rgba(251, 191, 36, 0.75)"
            size={92}
            strokeWidth={10}
          />
        </div>
      </div>

      {/* Color-Tinted 3D Glass Classroom & Standard Pods */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
            Classrooms & Standards ({classrooms.length})
          </h3>
          {onNavigate && (
            <button
              onClick={() => onNavigate("classrooms")}
              className="text-xs font-extrabold text-teal-800 hover:underline"
            >
              Manage Standards →
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {classrooms.map((room, idx) => {
          const podClass = POD_CLASSES[idx % POD_CLASSES.length];
          const ringColor = POD_RING_COLORS[idx % POD_RING_COLORS.length];
          const pct = Math.min(100, Math.round((room.enrolled_count / room.capacity) * 100));
          const roomKids = students.filter((s) => s.classroom_id === room.id && s.status === "ACTIVE");

          return (
            <div
              key={room.id}
              onClick={() => onNavigate && onNavigate("classrooms")}
              className={`${podClass} rounded-[1.8rem] p-5 text-white cursor-pointer flex flex-col justify-between gap-4`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold leading-tight">{room.program_level}</h3>
                  <p className="text-xs text-white/90 font-medium mt-0.5">
                    {room.name} · {room.enrolled_count}/{room.capacity} Enrolled
                  </p>
                </div>
                <span className="rounded-full bg-white/25 border border-white/40 px-2.5 py-0.5 text-[11px] font-bold">
                  Active
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex -space-x-2">
                  {roomKids.slice(0, 4).map((kid, kIdx) => (
                    <div
                      key={kid.id}
                      title={`${kid.first_name} ${kid.last_name}`}
                      className={`h-8 w-8 rounded-full bg-gradient-to-br ${
                        AVATAR_BG[(idx + kIdx) % AVATAR_BG.length]
                      } border-2 border-white/85 flex items-center justify-center text-[11px] font-extrabold text-white shadow-sm`}
                    >
                      {kid.first_name[0]}
                      {kid.last_name[0]}
                    </div>
                  ))}
                  {roomKids.length > 4 && (
                    <div className="h-8 w-8 rounded-full bg-slate-900/40 border-2 border-white/80 flex items-center justify-center text-[10px] font-bold">
                      +{roomKids.length - 4}
                    </div>
                  )}
                  {roomKids.length === 0 && (
                    <span className="text-xs text-white/80">Open seats</span>
                  )}
                </div>

                <RadialDonut
                  percent={pct}
                  color={ringColor}
                  glowColor="rgba(255,255,255,0.45)"
                  size={54}
                  strokeWidth={6}
                  centerLabel={`${pct}%`}
                />
              </div>
            </div>
          );
        })}
        </div>
      </div>

      {allergyKids.length > 0 && (
        <div className="rounded-3xl bg-rose-500/20 backdrop-blur-md border border-rose-300/75 p-4 flex items-start gap-3 shadow-lg">
          <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-rose-500 to-red-600 text-white flex items-center justify-center shrink-0">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-rose-950">Allergy & Child Safety Watch</h3>
            <p className="text-xs font-semibold text-rose-900 mt-0.5">
              {allergyKids
                .map((k) => `${k.first_name} ${k.last_name} (${k.classroom_name}: ${k.allergies})`)
                .join(" · ")}
            </p>
          </div>
        </div>
      )}

      {/* Today's Parent Diary Timeline + Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-panel rounded-[2rem] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center">
                <BookOpenCheck className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900">
                  Today's Parent Diary · Activity Timeline
                </h3>
                <p className="text-xs text-slate-500">Live classroom highlights shared with parents</p>
              </div>
            </div>
            {onNavigate && (
              <button
                onClick={() => onNavigate("daily_logs")}
                className="text-xs font-extrabold text-blue-700 hover:underline"
              >
                View All →
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {logs.slice(0, 4).map((log) => (
              <div key={log.id} className="glass-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-extrabold text-sm text-slate-900">{log.child_name}</p>
                    <p className="text-[11px] font-semibold text-sky-700">
                      {log.classroom_name} · {log.log_date}
                    </p>
                  </div>
                  <StatusBadge value={log.meal_status} />
                </div>
                <p className="text-xs text-slate-700 font-medium leading-relaxed">
                  {log.activities_summary}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-900">
                    <Smile className="h-3 w-3" /> {log.mood}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-900">
                    <Utensils className="h-3 w-3" /> Meals: {log.meal_status}
                  </span>
                  {log.nap_duration && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-0.5 font-semibold text-violet-900">
                      <Moon className="h-3 w-3" /> Nap logged
                    </span>
                  )}
                </div>
              </div>
            ))}
            {logs.length === 0 && (
              <p className="text-sm text-slate-500">No daily activity logs recorded yet.</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 glass-panel rounded-[2rem] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center">
                <Megaphone className="h-4 w-4" />
              </div>
              <h3 className="font-extrabold text-slate-900">Campus Notices</h3>
            </div>
            {user?.role !== "PARENT" && onNavigate && (
              <button
                onClick={() => onNavigate("admissions")}
                className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 border border-sky-300/60 px-2.5 py-0.5 text-[11px] font-bold text-blue-900"
              >
                <ClipboardCheck className="h-3 w-3" />
                {stats.new_enquiries} New Enquiries
              </button>
            )}
          </div>

          <div className="space-y-3">
            {announcements.slice(0, 3).map((notice) => (
              <div key={notice.id} className="glass-subcard rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-slate-900">{notice.title}</h4>
                  <span className="text-[11px] rounded-full bg-sky-500/15 border border-sky-300/60 text-blue-900 px-2 py-0.5 font-bold shrink-0">
                    {notice.target_audience}
                  </span>
                </div>
                <p className="text-xs text-slate-700 mt-1.5">{notice.message}</p>
                <p className="text-[11px] text-slate-500 mt-1.5">By {notice.author_name}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
