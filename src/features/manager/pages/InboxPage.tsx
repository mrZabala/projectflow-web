import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  CheckCircle2,
  Clock3,
  LockKeyhole,
  MessageSquareText,
  UserRound,
  UsersRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../api/client';

interface InboxItem {
  id: string;
  project_id: string;
  project_name: string;
  backlog_order: number;
  title: string;
  type: string;
  state: string;
  priority: number;
  sprint_name: string | null;
  is_blocked: boolean;
  blocked_by_count: number;
  is_waiting_client: boolean;
  waiting_client_reason: string | null;
}

interface InboxSuggestion {
  id: string;
  project_id: string;
  project_name: string;
  backlog_order: number;
  item_title: string;
  item_type: string;
  item_priority: number;
  estimated_hours: number | null;
  story_points: number | null;
  suggested_user_name: string;
  reason: string;
}

interface InboxNotification {
  id: string;
  type: 'MENTION' | 'DEPENDENCY_UNBLOCKED';
  title: string;
  message: string;
  project_id: string | null;
  entity_id: string | null;
  actor_name: string | null;
  project_name: string | null;
  backlog_order: number | null;
  item_title: string | null;
  created_at: string;
}

interface InboxData {
  my_active_items: InboxItem[];
  my_blocked_items: InboxItem[];
  pending_suggestions: InboxSuggestion[];
  recent_mentions: InboxNotification[];
  summary: {
    active_count: number;
    blocked_count: number;
    waiting_client_count: number;
    unread_notifications: number;
  };
}

const priorityLabels: Record<number, string> = {
  1: 'Crítica',
  2: 'Alta',
  3: 'Media',
  4: 'Baja',
};

const priorityColors: Record<number, string> = {
  1: 'bg-danger',
  2: 'bg-warning',
  3: 'bg-accent',
  4: 'bg-inset',
};

function timeAgo(value: string) {
  const minutes = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Hace ${hours} h`;
  return `Hace ${Math.floor(hours / 24)} días`;
}

function initials(name: string | null) {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export function InboxPage({ companyId: companyIdProp }: { companyId?: string }) {
  const companyId = companyIdProp || localStorage.getItem('pf_active_company_id') || '';
  const navigate = useNavigate();
  const [data, setData] = useState<InboxData | null>(null);
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [processingSuggestion, setProcessingSuggestion] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      setLoadError(true);
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const { data: response } = await api.get<InboxData>(`/api/companies/${companyId}/inbox`);
      setData(response);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const projects = useMemo(() => {
    const projectMap = new Map<string, string>();
    for (const item of data?.my_active_items || []) {
      projectMap.set(item.project_id, item.project_name);
    }
    for (const suggestion of data?.pending_suggestions || []) {
      projectMap.set(suggestion.project_id, suggestion.project_name);
    }
    return [...projectMap].map(([id, name]) => ({ id, name }));
  }, [data]);

  async function respondToSuggestion(suggestion: InboxSuggestion, action: 'ACCEPT' | 'REJECT') {
    setProcessingSuggestion(suggestion.id);
    try {
      await api.post(
        `/api/companies/${companyId}/auto-assign/suggestions/${suggestion.id}/respond`,
        { action }
      );
      toast.success(action === 'ACCEPT' ? 'Sugerencia aprobada.' : 'Sugerencia rechazada.');
      await load();
    } finally {
      setProcessingSuggestion(null);
    }
  }

  if (loading && !data) {
    return <div className="p-6 text-sm text-secondary">Cargando Mi Día...</div>;
  }
  if (!data) {
    return (
      <div className="p-6">
        <p className="text-sm text-secondary">
          {loadError ? 'No se pudo cargar tu Inbox.' : 'No hay una organización seleccionada.'}
        </p>
        <button onClick={() => void load()} className="mt-3 text-xs text-accent">
          Reintentar
        </button>
      </div>
    );
  }

  const activeItems = data.my_active_items.filter(
    (item) => projectFilter === 'ALL' || item.project_id === projectFilter
  );
  const StatCard = ({
    count,
    title,
    subtitle,
    Icon,
    color,
  }: {
    count: number;
    title: string;
    subtitle: string;
    Icon: React.ComponentType<{ className?: string }>;
    color: string;
  }) => (
    <div className="rounded-xl border border-border-default bg-surface p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-secondary">{title}</p>
          <p className="mt-1.5 text-2xl font-semibold text-primary">{count}</p>
        </div>
        <Icon className={`mt-1 h-4 w-4 ${color}`} />
      </div>
      <p className="mt-2 text-[11px] text-muted">{subtitle}</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1500px] p-5 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-primary">Mi Día / Inbox</h1>
          <p className="mt-1 text-xs text-muted">
            Todo lo que requiere tu atención en los proyectos donde participas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/manager/adhoc-activities?new=1')}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-accent/35 bg-accent/10 px-2.5 text-xs font-medium text-accent hover:bg-accent/20"
        >
          <Activity className="h-3.5 w-3.5" />
          Reportar actividad extra
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          count={data.summary.active_count}
          title="Tareas activas"
          subtitle="En desarrollo o por iniciar"
          Icon={CheckCircle2}
          color="text-accent"
        />
        <StatCard
          count={data.summary.blocked_count}
          title="Bloqueadas"
          subtitle="Por dependencias internas"
          Icon={LockKeyhole}
          color="text-warning"
        />
        <StatCard
          count={data.summary.waiting_client_count}
          title="Esperando cliente"
          subtitle="Pendiente de respuesta externa"
          Icon={Clock3}
          color="text-warning"
        />
        <StatCard
          count={data.summary.unread_notifications}
          title="Sin leer"
          subtitle="Notificaciones y menciones"
          Icon={Bell}
          color="text-accent"
        />
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,.9fr)]">
        <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
          <div className="flex items-center justify-between border-b border-border-default px-4 py-3">
            <h2 className="text-sm font-semibold text-primary">
              Mis tareas activas ({activeItems.length})
            </h2>
            <select
              value={projectFilter}
              onChange={(event) => setProjectFilter(event.target.value)}
              className="rounded-md border border-border-default bg-surface-subtle px-2 py-1.5 text-[11px] text-secondary"
            >
              <option value="ALL">Filtrar por proyecto</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
          <div className="divide-y divide-border-subtle">
            {activeItems.length ? (
              activeItems.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => navigate(`/manager/projects/${item.project_id}/board`)}
                  className="flex w-full flex-wrap items-center gap-2.5 px-4 py-3 text-left hover:bg-surface-subtle"
                >
                  <span className="shrink-0 rounded-md bg-accent/10 px-2 py-1 text-[11px] text-accent">
                    {item.project_name}
                  </span>
                  <span className="min-w-[180px] flex-1 truncate text-xs text-primary">
                    #{item.backlog_order} · {item.title}
                  </span>
                  <span className="rounded-full border border-border-default bg-surface-subtle px-2 py-1 text-[11px] text-secondary">
                    {item.state === 'ACTIVE' ? 'Activo' : item.state === 'NEW' ? 'Nuevo' : 'Por iniciar'}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-secondary">
                    <span className={`h-1.5 w-1.5 rounded-full ${priorityColors[item.priority]}`} />
                    {priorityLabels[item.priority] || 'Media'}
                  </span>
                  {item.is_blocked && (
                    <span className="rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-[11px] text-warning">
                      Bloqueada ({item.blocked_by_count})
                    </span>
                  )}
                  {item.is_waiting_client && (
                    <span
                      title={item.waiting_client_reason || 'Pendiente de respuesta externa'}
                      className="rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-[11px] text-warning"
                    >
                      ⏳ Esperando cliente
                    </span>
                  )}
                  {item.sprint_name && (
                    <span className="hidden text-[11px] text-muted md:inline">
                      {item.sprint_name}
                    </span>
                  )}
                </button>
              ))
            ) : (
              <p className="px-4 py-8 text-center text-xs text-muted">
                No tienes tareas activas para este filtro.
              </p>
            )}
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-xl border border-border-default bg-surface">
            <div className="flex items-center justify-between border-b border-border-default px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
                <UsersRound className="h-4 w-4 text-secondary" />
                Sugerencias de Auto-Assign
              </h2>
              <span className="rounded-full border border-border-default px-2 py-0.5 text-[11px] text-secondary">
                {data.pending_suggestions.length} pendientes
              </span>
            </div>
            <div className="p-3">
              {data.pending_suggestions.length ? (
                data.pending_suggestions.map((suggestion) => (
                  <article
                    key={suggestion.id}
                    className="mb-2 rounded-lg border border-border-default bg-surface-subtle/50 p-3 last:mb-0"
                  >
                    <p className="text-[11px] text-accent">
                      {suggestion.project_name} · #{suggestion.backlog_order} {suggestion.item_type}
                    </p>
                    <p className="mt-1 text-xs font-medium text-primary">
                      {suggestion.item_title}
                    </p>
                    <p className="mt-1.5 text-[11px] text-muted">
                      Prioridad: {priorityLabels[suggestion.item_priority] || 'Media'}
                      {suggestion.story_points !== null
                        ? ` · Esfuerzo: ${suggestion.story_points} pts`
                        : suggestion.estimated_hours !== null
                          ? ` · Estimación: ${suggestion.estimated_hours} h`
                          : ''}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      Sugerida para {suggestion.suggested_user_name} · {suggestion.reason}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={processingSuggestion === suggestion.id}
                        onClick={() => void respondToSuggestion(suggestion, 'REJECT')}
                        className="rounded-md border border-border-default py-1.5 text-[11px] text-secondary hover:bg-surface-subtle disabled:opacity-50"
                      >
                        Rechazar
                      </button>
                      <button
                        type="button"
                        disabled={processingSuggestion === suggestion.id}
                        onClick={() => void respondToSuggestion(suggestion, 'ACCEPT')}
                        className="rounded-md bg-accent py-1.5 text-[11px] text-accent-fg hover:bg-accent disabled:opacity-50"
                      >
                        {processingSuggestion === suggestion.id ? 'Procesando...' : 'Aprobar'}
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <p className="px-2 py-3 text-xs text-muted">Sin sugerencias pendientes.</p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-border-default bg-surface">
            <h2 className="flex items-center gap-2 border-b border-border-default px-4 py-3 text-sm font-semibold text-primary">
              <MessageSquareText className="h-4 w-4 text-secondary" />
              Menciones y desbloqueos recientes
            </h2>
            <div className="divide-y divide-border-subtle">
              {data.recent_mentions.length ? (
                data.recent_mentions.map((notification) => (
                  <button
                    type="button"
                    key={notification.id}
                    onClick={() => {
                      if (notification.project_id) {
                        navigate(`/manager/projects/${notification.project_id}/board`);
                      }
                    }}
                    className="flex w-full gap-2.5 px-4 py-3 text-left hover:bg-surface-subtle"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-[11px] font-medium text-primary">
                      {notification.type === 'MENTION' ? (
                        initials(notification.actor_name)
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-xs text-primary">
                          {notification.type === 'MENTION' && notification.actor_name
                            ? `${notification.actor_name} te mencionó en #${notification.backlog_order ?? ''}`
                            : notification.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted">
                          {timeAgo(notification.created_at)}
                        </span>
                      </span>
                      <span className="mt-1 block line-clamp-2 text-[11px] leading-relaxed text-muted">
                        {notification.message}
                      </span>
                      {notification.project_name && (
                        <span className="mt-1 block text-[11px] text-muted">
                          {notification.project_name}
                          {notification.item_title ? ` · ${notification.item_title}` : ''}
                        </span>
                      )}
                    </span>
                  </button>
                ))
              ) : (
                <p className="px-4 py-5 text-xs text-muted">Todavía no hay actividad reciente.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
