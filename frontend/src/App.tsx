import React, { useState } from "react";
import { Layout, type NavTab } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AcademicsPage } from "./pages/AcademicsPage";
import { ActivitiesPage } from "./pages/ActivitiesPage";
import { AdmissionsPage } from "./pages/AdmissionsPage";
import { AnnouncementsLeavesPage } from "./pages/AnnouncementsLeavesPage";
import { AttendancePage } from "./pages/AttendancePage";
import { CalendarPage } from "./pages/CalendarPage";
import { ClassroomsPage } from "./pages/ClassroomsPage";
import { DailyLogsPage } from "./pages/DailyLogsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { FeedbackPage } from "./pages/FeedbackPage";
import { FeesPage } from "./pages/FeesPage";
import { HomePage } from "./pages/HomePage";
import { HomepageCmsPage } from "./pages/HomepageCmsPage";
import { LoginPage } from "./pages/LoginPage";
import { StudentsPage } from "./pages/StudentsPage";
import { UsersPage } from "./pages/UsersPage";
import type { AcademicSubTab, ActivitiesSubTab } from "./types";

const AppShell: React.FC = () => {
  const { user, loading, logout } = useAuth();
  const [authView, setAuthView] = useState<"home" | "login">("home");
  const [loginIntent, setLoginIntent] = useState<{
    mode?: "password" | "otp" | "forgot";
    email?: string;
  }>({});
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [academicsSubTab, setAcademicsSubTab] = useState<AcademicSubTab>("subjects");
  const [activitiesSubTab, setActivitiesSubTab] = useState<ActivitiesSubTab>("dashboard");

  const handleOpenAcademics = (subTab: AcademicSubTab = "subjects") => {
    setAcademicsSubTab(subTab);
    setActiveTab("academics");
  };

  const handleOpenActivities = (subTab: ActivitiesSubTab = "dashboard") => {
    setActivitiesSubTab(subTab);
    setActiveTab("activities");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-700 font-semibold">
        Loading Edu Vedha International Play School...
      </div>
    );
  }

  if (!user) {
    return authView === "login" ? (
      <LoginPage
        initialMode={loginIntent.mode}
        initialEmail={loginIntent.email}
        onBackToHome={() => {
          setLoginIntent({});
          setAuthView("home");
        }}
      />
    ) : (
      <HomePage
        onOpenLogin={() => {
          setLoginIntent({});
          setAuthView("login");
        }}
      />
    );
  }

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onForgotOldPassword={(email) => {
        setLoginIntent({ mode: "forgot", email });
        setAuthView("login");
        logout();
      }}
    >
      {activeTab === "dashboard" && (
        <DashboardPage
          onNavigate={setActiveTab}
          onNavigateToAcademics={handleOpenAcademics}
          onNavigateToActivities={handleOpenActivities}
        />
      )}
      {activeTab === "students" && <StudentsPage onNavigate={setActiveTab} />}
      {activeTab === "classrooms" && <ClassroomsPage />}
      {activeTab === "academics" && <AcademicsPage initialSubTab={academicsSubTab} />}
      {activeTab === "activities" && <ActivitiesPage initialSubTab={activitiesSubTab} />}
      {activeTab === "attendance" && <AttendancePage />}
      {activeTab === "daily_logs" && <DailyLogsPage />}
      {activeTab === "fees" && <FeesPage />}
      {activeTab === "notices" && <AnnouncementsLeavesPage />}
      {activeTab === "feedback" && <FeedbackPage />}
      {activeTab === "calendar" && <CalendarPage />}
      {activeTab === "admissions" && <AdmissionsPage />}
      {activeTab === "users" && <UsersPage />}
      {activeTab === "homepage_cms" && <HomepageCmsPage onNavigate={setActiveTab} />}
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
