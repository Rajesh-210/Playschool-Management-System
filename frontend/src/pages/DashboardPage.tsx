import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BellRing,
  BookOpenCheck,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  Camera,
  Check,
  ClipboardCheck,
  FileBadge2,
  Film,
  Globe,
  GraduationCap,
  IndianRupee,
  Megaphone,
  MessageSquareHeart,
  Moon,
  Plus,
  ShieldCheck,
  Smile,
  Sparkles,
  TrendingUp,
  Users,
  Utensils,
  X,
} from "lucide-react";
import { apiRequest, authMediaUrl, formatINR } from "../api/client";
import type { NavTab } from "../components/Layout";
import { StatusBadge } from "../components/StatusBadge";
import { SCHOOL_INFO } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import type {
  AcademicPortalSummary,
  AcademicSubTab,
  ActivitiesSubTab,
  AdmissionEnquiry,
  Announcement,
  AttendanceRecord,
  Child,
  Classroom,
  DailyLog,
  DashboardStats,
  FeeInvoice,
  FeeReminder,
  Holiday,
  LeaveRequest,
  ParentActivitiesPortalResponse,
  ParentFeedback,
} from "../types";

interface DashboardPageProps {
  onNavigate?: (tab: NavTab) => void;
  onNavigateToAcademics?: (subTab: AcademicSubTab) => void;
  onNavigateToActivities?: (subTab: ActivitiesSubTab) => void;
}

const POD_VARIANTS = [
  { card: "pod-mint", ring: "#059669", badge: "bg-emerald-600/15 text-emerald-900", avatar: "from-emerald-500 to-teal-600" },
  { card: "pod-sky", ring: "#0284c7", badge: "bg-sky-600/15 text-sky-900", avatar: "from-sky-500 to-blue-600" },
  { card: "pod-amber", ring: "#d97706", badge: "bg-amber-600/15 text-amber-900", avatar: "from-amber-500 to-orange-600" },
  { card: "pod-violet", ring: "#7c3aed", badge: "bg-violet-600/15 text-violet-900", avatar: "from-violet-500 to-purple-600" },
  { card: "pod-rose", ring: "#e11d48", badge: "bg-rose-600/15 text-rose-900", avatar: "from-rose-500 to-pink-600" },
];

function MiniSparkline({ points, stroke }: { points: number[]; stroke: string }) {
  const w = 96;
  const h = 34;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((p, idx) => {
    const x = (idx / Math.max(1, points.length - 1)) * (w - 8) + 4;
    const y = h - 5 - ((p - min) / span) * (h - 10);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const polyline = coords.join(" ");
  const last = coords[coords.length - 1]?.split(",") ?? ["92", "17"];

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill={stroke} stroke="#ffffff" strokeWidth="1.5" />
    </svg>
  );
}

function CircularRing({
  percent,
  color,
  size = 56,
  strokeWidth = 6,
  label,
}: {
  percent: number;
  color: string;
  size?: number;
  strokeWidth?: number;
  label?: string;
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
          stroke="rgba(15,23,42,0.1)"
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
        />
      </svg>
      <span className="absolute text-xs font-extrabold text-slate-900">{label ?? `${clamped}%`}</span>
    </div>
  );
}

function SemiCircularGauge({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = 78;
  const strokeWidth = 15;
  const halfCircumference = Math.PI * radius;
  const offset = halfCircumference - (clamped / 100) * halfCircumference;

  return (
    <div className="relative flex flex-col items-center justify-center pt-2">
      <svg width="200" height="114" viewBox="0 0 200 114">
        <defs>
          <linearGradient id="auroraGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="55%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        <path
          d="M 22 98 A 78 78 0 0 1 178 98"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        <path
          d="M 22 98 A 78 78 0 0 1 178 98"
          fill="none"
          stroke="url(#auroraGaugeGrad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={halfCircumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="-mt-12 text-center">
        <p className="text-3xl font-extrabold tracking-tight text-slate-900">{clamped}%</p>
        <p className="text-xs font-semibold text-slate-500">Present Today</p>
      </div>
    </div>
  );
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onNavigateToAcademics,
  onNavigateToActivities,
}) => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [students, setStudents] = useState<Child[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [invoices, setInvoices] = useState<FeeInvoice[]>([]);
  const [enquiries, setEnquiries] = useState<AdmissionEnquiry[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [reminders, setReminders] = useState<FeeReminder[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<ParentFeedback[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [portal, setPortal] = useState<AcademicPortalSummary | null>(null);
  const [parentActPortal, setParentActPortal] = useState<ParentActivitiesPortalResponse | null>(null);
  const [feeChartMode, setFeeChartMode] = useState<"standard" | "component">("standard");
  const [loading, setLoading] = useState(true);
  const [leaveUpdatingId, setLeaveUpdatingId] = useState<number | null>(null);

  const loadDashboard = async () => {
    try {
      const isAdmin = user?.role === "ADMIN";
      const isTeacher = user?.role === "TEACHER";
      const isParentRole = user?.role === "PARENT";
      const [s, c, r, f, l, a, lv, att, rem, fb, hol, enq, acPortal, paPortal] = await Promise.all([
        apiRequest<DashboardStats>("/dashboard/stats"),
        apiRequest<Child[]>("/children"),
        apiRequest<Classroom[]>("/classrooms"),
        isTeacher ? Promise.resolve([]) : apiRequest<FeeInvoice[]>("/fees"),
        apiRequest<DailyLog[]>("/daily-logs"),
        apiRequest<Announcement[]>("/announcements"),
        apiRequest<LeaveRequest[]>("/leaves"),
        apiRequest<AttendanceRecord[]>("/attendance"),
        isTeacher ? Promise.resolve([]) : apiRequest<FeeReminder[]>("/fees/reminders?days_before=3"),
        apiRequest<ParentFeedback[]>("/feedback"),
        apiRequest<Holiday[]>("/holidays"),
        isAdmin ? apiRequest<AdmissionEnquiry[]>("/enquiries") : Promise.resolve([]),
        apiRequest<AcademicPortalSummary>("/academics/scorecards/portal"),
        isParentRole
          ? apiRequest<ParentActivitiesPortalResponse>("/activities/parent-portal")
          : Promise.resolve(null),
      ]);
      setStats(s);
      setStudents(c);
      setClassrooms(r);
      setInvoices(f);
      setLogs(l);
      setAnnouncements(a);
      setLeaves(lv);
      setAttendance(att);
      setReminders(rem);
      setFeedbackItems(fb);
      setHolidays(hol);
      setEnquiries(enq);
      setPortal(acPortal);
      setParentActPortal(paPortal);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user?.role]);

  const handleLeaveAction = async (leaveId: number, status: "APPROVED" | "REJECTED") => {
    setLeaveUpdatingId(leaveId);
    try {
      await apiRequest<LeaveRequest>(`/leaves/${leaveId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadDashboard();
    } finally {
      setLeaveUpdatingId(null);
    }
  };

  const feeByComponent = useMemo(() => {
    const totals = {
      tuition: 0,
      booksUniform: 0,
      activity: 0,
      admission: 0,
    };
    for (const inv of invoices) {
      totals.tuition += inv.tuition_amount || 0;
      totals.booksUniform += inv.books_uniform_fee || 0;
      totals.activity += inv.activity_fee || 0;
      totals.admission += inv.admission_fee || 0;
    }
    const items = [
      { label: "Tuition Fees (Terms 1–3)", amount: totals.tuition, color: "bg-blue-600", dot: "bg-blue-600" },
      { label: "Books & Uniform Kit", amount: totals.booksUniform, color: "bg-cyan-500", dot: "bg-cyan-500" },
      { label: "Admission Fee", amount: totals.admission, color: "bg-indigo-500", dot: "bg-indigo-500" },
      { label: "Activities & Martial Arts", amount: totals.activity, color: "bg-amber-500", dot: "bg-amber-500" },
    ];
    const totalSum = items.reduce((acc, item) => acc + item.amount, 0);
    return { items, totalSum };
  }, [invoices]);

  const feeByStandard = useMemo(() => {
    return classrooms.map((room) => {
      const roomInvoices = invoices.filter(
        (inv) => inv.program_level === room.program_level || inv.classroom_name === room.name
      );
      const paid = roomInvoices
        .filter((i) => i.status === "PAID")
        .reduce((acc, i) => acc + i.total_amount, 0);
      const pending = roomInvoices
        .filter((i) => i.status !== "PAID")
        .reduce((acc, i) => acc + i.total_amount, 0);
      return {
        label: room.program_level,
        paid,
        pending,
        total: paid + pending,
      };
    });
  }, [classrooms, invoices]);

  const funnelStats = useMemo(() => {
    const totalEnq = enquiries.length;
    const visitsOrContacted = enquiries.filter((e) =>
      ["CONTACTED", "VISITED", "ENROLLED"].includes(e.status)
    ).length;
    const joined = enquiries.filter((e) => e.status === "ENROLLED").length;
    const visitPct = totalEnq > 0 ? Math.round((visitsOrContacted / totalEnq) * 100) : 0;
    const joinedPct = totalEnq > 0 ? Math.round((joined / totalEnq) * 100) : 0;
    return { totalEnq, visitsOrContacted, joined, visitPct, joinedPct };
  }, [enquiries]);

  if (loading || !stats) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center text-slate-700 font-semibold">
        Loading Edu Vedha Executive Campus Hub...
      </div>
    );
  }

  const allergyKids = students.filter(
    (s) => s.allergies && s.allergies.toLowerCase() !== "none" && s.status === "ACTIVE"
  );
  const pendingLeaves = leaves.filter((lv) => lv.status === "PENDING");
  const totalFeeBilled = stats.collected_fees_inr + stats.pending_fees_inr;
  const collectionPct =
    totalFeeBilled > 0 ? Math.round((stats.collected_fees_inr / totalFeeBilled) * 100) : 0;
  const totalCapacity = classrooms.reduce((sum, r) => sum + r.capacity, 0);
  const overallOccupancyPct =
    totalCapacity > 0 ? Math.round((stats.total_students / totalCapacity) * 100) : 0;

  const latestAttendanceDate = attendance[0]?.attendance_date;
  const latestAttendanceRows = latestAttendanceDate
    ? attendance.filter((a) => a.attendance_date === latestAttendanceDate)
    : [];

  const isAdmin = user?.role === "ADMIN";
  const isTeacher = user?.role === "TEACHER";
  const isParent = user?.role === "PARENT";
  const maxStandardFee = Math.max(1, ...feeByStandard.map((d) => d.total));
  const openFeedbackCount = feedbackItems.filter((f) => f.status !== "RESOLVED").length;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  return (
    <div className="space-y-5">
      {/* 1. AURORA EXECUTIVE HERO + QUICK ACTIONS + ROLE-SCOPED KPI CARDS */}
      <section className="aurora-hero rounded-[2rem] p-5 sm:p-7 text-white space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs sm:text-sm font-bold text-sky-300 flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span className="school-brand-font text-xl sm:text-2xl text-white leading-none">
                {SCHOOL_INFO.name}
              </span>
              <span className="text-[11px] uppercase tracking-widest text-sky-200">
                · {isTeacher ? "Teacher Hub" : isParent ? "Parent Hub" : "Executive Campus Hub"}
              </span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
              {greeting}, {user?.full_name}!
            </h2>
            <p className="text-xs sm:text-sm text-slate-200/90 mt-1">
              {isParent
                ? "View your children's fee payment status, payment history, attendance, and classroom diary."
                : isTeacher
                  ? "Manage classroom attendance, daily parent diary updates, assigned parent concerns, and leaves."
                  : `${stats.total_students} active learners across ${stats.total_classrooms} standards · ${overallOccupancyPct}% campus capacity utilized`}
            </p>
          </div>

          {/* Role-Scoped Quick-Action Toolbar */}
          {onNavigate && (
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <>
                  <button
                    onClick={() => onNavigate("students")}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                  >
                    <Plus className="h-3.5 w-3.5" /> New Admission
                  </button>
                  <button
                    onClick={() => onNavigate("homepage_cms")}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 border border-white/30 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
                  >
                    <Globe className="h-3.5 w-3.5" /> Homepage CMS
                  </button>
                </>
              )}
              {(isAdmin || isParent) && (
                <button
                  onClick={() => onNavigate("fees")}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-600 border border-white/30 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                >
                  <IndianRupee className="h-3.5 w-3.5" />
                  {isParent ? "Fee Receipts" : "Collect Fee"}
                </button>
              )}
              {!isParent && (
                <>
                  <button
                    onClick={() => onNavigate("attendance")}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 border border-white/30 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                  >
                    <CalendarCheck2 className="h-3.5 w-3.5" /> Mark Attendance
                  </button>
                  <button
                    onClick={() => onNavigate("daily_logs")}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-violet-400 to-purple-600 border border-white/30 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                  >
                    <BookOpenCheck className="h-3.5 w-3.5" /> Post Diary
                  </button>
                  <button
                    onClick={() => onNavigateToAcademics?.("marks")}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-600 border border-white/30 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" /> {isAdmin ? "Academics & Marks" : "Enter Marks"}
                  </button>
                </>
              )}
              {isParent && (
                <>
                  <button
                    onClick={() => onNavigateToAcademics?.("scorecards")}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-indigo-600 border border-white/30 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                  >
                    <FileBadge2 className="h-3.5 w-3.5" /> Academic Scorecards
                  </button>
                  <button
                    onClick={() => onNavigateToActivities?.("dashboard")}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 border border-white/30 px-3.5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                  >
                    <Camera className="h-3.5 w-3.5" /> My Child&apos;s Activities
                  </button>
                </>
              )}
              {!isAdmin && (
                <button
                  onClick={() => onNavigate("feedback")}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 border border-white/30 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
                >
                  <MessageSquareHeart className="h-3.5 w-3.5" /> Parent Concerns
                </button>
              )}
            </div>
          )}
        </div>

        {/* 4 Floating KPI Cards — Strictly Scoped Per Role */}
        {isAdmin && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div
              onClick={() => onNavigate?.("students")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Enrollment
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                  {stats.total_students} <span className="text-sm font-bold text-slate-500">Students</span>
                </p>
                <p className="inline-flex items-center gap-1 mt-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                  <TrendingUp className="h-3 w-3" /> {stats.total_classrooms} Standards Active
                </p>
              </div>
              <MiniSparkline points={[12, 18, 16, 22, 27, Math.max(28, stats.total_students)]} stroke="#10b981" />
            </div>

            <div
              onClick={() => onNavigate?.("fees")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Fees Collected
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-blue-950">
                  {formatINR(stats.collected_fees_inr)}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1.5">
                  {collectionPct}% collected · Due {formatINR(stats.pending_fees_inr)}
                </p>
              </div>
              <MiniSparkline points={[18, 26, 24, 34, 38, Math.max(40, collectionPct)]} stroke="#2563eb" />
            </div>

            <div
              onClick={() => onNavigate?.("attendance")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Live Attendance
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-emerald-700">
                  {stats.attendance_rate}%
                </p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1.5">
                  {stats.present_today} Present · {stats.late_today} Late · {stats.absent_today} Absent
                </p>
              </div>
              <MiniSparkline points={[78, 84, 82, 89, 91, Math.max(85, stats.attendance_rate)]} stroke="#06b6d4" />
            </div>

            <div
              onClick={() => onNavigate?.("admissions")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Admissions & Leaves
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                  {stats.new_enquiries}
                  <span className="text-sm font-bold text-slate-500 ml-1.5">New Enquiries</span>
                </p>
                <p className="text-[11px] font-semibold text-amber-700 mt-1.5">
                  {stats.pending_leave_requests} pending leave approvals
                </p>
              </div>
              <MiniSparkline points={[6, 9, 8, 12, 10, Math.max(11, stats.new_enquiries + 5)]} stroke="#f59e0b" />
            </div>
          </div>
        )}

        {isTeacher && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div
              onClick={() => onNavigate?.("feedback")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Assigned Concerns
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-blue-950">
                  {openFeedbackCount}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1">
                  {feedbackItems.length} total concern(s) to review
                </p>
              </div>
              <MessageSquareHeart className="h-8 w-8 text-blue-600 shrink-0" />
            </div>

            <div
              onClick={() => onNavigate?.("attendance")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Teachers Attendance Today
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-emerald-700">
                  {stats.teachers_present_today ?? 0} / {stats.total_teachers ?? 0}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1">
                  Staff check-in &amp; student roll call
                </p>
              </div>
              <CalendarCheck2 className="h-8 w-8 text-emerald-600 shrink-0" />
            </div>

            <div
              onClick={() => onNavigate?.("notices")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  My Leave Requests
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-amber-700">
                  {leaves.length}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1">
                  {pendingLeaves.length} pending Principal review
                </p>
              </div>
              <CalendarOff className="h-8 w-8 text-amber-500 shrink-0" />
            </div>

            <div
              onClick={() => onNavigate?.("calendar")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Scheduled Holidays
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                  {holidays.length}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1">
                  {stats.total_announcements} active campus notice(s)
                </p>
              </div>
              <CalendarDays className="h-8 w-8 text-indigo-600 shrink-0" />
            </div>
          </div>
        )}

        {isParent && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div
              onClick={() => onNavigate?.("students")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  My Children
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                  {students.length}
                </p>
                <p className="text-[11px] font-semibold text-emerald-700 mt-1">
                  Linked student profile(s)
                </p>
              </div>
              <Users className="h-8 w-8 text-blue-600 shrink-0" />
            </div>

            <div
              onClick={() => onNavigate?.("fees")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  My Fees Paid
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-emerald-700">
                  {formatINR(stats.collected_fees_inr)}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1">
                  Total Billed: {formatINR(totalFeeBilled)}
                </p>
              </div>
              <IndianRupee className="h-8 w-8 text-emerald-600 shrink-0" />
            </div>

            <div
              onClick={() => onNavigate?.("fees")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Outstanding Dues
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-amber-700">
                  {formatINR(stats.pending_fees_inr)}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1">
                  {reminders.length} upcoming 3-day reminder(s)
                </p>
              </div>
              <BellRing className="h-8 w-8 text-amber-500 shrink-0" />
            </div>

            <div
              onClick={() => onNavigate?.("feedback")}
              className="aurora-kpi-card rounded-2xl p-4 text-slate-900 cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  My Concerns & Leaves
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-blue-950">
                  {feedbackItems.length}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1">
                  {stats.pending_leave_requests} pending leave request(s)
                </p>
              </div>
              <MessageSquareHeart className="h-8 w-8 text-indigo-600 shrink-0" />
            </div>
          </div>
        )}
      </section>

      {/* ACADEMIC NOTIFICATIONS STRIP (Timetables, Published Scorecards, Approval Alerts) */}
      {portal && portal.notifications.length > 0 && (
        <section className="glass-panel rounded-3xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-blue-900 flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-blue-600" />
              Academic &amp; Examination Alerts ({portal.current_year_name})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateToAcademics?.("scorecards")}
              className="text-xs font-bold text-blue-700 hover:underline"
            >
              Open Academics &amp; Exams →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {portal.notifications.slice(0, 6).map((note, idx) => (
              <button
                key={`${note.kind}-${idx}`}
                type="button"
                onClick={() => onNavigateToAcademics?.(note.target_sub_tab)}
                className={`text-left rounded-2xl border p-3 transition hover:brightness-95 ${
                  note.kind === "MARKS_REJECTED"
                    ? "bg-rose-50/90 border-rose-200 text-rose-950"
                    : note.kind === "RESULTS_PUBLISHED"
                      ? "bg-emerald-50/90 border-emerald-200 text-emerald-950"
                      : "bg-sky-50/90 border-sky-200 text-sky-950"
                }`}
              >
                <p className="text-xs font-extrabold flex items-center justify-between gap-2">
                  <span className="truncate">{note.title}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                </p>
                <p className="text-[11px] opacity-85 mt-0.5 line-clamp-2">{note.message}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 2. MAIN WORKSPACE: LEFT 8 COLS (ROLE-SCOPED) | RIGHT 4 COLS LIVE CAMPUS PULSE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT / CENTER 8 COLUMNS */}
        <div className="xl:col-span-8 space-y-5">
          {/* ADMIN EXCLUSIVE ANALYTICS: Fee Structure Mix + Admissions Funnel */}
          {isAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Fee Structure Mix & Standard Breakdown */}
            <div className="lg:col-span-7 glass-panel rounded-[1.8rem] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Fee Structure Mix & Collection (₹)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tuition, Books & Uniform, Activity & Admission breakdown
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setFeeChartMode("standard")}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      feeChartMode === "standard"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    By Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeeChartMode("component")}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      feeChartMode === "component"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    By Component
                  </button>
                </div>
              </div>

              {feeChartMode === "standard" ? (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" /> Collected (₹)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Pending / Due (₹)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate?.("fees")}
                      className="text-blue-700 font-bold hover:underline inline-flex items-center gap-0.5"
                    >
                      Open Ledger <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Vertical Column Visualization across Playgroup -> 5th Std */}
                  <div className="grid grid-cols-9 gap-1.5 sm:gap-2 items-end h-44 pt-4 pb-1 px-1 bg-slate-50/70 rounded-2xl border border-slate-200/70">
                    {feeByStandard.map((row) => {
                      const paidH = Math.round((row.paid / maxStandardFee) * 100);
                      const pendH = Math.round((row.pending / maxStandardFee) * 100);
                      const empty = row.total === 0;
                      return (
                        <div
                          key={row.label}
                          title={`${row.label}: Paid ${formatINR(row.paid)} | Due ${formatINR(row.pending)}`}
                          className="flex flex-col items-center justify-end h-full gap-1.5 group"
                        >
                          <div className="w-full max-w-[26px] h-32 flex flex-col justify-end rounded-t-lg overflow-hidden bg-slate-200/60">
                            {empty ? (
                              <div className="w-full h-2 bg-slate-300/70 rounded-t" />
                            ) : (
                              <>
                                {pendH > 0 && (
                                  <div
                                    style={{ height: `${Math.max(8, pendH)}%` }}
                                    className="w-full bg-amber-400 transition-all group-hover:brightness-105"
                                  />
                                )}
                                {paidH > 0 && (
                                  <div
                                    style={{ height: `${Math.max(8, paidH)}%` }}
                                    className="w-full bg-gradient-to-t from-blue-600 to-cyan-500 transition-all group-hover:brightness-105"
                                  />
                                )}
                              </>
                            )}
                          </div>
                          <span className="text-[9px] sm:text-[10px] font-bold text-slate-600 text-center leading-tight truncate w-full">
                            {row.label.replace(" Std", "").replace("Playgroup", "Play")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {invoices.length === 0 && (
                    <p className="text-[11px] font-medium text-slate-500 text-center">
                      No invoices billed yet — create a Joining-Day Fee Plan from Fee Ledger to populate live bars.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  {feeByComponent.items.map((comp) => {
                    const pct =
                      feeByComponent.totalSum > 0
                        ? Math.round((comp.amount / feeByComponent.totalSum) * 100)
                        : 0;
                    return (
                      <div key={comp.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                          <span className="inline-flex items-center gap-2">
                            <span className={`h-2.5 w-2.5 rounded-full ${comp.dot}`} />
                            {comp.label}
                          </span>
                          <span>
                            {formatINR(comp.amount)}{" "}
                            <span className="text-slate-400 font-semibold">({pct}%)</span>
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            style={{ width: `${Math.max(pct, comp.amount > 0 ? 6 : 0)}%` }}
                            className={`h-full rounded-full ${comp.color} transition-all`}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-extrabold text-slate-900">
                    <span>Total Billed Across Invoices</span>
                    <span className="text-blue-700">{formatINR(feeByComponent.totalSum)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Admissions Conversion Funnel (Staff) OR Fee Milestone Card (Parent) */}
            <div className="lg:col-span-5 glass-panel rounded-[1.8rem] p-5 flex flex-col justify-between gap-4">
              {user?.role !== "PARENT" ? (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">
                        Admissions Funnel
                      </h3>
                      <p className="text-xs text-slate-500">Enquiries → Visits → Joined</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate?.("admissions")}
                      className="text-xs font-bold text-blue-700 hover:underline"
                    >
                      Pipeline →
                    </button>
                  </div>

                  <div className="space-y-3 my-auto">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 rounded-2xl bg-gradient-to-r from-blue-900 to-blue-700 text-white px-4 py-3 flex items-center justify-between shadow-md">
                        <span className="text-xs font-bold">Total Enquiries</span>
                        <span className="text-lg font-extrabold">{funnelStats.totalEnq}</span>
                      </div>
                      <span className="w-16 text-right text-[11px] font-bold text-slate-600">
                        100%
                      </span>
                    </div>

                    <div className="flex items-center gap-3 pl-3">
                      <div className="flex-1 rounded-2xl bg-gradient-to-r from-blue-600 to-sky-500 text-white px-4 py-3 flex items-center justify-between shadow-md">
                        <span className="text-xs font-bold">Visits & Follow-ups</span>
                        <span className="text-lg font-extrabold">{funnelStats.visitsOrContacted}</span>
                      </div>
                      <span className="w-16 text-right text-[11px] font-bold text-blue-700">
                        {funnelStats.visitPct}%
                      </span>
                    </div>

                    <div className="flex items-center gap-3 pl-6">
                      <div className="flex-1 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-500 text-white px-4 py-3 flex items-center justify-between shadow-md">
                        <span className="text-xs font-bold">Joined / Enrolled</span>
                        <span className="text-lg font-extrabold">{funnelStats.joined}</span>
                      </div>
                      <span className="w-16 text-right text-[11px] font-bold text-emerald-700">
                        {funnelStats.joinedPct}%
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Active enrolled students overall: <strong className="text-slate-800">{stats.total_students}</strong>
                  </p>
                </>
              ) : (
                <>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">Fee Payment Status</h3>
                    <p className="text-xs text-slate-500">Your child&apos;s billing progress</p>
                  </div>
                  <div className="flex flex-col items-center py-2">
                    <CircularRing
                      percent={collectionPct}
                      color="#10b981"
                      size={112}
                      strokeWidth={11}
                      label={`${collectionPct}%`}
                    />
                    <p className="text-xs font-bold text-slate-700 mt-3">
                      Paid: {formatINR(stats.collected_fees_inr)} · Pending: {formatINR(stats.pending_fees_inr)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate?.("fees")}
                    className="glass-btn-primary w-full rounded-2xl py-2 text-xs font-bold"
                  >
                    View & Print Fee Receipts
                  </button>
                </>
              )}
            </div>
          </div>
          )}

          {/* PARENT EXCLUSIVE WORKSPACE: Own Children Fee Payment Status & History + Linked Children */}
          {isParent && (
            <>
              <div className="glass-panel rounded-[1.8rem] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      My Children&apos;s Fee Payment Status &amp; History
                    </h3>
                    <p className="text-xs text-slate-500">
                      Private billing ledger scoped strictly to your registered children
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate?.("fees")}
                    className="glass-btn-primary rounded-2xl px-4 py-2 text-xs font-bold"
                  >
                    Open Fee Ledger &amp; Receipts →
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-4 flex flex-col items-center justify-center rounded-2xl bg-slate-50/80 border border-slate-200/70 p-4">
                    <CircularRing
                      percent={collectionPct}
                      color="#10b981"
                      size={104}
                      strokeWidth={10}
                      label={`${collectionPct}%`}
                    />
                    <p className="text-xs font-extrabold text-slate-800 mt-2">
                      Paid {formatINR(stats.collected_fees_inr)} of {formatINR(totalFeeBilled)}
                    </p>
                  </div>
                  <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="glass-subcard rounded-2xl p-3.5">
                      <p className="text-[11px] font-bold uppercase text-slate-500">Total Fees</p>
                      <p className="text-xl font-extrabold text-slate-900 mt-1">
                        {formatINR(totalFeeBilled)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
                      <p className="text-[11px] font-bold uppercase text-emerald-700">Fees Paid</p>
                      <p className="text-xl font-extrabold text-emerald-900 mt-1">
                        {formatINR(stats.collected_fees_inr)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5">
                      <p className="text-[11px] font-bold uppercase text-amber-800">Outstanding Dues</p>
                      <p className="text-xl font-extrabold text-amber-950 mt-1">
                        {formatINR(stats.pending_fees_inr)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                        <th className="py-2 pr-2">Receipt #</th>
                        <th className="py-2 px-2">Student</th>
                        <th className="py-2 px-2">Term / Plan</th>
                        <th className="py-2 px-2">Due Date</th>
                        <th className="py-2 px-2">Amount</th>
                        <th className="py-2 pl-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoices.slice(0, 6).map((inv) => (
                        <tr key={inv.id} className="hover:bg-slate-50/80">
                          <td className="py-2 pr-2 font-mono font-bold text-slate-800">
                            {inv.invoice_number}
                          </td>
                          <td className="py-2 px-2 font-semibold text-slate-800">{inv.child_name}</td>
                          <td className="py-2 px-2 text-slate-600">{inv.billing_month}</td>
                          <td className="py-2 px-2 text-slate-600">{inv.due_date}</td>
                          <td className="py-2 px-2 font-extrabold text-slate-900">
                            {formatINR(inv.total_amount)}
                          </td>
                          <td className="py-2 pl-2">
                            <StatusBadge value={inv.status} />
                          </td>
                        </tr>
                      ))}
                      {invoices.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-4 text-center text-slate-500">
                            No fee invoices billed for your children yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* PARENT EXCLUSIVE: Academic Performance, Cross-Exam Progress & Published Timetables */}
              <div className="glass-panel rounded-[1.8rem] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <Award className="h-4 w-4 text-blue-600" />
                      Academic Performance &amp; Scorecards
                    </h3>
                    <p className="text-xs text-slate-500">
                      Published results, exam progress across terms, and upcoming exam timetables
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateToAcademics?.("timetable")}
                      className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100"
                    >
                      Exam Timetable
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateToAcademics?.("scorecards")}
                      className="glass-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-bold"
                    >
                      Scorecards &amp; Print PDF →
                    </button>
                  </div>
                </div>

                {portal && portal.parent_children_progress.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {portal.parent_children_progress.map((cp) => (
                      <div key={cp.child_id} className="glass-subcard rounded-2xl p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h4 className="font-extrabold text-sm text-slate-900">{cp.child_name}</h4>
                            <p className="text-[11px] font-semibold text-blue-700">
                              {cp.program_level} · {cp.classroom_name}
                            </p>
                          </div>
                          {cp.published_exams_count > 0 ? (
                            <span className="rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-900">
                              {cp.latest_percentage !== null
                                ? `${cp.latest_percentage}% · ${cp.latest_grade}`
                                : cp.latest_grade || "Evaluated"}
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500">
                              No published results yet
                            </span>
                          )}
                        </div>

                        {cp.exam_history.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            {cp.exam_history.map((pt) => (
                              <div key={`${pt.academic_year_id}-${pt.exam_pattern_id}`} className="space-y-1">
                                <div className="flex justify-between text-[11px] font-bold text-slate-700">
                                  <span>
                                    {pt.exam_pattern_name} ({pt.program_level} · {pt.academic_year_name})
                                  </span>
                                  <span className="text-blue-900">
                                    {pt.overall_percentage !== null
                                      ? `${pt.overall_percentage}% (${pt.overall_grade})`
                                      : pt.overall_grade}
                                  </span>
                                </div>
                                {pt.overall_percentage !== null && (
                                  <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                                    <div
                                      style={{ width: `${Math.min(100, pt.overall_percentage)}%` }}
                                      className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500"
                                    />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 glass-subcard rounded-2xl p-4">
                    Published scorecards and academic progress for your children will appear here automatically.
                  </p>
                )}

                {portal && portal.published_timetables.length > 0 && (
                  <div className="rounded-2xl bg-sky-50/75 border border-sky-200/70 p-3.5 space-y-2">
                    <p className="text-xs font-extrabold text-sky-950 flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-blue-600" />
                      Upcoming Published Exam Schedule
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {portal.published_timetables.slice(0, 4).map((slot) => (
                        <div
                          key={slot.id}
                          className="rounded-xl bg-white/85 border border-white px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-slate-900">{slot.subject_name}</p>
                            <p className="text-[11px] text-slate-500">
                              {slot.program_level} · {slot.exam_pattern_name}
                            </p>
                          </div>
                          <div className="text-right font-semibold text-blue-900 text-[11px]">
                            <p>{slot.exam_date}</p>
                            <p className="text-slate-500">
                              {slot.start_time}–{slot.end_time}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* PARENT EXCLUSIVE: My Child's Activities & Event Announcements */}
              <div className="glass-panel rounded-[1.8rem] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <Camera className="h-4 w-4 text-rose-500" />
                      My Child&apos;s Activities &amp; Moments
                    </h3>
                    <p className="text-xs text-slate-500">
                      Approved classroom photos, videos &amp; activity announcements for your child
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateToActivities?.("photos")}
                      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      Photos ({parentActPortal?.photos.length ?? 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateToActivities?.("promo")}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                    >
                      <Film className="h-3.5 w-3.5" /> School Promos ({parentActPortal?.approved_promos.length ?? 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateToActivities?.("dashboard")}
                      className="glass-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-bold"
                    >
                      Open My Child&apos;s Activities →
                    </button>
                  </div>
                </div>

                {parentActPortal && parentActPortal.photos.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {parentActPortal.photos.slice(0, 4).map((photo) => (
                      <div
                        key={photo.id}
                        onClick={() => onNavigateToActivities?.("photos")}
                        className="glass-subcard rounded-2xl overflow-hidden cursor-pointer hover:bg-white transition"
                      >
                        <img
                          src={authMediaUrl(photo.file_url)}
                          alt={photo.title}
                          className="h-24 w-full object-cover"
                        />
                        <div className="p-2">
                          <p className="text-xs font-bold text-slate-900 truncate">{photo.title}</p>
                          <p className="text-[10px] text-slate-500 truncate">{photo.category}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 glass-subcard rounded-2xl p-3.5">
                    No classroom activity photos published yet — open{" "}
                    <strong>My Child&apos;s Activities</strong> to filter events or preview our
                    approved 3D school showcase videos.
                  </p>
                )}

                {parentActPortal &&
                  parentActPortal.activity_announcements.some((n) => n.is_activity_related) && (
                    <div className="rounded-2xl bg-amber-50/75 border border-amber-200/70 p-3.5 space-y-2">
                      <p className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                        <Megaphone className="h-3.5 w-3.5 text-amber-600" />
                        Upcoming Activity Announcements
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {parentActPortal.activity_announcements
                          .filter((n) => n.is_activity_related)
                          .slice(0, 2)
                          .map((ann) => (
                            <div
                              key={ann.id}
                              className="rounded-xl bg-white/90 border border-white px-3 py-2"
                            >
                              <p className="font-bold text-slate-900 truncate">{ann.title}</p>
                              <p className="text-[11px] text-slate-600 line-clamp-2">{ann.message}</p>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
              </div>

              <div className="glass-panel rounded-[1.8rem] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">My Registered Children</h3>
                    <p className="text-xs text-slate-500">Classroom &amp; safety summary</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate?.("students")}
                    className="text-xs font-bold text-blue-700 hover:underline"
                  >
                    Safety Details →
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {students.map((kid) => {
                    const room = classrooms.find((r) => r.id === kid.classroom_id);
                    const attRec = latestAttendanceRows.find((a) => a.child_id === kid.id);
                    return (
                      <div key={kid.id} className="glass-subcard rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h4 className="font-extrabold text-sm text-slate-900">
                              {kid.first_name} {kid.last_name}
                            </h4>
                            <p className="text-xs font-semibold text-blue-700">
                              {kid.program_level} · {kid.classroom_name}
                            </p>
                          </div>
                          {attRec ? (
                            <StatusBadge value={attRec.status} />
                          ) : (
                            <StatusBadge value={kid.status} />
                          )}
                        </div>
                        <p className="text-xs text-slate-600">
                          <strong>Class Teacher:</strong> {room?.lead_teacher_name || "Assigned by Office"}
                        </p>
                        <p className="text-xs text-slate-600">
                          <strong>Allergies:</strong> {kid.allergies} · <strong>Pickup:</strong>{" "}
                          {kid.authorized_pickup_persons}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TEACHER EXCLUSIVE WORKSPACE: Academic Hub + Assigned Concerns */}
          {isTeacher && (
            <>
              <div className="glass-panel rounded-[1.8rem] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <ClipboardCheck className="h-4 w-4 text-blue-600" />
                      My Academic Responsibilities &amp; Marks Status
                    </h3>
                    <p className="text-xs text-slate-500">
                      Assigned subjects, marks submission status, and published exam schedule
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateToAcademics?.("scorecards")}
                      className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100"
                    >
                      Class Scorecards &amp; Remarks
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateToAcademics?.("marks")}
                      className="glass-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-bold"
                    >
                      Enter / Submit Marks →
                    </button>
                  </div>
                </div>

                {portal?.teacher_summary && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                    <div className="glass-subcard rounded-2xl p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Subjects</p>
                      <p className="text-xl font-black text-slate-900">
                        {portal.teacher_summary.assigned_subjects_count}
                      </p>
                    </div>
                    <div className="glass-subcard rounded-2xl p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Drafts</p>
                      <p className="text-xl font-black text-slate-700">
                        {portal.teacher_summary.draft_marks_count}
                      </p>
                    </div>
                    <div className="glass-subcard rounded-2xl p-3">
                      <p className="text-[10px] font-bold uppercase text-sky-700">Submitted</p>
                      <p className="text-xl font-black text-sky-900">
                        {portal.teacher_summary.submitted_marks_count}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3">
                      <p className="text-[10px] font-bold uppercase text-rose-700">Rejected</p>
                      <p className="text-xl font-black text-rose-800">
                        {portal.teacher_summary.rejected_marks_count}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
                      <p className="text-[10px] font-bold uppercase text-emerald-700">Approved/Pub</p>
                      <p className="text-xl font-black text-emerald-900">
                        {portal.teacher_summary.approved_marks_count +
                          portal.teacher_summary.published_marks_count}
                      </p>
                    </div>
                  </div>
                )}

                {portal && portal.published_timetables.length > 0 && (
                  <div className="rounded-2xl bg-sky-50/75 border border-sky-200/70 p-3.5 space-y-2">
                    <p className="text-xs font-extrabold text-sky-950 flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-blue-600" />
                      Published Exam Timetable (Assigned Classes)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {portal.published_timetables.slice(0, 4).map((slot) => (
                        <div
                          key={slot.id}
                          className="rounded-xl bg-white/85 border border-white px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-slate-900">{slot.subject_name}</p>
                            <p className="text-[11px] text-slate-500">
                              {slot.program_level} · {slot.exam_pattern_name}
                            </p>
                          </div>
                          <div className="text-right font-semibold text-blue-900 text-[11px]">
                            <p>{slot.exam_date}</p>
                            <p className="text-slate-500">
                              {slot.start_time}–{slot.end_time}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="glass-panel rounded-[1.8rem] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Assigned Parent Concerns &amp; Teaching Queue
                  </h3>
                  <p className="text-xs text-slate-500">
                    Concerns addressed to you from parents — review and update status directly
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate?.("feedback")}
                  className="text-xs font-bold text-blue-700 hover:underline"
                >
                  Open Parent Concerns →
                </button>
              </div>
              {feedbackItems.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {feedbackItems.slice(0, 4).map((fb) => (
                    <div key={fb.id} className="glass-subcard rounded-2xl p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-extrabold text-sm text-slate-900 truncate">
                          {fb.subject}
                        </h4>
                        <StatusBadge value={fb.status} />
                      </div>
                      <p className="text-[11px] font-semibold text-blue-700">
                        Student: {fb.child_name} · Parent: {fb.parent_name}
                      </p>
                      <p className="text-xs text-slate-600 line-clamp-2">{fb.message}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs font-semibold text-slate-500 glass-subcard rounded-2xl p-4">
                  No parent concerns assigned to you right now.
                </p>
              )}
              </div>
            </>
          )}

          {/* Classroom Pods — Staff Only (Hidden from Parents) */}
          {!isParent && (
          <div className="glass-panel rounded-[1.8rem] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Classroom Pods · Live Occupancy & Strength
                </h3>
                <p className="text-xs text-slate-500">
                  {classrooms.length} Standards ({SCHOOL_INFO.programsSummary}) · Click any pod to manage
                </p>
              </div>
              <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-extrabold text-slate-700">
                {classrooms.length} Classes · {stats.total_students} Students
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {classrooms.map((room, idx) => {
                const style = POD_VARIANTS[idx % POD_VARIANTS.length];
                const roomKids = students.filter(
                  (s) => s.classroom_id === room.id && s.status === "ACTIVE"
                );
                const roomPresent = latestAttendanceRows.filter(
                  (a) => a.classroom_id === room.id && a.status !== "ABSENT"
                ).length;
                const displayPct =
                  latestAttendanceRows.length > 0 && roomKids.length > 0
                    ? Math.round((roomPresent / roomKids.length) * 100)
                    : room.capacity > 0
                      ? Math.min(100, Math.round((room.enrolled_count / room.capacity) * 100))
                      : 0;
                const teacherInitials = (room.lead_teacher_name || "ET")
                  .split(" ")
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join("");

                return (
                  <div
                    key={room.id}
                    onClick={() => onNavigate?.("classrooms")}
                    className={`${style.card} rounded-2xl p-4 cursor-pointer flex items-center justify-between gap-3`}
                  >
                    <div className="min-w-0 space-y-1.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${style.badge}`}
                      >
                        {room.program_level}
                      </span>
                      <h4 className="font-extrabold text-sm text-slate-900 truncate">{room.name}</h4>
                      <div className="flex items-center gap-1.5 text-xs text-slate-700">
                        <span
                          className={`h-5 w-5 rounded-full bg-gradient-to-br ${style.avatar} text-white text-[9px] font-extrabold flex items-center justify-center shrink-0`}
                        >
                          {teacherInitials}
                        </span>
                        <span className="truncate font-semibold">
                          {room.lead_teacher_name || "Teacher unassigned"}
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                        <Users className="h-3 w-3" /> {room.enrolled_count} / {room.capacity} seats
                      </p>
                    </div>

                    <CircularRing percent={displayPct} color={style.ring} size={56} strokeWidth={6} />
                  </div>
                );
              })}
            </div>
          </div>
          )}

          {/* Live Attendance Gauge & Standard Capacity Matrix — Admin Only */}
          {isAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 glass-panel rounded-[1.8rem] p-5 flex flex-col justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Live Attendance Gauge</h3>
                <p className="text-xs text-slate-500">
                  {latestAttendanceDate ? `Latest Log: ${latestAttendanceDate}` : "Today's Campus Snapshot"}
                </p>
              </div>

              <SemiCircularGauge percent={stats.attendance_rate} />

              <div className="space-y-2 pt-2">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-3 py-2 flex items-center justify-between text-xs font-bold text-emerald-900">
                  <span>Present Students</span>
                  <span>{stats.present_today} / {stats.total_students}</span>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 flex items-center justify-between text-xs font-bold text-amber-900">
                  <span>Late Arrivals · Absent</span>
                  <span>{stats.late_today} Late · {stats.absent_today} Absent</span>
                </div>
                {user?.role !== "PARENT" && (
                  <div className="rounded-xl bg-sky-50 border border-sky-200/80 px-3 py-2 flex items-center justify-between text-xs font-bold text-sky-900">
                    <span>Teachers Present Today</span>
                    <span>
                      {stats.teachers_present_today ?? 0} / {stats.total_teachers ?? 0}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 glass-panel rounded-[1.8rem] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Standard & Classroom Capacity Matrix
                  </h3>
                  <p className="text-xs text-slate-500">Section-wise enrollment & seat occupancy</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate?.("classrooms")}
                  className="text-xs font-bold text-blue-700 hover:underline"
                >
                  Standards →
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                      <th className="py-2 pr-2">Standard</th>
                      <th className="py-2 px-2">Enrolled</th>
                      <th className="py-2 px-2">Capacity</th>
                      <th className="py-2 pl-2">Occupancy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classrooms.map((room) => {
                      const pct =
                        room.capacity > 0
                          ? Math.min(100, Math.round((room.enrolled_count / room.capacity) * 100))
                          : 0;
                      return (
                        <tr key={room.id} className="hover:bg-slate-50/80">
                          <td className="py-2 pr-2 font-bold text-slate-900 whitespace-nowrap">
                            {room.program_level}
                          </td>
                          <td className="py-2 px-2 font-semibold text-slate-700">
                            {room.enrolled_count}
                          </td>
                          <td className="py-2 px-2 text-slate-500">{room.capacity}</td>
                          <td className="py-2 pl-2 min-w-[140px]">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  style={{ width: `${pct}%` }}
                                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-600"
                                />
                              </div>
                              <span className="font-bold text-slate-700 w-9 text-right">{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          )}
        </div>

        {/* RIGHT 4 COLUMNS — LIVE CAMPUS PULSE DRAWER (Option 4) */}
        <aside className="xl:col-span-4 space-y-5">
          {/* Campus Pulse Card */}
          <div className="glass-panel rounded-[1.8rem] p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Live Campus Pulse</h3>
                <p className="text-xs text-slate-500">Safety alerts, leave approvals & feed</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                LIVE
              </span>
            </div>

            {/* Automated 3-Day Term Fee Reminders — Admin & Parent Only */}
            {!isTeacher && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  3-Day Term Fee Reminders ({reminders.length})
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate?.("fees")}
                  className="text-[11px] font-bold text-blue-700 hover:underline"
                >
                  Fee Ledger →
                </button>
              </div>
              {reminders.length > 0 ? (
                <div className="space-y-2">
                  {reminders.slice(0, 3).map((rem) => (
                    <div
                      key={rem.invoice_id}
                      className={`rounded-2xl border p-3 flex items-start gap-2.5 ${
                        rem.urgency === "OVERDUE"
                          ? "bg-rose-50/90 border-rose-200"
                          : "bg-amber-50/90 border-amber-200"
                      }`}
                    >
                      <BellRing className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">
                          {rem.child_name} · Due {rem.due_date}
                        </p>
                        <p className="text-[11px] font-medium text-slate-700">{rem.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-subcard rounded-2xl p-3 flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <BellRing className="h-4 w-4 text-slate-400" />
                  No term fees due within 3 days
                </div>
              )}
            </div>
            )}

            {/* Parent Feedback & Concerns */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Parent Feedback &amp; Concerns ({feedbackItems.filter((f) => f.status !== "RESOLVED").length})
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate?.("feedback")}
                  className="text-[11px] font-bold text-blue-700 hover:underline"
                >
                  {user?.role === "PARENT" ? "Share / View →" : "Respond →"}
                </button>
              </div>
              {feedbackItems.length > 0 ? (
                <div className="space-y-2">
                  {feedbackItems.slice(0, 2).map((fb) => (
                    <div key={fb.id} className="glass-subcard rounded-2xl p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 truncate">
                          <MessageSquareHeart className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                          {fb.subject}
                        </span>
                        <StatusBadge value={fb.status} />
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2">{fb.message}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-subcard rounded-2xl p-3 text-xs font-semibold text-slate-500">
                  {user?.role === "PARENT"
                    ? "Have a suggestion or special care note? Click Share / View →"
                    : "No parent concerns logged yet"}
                </div>
              )}
            </div>

            {/* Upcoming Holidays */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Upcoming Holidays ({holidays.length})
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate?.("calendar")}
                  className="text-[11px] font-bold text-blue-700 hover:underline"
                >
                  Calendar →
                </button>
              </div>
              {holidays.length > 0 ? (
                <div className="space-y-2">
                  {holidays.slice(0, 2).map((hol) => (
                    <div key={hol.id} className="glass-subcard rounded-2xl p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 truncate">
                          <CalendarDays className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                          {hol.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {hol.holiday_date}
                          {hol.end_date ? ` → ${hol.end_date}` : ""}
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 shrink-0">
                        {hol.category}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-subcard rounded-2xl p-3 text-xs font-semibold text-slate-500">
                  No holidays scheduled yet
                </div>
              )}
            </div>

            {/* Safety & Allergy Watch */}
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Safety & Allergy Watch
              </p>
              {allergyKids.length > 0 ? (
                <div className="space-y-2">
                  {allergyKids.slice(0, 3).map((kid) => (
                    <div
                      key={kid.id}
                      className="rounded-2xl bg-rose-50/90 border border-rose-200 p-3 flex items-start gap-2.5"
                    >
                      <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-rose-950 truncate">
                          {kid.first_name} {kid.last_name} ({kid.classroom_name})
                        </p>
                        <p className="text-[11px] font-semibold text-rose-700">
                          Allergy: {kid.allergies}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 p-3 flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  <p className="text-xs font-bold text-emerald-900">
                    All Clear — No active allergy flags logged
                  </p>
                </div>
              )}
            </div>

            {/* Leave Requests Status & Approvals */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  {user?.role === "ADMIN"
                    ? `Pending Leave Approvals (${pendingLeaves.length})`
                    : `My Leave Requests (${leaves.length})`}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate?.("notices")}
                  className="text-[11px] font-bold text-blue-700 hover:underline"
                >
                  All Leaves →
                </button>
              </div>
              {(user?.role === "ADMIN" ? pendingLeaves : leaves).length > 0 ? (
                <div className="space-y-2.5">
                  {(user?.role === "ADMIN" ? pendingLeaves : leaves).slice(0, 3).map((lv) => (
                    <div key={lv.id} className="glass-subcard rounded-2xl p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-slate-900">
                            {lv.child_name}{" "}
                            {lv.classroom_name && (
                              <span className="text-slate-500">({lv.classroom_name})</span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            {lv.start_date} → {lv.end_date} · {lv.reason}
                          </p>
                        </div>
                        <StatusBadge value={lv.status} />
                      </div>
                      {user?.role === "ADMIN" && lv.status === "PENDING" && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={leaveUpdatingId === lv.id}
                            onClick={() => handleLeaveAction(lv.id, "APPROVED")}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 text-white py-1.5 text-[11px] font-bold hover:bg-blue-700 transition disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={leaveUpdatingId === lv.id}
                            onClick={() => handleLeaveAction(lv.id, "REJECTED")}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-slate-700 py-1.5 text-[11px] font-bold hover:bg-rose-50 hover:text-rose-700 transition disabled:opacity-50"
                          >
                            <X className="h-3 w-3" /> Decline
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-subcard rounded-2xl p-3 flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <CalendarOff className="h-4 w-4 text-slate-400" />
                  {user?.role === "ADMIN" ? "Zero pending leave requests" : "No leave requests submitted"}
                </div>
              )}
            </div>

            {/* Today's Parent Diary Highlights */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Today&apos;s Parent Diary
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate?.("daily_logs")}
                  className="text-[11px] font-bold text-blue-700 hover:underline"
                >
                  View All →
                </button>
              </div>
              {logs.length > 0 ? (
                <div className="space-y-2.5">
                  {logs.slice(0, 3).map((log) => (
                    <div key={log.id} className="glass-subcard rounded-2xl p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-slate-900">{log.child_name}</p>
                        <span className="text-[10px] font-bold text-blue-700">
                          {log.classroom_name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2">
                        {log.activities_summary}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px] font-bold">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2 py-0.5">
                          <Smile className="h-2.5 w-2.5" /> {log.mood}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-900 px-2 py-0.5">
                          <Utensils className="h-2.5 w-2.5" /> {log.meal_status}
                        </span>
                        {log.nap_duration && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 text-violet-900 px-2 py-0.5">
                            <Moon className="h-2.5 w-2.5" /> Nap
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 glass-subcard rounded-2xl p-3">
                  No daily diary entries logged yet.
                </p>
              )}
            </div>

            {/* Parent Announcements */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Parent Announcements
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate?.("notices")}
                  className="text-[11px] font-bold text-blue-700 hover:underline"
                >
                  Notices →
                </button>
              </div>
              {announcements.length > 0 ? (
                <div className="space-y-2">
                  {announcements.slice(0, 3).map((notice) => (
                    <div key={notice.id} className="glass-subcard rounded-2xl p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                          <Megaphone className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                          {notice.title}
                        </h4>
                        <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-800 shrink-0">
                          {notice.target_audience}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2">{notice.message}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 glass-subcard rounded-2xl p-3">
                  No announcements posted yet.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
