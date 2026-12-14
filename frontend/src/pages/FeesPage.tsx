import React, { useEffect, useState } from "react";
import { CheckCircle2, IndianRupee, Plus, Printer, X } from "lucide-react";
import { apiRequest, formatINR } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import { SCHOOL_INFO } from "../constants/school";
import { useAuth } from "../context/AuthContext";
import type { Child, FeeInvoice } from "../types";

export const FeesPage: React.FC = () => {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<FeeInvoice[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<FeeInvoice | null>(null);

  const [form, setForm] = useState({
    child_id: 0,
    billing_month: "Jan 2027",
    tuition_amount: "5500",
    meal_transport_amount: "1500",
    due_date: "2027-01-10",
  });

  const loadData = async () => {
    const [invList, kids] = await Promise.all([
      apiRequest<FeeInvoice[]>("/fees"),
      apiRequest<Child[]>("/children"),
    ]);
    setInvoices(invList);
    setChildren(kids);
    if (kids.length > 0 && form.child_id === 0) {
      setForm((prev) => ({ ...prev, child_id: kids[0].id }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest<FeeInvoice>("/fees", {
      method: "POST",
      body: JSON.stringify({
        child_id: form.child_id,
        billing_month: form.billing_month,
        tuition_amount: Number(form.tuition_amount),
        meal_transport_amount: Number(form.meal_transport_amount),
        due_date: form.due_date,
      }),
    });
    setShowForm(false);
    await loadData();
  };

  const markPaid = async (invoiceId: number, method: string) => {
    await apiRequest<FeeInvoice>(`/fees/${invoiceId}/payment`, {
      method: "PATCH",
      body: JSON.stringify({ status: "PAID", payment_method: method }),
    });
    await loadData();
  };

  const totalCollected = invoices
    .filter((i) => i.status === "PAID")
    .reduce((acc, i) => acc + i.total_amount, 0);
  const totalOutstanding = invoices
    .filter((i) => i.status !== "PAID")
    .reduce((acc, i) => acc + i.total_amount, 0);

  return (
    <div className="space-y-6">
      <div className="no-print glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Fees & Billing (INR ₹)</h2>
          <p className="text-sm text-slate-600">
            Monthly tuition, meals, transport invoices, UPI tracking, and official school receipts.
          </p>
        </div>
        {user?.role === "ADMIN" && (
          <button
            onClick={() => setShowForm((s) => !s)}
            className="glass-btn-primary inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold"
          >
            <Plus className="h-4 w-4" />
            {showForm ? "Close" : "Generate Invoice"}
          </button>
        )}
      </div>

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

      {showForm && user?.role === "ADMIN" && (
        <form
          onSubmit={handleCreate}
          className="no-print glass-panel rounded-3xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3"
        >
          <select
            value={form.child_id}
            onChange={(e) => setForm({ ...form, child_id: Number(e.target.value) })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          >
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.first_name} {c.last_name}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Month (e.g. Jan 2027)"
            value={form.billing_month}
            onChange={(e) => setForm({ ...form, billing_month: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          />
          <input
            type="number"
            required
            placeholder="Tuition (INR)"
            value={form.tuition_amount}
            onChange={(e) => setForm({ ...form, tuition_amount: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          />
          <input
            type="number"
            required
            placeholder="Meals & Transport (INR)"
            value={form.meal_transport_amount}
            onChange={(e) => setForm({ ...form, meal_transport_amount: e.target.value })}
            className="glass-input rounded-2xl px-3.5 py-2 text-sm"
          />
          <button type="submit" className="glass-btn-primary rounded-2xl px-4 py-2 text-sm font-bold">
            Create Invoice
          </button>
        </form>
      )}

      <div className="no-print glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/60 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
              <tr>
                <th className="px-5 py-3.5">Invoice #</th>
                <th className="px-5 py-3.5">Student</th>
                <th className="px-5 py-3.5">Month</th>
                <th className="px-5 py-3.5">Tuition</th>
                <th className="px-5 py-3.5">Meals/Transport</th>
                <th className="px-5 py-3.5">Total</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/60">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-white/45 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-700">
                    {inv.invoice_number}
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-slate-900">{inv.child_name}</p>
                    <p className="text-xs text-slate-500">{inv.classroom_name}</p>
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">
                    <p className="font-medium">{inv.billing_month}</p>
                    <p className="text-xs text-slate-500">Due {inv.due_date}</p>
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">{formatINR(inv.tuition_amount)}</td>
                  <td className="px-5 py-3.5 text-slate-700">
                    {formatINR(inv.meal_transport_amount)}
                  </td>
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Official School Fee Receipt Modal */}
      {receiptInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-7 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={SCHOOL_INFO.logoUrl}
                  alt={SCHOOL_INFO.name}
                  className="h-14 w-14 rounded-full object-cover border border-sky-100"
                />
                <div>
                  <h3 className="font-extrabold text-slate-900">{SCHOOL_INFO.name}</h3>
                  <p className="text-[11px] text-slate-500">{SCHOOL_INFO.address}</p>
                  <p className="text-[11px] font-semibold text-blue-800">
                    Contact: {SCHOOL_INFO.phones.join(", ")}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                {receiptInvoice.status === "PAID" && (
                  <div className="-rotate-12 rounded-xl border-2 border-emerald-600 bg-emerald-50/90 px-3 py-1 text-center shadow-xs">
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

            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="text-slate-400 uppercase font-bold">Official Fee Receipt</p>
                <p className="font-mono font-bold text-slate-900 text-sm">
                  {receiptInvoice.invoice_number}
                </p>
              </div>
              <StatusBadge value={receiptInvoice.status} />
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 text-xs space-y-1.5 border border-slate-100">
              <p>
                <strong>Student:</strong> {receiptInvoice.child_name} (
                {receiptInvoice.classroom_name})
              </p>
              <p>
                <strong>Parent / Guardian:</strong> {receiptInvoice.parent_name}
              </p>
              <p>
                <strong>Billing Period:</strong> {receiptInvoice.billing_month} (Due:{" "}
                {receiptInvoice.due_date})
              </p>
              {receiptInvoice.paid_date && (
                <p>
                  <strong>Paid On:</strong> {receiptInvoice.paid_date} via{" "}
                  {receiptInvoice.payment_method}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 overflow-hidden text-sm">
              <div className="bg-slate-100 px-4 py-2 flex justify-between text-xs font-bold uppercase text-slate-600">
                <span>Description</span>
                <span>Amount</span>
              </div>
              <div className="p-4 space-y-2">
                <div className="flex justify-between text-slate-700">
                  <span>Tuition Fee</span>
                  <span className="font-medium">{formatINR(receiptInvoice.tuition_amount)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Meals & Transport</span>
                  <span className="font-medium">
                    {formatINR(receiptInvoice.meal_transport_amount)}
                  </span>
                </div>
                <div className="flex justify-between font-extrabold text-slate-900 text-base border-t border-slate-200 pt-2.5">
                  <span>Total Amount</span>
                  <span>{formatINR(receiptInvoice.total_amount)}</span>
                </div>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2 pt-2">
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
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
