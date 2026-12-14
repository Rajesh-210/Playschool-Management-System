import React, { useState } from "react";
import { Layout, type NavTab } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AnnouncementsLeavesPage } from "./pages/AnnouncementsLeavesPage";
import { AttendancePage } from "./pages/AttendancePage";
import { ClassroomsPage } from "./pages/ClassroomsPage";
import { DailyLogsPage } from "./pages/DailyLogsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { FeesPage } from "./pages/FeesPage";
import { LoginPage } from "./pages/LoginPage";
import { StudentsPage } from "./pages/StudentsPage";

const AppShell: React.FC = () => {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-600 font-semibold">
        Loading Edu Vedha International Play School...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === "dashboard" && <DashboardPage />}
      {activeTab === "students" && <StudentsPage />}
      {activeTab === "classrooms" && <ClassroomsPage />}
      {activeTab === "attendance" && <AttendancePage />}
      {activeTab === "daily_logs" && <DailyLogsPage />}
      {activeTab === "fees" && <FeesPage />}
      {activeTab === "notices" && <AnnouncementsLeavesPage />}
    </Layout>
  );
};

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
