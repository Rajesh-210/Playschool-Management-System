import React, { useState } from "react";
import { Layout, type NavTab } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AcademicsPage } from "./pages/AcademicsPage";
import { AdmissionsPage } from "./pages/AdmissionsPage";
import { AnnouncementsLeavesPage } from "./pages/AnnouncementsLeavesPage";
import { AttendancePage } from "./pages/AttendancePage";
import { CalendarPage } from "./pages/CalendarPage";
import { ClassroomsPage } from "./pages/ClassroomsPage";
import { DailyLogsPage } from "./pages/DailyLogsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { FeedbackPage } from "./pages/FeedbackPage";
import { FeesPage } from "./pages/FeesPage";
import { LoginPage } from "./pages/LoginPage";
import { StudentsPage } from "./pages/StudentsPage";
import { UsersPage } from "./pages/UsersPage";

const AppShell: React.FC = () => {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-700 font-semibold">
        Loading Edu Vedha International Play School...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === "dashboard" && <DashboardPage onNavigate={setActiveTab} />}
      {activeTab === "students" && <StudentsPage onNavigate={setActiveTab} />}
      {activeTab === "classrooms" && <ClassroomsPage />}
      {activeTab === "academics" && <AcademicsPage />}
      {activeTab === "attendance" && <AttendancePage />}
      {activeTab === "daily_logs" && <DailyLogsPage />}
      {activeTab === "fees" && <FeesPage />}
      {activeTab === "notices" && <AnnouncementsLeavesPage />}
      {activeTab === "feedback" && <FeedbackPage />}
      {activeTab === "calendar" && <CalendarPage />}
      {activeTab === "admissions" && <AdmissionsPage />}
      {activeTab === "users" && <UsersPage />}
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
