import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Check,
  Clock,
  Hand,
  History,
  Layers,
  RotateCcw,
  Save,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../../../api/client';
import {
  AccountType,
  AutoAssignLogStatus,
  AutoAssignMode,
  CapacityType,
  WorkItemType,
} from '../../../constants/enums';
import { useAuth } from '../../../context/AuthContext';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { PaginationMeta } from '../../../components/ui/Pagination';
import { useManagerContext } from '../components/ManagerLayout';
import {
  AutoAssignLogRow,
  CompanyAutoAssignSettings,
  UserCapacityOverrideRow,
} from '../types';

const ALLOWED_TYPE_OPTIONS: { value: WorkItemType; label: string; desc: string }[] = [
  { value: WorkItemType.TASK, label: 'Task', desc: 'Tareas técnicas u operativas' },
  { value: WorkItemType.BUG, label: 'Bug', desc: 'Errores y correcciones' },
  { value: WorkItemType.ISSUE, label: 'Issue', desc: 'Incidencias o impedimentos' },
  { value: WorkItemType.USER_STORY, label: 'User Story', desc: 'Historias de usuario' },
];

const MODE_CARDS: {
  value: AutoAssignMode;
  title: string;
  badge: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  activeRing: string;
}[] = [
  {
    value: AutoAssignMode.OFF,
    title: 'Manual (Desactivado)',
    badge: 'Control total',
    desc: 'Solo el dueño o Project Admin asigna tareas manualmente a cada usuario.',
    icon: Hand,
    activeRing: 'border-border-default bg-surface-subtle/40',
  },
  {
    value: AutoAssignMode.SUGGEST,
    title: 'Sugerido (Híbrido)',
    badge: 'Recomendado',
    desc: 'El sistema propone la siguiente mejor tarea desbloqueada para aprobarla en 1 clic.',
    icon: Sparkles,
    activeRing: 'border-warning/70 bg-warning/10',
  },
  {
    value: AutoAssignMode.AUTO,
    title: 'Automático',
    badge: 'Sin tiempos muertos',
    desc: 'Al completar sus tareas, el usuario recibe automáticamente la siguiente según capacidad.',
    icon: Zap,
    activeRing: 'border-accent bg-accent/10',
  },
];

function getStatusBadge(status: AutoAssignLogStatus) {
  switch (status) {
    case AutoAssignLogStatus.ASSIGNED:
      return 'border-accent/35 bg-accent-hover/15 text-accent';
    case AutoAssignLogStatus.ACCEPTED:
      return 'border-success/35 bg-success/15 text-success';
    case AutoAssignLogStatus.SUGGESTED:
      return 'border-warning/35 bg-warning/15 text-warning';
    default:
      return 'border-border-default bg-surface-subtle text-secondary';
  }
}

function getStatusLabel(status: AutoAssignLogStatus) {
  if (status === AutoAssignLogStatus.ASSIGNED) return 'Auto-asignada';
  if (status === AutoAssignLogStatus.ACCEPTED) return 'Aceptada';
  if (status === AutoAssignLogStatus.SUGGESTED) return 'Pendiente';
  return 'Rechazada';
}

export function AutoAssignSettingsPage() {
  const { user } = useAuth();
  const { activeCompany } = useManagerContext();

  const canManage =
    user?.account_type === AccountType.OWNER ||
    user?.permissions?.includes('company.edit');

  const [tab, setTab] = useState<'config' | 'suggestions' | 'logs'>('config');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [settings, setSettings] = useState<CompanyAutoAssignSettings>({
    company_id: '',
    mode: AutoAssignMode.OFF,
    capacity_type: CapacityType.TASK_COUNT,
    max_active_tasks: 2,
    daily_work_hours: 8,
    allowed_types: [
      WorkItemType.TASK,
      WorkItemType.BUG,
      WorkItemType.ISSUE,
      WorkItemType.USER_STORY,
    ],
    only_active_sprints: true,
    updated_at: null,
  });

  const [overrides, setOverrides] = useState<UserCapacityOverrideRow[]>([]);
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        mode: string;
        capacity_type: string;
        max_active_tasks: string;
        daily_work_hours: string;
      }
    >
  >({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  const [suggestions, setSuggestions] = useState<AutoAssignLogRow[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);

  const [logs, setLogs] = useState<AutoAssignLogRow[]>([]);
  const [logsMeta, setLogsMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
  const [logsPage, setLogsPage] = useState(1);
  const [logsSearch, setLogsSearch] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadSettings = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/auto-assign/settings`);
      if (data?.data) setSettings(data.data);
      const list: UserCapacityOverrideRow[] = data?.user_overrides || [];
      setOverrides(list);
      const nextDrafts: typeof drafts = {};
      for (const row of list) {
        nextDrafts[row.user_id] = {
          mode: row.mode || '',
          capacity_type: row.capacity_type || '',
          max_active_tasks: row.max_active_tasks !== null ? String(row.max_active_tasks) : '',
          daily_work_hours: row.daily_work_hours !== null ? String(row.daily_work_hours) : '',
        };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  }, [activeCompany]);

  const loadSuggestions = useCallback(async () => {
    if (!activeCompany) return;
    setLoadingSuggestions(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/auto-assign/suggestions`);
      setSuggestions(data?.data || []);
    } finally {
      setLoadingSuggestions(false);
    }
  }, [activeCompany]);

  const loadLogs = useCallback(async () => {
    if (!activeCompany || !canManage) return;
    setLoadingLogs(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/auto-assign/logs`, {
        params: { page: logsPage, limit: 10, search: logsSearch.trim() || undefined },
      });
      setLogs(data?.data || []);
      if (data?.meta) setLogsMeta(data.meta);
    } finally {
      setLoadingLogs(false);
    }
  }, [activeCompany, canManage, logsPage, logsSearch]);

  useEffect(() => {
    loadSettings();
    loadSuggestions();
  }, [loadSettings, loadSuggestions]);

  useEffect(() => {
    if (tab === 'logs') loadLogs();
  }, [tab, loadLogs]);

  function toggleType(t: WorkItemType) {
    setSettings((prev) => {
      const exists = prev.allowed_types.includes(t);
      if (exists && prev.allowed_types.length === 1) {
        toast.error('Debes mantener al menos un tipo de tarea permitido.');
        return prev;
      }
      return {
        ...prev,
        allowed_types: exists
          ? prev.allowed_types.filter((x) => x !== t)
          : [...prev.allowed_types, t],
      };
    });
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !canManage) return;
    setSaving(true);
    try {
      const { data } = await api.put(`/api/companies/${activeCompany.id}/auto-assign/settings`, {
        mode: settings.mode,
        capacity_type: settings.capacity_type,
        max_active_tasks: Number(settings.max_active_tasks),
        daily_work_hours: Number(settings.daily_work_hours),
        allowed_types: settings.allowed_types,
        only_active_sprints: settings.only_active_sprints,
      });
      if (data?.data) setSettings(data.data);
      toast.success('Configuración de Auto-Asignación guardada.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveOverride(userId: string) {
    if (!activeCompany || !canManage) return;
    const d = drafts[userId];
    if (!d) return;
    setSavingUserId(userId);
    try {
      await api.put(`/api/companies/${activeCompany.id}/auto-assign/users/${userId}`, {
        mode: d.mode || null,
        capacity_type: d.capacity_type || null,
        max_active_tasks: d.max_active_tasks.trim() === '' ? null : Number(d.max_active_tasks),
        daily_work_hours: d.daily_work_hours.trim() === '' ? null : Number(d.daily_work_hours),
      });
      toast.success('Capacidad del empleado actualizada.');
      loadSettings();
    } finally {
      setSavingUserId(null);
    }
  }

  async function handleResetOverride(userId: string) {
    if (!activeCompany || !canManage) return;
    setSavingUserId(userId);
    try {
      await api.put(`/api/companies/${activeCompany.id}/auto-assign/users/${userId}`, {
        mode: null,
        capacity_type: null,
        max_active_tasks: null,
        daily_work_hours: null,
      });
      toast.success('El empleado ahora hereda la configuración global.');
      loadSettings();
    } finally {
      setSavingUserId(null);
    }
  }

  async function handleRespond(logId: string, action: 'ACCEPT' | 'REJECT') {
    if (!activeCompany) return;
    setRespondingId(logId);
    try {
      const { data } = await api.post(
        `/api/companies/${activeCompany.id}/auto-assign/suggestions/${logId}/respond`,
        { action }
      );
      toast.success(data?.message || (action === 'ACCEPT' ? 'Sugerencia aceptada.' : 'Rechazada.'));
      await Promise.all([loadSuggestions(), loadSettings()]);
    } catch {
      loadSuggestions();
    } finally {
      setRespondingId(null);
    }
  }

  const logColumns: Column<AutoAssignLogRow>[] = [
    {
      key: 'user',
      header: 'Empleado',
      render: (r) => (
        <div>
          <p className="font-medium text-primary">{r.user_name}</p>
          <p className="text-[11px] text-secondary">{r.user_email}</p>
        </div>
      ),
    },
    {
      key: 'item',
      header: 'Tarea',
      render: (r) => (
        <div>
          <p className="text-primary font-medium">
            <span className="font-mono text-xs text-secondary mr-1.5">#{r.backlog_order}</span>
            {r.item_title}
          </p>
          <p className="text-[11px] text-secondary">
            {r.project_name} · {r.item_type}
          </p>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Motivo de priorización',
      render: (r) => <span className="text-xs text-secondary">{r.reason}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      render: (r) => (
        <span
          className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${getStatusBadge(
            r.status
          )}`}
        >
          {getStatusLabel(r.status)}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Fecha',
      align: 'right',
      render: (r) => (
        <span className="text-xs text-secondary tabular-nums">
          {new Date(r.created_at).toLocaleString()}
        </span>
      ),
    },
  ];

  if (!activeCompany) return null;

  return (
    <div className="p-5 sm:p-7 max-w-[1400px] mx-auto space-y-6">
      <nav className="flex items-center gap-2 text-xs text-secondary">
        <Link to="/manager/projects" className="hover:text-primary">
          {activeCompany.name}
        </Link>
        <span>/</span>
        <span className="text-primary font-medium">Auto-Asignación por Capacidad</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary flex items-center gap-2.5">
            <Zap className="h-6 w-6 text-accent" />
            <span>Smart Auto-Assign</span>
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Asigna automáticamente la siguiente mejor tarea desbloqueada cuando un empleado
            completa su carga actual.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-border-default">
        <button
          type="button"
          onClick={() => setTab('config')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition ${
            tab === 'config'
              ? 'border-accent text-primary'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Configuración y Capacidad</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('suggestions')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition ${
            tab === 'suggestions'
              ? 'border-accent text-primary'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Sugerencias pendientes</span>
          {suggestions.length > 0 && (
            <span className="rounded-full border border-warning/35 bg-warning/15 px-1.5 py-0.5 text-[11px] font-semibold text-warning tabular-nums">
              {suggestions.length}
            </span>
          )}
        </button>
        {canManage && (
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition ${
              tab === 'logs'
                ? 'border-accent text-primary'
                : 'border-transparent text-secondary hover:text-primary'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Historial</span>
          </button>
        )}
      </div>

      {tab === 'config' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveSettings} className="space-y-6">
            {/* Mode cards */}
            <div className="rounded-xl border border-border-default bg-surface p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-primary">Modo de operación global</h2>
                <p className="text-xs text-secondary mt-0.5">
                  Aplica a todos los empleados de {activeCompany.name} salvo que tengan una
                  excepción individual. Nunca se asignan tareas con bloqueos activos.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {MODE_CARDS.map(({ value, title, badge, desc, icon: Icon, activeRing }) => {
                  const selected = settings.mode === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      disabled={!canManage || loading}
                      onClick={() => setSettings((s) => ({ ...s, mode: value }))}
                      className={`text-left rounded-xl border p-4 transition disabled:opacity-60 ${
                        selected
                          ? activeRing
                          : 'border-border-default bg-canvas hover:border-border-default'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-default bg-surface text-primary">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="rounded border border-border-default bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary">
                          {badge}
                        </span>
                      </div>
                      <p className="mt-3 text-sm font-semibold text-primary">{title}</p>
                      <p className="mt-1 text-xs text-secondary leading-relaxed">{desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Capacity & filters */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-xl border border-border-default bg-surface p-5 space-y-4">
                <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                  <Clock className="h-4 w-4 text-accent" />
                  <span>Criterio de capacidad</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`cursor-pointer rounded-lg border p-3 text-xs transition ${
                      settings.capacity_type === CapacityType.TASK_COUNT
                        ? 'border-accent bg-accent/10 text-accent-fg'
                        : 'border-border-default bg-canvas text-secondary'
                    }`}
                  >
                    <input
                      type="radio"
                      name="capacity_type"
                      disabled={!canManage}
                      checked={settings.capacity_type === CapacityType.TASK_COUNT}
                      onChange={() =>
                        setSettings((s) => ({ ...s, capacity_type: CapacityType.TASK_COUNT }))
                      }
                      className="sr-only"
                    />
                    <p className="font-semibold">Por número de tareas</p>
                    <p className="text-[11px] text-secondary mt-0.5">
                      Límite fijo de tareas activas simultáneas.
                    </p>
                  </label>

                  <label
                    className={`cursor-pointer rounded-lg border p-3 text-xs transition ${
                      settings.capacity_type === CapacityType.SPRINT_HOURS
                        ? 'border-accent bg-accent/10 text-accent-fg'
                        : 'border-border-default bg-canvas text-secondary'
                    }`}
                  >
                    <input
                      type="radio"
                      name="capacity_type"
                      disabled={!canManage}
                      checked={settings.capacity_type === CapacityType.SPRINT_HOURS}
                      onChange={() =>
                        setSettings((s) => ({ ...s, capacity_type: CapacityType.SPRINT_HOURS }))
                      }
                      className="sr-only"
                    />
                    <p className="font-semibold">Por horas del Sprint</p>
                    <p className="text-[11px] text-secondary mt-0.5">
                      Días hábiles restantes × horas diarias.
                    </p>
                  </label>
                </div>

                {settings.capacity_type === CapacityType.TASK_COUNT ? (
                  <div>
                    <label className="block text-xs font-medium text-secondary mb-1.5">
                      Máximo de tareas activas simultáneas
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      disabled={!canManage}
                      value={settings.max_active_tasks}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, max_active_tasks: Number(e.target.value) }))
                      }
                      className="h-9 w-40 rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none disabled:opacity-60"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-secondary mb-1.5">
                      Horas laborables diarias por defecto
                    </label>
                    <input
                      type="number"
                      min={0.5}
                      max={24}
                      step="0.5"
                      disabled={!canManage}
                      value={settings.daily_work_hours}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, daily_work_hours: Number(e.target.value) }))
                      }
                      className="h-9 w-40 rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none disabled:opacity-60"
                    />
                  </div>
                )}

                <label className="flex items-center justify-between gap-3 rounded-lg border border-border-default bg-canvas px-3.5 py-2.5 cursor-pointer">
                  <div>
                    <p className="text-xs font-medium text-primary">Solo sprints activos</p>
                    <p className="text-[11px] text-secondary">
                      Si está desactivado, también puede tomar tareas sin sprint del backlog.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={settings.only_active_sprints}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, only_active_sprints: e.target.checked }))
                    }
                    className="h-4 w-4 accent-accent"
                  />
                </label>
              </div>

              <div className="rounded-xl border border-border-default bg-surface p-5 space-y-4">
                <h2 className="text-sm font-semibold text-primary">Tipos de tareas elegibles</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ALLOWED_TYPE_OPTIONS.map((opt) => {
                    const checked = settings.allowed_types.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition ${
                          checked
                            ? 'border-accent/60 bg-accent/10'
                            : 'border-border-default bg-canvas'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!canManage}
                          checked={checked}
                          onChange={() => toggleType(opt.value)}
                          className="mt-0.5 h-4 w-4 accent-accent"
                        />
                        <div className="text-xs">
                          <p className="font-semibold text-primary">{opt.label}</p>
                          <p className="text-[11px] text-secondary">{opt.desc}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="rounded-lg border border-border-default bg-canvas p-3 text-[11px] text-secondary space-y-1">
                  <p className="font-semibold text-primary">Orden de priorización automático:</p>
                  <p>1. Tareas que estén bloqueando a otras (desbloquean al equipo).</p>
                  <p>2. Mayor prioridad (1 = Crítica → 4 = Baja).</p>
                  <p>3. Sprint activo más próximo a vencer.</p>
                  <p>4. Posición en el backlog (`backlog_order`).</p>
                </div>
              </div>
            </div>

            {canManage && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving || loading}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-5 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? 'Guardando...' : 'Guardar configuración'}</span>
                </button>
              </div>
            )}
          </form>

          {/* Employee overrides */}
          <div className="rounded-xl border border-border-default bg-surface overflow-hidden">
            <div className="px-5 py-4 border-b border-border-default flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                  <Users className="h-4 w-4 text-secondary" />
                  <span>Excepciones por empleado</span>
                </h2>
                <p className="text-xs text-secondary mt-0.5">
                  Personaliza la capacidad o el modo para un empleado específico (por ejemplo,
                  Junior vs. Senior). Deja vacío para heredar la regla global.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border-default bg-surface-subtle text-[11px] font-semibold uppercase tracking-wider text-secondary">
                    <th className="px-5 py-3">Empleado</th>
                    <th className="px-4 py-3 text-center">Activas hoy</th>
                    <th className="px-4 py-3">Modo</th>
                    <th className="px-4 py-3">Criterio</th>
                    <th className="px-4 py-3 w-28">Máx. tareas</th>
                    <th className="px-4 py-3 w-28">Horas / día</th>
                    {canManage && <th className="px-5 py-3 text-right w-32">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/70">
                  {overrides.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-muted">
                        No hay empleados activos en esta empresa.
                      </td>
                    </tr>
                  ) : (
                    overrides.map((row) => {
                      const d = drafts[row.user_id] || {
                        mode: '',
                        capacity_type: '',
                        max_active_tasks: '',
                        daily_work_hours: '',
                      };
                      const hasOverride =
                        row.mode !== null ||
                        row.capacity_type !== null ||
                        row.max_active_tasks !== null ||
                        row.daily_work_hours !== null;
                      return (
                        <tr key={row.user_id} className="hover:bg-surface-subtle/40">
                          <td className="px-5 py-3">
                            <p className="font-medium text-primary">{row.full_name}</p>
                            <p className="text-[11px] text-secondary">{row.email}</p>
                          </td>
                          <td className="px-4 py-3 text-center font-semibold text-primary tabular-nums">
                            {row.current_active_tasks}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={!canManage}
                              value={d.mode}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [row.user_id]: { ...d, mode: e.target.value },
                                }))
                              }
                              className="h-8 rounded border border-border-default bg-canvas px-2 text-xs text-primary"
                            >
                              <option value="">Heredar ({settings.mode})</option>
                              <option value={AutoAssignMode.OFF}>Manual (OFF)</option>
                              <option value={AutoAssignMode.SUGGEST}>Sugerido</option>
                              <option value={AutoAssignMode.AUTO}>Automático</option>
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={!canManage}
                              value={d.capacity_type}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [row.user_id]: { ...d, capacity_type: e.target.value },
                                }))
                              }
                              className="h-8 rounded border border-border-default bg-canvas px-2 text-xs text-primary"
                            >
                              <option value="">Heredar</option>
                              <option value={CapacityType.TASK_COUNT}>N° tareas</option>
                              <option value={CapacityType.SPRINT_HOURS}>Horas sprint</option>
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              min={1}
                              max={50}
                              disabled={!canManage}
                              placeholder={String(settings.max_active_tasks)}
                              value={d.max_active_tasks}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [row.user_id]: { ...d, max_active_tasks: e.target.value },
                                }))
                              }
                              className="h-8 w-20 rounded border border-border-default bg-canvas px-2 text-xs text-primary placeholder:text-muted"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              min={0.5}
                              max={24}
                              step="0.5"
                              disabled={!canManage}
                              placeholder={String(settings.daily_work_hours)}
                              value={d.daily_work_hours}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [row.user_id]: { ...d, daily_work_hours: e.target.value },
                                }))
                              }
                              className="h-8 w-20 rounded border border-border-default bg-canvas px-2 text-xs text-primary placeholder:text-muted"
                            />
                          </td>
                          {canManage && (
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={savingUserId === row.user_id}
                                  onClick={() => handleSaveOverride(row.user_id)}
                                  className="inline-flex h-7 items-center gap-1 rounded bg-accent px-2.5 text-[11px] font-medium text-accent-fg hover:bg-accent-hover disabled:opacity-50"
                                >
                                  <Check className="h-3 w-3" />
                                  <span>Guardar</span>
                                </button>
                                {hasOverride && (
                                  <button
                                    type="button"
                                    disabled={savingUserId === row.user_id}
                                    onClick={() => handleResetOverride(row.user_id)}
                                    title="Restaurar a herencia global"
                                    className="rounded p-1.5 text-secondary hover:bg-surface-subtle hover:text-primary"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'suggestions' && (
        <div className="rounded-xl border border-border-default bg-surface overflow-hidden">
          {loadingSuggestions ? (
            <div className="py-12 text-center text-xs text-secondary">Cargando sugerencias...</div>
          ) : suggestions.length === 0 ? (
            <div className="py-14 text-center">
              <Sparkles className="h-8 w-8 text-muted mx-auto mb-2" />
              <p className="text-sm font-medium text-secondary">No hay sugerencias pendientes</p>
              <p className="text-xs text-muted mt-1">
                Cuando el modo esté en <strong>Sugerido</strong> y un usuario complete sus tareas,
                aparecerán aquí para aprobar en 1 clic.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle">
              {suggestions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4 hover:bg-surface-subtle/40"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono rounded border border-accent/30 bg-accent-hover/15 px-1.5 py-0.5 text-accent">
                        {s.item_type} #{s.backlog_order}
                      </span>
                      <span className="text-secondary">{s.project_name}</span>
                      <span className="text-muted">•</span>
                      <span className="text-warning">{s.reason}</span>
                    </div>
                    <p className="text-sm font-semibold text-primary truncate">{s.item_title}</p>
                    <p className="text-xs text-secondary">
                      Sugerida para <strong className="text-primary">{s.user_name}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={respondingId === s.id}
                      onClick={() => handleRespond(s.id, 'REJECT')}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-default bg-canvas px-3 text-xs font-medium text-secondary hover:bg-danger/10 hover:text-danger hover:border-danger/30 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Rechazar</span>
                    </button>
                    <button
                      type="button"
                      disabled={respondingId === s.id}
                      onClick={() => handleRespond(s.id, 'ACCEPT')}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Aprobar y asignar</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'logs' && canManage && (
        <DataTable
          columns={logColumns}
          data={logs}
          meta={logsMeta}
          loading={loadingLogs}
          searchValue={logsSearch}
          searchPlaceholder="Buscar por empleado, tarea o proyecto..."
          onSearchChange={(val) => {
            setLogsSearch(val);
            setLogsPage(1);
          }}
          onPageChange={setLogsPage}
          emptyMessage="Aún no hay registros de auto-asignación."
        />
      )}
    </div>
  );
}
