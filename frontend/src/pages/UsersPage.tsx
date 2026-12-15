import React, { useEffect, useState } from "react";
import { Plus, Shield, UserCheck, UserX } from "lucide-react";
import { apiRequest } from "../api/client";
import { PageHeroBanner } from "../components/PageHeroBanner";
import { PasswordCriteriaBox } from "../components/PasswordCriteriaBox";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { User, UserRole } from "../types";
import { validatePassword, validateTenDigitPhone } from "../utils/validation";

export const UsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    role: "TEACHER" as UserRole,
    password: "Password123!",
  });

  const loadUsers = async () => {
    const list = await apiRequest<User[]>("/users");
    setUsers(list);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const phoneErr = validateTenDigitPhone(form.phone);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    const pwErr = validatePassword(form.password);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    try {
      await apiRequest<User>("/users", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          phone: form.phone.trim(),
        }),
      });
      setShowForm(false);
      setForm({
        full_name: "",
        email: "",
        phone: "",
        role: "TEACHER",
        password: "Password123!",
      });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    }
  };

  const toggleActive = async (target: User) => {
    setError("");
    try {
      await apiRequest<User>(`/users/${target.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !target.is_active }),
      });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user");
    }
  };

  const filtered = users.filter((u) => roleFilter === "ALL" || u.role === roleFilter);

  const teacherCount = users.filter((u) => u.role === "TEACHER").length;
  const parentCount = users.filter((u) => u.role === "PARENT").length;
  const activeUsersCount = users.filter((u) => u.is_active).length;

  return (
    <div className="space-y-6">
      <PageHeroBanner
        eyebrow="Role & Access Directory"
        title="Staff & Parent Directory"
        subtitle="Create teacher/parent accounts and manage portal access."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-2xl bg-white/95 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none"
            >
              <option value="ALL">All Roles</option>
              <option value="ADMIN">Admins</option>
              <option value="TEACHER">Teachers</option>
              <option value="PARENT">Parents</option>
            </select>
            {currentUser?.role === "ADMIN" && (
              <button
                onClick={() => setShowForm((s) => !s)}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-600 border border-white/30 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg hover:brightness-110 transition"
              >
                <Plus className="h-4 w-4" />
                {showForm ? "Close" : "Add Staff / Parent"}
              </button>
            )}
          </div>
        }
        stats={[
          { label: "Total Accounts", value: users.length, tone: "cyan" },
          { label: "Teachers", value: teacherCount, tone: "emerald" },
          { label: "Parents", value: parentCount, tone: "amber" },
          { label: "Active Access", value: activeUsersCount, tone: "emerald" },
        ]}
      />

      {error && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-300/70 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      {showForm && currentUser?.role === "ADMIN" && (
        <form onSubmit={handleCreate} className="glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-extrabold text-slate-900">Create New Portal Account</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              required
              placeholder="Full Name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <input
              required
              type="tel"
              inputMode="numeric"
              maxLength={10}
              pattern="\d{10}"
              placeholder="10-digit Phone"
              value={form.phone}
              onChange={(e) =>
                setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })
              }
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            >
              <option value="TEACHER">Teacher</option>
              <option value="PARENT">Parent</option>
              <option value="ADMIN">Admin</option>
            </select>
            <input
              required
              minLength={8}
              placeholder="Initial Password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="glass-input rounded-2xl px-3.5 py-2 text-sm"
            />
          </div>
          <PasswordCriteriaBox password={form.password} />
          <button type="submit" className="glass-btn-primary rounded-2xl px-5 py-2 text-sm font-bold">
            Create Account
          </button>
        </form>
      )}

      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/60 text-xs font-bold uppercase text-slate-500 border-b border-white/80">
              <tr>
                <th className="px-5 py-3.5">Name</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Phone</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                {currentUser?.role === "ADMIN" && <th className="px-5 py-3.5 text-right">Access</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/60">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-white/45 transition-colors">
                  <td className="px-5 py-3.5 font-bold text-slate-900 flex items-center gap-2">
                    <Shield className="h-4 w-4 text-sky-600" />
                    {u.full_name}
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">{u.email}</td>
                  <td className="px-5 py-3.5 text-slate-700">{u.phone}</td>
                  <td className="px-5 py-3.5">
                    <StatusBadge value={u.role} />
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        u.is_active
                          ? "bg-emerald-500/15 text-emerald-800"
                          : "bg-slate-400/20 text-slate-600"
                      }`}
                    >
                      {u.is_active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  {currentUser?.role === "ADMIN" && (
                    <td className="px-5 py-3.5 text-right">
                      {u.id !== currentUser.id && (
                        <button
                          onClick={() => toggleActive(u)}
                          className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-bold ${
                            u.is_active
                              ? "bg-rose-500/15 text-rose-800 hover:bg-rose-500/25"
                              : "bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/25"
                          }`}
                        >
                          {u.is_active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" /> Disable
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" /> Enable
                            </>
                          )}
                        </button>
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
