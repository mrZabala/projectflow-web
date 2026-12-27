import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Calendar,
  Download,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../../../api/client';
import { SprintStatus } from '../../../../constants/enums';
import { DataTable, Column } from '../../../../components/ui/DataTable';
import { AuditLogsPage } from '../../../audit/AuditLogsPage';
import { useManagerContext } from '../../components/ManagerLayout';
import { SprintItem, UserPerformanceRow } from '../../types';

const AVATAR_GRADIENTS = [
  'from-accent to-accent-hover',
  'from-success to-accent-hover',
  'from-accent to-accent-hover',
  'from-warning to-warning',
  'from-danger to-danger',
];

const TYPE_COLORS: Record<string, string> = {
  TASK: 'rgb(var(--success))',
  BUG: 'rgb(var(--danger))',
  ISSUE: 'rgb(var(--warning))',
  USER_STORY: 'rgb(var(--accent))',
  EPIC: 'rgb(var(--accent-hover))',
};

const STATE_COLORS: Record<string, string> = {
  NEW: 'rgb(var(--text-muted))',
  TO_DO: 'rgb(var(--border-default))',
  ACTIVE: 'rgb(var(--accent))',
  RESOLVED: 'rgb(var(--success))',
  CLOSED: 'rgb(var(--success))',
};

interface OverviewData {
  kpis: {
    total_items: number;
    completed_items: number;
    completion_rate: number;
    avg_cycle_time_hours: number;
    avg_lead_time_hours: number;
    active_blocks_count: number;
  };
  by_type: { name: string; count: number }[];
  by_state: { name: string; count: number }[];
  top_blockers: {
    id: string;
    backlog_order: number;
    type: string;
    title: string;
    state: string;
    assignee_name: string | null;
    blocking_count: number;
  }[];
}

interface BurndownData {
  sprint: { id: string; name: string; start_date: string; end_date: string } | null;
  total_points: number;
  series: {
    date: string;
    ideal_remaining_points: number;
    actual_remaining_points: number | null;
  }[];
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

function getGradient(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function getEffectivenessBadge(rate: number) {
  if (rate >= 90) {
    return {
      label: `${rate}% Excelente`,
      cls: 'border-success/35 bg-success/15 text-success',
    };
  }
  if (rate >= 75) {
    return {
      label: `${rate}% Bueno`,
      cls: 'border-accent/35 bg-accent/15 text-accent',
    };
  }
  if (rate >= 50) {
    return {
      label: `${rate}% Regular`,
      cls: 'border-warning/35 bg-warning/15 text-warning',
    };
  }
  return {
    label: `${rate}% Bajo`,
    cls: 'border-border-default bg-surface-subtle text-secondary',
  };
}

function daysAgoIso(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function ReportsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();

  const [tab, setTab] = useState<'performance' | 'health' | 'agile' | 'audit'>('performance');
  const [sprintId, setSprintId] = useState('');
  const [rangePreset, setRangePreset] = useState<'all' | '7' | '30' | '90'>('30');
  const [exporting, setExporting] = useState(false);

  const agileChartsQuery = useQuery({
    queryKey: ['project-agile-charts', activeCompany?.id, projectId, sprintId],
    enabled: Boolean(activeCompany && projectId && tab === 'agile'),
    queryFn: async () => {
      const { data } = await api.get<{
        sprint: { id: string; name: string; status: string } | null;
        burndown: { date: string; ideal: number; actual_remaining: number; completed: number }[];
        velocity: { id: string; name: string; committed_points: number; completed_points: number; completed_items: number }[];
        cfd: { date: string; new_count: number; active_count: number; done_count: number }[];
      }>(`/api/companies/${activeCompany!.id}/projects/${projectId}/reports/agile-charts`, {
        params: sprintId ? { sprint_id: sprintId } : {},
      });
      return data;
    },
  });

  const handleOpenExecutivePdf = async () => {
    if (!activeCompany || !projectId) return;
    try {
      const res = await api.get<string>(
        `/api/companies/${activeCompany.id}/projects/${projectId}/reports/executive-pdf`,
        { responseType: 'text' }
      );
      const blob = new Blob([res.data], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      toast.error('No se pudo generar el reporte ejecutivo PDF.');
    }
  };

  const [page, setPage] = useState(1);
  const defaultSummary = {
    total_assigned: 0,
    total_completed: 0,
    bugs_resolved: 0,
    avg_cycle_time_hours: 0,
    completion_rate: 0,
  };
  const sprintsQuery = useQuery({
    queryKey: ['project-sprints', activeCompany?.id, projectId],
    enabled: Boolean(activeCompany && projectId),
    queryFn: async ({ signal }) => {
      if (!activeCompany || !projectId) return [];
      const { data } = await api.get<{ data: SprintItem[] }>(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints`,
        { signal }
      );
      return data.data;
    },
  });
  const sprints = sprintsQuery.data ?? [];
  const rangeFrom = rangePreset === 'all' ? undefined : daysAgoIso(Number(rangePreset));
  const reportQuery = useQuery({
    queryKey: ['project-reports', activeCompany?.id, projectId, sprintId, rangePreset],
    enabled: Boolean(activeCompany && projectId),
    staleTime: 20_000,
    queryFn: async ({ signal }) => {
      if (!activeCompany || !projectId) throw new Error('Falta el proyecto activo.');
      const params = { sprint_id: sprintId || undefined, from: rangeFrom };
      const [performance, overview, burndown] = await Promise.all([
        api.get<{
          data: UserPerformanceRow[];
          summary: typeof defaultSummary;
        }>(
          `/api/companies/${activeCompany.id}/projects/${projectId}/reports/user-performance`,
          { params, signal }
        ),
        api.get<OverviewData>(
          `/api/companies/${activeCompany.id}/projects/${projectId}/reports/overview`,
          { params, signal }
        ),
        api.get<BurndownData>(
          `/api/companies/${activeCompany.id}/projects/${projectId}/reports/burndown`,
          { params: { sprint_id: sprintId || undefined }, signal }
        ),
      ]);
      return {
        rows: performance.data.data ?? [],
        summary: performance.data.summary ?? defaultSummary,
        overview: overview.data,
        burndown: burndown.data,
      };
    },
  });
  const rows = reportQuery.data?.rows ?? [];
  const summary = reportQuery.data?.summary ?? defaultSummary;
  const overview = reportQuery.data?.overview ?? null;
  const burndown = reportQuery.data?.burndown ?? null;
  const loading = reportQuery.isPending || reportQuery.isFetching;

  useEffect(() => {
    if (sprintId || sprints.length === 0) return;
    const active = sprints.find((sprint) => sprint.status === SprintStatus.ACTIVE);
    if (active) setSprintId(active.id);
  }, [sprints, sprintId]);

  const loadReport = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    await reportQuery.refetch();
    setPage(1);
  }, [activeCompany, projectId, reportQuery.refetch]);

  useEffect(() => { setPage(1); }, [sprintId, rangePreset]);

  async function handleExport(format: 'csv' | 'xlsx') {
    if (!activeCompany || !projectId) return;
    setExporting(true);
    const type = tab === 'health' ? 'overview' : 'performance';
    try {
      const res = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/reports/export`,
        {
          params: { type, format, sprint_id: sprintId || undefined },
          responseType: 'blob',
        }
      );
      const blob = new Blob([res.data]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte-${type}-${activeProject?.slug || 'proyecto'}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Informe exportado en ${format.toUpperCase()}.`);
    } catch {
      toast.error('No se pudo exportar el informe.');
    } finally {
      setExporting(false);
    }
  }

  const pageSize = 10;
  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, page]);

  const meta = {
    total: rows.length,
    page,
    limit: pageSize,
    totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
    hasNext: page * pageSize < rows.length,
    hasPrev: page > 1,
  };

  const selectedSprint = sprints.find((s) => s.id === sprintId);

  const columns: Column<UserPerformanceRow>[] = [
    {
      key: 'user',
      header: 'Empleado',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${getGradient(
              r.email
            )} text-xs font-semibold text-primary ring-1 ring-border-default/50`}
          >
            {getInitials(r.full_name)}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-primary truncate">{r.full_name}</p>
            <p className="text-[11px] text-secondary truncate">{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'assigned',
      header: 'Asignadas',
      render: (r) => <span className="tabular-nums text-primary">{r.total_assigned}</span>,
    },
    {
      key: 'completed',
      header: 'Completadas',
      render: (r) => (
        <span className="tabular-nums font-semibold text-primary">{r.total_completed}</span>
      ),
    },
    {
      key: 'breakdown',
      header: 'Desglose (T / I / B / US)',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold tabular-nums">
          <span className="rounded border border-accent/30 bg-accent/15 px-1.5 py-0.5 text-accent">
            T: {r.tasks}
          </span>
          <span className="rounded border border-accent/30 bg-accent/15 px-1.5 py-0.5 text-accent">
            I: {r.issues}
          </span>
          <span className="rounded border border-danger/30 bg-danger/15 px-1.5 py-0.5 text-danger">
            B: {r.bugs}
          </span>
          <span className="rounded border border-accent/30 bg-accent-hover/15 px-1.5 py-0.5 text-accent">
            US: {r.user_stories}
          </span>
        </div>
      ),
    },
    {
      key: 'cycle',
      header: 'Cycle Time Prom.',
      render: (r) => (
        <span className="tabular-nums text-primary">
          {r.avg_cycle_time_hours > 0 ? `${r.avg_cycle_time_hours} h` : '—'}
        </span>
      ),
    },
    {
      key: 'lead',
      header: 'Lead Time Prom.',
      render: (r) => (
        <span className="tabular-nums text-secondary">
          {r.avg_lead_time_hours > 0 ? `${r.avg_lead_time_hours} h` : '—'}
        </span>
      ),
    },
    {
      key: 'auto_assigned',
      header: 'Auto-asignadas',
      render: (r) => (
        <span className="tabular-nums text-accent font-medium">
          {r.auto_assigned_completed ?? 0}
        </span>
      ),
    },
    {
      key: 'effort',
      header: 'Esfuerzo Total (Pts)',
      render: (r) => (
        <span className="tabular-nums text-primary font-medium">
          {(r.total_effort_points ?? 0) > 0 ? r.total_effort_points : '—'}
        </span>
      ),
    },
    {
      key: 'rate',
      header: 'Efectividad',
      align: 'right',
      render: (r) => {
        const b = getEffectivenessBadge(r.completion_rate);
        return (
          <span
            className={`inline-flex items-center rounded-md border px-2.5 py-1 text-[11px] font-semibold tabular-nums ${b.cls}`}
          >
            {b.label}
          </span>
        );
      },
    },
  ];

  if (!activeCompany || !projectId) return null;

  return (
    <div className="p-5 sm:p-7 max-w-[1440px] mx-auto space-y-6">
      <nav className="flex items-center gap-2 text-xs text-secondary">
        <Link to="/manager/projects" className="hover:text-primary">
          {activeCompany.name}
        </Link>
        <span>/</span>
        <span className="text-secondary">{activeProject?.name || 'Proyecto'}</span>
        <span>/</span>
        <span className="text-primary font-medium">Reportes</span>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Reportes y Analítica del Proyecto
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Rendimiento del equipo, salud del sprint, gráficos ágiles (Velocity, CFD, Burndown/Burnup) y reporte ejecutivo PDF.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleOpenExecutivePdf()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-fg hover:opacity-90"
        >
          <Download className="h-3.5 w-3.5" /> Reporte Ejecutivo PDF
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-border-default">
        <button
          type="button"
          onClick={() => setTab('performance')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition ${
            tab === 'performance'
              ? 'border-accent text-primary'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Rendimiento por Usuario</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('health')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition ${
            tab === 'health'
              ? 'border-accent text-primary'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          <span>Salud del Proyecto</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('agile')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition ${
            tab === 'agile'
              ? 'border-accent text-primary'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Gráficos Ágiles (Velocity / CFD)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition ${
            tab === 'audit'
              ? 'border-accent text-primary'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Actividad y Auditoría</span>
        </button>
      </div>

      {tab !== 'audit' && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-border-default bg-surface px-3 h-9 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  selectedSprint?.status === SprintStatus.ACTIVE ? 'bg-success' : 'bg-inset'
                }`}
              />
              <span className="text-secondary">Sprint:</span>
              <select
                value={sprintId}
                onChange={(e) => setSprintId(e.target.value)}
                aria-label="Filtrar por Sprint"
                className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-canvas">Todos</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id} className="bg-canvas">
                    {s.name} {s.status === SprintStatus.ACTIVE ? '(Activo)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-border-default bg-surface px-3 h-9 text-xs">
              <Calendar className="h-3.5 w-3.5 text-secondary" />
              <span className="text-secondary">Rango:</span>
              <select
                value={rangePreset}
                onChange={(e) => setRangePreset(e.target.value as 'all' | '7' | '30' | '90')}
                aria-label="Rango de fechas"
                className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer"
              >
                <option value="7" className="bg-canvas">Últimos 7 días</option>
                <option value="30" className="bg-canvas">Últimos 30 días</option>
                <option value="90" className="bg-canvas">Últimos 90 días</option>
                <option value="all" className="bg-canvas">Todo el historial</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleExport('csv')}
              disabled={exporting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-secondary" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('xlsx')}
              disabled={exporting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-secondary" />
              <span>Excel</span>
            </button>
          </div>

          <button
            type="button"
            onClick={loadReport}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-secondary ${loading ? 'animate-spin' : ''}`} />
            <span>Refrescar datos</span>
          </button>
        </div>
      )}

      {tab === 'performance' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border-default bg-surface px-5 py-4">
              <p className="text-xs font-medium text-secondary">Total Completadas</p>
              <p className="mt-2 text-3xl font-bold text-primary tabular-nums">
                {summary.total_completed}
              </p>
              <p className="mt-1 text-[11px] text-muted">
                De {summary.total_assigned} asignadas
              </p>
            </div>

            <div className="rounded-xl border border-border-default bg-surface px-5 py-4">
              <p className="text-xs font-medium text-secondary">Tiempo Promedio (Cycle Time)</p>
              <p className="mt-2 text-3xl font-bold text-primary tabular-nums">
                {summary.avg_cycle_time_hours > 0 ? `${summary.avg_cycle_time_hours} h` : '—'}
              </p>
              <p className="mt-1 text-[11px] text-muted">Desde activo a resuelto/cerrado</p>
            </div>

            <div className="rounded-xl border border-border-default bg-surface px-5 py-4">
              <p className="text-xs font-medium text-secondary">Bugs Resueltos</p>
              <p className="mt-2 text-3xl font-bold text-primary tabular-nums">
                {summary.bugs_resolved}
              </p>
              <p className="mt-1 text-[11px] text-muted">Ítems tipo BUG cerrados o resueltos</p>
            </div>

            <div className="rounded-xl border border-border-default bg-surface px-5 py-4">
              <p className="text-xs font-medium text-secondary">% Cumplimiento</p>
              <div className="mt-2 flex items-center gap-2.5">
                <span className="text-3xl font-bold text-primary tabular-nums">
                  {summary.completion_rate}%
                </span>
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                    summary.completion_rate >= 85
                      ? 'border-success/35 bg-success/15 text-success'
                      : 'border-warning/35 bg-warning/15 text-warning'
                  }`}
                >
                  Meta: &gt;85%
                </span>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                {summary.total_completed} de {summary.total_assigned} ítems completados
              </p>
            </div>
          </div>

          <DataTable
            columns={columns}
            data={paginatedRows}
            meta={meta}
            loading={loading}
            onPageChange={setPage}
            emptyMessage="No hay datos de rendimiento para los filtros seleccionados."
          />
        </>
      )}

      {tab === 'health' && (
        <div className="space-y-5">
          {/* Health KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border-default bg-surface px-5 py-4">
              <p className="text-xs text-secondary">Progreso total</p>
              <p className="mt-1.5 text-2xl font-bold text-primary tabular-nums">
                {overview?.kpis.completion_rate ?? 0}%
              </p>
              <p className="text-[11px] text-muted">
                {overview?.kpis.completed_items ?? 0} / {overview?.kpis.total_items ?? 0} ítems
              </p>
            </div>
            <div className="rounded-xl border border-border-default bg-surface px-5 py-4">
              <p className="text-xs text-secondary">Cycle Time promedio</p>
              <p className="mt-1.5 text-2xl font-bold text-primary tabular-nums">
                {(overview?.kpis.avg_cycle_time_hours ?? 0) > 0
                  ? `${overview?.kpis.avg_cycle_time_hours} h`
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-border-default bg-surface px-5 py-4">
              <p className="text-xs text-secondary">Lead Time promedio</p>
              <p className="mt-1.5 text-2xl font-bold text-primary tabular-nums">
                {(overview?.kpis.avg_lead_time_hours ?? 0) > 0
                  ? `${overview?.kpis.avg_lead_time_hours} h`
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-border-default bg-surface px-5 py-4">
              <p className="text-xs text-secondary">Bloqueos activos</p>
              <p
                className={`mt-1.5 text-2xl font-bold tabular-nums ${
                  (overview?.kpis.active_blocks_count ?? 0) > 0
                    ? 'text-warning'
                    : 'text-success'
                }`}
              >
                {overview?.kpis.active_blocks_count ?? 0}
              </p>
            </div>
          </div>

          {/* Burndown Chart */}
          <div className="rounded-xl border border-border-default bg-surface p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-primary">
                  Burndown Chart {burndown?.sprint ? `— ${burndown.sprint.name}` : ''}
                </h2>
                <p className="text-xs text-secondary">
                  Puntos restantes ideales (línea punteada) vs. reales ({burndown?.total_points ?? 0}{' '}
                  pts totales).
                </p>
              </div>
            </div>
            {!burndown || burndown.series.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-muted">
                No hay un sprint con fechas para graficar el Burndown.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={burndown.series} margin={{ top: 5, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--chart-grid))" />
                    <XAxis dataKey="date" stroke="rgb(var(--chart-text))" fontSize={11} />
                    <YAxis stroke="rgb(var(--chart-text))" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgb(var(--bg-surface))',
                        borderColor: 'rgb(var(--border-default))',
                        color: 'rgb(var(--text-primary))',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, color: 'rgb(var(--chart-text))' }} />
                    <Line
                      type="monotone"
                      dataKey="ideal_remaining_points"
                      name="Ideal restante"
                      stroke="rgb(var(--chart-text))"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="actual_remaining_points"
                      name="Real restante"
                      stroke="rgb(var(--accent))"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Distribution charts + Top Blockers */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="rounded-xl border border-border-default bg-surface p-5">
              <h3 className="text-sm font-semibold text-primary mb-3">Distribución por Tipo</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview?.by_type || []} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--chart-grid))" />
                    <XAxis dataKey="name" stroke="rgb(var(--chart-text))" fontSize={11} />
                    <YAxis stroke="rgb(var(--chart-text))" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgb(var(--bg-surface))',
                        borderColor: 'rgb(var(--border-default))',
                        color: 'rgb(var(--text-primary))',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" name="Cantidad" radius={[4, 4, 0, 0]}>
                      {(overview?.by_type || []).map((entry) => (
                        <Cell key={entry.name} fill={TYPE_COLORS[entry.name] || 'rgb(var(--accent))'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-border-default bg-surface p-5">
              <h3 className="text-sm font-semibold text-primary mb-3">Distribución por Estado</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview?.by_state || []} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--chart-grid))" />
                    <XAxis dataKey="name" stroke="rgb(var(--chart-text))" fontSize={11} />
                    <YAxis stroke="rgb(var(--chart-text))" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgb(var(--bg-surface))',
                        borderColor: 'rgb(var(--border-default))',
                        color: 'rgb(var(--text-primary))',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" name="Cantidad" radius={[4, 4, 0, 0]}>
                      {(overview?.by_state || []).map((entry) => (
                        <Cell key={entry.name} fill={STATE_COLORS[entry.name] || 'rgb(var(--accent))'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-border-default bg-surface p-5 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-primary flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-warning" />
                  <span>Top Bloqueadores</span>
                </h3>
                <Link
                  to={`/manager/projects/${projectId}/dependencies`}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:text-accent"
                >
                  <span>Ver todos</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              {!overview || overview.top_blockers.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-muted">
                  Sin cuellos de botella activos.
                </div>
              ) : (
                <ul className="space-y-2.5 flex-1">
                  {overview.top_blockers.map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border-default bg-canvas px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-primary truncate">
                          <span className="font-mono text-[11px] text-secondary mr-1.5">
                            #{b.backlog_order}
                          </span>
                          {b.title}
                        </p>
                        <p className="text-[11px] text-secondary truncate">
                          {b.assignee_name || 'Sin asignar'} · {b.state}
                        </p>
                      </div>
                      <span className="shrink-0 rounded border border-warning/35 bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning tabular-nums">
                        {b.blocking_count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'agile' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Sprint Burndown & Burnup */}
            <div className="rounded-xl border border-border-default bg-surface p-5">
              <h3 className="text-sm font-semibold text-primary mb-1">
                Burndown / Burnup {agileChartsQuery.data?.sprint ? `— ${agileChartsQuery.data.sprint.name}` : ''}
              </h3>
              <p className="text-xs text-muted mb-4">Ideal vs. Restante real vs. Completado acumulado</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={agileChartsQuery.data?.burndown || []}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="ideal" name="Ideal" stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
                    <Line type="monotone" dataKey="actual_remaining" name="Restante" stroke="#f97316" strokeWidth={2} />
                    <Line type="monotone" dataKey="completed" name="Completado (Burnup)" stroke="#10b981" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Historical Velocity */}
            <div className="rounded-xl border border-border-default bg-surface p-5">
              <h3 className="text-sm font-semibold text-primary mb-1">Velocity Histórico (Sprints)</h3>
              <p className="text-xs text-muted mb-4">Puntos comprometidos vs. completados por Sprint</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={agileChartsQuery.data?.velocity || []}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="committed_points" name="Comprometido" fill="#64748b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed_points" name="Completado" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Cumulative Flow Diagram (CFD) */}
          <div className="rounded-xl border border-border-default bg-surface p-5">
            <h3 className="text-sm font-semibold text-primary mb-1">Cumulative Flow Diagram (CFD — 14 días)</h3>
            <p className="text-xs text-muted mb-4">Evolución acumulada de tareas Nuevas, Activas y Completadas</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={agileChartsQuery.data?.cfd || []}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="done_count" stackId="1" name="Completadas" stroke="#10b981" fill="#10b981" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="active_count" stackId="1" name="En Progreso" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="new_count" stackId="1" name="Nuevas / Backlog" stroke="#94a3b8" fill="#94a3b8" fillOpacity={0.3} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <AuditLogsPage
          scope="project"
          companyId={activeCompany.id}
          projectId={projectId}
          embedded
        />
      )}
    </div>
  );
}
