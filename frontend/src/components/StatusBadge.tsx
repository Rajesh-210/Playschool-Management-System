import React from "react";

const STATUS_STYLES: Record<string, string> = {
  PRESENT: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  PAID: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  APPROVED: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  ACTIVE: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  PASS: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  COMPLETED: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  NEEDS_IMPROVEMENT: "bg-amber-500/15 text-amber-900 border-amber-300/70",
  DRAFT: "bg-slate-500/15 text-slate-700 border-slate-300/60",
  SUBMITTED: "bg-sky-500/15 text-sky-900 border-sky-300/70",
  PUBLISHED: "bg-indigo-500/15 text-indigo-800 border-indigo-300/70",
  LATE: "bg-amber-500/15 text-amber-900 border-amber-300/70",
  PENDING: "bg-amber-500/15 text-amber-900 border-amber-300/70",
  Half: "bg-amber-500/15 text-amber-900 border-amber-300/70",
  ABSENT: "bg-rose-500/15 text-rose-800 border-rose-300/70",
  OVERDUE: "bg-rose-500/15 text-rose-800 border-rose-300/70",
  REJECTED: "bg-rose-500/15 text-rose-800 border-rose-300/70",
  None: "bg-slate-500/10 text-slate-700 border-slate-300/60",
  All: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  ADMIN: "bg-indigo-500/15 text-indigo-800 border-indigo-300/70",
  TEACHER: "bg-sky-500/15 text-sky-800 border-sky-300/70",
  PARENT: "bg-orange-500/15 text-orange-800 border-orange-300/70",
  NEW: "bg-sky-500/15 text-sky-900 border-sky-300/70",
  CONTACTED: "bg-amber-500/15 text-amber-900 border-amber-300/70",
  VISITED: "bg-violet-500/15 text-violet-900 border-violet-300/70",
  ENROLLED: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  CLOSED: "bg-slate-500/15 text-slate-700 border-slate-300/60",
  LEFT: "bg-slate-500/15 text-slate-700 border-slate-300/60",
  OPEN: "bg-rose-500/15 text-rose-800 border-rose-300/70",
  Pending: "bg-rose-500/15 text-rose-800 border-rose-300/70",
  IN_REVIEW: "bg-amber-500/15 text-amber-900 border-amber-300/70",
  "In Progress": "bg-amber-500/15 text-amber-900 border-amber-300/70",
  RESOLVED: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  Resolved: "bg-emerald-500/15 text-emerald-800 border-emerald-300/60",
  HALF_DAY: "bg-violet-500/15 text-violet-900 border-violet-300/70",
  DUE_SOON: "bg-amber-500/15 text-amber-900 border-amber-300/70",
  DUE_TODAY: "bg-orange-500/15 text-orange-900 border-orange-300/70",
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const cls = STATUS_STYLES[value] || "bg-slate-500/10 text-slate-700 border-slate-300/60";
  return (
    <span
      className={`inline-flex items-center rounded-full border backdrop-blur-sm px-2.5 py-0.5 text-xs font-semibold shadow-xs ${cls}`}
    >
      {value}
    </span>
  );
};
