import { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import {
  Bell,
  Building2,
  KeyRound,
  Lock,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';
import { PasswordResetStatus } from '../../constants/enums';
import { TamoEnWorkLogo } from '../auth/TamoEnWorkLogo';
import { ThemeToggle } from '../ui/ThemeToggle';
import { ADMIN_LOGIN_PATH } from '../../pages/auth/AdminLoginPage';

export interface BackofficeCounts {
  ownersTotal: number;
  companiesTotal: number;
  pendingResets: number;
}

export interface BackofficeContextValue {
  counts: BackofficeCounts;
  refreshCounts: () => Promise<void>;
}

export function useBackofficeContext() {
  return useOutletContext<BackofficeContextValue>();
}

function getInitials(name?: string) {
  if (!name) return 'SA';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

export function BackofficeLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [counts, setCounts] = useState<BackofficeCounts>({
    ownersTotal: 0,
    companiesTotal: 0,
    pendingResets: 0,
  });

  const refreshCounts = useCallback(async () => {
    try {
      const [ownersRes, companiesRes, resetsRes] = await Promise.all([
        api.get('/api/backoffice/owners', { params: { page: 1, limit: 1 } }),
        api.get('/api/backoffice/companies', { params: { page: 1, limit: 1 } }),
        api.get('/api/backoffice/password-resets', { params: { page: 1, limit: 100 } }),
      ]);
      const pending = Array.isArray(resetsRes.data?.data)
        ? resetsRes.data.data.filter(
            (r: { status: PasswordResetStatus }) => r.status === PasswordResetStatus.PENDING
          ).length
        : 0;
      setCounts({
        ownersTotal: ownersRes.data?.meta?.total ?? 0,
        companiesTotal: companiesRes.data?.meta?.total ?? 0,
        pendingResets: pending,
      });
    } catch {
      // Silenciar para no duplicar toasts globales
    }
  }, []);

  useEffect(() => {
    refreshCounts();
  }, [refreshCounts]);

  const navItems = [
    {
      to: '/backoffice/owners',
      label: 'Dueños de Empresas',
      icon: Users,
      badge: counts.ownersTotal,
    },
    {
      to: '/backoffice/companies',
      label: 'Empresas',
      icon: Building2,
      badge: counts.companiesTotal,
    },
    {
      to: '/backoffice/password-resets',
      label: 'Solicitudes de Contraseña',
      icon: KeyRound,
      subBadge:
        counts.pendingResets > 0
          ? `${counts.pendingResets} Pendiente${counts.pendingResets === 1 ? '' : 's'}`
          : undefined,
    },
    {
      to: '/backoffice/audit-logs',
      label: 'Logs de Auditoría',
      icon: Shield,
    },
  ];

  const upcomingItems = [
    { label: 'Configuración Global', icon: Settings },
  ];

  async function handleLogout() {
    await logout();
    navigate(ADMIN_LOGIN_PATH, { replace: true });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-surface border-r border-border-default/80">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-border-default/80">
        <Link to="/backoffice/owners" className="flex items-center gap-2.5">
          <TamoEnWorkLogo className="h-6 w-9 shrink-0" />
          <div className="leading-tight">
            <h2 className="text-sm font-bold tracking-tight text-primary">TamoEnWork</h2>
            <p className="text-[11px] text-secondary">BackOffice · SuperAdmin</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1 text-secondary hover:bg-surface-subtle hover:text-primary"
          aria-label="Cerrar menú"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map(({ to, label, icon: Icon, badge, subBadge }) => {
          const active = location.pathname === to;
          return (
            <Link
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={`group relative flex flex-col gap-1.5 rounded-lg px-3 py-2.5 text-[13px] transition ${
                active
                  ? 'bg-accent/15 text-accent font-medium ring-1 ring-inset ring-accent/20'
                  : 'text-secondary hover:bg-surface-subtle/60 hover:text-accent-fg'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent-hover" />
              )}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-accent' : 'text-secondary group-hover:text-primary'
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </div>
                {typeof badge === 'number' && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                      active
                        ? 'bg-accent-hover/20 text-accent'
                        : 'bg-surface-subtle text-secondary'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </div>
              {subBadge && (
                <div className="pl-6">
                  <span className="inline-flex items-center rounded-full border border-warning/35 bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning">
                    {subBadge}
                  </span>
                </div>
              )}
            </Link>
          );
        })}

        <div className="pt-2 space-y-1">
          {upcomingItems.map(({ label, icon: Icon }) => (
            <div
              key={label}
              title="Disponible en Fase 2"
              className="flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-[13px] text-muted cursor-not-allowed select-none"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0 text-muted" />
                <span className="truncate">{label}</span>
              </div>
              <span className="rounded px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider bg-surface-subtle/70 text-muted">
                Fase 2
              </span>
            </div>
          ))}
        </div>
      </nav>

      {/* Bottom security status */}
      <div className="p-4 border-t border-border-default/80">
        <div className="flex items-center gap-2.5 rounded-xl border border-border-default/90 bg-inset px-3 py-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-success/30 bg-success/10 text-success">
            <Lock className="h-3.5 w-3.5" />
          </div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-primary truncate">
              Seguridad de Sesión:
            </p>
            <p className="text-[11px] text-success/90 truncate">
              Activa · JWT HttpOnly
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen flex bg-canvas text-primary">
      {/* Subtle top-right ambient glow */}
      <div
        className="pointer-events-none fixed -top-32 -right-24 h-[460px] w-[460px] rounded-full bg-accent/10 blur-[140px]"
        aria-hidden="true"
      />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-black/70 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        >
          <aside className="w-64 h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border-default/80 bg-surface/90 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-secondary hover:bg-surface-subtle hover:text-primary"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-warning/35 bg-warning/10 px-3 py-1 text-[11px] font-medium tracking-wide text-warning truncate">
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">
                PORTAL RESTRINGIDO · ACCESO SUPERADMIN · JWT VERIFICADO
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            <ThemeToggle />
            <div className="hidden md:flex items-center gap-2 rounded-lg border border-border-default bg-inset px-3 h-9 w-52 text-secondary focus-within:border-accent/60 transition">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <input
                type="text"
                placeholder="Buscar..."
                className="w-full bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && location.pathname !== '/backoffice/owners') {
                    navigate('/backoffice/owners');
                  }
                }}
              />
            </div>

            <div
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-secondary"
              title="Sesión verificada"
            >
              <ShieldCheck className="h-4 w-4 text-secondary" />
            </div>

            <Link
              to="/backoffice/password-resets"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-secondary hover:bg-surface-subtle/80 transition"
              title="Solicitudes de contraseña"
            >
              <Bell className="h-4 w-4" />
              {counts.pendingResets > 0 && (
                <span className="absolute top-1 right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-accent-fg ring-2 ring-surface">
                  {counts.pendingResets}
                </span>
              )}
            </Link>

            <div className="h-6 w-px bg-surface-subtle hidden sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-hover text-xs font-semibold text-accent-fg ring-2 ring-border-default/80">
                {getInitials(user?.full_name)}
              </div>
              <div className="hidden sm:block leading-tight max-w-[190px]">
                <p className="text-xs font-semibold text-primary truncate">
                  {user?.full_name || 'SuperAdmin'}
                </p>
                <p className="text-[11px] text-secondary truncate">
                  SuperAdmin · {user?.email}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="ml-1 rounded-lg p-1.5 text-secondary hover:bg-danger/10 hover:text-danger transition"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto">
          <Outlet context={{ counts, refreshCounts } satisfies BackofficeContextValue} />
        </main>
      </div>
    </div>
  );
}
