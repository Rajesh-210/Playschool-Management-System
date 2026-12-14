import React, { useEffect, useState } from "react";
import { CalendarOff, Megaphone, Plus } from "lucide-react";
import { apiRequest } from "../api/client";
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
    await apiRequest<LeaveRequest>("/leaves", {
      method: "POST",
      body: JSON.stringify(leaveForm),
    });
    setLeaveForm((prev) => ({ ...prev, reason: "" }));
    await loadData();
  };

  const updateLeaveStatus = async (id: number, status: "APPROVED" | "REJECTED") => {
    await apiRequest<LeaveRequest>(`/leaves/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-orange-500" />
          <h2 className="text-xl font-bold text-slate-900">School Announcements</h2>
        </div>

        {canPostNotice && (
          <form onSubmit={handlePostNotice} className="bg-white rounded-2xl border border-amber-200 p-4 space-y-3">
            <input
              required
              placeholder="Notice title"
              value={noticeForm.title}
              onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder="Write announcement details..."
              value={noticeForm.message}
              onChange={(e) => setNoticeForm({ ...noticeForm, message: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex items-center gap-3">
              <select
                value={noticeForm.classroom_id}
                onChange={(e) => setNoticeForm({ ...noticeForm, classroom_id: e.target.value })}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
              >
                <Plus className="h-4 w-4" /> Post
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="bg-white rounded-2xl border border-amber-100 p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900 text-sm">{a.title}</h3>
                <span className="text-xs rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 font-medium">
                  {a.target_audience}
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-1.5">{a.message}</p>
              <p className="text-xs text-slate-400 mt-2">Posted by {a.author_name}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <CalendarOff className="h-5 w-5 text-orange-500" />
          <h2 className="text-xl font-bold text-slate-900">Leave Requests</h2>
        </div>

        <form onSubmit={handleRequestLeave} className="bg-white rounded-2xl border border-amber-200 p-4 space-y-3">
          <p className="text-xs font-semibold uppercase text-slate-400">Submit Leave Request</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={leaveForm.child_id}
              onChange={(e) => setLeaveForm({ ...leaveForm, child_id: Number(e.target.value) })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={leaveForm.start_date}
              onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={leaveForm.end_date}
              onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <input
              required
              placeholder="Reason for leave..."
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Submit
            </button>
          </div>
        </form>

        <div className="space-y-3">
          {leaves.map((l) => (
            <div key={l.id} className="bg-white rounded-2xl border border-amber-100 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{l.child_name}</h3>
                  <p className="text-xs text-slate-500">
                    {l.classroom_name} · {l.start_date} to {l.end_date}
                  </p>
                </div>
                <StatusBadge value={l.status} />
              </div>
              <p className="text-sm text-slate-600">{l.reason}</p>
              {canPostNotice && l.status === "PENDING" && (
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => updateLeaveStatus(l.id, "APPROVED")}
                    className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => updateLeaveStatus(l.id, "REJECTED")}
                    className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
