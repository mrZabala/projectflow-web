import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Search } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { AuditSeverity } from '../../constants/enums';
import { Pagination, PaginationMeta } from '../../components/ui/Pagination';
import {
  AuditDetailDrawer,
  AuditLogItem,
  getSeverityBadgeClass,
} from './AuditDetailDrawer';

interface AuditLogsPageProps {
  scope: 'backoffice' | 'company' | 'project';
  companyId?: string;
  projectId?: string;
  companyName?: string;
  projectName?: string;
  embedded?: boolean;
}

const ACTION_OPTIONS = [
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'OWNER_CREATED',
  'OWNER_DISABLED',
  'OWNER_ENABLED',
  'COMPANY_CREATED',
  'PASSWORD_RESET_RESOLVED',
  'PROJECT_PERMISSION_UPDATED',
  'PROJECT_ADMIN_ADDED',
  'MEMBER_ROLE_CHANGED',
  'TEAM_CREATED',
  'WORK_ITEM_CREATED',
  'WORK_ITEM_STATE_CHANGED',
  'WORK_ITEM_FORCE_UNBLOCKED',
  'DEPENDENCY_CREATED',
  'DEPENDENCY_REMOVED',
  'BACKLOG_IMPORTED',
  'SPRINT_STARTED',
  'SPRINT_COMPLETED',
  'AUTO_ASSIGN_SETTINGS_UPDATED',
  'AUTO_ASSIGN_EXECUTED',
];

const ENTITY_OPTIONS = [
  'USER',
  'COMPANY',
  'PROJECT',
  'WORK_ITEM',
  'ROLE_PERMISSION',
  'DEPENDENCY',
  'TEAM',
  'BACKLOG',
  'SPRINT',
];

function formatRelative(iso: string) {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `Hace ${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Hace ${hrs} hora${hrs === 1 ? '' : 's'}`;
  const days = Math.floor(hrs / 24);
  return `Hace ${days} día${days === 1 ? '' : 's'}`;
}

function getInitials(name?: string | null, role?: string) {
  if (role === 'SYSTEM') return 'SY';
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

function dateOffsetIso(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function AuditLogsPage({
  scope,
  companyId,
  projectId: propProjectId,
  companyName,
  projectName,
  embedded = false,
}: AuditLogsPageProps) {
  const params = useParams<{ projectId?: string }>();
  const resolvedProjectId = propProjectId || (scope === 'project' ? params.projectId : undefined);

  const [rows, setRows] = useState<AuditLogItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
  const [summary, setSummary] = useState({
    total_logs: 0,
    critical_count: 0,
    warning_count: 0,
    today_count: 0,
  });
  const [loading, setLoading] = useState(false);

  const [severity, setSeverity] = useState<'' | AuditSeverity>('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [dateRange, setDateRange] = useState<'all' | '0' | '7' | '30'>('30');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const baseUrl =
    scope === 'backoffice'
      ? '/api/backoffice/audit-logs'
      : companyId
        ? `/api/companies/${companyId}/audit-logs`
        : '';

  const buildParams = useCallback(
    (includePage = true) => ({
      ...(includePage ? { page, limit: 15 } : {}),
      project_id: resolvedProjectId || undefined,
      severity: severity || undefined,
      action: action || undefined,
      entity_type: entityType || undefined,
      from: dateRange === 'all' ? undefined : dateOffsetIso(Number(dateRange)),
      search: debouncedSearch || undefined,
    }),
    [page, resolvedProjectId, severity, action, entityType, dateRange, debouncedSearch]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadLogs = useCallback(async (signal: AbortSignal) => {
    if (!baseUrl) return;
    setLoading(true);
    try {
      const { data } = await api.get(baseUrl, { params: buildParams(true), signal });
      if (signal.aborted) return;
      setRows(data?.data || []);
      if (data?.meta) setMeta(data.meta);
      if (data?.summary) setSummary(data.summary);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [baseUrl, buildParams]);

  useEffect(() => {
    const controller = new AbortController();
    void loadLogs(controller.signal).catch(() => undefined);
    return () => controller.abort();
  }, [loadLogs]);

  async function handleExport(format: 'csv' | 'xlsx') {
    if (!baseUrl) return;
    setExporting(true);
    try {
      const res = await api.get(`${baseUrl}/export`, {
        params: { ...buildParams(false), format },
        responseType: 'blob',
      });
      const blob = new Blob([res.data]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-logs.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Auditoría exportada en formato ${format.toUpperCase()}.`);
    } catch {
      toast.error('No se pudo exportar el registro de auditoría.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className={embedded ? 'space-y-4' : 'p-5 sm:p-6 max-w-[1560px] mx-auto space-y-5'}>
      {!embedded && (
        <>
          {scope !== 'backoffice' && companyName && (
            <nav className="flex items-center gap-2 text-xs text-secondary">
              <Link to="/manager/projects" className="hover:text-primary">
                {companyName}
              </Link>
              {projectName && resolvedProjectId && (
                <>
                  <span>/</span>
                  <Link
                    to={`/manager/projects/${resolvedProjectId}/board`}
                    className="hover:text-primary"
                  >
                    {projectName}
                  </Link>
                </>
              )}
              <span>/</span>
              <span className="text-primary font-medium">Auditoría</span>
            </nav>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">
              Registro de Auditoría
            </h1>
            <p className="text-xs text-secondary mt-1">
              {scope === 'backoffice'
                ? 'Historial inmutable global de todas las acciones, cambios y accesos en TamoEnWork.'
                : 'Historial inmutable de todas las acciones, cambios y accesos del proyecto.'}
            </p>
          </div>
        </>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-2.5 text-xs">
            <span className="text-secondary">Severidad:</span>
            <select
              value={severity}
              onChange={(e) => {
                setSeverity(e.target.value as '' | AuditSeverity);
                setPage(1);
              }}
              className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer"
            >
              <option value="" className="bg-canvas">Todas</option>
              <option value={AuditSeverity.INFO} className="bg-canvas">INFO</option>
              <option value={AuditSeverity.WARNING} className="bg-canvas">WARNING</option>
              <option value={AuditSeverity.CRITICAL} className="bg-canvas">CRITICAL</option>
            </select>
          </div>

          <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-2.5 text-xs">
            <span className="text-secondary">Acción:</span>
            <select
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1);
              }}
              className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer max-w-[180px]"
            >
              <option value="" className="bg-canvas">Todas</option>
              {ACTION_OPTIONS.map((act) => (
                <option key={act} value={act} className="bg-canvas">
                  {act}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-2.5 text-xs">
            <span className="text-secondary">Entidad:</span>
            <select
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
              className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer"
            >
              <option value="" className="bg-canvas">Todas</option>
              {ENTITY_OPTIONS.map((ent) => (
                <option key={ent} value={ent} className="bg-canvas">
                  {ent}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-2.5 text-xs">
            <span className="text-secondary">Fecha:</span>
            <select
              value={dateRange}
              onChange={(e) => {
                setDateRange(e.target.value as 'all' | '0' | '7' | '30');
                setPage(1);
              }}
              className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer"
            >
              <option value="0" className="bg-canvas">Hoy</option>
              <option value="7" className="bg-canvas">Últimos 7 días</option>
              <option value="30" className="bg-canvas">Últimos 30 días</option>
              <option value="all" className="bg-canvas">Todo el historial</option>
            </select>
          </div>

          <div className="relative w-52">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar en logs..."
              className="h-9 w-full rounded-lg border border-border-default bg-surface pl-8 pr-2.5 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExport('csv')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-secondary" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => handleExport('xlsx')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-secondary" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Compact Summary Strip */}
      <div className="inline-flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-border-default bg-surface px-4 py-2.5 text-xs text-secondary">
        <span>
          Total logs: <strong className="text-primary tabular-nums">{summary.total_logs}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-danger" />
          Críticos: <strong className="text-primary tabular-nums">{summary.critical_count}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-warning" />
          Advertencias: <strong className="text-primary tabular-nums">{summary.warning_count}</strong>
        </span>
        <span>
          Cambios hoy: <strong className="text-primary tabular-nums">{summary.today_count}</strong>
        </span>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border-default bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border-default bg-surface-subtle text-[11px] font-semibold uppercase tracking-wider text-secondary">
                <th className="px-5 py-3 w-36">Fecha / Hora</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Acción</th>
                <th className="px-5 py-3">Entidad</th>
                <th className="px-4 py-3 w-28">Severidad</th>
                <th className="px-5 py-3 w-36 text-right">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/70">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-secondary">
                    Cargando registro de auditoría...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-muted">
                    No se encontraron eventos de auditoría para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const displayName =
                    row.actor_role === 'SYSTEM'
                      ? 'Sistema'
                      : row.actor_name || row.actor_email || 'Usuario';
                  const entityLabel =
                    row.metadata?.entity_label ||
                    (row.entity_id
                      ? `${row.entity_type} #${row.entity_id.slice(0, 8)}`
                      : row.entity_type);
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedLog(row)}
                      className="hover:bg-surface-subtle/60 transition cursor-pointer"
                    >
                      <td
                        className="px-5 py-3.5 text-secondary whitespace-nowrap"
                        title={new Date(row.created_at).toLocaleString()}
                      >
                        {formatRelative(row.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-hover text-[11px] font-semibold text-accent-fg">
                            {getInitials(row.actor_name, row.actor_role)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium text-primary truncate">{displayName}</p>
                            <p className="text-[11px] text-secondary truncate">
                              {row.actor_email || row.actor_role}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[11px] text-primary whitespace-nowrap">
                        {row.action}
                      </td>
                      <td className="px-5 py-3.5 text-secondary max-w-[260px] truncate">
                        {entityLabel}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClass(
                            row.severity
                          )}`}
                        >
                          {row.severity}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-[11px] text-secondary whitespace-nowrap">
                        {row.metadata?.ip || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <AuditDetailDrawer log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
}
