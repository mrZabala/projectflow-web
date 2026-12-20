import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertTriangle,
  BookOpen,
  Bug,
  Calendar,
  CircleHelp,
  Clock3,
  FileUp,
  Layers3,
  Link2,
  Lock,
  Plus,
  Search,
  SquareCheck,
  UserCheck,
  UserRound,
  Zap,
} from 'lucide-react';
import { api } from '../../../../api/client';
import { SprintStatus, WorkItemState, WorkItemType } from '../../../../constants/enums';
import { useProjectPermissions } from '../../../../context/ProjectPermissionsContext';
import { useConfirm } from '../../../../context/ConfirmContext';
import { Can } from '../../../../components/ui/Can';
import { Modal } from '../../../../components/ui/Modal';
import { useManagerContext } from '../../components/ManagerLayout';
import { ImportBacklogModal } from '../../components/ImportBacklogModal';
import { WorkItemModal } from '../../components/WorkItemModal';
import { WorkItemDetailModal } from '../../components/WorkItemDetailModal';
import {
  getProcessTemplateConfig,
  getWorkItemTypeLabel,
  ProcessTemplateConfig,
} from '../../config/processTemplates';
import { AreaPathItem, ProjectMemberItem, SprintItem, WorkItemRow } from '../../types';

function getTypeStyle(type: WorkItemType) {
  switch (type) {
    case WorkItemType.EPIC:
      return 'text-wi-epic';
    case WorkItemType.USER_STORY:
      return 'text-wi-pbi';
    case WorkItemType.ISSUE:
      return 'text-wi-issue';
    case WorkItemType.BUG:
      return 'text-wi-bug';
    case WorkItemType.TASK:
      return 'text-wi-task';
    default:
      return 'text-wi-task';
  }
}

function renderWorkItemTypeIcon(type: WorkItemType) {
  switch (type) {
    case WorkItemType.EPIC:
      return <Layers3 className="h-3.5 w-3.5" />;
    case WorkItemType.USER_STORY:
      return <BookOpen className="h-3.5 w-3.5" />;
    case WorkItemType.ISSUE:
      return <CircleHelp className="h-3.5 w-3.5" />;
    case WorkItemType.BUG:
      return <Bug className="h-3.5 w-3.5" />;
    default:
      return <SquareCheck className="h-3.5 w-3.5" />;
  }
}

const workItemTypeBarClasses: Record<WorkItemType, string> = {
  [WorkItemType.USER_STORY]: 'border-l-wi-pbi',
  [WorkItemType.TASK]: 'border-l-wi-task',
  [WorkItemType.BUG]: 'border-l-wi-bug',
  [WorkItemType.EPIC]: 'border-l-wi-epic',
  [WorkItemType.ISSUE]: 'border-l-wi-issue',
};

function getPriorityDot(priority: number) {
  if (priority === 1) return { cls: 'bg-danger', label: 'Crítica' };
  if (priority === 2) return { cls: 'bg-warning', label: 'Alta' };
  if (priority === 3) return { cls: 'bg-accent', label: 'Media' };
  return { cls: 'bg-inset', label: 'Baja' };
}

function getInitials(name?: string | null) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

const KanbanCardHeader = React.memo(function KanbanCardHeader({
  item,
  template,
  columnDot,
}: {
  item: WorkItemRow;
  template: ProcessTemplateConfig;
  columnDot?: string;
}) {
  const priority = getPriorityDot(item.priority);
  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            title={getWorkItemTypeLabel(item.type, template)}
            aria-label={getWorkItemTypeLabel(item.type, template)}
            className={`inline-flex h-5 w-5 items-center justify-center ${getTypeStyle(item.type)}`}
          >
            {renderWorkItemTypeIcon(item.type)}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-muted">
            #{item.backlog_order}
          </span>
          {item.assigned_by_system && (
            <span className="inline-flex items-center gap-0.5 rounded border border-accent/35 bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent">
              <Zap className="h-2.5 w-2.5" />
              <span>Auto</span>
            </span>
          )}
        </div>
        <span
          className={`h-2 w-2 rounded-full ${priority.cls}`}
          title={`Prioridad: ${priority.label}`}
        />
      </div>
      <p className="line-clamp-2 text-xs font-medium leading-snug text-primary">{item.title}</p>
      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-secondary">
        <span className={`h-1.5 w-1.5 rounded-full ${columnDot || 'bg-inset'}`} />
        <span>{template.stateLabels[item.state] || item.state}</span>
      </div>
    </>
  );
});

interface KanbanCardProps {
  item: WorkItemRow;
  template: ProcessTemplateConfig;
  columnDot?: string;
  members: ProjectMemberItem[];
  canMove: boolean;
  canEdit: boolean;
  isDragging: boolean;
  isAssignMenuOpen: boolean;
  onDragStart: (itemId: string, event: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onOpen: (itemId: string) => void;
  onToggleAssign: (itemId: string) => void;
  onQuickAssign: (itemId: string, userId: string | null) => void;
}

const KanbanCard = React.memo(function KanbanCard({
  item,
  template,
  columnDot,
  members,
  canMove,
  canEdit,
  isDragging,
  isAssignMenuOpen,
  onDragStart,
  onDragEnd,
  onOpen,
  onToggleAssign,
  onQuickAssign,
}: KanbanCardProps) {
  return (
    <div
      draggable={canMove}
      onDragStart={(event) => onDragStart(item.id, event)}
      onDragEnd={onDragEnd}
      onClick={() => onOpen(item.id)}
      className={`group cursor-pointer rounded-md border border-border-default border-l-4 ${workItemTypeBarClasses[item.type]} bg-card p-3 shadow-sm transition hover:shadow-md ${
        canMove ? 'active:cursor-grabbing' : ''
      } ${isDragging ? 'opacity-40' : ''}`}
    >
      <KanbanCardHeader item={item} template={template} columnDot={columnDot} />

      {(item.is_blocked || item.is_waiting_client || (item.blocking_count ?? 0) > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {item.is_waiting_client && (
            <span
              title={item.waiting_client_reason || 'Esperando respuesta del cliente'}
              className="inline-flex items-center gap-1 rounded border border-accent/35 bg-accent/10 px-1.5 py-0.5 text-[11px] font-medium text-accent"
            >
              <Clock3 className="h-2.5 w-2.5" />
              <span>Esperando cliente</span>
            </span>
          )}
          {item.is_blocked && (
            <span
              title={
                item.blockers && item.blockers.length > 0
                  ? `Bloqueada por:\n${item.blockers
                      .map(
                        (blocker) =>
                          `• #${blocker.backlog_order} ${blocker.title} (${
                            blocker.assigned_to_name || 'Sin asignar'
                          })`
                      )
                      .join('\n')}`
                  : 'Esta tarea está bloqueada'
              }
              className="inline-flex items-center gap-1 rounded border border-warning/35 bg-warning/10 px-1.5 py-0.5 text-[11px] font-medium text-warning"
            >
              <Lock className="h-2.5 w-2.5" />
              <span>Bloqueada ({item.blocked_by_count ?? 1})</span>
            </span>
          )}
          {(item.blocking_count ?? 0) > 0 && (
            <span
              title={`Bloquea a ${item.blocking_count} tarea(s)`}
              className="inline-flex items-center gap-1 rounded border border-border-default bg-canvas px-1.5 py-0.5 text-[11px] text-secondary"
            >
              <Link2 className="h-2.5 w-2.5" />
              <span>Bloquea a ({item.blocking_count})</span>
            </span>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {item.area_path && (
            <span className="max-w-[110px] truncate rounded border border-border-default bg-canvas px-1.5 py-0.5 text-[11px] text-secondary">
              {item.area_path.split('/').pop()}
            </span>
          )}
          {item.story_points !== null && item.story_points !== undefined && (
            <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-secondary">
              {item.story_points} pts
            </span>
          )}
        </div>

        <div className="relative" onClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => onToggleAssign(item.id)}
            title={item.assignee_name || 'Sin asignar'}
            className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ring-1 ring-border-default transition ${
              item.assignee_name
                ? 'bg-gradient-to-br from-accent to-accent-hover text-accent-fg'
                : 'bg-canvas text-muted'
            } ${canEdit ? 'cursor-pointer hover:ring-accent' : 'cursor-default'}`}
          >
            {item.assignee_name ? getInitials(item.assignee_name) : <UserRound className="h-3 w-3" />}
          </button>

          {isAssignMenuOpen && canEdit && (
            <div className="absolute right-0 z-30 mt-1 w-48 rounded-md border border-border-default bg-card py-1 text-xs shadow-xl">
              <button
                type="button"
                onClick={() => onQuickAssign(item.id, null)}
                className="flex w-full items-center px-3 py-1.5 text-left text-secondary hover:bg-surface-subtle"
              >
                Sin asignar
              </button>
              {members.map((member) => (
                <button
                  key={member.user_id}
                  type="button"
                  onClick={() => onQuickAssign(item.id, member.user_id)}
                  className={`flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-surface-subtle ${
                    item.assigned_to === member.user_id ? 'font-medium text-accent' : 'text-primary'
                  }`}
                >
                  <span className="truncate">{member.full_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export function KanbanBoardPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeCompany, activeProject, refreshActiveBlocks } = useManagerContext();
  const { hasProjectPermission } = useProjectPermissions();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const tpl = getProcessTemplateConfig(activeProject?.process_template);
  const TplIcon = tpl.icon;
  const columns = tpl.columns;
  const hasSprints = tpl.hasSprints && activeProject?.methodology !== 'SIMPLE';

  const [sprints, setSprints] = useState<SprintItem[]>([]);
  const [areaPaths, setAreaPaths] = useState<AreaPathItem[]>([]);
  const [members, setMembers] = useState<ProjectMemberItem[]>([]);
  const [sprintFilter, setSprintFilter] = useState<string>('ALL');
  const [sprintInitialized, setSprintInitialized] = useState(false);
  const [areaFilter, setAreaFilter] = useState('');
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const itemsQueryKey = useMemo(
    () => [
      'project-work-items',
      activeCompany?.id,
      projectId,
      sprintFilter,
      areaFilter,
      search.trim(),
      onlyMine,
    ],
    [activeCompany?.id, projectId, sprintFilter, areaFilter, search, onlyMine]
  );
  const itemsQuery = useQuery({
    queryKey: itemsQueryKey,
    enabled: Boolean(activeCompany && projectId && sprintInitialized),
    staleTime: 15_000,
    queryFn: async ({ signal }) => {
      if (!activeCompany || !projectId) throw new Error('Falta el proyecto activo.');
      const { data } = await api.get<{ data: WorkItemRow[] }>(
        `/api/companies/${activeCompany.id}/projects/${projectId}/work-items`,
        {
          params: {
            sprint_id: sprintFilter === 'ALL' ? undefined : sprintFilter,
            area_path_id: areaFilter || undefined,
            search: search.trim() || undefined,
            assigned_to: onlyMine ? 'me' : undefined,
          },
          signal,
        }
      );
      return data.data;
    },
  });
  const items = itemsQuery.data ?? [];
  const setItems = useCallback(
    (updater: React.SetStateAction<WorkItemRow[]>) => {
      queryClient.setQueryData<WorkItemRow[]>(itemsQueryKey, (current = []) =>
        typeof updater === 'function' ? updater(current) : updater
      );
    },
    [queryClient, itemsQueryKey]
  );
  const loading = itemsQuery.isPending || !sprintInitialized;

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverState, setDragOverState] = useState<WorkItemState | null>(null);
  const [assignMenuId, setAssignMenuId] = useState<string | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [backlogPickerOpen, setBacklogPickerOpen] = useState(false);
  const [backlogItems, setBacklogItems] = useState<WorkItemRow[]>([]);
  const [selectedBacklogItemIds, setSelectedBacklogItemIds] = useState<string[]>([]);
  const [addingBacklogItems, setAddingBacklogItems] = useState(false);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);

  useEffect(() => {
    const itemId = searchParams.get('item');
    if (!itemId) return;
    setDetailItemId(itemId);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('item');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  const canMove = hasProjectPermission('workitem.move_state');
  const canEdit = hasProjectPermission('workitem.edit');
  const canForceBlocked = hasProjectPermission('project.manage_permissions');
  const selectedSprint = sprints.find((sprint) => sprint.id === sprintFilter) || null;

  async function openBacklogPicker() {
    if (!activeCompany || !projectId || !selectedSprint) return;
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/work-items`,
        { params: { sprint_id: 'none' } }
      );
      setBacklogItems(data.data || []);
      setSelectedBacklogItemIds([]);
      setBacklogPickerOpen(true);
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  async function addBacklogItemsToSprint() {
    if (!activeCompany || !projectId || !selectedSprint || !selectedBacklogItemIds.length) return;
    setAddingBacklogItems(true);
    try {
      await api.post(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${selectedSprint.id}/items`,
        { item_ids: selectedBacklogItemIds }
      );
      toast.success(`${selectedBacklogItemIds.length} tarea(s) agregadas al Sprint.`);
      setBacklogPickerOpen(false);
      await loadItems();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setAddingBacklogItems(false);
    }
  }

  useEffect(() => {
    if (!activeCompany || !projectId) return;
    setSprintInitialized(false);
    Promise.all([
      api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/sprints`),
      api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/area-paths`),
      api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/members`, {
        params: { page: 1, limit: 100 },
      }),
    ])
      .then(([sprRes, areaRes, memRes]) => {
        const list: SprintItem[] = sprRes.data?.data || [];
        setSprints(list);
        const active = list.find((s) => s.status === SprintStatus.ACTIVE);
        setSprintFilter(hasSprints && active ? active.id : 'ALL');
        setSprintInitialized(true);
        setAreaPaths(areaRes.data?.data || []);
        setMembers(memRes.data?.data || []);
      })
      .catch(() => setSprintInitialized(true));
  }, [activeCompany, projectId, hasSprints]);

  const loadItems = useCallback(async () => {
    if (!activeCompany || !projectId || !sprintInitialized) return;
    await itemsQuery.refetch();
  }, [activeCompany, projectId, sprintInitialized, itemsQuery.refetch]);

  useEffect(() => {
    if (!hasSprints && sprintFilter !== 'ALL') {
      setSprintFilter('ALL');
    }
  }, [hasSprints, sprintFilter]);

  useEffect(() => {
    if (!assignMenuId) return;
    const close = () => setAssignMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [assignMenuId]);

  const grouped = useMemo(() => {
    const map: Record<WorkItemState, WorkItemRow[]> = {
      [WorkItemState.NEW]: [],
      [WorkItemState.TO_DO]: [],
      [WorkItemState.ACTIVE]: [],
      [WorkItemState.RESOLVED]: [],
      [WorkItemState.CLOSED]: [],
    };
    for (const item of items) {
      const bucket = item.state === WorkItemState.TO_DO ? WorkItemState.NEW : item.state;
      map[bucket]?.push(item);
    }
    return map;
  }, [items]);

  async function handleDrop(e: React.DragEvent, targetState: WorkItemState) {
    e.preventDefault();
    setDragOverState(null);
    if (!canMove || !activeCompany || !projectId) return;
    const itemId = draggingId || e.dataTransfer.getData('text/plain');
    setDraggingId(null);
    if (!itemId) return;

    const current = items.find((i) => i.id === itemId);
    if (!current || current.state === targetState) return;

    // Optimistic update
    const prev = items;
    setItems((list) => list.map((i) => (i.id === itemId ? { ...i, state: targetState } : i)));
    try {
      const { data } = await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}/work-items/${itemId}/state`,
        { state: targetState }
      );
      const unblocked: { id: string; title: string; backlog_order: number }[] =
        data?.unblocked_items || data?.data?.unblocked_items || [];
      const autoAssigned: { id: string; title: string; backlog_order: number; priority: number }[] =
        data?.auto_assigned_items || data?.data?.auto_assigned_items || [];
      const suggested: { id: string; title: string; backlog_order: number }[] =
        data?.suggested_items || data?.data?.suggested_items || [];

      if (unblocked.length > 0) {
        const listText = unblocked.map((u) => `#${u.backlog_order} ${u.title}`).join(', ');
        toast.success(
          `¡Completada! Se ${unblocked.length === 1 ? 'desbloqueó' : 'desbloquearon'}: ${listText}`
        );
      }
      if (autoAssigned.length > 0) {
        const first = autoAssigned[0];
        const extra = autoAssigned.length > 1 ? ` (+${autoAssigned.length - 1} más)` : '';
        toast.success(
          `¡Buen trabajo! Se te asignó automáticamente: #${first.backlog_order} ${first.title} (Prioridad ${first.priority})${extra}`
        );
      } else if (suggested.length > 0) {
        toast.info(
          `Hay ${suggested.length} nueva(s) tarea(s) recomendada(s) en Smart Auto-Assign.`
        );
      }
      if (
        unblocked.length > 0 ||
        autoAssigned.length > 0 ||
        targetState === WorkItemState.RESOLVED ||
        targetState === WorkItemState.CLOSED ||
        current.state === WorkItemState.RESOLVED ||
        current.state === WorkItemState.CLOSED
      ) {
        await Promise.all([loadItems(), refreshActiveBlocks()]);
      }
    } catch (err: any) {
      setItems(prev);
      if (err?.response?.status === 409 && canForceBlocked && targetState === WorkItemState.ACTIVE) {
        const msg = err?.response?.data?.message || 'Esta tarea está bloqueada.';
        if (
          await confirm({
            title: 'Forzar inicio de tarea bloqueada',
            message: `${msg}\n\n¿Deseas forzar el inicio de esta tarea de todos modos?`,
            confirmLabel: 'Forzar inicio',
            variant: 'warning',
          })
        ) {
          setItems((list) => list.map((i) => (i.id === itemId ? { ...i, state: targetState } : i)));
          try {
            await api.patch(
              `/api/companies/${activeCompany.id}/projects/${projectId}/work-items/${itemId}/state`,
              { state: targetState, force: true }
            );
            toast.success('Tarea iniciada de forma forzada.');
          } catch {
            setItems(prev);
          }
        }
      }
    }
  }

  const handleQuickAssign = useCallback(
    async (itemId: string, userId: string | null) => {
      if (!activeCompany || !projectId) return;
      setAssignMenuId(null);
      const currentItems = queryClient.getQueryData<WorkItemRow[]>(itemsQueryKey) ?? [];
      const previous = currentItems.find((item) => item.id === itemId);
      if (!previous) return;
      const assignee = members.find((member) => member.user_id === userId);
      setItems((current) =>
        current.map((item) =>
          item.id === itemId
            ? {
                ...item,
                assigned_to: userId,
                assignee_name: assignee?.full_name ?? null,
                assignee_email: assignee?.email ?? null,
              }
            : item
        )
      );
      try {
        await api.patch(
          `/api/companies/${activeCompany.id}/projects/${projectId}/work-items/${itemId}/assign`,
          { assigned_to: userId }
        );
        toast.success('Asignación actualizada.');
      } catch {
        setItems((current) =>
          current.map((item) =>
            item.id === itemId && item.assigned_to === userId ? previous : item
          )
        );
      }
    },
    [activeCompany, projectId, queryClient, itemsQueryKey, members, setItems]
  );

  const handleCardDragStart = useCallback((itemId: string, event: React.DragEvent<HTMLDivElement>) => {
    setDraggingId(itemId);
    event.dataTransfer.setData('text/plain', itemId);
  }, []);
  const handleCardDragEnd = useCallback(() => {
    setDraggingId(null);
    setDragOverState(null);
  }, []);
  const openWorkItem = useCallback((itemId: string) => setDetailItemId(itemId), []);
  const toggleAssignMenu = useCallback(
    (itemId: string) => setAssignMenuId((current) => (current === itemId ? null : itemId)),
    []
  );

  if (!activeCompany || !projectId) return null;

  return (
    <div className="p-5 sm:p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Breadcrumb */}
      <nav className="-mx-5 -mt-5 flex items-center gap-2 border-b border-border-subtle bg-inset px-5 py-3 text-xs text-secondary sm:-mx-6 sm:-mt-6 sm:px-6">
        <Link to="/manager/projects" className="hover:text-primary">
          {activeCompany.name}
        </Link>
        <span>/</span>
        <span className="text-secondary">{activeProject?.name || 'Proyecto'}</span>
        <span>/</span>
        <span className="text-primary font-medium">{tpl.boardNavLabel}</span>
      </nav>

      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-bold tracking-tight text-primary">{tpl.boardTitle}</h1>
            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tpl.badgeClass}`}>
              <TplIcon className="h-3 w-3" />
              <span>{tpl.name}</span>
            </span>
          </div>
          <p className="text-xs text-secondary mt-0.5">
            {canMove
              ? tpl.boardSubtitle
              : 'Vista de solo lectura (sin permiso para mover tarjetas).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasSprints && (
            <select
              value={sprintFilter}
              onChange={(e) => setSprintFilter(e.target.value)}
              aria-label="Seleccionar sprint"
              className="h-9 rounded-lg border border-border-default bg-surface px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
            >
              <option value="ALL">
                {tpl.sprintsNavLabel === 'Iteraciones' ? 'Todas las iteraciones' : 'Todos los sprints'}
              </option>
              <option value="backlog">Solo Backlog (sin asignar)</option>
              {sprints.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.status === SprintStatus.ACTIVE ? '(Activo)' : ''}
                </option>
              ))}
            </select>
          )}

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            aria-label="Filtrar por Area Path"
            className="h-9 rounded-lg border border-border-default bg-surface px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
          >
            <option value="">Todas las áreas</option>
            {areaPaths.map((a) => (
              <option key={a.id} value={a.id}>
                {a.full_path}
              </option>
            ))}
          </select>

          <div className="relative w-48">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar ítem..."
              className="h-9 w-full rounded-lg border border-border-default bg-surface pl-8 pr-2.5 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyMine((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
              onlyMine
                ? 'border-accent bg-accent/15 text-accent'
                : 'border-border-default bg-surface text-secondary hover:bg-surface-subtle'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Mis tareas</span>
          </button>

          <Can permission="workitem.create">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition"
            >
              <FileUp className="h-3.5 w-3.5 text-accent" />
              <span>Importar Backlog</span>
            </button>
          </Can>

          <Can permission="workitem.create">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition"
            >
              <Plus className="h-4 w-4" />
              <span>{selectedSprint ? 'Crear tarea en Sprint' : 'Nuevo Work Item'}</span>
            </button>
          </Can>
          {selectedSprint && (canEdit || hasProjectPermission('sprint.manage')) && (
            <button
              type="button"
              onClick={openBacklogPicker}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle"
            >
              <Plus className="h-3.5 w-3.5 text-accent" />
              Traer del Backlog
            </button>
          )}
        </div>
      </div>

      {/* Scrum Sprint Summary Banner */}
      {tpl.showSprintSummary && (() => {
        const selectedSprint = sprints.find((s) => s.id === sprintFilter);
        if (!selectedSprint) return null;
        const totalPts = items.reduce((a, i) => a + (i.story_points || 0), 0);
        const donePts = items
          .filter((i) => i.state === WorkItemState.CLOSED)
          .reduce((a, i) => a + (i.story_points || 0), 0);
        const pct = totalPts > 0 ? Math.round((donePts / totalPts) * 100) : 0;
        return (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-accent/25 bg-accent/[0.05] px-5 py-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="font-semibold text-primary">{selectedSprint.name}</span>
                <span className="inline-flex items-center gap-1 text-secondary">
                  <Calendar className="h-3 w-3" />
                  {selectedSprint.start_date} → {selectedSprint.end_date}
                </span>
              </div>
              {selectedSprint.goal && (
                <p className="mt-1 text-xs text-secondary truncate">{selectedSprint.goal}</p>
              )}
            </div>
            <div className="w-full md:w-64 shrink-0 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-secondary tabular-nums">
                <span>
                  Burndown: {donePts}/{totalPts} {tpl.effortLabel.toLowerCase()}
                </span>
                <span className="font-semibold text-accent">{pct}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-canvas overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>
        );
      })()}

      {/* Kanban / Sprint / Agile Columns */}
      {loading && items.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {columns.map((c) => (
            <div key={c.state} className="h-80 rounded-xl border border-border-default bg-surface animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {columns.map((col) => {
            const colItems = grouped[col.state] || [];
            const wipLimit = selectedSprint?.wip_limits?.[col.state] ?? col.wip;
            const isCustomWip = selectedSprint?.wip_limits?.[col.state] !== undefined;
            const overWip = wipLimit > 0 && colItems.length > wipLimit;
            const isOver = dragOverState === col.state;

            return (
              <div
                key={col.state}
                onDragOver={(e) => {
                  if (!canMove) return;
                  e.preventDefault();
                  setDragOverState(col.state);
                }}
                onDragLeave={() => setDragOverState(null)}
                onDrop={(e) => handleDrop(e, col.state)}
                className={`flex min-h-[420px] flex-col rounded-md border bg-surface transition ${
                  isOver ? 'border-accent bg-accent/[0.04]' : 'border-border-subtle'
                }`}
              >
                {/* Column header */}
                <div className="flex items-center justify-between border-b border-border-subtle px-3.5 py-3">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    <span className="text-xs font-semibold text-primary">{col.label}</span>
                    <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[11px] font-semibold text-secondary tabular-nums">
                      {colItems.length}
                    </span>
                  </div>
                  {(tpl.emphasizeWip || isCustomWip) && wipLimit > 0 && (
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                        overWip
                          ? 'bg-danger/15 text-danger border border-danger/30'
                          : 'text-muted'
                      }`}
                    >
                      {overWip && <AlertTriangle className="h-2.5 w-2.5" />}
                      WIP {colItems.length}/{wipLimit}
                    </span>
                  )}
                </div>

                {/* Cards */}
                <div className="flex-1 p-2.5 space-y-2.5">
                  {colItems.length === 0 ? (
                    <div className="p-6 text-center text-[11px] text-muted">
                      Sin ítems
                    </div>
                  ) : (
                    colItems.map((item) => (
                      <KanbanCard
                        key={item.id}
                        item={item}
                        template={tpl}
                        columnDot={columns.find((column) => column.state === item.state)?.dot}
                        members={members}
                        canMove={canMove}
                        canEdit={canEdit}
                        isDragging={draggingId === item.id}
                        isAssignMenuOpen={assignMenuId === item.id}
                        onDragStart={handleCardDragStart}
                        onDragEnd={handleCardDragEnd}
                        onOpen={openWorkItem}
                        onToggleAssign={toggleAssignMenu}
                        onQuickAssign={handleQuickAssign}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={backlogPickerOpen}
        title="Agregar tareas desde el Backlog"
        subtitle={`${selectedBacklogItemIds.length} seleccionadas para ${selectedSprint?.name || 'el Sprint'}`}
        maxWidthClass="max-w-2xl"
        onClose={() => setBacklogPickerOpen(false)}
      >
        <div className="max-h-[55vh] space-y-2 overflow-y-auto">
          {backlogItems.map((item) => (
            <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border-default p-3 hover:bg-surface-subtle">
              <input
                type="checkbox"
                checked={selectedBacklogItemIds.includes(item.id)}
                onChange={() => setSelectedBacklogItemIds((current) =>
                  current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]
                )}
              />
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium text-primary">{item.title}</span>
                <span className="mt-1 block text-[11px] text-secondary">{item.type} · {item.state} · {item.assignee_name || 'Sin asignar'}</span>
              </span>
            </label>
          ))}
          {!backlogItems.length && <p className="py-8 text-center text-sm text-secondary">No hay tareas sin Sprint.</p>}
        </div>
        <div className="mt-4 flex justify-end gap-2 border-t border-border-default pt-3">
          <button type="button" onClick={() => setBacklogPickerOpen(false)} className="h-9 rounded-lg border border-border-default px-4 text-xs text-primary">Cancelar</button>
          <button type="button" disabled={addingBacklogItems || !selectedBacklogItemIds.length} onClick={addBacklogItemsToSprint} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">
            Agregar {selectedBacklogItemIds.length}
          </button>
        </div>
      </Modal>

      <ImportBacklogModal
        open={importOpen}
        companyId={activeCompany.id}
        projectId={projectId}
        projectName={activeProject?.name || 'Proyecto'}
        onClose={() => setImportOpen(false)}
        onImported={loadItems}
      />

      <WorkItemModal
        open={modalOpen}
        companyId={activeCompany.id}
        projectId={projectId}
        processTemplate={activeProject?.process_template}
        showSprintSelection={hasSprints}
        defaultSprintId={
          sprintFilter !== 'ALL' && sprintFilter !== 'backlog' ? sprintFilter : null
        }
        onClose={() => setModalOpen(false)}
        onSaved={loadItems}
      />

      <WorkItemDetailModal
        open={!!detailItemId}
        companyId={activeCompany.id}
        projectId={projectId}
        itemId={detailItemId}
        processTemplate={activeProject?.process_template}
        showSprintSelection={hasSprints}
        onClose={() => setDetailItemId(null)}
        onUpdated={async () => {
          await Promise.all([loadItems(), refreshActiveBlocks()]);
        }}
        onOpenItem={(nextId) => setDetailItemId(nextId)}
      />
    </div>
  );
}
