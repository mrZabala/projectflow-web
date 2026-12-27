import React, { useCallback, useEffect, useState } from 'react';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import {
  BellRing,
  BookOpen,
  Check,
  Code2,
  ExternalLink,
  FolderTree,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  Link2,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../../api/client';
import {
  AccountType,
  GitLinkType,
  GitProvider,
  GitPrCheckState,
  GitPrReviewState,
  GitPrStatus,
  ProcessTemplate,
  WorkItemState,
  WorkItemType,
} from '../../../constants/enums';
import { useAuth } from '../../../context/AuthContext';
import { useProjectPermissions } from '../../../context/ProjectPermissionsContext';
import { getProcessTemplateConfig, getWorkItemTypeLabel } from '../config/processTemplates';
import { CreateDependencyModal } from './CreateDependencyModal';
import { WorkItemModal } from './WorkItemModal';
import { WorkItemProductivityPanel } from './WorkItemProductivityPanel';
import {
  AreaPathItem,
  BacklogItem,
  ProjectMemberItem,
  SprintItem,
  WorkItemDetail,
  WorkItemDevLink,
  WorkItemRow,
} from '../types';

interface WorkItemDetailModalProps {
  open: boolean;
  companyId: string;
  projectId: string;
  itemId: string | null;
  processTemplate?: ProcessTemplate;
  showSprintSelection?: boolean;
  onClose: () => void;
  onUpdated: () => void;
  onOpenItem?: (nextItemId: string) => void;
}

function getInitials(name?: string | null) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

function formatRelative(iso: string) {
  const mins = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `hace ${hrs} hora${hrs === 1 ? '' : 's'}`;
  const days = Math.floor(hrs / 24);
  return `hace ${days} día${days === 1 ? '' : 's'}`;
}

function getPriorityPillStyle(p: number) {
  if (p === 1) return 'border-danger/40 bg-danger/15 text-danger';
  if (p === 2) return 'border-warning/40 bg-warning/15 text-warning';
  if (p === 3) return 'border-accent/40 bg-accent/15 text-accent';
  return 'border-border-default bg-surface-subtle text-secondary';
}

function getStateDot(st: WorkItemState) {
  if (st === WorkItemState.ACTIVE) return 'bg-accent-hover';
  if (st === WorkItemState.RESOLVED) return 'bg-success';
  if (st === WorkItemState.CLOSED) return 'bg-success';
  return 'bg-inset';
}

export function WorkItemDetailModal({
  open,
  companyId,
  projectId,
  itemId,
  processTemplate,
  showSprintSelection = true,
  onClose,
  onUpdated,
  onOpenItem,
}: WorkItemDetailModalProps) {
  const { user } = useAuth();
  const { hasProjectPermission } = useProjectPermissions();
  const tpl = getProcessTemplateConfig(processTemplate);
  const canSelectSprint = showSprintSelection && tpl.hasSprints;
  const canEdit = hasProjectPermission('workitem.edit');

  const [detail, setDetail] = useState<WorkItemDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [state, setState] = useState<WorkItemState>(WorkItemState.NEW);
  const [reason, setReason] = useState('New');
  const [priority, setPriority] = useState(2);
  const [effort, setEffort] = useState('');
  const [storyPoints, setStoryPoints] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('');
  const [remainingHours, setRemainingHours] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [directAssignmentEnabled, setDirectAssignmentEnabled] = useState(false);
  const [areaPathId, setAreaPathId] = useState('');
  const [sprintId, setSprintId] = useState('');
  const [backlogId, setBacklogId] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [waitingClient,setWaitingClient]=useState(false);
  const [waitingReason,setWaitingReason]=useState('');

  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [worklogHours, setWorklogHours] = useState('');
  const [worklogDate, setWorklogDate] = useState('');
  const [worklogNote, setWorklogNote] = useState('');
  const [savingWorklog, setSavingWorklog] = useState(false);

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkType, setLinkType] = useState<'RELATED' | 'PARENT' | 'CHILD'>('RELATED');
  const [allItems, setAllItems] = useState<WorkItemRow[]>([]);
  const [depModalOpen, setDepModalOpen] = useState(false);
  const [createChildOpen, setCreateChildOpen] = useState(false);
  const [nudgeBlockerId, setNudgeBlockerId] = useState<string | null>(null);
  const [nudgeMessage, setNudgeMessage] = useState('');
  const [sendingNudge, setSendingNudge] = useState(false);

  const [devLinks, setDevLinks] = useState<WorkItemDevLink[]>([]);
  const [devFormOpen, setDevFormOpen] = useState(false);
  const [devForm, setDevForm] = useState({
    link_type: GitLinkType.PULL_REQUEST,
    provider: GitProvider.GITHUB,
    external_id: '',
    title: '',
    url: '',
    pr_status: GitPrStatus.OPEN,
  });
  const [savingDevLink, setSavingDevLink] = useState(false);

  const [members, setMembers] = useState<ProjectMemberItem[]>([]);
  const [sprints, setSprints] = useState<SprintItem[]>([]);
  const [backlogs, setBacklogs] = useState<BacklogItem[]>([]);
  const [areaPaths, setAreaPaths] = useState<AreaPathItem[]>([]);

  const loadDetail = useCallback(async () => {
    if (!itemId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}`
      );
      const d: WorkItemDetail = data.data;
      setDetail(d);
      setTitle(d.title);
      setDescription(d.description || '');
      setState(d.state);
      setReason(d.reason || 'New');
      setPriority(d.priority);
      setEffort(d.effort !== null && d.effort !== undefined ? String(d.effort) : '');
      setStoryPoints(
        d.story_points !== null && d.story_points !== undefined ? String(d.story_points) : ''
      );
      setEstimatedHours(
        d.estimated_hours !== null && d.estimated_hours !== undefined
          ? String(d.estimated_hours)
          : ''
      );
      setRemainingHours(
        d.remaining_hours !== null && d.remaining_hours !== undefined
          ? String(d.remaining_hours)
          : ''
      );
      setAssignedTo(d.assigned_to || '');
      setDirectAssignmentEnabled(Boolean(d.assigned_to));
      setAreaPathId(d.area_path_id || '');
      setSprintId(d.sprint_id || '');
      setBacklogId(d.backlog_id || '');
      setTags(d.tags || []);
      setWaitingClient(Boolean(d.is_waiting_client));
      setWaitingReason(d.waiting_client_reason || '');
    } finally {
      setLoading(false);
    }
  }, [companyId, projectId, itemId]);

  useEffect(() => {
    if (!open || !itemId) return;
    setCommentText('');
    setLinkOpen(false);
    setDevFormOpen(false);
    loadDetail();
    api
      .get(`/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/dev-links`)
      .then(({ data }) => setDevLinks(data?.data || []))
      .catch(() => setDevLinks([]));
    Promise.all([
      api.get(`/api/companies/${companyId}/projects/${projectId}/members`, {
        params: { page: 1, limit: 100 },
      }),
      api.get(`/api/companies/${companyId}/projects/${projectId}/sprints`),
      api.get(`/api/companies/${companyId}/projects/${projectId}/backlogs`),
      api.get(`/api/companies/${companyId}/projects/${projectId}/area-paths`),
    ])
      .then(([m, s, b, a]) => {
        setMembers(m.data?.data || []);
        setSprints(s.data?.data || []);
        setBacklogs(b.data?.data || []);
        setAreaPaths(a.data?.data || []);
      })
      .catch(() => {});
  }, [open, itemId, companyId, projectId, loadDetail]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !itemId) return null;

  async function toggleWaitingClient(next:boolean) {
    try {
      await api.patch(`/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/waiting-client`, {
        is_waiting_client: next,
        reason: waitingReason.trim() || undefined,
      });
      setWaitingClient(next);
      toast.success(next ? 'La tarea quedó esperando al cliente.' : 'La espera del cliente finalizó.');
      onUpdated();
    } catch {}
  }

  async function handleSaveAndClose() {
    if (!canEdit || !itemId) {
      onClose();
      return;
    }
    if (!title.trim()) {
      toast.error('El título es obligatorio.');
      return;
    }
    setSaving(true);
    try {
      await api.patch(
        `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}`,
        {
          title: title.trim(),
          description: description.trim() || null,
          state,
          reason: reason.trim() || 'New',
          priority: Number(priority),
          effort: effort.trim() === '' ? null : Number(effort),
          story_points: storyPoints.trim() === '' ? null : Number(storyPoints),
          estimated_hours: estimatedHours.trim() === '' ? null : Number(estimatedHours),
          remaining_hours: remainingHours.trim() === '' ? null : Number(remainingHours),
          assigned_to: assignedTo || null,
          area_path_id: areaPathId || null,
          sprint_id: sprintId || null,
          backlog_id: backlogId || null,
          tags,
        }
      );
      toast.success('Work Item guardado.');
      onUpdated();
      onClose();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSaving(false);
    }
  }

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim() || !itemId) return;
    setPostingComment(true);
    try {
      const { data } = await api.post(
        `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/comments`,
        { content: commentText.trim() }
      );
      setDetail((prev) =>
        prev ? { ...prev, comments: [...prev.comments, data.data] } : prev
      );
      setCommentText('');
    } finally {
      setPostingComment(false);
    }
  }

  async function handleSubmitWorklog(e: React.FormEvent) {
    e.preventDefault();
    const hours = Number(worklogHours);
    if (!itemId || !Number.isFinite(hours) || hours <= 0 || hours > 24) {
      toast.error('Registra una cantidad de horas mayor que 0 y hasta 24.');
      return;
    }
    setSavingWorklog(true);
    try {
      await api.post(
        `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/worklogs`,
        {
          hours_logged: hours,
          note: worklogNote.trim() || undefined,
          work_date: worklogDate || undefined,
        }
      );
      toast.success(`${hours} h registradas en esta tarea.`);
      setWorklogHours('');
      setWorklogDate('');
      setWorklogNote('');
      onUpdated();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSavingWorklog(false);
    }
  }

  async function openLinkPicker() {
    setLinkOpen(true);
    try {
      const { data } = await api.get(
        `/api/companies/${companyId}/projects/${projectId}/work-items`
      );
      const list = (data.data || []).filter((w: WorkItemRow) => w.id !== itemId);
      setAllItems(list);
      setLinkTargetId(list[0]?.id || '');
    } catch {
      setAllItems([]);
    }
  }

  async function handleAddLink() {
    if (!itemId || !linkTargetId) return;
    try {
      await api.post(
        `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/links`,
        { target_item_id: linkTargetId, link_type: linkType }
      );
      toast.success('Vínculo agregado.');
      setLinkOpen(false);
      loadDetail();
    } catch {
      // Interceptor muestra Toast
    }
  }

  async function handleRemoveLink(linkId: string) {
    if (!itemId) return;
    await api.delete(
      `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/links/${linkId}`
    );
    loadDetail();
    onUpdated();
  }

  async function sendBlockerNudge(blockerId: string) {
    if (!itemId || !detail) return;
    setSendingNudge(true);
    try {
      await api.post(
        `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/nudge-blocker`,
        { blocker_item_id: blockerId, message: nudgeMessage.trim() || undefined }
      );
      toast.success('Toque enviado; quedó registrado en la tarea bloqueadora.');
      setNudgeBlockerId(null);
      setNudgeMessage('');
      await loadDetail();
    } catch (error) {
      if (error instanceof AxiosError && error.response?.status === 429) {
        const seconds = Number(error.response.data?.retry_after_seconds || 0);
        const remaining = seconds >= 3600
          ? `${Math.ceil(seconds / 3600)} h`
          : `${Math.max(1, Math.ceil(seconds / 60))} min`;
        toast.error(`Ya enviaste un toque. Intenta de nuevo en ${remaining}.`);
      } else {
        toast.error('No se pudo enviar el toque.');
      }
    } finally {
      setSendingNudge(false);
    }
  }

  async function handleAddDevLink(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId) return;
    setSavingDevLink(true);
    try {
      await api.post(
        `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/dev-links`,
        {
          provider: devForm.provider,
          link_type: devForm.link_type,
          external_id: devForm.external_id.trim(),
          title: devForm.title.trim(),
          url: devForm.url.trim(),
          pr_status: devForm.link_type === GitLinkType.PULL_REQUEST ? devForm.pr_status : null,
        }
      );
      toast.success('Vínculo de desarrollo agregado.');
      setDevFormOpen(false);
      setDevForm({
        link_type: GitLinkType.PULL_REQUEST,
        provider: GitProvider.GITHUB,
        external_id: '',
        title: '',
        url: '',
        pr_status: GitPrStatus.OPEN,
      });
      const { data } = await api.get(
        `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/dev-links`
      );
      setDevLinks(data?.data || []);
    } finally {
      setSavingDevLink(false);
    }
  }

  async function handleRemoveDevLink(devLinkId: string) {
    if (!itemId) return;
    await api.delete(
      `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}/dev-links/${devLinkId}`
    );
    setDevLinks((prev) => prev.filter((d) => d.id !== devLinkId));
  }

  function addTag() {
    const clean = newTag.trim().replace(/^#/, '');
    if (clean && !tags.includes(clean)) setTags((prev) => [...prev, clean]);
    setNewTag('');
  }

  const assignedName =
    members.find((m) => m.user_id === assignedTo)?.full_name || detail?.assignee_name;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1220px] max-h-[90vh] flex flex-col rounded-xl border border-border-default bg-card shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {loading || !detail ? (
          <div className="h-96 flex items-center justify-center text-sm text-secondary">
            Cargando detalle del Work Item...
          </div>
        ) : (
          <>
            {/* HEADER */}
            <div className="shrink-0 px-6 pt-5 pb-4 space-y-3 border-b border-border-default">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-accent/35 bg-accent/15 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-accent uppercase">
                  <BookOpen className="h-3 w-3" />
                  <span>
                    {detail.type === WorkItemType.USER_STORY
                      ? 'USER STORY'
                      : getWorkItemTypeLabel(detail.type, tpl)}{' '}
                    {detail.backlog_order}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg p-1 text-secondary hover:bg-surface-subtle hover:text-primary transition"
                  aria-label="Cerrar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <input
                type="text"
                disabled={!canEdit}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-transparent text-xl sm:text-2xl font-bold text-primary border border-transparent hover:border-border-default focus:border-accent focus:bg-canvas rounded-lg px-2 py-0.5 -ml-2 focus:outline-none disabled:cursor-default"
              />

              {/* Assignee, comments, tags & Save and Close */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {detail.type === WorkItemType.USER_STORY ? (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border-default bg-canvas px-2.5 py-1.5">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                        <input
                          type="checkbox"
                          checked={directAssignmentEnabled}
                          disabled={!canEdit}
                          onChange={(event) => {
                            setDirectAssignmentEnabled(event.target.checked);
                            if (!event.target.checked) setAssignedTo('');
                          }}
                          className="accent-accent"
                        />
                        Asignar historia directamente
                      </label>
                      {directAssignmentEnabled ? (
                        <select
                          disabled={!canEdit}
                          value={assignedTo}
                          onChange={(e) => setAssignedTo(e.target.value)}
                          aria-label="Responsable de la historia"
                          className="max-w-40 bg-transparent text-xs font-medium text-primary focus:outline-none disabled:opacity-70 cursor-pointer"
                        >
                          <option value="" className="bg-canvas">Selecciona responsable</option>
                          {members.map((m) => (
                            <option key={m.user_id} value={m.user_id} className="bg-canvas">
                              {m.full_name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[11px] text-muted">Opcional</span>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-lg border border-border-default bg-canvas pl-1.5 pr-2 py-1">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-hover text-[11px] font-semibold text-accent-fg">
                        {getInitials(assignedName)}
                      </span>
                      <select
                        disabled={!canEdit}
                        value={assignedTo}
                        onChange={(e) => setAssignedTo(e.target.value)}
                        aria-label="Asignado a"
                        className="bg-transparent text-xs font-medium text-primary focus:outline-none disabled:opacity-70 cursor-pointer"
                      >
                        <option value="" className="bg-canvas">Sin asignar</option>
                        {members.map((m) => (
                          <option key={m.user_id} value={m.user_id} className="bg-canvas">
                            {m.full_name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {canEdit && detail.type === WorkItemType.USER_STORY && (
                    <button
                      type="button"
                      onClick={() => setCreateChildOpen(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border-default px-2.5 py-1.5 text-xs font-medium text-secondary hover:border-accent/50 hover:text-accent"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Dividir en tareas
                    </button>
                  )}

                  <span className="inline-flex items-center gap-1.5 text-secondary">
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>{detail.comments.length} comentarios</span>
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded border border-border-default bg-surface-subtle px-2 py-0.5 text-[11px] text-secondary"
                      >
                        #{t}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                            className="text-muted hover:text-danger ml-0.5"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                    {canEdit && (
                      <input
                        type="text"
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addTag();
                          }
                        }}
                        placeholder="+ #tag"
                        className="h-6 w-20 rounded border border-dashed border-border-default bg-transparent px-2 text-[11px] text-secondary placeholder:text-muted focus:border-accent focus:outline-none"
                      />
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={handleSaveAndClose}
                      disabled={saving}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{saving ? 'Guardando...' : 'Save and Close'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* SUB-HEADER BAR */}
            <div className="shrink-0 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border-default bg-surface-subtle px-6 py-2.5 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-muted">Estado:</span>
                <span className={`h-2 w-2 rounded-full ${getStateDot(state)}`} />
                <select
                  disabled={!canEdit}
                  value={state}
                  onChange={(e) => setState(e.target.value as WorkItemState)}
                  className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer disabled:opacity-75"
                >
                  {Object.values(WorkItemState).map((st) => (
                    <option key={st} value={st} className="bg-canvas">
                      {tpl.stateLabels[st] || st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-muted">Razón:</span>
                <input
                  disabled={!canEdit}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-28 bg-transparent font-medium text-primary focus:bg-canvas focus:px-1.5 rounded focus:outline-none disabled:opacity-75"
                />
              </div>

              {canEdit && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleWaitingClient(!waitingClient)}
                    className={`rounded-md border px-2 py-1 text-[11px] ${
                      waitingClient
                        ? 'border-warning/40 bg-warning/10 text-warning'
                        : 'border-border-default text-secondary'
                    }`}
                  >
                    {waitingClient ? '⏳ Esperando cliente' : 'Marcar esperando cliente'}
                  </button>
                  {waitingClient && (
                    <input
                      value={waitingReason}
                      onChange={(e) => setWaitingReason(e.target.value)}
                      onBlur={() => toggleWaitingClient(true)}
                      placeholder="Motivo..."
                      className="w-36 rounded border border-border-default bg-canvas px-2 py-1 text-[11px] text-primary"
                    />
                  )}
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <FolderTree className="h-3.5 w-3.5 text-muted" />
                <span className="text-muted">Área:</span>
                <select
                  disabled={!canEdit}
                  value={areaPathId}
                  onChange={(e) => setAreaPathId(e.target.value)}
                  className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer disabled:opacity-75 max-w-[200px]"
                >
                  <option value="" className="bg-canvas">Sin área</option>
                  {areaPaths.map((a) => (
                    <option key={a.id} value={a.id} className="bg-canvas">
                      {a.full_path}
                    </option>
                  ))}
                </select>
              </div>

              {canSelectSprint && <div className="flex items-center gap-1.5">
                <RefreshCw className="h-3.5 w-3.5 text-muted" />
                <span className="text-muted">Iteración:</span>
                <select
                  disabled={!canEdit}
                  value={sprintId}
                  onChange={(e) => setSprintId(e.target.value)}
                  className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer disabled:opacity-75"
                >
                  <option value="" className="bg-canvas">Sin asignar</option>
                  {sprints.map((s) => (
                    <option key={s.id} value={s.id} className="bg-canvas">
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>}
            </div>

            {/* 3-COLUMN BODY */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-[1.55fr_0.9fr_0.95fr] divide-y lg:divide-y-0 lg:divide-x divide-border-subtle">
              {/* Left: Descripción & Discusión */}
              <div className="p-6 space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-primary mb-2.5">Descripción</h3>
                  <textarea
                    rows={6}
                    disabled={!canEdit}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Agrega una descripción detallada o criterios de aceptación..."
                    className="w-full rounded-lg border border-border-default bg-canvas p-3.5 text-xs sm:text-[13px] text-primary leading-relaxed placeholder:text-muted focus:border-accent focus:outline-none resize-y disabled:opacity-75"
                  />
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-primary flex items-center gap-2 mb-3">
                    <MessageSquare className="h-4 w-4 text-secondary" />
                    <span>Discusión</span>
                  </h3>

                  <form onSubmit={handlePostComment} className="flex gap-3 mb-5">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-hover text-[11px] font-semibold text-accent-fg mt-0.5">
                      {getInitials(user?.full_name)}
                    </div>
                    <div className="flex-1 overflow-hidden rounded-lg border border-border-default bg-canvas focus-within:border-accent transition">
                      <textarea
                        rows={2}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Agrega un comentario..."
                        className="w-full bg-transparent p-3 text-xs text-primary placeholder:text-muted focus:outline-none resize-none"
                      />
                      <div className="flex items-center justify-end border-t border-border-default bg-surface px-3 py-1.5">
                        <button
                          type="submit"
                          disabled={postingComment || !commentText.trim()}
                          className="h-7 rounded-md border border-border-default bg-surface-subtle px-3 text-xs font-medium text-primary hover:bg-accent hover:border-accent hover:text-accent-fg transition disabled:opacity-40"
                        >
                          Comentar
                        </button>
                      </div>
                    </div>
                  </form>

                  <div className="space-y-4">
                    {detail.comments.length === 0 ? (
                      <p className="text-xs text-muted pl-10">Sin comentarios aún.</p>
                    ) : (
                      detail.comments.map((c) => (
                        <div key={c.id} className="flex gap-3">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-inset text-[11px] font-semibold text-primary mt-0.5">
                            {getInitials(c.author_name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs">
                              <span className="font-semibold text-primary">{c.author_name}</span>
                              <span className="mx-1.5 text-muted">·</span>
                              <span className="text-[11px] text-muted">
                                {formatRelative(c.created_at)}
                              </span>
                            </p>
                            <p className="mt-1 text-xs text-secondary leading-relaxed whitespace-pre-wrap">
                              {c.content}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Center: Planificación */}
              <div className="p-6">
                <h3 className="text-sm font-semibold text-primary mb-3">Planificación</h3>
                <div className="divide-y divide-border-subtle/80 text-xs">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-secondary">Prioridad:</span>
                    <select
                      disabled={!canEdit}
                      value={priority}
                      onChange={(e) => setPriority(Number(e.target.value))}
                      className={`h-7 rounded border px-2 text-[11px] font-semibold focus:outline-none cursor-pointer disabled:opacity-75 ${getPriorityPillStyle(
                        priority
                      )}`}
                    >
                      <option value={1} className="bg-canvas text-danger">1 - Crítica</option>
                      <option value={2} className="bg-canvas text-warning">2 - Alta</option>
                      <option value={3} className="bg-canvas text-accent">3 - Media</option>
                      <option value={4} className="bg-canvas text-secondary">4 - Baja</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-secondary">Esfuerzo:</span>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      disabled={!canEdit}
                      value={effort}
                      onChange={(e) => setEffort(e.target.value)}
                      placeholder="—"
                      className="w-20 bg-transparent text-right font-semibold text-primary tabular-nums focus:bg-canvas focus:px-1.5 rounded focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-secondary">Story Points:</span>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      disabled={!canEdit}
                      value={storyPoints}
                      onChange={(e) => setStoryPoints(e.target.value)}
                      placeholder="—"
                      className="w-20 bg-transparent text-right font-semibold text-primary tabular-nums focus:bg-canvas focus:px-1.5 rounded focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-secondary">Horas estimadas:</span>
                    <div className="flex items-center gap-0.5">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        disabled={!canEdit}
                        value={estimatedHours}
                        onChange={(e) => setEstimatedHours(e.target.value)}
                        placeholder="—"
                        className="w-16 bg-transparent text-right font-semibold text-primary tabular-nums focus:bg-canvas focus:px-1 rounded focus:outline-none"
                      />
                      {estimatedHours && <span className="text-secondary font-semibold">h</span>}
                    </div>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-secondary">Horas restantes:</span>
                    <div className="flex items-center gap-0.5">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        disabled={!canEdit}
                        value={remainingHours}
                        onChange={(e) => setRemainingHours(e.target.value)}
                        placeholder="—"
                        className="w-16 bg-transparent text-right font-semibold text-primary tabular-nums focus:bg-canvas focus:px-1 rounded focus:outline-none"
                      />
                      {remainingHours && <span className="text-secondary font-semibold">h</span>}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 py-2.5">
                    <span className="text-secondary shrink-0">Backlog:</span>
                    <select
                      disabled={!canEdit}
                      value={backlogId}
                      onChange={(e) => setBacklogId(e.target.value)}
                      className="h-7 max-w-[160px] rounded border border-border-default bg-canvas px-2 text-[11px] text-primary focus:border-accent focus:outline-none disabled:opacity-75 truncate"
                    >
                      <option value="">Sin asignar</option>
                      {backlogs.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Right: Despliegue, Desarrollo & Trabajo relacionado */}
              <div className="p-6 space-y-6">
                {itemId && (
                  <WorkItemProductivityPanel
                    companyId={companyId}
                    projectId={projectId}
                    itemId={itemId}
                    canEdit={canEdit}
                  />
                )}
                {(canEdit || detail.assigned_to === user?.id) && (
                  <div>
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-primary">
                      <Timer className="h-4 w-4 text-secondary" /> Registrar tiempo
                    </h3>
                    <form onSubmit={handleSubmitWorklog} className="space-y-2 rounded-lg border border-border-default bg-canvas p-3">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[11px] text-secondary">Horas
                          <input required type="number" min="0.25" max="24" step="0.25" value={worklogHours} onChange={(e) => setWorklogHours(e.target.value)} placeholder="1.5" className="mt-1 h-8 w-full rounded border border-border-default bg-surface px-2 text-xs text-primary" />
                        </label>
                        <label className="text-[11px] text-secondary">Fecha (opcional)
                          <input type="date" value={worklogDate} onChange={(e) => setWorklogDate(e.target.value)} className="mt-1 h-8 w-full rounded border border-border-default bg-surface px-2 text-[11px] text-primary" />
                        </label>
                      </div>
                      <input value={worklogNote} onChange={(e) => setWorklogNote(e.target.value)} maxLength={2000} placeholder="Nota breve (opcional)" className="h-8 w-full rounded border border-border-default bg-surface px-2 text-xs text-primary placeholder:text-muted" />
                      <button type="submit" disabled={savingWorklog || !worklogHours} className="h-8 w-full rounded-md bg-accent text-xs font-semibold text-accent-fg disabled:opacity-50">
                        {savingWorklog ? 'Registrando...' : 'Registrar horas'}
                      </button>
                    </form>
                  </div>
                )}
                <div>
                  <h3 className="text-sm font-semibold text-primary mb-2.5">Despliegue</h3>
                  <div className="rounded-lg border border-border-default bg-canvas p-3.5 text-xs text-secondary leading-relaxed">
                    Para rastrear releases, vincula este elemento con un pipeline o repositorio.
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-primary flex items-center gap-1.5 mb-2.5">
                    <Code2 className="h-4 w-4 text-secondary" />
                    <span>Desarrollo</span>
                  </h3>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setDevFormOpen((v) => !v)}
                      className="mb-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border-default bg-canvas text-xs font-medium text-primary hover:bg-surface-subtle transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add link</span>
                    </button>
                  )}

                  {devFormOpen && (
                    <form
                      onSubmit={handleAddDevLink}
                      className="mb-3 rounded-lg border border-border-default bg-canvas p-3 space-y-2 text-xs"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={devForm.link_type}
                          onChange={(e) =>
                            setDevForm({ ...devForm, link_type: e.target.value as GitLinkType })
                          }
                          className="h-8 rounded border border-border-default bg-surface px-2 text-primary"
                        >
                          <option value={GitLinkType.PULL_REQUEST}>Pull Request</option>
                          <option value={GitLinkType.BRANCH}>Rama</option>
                          <option value={GitLinkType.COMMIT}>Commit</option>
                        </select>
                        <select
                          value={devForm.provider}
                          onChange={(e) =>
                            setDevForm({ ...devForm, provider: e.target.value as GitProvider })
                          }
                          className="h-8 rounded border border-border-default bg-surface px-2 text-primary"
                        >
                          <option value={GitProvider.GITHUB}>GitHub</option>
                          <option value={GitProvider.GITLAB}>GitLab</option>
                          <option value={GitProvider.BITBUCKET}>Bitbucket</option>
                          <option value={GitProvider.AZURE_REPOS}>Azure Repos</option>
                          <option value={GitProvider.GENERIC}>Genérico</option>
                        </select>
                      </div>
                      <input
                        required
                        placeholder={
                          devForm.link_type === GitLinkType.PULL_REQUEST
                            ? 'Número PR (ej. 42)'
                            : devForm.link_type === GitLinkType.BRANCH
                              ? 'Nombre de rama (ej. feat/PF-104)'
                              : 'SHA del commit'
                        }
                        value={devForm.external_id}
                        onChange={(e) => setDevForm({ ...devForm, external_id: e.target.value })}
                        className="h-8 w-full rounded border border-border-default bg-surface px-2 text-primary placeholder:text-muted"
                      />
                      <input
                        required
                        placeholder="Título / descripción breve"
                        value={devForm.title}
                        onChange={(e) => setDevForm({ ...devForm, title: e.target.value })}
                        className="h-8 w-full rounded border border-border-default bg-surface px-2 text-primary placeholder:text-muted"
                      />
                      <input
                        required
                        type="url"
                        placeholder="https://github.com/..."
                        value={devForm.url}
                        onChange={(e) => setDevForm({ ...devForm, url: e.target.value })}
                        className="h-8 w-full rounded border border-border-default bg-surface px-2 text-primary placeholder:text-muted"
                      />
                      {devForm.link_type === GitLinkType.PULL_REQUEST && (
                        <select
                          value={devForm.pr_status}
                          onChange={(e) =>
                            setDevForm({ ...devForm, pr_status: e.target.value as GitPrStatus })
                          }
                          className="h-8 w-full rounded border border-border-default bg-surface px-2 text-primary"
                        >
                          <option value={GitPrStatus.OPEN}>OPEN</option>
                          <option value={GitPrStatus.MERGED}>MERGED</option>
                          <option value={GitPrStatus.CLOSED}>CLOSED</option>
                        </select>
                      )}
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDevFormOpen(false)}
                          className="h-7 rounded border border-border-default px-2.5 text-[11px] text-secondary"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={savingDevLink}
                          className="h-7 rounded bg-accent px-2.5 text-[11px] font-medium text-accent-fg disabled:opacity-50"
                        >
                          {savingDevLink ? 'Guardando...' : 'Guardar'}
                        </button>
                      </div>
                    </form>
                  )}

                  {devLinks.length === 0 ? (
                    <p className="text-[11px] text-muted">
                      Sin ramas, commits ni PRs vinculados.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {devLinks.map((dl) => {
                        const Icon =
                          dl.link_type === GitLinkType.PULL_REQUEST
                            ? GitPullRequest
                            : dl.link_type === GitLinkType.COMMIT
                              ? GitCommitHorizontal
                              : GitBranch;
                        const prCls =
                          dl.pr_status === GitPrStatus.MERGED
                            ? 'border-accent/35 bg-accent/15 text-accent'
                            : dl.pr_status === GitPrStatus.CLOSED
                              ? 'border-danger/35 bg-danger/15 text-danger'
                              : 'border-success/35 bg-success/15 text-success';
                        return (
                          <li
                            key={dl.id}
                            className="flex items-start justify-between gap-2 rounded-md border border-border-default bg-canvas px-2.5 py-2 text-xs group"
                          >
                            <a
                              href={dl.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-start gap-2 min-w-0 hover:text-accent"
                            >
                              <Icon className="h-3.5 w-3.5 text-secondary mt-0.5 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-primary truncate flex items-center gap-1">
                                  <span className="truncate">{dl.title}</span>
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0 text-muted" />
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                                  <span>{dl.provider}</span>
                                  {dl.author_name && <span>· {dl.author_name}</span>}
                                  {dl.pr_status && (
                                    <span className={`rounded border px-1 py-0 text-[11px] font-semibold ${prCls}`}>
                                      {dl.pr_status}
                                    </span>
                                  )}
                                  {dl.link_type === GitLinkType.PULL_REQUEST && dl.is_draft && (
                                    <span className="rounded border border-border-default bg-surface-subtle px-1 py-0 text-[11px] text-secondary">
                                      Draft
                                    </span>
                                  )}
                                  {dl.link_type === GitLinkType.PULL_REQUEST && dl.review_state && (
                                    <span
                                      className={`rounded border px-1 py-0 text-[11px] font-medium ${
                                        dl.review_state === GitPrReviewState.APPROVED
                                          ? 'border-success/35 bg-success/15 text-success'
                                          : dl.review_state === GitPrReviewState.CHANGES_REQUESTED
                                            ? 'border-warning/35 bg-warning/15 text-warning'
                                            : 'border-border-default bg-surface-subtle text-secondary'
                                      }`}
                                    >
                                      {dl.review_state === GitPrReviewState.APPROVED
                                        ? 'Aprobado'
                                        : dl.review_state === GitPrReviewState.CHANGES_REQUESTED
                                          ? 'Cambios solicitados'
                                          : 'Pendiente'}
                                    </span>
                                  )}
                                </div>
                                {dl.link_type === GitLinkType.PULL_REQUEST &&
                                  (dl.source_branch || dl.target_branch) && (
                                    <p className="mt-1 truncate font-mono text-[11px] text-muted">
                                      {dl.source_branch || '—'} → {dl.target_branch || '—'}
                                    </p>
                                  )}
                                {dl.link_type === GitLinkType.PULL_REQUEST && dl.checks_state && (
                                  <span
                                    className={`mt-1 inline-flex rounded border px-1 py-0 text-[11px] font-medium ${
                                      dl.checks_state === GitPrCheckState.SUCCEEDED
                                        ? 'border-success/35 bg-success/15 text-success'
                                        : dl.checks_state === GitPrCheckState.FAILED
                                          ? 'border-danger/35 bg-danger/15 text-danger'
                                          : 'border-border-default bg-surface-subtle text-secondary'
                                    }`}
                                  >
                                    {dl.checks_state === GitPrCheckState.SUCCEEDED
                                      ? 'Checks correctos'
                                      : dl.checks_state === GitPrCheckState.FAILED
                                        ? 'Checks fallidos'
                                        : 'Checks pendientes'}
                                  </span>
                                )}
                              </div>
                            </a>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => handleRemoveDevLink(dl.id)}
                                title="Eliminar vínculo"
                                className="rounded p-1 text-muted hover:text-danger opacity-0 group-hover:opacity-100 transition shrink-0"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-primary flex items-center gap-1.5 mb-2.5">
                    <Link2 className="h-4 w-4 text-secondary" />
                    <span>Trabajo relacionado</span>
                  </h3>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={openLinkPicker}
                      className="mb-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border-default bg-canvas text-xs font-medium text-primary hover:bg-surface-subtle transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add link</span>
                    </button>
                  )}

                  {linkOpen && (
                    <div className="mb-3 rounded-lg border border-border-default bg-canvas p-3 space-y-2">
                      <select
                        value={linkType}
                        onChange={(e) =>
                          setLinkType(e.target.value as 'RELATED' | 'PARENT' | 'CHILD')
                        }
                        className="h-8 w-full rounded border border-border-default bg-surface px-2 text-xs text-primary"
                      >
                        <option value="PARENT">Parent</option>
                        <option value="CHILD">Child</option>
                        <option value="RELATED">Related</option>
                      </select>
                      <select
                        value={linkTargetId}
                        onChange={(e) => setLinkTargetId(e.target.value)}
                        className="h-8 w-full rounded border border-border-default bg-surface px-2 text-xs text-primary"
                      >
                        {allItems.map((w) => (
                          <option key={w.id} value={w.id}>
                            #{w.backlog_order} [{w.type}] {w.title}
                          </option>
                        ))}
                      </select>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLinkOpen(false)}
                          className="h-7 rounded border border-border-default px-2.5 text-[11px] text-secondary"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleAddLink}
                          disabled={!linkTargetId}
                          className="h-7 rounded bg-accent px-2.5 text-[11px] font-medium text-accent-fg disabled:opacity-40"
                        >
                          Vincular
                        </button>
                      </div>
                    </div>
                  )}

                  {detail.related_items.length === 0 ? (
                    <p className="text-[11px] text-muted">Sin elementos vinculados.</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {detail.related_items.map((lk) => (
                        <li
                          key={`${lk.id}-${lk.related_id}`}
                          className="flex items-start justify-between gap-2 text-xs group"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenItem?.(lk.related_id)}
                            className="flex items-start gap-2 min-w-0 text-left hover:text-accent"
                          >
                            <GitBranch className="h-3.5 w-3.5 text-muted mt-0.5 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[11px] font-mono text-secondary">
                                {lk.related_type} #{lk.related_order}
                              </p>
                              <p className="text-xs font-medium text-primary truncate">
                                {lk.related_title}
                              </p>
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="rounded border border-border-default bg-surface-subtle px-1.5 py-0.5 text-[11px] text-secondary capitalize">
                              {lk.link_type.toLowerCase()}
                            </span>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => handleRemoveLink(lk.id)}
                                className="rounded p-1 text-muted hover:text-danger opacity-0 group-hover:opacity-100 transition"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  {/* Bloqueada por / Bloquea a */}
                  <div className="mt-4 pt-4 border-t border-border-default space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-warning" />
                        <span>Dependencias</span>
                      </span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setDepModalOpen(true)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:text-accent"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Agregar dependencia</span>
                        </button>
                      )}
                    </div>

                    {/* Bloqueada por */}
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1.5">
                        Bloqueada por ({detail.blocked_by?.length ?? 0})
                      </p>
                      {!detail.blocked_by || detail.blocked_by.length === 0 ? (
                        <p className="text-[11px] text-muted">Sin bloqueadores.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {detail.blocked_by.map((b) => {
                            const resolved =
                              b.state === WorkItemState.RESOLVED || b.state === WorkItemState.CLOSED;
                            return (
                              <li
                                key={b.link_id}
                                className="rounded-md border border-border-default bg-canvas px-2.5 py-2 text-xs group"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onOpenItem?.(b.id)}
                                    className="min-w-0 text-left hover:text-accent"
                                  >
                                    <p className="text-[11px] font-mono text-secondary flex items-center gap-1.5">
                                      <span>#{b.backlog_order}</span>
                                      <span
                                        className={
                                          resolved ? 'text-success' : 'text-warning'
                                        }
                                      >
                                        {resolved ? 'Resuelta' : 'Activa'}
                                      </span>
                                    </p>
                                    <p className="text-xs font-medium text-primary truncate">
                                      {b.title}
                                    </p>
                                    {b.assignee_name && (
                                      <p className="text-[11px] text-muted truncate">
                                        {b.assignee_name}
                                      </p>
                                    )}
                                  </button>
                                  <div className="flex shrink-0 items-center gap-1">
                                    {!resolved &&
                                      (canEdit ||
                                        detail.assigned_to === user?.id ||
                                        user?.account_type === AccountType.OWNER) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setNudgeBlockerId(b.id);
                                            setNudgeMessage(
                                              `Hola ${b.assignee_name || ''}, tu tarea #${b.backlog_order} me tiene frenado en #${detail.backlog_order}. ¿Me avisas cómo vas?`
                                            );
                                          }}
                                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-warning hover:bg-warning/10"
                                        >
                                          <BellRing className="h-3 w-3" />
                                          Enviar toque
                                        </button>
                                      )}
                                    {canEdit && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveLink(b.link_id)}
                                        title="Eliminar dependencia"
                                        className="rounded p-1 text-muted hover:text-danger opacity-0 group-hover:opacity-100 transition"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {nudgeBlockerId === b.id && (
                                  <div className="mt-2 space-y-2 border-t border-border-default pt-2">
                                    <textarea
                                      rows={2}
                                      maxLength={300}
                                      value={nudgeMessage}
                                      onChange={(event) => setNudgeMessage(event.target.value)}
                                      placeholder="Escribe un recordatorio breve..."
                                      className="w-full rounded border border-border-default bg-surface px-2 py-1.5 text-xs text-primary placeholder:text-muted"
                                    />
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] text-muted">Máximo 300 caracteres · 1 toque cada 2 horas</span>
                                      <div className="flex gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => setNudgeBlockerId(null)}
                                          className="rounded border border-border-default px-2 py-1 text-[11px] text-secondary"
                                        >
                                          Cancelar
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void sendBlockerNudge(b.id)}
                                          disabled={sendingNudge}
                                          className="rounded bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-fg disabled:opacity-50"
                                        >
                                          {sendingNudge ? 'Enviando...' : 'Enviar aviso'}
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>

                    {/* Bloquea a */}
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1.5">
                        Bloquea a ({detail.blocking?.length ?? 0})
                      </p>
                      {!detail.blocking || detail.blocking.length === 0 ? (
                        <p className="text-[11px] text-muted">No bloquea otras tareas.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {detail.blocking.map((b) => (
                            <li
                              key={b.link_id}
                              className="flex items-start justify-between gap-2 rounded-md border border-border-default bg-canvas px-2.5 py-2 text-xs group"
                            >
                              <button
                                type="button"
                                onClick={() => onOpenItem?.(b.id)}
                                className="min-w-0 text-left hover:text-accent"
                              >
                                <p className="text-[11px] font-mono text-secondary">
                                  #{b.backlog_order}
                                </p>
                                <p className="text-xs font-medium text-primary truncate">
                                  {b.title}
                                </p>
                                {b.assignee_name && (
                                  <p className="text-[11px] text-muted truncate">
                                    {b.assignee_name}
                                  </p>
                                )}
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLink(b.link_id)}
                                  title="Eliminar dependencia"
                                  className="rounded p-1 text-muted hover:text-danger opacity-0 group-hover:opacity-100 transition shrink-0"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <CreateDependencyModal
        open={depModalOpen}
        companyId={companyId}
        projectId={projectId}
        defaultBlockedId={itemId}
        onClose={() => setDepModalOpen(false)}
        onCreated={async () => {
          await loadDetail();
          onUpdated();
        }}
      />
      {detail && (
        <WorkItemModal
          open={createChildOpen}
          companyId={companyId}
          projectId={projectId}
          processTemplate={processTemplate}
          showSprintSelection={showSprintSelection}
          defaultParentId={detail.id}
          defaultType={WorkItemType.TASK}
          defaultSprintId={showSprintSelection ? sprintId || null : null}
          defaultBacklogId={backlogId || null}
          onClose={() => setCreateChildOpen(false)}
          onSaved={async () => {
            setCreateChildOpen(false);
            await loadDetail();
            onUpdated();
          }}
        />
      )}
    </div>
  );
}
