import React, { useEffect, useState } from "react";
import { CalendarCheck2 } from "lucide-react";
import { apiRequest } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { AttendanceRecord, Child } from "../types";

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState("2026-12-14");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [savingId, setSavingId] = useState<number | null>(null);

  const loadData = async (dateStr: string) => {
    const [att, kids] = await Promise.all([
      apiRequest<AttendanceRecord[]>(`/attendance?target_date=${dateStr}`),
      apiRequest<Child[]>("/children"),
    ]);
    setRecords(att);
    setChildren(kids);
  };

  useEffect(() => {
    loadData(selectedDate);
  }, [selectedDate]);

  const canMark = user?.role === "ADMIN" || user?.role === "TEACHER";

  const markStatus = async (
    child: Child,
    status: "PRESENT" | "ABSENT" | "LATE"
  ) => {
    setSavingId(child.id);
    const existing = records.find((r) => r.child_id === child.id);
    try {
      await apiRequest<AttendanceRecord>("/attendance", {
        method: "POST",
        body: JSON.stringify({
          child_id: child.id,
          attendance_date: selectedDate,
          status,
          check_in_time: status === "ABSENT" ? "" : existing?.check_in_time || "09:00 AM",
          check_out_time: status === "ABSENT" ? "" : existing?.check_out_time || "",
          dropped_by: status === "ABSENT" ? "" : existing?.dropped_by || child.parent_name,
          picked_up_by: status === "ABSENT" ? "" : existing?.picked_up_by || "",
        }),
      });
      await loadData(selectedDate);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Attendance & Check-In / Out</h2>
          <p className="text-sm text-slate-500">
            Track daily attendance, arrival times, and authorized drop-off/pick-up guardians.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white border border-amber-200 rounded-xl px-3 py-1.5">
          <CalendarCheck2 className="h-4 w-4 text-orange-500" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-sm font-medium text-slate-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-amber-100 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-amber-50/70 text-xs uppercase text-slate-500 border-b border-amber-100">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Classroom</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Check-In / Out</th>
                <th className="px-4 py-3">Dropped / Picked Up By</th>
                {canMark && <th className="px-4 py-3 text-right">Quick Mark</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {children.map((child) => {
                const rec = records.find((r) => r.child_id === child.id);
                return (
                  <tr key={child.id} className="hover:bg-amber-50/20">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {child.first_name} {child.last_name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{child.classroom_name}</td>
                    <td className="px-4 py-3">
                      {rec ? <StatusBadge value={rec.status} /> : <span className="text-xs text-slate-400">Not Marked</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {rec && rec.check_in_time
                        ? `${rec.check_in_time}${rec.check_out_time ? ` → ${rec.check_out_time}` : ""}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {rec && rec.dropped_by
                        ? `${rec.dropped_by}${rec.picked_up_by ? ` / ${rec.picked_up_by}` : ""}`
                        : "—"}
                    </td>
                    {canMark && (
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        {(["PRESENT", "LATE", "ABSENT"] as const).map((st) => (
                          <button
                            key={st}
                            disabled={savingId === child.id}
                            onClick={() => markStatus(child, st)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition ${
                              rec?.status === st
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
