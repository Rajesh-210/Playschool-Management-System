import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Sparkles, Trash2 } from "lucide-react";
import { apiRequest } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { useAuth } from "../context/AuthContext";
import type { Holiday, HolidayCategory } from "../types";

const CATEGORY_BADGE: Record<HolidayCategory, string> = {
  National: "bg-indigo-500/15 text-indigo-900 border-indigo-300/70",
  Festival: "bg-amber-500/15 text-amber-900 border-amber-300/70",
  "School Event": "bg-emerald-500/15 text-emerald-900 border-emerald-300/70",
  Vacation: "bg-rose-500/15 text-rose-900 border-rose-300/70",
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function toISODate(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export const CalendarPage: React.FC = () => {
  const { user } = useAuth();
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  const [form, setForm] = useState({
    title: "",
    holiday_date: toISODate(now.getFullYear(), now.getMonth(), now.getDate()),
    end_date: "",
    category: "Festival" as HolidayCategory,
    description: "",
  });

  const loadHolidays = async () => {
    const list = await apiRequest<Holiday[]>("/holidays");
    setHolidays(list);
  };

  useEffect(() => {
    loadHolidays();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiRequest<Holiday>("/holidays", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          end_date: form.end_date || null,
        }),
      });
      setForm((prev) => ({ ...prev, title: "", end_date: "", description: "" }));
      setShowForm(false);
      await loadHolidays();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add holiday");
    }
  };

  const handleSeedStandard = async () => {
    setError("");
    try {
      const seeded = await apiRequest<Holiday[]>("/holidays/seed-standard", { method: "POST" });
      setHolidays(seeded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to seed holidays");
    }
  };

  const handleDelete = async (id: number) => {
    await apiRequest<{ message: string }>(`/holidays/${id}`, { method: "DELETE" });
    await loadHolidays();
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toISODate(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const holidaysForDate = (iso: string) =>
    holidays.filter((h) => {
      const end = h.end_date || h.holiday_date;
      return iso >= h.holiday_date && iso <= end;
    });

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const todayIso = toISODate(now.getFullYear(), now.getMonth(), now.getDate());
  const upcomingCount = holidays.filter((h) => (h.end_date || h.holiday_date) >= todayIso).length;
  const festivalCount = holidays.filter((h) => h.category === "Festival" || h.category === "Vacation").length;
  const eventCount = holidays.filter((h) => h.category === "School Event" || h.category === "National").length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Academic Schedule & Events"
        title="School Holidays & Interactive Calendar"
        subtitle="View Telangana & national holidays, school celebrations, and planned vacations across the academic year."
        actions={
          user?.role === "ADMIN" ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSeedStandard}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                Load 2026–27 Holidays
              </button>
              <button
                type="button"
                onClick={() => setShowForm((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg hover:brightness-110 transition"
              >
                <Plus className="h-4 w-4" />
                {showForm ? "Close" : "Add Holiday / Event"}
              </button>
            </div>
          ) : undefined
        }
        stats={[
          { label: "Total Scheduled", value: holidays.length, tone: "cyan" },
          { label: "Upcoming", value: upcomingCount, tone: "emerald" },
          { label: "Festivals & Breaks", value: festivalCount, tone: "amber" },
          { label: "School & National", value: eventCount, tone: "cyan" },
        ]}
      />

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-300/70 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      {showForm && user?.role === "ADMIN" && (
        <form onSubmit={handleCreate} className="glass-panel rounded-3xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3">
          <input
            required
            placeholder="Holiday / Event Title (e.g. Pongal Break)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm md:col-span-2"
          />
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5 px-1">Start Date</label>
            <input
              type="date"
              required
              value={form.holiday_date}
              onChange={(e) => setForm({ ...form, holiday_date: e.target.value })}
              className="glass-input w-full rounded-2xl px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5 px-1">End Date (optional)</label>
            <input
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              className="glass-input w-full rounded-2xl px-3 py-1.5 text-sm"
            />
          </div>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value as HolidayCategory })}
            className="glass-input rounded-2xl px-3 py-2 text-sm"
          >
            <option value="Festival">Festival</option>
            <option value="National">National</option>
            <option value="School Event">School Event</option>
            <option value="Vacation">Vacation</option>
          </select>
          <button type="submit" className="glass-btn-primary rounded-2xl px-4 py-2 text-sm font-bold">
            Save Holiday
          </button>
          <input
            placeholder="Short description / note for parents (optional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm md:col-span-6"
          />
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Monthly Calendar Grid */}
        <div className="xl:col-span-7 glass-panel rounded-[1.8rem] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white flex items-center justify-center">
                <CalendarDays className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-extrabold uppercase text-slate-500">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty-${idx}`} className="h-20 rounded-2xl bg-slate-100/40" />;
              }
              const dayHolidays = holidaysForDate(cell.iso);
              const isToday = cell.iso === todayIso;
              const isSunday = idx % 7 === 0;
              return (
                <div
                  key={cell.iso}
                  className={`h-20 rounded-2xl p-1.5 border flex flex-col justify-between transition ${
                    dayHolidays.length > 0
                      ? "bg-amber-50/90 border-amber-300 shadow-xs"
                      : isToday
                        ? "bg-blue-50/90 border-blue-400 shadow-xs"
                        : isSunday
                          ? "bg-slate-50/80 border-slate-200/60"
                          : "bg-white/80 border-slate-200/70"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-extrabold ${
                        isToday ? "text-blue-700" : isSunday ? "text-rose-500" : "text-slate-800"
                      }`}
                    >
                      {cell.day}
                    </span>
                    {isToday && (
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                    )}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {dayHolidays.slice(0, 2).map((h) => (
                      <div
                        key={h.id}
                        title={h.title}
                        className="truncate rounded-md bg-amber-500/20 px-1 py-0.5 text-[9px] font-extrabold text-amber-950"
                      >
                        {h.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Holidays List */}
        <div className="xl:col-span-5 glass-panel rounded-[1.8rem] p-5 space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Holidays & Events List</h3>
            <p className="text-xs text-slate-500">Official Edu Vedha holiday schedule</p>
          </div>

          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {holidays.map((h) => (
              <div key={h.id} className="glass-subcard rounded-2xl p-3.5 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                        CATEGORY_BADGE[h.category]
                      }`}
                    >
                      {h.category}
                    </span>
                    <span className="text-xs font-extrabold text-blue-800">
                      {h.holiday_date}
                      {h.end_date ? ` → ${h.end_date}` : ""}
                    </span>
                  </div>
                  <h4 className="font-extrabold text-sm text-slate-900">{h.title}</h4>
                  {h.description && <p className="text-xs text-slate-600">{h.description}</p>}
                </div>

                {user?.role === "ADMIN" && (
                  <button
                    type="button"
                    title="Delete holiday"
                    onClick={() => handleDelete(h.id)}
                    className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            {holidays.length === 0 && (
              <div className="glass-subcard rounded-2xl p-6 text-center text-xs text-slate-500">
                No holidays added yet.
                {user?.role === "ADMIN" && " Click 'Load 2026–27 Holidays' or '+ Add Holiday / Event' above."}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
