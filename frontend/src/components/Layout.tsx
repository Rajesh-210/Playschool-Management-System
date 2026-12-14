import React from "react";
import {
  Baby,
  BookOpenCheck,
  Building2,
  CalendarCheck2,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { StatusBadge } from "./StatusBadge";

export type NavTab =
  | "dashboard"
  | "students"
  | "classrooms"
  | "attendance"
  | "daily_logs"
  | "fees"
  | "notices";

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "students", label: "Students & Safety", icon: Baby },
  { id: "classrooms", label: "Classrooms", icon: Building2 },
  { id: "attendance", label: "Attendance", icon: CalendarCheck2 },
  { id: "daily_logs", label: "Daily Diary", icon: BookOpenCheck },
  { id: "fees", label: "Fees & Billing", icon: IndianRupee },
  { id: "notices", label: "Notices & Leaves", icon: Megaphone },
];

export const Layout: React.FC<LayoutProps> = ({ activeTab, onSelectTab, children }) => {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-amber-50/40">
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-amber-200/80 flex flex-col justify-between">
        <div>
          <div className="p-5 border-b border-amber-100 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 leading-tight">LittleBloom</h1>
              <p className="text-xs text-slate-500">Playschool Manager</p>
            </div>
          </div>

          <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "bg-amber-100/90 text-amber-950 shadow-xs"
                      : "text-slate-600 hover:bg-amber-50 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-orange-600" : "text-slate-400"}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {user && (
          <div className="p-4 border-t border-amber-100 bg-amber-50/30">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{user.full_name}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
              <StatusBadge value={user.role} />
            </div>
            <button
              onClick={logout}
              className="w-full mt-2 flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        )}
      </aside>

      <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">{children}</main>
    </div>
  );
};
