import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Layers,
  Pencil,
  Plus,
  Printer,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { apiRequest, formatINR } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { StatusBadge } from "../components/StatusBadge";
import { SCHOOL_INFO } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import type {
  Child,
  FeeInvoice,
  FeeReminder,
  FeeReminderDispatchResult,
  FeeTier,
} from "../types";

export const FeesPage: React.FC = () => {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<FeeInvoice[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [feeTiers, setFeeTiers] = useState<FeeTier[]>([]);
  const [reminders, setReminders] = useState<FeeReminder[]>([]);
  const [reminderDate, setReminderDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dispatchNotice, setDispatchNotice] = useState("");
  const [showStructure, setShowStructure] = useState(true);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<FeeInvoice | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<FeeInvoice | null>(null);
  const [confirmDeleteInvoice, setConfirmDeleteInvoice] = useState<FeeInvoice | null>(null);
  const [editForm, setEditForm] = useState({
    billing_month: "",
    due_date: "",
    admission_fee: "0",
    books_uniform_fee: "0",
    activity_fee: "0",
    tuition_amount: "0",
    meal_transport_amount: "0",
    status: "PENDING" as "PAID" | "PENDING" | "OVERDUE",
    payment_method: "UPI",
    notes: "",
  });
  const [error, setError] = useState("");

  const [planForm, setPlanForm] = useState({
    child_id: 0,
    joining_date: "2026-12-14",
    joining_tuition_amount: "14000",
    include_admission_fee: true,
    custom_annual_tuition: "",
  });

  const [customForm, setCustomForm] = useState({
    child_id: 0,
    billing_month: "Term 1 Tuition",
    admission_fee: "0",
    books_uniform_fee: "0",
    activity_fee: "0",
    tuition_amount: "14000",
    meal_transport_amount: "0",
    due_date: "2026-12-20",
    notes: "",
  });

  const loadData = async (checkDate = reminderDate) => {
    const [invList, kids, tiers, remList] = await Promise.all([
      apiRequest<FeeInvoice[]>("/fees"),
      apiRequest<Child[]>("/children"),
      apiRequest<FeeTier[]>("/fees/structure"),
      apiRequest<FeeReminder[]>(`/fees/reminders?as_of_date=${checkDate}&days_before=3`),
    ]);
    setInvoices(invList);
    setChildren(kids);
    setFeeTiers(tiers);
    setReminders(remList);
    if (kids.length > 0) {
      setPlanForm((prev) => (prev.child_id === 0 ? { ...prev, child_id: kids[0].id } : prev));
      setCustomForm((prev) => (prev.child_id === 0 ? { ...prev, child_id: kids[0].id } : prev));
    }
  };

  useEffect(() => {
    loadData(reminderDate);
  }, [reminderDate]);

  useEffect(() => {
    if (receiptInvoice) {
      document.body.classList.add("has-printable-modal");
    } else {
      document.body.classList.remove("has-printable-modal");
    }
    return () => document.body.classList.remove("has-printable-modal");
  }, [receiptInvoice]);

  const handleDispatchReminders = async () => {
    setError("");
    setDispatchNotice("");
    try {
      const res = await apiRequest<FeeReminderDispatchResult>(
        `/fees/reminders/dispatch?as_of_date=${reminderDate}&days_before=3`,
        { method: "POST" }
      );
      setReminders(res.reminders);
      setDispatchNotice(
        `Synced ${res.dispatched_count} automated 3-day reminder(s) as of ${res.as_of_date}` +
          (res.email_sent_count > 0 ? ` (${res.email_sent_count} email(s) sent)` : "")
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to dispatch reminders");
    }
  };

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiRequest<FeeInvoice[]>("/fees/generate-plan", {
        method: "POST",
        body: JSON.stringify({
          child_id: planForm.child_id,
          joining_date: planForm.joining_date,
          joining_tuition_mode: "FULL_TERM_1",
          joining_tuition_amount: Number(planForm.joining_tuition_amount),
          include_admission_fee: planForm.include_admission_fee,
          custom_annual_tuition: planForm.custom_annual_tuition
            ? Number(planForm.custom_annual_tuition)
            : null,
        }),
      });
      setShowPlanModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate fee plan");
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiRequest<FeeInvoice>("/fees", {
        method: "POST",
        body: JSON.stringify({
          child_id: customForm.child_id,
          invoice_type: "CUSTOM",
          billing_month: customForm.billing_month,
          admission_fee: Number(customForm.admission_fee || 0),
          books_uniform_fee: Number(customForm.books_uniform_fee || 0),
          activity_fee: Number(customForm.activity_fee || 0),
          tuition_amount: Number(customForm.tuition_amount || 0),
          meal_transport_amount: Number(customForm.meal_transport_amount || 0),
          due_date: customForm.due_date,
          notes: customForm.notes,
        }),
      });
      setShowCustomForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create invoice");
    }
  };

  const markPaid = async (invoiceId: number, method: string) => {
    await apiRequest<FeeInvoice>(`/fees/${invoiceId}/payment`, {
      method: "PATCH",
      body: JSON.stringify({ status: "PAID", payment_method: method }),
    });
    await loadData();
  };

  const openEditModal = (inv: FeeInvoice) => {
    setError("");
    setEditingInvoice(inv);
    setEditForm({
      billing_month: inv.billing_month,
      due_date: inv.due_date,
      admission_fee: String(inv.admission_fee),
      books_uniform_fee: String(inv.books_uniform_fee),
      activity_fee: String(inv.activity_fee),
      tuition_amount: String(inv.tuition_amount),
      meal_transport_amount: String(inv.meal_transport_amount),
      status: inv.status,
      payment_method: inv.payment_method || "UPI",
      notes: inv.notes || "",
    });
  };

  const handleEditSave = async (e: React.FormEvent, openReceiptAfter = false) => {
    e.preventDefault();
    if (!editingInvoice) return;
    setError("");
    try {
      const updated = await apiRequest<FeeInvoice>(`/fees/${editingInvoice.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          billing_month: editForm.billing_month,
          due_date: editForm.due_date,
          admission_fee: Number(editForm.admission_fee || 0),
          books_uniform_fee: Number(editForm.books_uniform_fee || 0),
          activity_fee: Number(editForm.activity_fee || 0),
          tuition_amount: Number(editForm.tuition_amount || 0),
          meal_transport_amount: Number(editForm.meal_transport_amount || 0),
          status: editForm.status,
          payment_method: editForm.status === "PAID" ? editForm.payment_method : "",
          notes: editForm.notes,
        }),
      });
      setEditingInvoice(null);
      await loadData();
      if (openReceiptAfter) {
        setReceiptInvoice(updated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update invoice");
    }
  };

  const handleDeleteInvoice = async () => {
    if (!confirmDeleteInvoice) return;
    setError("");
    try {
      await apiRequest<{ message: string }>(`/fees/${confirmDeleteInvoice.id}`, {
        method: "DELETE",
      });
      setConfirmDeleteInvoice(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete invoice");
    }
  };

  const totalCollected = invoices
    .filter((i) => i.status === "PAID")
    .reduce((acc, i) => acc + i.total_amount, 0);
  const totalOutstanding = invoices
    .filter((i) => i.status !== "PAID")
    .reduce((acc, i) => acc + i.total_amount, 0);

  const selectedPlanChild = children.find((c) => c.id === planForm.child_id);
  const matchedTier =
    feeTiers.find(
      (t) => selectedPlanChild && t.standards.includes(selectedPlanChild.program_level)
    ) || feeTiers[0];

  const paidCount = invoices.filter((inv) => inv.status === "PAID").length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="3-Term Billing & Receipts"
        title="Fee Ledger & 3-Term Billing (INR ₹)"
        subtitle="Joining-day package (Admission, Books & Uniform, Activity) + 3-term tuition schedule."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowStructure((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
            >
              <Layers className="h-4 w-4 text-sky-300" />
              Fee Structure
              {showStructure ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {user?.role === "ADMIN" && (
              <>
                <button
                  onClick={() => {
                    setError("");
                    setShowPlanModal(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-600 border border-white/30 px-4 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                >
                  <Sparkles className="h-4 w-4" />
                  Generate Joining + 3-Term Plan
                </button>
                <button
                  onClick={() => setShowCustomForm((s) => !s)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-4 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110 transition"
                >
                  <Plus className="h-4 w-4" />
                  {showCustomForm ? "Close" : "Custom Invoice"}
                </button>
              </>
            )}
          </div>
        }
        stats={[
          { label: "Total Collected", value: formatINR(totalCollected), tone: "emerald" },
          { label: "Pending / Overdue", value: formatINR(totalOutstanding), tone: "amber" },
          { label: "Paid Receipts", value: paidCount, tone: "cyan" },
          { label: "Total Invoices", value: invoices.length, tone: "cyan" },
        ]}
      />

      {error && (
        <div className="no-print rounded-2xl bg-rose-500/15 border border-rose-300/70 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      {/* Automated 3-Day Term Fee Reminders */}
      <div className="no-print glass-panel rounded-3xl p-5 space-y-3 border-amber-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="icon-3d-badge h-9 w-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0">
              <BellRing className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">
                Automated Term Fee Reminders (3 Days Before Due Date)
              </h3>
              <p className="text-xs text-slate-600">
                Automatically alerts parents 3 days before a term fee due date (and for overdue balances).
              </p>
            </div>
          </div>

          {user?.role === "ADMIN" && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                title="Reminder evaluation date (preview 3 days before due dates)"
                className="glass-input rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800"
              />
              <button
                type="button"
                onClick={handleDispatchReminders}
                className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                Sync &amp; Send Reminders ({reminders.length})
              </button>
            </div>
          )}
        </div>

        {dispatchNotice && (
          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300 px-3.5 py-2 text-xs font-bold text-emerald-900">
            {dispatchNotice}
          </div>
        )}

        {reminders.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {reminders.map((rem) => (
              <div
                key={rem.invoice_id}
                className={`rounded-2xl border p-3.5 space-y-1.5 ${
                  rem.urgency === "OVERDUE"
                    ? "bg-rose-50/90 border-rose-200"
                    : "bg-amber-50/90 border-amber-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    {rem.child_name} · {rem.invoice_number}
                  </span>
                  <StatusBadge value={rem.urgency} />
                </div>
                <p className="text-xs font-medium text-slate-800 leading-relaxed">{rem.message}</p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Parent: {rem.parent_name} ({rem.parent_email})
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs font-semibold text-slate-500">
            No pending term fees due within 3 days of {reminderDate}.
          </p>
        )}
      </div>

      {/* Tiered Official Fee Structure Reference */}
      {showStructure && feeTiers.length > 0 && (
        <div className="no-print glass-panel rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">
                Edu Vedha Official Fee Structure (Every 3 Months · 3 Terms)
              </h3>
              <p className="text-xs text-slate-600">
                Joining Day collects Admission + Books & Uniform + Activity (Tours, Picnics, Drawing,
                Dance & Taekwondo) + at least 50% of Term 1 Tuition.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/60 text-[11px] uppercase text-slate-500 border-b border-white">
                <tr>
                  <th className="px-3 py-2.5">Standard Tier</th>
                  <th className="px-3 py-2.5">Annual Tuition</th>
                  <th className="px-3 py-2.5">Term 1 (Min 50% Joining)</th>
                  <th className="px-3 py-2.5">Term 2 / Term 3</th>
                  <th className="px-3 py-2.5">Admission</th>
                  <th className="px-3 py-2.5">Books + Uniform</th>
                  <th className="px-3 py-2.5">Activity Fee</th>
                  <th className="px-3 py-2.5">Year 1 Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/60">
                {feeTiers.map((t) => (
                  <tr key={t.tier_name} className="hover:bg-white/40">
                    <td className="px-3 py-2.5 font-bold text-slate-900">{t.tier_name}</td>
                    <td className="px-3 py-2.5 font-semibold">{formatINR(t.annual_tuition)}</td>
                    <td className="px-3 py-2.5 text-teal-800 font-semibold">
                      {formatINR(t.term_1_tuition)} (min {formatINR(t.min_joining_tuition)})
                    </td>
                    <td className="px-3 py-2.5">
                      {formatINR(t.term_2_tuition)} / {formatINR(t.term_3_tuition)}
                    </td>
                    <td className="px-3 py-2.5">{formatINR(t.admission_fee)}</td>
                    <td className="px-3 py-2.5">{formatINR(t.books_uniform_fee)}</td>
                    <td className="px-3 py-2.5">{formatINR(t.activity_fee)}</td>
                    <td className="px-3 py-2.5 font-extrabold text-blue-900">
                      {formatINR(t.total_year_1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Paid Total</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">
              {formatINR(totalCollected)}
            </p>
          </div>
          <div className="icon-3d-badge h-11 w-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center">
            <IndianRupee className="h-5 w-5" />
          </div>
        </div>
        <div className="glass-card rounded-3xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Pending / Overdue</p>
            <p className="text-2xl font-extrabold text-rose-700 mt-1">
              {formatINR(totalOutstanding)}
            </p>
          </div>
          <div className="icon-3d-badge h-11 w-11 rounded-2xl bg-gradient-to-br from-rose-400 to-red-600 text-white flex items-center justify-center">
            <IndianRupee className="h-5 w-5" />
          </div>
        </div>
      </div>

      {showCustomForm && user?.role === "ADMIN" && (
        <form
          onSubmit={handleCreateCustom}
          className="no-print glass-panel rounded-3xl p-5 space-y-3"
        >
          <h3 className="font-extrabold text-slate-900 text-sm">Create Custom Itemized Invoice</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={customForm.child_id}
              onChange={(e) => setCustomForm({ ...customForm, child_id: Number(e.target.value) })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name} ({c.program_level})
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Term / Description"
              value={customForm.billing_month}
              onChange={(e) => setCustomForm({ ...customForm, billing_month: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={customForm.due_date}
              onChange={(e) => setCustomForm({ ...customForm, due_date: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              type="number"
              required
              placeholder="Tuition (INR)"
              value={customForm.tuition_amount}
              onChange={(e) => setCustomForm({ ...customForm, tuition_amount: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="Admission Fee (INR)"
              value={customForm.admission_fee}
              onChange={(e) => setCustomForm({ ...customForm, admission_fee: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="Books & Uniform (INR)"
              value={customForm.books_uniform_fee}
              onChange={(e) =>
                setCustomForm({ ...customForm, books_uniform_fee: e.target.value })
              }
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="Activity Fee (INR)"
              value={customForm.activity_fee}
              onChange={(e) => setCustomForm({ ...customForm, activity_fee: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <button type="submit" className="glass-btn-primary rounded-2xl px-4 py-2 text-sm font-bold">
              Create Invoice
            </button>
          </div>
        </form>
      )}

      <div className="no-print glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/60 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
              <tr>
                <th className="px-5 py-3.5">Invoice #</th>
                <th className="px-5 py-3.5">Student</th>
                <th className="px-5 py-3.5">Term / Package</th>
                <th className="px-5 py-3.5">Joining Charges</th>
                <th className="px-5 py-3.5">Tuition</th>
                <th className="px-5 py-3.5">Total</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/60">
              {invoices.map((inv) => {
                const joiningExtras =
                  inv.admission_fee + inv.books_uniform_fee + inv.activity_fee + inv.meal_transport_amount;
                return (
                  <tr key={inv.id} className="hover:bg-white/45 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-700">
                      {inv.invoice_number}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900">{inv.child_name}</p>
                      <p className="text-xs text-slate-500">
                        {inv.program_level} · {inv.classroom_name}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      <p className="font-medium text-xs">{inv.billing_month}</p>
                      <p className="text-[11px] text-slate-500">Due {inv.due_date}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 text-xs">
                      {joiningExtras > 0 ? formatINR(joiningExtras) : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{formatINR(inv.tuition_amount)}</td>
                    <td className="px-5 py-3.5 font-extrabold text-slate-900">
                      {formatINR(inv.total_amount)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={inv.status} />
                      {inv.payment_method && (
                        <p className="text-[11px] text-slate-500 mt-0.5">via {inv.payment_method}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      {user?.role === "ADMIN" && inv.status !== "PAID" && (
                        <button
                          onClick={() => markPaid(inv.id, "UPI")}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Paid (UPI)
                        </button>
                      )}
                      <button
                        onClick={() => setReceiptInvoice(inv)}
                        className="inline-flex items-center gap-1 rounded-xl bg-white/80 border border-white px-3 py-1.5 text-xs font-bold text-blue-900 hover:bg-white shadow-xs"
                      >
                        <Printer className="h-3.5 w-3.5 text-sky-600" />
                        Receipt
                      </button>
                      {user?.role === "ADMIN" && (
                        <>
                          <button
                            onClick={() => openEditModal(inv)}
                            className="inline-flex items-center gap-1 rounded-xl bg-white/80 border border-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-white shadow-xs"
                            title="Edit & Regenerate Receipt"
                          >
                            <Pencil className="h-3.5 w-3.5 text-teal-600" />
                            Edit
                          </button>
                          <button
                            onClick={() => setConfirmDeleteInvoice(inv)}
                            className="inline-flex items-center gap-1 rounded-xl bg-rose-500/15 border border-rose-300/70 px-2.5 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-500/25"
                            title="Delete Invoice"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 1-Click Joining + 3-Term Fee Plan Modal */}
      {showPlanModal && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleGeneratePlan}
            className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-slate-900">Generate Joining + 3-Term Plan</h3>
                <p className="text-xs text-slate-500">
                  Auto-creates Joining Day + Term 2 (+3m) + Term 3 (+6m) invoices
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Student</label>
                <select
                  value={planForm.child_id}
                  onChange={(e) => {
                    const nextId = Number(e.target.value);
                    const nextChild = children.find((c) => c.id === nextId);
                    const nextTier =
                      feeTiers.find(
                        (t) => nextChild && t.standards.includes(nextChild.program_level)
                      ) || feeTiers[0];
                    setPlanForm({
                      ...planForm,
                      child_id: nextId,
                      joining_tuition_amount: nextTier
                        ? String(nextTier.term_1_tuition)
                        : planForm.joining_tuition_amount,
                    });
                  }}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                >
                  {children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.first_name} {c.last_name} ({c.program_level})
                    </option>
                  ))}
                </select>
              </div>

              {matchedTier && (
                <div className="rounded-2xl bg-teal-500/10 border border-teal-200 p-3 text-xs text-teal-950 space-y-1">
                  <p className="font-bold">{matchedTier.tier_name}</p>
                  <p>
                    Annual Tuition: {formatINR(matchedTier.annual_tuition)} · Admission:{" "}
                    {formatINR(matchedTier.admission_fee)} · Books/Uniform:{" "}
                    {formatINR(matchedTier.books_uniform_fee)} · Activity:{" "}
                    {formatINR(matchedTier.activity_fee)}
                  </p>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-600 mb-1">Joining Date</label>
                <input
                  type="date"
                  required
                  value={planForm.joining_date}
                  onChange={(e) => setPlanForm({ ...planForm, joining_date: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-600">
                    1st Term Tuition on Joining Day (INR)
                  </label>
                  {matchedTier && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPlanForm({
                            ...planForm,
                            joining_tuition_amount: String(matchedTier.term_1_tuition),
                          })
                        }
                        className="rounded-lg bg-teal-500/15 px-2 py-0.5 text-[11px] font-bold text-teal-900 hover:bg-teal-500/25"
                      >
                        Full ({formatINR(matchedTier.term_1_tuition)})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPlanForm({
                            ...planForm,
                            joining_tuition_amount: String(matchedTier.min_joining_tuition),
                          })
                        }
                        className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-500/25"
                      >
                        Min 50% ({formatINR(matchedTier.min_joining_tuition)})
                      </button>
                    </div>
                  )}
                </div>
                <input
                  type="number"
                  required
                  min={matchedTier ? matchedTier.min_joining_tuition : 0}
                  value={planForm.joining_tuition_amount}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, joining_tuition_amount: e.target.value })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
                {matchedTier && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Joining Total:{" "}
                    <strong>
                      {formatINR(
                        (planForm.include_admission_fee ? matchedTier.admission_fee : 0) +
                          matchedTier.books_uniform_fee +
                          matchedTier.activity_fee +
                          Number(planForm.joining_tuition_amount || 0)
                      )}
                    </strong>{" "}
                    · Remaining{" "}
                    <strong>
                      {formatINR(
                        Math.max(
                          0,
                          (planForm.custom_annual_tuition
                            ? Number(planForm.custom_annual_tuition)
                            : matchedTier.annual_tuition) -
                            Number(planForm.joining_tuition_amount || 0)
                        )
                      )}
                    </strong>{" "}
                    split evenly across Term 2 & Term 3
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={planForm.include_admission_fee}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, include_admission_fee: e.target.checked })
                  }
                />
                Include one-time Admission Fee (₹5,000)
              </label>

              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  Custom Annual Tuition (optional override)
                </label>
                <input
                  type="number"
                  placeholder="Leave blank for standard rate"
                  value={planForm.custom_annual_tuition}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, custom_annual_tuition: e.target.value })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-mint-active rounded-xl px-4 py-2 text-xs font-bold">
                Generate 3 Invoices
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Official School Fee Receipt Modal */}
      {receiptInvoice &&
        createPortal(
          <div className="print-portal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="printable-receipt relative bg-white rounded-3xl max-w-lg w-full p-7 shadow-2xl border border-slate-200 space-y-5 overflow-hidden">
            {/* Subtle Official Logo Watermark */}
            <img
              src={SCHOOL_INFO.logoUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-56 w-56 rounded-full object-cover opacity-[0.06]"
            />

            <div className="relative flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="h-16 w-16 rounded-full p-0.5 border-2 border-blue-200 bg-white shadow-sm shrink-0 overflow-hidden">
                  <img
                    src={SCHOOL_INFO.logoUrl}
                    alt={SCHOOL_INFO.name}
                    className="h-full w-full rounded-full object-cover"
                  />
                </div>
                <div>
                  <h3 className="school-brand-font text-2xl text-blue-950 leading-tight">
                    {SCHOOL_INFO.name}
                  </h3>
                  <p className="text-[11px] text-slate-600 mt-0.5">{SCHOOL_INFO.address}</p>
                  <p className="text-[11px] font-bold text-blue-800">
                    Contact: {SCHOOL_INFO.phones.join(", ")}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                {receiptInvoice.status === "PAID" && (
                  <div className="-rotate-12 rounded-xl border-2 border-emerald-600 bg-emerald-50/95 px-3 py-1 text-center shadow-xs">
                    <p className="text-xs font-black tracking-wider text-emerald-700 leading-tight">
                      PAID
                    </p>
                    <p className="text-[10px] font-bold text-emerald-700 leading-tight">
                      ({receiptInvoice.payment_method || "UPI"})
                    </p>
                  </div>
                )}
                <button
                  onClick={() => setReceiptInvoice(null)}
                  className="no-print rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex items-center justify-between text-xs">
              <div>
                <p className="text-slate-400 uppercase font-bold tracking-wider">Official Fee Receipt</p>
                <p className="font-mono font-bold text-slate-900 text-sm">
                  {receiptInvoice.invoice_number}
                </p>
              </div>
              <div className="text-right space-y-1">
                <StatusBadge value={receiptInvoice.status} />
                <p className="text-[11px] font-semibold text-slate-500">
                  Date: {receiptInvoice.paid_date || receiptInvoice.due_date}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 text-xs space-y-1.5 border border-slate-100">
              <p>
                <strong>Student:</strong> {receiptInvoice.child_name} (
                {receiptInvoice.program_level} · {receiptInvoice.classroom_name})
              </p>
              <p>
                <strong>Parent / Guardian:</strong> {receiptInvoice.parent_name}
              </p>
              <p>
                <strong>Fee Plan / Term:</strong> {receiptInvoice.billing_month} (Due:{" "}
                {receiptInvoice.due_date})
              </p>
              {receiptInvoice.paid_date && (
                <p>
                  <strong>Paid On:</strong> {receiptInvoice.paid_date} via{" "}
                  {receiptInvoice.payment_method}
                </p>
              )}
              {receiptInvoice.notes && (
                <p className="text-slate-500 italic">{receiptInvoice.notes}</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 overflow-hidden text-sm">
              <div className="bg-slate-100 px-4 py-2 flex justify-between text-xs font-bold uppercase text-slate-600">
                <span>Description</span>
                <span>Amount</span>
              </div>
              <div className="p-4 space-y-2">
                {receiptInvoice.admission_fee > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span>Admission Fee (One-time)</span>
                    <span className="font-medium">{formatINR(receiptInvoice.admission_fee)}</span>
                  </div>
                )}
                {receiptInvoice.books_uniform_fee > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span>Books & Uniform Package</span>
                    <span className="font-medium">
                      {formatINR(receiptInvoice.books_uniform_fee)}
                    </span>
                  </div>
                )}
                {receiptInvoice.activity_fee > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span>Activity Fee (Tours, Picnics, Drawing, Dance & Taekwondo)</span>
                    <span className="font-medium">{formatINR(receiptInvoice.activity_fee)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-700">
                  <span>Tuition Fee</span>
                  <span className="font-medium">{formatINR(receiptInvoice.tuition_amount)}</span>
                </div>
                {receiptInvoice.meal_transport_amount > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span>Meals & Transport</span>
                    <span className="font-medium">
                      {formatINR(receiptInvoice.meal_transport_amount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-extrabold text-slate-900 text-base border-t border-slate-200 pt-2.5">
                  <span>Total Amount</span>
                  <span>{formatINR(receiptInvoice.total_amount)}</span>
                </div>
              </div>
            </div>

            {/* Official School Logo Stamp & Print Actions */}
            <div className="relative flex items-center justify-between gap-4 border-t border-slate-200 pt-4">
              <div className="flex items-center gap-2.5">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt="Official School Seal"
                  className="h-10 w-10 rounded-full object-cover border border-blue-200"
                />
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-900">
                    Authorized School Stamp
                  </p>
                  <p className="school-brand-font text-base text-slate-800 leading-none">
                    {SCHOOL_INFO.shortName}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-semibold text-slate-400">
                Computer-generated verified receipt
              </span>
            </div>

            <div className="no-print flex justify-end gap-2 pt-1">
              <button
                onClick={() => setReceiptInvoice(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Download PDF
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Edit & Regenerate Invoice Modal */}
      {editingInvoice && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => handleEditSave(e, true)}
            className="glass-panel bg-white/95 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-slate-900">
                  Edit Invoice {editingInvoice.invoice_number}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingInvoice.child_name} ({editingInvoice.program_level})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingInvoice(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-600 mb-1">Term / Description</label>
                <input
                  required
                  value={editForm.billing_month}
                  onChange={(e) => setEditForm({ ...editForm, billing_month: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Admission Fee (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={editForm.admission_fee}
                  onChange={(e) => setEditForm({ ...editForm, admission_fee: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Books & Uniform (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={editForm.books_uniform_fee}
                  onChange={(e) => setEditForm({ ...editForm, books_uniform_fee: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Activity Fee (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={editForm.activity_fee}
                  onChange={(e) => setEditForm({ ...editForm, activity_fee: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Tuition Fee (INR)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editForm.tuition_amount}
                  onChange={(e) => setEditForm({ ...editForm, tuition_amount: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Due Date</label>
                <input
                  type="date"
                  required
                  value={editForm.due_date}
                  onChange={(e) => setEditForm({ ...editForm, due_date: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      status: e.target.value as "PAID" | "PENDING" | "OVERDUE",
                    })
                  }
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID</option>
                  <option value="OVERDUE">OVERDUE</option>
                </select>
              </div>
              {editForm.status === "PAID" && (
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-600 mb-1">Payment Method</label>
                  <select
                    value={editForm.payment_method}
                    onChange={(e) => setEditForm({ ...editForm, payment_method: e.target.value })}
                    className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-600 mb-1">Notes</label>
                <input
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-teal-500/10 border border-teal-200 px-4 py-2.5 flex justify-between items-center text-sm font-extrabold text-teal-950">
              <span>Updated Total</span>
              <span>
                {formatINR(
                  Number(editForm.admission_fee || 0) +
                    Number(editForm.books_uniform_fee || 0) +
                    Number(editForm.activity_fee || 0) +
                    Number(editForm.tuition_amount || 0) +
                    Number(editForm.meal_transport_amount || 0)
                )}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingInvoice(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Save & Regenerate Receipt
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Invoice Confirmation Modal */}
      {confirmDeleteInvoice && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="glass-panel bg-white/95 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900">
                Delete {confirmDeleteInvoice.invoice_number}?
              </h3>
              <button
                onClick={() => setConfirmDeleteInvoice(null)}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              This will permanently remove the{" "}
              <strong>{formatINR(confirmDeleteInvoice.total_amount)}</strong> invoice for{" "}
              <strong>{confirmDeleteInvoice.child_name}</strong> ({confirmDeleteInvoice.status}).
              After deleting, you can create a new invoice or generate a fresh 3-term fee plan.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setConfirmDeleteInvoice(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteInvoice}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Delete Invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
