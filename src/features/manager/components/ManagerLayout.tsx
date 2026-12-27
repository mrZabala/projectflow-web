import React, { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Activity,
  BarChart3,
  BookOpen,
  Bell,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  CalendarDays,
  CalendarRange,
  Clock,
  DollarSign,
  Folder,
  FolderTree,
  GitBranch,
  GitPullRequest,
  HelpCircle,
  Info,
  Kanban,
  KeyRound,
  LayoutGrid,
  FileText,
  Link2,
  ListChecks,
  ListTodo,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Timer,
  Users,
  X,
  Zap,
  Workflow,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../api/client';
import { AccountType } from '../../../constants/enums';
import { Can } from '../../../components/ui/Can';
import { Modal } from '../../../components/ui/Modal';
import { TamoEnWorkLogo } from '../../../components/auth/TamoEnWorkLogo';
import { slugify } from '../../../utils/slugify';
import { getProcessTemplateConfig } from '../config/processTemplates';
import { CompanyItem, ProjectItem } from '../types';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from '../../../components/ui/ThemeToggle';
import { AttendanceBar } from './AttendanceBar';
import { CommandPalette } from './CommandPalette';

export type WorkspaceSection = 'projects' | 'work-items' | 'pull-requests' | 'favorites';
export type ProjectSubTab = 'boards' | 'members' | 'settings';

export interface ManagerContextValue {
  companies: CompanyItem[];
  activeCompany: CompanyItem | null;
  setActiveCompanyId: (id: string) => void;
  refreshCompanies: () => Promise<void>;
  loadingCompanies: boolean;
  globalSearch: string;
  setGlobalSearch: (val: string) => void;
  activeSection: WorkspaceSection;
  setActiveSection: (section: WorkspaceSection) => void;
  activeProject: ProjectItem | null;
  setActiveProject: (project: ProjectItem | null) => void;
  projectSubTab: ProjectSubTab;
  setProjectSubTab: (tab: ProjectSubTab) => void;
  activeBlocks: number;
  refreshActiveBlocks: () => Promise<void>;
}

export function useManagerContext() {
  return useOutletContext<ManagerContextValue>();
}

const ACTIVE_COMPANY_KEY = 'pf_active_company_id';
const SIDEBAR_COLLAPSED_KEY = 'pf_sidebar_collapsed';

function getInitials(name?: string) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

export function ManagerLayout() {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [activeCompanyId, setActiveCompanyIdState] = useState<string>(
    () => localStorage.getItem(ACTIVE_COMPANY_KEY) || ''
  );
  const [collapsed, setCollapsed] = useState<boolean>(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true'
  );
  const [loadingCompanies, setLoadingCompanies] = useState(true);
  const [globalSearch, setGlobalSearch] = useState('');
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('projects');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [projectSubTab, setProjectSubTab] = useState<ProjectSubTab>('members');
  const [activeBlocks, setActiveBlocks] = useState<number>(0);
  const [autopilotRiskCount, setAutopilotRiskCount] = useState(0);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [supervisorPendingCount, setSupervisorPendingCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [currentProjectPermissions, setCurrentProjectPermissions] = useState<Record<string, boolean>>({});

  // New company modal
  const [newOrgOpen, setNewOrgOpen] = useState(false);
  const [orgForm, setOrgForm] = useState({ name: '', slug: '', email_domain: '', description: '' });
  const [orgSlugTouched, setOrgSlugTouched] = useState(false);
  const [creatingOrg, setCreatingOrg] = useState(false);

  // Settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState({ name: '', description: '', email_domain: '' });
  const [savingSettings, setSavingSettings] = useState(false);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      return next;
    });
  }

  const setActiveCompanyId = useCallback(
    (id: string) => {
      setActiveCompanyIdState(id);
      localStorage.setItem(ACTIVE_COMPANY_KEY, id);
      if (location.pathname.includes('/manager/projects/')) {
        setActiveProject(null);
        navigate('/manager/projects');
      }
    },
    [location.pathname, navigate]
  );

  const refreshCompanies = useCallback(async () => {
    setLoadingCompanies(true);
    try {
      const { data } = await api.get('/api/companies');
      const list: CompanyItem[] = data.data || [];
      setCompanies(list);
      setActiveCompanyIdState((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        const firstId = list[0]?.id || '';
        if (firstId) localStorage.setItem(ACTIVE_COMPANY_KEY, firstId);
        return firstId;
      });
    } finally {
      setLoadingCompanies(false);
    }
  }, []);

  useEffect(() => {
    refreshCompanies();
  }, [refreshCompanies]);

  const projectMatch = location.pathname.match(/^\/manager\/projects\/([^/]+)/);
  const currentProjectId = projectMatch?.[1] || null;
  const isInProjectDetail = !!currentProjectId;
  const projectSettingsMatch = location.pathname.match(/^\/manager\/projects\/([^/]+)\/settings/);
  const settingsProjectId = projectSettingsMatch?.[1] || null;
  const isEmployeesRoute = location.pathname === '/manager/employees';
  const isAttendanceRoute = location.pathname === '/manager/attendance';
  const isCalendarRoute = location.pathname === '/manager/calendar';
  const isRequestsRoute = location.pathname === '/manager/requests';
  const isAdhocRoute = location.pathname === '/manager/adhoc-activities';
  const isSupervisorInboxRoute = location.pathname === '/manager/supervisor-inbox';
  const isOvertimeRoute = location.pathname === '/manager/overtime';
  const canOpenSupervisorInbox =
    user?.account_type === AccountType.OWNER ||
    hasPermission('supervisor.approve_requests') ||
    hasPermission('approvals.manage');
  const isAutoAssignRoute = location.pathname === '/manager/auto-assign';
  const isOrgSettingsRoute = location.pathname === '/manager/settings';
  const isProjectsRoot = location.pathname === '/manager/projects';

  useEffect(() => {
    if (!isInProjectDetail) {
      setActiveProject(null);
    }
  }, [isInProjectDetail]);

  const activeCompany = companies.find((c) => c.id === activeCompanyId) || companies[0] || null;

  useEffect(() => {
    if (!activeCompany || !canOpenSupervisorInbox) {
      setSupervisorPendingCount(0);
      return;
    }
    const controller = new AbortController();
    api.get(`/api/companies/${activeCompany.id}/supervisor/inbox`, {
      params: { page: 1, limit: 1, status: 'PENDING', type: 'ALL' },
      signal: controller.signal,
    }).then(({ data }) => {
      const counts = data.counts || {};
      setSupervisorPendingCount(
        Number(counts.adhoc_pending || 0) +
        Number(counts.requests_pending || 0) +
        Number(counts.overtime_pending || 0)
      );
    }).catch(() => {
      if (!controller.signal.aborted) setSupervisorPendingCount(0);
    });
    return () => controller.abort();
  }, [activeCompany, canOpenSupervisorInbox]);

  useEffect(() => {
    if (!activeCompany?.id || !currentProjectId) {
      setCurrentProjectPermissions({});
      return;
    }
    let cancelled = false;
    api
      .get(`/api/companies/${activeCompany.id}/projects/${currentProjectId}/my-permissions`)
      .then(({ data }) => {
        if (!cancelled) setCurrentProjectPermissions(data.data || {});
      })
      .catch(() => {
        if (!cancelled) setCurrentProjectPermissions({});
      });
    return () => {
      cancelled = true;
    };
  }, [activeCompany?.id, currentProjectId]);

  const refreshActiveBlocks = useCallback(async () => {
    if (!activeCompany?.id || !currentProjectId) {
      setActiveBlocks(0);
      return;
    }
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${currentProjectId}/dependencies`
      );
      setActiveBlocks(Number(data?.summary?.active_blocks || 0));
    } catch {
      setActiveBlocks(0);
    }
  }, [activeCompany?.id, currentProjectId]);

  useEffect(() => {
    refreshActiveBlocks();
  }, [refreshActiveBlocks]);

  useEffect(() => {
    if (!activeCompany?.id || !currentProjectId) {
      setAutopilotRiskCount(0);
      return;
    }
    let cancelled = false;
    api
      .get(`/api/companies/${activeCompany.id}/projects/${currentProjectId}/autopilot/risk-report`)
      .then(({ data }) => {
        if (!cancelled) setAutopilotRiskCount(data.at_risk_items?.length || 0);
      })
      .catch(() => {
        if (!cancelled) setAutopilotRiskCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCompany?.id, currentProjectId]);

  useEffect(() => {
    if (!activeCompany?.id) {
      setUnreadNotificationCount(0);
      return;
    }
    let cancelled = false;
    const refreshUnreadCount = () =>
      api
        .get(`/api/companies/${activeCompany.id}/notifications`, {
          params: { unread_only: 'true', page: 1, limit: 1 },
        })
        .then(({ data }) => {
          if (!cancelled) setUnreadNotificationCount(Number(data.unread_count || 0));
        })
        .catch(() => {
          if (!cancelled) setUnreadNotificationCount(0);
        });
    void refreshUnreadCount();
    const interval = window.setInterval(refreshUnreadCount, 30000);
    window.addEventListener('focus', refreshUnreadCount);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshUnreadCount);
    };
  }, [activeCompany?.id]);
  const isOwner = user?.account_type === AccountType.OWNER;
  const canCreateCompany =
    isOwner && (user?.max_companies === undefined || companies.length < user.max_companies);

  function openNewOrgModal() {
    setOrgForm({ name: '', slug: '', email_domain: '', description: '' });
    setOrgSlugTouched(false);
    setNewOrgOpen(true);
    setMobileOpen(false);
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    setCreatingOrg(true);
    try {
      const { data } = await api.post('/api/companies', {
        name: orgForm.name.trim(),
        slug: orgForm.slug.trim() || slugify(orgForm.name),
        email_domain: orgForm.email_domain.trim(),
        description: orgForm.description.trim() || undefined,
      });
      toast.success('Organización creada correctamente.');
      setNewOrgOpen(false);
      await refreshCompanies();
      if (data.data?.id) setActiveCompanyId(data.data.id);
    } catch {
      // Interceptor muestra Toast
    } finally {
      setCreatingOrg(false);
    }
  }

  function openSettingsModal() {
    if (!activeCompany) return;
    setSettingsForm({
      name: activeCompany.name,
      description: activeCompany.description || '',
      email_domain: activeCompany.email_domain,
    });
    setSettingsOpen(true);
    setMobileOpen(false);
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany) return;
    setSavingSettings(true);
    try {
      await api.patch(`/api/companies/${activeCompany.id}`, {
        name: settingsForm.name.trim(),
        description: settingsForm.description.trim() || null,
        email_domain: settingsForm.email_domain.trim(),
      });
      toast.success('Organización actualizada correctamente.');
      setSettingsOpen(false);
      await refreshCompanies();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleLogout() {
    localStorage.removeItem(ACTIVE_COMPANY_KEY);
    await logout();
    navigate('/login', { replace: true });
  }

  function renderSidebar(isCollapsed: boolean) {
    if (settingsProjectId && !isCollapsed) {
      const settingsLinks = [
        { label: 'Overview', icon: Info, to: `/manager/projects/${settingsProjectId}/settings/overview` },
        { label: 'Teams', icon: Users, to: `/manager/projects/${settingsProjectId}/settings/teams` },
        { label: 'Permissions', icon: KeyRound, to: `/manager/projects/${settingsProjectId}/settings/permissions` },
        { label: 'Repositorios e Integraciones', icon: GitBranch, to: `/manager/projects/${settingsProjectId}/settings/integrations` },
      ];
      return (
        <div className="flex h-full flex-col bg-surface-subtle border-r border-border-default">
          <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between px-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Configuración del proyecto
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="lg:hidden rounded p-0.5 text-secondary hover:text-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-0.5">
                {settingsLinks.map(({ label, icon: Icon, to }) => {
                  const active = location.pathname === to;
                  return (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setMobileOpen(false)}
                      className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition ${
                        active
                          ? 'bg-surface-subtle text-primary font-medium'
                          : 'text-secondary hover:bg-surface hover:text-primary'
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent" />
                      )}
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-accent' : 'text-muted'}`} />
                      <span>{label}</span>
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate(`/manager/projects/${settingsProjectId}/board`);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-secondary hover:bg-surface hover:text-primary transition"
                >
                  <LayoutGrid className="h-4 w-4 shrink-0 text-muted" />
                  <span>Boards</span>
                </button>
              </div>
            </div>

            <div>
              <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                Boards
              </p>
              <div className="space-y-0.5 text-[13px]">
                {[
                  {
                    label: 'Configuración del proyecto',
                    icon: Settings,
                    to: `/manager/projects/${settingsProjectId}/settings/overview`,
                  },
                  {
                    label: 'Configuración del equipo',
                    icon: Users,
                    to: `/manager/projects/${settingsProjectId}/settings/teams`,
                  },
                ].map(({ label, icon: Icon, to }) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-secondary hover:bg-surface hover:text-primary transition"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted" />
                    <span>{label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-border-default p-3 space-y-2.5">
            <div className="flex items-center gap-2.5 px-2">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-hover text-[11px] font-semibold text-accent-fg">
                {getInitials(user?.full_name)}
              </div>
              <span className="text-xs text-primary truncate">{user?.full_name}</span>
            </div>
            <Link
              to={`/manager/projects/${settingsProjectId}/board`}
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-secondary hover:bg-surface hover:text-primary transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Volver al proyecto</span>
            </Link>
          </div>
        </div>
      );
    }

    if (currentProjectId && !settingsProjectId) {
      const tpl = getProcessTemplateConfig(activeProject?.process_template);
      const TplIcon = tpl.icon;
      const simpleMode = activeProject?.methodology === 'SIMPLE';
      const hasSprints = tpl.hasSprints && !simpleMode;
      const projectLinks: { label: string; icon: React.ComponentType<{ className?: string }>; to: string; badge?: number }[] = [
        { label: simpleMode ? 'Tablero' : hasSprints ? 'Sprint Board' : tpl.boardNavLabel, icon: Kanban, to: `/manager/projects/${currentProjectId}/board` },
        ...(!simpleMode
          ? [{ label: hasSprints ? 'Product Backlog' : tpl.backlogNavLabel, icon: ListTodo, to: `/manager/projects/${currentProjectId}/backlog` }]
          : []),
        { label: 'Todas las tareas', icon: ListTodo, to: `/manager/projects/${currentProjectId}/tasks` },
        { label: 'Wiki', icon: BookOpen, to: `/manager/projects/${currentProjectId}/wiki` },
        { label: 'Documentos', icon: FileText, to: `/manager/projects/${currentProjectId}/documents` },
        ...(hasSprints
          ? [{ label: tpl.sprintsNavLabel, icon: Timer, to: `/manager/projects/${currentProjectId}/sprints` }]
          : []),
        ...((activeProject?.methodology || 'SCRUM') !== 'SIMPLE'
          ? [{ label: 'Ceremonias', icon: CalendarDays, to: `/manager/projects/${currentProjectId}/ceremonies` }]
          : []),
        { label: 'Area Paths', icon: FolderTree, to: `/manager/projects/${currentProjectId}/area-paths` },
        {
          label: 'Dependencias',
          icon: Link2,
          to: `/manager/projects/${currentProjectId}/dependencies`,
          badge: activeBlocks > 0 ? activeBlocks : undefined,
        },
        { label: 'Pull Requests', icon: GitPullRequest, to: `/manager/projects/${currentProjectId}/pull-requests` },
        { label: 'Automatizaciones', icon: Workflow, to: `/manager/projects/${currentProjectId}/automations` },
        { label: 'Reportes', icon: BarChart3, to: `/manager/projects/${currentProjectId}/reports` },
        { label: 'Roadmap / Gantt', icon: CalendarRange, to: `/manager/projects/${currentProjectId}/roadmap` },
        { label: 'Presupuesto', icon: DollarSign, to: `/manager/projects/${currentProjectId}/budget` },
        { label: 'Rendimiento', icon: BarChart3, to: `/manager/projects/${currentProjectId}/performance` },
        {
          label: 'Autopilot',
          icon: Zap,
          to: `/manager/projects/${currentProjectId}/autopilot`,
          badge: autopilotRiskCount || undefined,
        },
        { label: 'Auditoría', icon: ShieldCheck, to: `/manager/projects/${currentProjectId}/audit` },
        { label: 'Miembros', icon: Users, to: `/manager/projects/${currentProjectId}/members` },
        { label: 'Configuración', icon: Settings, to: `/manager/projects/${currentProjectId}/settings/overview` },
      ];
      return (
        <div className="flex h-full flex-col bg-surface-subtle border-r border-border-default transition-all duration-200">
          <div className={`border-b border-border-default ${isCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-3'}`}>
            {isCollapsed ? (
              <span
                title={activeProject?.name || 'Proyecto'}
                className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-warning to-danger text-xs font-bold text-accent-fg uppercase"
              >
                {activeProject?.name?.[0] || 'P'}
              </span>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-surface border border-border-default px-2.5 py-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-warning to-danger text-xs font-bold text-accent-fg uppercase">
                    {activeProject?.name?.[0] || 'P'}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <p className="text-xs font-semibold text-primary truncate">
                      {activeProject?.name || 'Proyecto'}
                    </p>
                    <p className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium ${tpl.accentText}`}>
                      <TplIcon className="h-2.5 w-2.5" />
                      <span>{tpl.name}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="lg:hidden rounded p-0.5 text-secondary hover:text-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <nav className={`flex-1 overflow-y-auto space-y-1 ${isCollapsed ? 'p-2 flex flex-col items-center' : 'p-3'}`}>
            {projectLinks.map(({ label, icon: Icon, to, badge }) => {
              const active = location.pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  title={badge ? `${label} (${badge})` : label}
                  onClick={() => setMobileOpen(false)}
                  className={`relative flex items-center rounded-md border-l-2 text-[13px] transition ${
                    isCollapsed ? 'h-9 w-9 justify-center' : 'w-full justify-between gap-2 px-3 py-2'
                  } ${
                    active
                      ? 'border-l-accent bg-surface-subtle text-primary font-medium'
                      : 'border-l-transparent text-secondary hover:bg-surface hover:text-primary'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-accent' : 'text-muted'}`} />
                    {!isCollapsed && <span className="truncate">{label}</span>}
                  </span>
                  {badge !== undefined && badge > 0 && (
                    isCollapsed ? (
                      <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-warning" />
                    ) : (
                      <span className="shrink-0 rounded-full border border-warning/35 bg-warning/15 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-warning tabular-nums">
                        {badge}
                      </span>
                    )
                  )}
                </Link>
              );
            })}
          </nav>

          <div className={`border-t border-border-default ${isCollapsed ? 'p-2 flex flex-col items-center gap-1.5' : 'p-3 space-y-2'}`}>
            <Link
              to="/manager/projects"
              title="Volver a proyectos"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center rounded-lg text-xs text-secondary hover:bg-surface hover:text-primary transition ${
                isCollapsed ? 'h-9 w-9 justify-center' : 'gap-2 px-2.5 py-1.5'
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {!isCollapsed && <span>Volver a proyectos</span>}
            </Link>
            <button
              type="button"
              onClick={toggleCollapsed}
              title={isCollapsed ? 'Expandir menú' : 'Colapsar menú'}
              className={`hidden lg:flex items-center rounded-lg text-xs text-muted hover:bg-surface hover:text-primary transition ${
                isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2 px-2.5 py-1.5'
              }`}
            >
              {isCollapsed ? (
                <ChevronsRight className="h-3.5 w-3.5" />
              ) : (
                <>
                  <ChevronsLeft className="h-3.5 w-3.5" />
                  <span>Colapsar menú</span>
                </>
              )}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-full flex-col bg-surface-subtle border-r border-border-default transition-all duration-200">
        {/* Top organization / collapse section */}
        <div className={`border-b border-border-default ${isCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-3 space-y-2'}`}>
          {!isCollapsed ? (
            <>
              <div className="flex items-center justify-between gap-2">
                {companies.length > 1 ? (
                  <div className="relative flex-1 min-w-0">
                    <select
                      value={activeCompany?.id || ''}
                      onChange={(e) => setActiveCompanyId(e.target.value)}
                      aria-label="Cambiar empresa activa"
                      className="h-9 w-full appearance-none rounded-lg border border-border-default bg-surface pl-3 pr-7 text-xs font-medium text-primary focus:border-accent focus:outline-none cursor-pointer truncate"
                    >
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-secondary" />
                  </div>
                ) : (
                  <div className="flex flex-1 min-w-0 items-center gap-2.5 rounded-lg bg-surface border border-border-default px-2.5 py-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-subtle text-[11px] font-semibold text-primary uppercase">
                      {activeCompany?.name?.[0] || 'P'}
                    </span>
                    <span className="text-xs font-medium text-primary truncate">
                      {activeCompany?.name || 'Sin organización'}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="lg:hidden rounded p-1 text-secondary hover:text-primary"
                  aria-label="Cerrar menú"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {canCreateCompany && (
                <button
                  type="button"
                  onClick={openNewOrgModal}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-secondary hover:bg-surface hover:text-primary transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Nueva organización</span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expandir menú"
              aria-label="Expandir menú"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-secondary hover:bg-surface hover:text-primary transition"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className={`flex-1 overflow-y-auto space-y-1 ${isCollapsed ? 'p-2 flex flex-col items-center' : 'p-3'}`}>
          {/* Proyectos */}
          <button
            type="button"
            title="Proyectos"
            onClick={() => {
              setActiveSection('projects');
              setMobileOpen(false);
              navigate('/manager/projects');
            }}
            className={`flex items-center rounded-lg text-[13px] transition ${
              isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            } ${
              (isProjectsRoot && activeSection === 'projects') || isInProjectDetail
                ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
            }`}
          >
            <Folder
              className={`h-4 w-4 shrink-0 ${
                (isProjectsRoot && activeSection === 'projects') || isInProjectDetail
                  ? 'text-accent'
                  : 'text-muted'
              }`}
            />
            {!isCollapsed && <span className="truncate">Proyectos</span>}
          </button>

          {/* Empleados / Usuarios */}
          <Can permission="employee.manage">
            <Link
              to="/manager/employees"
              title="Empleados / Usuarios"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center rounded-lg text-[13px] transition ${
                isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
              } ${
                isEmployeesRoute
                  ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                  : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
              }`}
            >
              <Users
                className={`h-4 w-4 shrink-0 ${
                  isEmployeesRoute ? 'text-accent' : 'text-muted'
                }`}
              />
              {!isCollapsed && <span className="truncate">Empleados / Usuarios</span>}
            </Link>
          </Can>

          <Can anyPermissions={['company.edit', 'employee.manage']}>
            <Link
              to="/manager/settings"
              title="Configuración de la organización"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center rounded-lg text-[13px] transition ${
                isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
              } ${
                isOrgSettingsRoute
                  ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                  : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
              }`}
            >
              <Settings
                className={`h-4 w-4 shrink-0 ${isOrgSettingsRoute ? 'text-accent' : 'text-muted'}`}
              />
              {!isCollapsed && <span className="truncate">Configuración</span>}
            </Link>
          </Can>

          <Link
            to="/manager/calendar"
            title="Calendario"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center rounded-lg text-[13px] transition ${
              isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            } ${
              isCalendarRoute
                ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
            }`}
          >
            <CalendarDays className={`h-4 w-4 shrink-0 ${isCalendarRoute ? 'text-accent' : 'text-muted'}`} />
            {!isCollapsed && <span className="truncate">Calendario</span>}
          </Link>

          <Link
            to="/manager/attendance"
            title="Asistencia y capacidad"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center rounded-lg text-[13px] transition ${
              isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            } ${
              isAttendanceRoute
                ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
            }`}
          >
            <CalendarDays className={`h-4 w-4 shrink-0 ${isAttendanceRoute ? 'text-accent' : 'text-muted'}`} />
            {!isCollapsed && <span className="truncate">Asistencia y capacidad</span>}
          </Link>

          <Link
            to="/manager/requests"
            title="Solicitudes"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center rounded-lg text-[13px] transition ${
              isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            } ${
              isRequestsRoute
                ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
            }`}
          >
            <ClipboardList className={`h-4 w-4 shrink-0 ${isRequestsRoute ? 'text-accent' : 'text-muted'}`} />
            {!isCollapsed && <span className="truncate">Solicitudes</span>}
          </Link>

          <Link
            to="/manager/adhoc-activities"
            title="Fuera de Tarea"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center rounded-lg text-[13px] transition ${
              isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            } ${
              isAdhocRoute
                ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
            }`}
          >
            <Activity className={`h-4 w-4 shrink-0 ${isAdhocRoute ? 'text-accent' : 'text-muted'}`} />
            {!isCollapsed && <span className="truncate">Fuera de Tarea</span>}
          </Link>

          {canOpenSupervisorInbox && (
            <Link
              to="/manager/supervisor-inbox"
              title="Bandeja de Supervisión"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center rounded-lg text-[13px] transition ${
                isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
              } ${
                isSupervisorInboxRoute
                  ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                  : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
              }`}
            >
              <ShieldCheck className={`h-4 w-4 shrink-0 ${isSupervisorInboxRoute ? 'text-accent' : 'text-muted'}`} />
              {!isCollapsed && <span className="flex min-w-0 flex-1 items-center justify-between gap-2"><span className="truncate">Bandeja Supervisor</span>{supervisorPendingCount > 0 && <span className="rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning">{supervisorPendingCount > 99 ? '99+' : supervisorPendingCount}</span>}</span>}
            </Link>
          )}

          <Link
            to="/manager/overtime"
            title="Horas Extras"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center rounded-lg text-[13px] transition ${
              isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            } ${
              isOvertimeRoute
                ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
            }`}
          >
            <Timer className={`h-4 w-4 shrink-0 ${isOvertimeRoute ? 'text-accent' : 'text-muted'}`} />
            {!isCollapsed && <span className="truncate">Horas Extras</span>}
          </Link>

          <Link
            to="/manager/timesheet"
            title="Timesheet / Horas"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center rounded-lg text-[13px] transition ${
              isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            } ${
              location.pathname === '/manager/timesheet'
                ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
            }`}
          >
            <Clock className={`h-4 w-4 shrink-0 ${location.pathname === '/manager/timesheet' ? 'text-accent' : 'text-muted'}`} />
            {!isCollapsed && <span className="truncate">Timesheet</span>}
          </Link>

          {/* Auto-Asignación por Capacidad */}
          <Link
            to="/manager/auto-assign"
            title="Smart Auto-Assign"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center rounded-lg text-[13px] transition ${
              isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-2'
            } ${
              isAutoAssignRoute
                ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
            }`}
          >
            <Zap
              className={`h-4 w-4 shrink-0 ${
                isAutoAssignRoute ? 'text-accent' : 'text-muted'
              }`}
            />
            {!isCollapsed && <span className="truncate">Smart Auto-Assign</span>}
          </Link>

          {/* Secondary workspace links */}
          {(
            [
              { id: 'work-items', label: 'Mi Día / Inbox', icon: ClipboardList },
              { id: 'pull-requests', label: 'Mis Pull Requests', icon: GitPullRequest },
              { id: 'favorites', label: 'Mis Favoritos', icon: Star },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active =
              (isProjectsRoot && activeSection === id) ||
              (id === 'work-items' && location.pathname === '/manager/inbox');
            return (
              <button
                key={id}
                type="button"
                title={label}
                onClick={() => {
                  setActiveSection(id);
                  setMobileOpen(false);
                  navigate(id === 'work-items' ? '/manager/inbox' : '/manager/projects');
                }}
                className={`flex items-center rounded-lg text-[13px] transition ${
                  isCollapsed ? 'h-9 w-9 justify-center' : 'w-full justify-between gap-2 px-3 py-2'
                } ${
                  active
                    ? 'bg-surface-subtle text-primary font-medium border border-border-default'
                    : 'text-secondary hover:bg-surface hover:text-primary border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-accent' : 'text-muted'}`} />
                  {!isCollapsed && <span className="truncate">{label}</span>}
                </span>
                {!isCollapsed && id === 'work-items' && unreadNotificationCount > 0 && (
                  <span className="rounded-full bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-accent-fg">
                    {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom org settings & collapse button */}
        <div
          className={`border-t border-border-default ${
            isCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-3 space-y-2'
          }`}
        >

          <button
            type="button"
            onClick={toggleCollapsed}
            title={isCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
            className={`hidden lg:flex items-center rounded-lg text-xs text-secondary hover:bg-surface hover:text-primary transition ${
              isCollapsed ? 'h-9 w-9 justify-center' : 'w-full gap-2.5 px-3 py-1.5'
            }`}
          >
            {isCollapsed ? (
              <ChevronsRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronsLeft className="h-4 w-4" />
                <span>Colapsar menú</span>
              </>
            )}
          </button>

          {!isCollapsed && (
            <p className="px-3 text-[11px] text-muted truncate">
              {activeCompany?.name || 'TamoEnWork'} · Licencia{' '}
              {user?.access_level === 'STAKEHOLDER' ? 'Stakeholder' : 'Basic'}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-primary">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border-subtle bg-inset px-4">
        {/* Left: menu + brand + company selector */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden rounded-lg p-1.5 text-secondary hover:bg-surface-subtle hover:text-primary"
            aria-label="Abrir menú"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link to="/manager/projects" className="flex items-center gap-2 shrink-0">
            <TamoEnWorkLogo className="h-5 w-7" />
            <span className="text-sm font-bold tracking-tight text-primary">TamoEnWork</span>
          </Link>

          <span className="hidden sm:block h-5 w-px bg-surface-subtle" />

          {companies.length > 1 ? (
            <div className="relative hidden sm:flex items-center">
              <select
                value={activeCompany?.id || ''}
                onChange={(e) => setActiveCompanyId(e.target.value)}
                aria-label="Seleccionar empresa activa"
                className="h-8 appearance-none rounded-lg border border-border-default bg-canvas pl-3 pr-8 text-xs font-medium text-primary hover:border-border-default focus:border-accent focus:outline-none transition cursor-pointer"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-secondary" />
            </div>
          ) : activeCompany ? (
            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-border-default bg-canvas px-2.5 h-8 text-xs font-medium text-primary">
              <span className="flex h-4 w-4 items-center justify-center rounded bg-surface-subtle text-[11px] font-semibold uppercase">
                {activeCompany.name[0]}
              </span>
              <span className="truncate max-w-[160px]">{activeCompany.name}</span>
            </div>
          ) : null}
        </div>

        {/* Center: global search */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('open-command-palette'))}
          className="hidden md:flex flex-1 max-w-md items-center gap-2 rounded-lg border border-border-default bg-canvas px-3 h-9 text-secondary hover:border-accent transition"
          aria-label="Abrir búsqueda global"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1 text-left text-xs text-muted">Buscar proyectos, tareas, Wiki, PR...</span>
          <kbd className="rounded border border-border-default px-1.5 py-0.5 text-[10px] text-muted">Ctrl K</kbd>
        </button>

        {/* Right: icons + user */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {activeCompany ? <AttendanceBar companyId={activeCompany.id} /> : null}
          <div className="hidden xl:flex items-center gap-1 text-secondary">
            <button
              type="button"
              onClick={() => {
                setActiveSection('work-items');
                navigate('/manager/inbox');
              }}
              className="rounded-lg p-1.5 hover:bg-surface-subtle hover:text-primary transition"
              title="Mi Día / Inbox"
            >
              <ListChecks className="h-4 w-4" />
            </button>
            <span className="rounded-lg p-1.5 text-muted" title="Seguridad activa">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="rounded-lg p-1.5 text-muted" title="Ayuda">
              <HelpCircle className="h-4 w-4" />
            </span>
            <ThemeToggle />
            {activeCompany ? <NotificationBell companyId={activeCompany.id} /> : null}
          </div>

          <div className="flex items-center gap-2.5 pl-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-hover text-xs font-semibold text-accent-fg ring-1 ring-border-default">
              {getInitials(user?.full_name)}
            </div>
            <div className="hidden sm:block leading-tight max-w-[170px]">
              <p className="text-xs font-medium text-primary truncate">{user?.full_name}</p>
              <p className="text-[11px] text-secondary truncate">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-secondary hover:bg-danger/10 hover:text-danger transition"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden lg:block shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] transition-all duration-200 ${
            collapsed ? 'w-14' : 'w-60'
          }`}
        >
          {renderSidebar(collapsed)}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 flex lg:hidden bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          >
            <aside className="w-64 h-full" onClick={(e) => e.stopPropagation()}>
              {renderSidebar(false)}
            </aside>
          </div>
        )}

        {/* Main workspace */}
        <main className="flex-1 overflow-auto min-w-0">
          <Outlet
            context={
              {
                companies,
                activeCompany,
                setActiveCompanyId,
                refreshCompanies,
                loadingCompanies,
                globalSearch,
                setGlobalSearch,
                activeSection,
                setActiveSection,
                activeProject,
                setActiveProject,
                projectSubTab,
                setProjectSubTab,
                activeBlocks,
                refreshActiveBlocks,
              } satisfies ManagerContextValue
            }
          />
        </main>
      </div>

      <CommandPalette
        companyId={activeCompany?.id || null}
        projectId={currentProjectId}
        canCreateTask={user?.account_type === AccountType.OWNER || !!currentProjectPermissions['workitem.create'] || hasPermission('workitem.create')}
        canEditProject={user?.account_type === AccountType.OWNER || !!currentProjectPermissions['project.edit'] || hasPermission('project.edit')}
        initialQuery={globalSearch}
      />

      {/* Modal: Nueva organización */}
      <Modal
        open={newOrgOpen}
        title="Nueva organización"
        subtitle="Crea una nueva empresa dentro de tu cuota disponible."
        maxWidthClass="max-w-[420px]"
        onClose={() => setNewOrgOpen(false)}
      >
        <form onSubmit={handleCreateOrg} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">
              Nombre de la empresa
            </label>
            <input
              required
              minLength={2}
              value={orgForm.name}
              onChange={(e) => {
                const name = e.target.value;
                setOrgForm((prev) => ({
                  ...prev,
                  name,
                  slug: orgSlugTouched ? prev.slug : slugify(name),
                }));
              }}
              placeholder="CuadreEnv SRL"
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">
              Slug para empleados
            </label>
            <input
              required
              minLength={2}
              pattern="[a-z0-9-]+"
              value={orgForm.slug}
              onChange={(e) => {
                setOrgSlugTouched(true);
                setOrgForm((prev) => ({
                  ...prev,
                  slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                }));
              }}
              placeholder="cuadreenv"
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm font-mono text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-muted">
              Los empleados usarán este slug en /login.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">
              Dominio institucional
            </label>
            <input
              required
              value={orgForm.email_domain}
              onChange={(e) => setOrgForm((prev) => ({ ...prev, email_domain: e.target.value }))}
              placeholder="cuadreenv.app"
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">
              Descripción <span className="text-muted font-normal">(opcional)</span>
            </label>
            <input
              value={orgForm.description}
              onChange={(e) => setOrgForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Organización y proyectos de logística"
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border-default">
            <button
              type="button"
              onClick={() => setNewOrgOpen(false)}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creatingOrg}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {creatingOrg ? 'Creando...' : 'Crear organización'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Ajustes de Organización */}
      <Modal
        open={settingsOpen}
        title="Ajustes de Organización"
        subtitle={activeCompany ? `Slug: ${activeCompany.slug}` : undefined}
        maxWidthClass="max-w-[420px]"
        onClose={() => setSettingsOpen(false)}
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">Nombre</label>
            <input
              required
              minLength={2}
              value={settingsForm.name}
              onChange={(e) => setSettingsForm((prev) => ({ ...prev, name: e.target.value }))}
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">
              Dominio institucional
            </label>
            <input
              required
              value={settingsForm.email_domain}
              onChange={(e) =>
                setSettingsForm((prev) => ({ ...prev, email_domain: e.target.value }))
              }
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">Descripción</label>
            <textarea
              rows={2}
              value={settingsForm.description}
              onChange={(e) =>
                setSettingsForm((prev) => ({ ...prev, description: e.target.value }))
              }
              className="w-full rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary focus:border-accent focus:outline-none resize-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border-default">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {savingSettings ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
