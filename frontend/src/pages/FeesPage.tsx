import React, { useEffect, useState } from "react";
import { CheckCircle2, IndianRupee, Plus } from "lucide-react";
import { apiRequest, formatINR } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { Child, FeeInvoice } from "../types";

export const FeesPage: React.FC = () => {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<FeeInvoice[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [showForm, setShowForm] = useState(false);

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Fees & Billing (INR ₹)</h2>
          <p className="text-sm text-slate-500">
            Monthly tuition, meals, transport invoices, and UPI/Card payment tracking.
          </p>
        </div>
        {user?.role === "ADMIN" && (
          <button
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            {showForm ? "Close" : "Generate Invoice"}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-emerald-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-400">Paid Total</p>
            <p className="text-xl font-bold text-emerald-700 mt-1">{formatINR(totalCollected)}</p>
          </div>
          <IndianRupee className="h-6 w-6 text-emerald-600" />
        </div>
        <div className="bg-white rounded-2xl border border-amber-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-400">Pending / Overdue</p>
            <p className="text-xl font-bold text-rose-700 mt-1">{formatINR(totalOutstanding)}</p>
          </div>
          <IndianRupee className="h-6 w-6 text-rose-500" />
        </div>
      </div>

      {showForm && user?.role === "ADMIN" && (
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-amber-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
          <select
            value={form.child_id}
            onChange={(e) => setForm({ ...form, child_id: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="number"
            required
            placeholder="Tuition (INR)"
            value={form.tuition_amount}
            onChange={(e) => setForm({ ...form, tuition_amount: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="number"
            required
            placeholder="Meals & Transport (INR)"
            value={form.meal_transport_amount}
            onChange={(e) => setForm({ ...form, meal_transport_amount: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Create Invoice
          </button>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-amber-100 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-amber-50/70 text-xs uppercase text-slate-500 border-b border-amber-100">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3">Tuition</th>
                <th className="px-4 py-3">Meals/Transport</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                {user?.role === "ADMIN" && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-amber-50/20">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                    {inv.invoice_number}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{inv.child_name}</p>
                    <p className="text-xs text-slate-500">{inv.classroom_name}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <p>{inv.billing_month}</p>
                    <p className="text-xs text-slate-400">Due {inv.due_date}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{formatINR(inv.tuition_amount)}</td>
                  <td className="px-4 py-3 text-slate-700">{formatINR(inv.meal_transport_amount)}</td>
                  <td className="px-4 py-3 font-bold text-slate-900">{formatINR(inv.total_amount)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge value={inv.status} />
                    {inv.payment_method && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        via {inv.payment_method}
                      </p>
                    )}
                  </td>
                  {user?.role === "ADMIN" && (
                    <td className="px-4 py-3 text-right">
                      {inv.status !== "PAID" ? (
                        <button
                          onClick={() => markPaid(inv.id, "UPI")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Paid (UPI)
                        </button>
                      ) : (
                        <span className="text-xs text-emerald-700 font-medium">Settled</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
