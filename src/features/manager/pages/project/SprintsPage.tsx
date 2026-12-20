import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Calendar, CheckCircle2, Play, Plus, Settings2, Timer, Trash2, Users, X } from 'lucide-react';
import { api } from '../../../../api/client';
import { SprintStatus } from '../../../../constants/enums';
import { Badge } from '../../../../components/ui/Badge';
import { Can } from '../../../../components/ui/Can';
import { Modal } from '../../../../components/ui/Modal';
import { useManagerContext } from '../../components/ManagerLayout';
import { useConfirm } from '../../../../context/ConfirmContext';
import { useProjectPermissions } from '../../../../context/ProjectPermissionsContext';
import { WorkItemModal } from '../../components/WorkItemModal';
import { ProjectMemberItem, SprintItem, WorkItemRow } from '../../types';

interface SprintDetail extends SprintItem {
  total_items: number;
  completed_items: number;
  total_points: number;
  completed_points: number;
  total_hours: number;
  remaining_hours: number;
  blocked_items: number;
  work_items: WorkItemRow[];
  participants: Array<{ user_id: string; name: string; email: string; role_name: string | null; assigned_count: number }>;
}

interface SprintCapacitySummary {
  capacity_hours: number;
  logged_hours: number;
  remaining_capacity_hours: number;
  available_capacity_hours: number;
  team: Array<{
    user_id: string;
    full_name: string;
    carryover_hours: number;
    available_hours_today: number;
  }>;
}

export function SprintsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { hasProjectPermission } = useProjectPermissions();

  const [sprints, setSprints] = useState<SprintItem[]>([]);
  const [members, setMembers] = useState<ProjectMemberItem[]>([]);
  const [detail, setDetail] = useState<SprintDetail | null>(null);
  const [capacity, setCapacity] = useState<SprintCapacitySummary | null>(null);
  const [capacityLoading, setCapacityLoading] = useState(false);
  const [availableItems, setAvailableItems] = useState<WorkItemRow[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addItemsOpen, setAddItemsOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [createItemOpen, setCreateItemOpen] = useState(false);
  const [incompleteAction, setIncompleteAction] = useState<'MOVE_TO_BACKLOG' | 'MOVE_TO_NEXT_SPRINT'>('MOVE_TO_BACKLOG');
  const [targetSprintId, setTargetSprintId] = useState('');
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [settingsForm, setSettingsForm] = useState({
    name: '',
    goal: '',
    start_date: '',
    end_date: '',
    capacity_points: '',
    capacity_hours: '',
    wip_limits: '{}',
    auto_rollover_incomplete: false,
  });
  const [savingAction, setSavingAction] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [form, setForm] = useState({ name: '', goal: '', start_date: '', end_date: '' });
  const [saving, setSaving] = useState(false);

  const loadSprints = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints`
      );
      setSprints(data.data || []);
    } finally {
      setLoading(false);
    }
  }, [activeCompany, projectId]);

  useEffect(() => {
    loadSprints();
  }, [loadSprints]);

  const loadDetail = useCallback(async (sprintId: string) => {
    if (!activeCompany || !projectId) return;
    const { data } = await api.get(
      `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${sprintId}/detail`
    );
    setDetail(data.data);
    setCapacityLoading(true);
    try {
      const capacityResponse = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${sprintId}/capacity`
      );
      setCapacity(capacityResponse.data.data);
    } catch {
      setCapacity(null);
    } finally {
      setCapacityLoading(false);
    }
  }, [activeCompany, projectId]);

  async function showDetail(sprint: SprintItem): Promise<boolean> {
    setDetailLoading(true);
    setDetail(null);
    try {
      await loadDetail(sprint.id);
      return true;
    } catch {
      // The API interceptor displays the error toast.
      return false;
    } finally {
      setDetailLoading(false);
    }
  }

  async function openComplete(sprint: SprintItem) {
    if (!(await showDetail(sprint))) return;
    const nextSprintId = sprints.find((candidate) =>
      candidate.id !== sprint.id && candidate.status === SprintStatus.PLANNED
    )?.id || '';
    setIncompleteAction(sprint.auto_rollover_incomplete && nextSprintId ? 'MOVE_TO_NEXT_SPRINT' : 'MOVE_TO_BACKLOG');
    setTargetSprintId(nextSprintId);
    setCompleteOpen(true);
  }

  useEffect(() => {
    if (!activeCompany || !projectId) return;
    api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/members`, {
      params: { page: 1, limit: 100 },
    }).then(({ data }) => setMembers(data.data || []));
  }, [activeCompany, projectId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !projectId) return;
    setSaving(true);
    try {
      await api.post(`/api/companies/${activeCompany.id}/projects/${projectId}/sprints`, form);
      toast.success('Sprint creado correctamente.');
      setModalOpen(false);
      setForm({ name: '', goal: '', start_date: '', end_date: '' });
      loadSprints();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSaving(false);
    }
  }

  function openSettings() {
    if (!detail) return;
    setSettingsForm({
      name: detail.name,
      goal: detail.goal || '',
      start_date: detail.start_date,
      end_date: detail.end_date,
      capacity_points: detail.capacity_points == null ? '' : String(detail.capacity_points),
      capacity_hours: detail.capacity_hours == null ? '' : String(detail.capacity_hours),
      wip_limits: JSON.stringify(detail.wip_limits || {}, null, 2),
      auto_rollover_incomplete: detail.auto_rollover_incomplete || false,
    });
    setSettingsOpen(true);
  }

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCompany || !projectId || !detail) return;
    let wipLimits: Record<string, number>;
    try {
      const parsed: unknown = JSON.parse(settingsForm.wip_limits || '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Los límites WIP deben ser un objeto JSON.');
      }
      wipLimits = {};
      for (const [state, limit] of Object.entries(parsed)) {
        if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 0) {
          throw new Error('Cada límite WIP debe ser un entero positivo o cero.');
        }
        wipLimits[state] = limit;
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'El JSON de límites WIP no es válido.');
      return;
    }

    setSavingAction(true);
    try {
      await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${detail.id}`,
        {
          name: settingsForm.name.trim(),
          goal: settingsForm.goal.trim(),
          start_date: settingsForm.start_date,
          end_date: settingsForm.end_date,
          capacity_points: settingsForm.capacity_points === '' ? null : Number(settingsForm.capacity_points),
          capacity_hours: settingsForm.capacity_hours === '' ? null : Number(settingsForm.capacity_hours),
          wip_limits: wipLimits,
          auto_rollover_incomplete: settingsForm.auto_rollover_incomplete,
        }
      );
      toast.success('Configuración del Sprint guardada.');
      setSettingsOpen(false);
      await Promise.all([loadSprints(), loadDetail(detail.id)]);
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSavingAction(false);
    }
  }

  async function openAddItems() {
    if (!activeCompany || !projectId || !detail) return;
    setSavingAction(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/work-items`,
        { params: { sprint_id: 'none' } }
      );
      setAvailableItems(data.data || []);
      setSelectedItemIds([]);
      setAddItemsOpen(true);
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSavingAction(false);
    }
  }

  async function addSelectedItems() {
    if (!activeCompany || !projectId || !detail || selectedItemIds.length === 0) return;
    setSavingAction(true);
    try {
      await api.post(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${detail.id}/items`,
        { item_ids: selectedItemIds }
      );
      toast.success(`${selectedItemIds.length} tarea(s) agregadas al Sprint.`);
      setAddItemsOpen(false);
      await Promise.all([loadSprints(), loadDetail(detail.id)]);
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSavingAction(false);
    }
  }

  async function removeItem(item: WorkItemRow) {
    if (!activeCompany || !projectId || !detail) return;
    try {
      await api.delete(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${detail.id}/items/${item.id}`
      );
      toast.success('Tarea devuelta al Backlog.');
      await Promise.all([loadSprints(), loadDetail(detail.id)]);
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  async function saveParticipants(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCompany || !projectId || !detail) return;
    setSavingAction(true);
    try {
      await api.put(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${detail.id}/participants`,
        { user_ids: participantIds }
      );
      toast.success('Participantes actualizados.');
      setParticipantsOpen(false);
      await loadDetail(detail.id);
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSavingAction(false);
    }
  }

  async function completeSelectedSprint(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCompany || !projectId || !detail) return;
    setSavingAction(true);
    try {
      await api.post(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${detail.id}/complete`,
        {
          incomplete_action: incompleteAction,
          ...(incompleteAction === 'MOVE_TO_NEXT_SPRINT' ? { target_sprint_id: targetSprintId } : {}),
        }
      );
      toast.success('Sprint completado correctamente.');
      setCompleteOpen(false);
      setDetail(null);
      await loadSprints();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSavingAction(false);
    }
  }

  async function handleChangeStatus(sprint: SprintItem, status: SprintStatus) {
    if (!activeCompany || !projectId) return;
    try {
      await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${sprint.id}`,
        { status }
      );
      toast.success(
        status === SprintStatus.ACTIVE
          ? `Sprint "${sprint.name}" iniciado.`
          : `Sprint "${sprint.name}" completado.`
      );
      loadSprints();
    } catch {
      // Interceptor muestra Toast
    }
  }

  async function handleDelete(sprint: SprintItem) {
    if (!activeCompany || !projectId) return;
    if (
      !(await confirm({
        title: 'Eliminar sprint',
        message: `¿Eliminar el sprint "${sprint.name}"? Sus ítems volverán al backlog (sin eliminarse).`,
        confirmLabel: 'Eliminar',
      }))
    ) {
      return;
    }
    await api.delete(
      `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${sprint.id}`
    );
    toast.success('Sprint eliminado.');
    loadSprints();
  }

  if (!activeCompany || !projectId) return null;

  return (
    <div className="p-5 sm:p-6 max-w-[1200px] mx-auto space-y-5">
      <nav className="flex items-center gap-2 text-xs text-secondary">
        <Link to="/manager/projects" className="hover:text-primary">
          {activeCompany.name}
        </Link>
        <span>/</span>
        <span className="text-secondary">{activeProject?.name || 'Proyecto'}</span>
        <span>/</span>
        <span className="text-primary font-medium">Sprints</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary flex items-center gap-2">
            <Timer className="h-5 w-5 text-accent" />
            <span>Gestión de Sprints</span>
          </h1>
          <p className="text-xs text-secondary mt-0.5">
            Planifica iteraciones, inicia sprints activos y monitorea el avance en Story Points.
          </p>
        </div>

        <Can permission="sprint.manage">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo Sprint</span>
          </button>
        </Can>
      </div>

      {loading ? (
        <div className="p-8 text-sm text-secondary">Cargando sprints...</div>
      ) : sprints.length === 0 ? (
        <div className="rounded-xl border border-border-default bg-surface p-12 text-center">
          <Timer className="mx-auto h-10 w-10 text-muted mb-3" />
          <p className="text-sm font-medium text-primary">No hay sprints creados aún</p>
          <p className="mt-1 text-xs text-secondary">
            Crea tu primer sprint para organizar las entregas en el tablero Kanban.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sprints.map((s) => {
            const pct =
              s.total_story_points > 0
                ? Math.round((s.completed_story_points / s.total_story_points) * 100)
                : s.work_items_count > 0
                  ? Math.round((s.completed_items_count / s.work_items_count) * 100)
                  : 0;
            return (
              <div
                key={s.id}
                className="rounded-xl border border-border-default bg-surface p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-base font-semibold text-primary">{s.name}</h2>
                      <Badge
                        variant={
                          s.status === SprintStatus.ACTIVE
                            ? 'info'
                            : s.status === SprintStatus.COMPLETED
                              ? 'success'
                              : 'neutral'
                        }
                      >
                        {s.status}
                      </Badge>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-secondary">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>
                        {s.start_date} → {s.end_date}
                      </span>
                    </p>
                    {s.goal && <p className="mt-2 text-xs text-secondary">{s.goal}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => showDetail(s)}
                      className="inline-flex h-8 items-center rounded-lg border border-border-default px-3 text-xs text-primary hover:bg-surface-subtle"
                    >
                      Ver detalle
                    </button>
                    <Can permission="sprint.manage">
                      {s.status === SprintStatus.PLANNED && (
                        <button
                          type="button"
                          onClick={() => handleChangeStatus(s, SprintStatus.ACTIVE)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-accent-fg hover:bg-accent-hover transition"
                        >
                          <Play className="h-3 w-3" />
                          <span>Iniciar Sprint</span>
                        </button>
                      )}
                      {s.status === SprintStatus.ACTIVE && (
                        <button
                          type="button"
                          onClick={() => openComplete(s)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-success/40 bg-success/10 px-3 text-xs font-medium text-success hover:bg-success/20 transition"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Completar Sprint</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(s)}
                        className="rounded-lg p-1.5 text-secondary hover:bg-danger/10 hover:text-danger transition"
                        title="Eliminar sprint"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </Can>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-secondary tabular-nums">
                    <span>
                      {s.completed_items_count}/{s.work_items_count} ítems completados ·{' '}
                      {s.completed_story_points}/{s.total_story_points} pts
                    </span>
                    <span className="font-semibold text-primary">{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-canvas overflow-hidden border border-border-default">
                    <div
                      className={`h-full rounded-full transition-all ${
                        s.status === SprintStatus.COMPLETED ? 'bg-success' : 'bg-accent'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {detailLoading && (
        <div className="rounded-xl border border-border-default bg-surface p-6 text-sm text-secondary">
          Cargando detalle del Sprint...
        </div>
      )}

      {detail && (
        <section className="space-y-4 rounded-xl border border-border-default bg-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted">Detalle del Sprint</p>
              <h2 className="mt-1 text-lg font-semibold text-primary">{detail.name}</h2>
              {detail.goal && <p className="mt-1 text-sm text-secondary">{detail.goal}</p>}
              <p className="mt-1 text-xs text-secondary">{detail.start_date} → {detail.end_date}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate(`/manager/projects/${projectId}/board`)}
                className="h-9 rounded-lg border border-border-default px-3 text-xs text-primary hover:bg-surface-subtle"
              >
                Abrir Sprint Board
              </button>
              <Can permission="sprint.manage">
                <button
                  type="button"
                  onClick={() => {
                    setParticipantIds(detail.participants.map((participant) => participant.user_id));
                    setParticipantsOpen(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default px-3 text-xs text-primary hover:bg-surface-subtle"
                >
                  <Users className="h-3.5 w-3.5" /> Participantes
                </button>
                <button
                  type="button"
                  onClick={openSettings}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default px-3 text-xs text-primary hover:bg-surface-subtle"
                >
                  <Settings2 className="h-3.5 w-3.5" /> Configurar
                </button>
              </Can>
              {(hasProjectPermission('sprint.manage') || hasProjectPermission('workitem.edit')) && (
                <button
                  type="button"
                  onClick={openAddItems}
                  disabled={savingAction}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Agregar tarea al Sprint
                </button>
              )}
              <Can permission="workitem.create">
                <button
                  type="button"
                  onClick={() => setCreateItemOpen(true)}
                  className="h-9 rounded-lg border border-accent/40 px-3 text-xs text-accent hover:bg-accent/10"
                >
                  Crear nueva aquí
                </button>
              </Can>
              <button type="button" onClick={() => setDetail(null)} aria-label="Cerrar detalle" className="rounded-lg p-2 text-secondary hover:bg-surface-subtle">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            <div className="rounded-lg border border-border-default bg-canvas p-3">
              <p className="text-xs text-secondary">Tareas</p>
              <p className="mt-1 text-lg font-semibold text-primary">{detail.completed_items}/{detail.total_items}</p>
            </div>
            <div className="rounded-lg border border-border-default bg-canvas p-3">
              <p className="text-xs text-secondary">Story points</p>
              <p className="mt-1 text-lg font-semibold text-primary">
                {detail.total_points} / {detail.capacity_points ?? 'Sin límite'}
              </p>
              {detail.capacity_points != null && (
                <div className="mt-2 h-1.5 overflow-hidden rounded bg-surface-subtle">
                  <div className={`h-full ${detail.total_points > detail.capacity_points ? 'bg-danger' : 'bg-accent'}`} style={{ width: `${detail.capacity_points ? Math.min(100, detail.total_points / detail.capacity_points * 100) : 0}%` }} />
                </div>
              )}
            </div>
            <div className="rounded-lg border border-border-default bg-canvas p-3">
              <p className="text-xs text-secondary">Horas asignadas / restantes</p>
              <p className="mt-1 text-lg font-semibold text-primary">
                {detail.total_hours} / {detail.remaining_hours}h
              </p>
              <p className="text-xs text-muted">Capacidad: {detail.capacity_hours ?? 'Sin límite'}h</p>
            </div>
            <div className="rounded-lg border border-border-default bg-canvas p-3">
              <p className="text-xs text-secondary">Bloqueadas · participantes</p>
              <p className="mt-1 text-lg font-semibold text-primary">{detail.blocked_items} · {detail.participants.length}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {detail.participants.map((participant) => (
                  <span key={participant.user_id} title={`${participant.name} · ${participant.role_name || 'Miembro'}`} className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/15 text-[10px] font-semibold text-accent">
                    {participant.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-border-default bg-canvas p-3">
              <p className="text-xs text-secondary">Horas trabajadas · disponibles</p>
              <p className="mt-1 text-lg font-semibold text-primary">
                {capacityLoading ? '…' : capacity ? `${capacity.logged_hours} / ${capacity.available_capacity_hours}h` : 'Sin datos'}
              </p>
              <p className="text-xs text-muted">
                {capacity ? `${capacity.remaining_capacity_hours} h de capacidad restante` : 'Revisa la migración de worklogs.'}
              </p>
            </div>
          </div>
          {capacity?.team.length ? (
            <div className="flex flex-wrap gap-2 text-[11px] text-secondary">
              {capacity.team.map((member) => (
                <span key={member.user_id} className="rounded-full border border-border-default bg-canvas px-2.5 py-1">
                  {member.full_name}: {member.available_hours_today} h hoy
                  {member.carryover_hours > 0 ? ` · +${member.carryover_hours} h carryover` : ''}
                </span>
              ))}
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-lg border border-border-default">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-surface-subtle text-secondary">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Tarea</th>
                  <th className="px-3 py-2.5 font-medium">Estado</th>
                  <th className="px-3 py-2.5 font-medium">Asignado a</th>
                  <th className="px-3 py-2.5 font-medium">Pts / Horas</th>
                  <th className="px-3 py-2.5 font-medium">Bloqueo</th>
                  {(hasProjectPermission('sprint.manage') || hasProjectPermission('workitem.edit')) && <th className="px-3 py-2.5" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {detail.work_items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5 text-primary">{item.title}</td>
                    <td className="px-3 py-2.5 text-secondary">{item.state}</td>
                    <td className="px-3 py-2.5 text-secondary">{item.assignee_name || 'Sin asignar'}</td>
                    <td className="px-3 py-2.5 text-secondary">{item.story_points ?? '—'} / {item.estimated_hours ?? '—'}h</td>
                    <td className="px-3 py-2.5">{item.is_blocked ? <Badge variant="danger">Bloqueada</Badge> : <span className="text-muted">—</span>}</td>
                    {(hasProjectPermission('sprint.manage') || hasProjectPermission('workitem.edit')) && (
                      <td className="px-3 py-2.5 text-right">
                        <button type="button" onClick={() => removeItem(item)} className="text-xs text-secondary hover:text-danger">Sacar del Sprint</button>
                      </td>
                    )}
                  </tr>
                ))}
                {!detail.work_items.length && (
                  <tr><td colSpan={6} className="px-3 py-8 text-center text-secondary">Este Sprint todavía no tiene tareas.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Modal
        open={modalOpen}
        title="Nuevo Sprint"
        subtitle="Define el nombre, objetivo y rango de fechas de la iteración."
        maxWidthClass="max-w-md"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Nombre *</label>
            <input
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Sprint 15"
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Objetivo</label>
            <textarea
              rows={2}
              value={form.goal}
              onChange={(e) => setForm({ ...form, goal: e.target.value })}
              placeholder="Entregar el módulo de facturación electrónica"
              className="w-full rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary focus:border-accent focus:outline-none resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Inicio *</label>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">Fin *</label>
              <input
                type="date"
                required
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary focus:border-accent focus:outline-none"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-default">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs text-primary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {saving ? 'Creando...' : 'Crear Sprint'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={settingsOpen}
        title="Configurar Sprint"
        subtitle="Ajusta objetivo, calendario, capacidad, límites WIP y rollover."
        maxWidthClass="max-w-2xl"
        onClose={() => setSettingsOpen(false)}
      >
        <form onSubmit={saveSettings} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-secondary sm:col-span-2">
              Nombre
              <input required minLength={2} maxLength={100} value={settingsForm.name} onChange={(event) => setSettingsForm({ ...settingsForm, name: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
            </label>
            <label className="text-xs font-medium text-secondary sm:col-span-2">
              Objetivo
              <textarea rows={2} maxLength={500} value={settingsForm.goal} onChange={(event) => setSettingsForm({ ...settingsForm, goal: event.target.value })} className="mt-1 w-full rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary" />
            </label>
            <label className="text-xs font-medium text-secondary">
              Fecha de inicio
              <input required type="date" value={settingsForm.start_date} onChange={(event) => setSettingsForm({ ...settingsForm, start_date: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary" />
            </label>
            <label className="text-xs font-medium text-secondary">
              Fecha de fin
              <input required type="date" min={settingsForm.start_date} value={settingsForm.end_date} onChange={(event) => setSettingsForm({ ...settingsForm, end_date: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary" />
            </label>
            <label className="text-xs font-medium text-secondary">
              Capacidad (story points)
              <input type="number" min="0" step="0.5" value={settingsForm.capacity_points} onChange={(event) => setSettingsForm({ ...settingsForm, capacity_points: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
            </label>
            <label className="text-xs font-medium text-secondary">
              Capacidad (horas)
              <input type="number" min="0" step="0.5" value={settingsForm.capacity_hours} onChange={(event) => setSettingsForm({ ...settingsForm, capacity_hours: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
            </label>
            <label className="text-xs font-medium text-secondary sm:col-span-2">
              Límites WIP por estado (JSON)
              <textarea rows={4} value={settingsForm.wip_limits} onChange={(event) => setSettingsForm({ ...settingsForm, wip_limits: event.target.value })} placeholder='{"ACTIVE": 5, "RESOLVED": 3}' className="mt-1 w-full rounded-lg border border-border-default bg-canvas p-3 font-mono text-xs text-primary" />
            </label>
            <label className="flex items-center gap-2 text-xs text-secondary sm:col-span-2">
              <input type="checkbox" checked={settingsForm.auto_rollover_incomplete} onChange={(event) => setSettingsForm({ ...settingsForm, auto_rollover_incomplete: event.target.checked })} />
              Proponer automáticamente el traslado de tareas incompletas al siguiente Sprint
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-border-default pt-3">
            <button type="button" onClick={() => setSettingsOpen(false)} className="h-9 rounded-lg border border-border-default px-4 text-xs text-primary">Cancelar</button>
            <button type="submit" disabled={savingAction || settingsForm.end_date < settingsForm.start_date} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">
              {savingAction ? 'Guardando...' : 'Guardar configuración'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addItemsOpen}
        title="Agregar tareas al Sprint"
        subtitle={`${selectedItemIds.length} seleccionadas · solo se muestran tareas sin Sprint`}
        maxWidthClass="max-w-2xl"
        onClose={() => setAddItemsOpen(false)}
      >
        <div className="max-h-[55vh] space-y-2 overflow-y-auto">
          {availableItems.map((item) => (
            <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border-default p-3 hover:bg-surface-subtle">
              <input type="checkbox" checked={selectedItemIds.includes(item.id)} onChange={() => setSelectedItemIds((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])} />
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium text-primary">{item.title}</span>
                <span className="mt-1 block text-[11px] text-secondary">{item.type} · {item.state} · {item.assignee_name || 'Sin asignar'}</span>
              </span>
            </label>
          ))}
          {!availableItems.length && <p className="py-8 text-center text-sm text-secondary">No hay tareas disponibles en el Backlog.</p>}
        </div>
        <div className="mt-4 flex justify-end gap-2 border-t border-border-default pt-3">
          <button type="button" onClick={() => setAddItemsOpen(false)} className="h-9 rounded-lg border border-border-default px-4 text-xs text-primary">Cancelar</button>
          <button type="button" disabled={savingAction || !selectedItemIds.length} onClick={addSelectedItems} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">
            Agregar {selectedItemIds.length} tareas
          </button>
        </div>
      </Modal>

      <Modal
        open={participantsOpen}
        title="Participantes del Sprint"
        subtitle="Selecciona a los miembros activos que trabajarán en esta iteración."
        maxWidthClass="max-w-xl"
        onClose={() => setParticipantsOpen(false)}
      >
        <form onSubmit={saveParticipants} className="space-y-4">
          <div className="max-h-[55vh] space-y-2 overflow-y-auto">
            {members.map((member) => (
              <label key={member.user_id} className="flex items-center gap-3 rounded-lg border border-border-default p-3 text-xs text-primary">
                <input type="checkbox" checked={participantIds.includes(member.user_id)} onChange={() => setParticipantIds((current) => current.includes(member.user_id) ? current.filter((id) => id !== member.user_id) : [...current, member.user_id])} />
                <span>{member.full_name}</span>
                <span className="ml-auto text-secondary">{member.role_name}</span>
              </label>
            ))}
            {!members.length && <p className="text-sm text-secondary">No hay miembros disponibles.</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-border-default pt-3">
            <button type="button" onClick={() => setParticipantsOpen(false)} className="h-9 rounded-lg border border-border-default px-4 text-xs text-primary">Cancelar</button>
            <button type="submit" disabled={savingAction} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">{savingAction ? 'Guardando...' : 'Guardar participantes'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={completeOpen}
        title="Completar Sprint"
        subtitle="Elige qué hacer con las tareas que todavía no están resueltas o cerradas."
        maxWidthClass="max-w-lg"
        onClose={() => setCompleteOpen(false)}
      >
        <form onSubmit={completeSelectedSprint} className="space-y-4">
          <label className="flex items-start gap-3 rounded-lg border border-border-default p-3 text-xs text-primary">
            <input type="radio" checked={incompleteAction === 'MOVE_TO_BACKLOG'} onChange={() => setIncompleteAction('MOVE_TO_BACKLOG')} />
            <span>Devolver las tareas incompletas al Backlog</span>
          </label>
          <label className="flex items-start gap-3 rounded-lg border border-border-default p-3 text-xs text-primary">
            <input type="radio" checked={incompleteAction === 'MOVE_TO_NEXT_SPRINT'} onChange={() => setIncompleteAction('MOVE_TO_NEXT_SPRINT')} />
            <span>Moverlas a otro Sprint planificado</span>
          </label>
          {incompleteAction === 'MOVE_TO_NEXT_SPRINT' && (
            <select required value={targetSprintId} onChange={(event) => setTargetSprintId(event.target.value)} className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary">
              <option value="">Selecciona el Sprint destino</option>
              {sprints.filter((sprint) => sprint.id !== detail?.id && sprint.status === SprintStatus.PLANNED).map((sprint) => <option key={sprint.id} value={sprint.id}>{sprint.name}</option>)}
            </select>
          )}
          <div className="flex justify-end gap-2 border-t border-border-default pt-3">
            <button type="button" onClick={() => setCompleteOpen(false)} className="h-9 rounded-lg border border-border-default px-4 text-xs text-primary">Cancelar</button>
            <button type="submit" disabled={savingAction || (incompleteAction === 'MOVE_TO_NEXT_SPRINT' && !targetSprintId)} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">{savingAction ? 'Completando...' : 'Completar Sprint'}</button>
          </div>
        </form>
      </Modal>

      {detail && activeCompany && (
        <WorkItemModal
          open={createItemOpen}
          companyId={activeCompany.id}
          projectId={projectId}
          processTemplate={activeProject?.process_template}
          defaultSprintId={detail.id}
          onClose={() => setCreateItemOpen(false)}
          onSaved={async () => {
            await Promise.all([loadSprints(), loadDetail(detail.id)]);
          }}
        />
      )}
    </div>
  );
}
