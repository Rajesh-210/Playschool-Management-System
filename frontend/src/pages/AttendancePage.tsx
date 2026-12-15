import React, { useEffect, useState } from "react";
import { CalendarCheck2 } from "lucide-react";
import { apiRequest } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { AttendanceRecord, Child, Classroom } from "../types";

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState("2026-12-14");
  const [roomFilter, setRoomFilter] = useState("ALL");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [savingId, setSavingId] = useState<number | null>(null);

  const loadData = async (dateStr: string) => {
    const [att, kids, rooms] = await Promise.all([
      apiRequest<AttendanceRecord[]>(`/attendance?target_date=${dateStr}`),
      apiRequest<Child[]>("/children"),
      apiRequest<Classroom[]>("/classrooms"),
    ]);
    setRecords(att);
    setChildren(kids);
    setClassrooms(rooms);
  };

  useEffect(() => {
    loadData(selectedDate);
  }, [selectedDate]);

  const canMark = user?.role === "ADMIN" || user?.role === "TEACHER";

  const markStatus = async (child: Child, status: "PRESENT" | "ABSENT" | "LATE") => {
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

  const visibleChildren = children.filter(
    (c) =>
      c.status === "ACTIVE" &&
      (roomFilter === "ALL" || String(c.classroom_id) === roomFilter)
  );

  const presentCount = records.filter((r) => r.status === "PRESENT").length;
  const lateCount = records.filter((r) => r.status === "LATE").length;
  const absentCount = records.filter((r) => r.status === "ABSENT").length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Daily Check-In / Out"
        title="Attendance & Guardian Log"
        subtitle="Track daily attendance, arrival times, and authorized drop-off/pick-up guardians."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="rounded-2xl bg-white/95 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none"
            >
              <option value="ALL">All Classrooms</option>
              {classrooms.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.name}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2 text-slate-800">
              <CalendarCheck2 className="h-4 w-4 text-blue-600" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs sm:text-sm font-bold text-slate-800 focus:outline-none"
              />
            </div>
          </div>
        }
        stats={[
          { label: "Visible Roster", value: visibleChildren.length, tone: "cyan" },
          { label: "Present", value: presentCount, tone: "emerald" },
          { label: "Late Arrivals", value: lateCount, tone: "amber" },
          { label: "Absent", value: absentCount, tone: "rose" },
        ]}
      />

      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/60 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
              <tr>
                <th className="px-5 py-3.5">Student</th>
                <th className="px-5 py-3.5">Classroom</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Check-In / Out</th>
                <th className="px-5 py-3.5">Dropped / Picked Up By</th>
                {canMark && <th className="px-5 py-3.5 text-right">Quick Mark</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/60">
              {visibleChildren.map((child) => {
                const rec = records.find((r) => r.child_id === child.id);
                return (
                  <tr key={child.id} className="hover:bg-white/45 transition-colors">
                    <td className="px-5 py-3.5 font-bold text-slate-900">
                      {child.first_name} {child.last_name}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 font-medium">{child.classroom_name}</td>
                    <td className="px-5 py-3.5">
                      {rec ? (
                        <StatusBadge value={rec.status} />
                      ) : (
                        <span className="text-xs text-slate-400">Not Marked</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {rec && rec.check_in_time
                        ? `${rec.check_in_time}${rec.check_out_time ? ` → ${rec.check_out_time}` : ""}`
                        : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {rec && rec.dropped_by
                        ? `${rec.dropped_by}${rec.picked_up_by ? ` / ${rec.picked_up_by}` : ""}`
                        : "—"}
                    </td>
                    {canMark && (
                      <td className="px-5 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                        {(["PRESENT", "LATE", "ABSENT"] as const).map((st) => (
                          <button
                            key={st}
                            disabled={savingId === child.id}
                            onClick={() => markStatus(child, st)}
                            className={`rounded-xl px-2.5 py-1 text-xs font-bold border transition ${
                              rec?.status === st
                                ? "glass-btn-primary"
                                : "bg-white/75 text-slate-700 border-white hover:bg-white"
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
