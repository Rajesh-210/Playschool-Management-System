import React, { useEffect, useState } from "react";
import { CalendarOff, Megaphone, Plus } from "lucide-react";
import { apiRequest } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { Announcement, Child, Classroom, LeaveRequest } from "../types";

export const AnnouncementsLeavesPage: React.FC = () => {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);

  const [noticeForm, setNoticeForm] = useState({
    title: "",
    message: "",
    classroom_id: "",
  });

  const [leaveForm, setLeaveForm] = useState({
    child_id: 0,
    start_date: "2026-12-21",
    end_date: "2026-12-22",
    reason: "",
  });

  const loadData = async () => {
    const [n, l, k, r] = await Promise.all([
      apiRequest<Announcement[]>("/announcements"),
      apiRequest<LeaveRequest[]>("/leaves"),
      apiRequest<Child[]>("/children"),
      apiRequest<Classroom[]>("/classrooms"),
    ]);
    setAnnouncements(n);
    setLeaves(l);
    setChildren(k);
    setClassrooms(r);
    if (k.length > 0 && leaveForm.child_id === 0) {
      setLeaveForm((prev) => ({ ...prev, child_id: k[0].id }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const canPostNotice = user?.role === "ADMIN" || user?.role === "TEACHER";
  const canRaiseLeave = user?.role === "TEACHER" || user?.role === "PARENT";
  const isAdmin = user?.role === "ADMIN";
  const [leaveError, setLeaveError] = useState("");

  const handlePostNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest<Announcement>("/announcements", {
      method: "POST",
      body: JSON.stringify({
        title: noticeForm.title,
        message: noticeForm.message,
        target_audience: noticeForm.classroom_id ? "CLASSROOM" : "ALL",
        classroom_id: noticeForm.classroom_id ? Number(noticeForm.classroom_id) : null,
      }),
    });
    setNoticeForm({ title: "", message: "", classroom_id: "" });
    await loadData();
  };

  const handleRequestLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveError("");
    try {
      await apiRequest<LeaveRequest>("/leaves", {
        method: "POST",
        body: JSON.stringify({
          child_id: user?.role === "PARENT" ? leaveForm.child_id : null,
          start_date: leaveForm.start_date,
          end_date: leaveForm.end_date,
          reason: leaveForm.reason,
        }),
      });
      setLeaveForm((prev) => ({ ...prev, reason: "" }));
      await loadData();
    } catch (err) {
      setLeaveError(err instanceof Error ? err.message : "Failed to submit leave request");
    }
  };

  const updateLeaveStatus = async (id: number, status: "APPROVED" | "REJECTED") => {
    await apiRequest<LeaveRequest>(`/leaves/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const pendingCount = leaves.filter((l) => l.status === "PENDING").length;
  const approvedCount = leaves.filter((l) => l.status === "APPROVED").length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Campus Communication"
        title="Notices & Leave Approvals"
        subtitle="Publish school-wide or classroom notices and review parent leave applications."
        stats={[
          { label: "Active Notices", value: announcements.length, tone: "cyan" },
          { label: "Pending Leaves", value: pendingCount, tone: "amber" },
          { label: "Approved Leaves", value: approvedCount, tone: "emerald" },
          { label: "Classrooms", value: classrooms.length, tone: "cyan" },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="space-y-4">
        <div className="glass-panel rounded-3xl p-4 flex items-center gap-3">
          <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center">
            <Megaphone className="h-4 w-4" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">School Announcements</h2>
        </div>

        {canPostNotice && (
          <form onSubmit={handlePostNotice} className="glass-panel rounded-3xl p-4 space-y-3">
            <input
              required
              placeholder="Notice title"
              value={noticeForm.title}
              onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
              className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder="Write announcement details..."
              value={noticeForm.message}
              onChange={(e) => setNoticeForm({ ...noticeForm, message: e.target.value })}
              className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
            />
            <div className="flex items-center gap-3">
              <select
                value={noticeForm.classroom_id}
                onChange={(e) => setNoticeForm({ ...noticeForm, classroom_id: e.target.value })}
                className="glass-input flex-1 rounded-2xl px-3.5 py-2 text-sm"
              >
                <option value="">Target: All Classrooms</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} Only
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="glass-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-sm font-bold"
              >
                <Plus className="h-4 w-4" /> Post
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3 max-h-[430px] overflow-y-auto pr-1.5">
          {announcements.map((a) => (
            <div key={a.id} className="glass-card rounded-3xl p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-extrabold text-slate-900 text-sm">{a.title}</h3>
                <span className="text-xs rounded-full bg-sky-500/15 border border-sky-300/60 text-blue-900 px-2.5 py-0.5 font-semibold shrink-0">
                  {a.target_audience}
                </span>
              </div>
              <p className="text-sm text-slate-700 mt-1.5">{a.message}</p>
              <p className="text-xs text-slate-500 mt-2">Posted by {a.author_name}</p>
            </div>
          ))}
          {announcements.length === 0 && (
            <div className="glass-subcard rounded-3xl p-5 text-center text-xs font-semibold text-slate-500">
              No school announcements posted yet.
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="glass-panel rounded-3xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center">
              <CalendarOff className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Leave Requests</h2>
              <p className="text-xs text-slate-500">
                {isAdmin
                  ? "Review and approve or reject teacher & student leave applications."
                  : "Submit leave requests and track approval status from Admin / Principal."}
              </p>
            </div>
          </div>
        </div>

        {canRaiseLeave && (
          <form onSubmit={handleRequestLeave} className="glass-panel rounded-3xl p-4 space-y-3">
            <p className="text-xs font-bold uppercase text-slate-500">
              {user?.role === "TEACHER"
                ? `Submit Teacher Leave Request (${user.full_name})`
                : "Submit Student Leave Request"}
            </p>
            {leaveError && (
              <p className="text-xs font-semibold text-rose-700">{leaveError}</p>
            )}
            <div className={`grid grid-cols-1 ${user?.role === "PARENT" ? "sm:grid-cols-3" : "sm:grid-cols-2"} gap-2`}>
              {user?.role === "PARENT" && (
                <select
                  value={leaveForm.child_id}
                  onChange={(e) => setLeaveForm({ ...leaveForm, child_id: Number(e.target.value) })}
                  className="glass-input rounded-2xl px-3 py-2 text-sm"
                >
                  {children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.first_name} {c.last_name}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="date"
                required
                value={leaveForm.start_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                className="glass-input rounded-2xl px-3 py-2 text-sm"
              />
              <input
                type="date"
                required
                value={leaveForm.end_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                className="glass-input rounded-2xl px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <input
                required
                placeholder="Reason for leave..."
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                className="glass-input flex-1 rounded-2xl px-3.5 py-2 text-sm"
              />
              <button type="submit" className="glass-btn-primary rounded-2xl px-4 py-2 text-sm font-bold">
                Submit
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3 max-h-[430px] overflow-y-auto pr-1.5">
          {leaves.map((l) => (
            <div key={l.id} className="glass-card rounded-3xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-extrabold text-slate-900 text-sm">{l.child_name}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        l.requester_role === "TEACHER"
                          ? "bg-sky-100 text-sky-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {l.requester_role === "TEACHER" ? "TEACHER LEAVE" : "STUDENT LEAVE"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {l.classroom_name} · {l.start_date} to {l.end_date}
                  </p>
                </div>
                <StatusBadge value={l.status} />
              </div>
              <p className="text-sm text-slate-700">{l.reason}</p>
              {isAdmin && l.status === "PENDING" && (
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => updateLeaveStatus(l.id, "APPROVED")}
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => updateLeaveStatus(l.id, "REJECTED")}
                    className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
          {leaves.length === 0 && (
            <div className="glass-subcard rounded-3xl p-5 text-center text-xs font-semibold text-slate-500">
              No leave requests submitted yet.
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};
