import React from "react";

const STATUS_STYLES: Record<string, string> = {
  PRESENT: "bg-emerald-100 text-emerald-800 border-emerald-200",
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-200",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  LATE: "bg-amber-100 text-amber-800 border-amber-200",
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  Half: "bg-amber-100 text-amber-800 border-amber-200",
  ABSENT: "bg-rose-100 text-rose-800 border-rose-200",
  OVERDUE: "bg-rose-100 text-rose-800 border-rose-200",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200",
  None: "bg-slate-100 text-slate-700 border-slate-200",
  All: "bg-emerald-100 text-emerald-800 border-emerald-200",
  ADMIN: "bg-purple-100 text-purple-800 border-purple-200",
  TEACHER: "bg-sky-100 text-sky-800 border-sky-200",
  PARENT: "bg-orange-100 text-orange-800 border-orange-200",
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const cls = STATUS_STYLES[value] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {value}
    </span>
  );
};
