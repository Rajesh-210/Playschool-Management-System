import React, { useEffect, useState } from "react";
import { CalendarCheck2, Users } from "lucide-react";
import { apiRequest } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type {
  AttendanceRecord,
  Child,
  Classroom,
  TeacherAttendanceRecord,
  TeacherAttendanceStatus,
  User,
} from "../types";

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const [mode, setMode] = useState<"students" | "teachers">("students");
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roomFilter, setRoomFilter] = useState("ALL");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [teacherRecords, setTeacherRecords] = useState<TeacherAttendanceRecord[]>([]);
  const [teacherRemarks, setTeacherRemarks] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  const loadData = async (dateStr: string) => {
    const isStaff = user?.role === "ADMIN" || user?.role === "TEACHER";
    const [att, kids, rooms, tAtt, tUsers] = await Promise.all([
      apiRequest<AttendanceRecord[]>(`/attendance?target_date=${dateStr}`),
      apiRequest<Child[]>("/children"),
      apiRequest<Classroom[]>("/classrooms"),
      isStaff
        ? apiRequest<TeacherAttendanceRecord[]>(`/teacher-attendance?target_date=${dateStr}`)
        : Promise.resolve([]),
      user?.role === "ADMIN"
        ? apiRequest<User[]>("/users?role=TEACHER")
        : Promise.resolve([]),
    ]);
    setRecords(att);
    setChildren(kids);
    setClassrooms(rooms);
    setTeacherRecords(tAtt);
    if (user?.role === "TEACHER" && user) {
      setTeachers([user]);
    } else {
      setTeachers(tUsers);
    }
  };

  useEffect(() => {
    loadData(selectedDate);
  }, [selectedDate, user?.role]);

  const canMark = user?.role === "ADMIN" || user?.role === "TEACHER";

  const markTeacherStatus = async (teacher: User, status: TeacherAttendanceStatus) => {
    setSavingId(teacher.id);
    const existing = teacherRecords.find((r) => r.teacher_id === teacher.id);
    try {
      await apiRequest<TeacherAttendanceRecord>("/teacher-attendance", {
        method: "POST",
        body: JSON.stringify({
          teacher_id: teacher.id,
          attendance_date: selectedDate,
          status,
          check_in_time: status === "ABSENT" ? "" : existing?.check_in_time || "08:45 AM",
          check_out_time: status === "ABSENT" ? "" : existing?.check_out_time || "03:30 PM",
          remarks: teacherRemarks[teacher.id] ?? existing?.remarks ?? "",
        }),
      });
      await loadData(selectedDate);
    } finally {
      setSavingId(null);
    }
  };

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

  const tPresentCount = teacherRecords.filter((r) => r.status === "PRESENT").length;
  const tLateHalfCount = teacherRecords.filter(
    (r) => r.status === "LATE" || r.status === "HALF_DAY"
  ).length;
  const tAbsentCount = teacherRecords.filter((r) => r.status === "ABSENT").length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Daily Check-In / Out"
        title={mode === "teachers" ? "Teachers Attendance Log" : "Student Attendance & Guardian Log"}
        subtitle={
          mode === "teachers"
            ? "Track teaching staff daily check-in, late arrivals, half-day, and leave status."
            : "Track daily attendance, arrival times, and authorized drop-off/pick-up guardians."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {canMark && (
              <div className="inline-flex rounded-2xl bg-white/15 border border-white/25 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setMode("students")}
                  className={`rounded-xl px-3 py-1.5 transition ${
                    mode === "students" ? "bg-white text-blue-900 shadow-xs" : "text-white hover:bg-white/10"
                  }`}
                >
                  Students
                </button>
                <button
                  type="button"
                  onClick={() => setMode("teachers")}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 transition ${
                    mode === "teachers" ? "bg-white text-blue-900 shadow-xs" : "text-white hover:bg-white/10"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" /> Teachers
                </button>
              </div>
            )}
            {mode === "students" && (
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
            )}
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
        stats={
          mode === "teachers"
            ? [
                { label: "Teaching Staff", value: teachers.length, tone: "cyan" },
                { label: "Present", value: tPresentCount, tone: "emerald" },
                { label: "Late / Half-Day", value: tLateHalfCount, tone: "amber" },
                { label: "Absent", value: tAbsentCount, tone: "rose" },
              ]
            : [
                { label: "Visible Roster", value: visibleChildren.length, tone: "cyan" },
                { label: "Present", value: presentCount, tone: "emerald" },
                { label: "Late Arrivals", value: lateCount, tone: "amber" },
                { label: "Absent", value: absentCount, tone: "rose" },
              ]
        }
      />

      {mode === "teachers" && canMark ? (
        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/60 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
                <tr>
                  <th className="px-5 py-3.5">Teacher</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Check-In / Out</th>
                  <th className="px-5 py-3.5">Remarks</th>
                  <th className="px-5 py-3.5 text-right">Mark Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/60">
                {teachers.map((teacher) => {
                  const rec = teacherRecords.find((r) => r.teacher_id === teacher.id);
                  const canEditRow = user?.role === "ADMIN" || user?.id === teacher.id;
                  return (
                    <tr key={teacher.id} className="hover:bg-white/45 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-slate-900">{teacher.full_name}</p>
                        <p className="text-xs text-slate-500">{teacher.email}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">{teacher.phone}</td>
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
                      <td className="px-5 py-3.5">
                        <input
                          placeholder="Optional remarks..."
                          value={teacherRemarks[teacher.id] ?? rec?.remarks ?? ""}
                          onChange={(e) =>
                            setTeacherRemarks({ ...teacherRemarks, [teacher.id]: e.target.value })
                          }
                          disabled={!canEditRow}
                          className="glass-input rounded-xl px-2.5 py-1 text-xs w-40"
                        />
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                        {canEditRow &&
                          (["PRESENT", "LATE", "HALF_DAY", "ABSENT"] as const).map((st) => (
                            <button
                              key={st}
                              disabled={savingId === teacher.id}
                              onClick={() => markTeacherStatus(teacher, st)}
                              className={`rounded-xl px-2.5 py-1 text-xs font-bold border transition ${
                                rec?.status === st
                                  ? "glass-btn-primary"
                                  : "bg-white/75 text-slate-700 border-white hover:bg-white"
                              }`}
                            >
                              {st.replace("_", " ")}
                            </button>
                          ))}
                      </td>
                    </tr>
                  );
                })}
                {teachers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                      No teacher accounts found yet. Add teachers from Staff &amp; Parents first.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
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
      )}
    </div>
  );
};
