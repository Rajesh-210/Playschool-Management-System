import React, { useState } from "react";
import { ShieldCheck, Sparkles, UserCheck, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const DEMO_ACCOUNTS = [
  {
    label: "Admin / Principal",
    name: "Meera Nair",
    email: "admin@littlebloom.edu",
    password: "Password123!",
    icon: ShieldCheck,
    color: "border-purple-200 bg-purple-50/70 hover:bg-purple-100/70 text-purple-900",
  },
  {
    label: "Teacher",
    name: "Ananya Sharma",
    email: "ananya.teacher@littlebloom.edu",
    password: "Password123!",
    icon: UserCheck,
    color: "border-sky-200 bg-sky-50/70 hover:bg-sky-100/70 text-sky-900",
  },
  {
    label: "Parent",
    name: "Rajesh Kumar",
    email: "rajesh.parent@example.com",
    password: "Password123!",
    icon: Users,
    color: "border-orange-200 bg-orange-50/70 hover:bg-orange-100/70 text-orange-900",
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState("admin@littlebloom.edu");
  const [password, setPassword] = useState("Password123!");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError("");
    setSubmitting(true);
    try {
      await login(demoEmail, demoPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 via-orange-50/50 to-sky-50 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-amber-100 p-7">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">LittleBloom Playschool</h1>
            <p className="text-sm text-slate-500">Management & Parent Portal</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              placeholder="name@littlebloom.edu"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold py-2.5 text-sm shadow-sm hover:from-amber-600 hover:to-orange-600 disabled:opacity-60 transition"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Quick Demo Login (Password: Password123!)
          </p>
          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickLogin(acc.email, acc.password)}
                  className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${acc.color}`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <div>
                      <p className="text-xs font-bold">{acc.label}</p>
                      <p className="text-xs opacity-80">{acc.name} ({acc.email})</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold">Login →</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
