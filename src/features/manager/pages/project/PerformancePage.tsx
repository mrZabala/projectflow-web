import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { BarChart3, ChevronLeft, ChevronRight, Clock3, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import { useManagerContext } from '../../components/ManagerLayout';
import { SprintItem } from '../../types';

type PerformanceTab = 'teams' | 'users' | 'me';
type DatePreset = '7' | '30' | 'custom';

interface TeamPerformance {
  team_id: string;
  team_name: string;
  team_lead: { id: string; name: string; email: string } | null;
  member_count: number;
  assigned_items: number;
  completed_items: number;
  completion_rate: number;
  story_points_completed: number;
  story_points_committed: number;
  estimated_hours: number;
  adhoc_hours: number;
  logged_hours: number;
  capacity_hours: number;
  utilization_rate: number;
  avg_cycle_time_hours: number;
  blocked_items_count: number;
  waiting_client_count: number;
  carryover_hours_total: number;
  prs_merged_count: number;
}

interface UserPerformance {
  user_id: string;
  full_name: string;
  email: string;
  role_name: string;
  teams: Array<{ id: string; name: string }>;
  assigned_items: number;
  active_items: number;
  completed_items: number;
  completion_rate: number;
  story_points_completed: number;
  story_points_committed: number;
  estimated_hours: number;
  adhoc_hours: number;
  logged_hours: number;
  capacity_hours: number;
  carryover_hours: number;
  avg_cycle_time_hours: number;
  on_time_delivery_rate: number;
  blocked_items_count: number;
  waiting_client_count: number;
  bugs_reported_count: number;
  bugs_resolved_count: number;
  reopened_count: number;
  prs_opened_count: number;
  prs_merged_count: number;
  commits_count: number;
}

interface PerformanceTask {
  id: string;
  backlog_order: number;
  type: string;
  title: string;
  state: string;
  estimated_hours: number | null;
  remaining_hours: number | null;
  story_points: number | null;
  logged_hours: number;
  is_waiting_client: boolean;
  waiting_client_since: string | null;
  is_blocked: boolean;
}

interface PerformanceDetail {
  summary: UserPerformance;
  team_comparison: {
    team_id: string;
    team_name: string;
    member_count: number;
    metrics: Record<string, number>;
  } | null;
  trend: Array<{
    period: string;
    period_date: string;
    assigned_items: number;
    completed_items: number;
    story_points_completed: number;
  }>;
  tasks: { data: PerformanceTask[]; meta: { total: number; page: number; totalPages: number } };
  pull_requests: Array<{ id: string; title: string; url: string; status: string }>;
  commits: Array<{ sha: string; short_sha: string; message: string; url: string | null }>;
  today: { logged_hours: number; adhoc_hours: number; capacity_hours: number };
  access_scope: 'full' | 'team_lead' | 'self';
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return isoDate(date);
}

function hours(value: number) {
  return `${Number(value || 0).toFixed(1)} h`;
}

function MetricCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-border-default bg-surface p-4">
      <p className="text-xs text-secondary">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-primary tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

export function PerformancePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();
  const [tab, setTab] = useState<PerformanceTab>('teams');
  const [sprintId, setSprintId] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('30');
  const [customFrom, setCustomFrom] = useState(daysAgo(29));
  const [customTo, setCustomTo] = useState(isoDate(new Date()));
  const [teamId, setTeamId] = useState('');
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState<UserPerformance | null>(null);
  const [detailPage, setDetailPage] = useState(1);

  const from = datePreset === 'custom' ? customFrom : daysAgo(Number(datePreset) - 1);
  const to = datePreset === 'custom' ? customTo : isoDate(new Date());
  const periodParams = useMemo(
    () => ({ sprint_id: sprintId || undefined, from, to }),
    [sprintId, from, to]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [teamId, role, debouncedSearch, sprintId, from, to]);

  const sprintsQuery = useQuery({
    queryKey: ['performance-sprints', activeCompany?.id, projectId],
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

  useEffect(() => {
    if (sprintId || sprints.length === 0) return;
    const active = sprints.find((sprint) => sprint.status === SprintStatus.ACTIVE);
    if (active) setSprintId(active.id);
  }, [sprints, sprintId]);

  const meQuery = useQuery({
    queryKey: ['performance-me', activeCompany?.id, projectId, periodParams],
    enabled: Boolean(activeCompany && projectId),
    queryFn: async ({ signal }) => {
      if (!activeCompany || !projectId) throw new Error('Falta el proyecto activo.');
      const { data } = await api.get<{ data: PerformanceDetail }>(
        `/api/companies/${activeCompany.id}/projects/${projectId}/performance/me`,
        { params: periodParams, signal }
      );
      return data.data;
    },
  });
  const canManagePerformance =
    meQuery.data?.access_scope === 'full' || meQuery.data?.access_scope === 'team_lead';

  const teamsQuery = useQuery({
    queryKey: ['performance-teams', activeCompany?.id, projectId, periodParams],
    enabled: Boolean(activeCompany && projectId && canManagePerformance),
    queryFn: async ({ signal }) => {
      if (!activeCompany || !projectId) return [];
      const { data } = await api.get<{ data: TeamPerformance[] }>(
        `/api/companies/${activeCompany.id}/projects/${projectId}/performance/teams`,
        { params: periodParams, signal }
      );
      return data.data;
    },
  });
  const usersQuery = useQuery({
    queryKey: [
      'performance-users',
      activeCompany?.id,
      projectId,
      periodParams,
      teamId,
      role,
      debouncedSearch,
      page,
    ],
    enabled: Boolean(activeCompany && projectId && canManagePerformance),
    queryFn: async ({ signal }) => {
      if (!activeCompany || !projectId) return null;
      const { data } = await api.get<{
        data: UserPerformance[];
        meta: { total: number; page: number; limit: number; totalPages: number };
      }>(`/api/companies/${activeCompany.id}/projects/${projectId}/performance/users`, {
        params: {
          ...periodParams,
          team_id: teamId || undefined,
          role: role || undefined,
          search: debouncedSearch || undefined,
          page,
          limit: 20,
        },
        signal,
      });
      return data;
    },
  });

  const detailQuery = useQuery({
    queryKey: ['performance-user-detail', activeCompany?.id, projectId, selectedUser?.user_id, periodParams, detailPage],
    enabled: Boolean(activeCompany && projectId && selectedUser && canManagePerformance),
    queryFn: async ({ signal }) => {
      if (!activeCompany || !projectId || !selectedUser) return null;
      const { data } = await api.get<{ data: PerformanceDetail }>(
        `/api/companies/${activeCompany.id}/projects/${projectId}/performance/users/${selectedUser.user_id}`,
        { params: { ...periodParams, page: detailPage, limit: 10 }, signal }
      );
      return data.data;
    },
  });

  const self = meQuery.data;
  const teams = teamsQuery.data ?? [];
  const people = usersQuery.data?.data ?? [];
  const pagination = usersQuery.data?.meta;
  const detail = detailQuery.data;
  const visibleTabs: PerformanceTab[] = canManagePerformance ? ['teams', 'users', 'me'] : ['me'];

  useEffect(() => {
    if (!canManagePerformance) setTab('me');
    else if (tab === 'me' && !self) setTab('teams');
  }, [canManagePerformance, self, tab]);

  if (!activeCompany || !projectId) return null;

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-7">
      <nav className="flex items-center gap-2 text-xs text-secondary">
        <Link to="/manager/projects" className="hover:text-primary">{activeCompany.name}</Link>
        <span>/</span>
        <span>{activeProject?.name || 'Proyecto'}</span>
        <span>/</span>
        <span className="font-medium text-primary">Rendimiento</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">Rendimiento</h1>
          <p className="mt-1 text-sm text-secondary">
            Métricas individuales y agregadas del trabajo asignado a las personas.
          </p>
        </div>
        <span className="rounded-lg border border-border-default bg-surface px-3 py-2 text-xs text-secondary">
          {from} — {to}
        </span>
      </div>

      <section className="grid gap-3 rounded-xl border border-border-default bg-surface-subtle p-4 md:grid-cols-2 xl:grid-cols-4">
        <label className="space-y-1 text-xs text-secondary">
          <span>Sprint</span>
          <select
            value={sprintId}
            onChange={(event) => setSprintId(event.target.value)}
            className="h-10 w-full rounded-lg border border-border-default bg-inset px-3 text-sm text-primary"
          >
            <option value="">Todos los sprints</option>
            {sprints.map((sprint) => (
              <option key={sprint.id} value={sprint.id}>
                {sprint.name}{sprint.status === SprintStatus.ACTIVE ? ' (Activo)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs text-secondary">
          <span>Rango de fechas</span>
          <select
            value={datePreset}
            onChange={(event) => setDatePreset(event.target.value as DatePreset)}
            className="h-10 w-full rounded-lg border border-border-default bg-inset px-3 text-sm text-primary"
          >
            <option value="7">Últimos 7 días</option>
            <option value="30">Últimos 30 días</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        <label className="space-y-1 text-xs text-secondary">
          <span>Desde</span>
          <input
            type="date"
            value={datePreset === 'custom' ? customFrom : from}
            disabled={datePreset !== 'custom'}
            onChange={(event) => setCustomFrom(event.target.value)}
            className="h-10 w-full rounded-lg border border-border-default bg-inset px-3 text-sm text-primary disabled:opacity-50"
          />
        </label>
        <label className="space-y-1 text-xs text-secondary">
          <span>Hasta</span>
          <input
            type="date"
            value={datePreset === 'custom' ? customTo : to}
            disabled={datePreset !== 'custom'}
            onChange={(event) => setCustomTo(event.target.value)}
            className="h-10 w-full rounded-lg border border-border-default bg-inset px-3 text-sm text-primary disabled:opacity-50"
          />
        </label>
      </section>

      <div className="flex flex-wrap gap-1 border-b border-border-default">
        {visibleTabs.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === item ? 'border-accent text-primary' : 'border-transparent text-secondary hover:text-primary'
            }`}
          >
            {item === 'teams' ? 'Equipos' : item === 'users' ? 'Por persona' : 'Mi rendimiento'}
          </button>
        ))}
      </div>

      {tab === 'teams' && canManagePerformance && (
        <div className="space-y-5">
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="rounded-xl border border-border-default bg-surface p-4">
              <h2 className="mb-4 text-sm font-semibold text-primary">Horas registradas vs. capacidad</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teams} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="rgb(var(--border-default))" strokeDasharray="3 3" />
                    <XAxis dataKey="team_name" tick={{ fill: 'rgb(var(--text-secondary))', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'rgb(var(--text-secondary))', fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: 'rgb(var(--bg-card))', borderColor: 'rgb(var(--border-default))' }} />
                    <Legend />
                    <Bar dataKey="logged_hours" name="Registradas" fill="rgb(var(--accent))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="capacity_hours" name="Capacidad" fill="rgb(var(--success))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-xl border border-border-default bg-surface p-4">
              <h2 className="mb-4 text-sm font-semibold text-primary">Puntos por equipo</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teams} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="rgb(var(--border-default))" strokeDasharray="3 3" />
                    <XAxis dataKey="team_name" tick={{ fill: 'rgb(var(--text-secondary))', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'rgb(var(--text-secondary))', fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: 'rgb(var(--bg-card))', borderColor: 'rgb(var(--border-default))' }} />
                    <Legend />
                    <Bar dataKey="story_points_completed" name="Completados" fill="rgb(var(--accent))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="story_points_committed" name="Comprometidos" fill="rgb(var(--warning))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {teamsQuery.isPending ? (
            <p className="py-8 text-center text-sm text-secondary">Cargando métricas de equipos...</p>
          ) : teams.length === 0 ? (
            <div className="rounded-xl border border-border-default bg-surface p-8 text-center text-sm text-secondary">
              No hay equipos asignados a este proyecto.
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {teams.map((team) => (
                <article key={team.team_id} className="rounded-xl border border-border-default bg-surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-primary">{team.team_name}</h2>
                      <p className="mt-1 text-xs text-secondary">
                        {team.team_lead?.name || 'Sin Team Leader'} · {team.member_count} miembros
                      </p>
                    </div>
                    <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">
                      {team.completion_rate}% completado
                    </span>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <MetricCard label="Puntos" value={`${team.story_points_completed} / ${team.story_points_committed}`} />
                    <MetricCard label="Horas (registradas/capacidad)" value={`${team.logged_hours.toFixed(1)} / ${team.capacity_hours.toFixed(1)}`} />
                    <MetricCard label="Horas Ad-hoc / Operativas" value={hours(team.adhoc_hours)} hint="Incluye lo validado y pendiente; excluye rechazos" />
                    <MetricCard label="Cycle Time promedio" value={hours(team.avg_cycle_time_hours)} />
                    <MetricCard label="PRs mergeados" value={team.prs_merged_count} />
                    <MetricCard label="Tareas completadas" value={`${team.completed_items} / ${team.assigned_items}`} />
                    <MetricCard label="Utilización" value={`${team.utilization_rate}%`} />
                    <MetricCard label="Bloqueadas / cliente" value={`${team.blocked_items_count} / ${team.waiting_client_count}`} />
                    <MetricCard
                      label="Overtime / déficit"
                      value={`${team.carryover_hours_total > 0 ? '+' : ''}${team.carryover_hours_total.toFixed(1)} h`}
                      hint="Registradas menos capacidad ajustada por excusas aprobadas"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTeamId(team.team_id);
                      setTab('users');
                    }}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-border-default px-3 py-2 text-xs font-medium text-secondary hover:bg-surface-subtle hover:text-primary"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Ver miembros
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'users' && canManagePerformance && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border-default bg-surface p-4">
            <label className="min-w-[220px] flex-1 space-y-1 text-xs text-secondary">
              <span>Buscar persona</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nombre o correo"
                className="h-10 w-full rounded-lg border border-border-default bg-inset px-3 text-sm text-primary"
              />
            </label>
            <label className="min-w-[180px] space-y-1 text-xs text-secondary">
              <span>Equipo</span>
              <select value={teamId} onChange={(event) => setTeamId(event.target.value)} className="h-10 w-full rounded-lg border border-border-default bg-inset px-3 text-sm text-primary">
                <option value="">Todos los equipos</option>
                {teams.map((team) => <option key={team.team_id} value={team.team_id}>{team.team_name}</option>)}
              </select>
            </label>
            <label className="min-w-[180px] space-y-1 text-xs text-secondary">
              <span>Rol</span>
              <select value={role} onChange={(event) => setRole(event.target.value)} className="h-10 w-full rounded-lg border border-border-default bg-inset px-3 text-sm text-primary">
                <option value="">Todos los roles</option>
                {['Developer', 'QA', 'Team Leader', 'Product Owner', 'Scrum Master', 'Project Admin', 'Contributor', 'Reader'].map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          </div>

          <p className="rounded-lg border border-border-default bg-surface-subtle px-4 py-3 text-xs text-secondary">
            Las tareas se asignan a usuarios; el rendimiento de cada equipo agrupa el trabajo de sus miembros. Esperando cliente, baño y excusas aprobadas no penalizan.
          </p>

          <div className="overflow-x-auto rounded-xl border border-border-default bg-surface">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="border-b border-border-default bg-surface-subtle text-[11px] uppercase tracking-wide text-secondary">
                <tr>
                  {['Persona', 'Rol', 'Equipo(s)', 'Completadas / asignadas', 'Cycle Time', 'Horas registradas / estimadas', 'Horas Ad-hoc / Operativas', 'Overtime / déficit', 'Bugs R/R', 'PRs / commits'].map((heading) => <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-primary">
                {usersQuery.isPending ? (
                  <tr><td colSpan={10} className="p-8 text-center text-secondary">Cargando rendimiento individual...</td></tr>
                ) : people.length === 0 ? (
                  <tr><td colSpan={10} className="p-8 text-center text-secondary">No hay personas para estos filtros.</td></tr>
                ) : people.map((person) => (
                  <tr key={person.user_id} className="hover:bg-surface-subtle/50">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => { setSelectedUser(person); setDetailPage(1); }} className="text-left">
                        <span className="block font-medium hover:text-accent">{person.full_name}</span>
                        <span className="text-[11px] text-secondary">{person.email}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3"><span className="rounded-full border border-accent/25 bg-accent/10 px-2 py-1 text-xs text-accent">{person.role_name}</span></td>
                    <td className="px-4 py-3 text-xs text-secondary">{person.teams.map((item) => item.name).join(', ') || '—'}</td>
                    <td className="px-4 py-3 tabular-nums">{person.completed_items} / {person.assigned_items} <span className="text-xs text-secondary">({person.completion_rate}%)</span></td>
                    <td className="px-4 py-3 tabular-nums">{hours(person.avg_cycle_time_hours)}</td>
                    <td className="px-4 py-3 tabular-nums">{person.logged_hours.toFixed(1)} / {person.estimated_hours.toFixed(1)} h</td>
                    <td className="px-4 py-3 tabular-nums">{hours(person.adhoc_hours)}</td>
                    <td className={`px-4 py-3 tabular-nums ${person.carryover_hours > 0 ? 'text-warning' : 'text-secondary'}`}>{person.carryover_hours > 0 ? '+' : ''}{person.carryover_hours.toFixed(1)} h</td>
                    <td className="px-4 py-3 tabular-nums">{person.bugs_reported_count} / {person.bugs_resolved_count}</td>
                    <td className="px-4 py-3 tabular-nums">{person.prs_merged_count} / {person.commits_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center justify-between border-t border-border-default px-4 py-3 text-xs text-secondary">
              <span>{pagination?.total ?? 0} personas</span>
              <div className="flex items-center gap-2">
                <button type="button" disabled={!pagination || page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded border border-border-default p-1.5 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                <span>{page} / {pagination?.totalPages ?? 1}</span>
                <button type="button" disabled={!pagination || page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="rounded border border-border-default p-1.5 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === 'me' && (
        <section className="space-y-5">
          {meQuery.isPending ? (
            <p className="py-10 text-center text-sm text-secondary">Cargando tu rendimiento...</p>
          ) : self ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard label="Tareas completadas" value={`${self.summary.completed_items} / ${self.summary.assigned_items}`} hint={`${self.summary.completion_rate}% de las tareas asignadas`} />
                <MetricCard label="Story Points completados" value={self.summary.story_points_completed} />
                <MetricCard label="Cycle Time neto" value={hours(self.summary.avg_cycle_time_hours)} hint="Waiting Client se descuenta" />
                <MetricCard label="On-time delivery" value={`${self.summary.on_time_delivery_rate}%`} />
                <MetricCard label="Horas registradas" value={hours(self.summary.logged_hours)} />
                <MetricCard label="Horas Ad-hoc / Operativas" value={hours(self.summary.adhoc_hours)} hint="Separadas del tiempo registrado en tareas" />
                <MetricCard label="Estimación de trabajo" value={hours(self.summary.estimated_hours)} />
                <MetricCard label="Bugs reportados / resueltos" value={`${self.summary.bugs_reported_count} / ${self.summary.bugs_resolved_count}`} />
                <MetricCard label="PRs mergeados / commits" value={`${self.summary.prs_merged_count} / ${self.summary.commits_count}`} />
              </div>

              <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
                <div className="rounded-xl border border-border-default bg-surface p-4">
                  <h2 className="mb-4 text-sm font-semibold text-primary">Tendencia por Sprint / semana</h2>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={self.trend}>
                        <CartesianGrid stroke="rgb(var(--border-default))" strokeDasharray="3 3" />
                        <XAxis dataKey="period" tick={{ fill: 'rgb(var(--text-secondary))', fontSize: 10 }} />
                        <YAxis tick={{ fill: 'rgb(var(--text-secondary))', fontSize: 11 }} />
                        <Tooltip contentStyle={{ background: 'rgb(var(--bg-card))', borderColor: 'rgb(var(--border-default))' }} />
                        <Legend />
                        <Line type="monotone" dataKey="completed_items" name="Completadas" stroke="rgb(var(--accent))" strokeWidth={2} />
                        <Line type="monotone" dataKey="story_points_completed" name="Puntos completados" stroke="rgb(var(--success))" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="rounded-xl border border-border-default bg-surface p-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-primary"><Clock3 className="h-4 w-4 text-accent" /> Capacidad de hoy</div>
                    <p className="mt-4 text-2xl font-semibold tabular-nums text-primary">
                      {self.today.logged_hours.toFixed(1)} h <span className="text-base font-normal text-secondary">/ {self.today.capacity_hours.toFixed(1)} h</span>
                    </p>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-inset">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, self.today.capacity_hours > 0 ? self.today.logged_hours / self.today.capacity_hours * 100 : 0)}%` }} />
                    </div>
                  </div>
                  <div className={`rounded-xl border p-5 ${self.summary.carryover_hours > 0 ? 'border-warning/40 bg-warning/10' : 'border-border-default bg-surface'}`}>
                    <p className="text-sm font-semibold text-primary">Balance del período</p>
                    <p className="mt-2 text-2xl font-semibold tabular-nums text-primary">{self.summary.carryover_hours > 0 ? '+' : ''}{self.summary.carryover_hours.toFixed(1)} h</p>
                    <p className="mt-1 text-xs text-secondary">
                      {self.summary.carryover_hours > 0 ? 'Horas registradas por encima de la capacidad.' : 'Horas registradas menos capacidad ajustada por excusas aprobadas.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border-default bg-surface p-4">
                <h2 className="mb-3 text-sm font-semibold text-primary">Últimas tareas del período</h2>
                <div className="divide-y divide-border-subtle">
                  {self.tasks.data.slice(0, 5).map((task) => (
                    <div key={task.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <span className="text-primary">{task.title}</span>
                      <span className="text-xs text-secondary">{task.state} · {task.type}</span>
                    </div>
                  ))}
                  {self.tasks.data.length === 0 && <p className="py-4 text-sm text-secondary">No hay tareas en este período.</p>}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-border-default bg-surface p-8 text-center text-sm text-secondary">
              No se encontró una participación tuya en este proyecto.
            </div>
          )}
        </section>
      )}

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={() => setSelectedUser(null)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Rendimiento de ${selectedUser.full_name}`}
            onClick={(event) => event.stopPropagation()}
            className="h-full w-full max-w-3xl overflow-y-auto border-l border-border-default bg-canvas p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-secondary">Detalle individual</p>
                <h2 className="mt-1 text-xl font-bold text-primary">{selectedUser.full_name}</h2>
                <p className="text-sm text-secondary">{selectedUser.role_name} · {selectedUser.email}</p>
              </div>
              <button type="button" onClick={() => setSelectedUser(null)} className="rounded-lg border border-border-default px-3 py-1.5 text-sm text-secondary hover:text-primary">Cerrar</button>
            </div>
            {detailQuery.isPending ? (
              <p className="py-12 text-center text-sm text-secondary">Cargando detalle...</p>
            ) : detail ? (
              <div className="mt-6 space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <MetricCard label="Completadas / asignadas" value={`${detail.summary.completed_items} / ${detail.summary.assigned_items}`} />
                  <MetricCard label="Cycle Time neto" value={hours(detail.summary.avg_cycle_time_hours)} />
                  <MetricCard label="Horas registradas / estimadas" value={`${detail.summary.logged_hours.toFixed(1)} / ${detail.summary.estimated_hours.toFixed(1)}`} />
                  <MetricCard label="Horas Ad-hoc / Operativas" value={hours(detail.summary.adhoc_hours)} />
                  <MetricCard label="Overtime / déficit" value={`${detail.summary.carryover_hours > 0 ? '+' : ''}${detail.summary.carryover_hours.toFixed(1)} h`} />
                </div>
                {detail.team_comparison && (
                  <div className="rounded-xl border border-border-default bg-surface p-4">
                    <h3 className="text-sm font-semibold text-primary">Promedio del equipo: {detail.team_comparison.team_name}</h3>
                    <p className="mt-1 text-xs text-secondary">Comparación promedio de {detail.team_comparison.member_count} miembros, incluida esta persona.</p>
                    <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-secondary sm:grid-cols-3">
                      <p>Completado: <strong className="text-primary">{detail.team_comparison.metrics.completion_rate ?? 0}%</strong></p>
                      <p>Puntos: <strong className="text-primary">{detail.team_comparison.metrics.story_points_completed ?? 0}</strong></p>
                      <p>Cycle Time: <strong className="text-primary">{hours(detail.team_comparison.metrics.avg_cycle_time_hours ?? 0)}</strong></p>
                    </div>
                  </div>
                )}
                <div className="rounded-xl border border-border-default bg-surface p-4">
                  <h3 className="mb-3 text-sm font-semibold text-primary">Tareas del período</h3>
                  {detail.tasks.data.map((task) => (
                    <div key={task.id} className="border-t border-border-subtle py-3">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="text-sm text-primary">{task.title}</span>
                        <span className="text-xs text-secondary">{task.state}</span>
                      </div>
                      <p className="mt-1 text-xs text-secondary">
                        Registradas {task.logged_hours.toFixed(1)} h / estimadas {task.estimated_hours ?? 0} h
                        {task.is_blocked ? ' · Bloqueada' : ''}
                        {task.is_waiting_client ? ' · Esperando cliente (no penaliza)' : ''}
                      </p>
                    </div>
                  ))}
                  <div className="mt-3 flex items-center justify-between text-xs text-secondary">
                    <span>{detail.tasks.meta.total} tareas</span>
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={detailPage <= 1} onClick={() => setDetailPage((value) => value - 1)} className="rounded border border-border-default p-1 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                      <span>{detailPage} / {detail.tasks.meta.totalPages}</span>
                      <button type="button" disabled={detailPage >= detail.tasks.meta.totalPages} onClick={() => setDetailPage((value) => value + 1)} className="rounded border border-border-default p-1 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                    </div>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-border-default bg-surface p-4">
                    <h3 className="mb-3 text-sm font-semibold text-primary">Pull Requests recientes</h3>
                    {detail.pull_requests.map((pr) => <a key={pr.id} href={pr.url} target="_blank" rel="noreferrer" className="block border-t border-border-subtle py-2 text-xs text-accent hover:underline">{pr.title} · {pr.status}</a>)}
                    {detail.pull_requests.length === 0 && <p className="text-xs text-secondary">Sin PRs en el período.</p>}
                  </div>
                  <div className="rounded-xl border border-border-default bg-surface p-4">
                    <h3 className="mb-3 text-sm font-semibold text-primary">Commits recientes</h3>
                    {detail.commits.map((commit) => <a key={commit.sha} href={commit.url || undefined} target="_blank" rel="noreferrer" className="block border-t border-border-subtle py-2 text-xs text-secondary hover:text-primary">{commit.short_sha} · {commit.message}</a>)}
                    {detail.commits.length === 0 && <p className="text-xs text-secondary">Sin commits en el período.</p>}
                  </div>
                </div>
              </div>
            ) : (
              <p className="py-12 text-center text-sm text-secondary">No se pudo cargar el detalle.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
