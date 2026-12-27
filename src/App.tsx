import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AccountType } from './constants/enums';
import { LoginPage } from './pages/auth/LoginPage';
import { AdminLoginPage, ADMIN_LOGIN_PATH } from './pages/auth/AdminLoginPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage';
import { BackofficeLayout } from './components/layout/BackofficeLayout';
import { ManagerLayout } from './features/manager/components/ManagerLayout';
import { ProjectLayout } from './features/manager/components/ProjectLayout';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const OwnersPage = lazy(() =>
  import('./features/backoffice/pages/OwnersPage').then((m) => ({ default: m.OwnersPage }))
);
const CompaniesPage = lazy(() =>
  import('./features/backoffice/pages/CompaniesPage').then((m) => ({ default: m.CompaniesPage }))
);
const PasswordResetsPage = lazy(() =>
  import('./features/backoffice/pages/PasswordResetsPage').then((m) => ({
    default: m.PasswordResetsPage,
  }))
);
const ProjectsPage = lazy(() =>
  import('./features/manager/pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);
const BlueprintsPage = lazy(() =>
  import('./features/manager/pages/BlueprintsPage').then((m) => ({ default: m.BlueprintsPage }))
);
const EmployeesPage = lazy(() =>
  import('./features/manager/pages/EmployeesPage').then((m) => ({ default: m.EmployeesPage }))
);
const AutoAssignSettingsPage = lazy(() =>
  import('./features/manager/pages/AutoAssignSettingsPage').then((m) => ({
    default: m.AutoAssignSettingsPage,
  }))
);
const ProjectMembersPage = lazy(() =>
  import('./features/manager/pages/ProjectMembersPage').then((m) => ({
    default: m.ProjectMembersPage,
  }))
);
const ProjectOverviewSettingsPage = lazy(() =>
  import('./features/manager/pages/ProjectOverviewSettingsPage').then((m) => ({
    default: m.ProjectOverviewSettingsPage,
  }))
);
const ProjectTeamsPage = lazy(() =>
  import('./features/manager/pages/ProjectTeamsPage').then((m) => ({
    default: m.ProjectTeamsPage,
  }))
);
const ProjectPermissionsPage = lazy(() =>
  import('./features/manager/pages/ProjectPermissionsPage').then((m) => ({
    default: m.ProjectPermissionsPage,
  }))
);
const ProjectIntegrationsPage = lazy(() =>
  import('./features/manager/pages/ProjectIntegrationsPage').then((m) => ({
    default: m.ProjectIntegrationsPage,
  }))
);
const KanbanBoardPage = lazy(() =>
  import('./features/manager/pages/project/KanbanBoardPage').then((m) => ({
    default: m.KanbanBoardPage,
  }))
);
const AutomationsPage = lazy(() =>
  import('./features/manager/pages/project/AutomationsPage').then((m) => ({
    default: m.AutomationsPage,
  }))
);
const BacklogPage = lazy(() =>
  import('./features/manager/pages/project/BacklogPage').then((m) => ({ default: m.BacklogPage }))
);
const AllTasksPage = lazy(() =>
  import('./features/manager/pages/project/AllTasksPage').then((m) => ({ default: m.AllTasksPage }))
);
const SprintsPage = lazy(() =>
  import('./features/manager/pages/project/SprintsPage').then((m) => ({ default: m.SprintsPage }))
);
const AreaPathsPage = lazy(() =>
  import('./features/manager/pages/project/AreaPathsPage').then((m) => ({
    default: m.AreaPathsPage,
  }))
);
const DependenciesPage = lazy(() =>
  import('./features/manager/pages/project/DependenciesPage').then((m) => ({
    default: m.DependenciesPage,
  }))
);
const PullRequestsPage = lazy(() =>
  import('./features/manager/pages/project/PullRequestsPage').then((m) => ({
    default: m.PullRequestsPage,
  }))
);
const PullRequestReviewPage = lazy(() =>
  import('./features/manager/pages/project/PullRequestReviewPage').then((m) => ({
    default: m.PullRequestReviewPage,
  }))
);
const OrganizationSettingsPage = lazy(() =>
  import('./features/manager/pages/OrganizationSettingsPage').then((m) => ({
    default: m.OrganizationSettingsPage,
  }))
);
const CeremoniesPage = lazy(() =>
  import('./features/manager/pages/project/CeremoniesPage').then((m) => ({
    default: m.CeremoniesPage,
  }))
);
const ReportsPage = lazy(() =>
  import('./features/manager/pages/project/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const PerformancePage = lazy(() =>
  import('./features/manager/pages/project/PerformancePage').then((m) => ({
    default: m.PerformancePage,
  }))
);
const ProjectAuditPage = lazy(() =>
  import('./features/manager/pages/project/ProjectAuditPage').then((m) => ({
    default: m.ProjectAuditPage,
  }))
);
const AuditLogsPage = lazy(() =>
  import('./features/audit/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage }))
);
const InboxPage = lazy(() =>
  import('./features/manager/pages/InboxPage').then((m) => ({ default: m.InboxPage }))
);
const AttendancePage = lazy(() =>
  import('./features/manager/pages/AttendancePage').then((m) => ({ default: m.AttendancePage }))
);
const RequestsPage = lazy(() =>
  import('./features/manager/pages/RequestsPage').then((m) => ({ default: m.RequestsPage }))
);
const AdhocActivitiesPage = lazy(() =>
  import('./features/manager/pages/AdhocActivitiesPage').then((m) => ({
    default: m.AdhocActivitiesPage,
  }))
);
const SupervisorInboxPage = lazy(() =>
  import('./features/manager/pages/SupervisorInboxPage').then((m) => ({
    default: m.SupervisorInboxPage,
  }))
);
const OvertimePage = lazy(() =>
  import('./features/manager/pages/OvertimePage').then((m) => ({
    default: m.OvertimePage,
  }))
);
const CalendarPage = lazy(() =>
  import('./features/manager/pages/CalendarPage').then((m) => ({ default: m.CalendarPage }))
);
const WikiPage = lazy(() =>
  import('./features/manager/pages/project/WikiPage').then((m) => ({ default: m.WikiPage }))
);
const DocumentsPage = lazy(() =>
  import('./features/manager/pages/project/DocumentsPage').then((m) => ({ default: m.DocumentsPage }))
);
const AutopilotPage = lazy(() =>
  import('./features/manager/pages/project/AutopilotPage').then((m) => ({ default: m.AutopilotPage }))
);
const ClientPulsePage = lazy(() =>
  import('./features/manager/pages/project/ClientPulsePage').then((m) => ({ default: m.ClientPulsePage }))
);
const TimesheetPage = lazy(() =>
  import('./features/manager/pages/TimesheetPage').then((m) => ({ default: m.TimesheetPage }))
);
const RoadmapPage = lazy(() =>
  import('./features/manager/pages/project/RoadmapPage').then((m) => ({ default: m.RoadmapPage }))
);
const BudgetPage = lazy(() =>
  import('./features/manager/pages/project/BudgetPage').then((m) => ({ default: m.BudgetPage }))
);

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-canvas text-xs text-secondary">
      <div className="flex items-center gap-2.5">
        <span className="h-4 w-4 rounded-full border-2 border-accent border-t-transparent animate-spin" />
        <span>Cargando módulo...</span>
      </div>
    </div>
  );
}

function ProtectedRoute({
  children,
  allowed,
  redirectTo = '/login',
}: {
  children: React.ReactNode;
  allowed?: AccountType[];
  redirectTo?: string;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas text-secondary">
        Cargando...
      </div>
    );
  }
  if (!user) return <Navigate to={redirectTo} replace />;
  if (user.must_change_password) {
    return <Navigate to="/change-password" replace />;
  }
  if (allowed && !allowed.includes(user.account_type)) {
    return (
      <Navigate
        to={user.account_type === AccountType.SUPER_ADMIN ? '/backoffice/owners' : '/manager/projects'}
        replace
      />
    );
  }
  return <>{children}</>;
}

function AppContent() {
  const { resolvedTheme } = useTheme();

  return (
    <AuthProvider>
      <ConfirmProvider>
        <Toaster richColors position="top-right" theme={resolvedTheme} />
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path={ADMIN_LOGIN_PATH} element={<AdminLoginPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/change-password" element={<ChangePasswordPage />} />
              <Route path="/pulse/:token" element={<ClientPulsePage />} />

              <Route
                path="/backoffice"
                element={
                  <ProtectedRoute allowed={[AccountType.SUPER_ADMIN]} redirectTo={ADMIN_LOGIN_PATH}>
                    <BackofficeLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/backoffice/owners" replace />} />
                <Route path="owners" element={<OwnersPage />} />
                <Route path="companies" element={<CompaniesPage />} />
                <Route path="password-resets" element={<PasswordResetsPage />} />
                <Route path="audit-logs" element={<AuditLogsPage scope="backoffice" />} />
              </Route>

              <Route
                path="/manager"
                element={
                  <ProtectedRoute
                    allowed={[AccountType.OWNER, AccountType.EMPLOYEE]}
                    redirectTo="/login"
                  >
                    <ManagerLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/manager/projects" replace />} />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="blueprints" element={<BlueprintsPage />} />
                <Route path="inbox" element={<InboxPage />} />
                <Route path="attendance" element={<AttendancePage />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="requests" element={<RequestsPage />} />
                <Route path="adhoc-activities" element={<AdhocActivitiesPage />} />
                <Route path="supervisor-inbox" element={<SupervisorInboxPage />} />
                <Route path="overtime" element={<OvertimePage />} />
                <Route path="timesheet" element={<TimesheetPage />} />
                <Route path="employees" element={<EmployeesPage />} />
                <Route path="auto-assign" element={<AutoAssignSettingsPage />} />
                <Route path="settings" element={<OrganizationSettingsPage />} />
                <Route path="projects/:projectId" element={<ProjectLayout />}>
                  <Route index element={<Navigate to="board" replace />} />
                  <Route path="board" element={<KanbanBoardPage />} />
                  <Route path="backlog" element={<BacklogPage />} />
                  <Route path="tasks" element={<AllTasksPage />} />
                  <Route path="sprints" element={<SprintsPage />} />
                  <Route path="wiki" element={<WikiPage />} />
                  <Route path="documents" element={<DocumentsPage />} />
                  <Route path="ceremonies" element={<CeremoniesPage />} />
                  <Route path="area-paths" element={<AreaPathsPage />} />
                  <Route path="dependencies" element={<DependenciesPage />} />
                  <Route path="pull-requests" element={<PullRequestsPage />} />
                  <Route path="pull-requests/:prId" element={<PullRequestReviewPage />} />
                  <Route path="automations" element={<AutomationsPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="roadmap" element={<RoadmapPage />} />
                  <Route path="budget" element={<BudgetPage />} />
                  <Route path="performance" element={<PerformancePage />} />
                  <Route path="autopilot" element={<AutopilotPage />} />
                  <Route path="audit" element={<ProjectAuditPage />} />
                  <Route path="members" element={<ProjectMembersPage />} />
                  <Route path="settings" element={<Navigate to="overview" replace />} />
                  <Route path="settings/overview" element={<ProjectOverviewSettingsPage />} />
                  <Route path="settings/teams" element={<ProjectTeamsPage />} />
                  <Route path="settings/permissions" element={<ProjectPermissionsPage />} />
                  <Route path="settings/integrations" element={<ProjectIntegrationsPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ConfirmProvider>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </ErrorBoundary>
  );
}
