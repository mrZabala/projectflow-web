import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  Clock3,
  FileUp,
  FolderPlus,
  Link2,
  ListTodo,
  Lock,
  Plus,
  Search,
  SendToBack,
  Trash2,
  UserCheck,
  Zap,
} from 'lucide-react';
import { api } from '../../../../api/client';
import { BacklogStatus, WorkItemType } from '../../../../constants/enums';
import { useProjectPermissions } from '../../../../context/ProjectPermissionsContext';
import { useConfirm } from '../../../../context/ConfirmContext';
import { Badge } from '../../../../components/ui/Badge';
import { Can } from '../../../../components/ui/Can';
import { Modal } from '../../../../components/ui/Modal';
import { useManagerContext } from '../../components/ManagerLayout';
import { ImportBacklogModal } from '../../components/ImportBacklogModal';
import { BulkAddTasksModal } from '../../components/BulkAddTasksModal';
import { MoveToSprintModal } from '../../components/MoveToSprintModal';
import { WorkItemModal } from '../../components/WorkItemModal';
import { WorkItemDetailModal } from '../../components/WorkItemDetailModal';
import { getProcessTemplateConfig, getWorkItemTypeLabel } from '../../config/processTemplates';
import {
  AreaPathItem,
  BacklogItem,
  ProjectMemberItem,
  SprintItem,
  WorkItemRow,
} from '../../types';

function getTypeVariant(type: WorkItemType): 'info' | 'success' | 'danger' | 'warning' | 'neutral' {
  if (type === WorkItemType.EPIC) return 'info';
  if (type === WorkItemType.USER_STORY) return 'success';
  if (type === WorkItemType.ISSUE) return 'warning';
  if (type === WorkItemType.BUG) return 'danger';
  return 'neutral';
}

export function BacklogPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject, refreshActiveBlocks } = useManagerContext();
  const { hasProjectPermission } = useProjectPermissions();
  const confirm = useConfirm();

  const [backlogs, setBacklogs] = useState<BacklogItem[]>([]);
  const [selectedBacklogId, setSelectedBacklogId] = useState<string>('ALL');
  const [items, setItems] = useState<WorkItemRow[]>([]);
  const [sprints, setSprints] = useState<SprintItem[]>([]);
  const [areaPaths, setAreaPaths] = useState<AreaPathItem[]>([]);
  const [members, setMembers] = useState<ProjectMemberItem[]>([]);
  const [loading, setLoading] = useState(false);
  const backlogScrollerRef = useRef<HTMLDivElement>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'' | WorkItemType>('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [importOpen, setImportOpen] = useState(false);
  const [bulkAddOpen, setBulkAddOpen] = useState(false);
  const [createItemOpen, setCreateItemOpen] = useState(false);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickType, setQuickType] = useState<WorkItemType>(WorkItemType.TASK);
  const [quickPriority, setQuickPriority] = useState(2);
  const [quickPoints, setQuickPoints] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);
  const quickTitleRef = useRef<HTMLInputElement>(null);

  // New backlog modal
  const [newBacklogOpen, setNewBacklogOpen] = useState(false);
  const [backlogForm, setBacklogForm] = useState({ name: '', description: '' });
  const [savingBacklog, setSavingBacklog] = useState(false);

  // Assign to sprint modal
  const [assignSprintOpen, setAssignSprintOpen] = useState(false);
  const [moveSprintOpen, setMoveSprintOpen] = useState(false);
  const [assignMode, setAssignMode] = useState<'selected' | 'all'>('selected');
  const [targetSprintId, setTargetSprintId] = useState('');
  const [assigningSprint, setAssigningSprint] = useState(false);

  const canReorder = hasProjectPermission('backlog.reorder');
  const canEdit = hasProjectPermission('workitem.edit');
  const canDelete = hasProjectPermission('workitem.delete');
  const canManageSprints = hasProjectPermission('sprint.manage');
  const canCreate = hasProjectPermission('workitem.create');
  const tpl = getProcessTemplateConfig(activeProject?.process_template);
  const hasSprints = tpl.hasSprints && activeProject?.methodology !== 'SIMPLE';
  const rowVirtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => backlogScrollerRef.current,
    estimateSize: () => 68,
    getItemKey: (index) => items[index]?.id ?? index,
    overscan: 12,
    scrollMargin: 40,
  });
  const virtualRows = rowVirtualizer.getVirtualItems();

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadMeta = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    try {
      const [bRes, sprRes, areaRes, memRes] = await Promise.all([
        api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/backlogs`),
        api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/sprints`),
        api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/area-paths`),
        api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/members`, {
          params: { page: 1, limit: 100 },
        }),
      ]);
      setBacklogs(bRes.data?.data || []);
      setSprints(sprRes.data?.data || []);
      setAreaPaths(areaRes.data?.data || []);
      setMembers(memRes.data?.data || []);
    } catch {
      // Silenciar
    }
  }, [activeCompany, projectId]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const loadItems = useCallback(async (signal: AbortSignal = new AbortController().signal) => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/work-items`,
        {
          params: {
            backlog_id: selectedBacklogId === 'ALL' ? undefined : selectedBacklogId,
            search: debouncedSearch || undefined,
            type: typeFilter || undefined,
            assigned_to: onlyMine ? 'me' : undefined,
          },
          signal,
        }
      );
      if (signal.aborted) return;
      setItems(data.data || []);
      setSelectedIds([]);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [activeCompany, projectId, selectedBacklogId, debouncedSearch, typeFilter, onlyMine]);

  useEffect(() => {
    const controller = new AbortController();
    void loadItems(controller.signal).catch(() => undefined);
    return () => controller.abort();
  }, [loadItems]);

  const currentBacklog = backlogs.find((b) => b.id === selectedBacklogId) || null;

  async function handleQuickAdd(event: React.FormEvent) {
    event.preventDefault();
    const title = quickTitle.trim();
    if (!activeCompany || !projectId || !title || quickSaving) return;
    setQuickSaving(true);
    try {
      await api.post(`/api/companies/${activeCompany.id}/projects/${projectId}/work-items`, {
        type: quickType,
        title,
        priority: quickPriority,
        story_points: quickPoints.trim() ? Number(quickPoints) : null,
        backlog_id: currentBacklog?.id || null,
      });
      setQuickTitle('');
      toast.success('Tarea creada.');
      await Promise.all([loadItems(), loadMeta()]);
      requestAnimationFrame(() => quickTitleRef.current?.focus());
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setQuickSaving(false);
    }
  }

  async function handleCreateBacklog(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !projectId) return;
    setSavingBacklog(true);
    try {
      const { data } = await api.post(
        `/api/companies/${activeCompany.id}/projects/${projectId}/backlogs`,
        backlogForm
      );
      toast.success('Backlog creado correctamente.');
      setNewBacklogOpen(false);
      setBacklogForm({ name: '', description: '' });
      await loadMeta();
      if (data.data?.id) setSelectedBacklogId(data.data.id);
    } finally {
      setSavingBacklog(false);
    }
  }

  async function toggleBacklogStatus() {
    if (!activeCompany || !projectId || !currentBacklog) return;
    const next =
      currentBacklog.status === BacklogStatus.ACTIVE
        ? BacklogStatus.INACTIVE
        : BacklogStatus.ACTIVE;
    await api.patch(
      `/api/companies/${activeCompany.id}/projects/${projectId}/backlogs/${currentBacklog.id}/status`,
      { status: next }
    );
    toast.success(next === BacklogStatus.ACTIVE ? 'Backlog activado.' : 'Backlog desactivado.');
    loadMeta();
  }

  function openAssignSprint(mode: 'selected' | 'all') {
    setAssignMode(mode);
    setTargetSprintId(sprints[0]?.id || '');
    setAssignSprintOpen(true);
  }

  async function handleConfirmAssignSprint(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !projectId || !targetSprintId) return;
    setAssigningSprint(true);
    try {
      if (currentBacklog) {
        const { data } = await api.post(
          `/api/companies/${activeCompany.id}/projects/${projectId}/backlogs/${currentBacklog.id}/assign-to-sprint`,
          {
            sprint_id: targetSprintId,
            ...(assignMode === 'selected' ? { item_ids: selectedIds } : {}),
          }
        );
        toast.success(data.message);
      } else if (assignMode === 'selected' && selectedIds.length > 0) {
        await api.patch(
          `/api/companies/${activeCompany.id}/projects/${projectId}/backlog/reorder`,
          {
            items: selectedIds.map((id, idx) => {
              const found = items.find((i) => i.id === id);
              return { id, backlog_order: found?.backlog_order ?? idx + 1, sprint_id: targetSprintId };
            }),
          }
        );
        toast.success(`Se asignaron ${selectedIds.length} tarea(s) al sprint.`);
      }
      setAssignSprintOpen(false);
      setSelectedIds([]);
      await Promise.all([loadItems(), loadMeta()]);
    } finally {
      setAssigningSprint(false);
    }
  }

  async function moveItem(index: number, direction: -1 | 1) {
    if (!activeCompany || !projectId || !canReorder) return;
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    const reordered = next.map((item, idx) => ({ ...item, backlog_order: idx + 1 }));
    setItems(reordered);
    try {
      await api.patch(`/api/companies/${activeCompany.id}/projects/${projectId}/backlog/reorder`, {
        items: reordered.map((i) => ({ id: i.id, backlog_order: i.backlog_order })),
      });
    } catch {
      loadItems();
    }
  }

  async function updateInlineField(
    itemId: string,
    payload: { sprint_id?: string | null; area_path_id?: string | null }
  ) {
    if (!activeCompany || !projectId) return;
    await api.patch(
      `/api/companies/${activeCompany.id}/projects/${projectId}/work-items/${itemId}`,
      payload
    );
    toast.success('Ítem actualizado.');
    loadItems();
  }

  async function handleAssign(itemId: string, userId: string | null) {
    if (!activeCompany || !projectId) return;
    await api.patch(
      `/api/companies/${activeCompany.id}/projects/${projectId}/work-items/${itemId}/assign`,
      { assigned_to: userId }
    );
    toast.success('Asignación actualizada.');
    loadItems();
  }

  async function handleDelete(item: WorkItemRow) {
    if (!activeCompany || !projectId) return;
    if (!(await confirm({ title: 'Eliminar Work Item', message: `¿Eliminar "${item.title}"?`, confirmLabel: 'Eliminar' }))) return;
    await api.delete(
      `/api/companies/${activeCompany.id}/projects/${projectId}/work-items/${item.id}`
    );
    toast.success('Work Item eliminado.');
    await Promise.all([loadItems(), loadMeta()]);
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleSelectAll() {
    if (selectedIds.length === items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i.id));
    }
  }

  if (!activeCompany || !projectId) return null;

  return (
    <div className="p-5 sm:p-6 max-w-[1560px] mx-auto space-y-5">
      <nav className="flex items-center gap-2 text-xs text-secondary">
        <Link to="/manager/projects" className="hover:text-primary">
          {activeCompany.name}
        </Link>
        <span>/</span>
        <span className="text-secondary">{activeProject?.name || 'Proyecto'}</span>
        <span>/</span>
        <span className="text-primary font-medium">{tpl.backlogNavLabel}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary flex items-center gap-2">
            <ListTodo className="h-5 w-5 text-accent" />
            <span>{tpl.backlogTitle}</span>
          </h1>
          <p className="text-xs text-secondary mt-0.5">{tpl.backlogSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Can permission="workitem.create">
            <button
              type="button"
              onClick={() => setNewBacklogOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition"
            >
              <FolderPlus className="h-3.5 w-3.5 text-accent" />
              <span>Nuevo Backlog</span>
            </button>
          </Can>

          <Can permission="workitem.create">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition"
            >
              <FileUp className="h-3.5 w-3.5 text-accent" />
              <span>Importar Backlog / Tareas</span>
            </button>
          </Can>

          <Can permission="workitem.create">
            <button
              type="button"
              onClick={() => setBulkAddOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition"
            >
              <Plus className="h-3.5 w-3.5 text-accent" />
              <span>Pegado masivo</span>
            </button>
          </Can>

          <Can permission="workitem.create">
            <button
              type="button"
              onClick={() => setCreateItemOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo Work Item</span>
            </button>
          </Can>
        </div>
      </div>

      {canCreate && (
        <form
          onSubmit={handleQuickAdd}
          className="grid gap-2 rounded-xl border border-border-default bg-surface p-3 sm:grid-cols-[145px_minmax(180px,1fr)_130px_90px_auto]"
        >
          <select
            aria-label="Tipo para tarea rápida"
            value={quickType}
            onChange={(event) => setQuickType(event.target.value as WorkItemType)}
            className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary"
          >
            {Object.values(WorkItemType).map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <input
            ref={quickTitleRef}
            value={quickTitle}
            onChange={(event) => setQuickTitle(event.target.value)}
            maxLength={255}
            placeholder="Título de tarea (Enter para agregar)"
            className="h-9 rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
          />
          <select
            aria-label="Prioridad para tarea rápida"
            value={quickPriority}
            onChange={(event) => setQuickPriority(Number(event.target.value))}
            className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary"
          >
            <option value={1}>1 — Crítica</option>
            <option value={2}>2 — Alta</option>
            <option value={3}>3 — Media</option>
            <option value={4}>4 — Baja</option>
          </select>
          <input
            aria-label="Story points para tarea rápida"
            type="number"
            min="0"
            max="999.99"
            step="0.5"
            value={quickPoints}
            onChange={(event) => setQuickPoints(event.target.value)}
            placeholder="Pts"
            className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={!quickTitle.trim() || quickSaving}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {quickSaving ? 'Agregando...' : 'Agregar'}
          </button>
        </form>
      )}

      {/* Backlog selector bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-default bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedBacklogId}
            onChange={(e) => setSelectedBacklogId(e.target.value)}
            aria-label="Seleccionar backlog"
            className="h-9 min-w-[220px] rounded-lg border border-border-default bg-canvas px-3 text-xs font-medium text-primary focus:border-accent focus:outline-none"
          >
            <option value="ALL">Todos los Backlogs</option>
            <option value="none">Sin backlog asignado</option>
            {backlogs.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.pending_items} pend. / {b.total_items} total)
                {b.status === BacklogStatus.INACTIVE ? ' [Inactivo]' : ''}
              </option>
            ))}
          </select>

          {currentBacklog && (
            <>
              <Badge
                variant={currentBacklog.status === BacklogStatus.ACTIVE ? 'success' : 'neutral'}
              >
                {currentBacklog.status === BacklogStatus.ACTIVE ? 'Activo' : 'Inactivo'}
              </Badge>
              {canReorder && (
                <button
                  type="button"
                  onClick={toggleBacklogStatus}
                  className="text-xs text-secondary hover:text-primary underline underline-offset-2"
                >
                  {currentBacklog.status === BacklogStatus.ACTIVE ? 'Desactivar' : 'Activar'}
                </button>
              )}
              <span className="text-xs text-secondary">
                {currentBacklog.completed_items}/{currentBacklog.total_items} completadas
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasSprints && canManageSprints && selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setMoveSprintOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-accent-fg hover:bg-accent-hover transition"
            >
              <SendToBack className="h-3.5 w-3.5" />
              <span>Asignar seleccionadas a Sprint ({selectedIds.length})</span>
            </button>
          )}
          {hasSprints && canManageSprints && currentBacklog && currentBacklog.pending_items > 0 && (
            <button
              type="button"
              onClick={() => openAssignSprint('all')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-3 text-xs font-medium text-accent hover:bg-accent/20 transition"
            >
              <SendToBack className="h-3.5 w-3.5" />
              <span>Asignar todo a Sprint</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar en el backlog..."
            className="h-9 w-full rounded-lg border border-border-default bg-surface pl-8 pr-2.5 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as '' | WorkItemType)}
          className="h-9 rounded-lg border border-border-default bg-surface px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
        >
          <option value="">Todos los tipos</option>
          <option value={WorkItemType.EPIC}>EPIC</option>
          <option value={WorkItemType.USER_STORY}>{tpl.storyLabel}</option>
          <option value={WorkItemType.ISSUE}>ISSUE</option>
          <option value={WorkItemType.TASK}>TASK</option>
          <option value={WorkItemType.BUG}>BUG</option>
        </select>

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
      </div>

      {/* Table */}
      <div ref={backlogScrollerRef} className="max-h-[70vh] overflow-auto rounded-xl border border-border-default bg-surface">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="border-b border-border-default bg-surface-subtle text-[11px] uppercase tracking-wider text-secondary">
              {hasSprints && canManageSprints && (
                <th className="px-3 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={items.length > 0 && selectedIds.length === items.length}
                    onChange={toggleSelectAll}
                    className="h-3.5 w-3.5 accent-accent"
                  />
                </th>
              )}
              {canReorder && <th className="px-3 py-3 w-16">Orden</th>}
              <th className="px-3 py-3 w-24">Tipo</th>
              <th className="px-3 py-3 min-w-[240px]">Título</th>
              <th className="px-3 py-3 w-36">Asignado a</th>
              {hasSprints && (
                <th className="px-3 py-3 w-36">
                  {tpl.sprintsNavLabel === 'Iteraciones' ? 'Iteración' : 'Sprint'}
                </th>
              )}
              <th className="px-3 py-3 w-36">Area Path</th>
              <th className="px-3 py-3 w-14 text-right">Pts</th>
              <th className="px-3 py-3 w-24">Estado</th>
              {canDelete && <th className="px-3 py-3 w-10"></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle/70">
            {loading ? (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-secondary">
                  Cargando backlog...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-12 text-center text-muted">
                  No hay ítems en este backlog.
                </td>
              </tr>
            ) : (
              <>
                {virtualRows.length > 0 && virtualRows[0].start > 40 && (
                  <tr aria-hidden="true">
                    <td colSpan={10} style={{ height: virtualRows[0].start - 40 }} />
                  </tr>
                )}
                {virtualRows.map((virtualRow) => {
                  const idx = virtualRow.index;
                  const item = items[idx];
                  return (
                <tr
                  key={item.id}
                  ref={rowVirtualizer.measureElement}
                  data-index={virtualRow.index}
                  className="hover:bg-surface-subtle/60 transition"
                >
                  {hasSprints && canManageSprints && (
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        className="h-3.5 w-3.5 accent-accent"
                      />
                    </td>
                  )}
                  {canReorder && (
                    <td className="px-3 py-2.5">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          className="rounded p-1 text-secondary hover:bg-surface-subtle hover:text-primary disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          className="rounded p-1 text-secondary hover:bg-surface-subtle hover:text-primary disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  )}
                  <td className="px-3 py-2.5">
                    <Badge variant={getTypeVariant(item.type)}>
                      {getWorkItemTypeLabel(item.type, tpl)}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className={`flex flex-wrap items-center gap-1.5 ${item.parent_id ? 'pl-4' : ''}`}>
                      <button
                        type="button"
                        onClick={() => setDetailItemId(item.id)}
                        className="text-left font-medium text-primary hover:text-accent cursor-pointer"
                      >
                        {item.parent_id ? <span className="text-muted mr-1">↳</span> : null}
                        {item.title}
                      </button>
                      {item.assigned_by_system && (
                        <span
                          title="Asignada automáticamente por Smart Auto-Assign"
                          className="inline-flex items-center gap-0.5 rounded border border-accent/35 bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent whitespace-nowrap"
                        >
                          <Zap className="h-2.5 w-2.5" />
                          <span>Auto</span>
                        </span>
                      )}
                      {item.is_waiting_client && (
                        <span
                          title={item.waiting_client_reason || 'Esperando respuesta del cliente'}
                          className="inline-flex items-center gap-1 rounded border border-accent/35 bg-accent/10 px-1.5 py-0.5 text-[11px] font-medium text-accent whitespace-nowrap"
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
                                    (b) =>
                                      `• #${b.backlog_order} ${b.title} (${
                                        b.assigned_to_name || 'Sin asignar'
                                      })`
                                  )
                                  .join('\n')}`
                              : 'Esta tarea está bloqueada'
                          }
                          className="inline-flex items-center gap-1 rounded border border-warning/35 bg-warning/10 px-1.5 py-0.5 text-[11px] font-medium text-warning whitespace-nowrap"
                        >
                          <Lock className="h-2.5 w-2.5" />
                          <span>Bloqueada ({item.blocked_by_count ?? 1})</span>
                        </span>
                      )}
                      {(item.blocking_count ?? 0) > 0 && (
                        <span
                          title={`Bloquea a ${item.blocking_count} tarea(s)`}
                          className="inline-flex items-center gap-1 rounded border border-border-default bg-canvas px-1.5 py-0.5 text-[11px] text-secondary whitespace-nowrap"
                        >
                          <Link2 className="h-2.5 w-2.5" />
                          <span>Bloquea a ({item.blocking_count})</span>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    {canEdit ? (
                      <select
                        value={item.assigned_to || ''}
                        onChange={(e) => handleAssign(item.id, e.target.value || null)}
                        className="h-7 w-full rounded border border-border-default bg-canvas px-1.5 text-[11px] text-primary focus:border-accent focus:outline-none"
                      >
                        <option value="">Sin asignar</option>
                        {members.map((m) => (
                          <option key={m.user_id} value={m.user_id}>
                            {m.full_name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-secondary">{item.assignee_name || 'Sin asignar'}</span>
                    )}
                  </td>
                  {hasSprints && (
                    <td className="px-3 py-2.5">
                      {canEdit ? (
                        <select
                          value={item.sprint_id || ''}
                          onChange={(e) =>
                            updateInlineField(item.id, { sprint_id: e.target.value || null })
                          }
                          className="h-7 w-full rounded border border-border-default bg-canvas px-1.5 text-[11px] text-primary focus:border-accent focus:outline-none"
                        >
                          <option value="">Backlog</option>
                          {sprints.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-secondary">{item.sprint_name || 'Backlog'}</span>
                      )}
                    </td>
                  )}
                  <td className="px-3 py-2.5">
                    {canEdit ? (
                      <select
                        value={item.area_path_id || ''}
                        onChange={(e) =>
                          updateInlineField(item.id, { area_path_id: e.target.value || null })
                        }
                        className="h-7 w-full rounded border border-border-default bg-canvas px-1.5 text-[11px] text-primary focus:border-accent focus:outline-none"
                      >
                        <option value="">Sin área</option>
                        {areaPaths.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.full_path}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-secondary truncate block max-w-[140px]">
                        {item.area_path || '—'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right text-secondary tabular-nums">
                    {item.story_points ?? '—'}
                  </td>
                  <td className="px-3 py-2.5 text-secondary">
                    {tpl.stateLabels[item.state] || item.state}
                  </td>
                  {canDelete && (
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="rounded p-1 text-muted hover:bg-danger/10 hover:text-danger"
                        title="Eliminar"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
                  );
                })}
                {virtualRows.length > 0 &&
                  rowVirtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end > 0 && (
                    <tr aria-hidden="true">
                      <td
                        colSpan={10}
                        style={{
                          height: Math.max(
                            0,
                            rowVirtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end
                          ),
                        }}
                      />
                    </tr>
                  )}
              </>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Nuevo Backlog */}
      <Modal
        open={newBacklogOpen}
        title="Nuevo Backlog"
        subtitle="Agrupa requerimientos para trabajarlos a lo largo de uno o varios Sprints."
        maxWidthClass="max-w-md"
        onClose={() => setNewBacklogOpen(false)}
      >
        <form onSubmit={handleCreateBacklog} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Nombre *</label>
            <input
              required
              minLength={2}
              value={backlogForm.name}
              onChange={(e) => setBacklogForm({ ...backlogForm, name: e.target.value })}
              placeholder="Fase 2 — Facturación"
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Descripción</label>
            <textarea
              rows={2}
              value={backlogForm.description}
              onChange={(e) => setBacklogForm({ ...backlogForm, description: e.target.value })}
              className="w-full rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary focus:border-accent focus:outline-none resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-border-default">
            <button
              type="button"
              onClick={() => setNewBacklogOpen(false)}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs text-primary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingBacklog}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {savingBacklog ? 'Creando...' : 'Crear Backlog'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Asignar a Sprint */}
      <Modal
        open={assignSprintOpen}
        title={assignMode === 'all' ? 'Asignar todo el backlog a Sprint' : 'Asignar seleccionadas a Sprint'}
        subtitle={
          assignMode === 'all'
            ? 'Se moverán todas las tareas pendientes (no resueltas/cerradas) de este backlog.'
            : `Se moverán ${selectedIds.length} tarea(s) seleccionada(s).`
        }
        maxWidthClass="max-w-sm"
        onClose={() => setAssignSprintOpen(false)}
      >
        <form onSubmit={handleConfirmAssignSprint} className="space-y-4">
          {sprints.length === 0 ? (
            <p className="text-xs text-secondary">Crea un sprint primero desde la pestaña Sprints.</p>
          ) : (
            <select
              required
              value={targetSprintId}
              onChange={(e) => setTargetSprintId(e.target.value)}
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
            >
              {sprints.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.status})
                </option>
              ))}
            </select>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-border-default">
            <button
              type="button"
              onClick={() => setAssignSprintOpen(false)}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs text-primary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={assigningSprint || !targetSprintId}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {assigningSprint ? 'Asignando...' : 'Asignar'}
            </button>
          </div>
        </form>
      </Modal>

      <ImportBacklogModal
        open={importOpen}
        companyId={activeCompany.id}
        projectId={projectId}
        projectName={activeProject?.name || 'Proyecto'}
        defaultBacklogId={currentBacklog?.id || null}
        onClose={() => setImportOpen(false)}
        onImported={async () => {
          await Promise.all([loadItems(), loadMeta()]);
        }}
      />

      <BulkAddTasksModal
        open={bulkAddOpen}
        companyId={activeCompany.id}
        projectId={projectId}
        backlogId={currentBacklog?.id || null}
        areaPaths={areaPaths}
        onClose={() => setBulkAddOpen(false)}
        onCreated={async () => {
          await Promise.all([loadItems(), loadMeta()]);
        }}
      />

      <MoveToSprintModal
        open={moveSprintOpen}
        companyId={activeCompany.id}
        projectId={projectId}
        backlogId={currentBacklog?.id || null}
        itemIds={selectedIds}
        sprints={sprints}
        members={members}
        onClose={() => setMoveSprintOpen(false)}
        onMoved={async () => {
          setSelectedIds([]);
          await Promise.all([loadItems(), loadMeta()]);
        }}
      />

      <WorkItemModal
        open={createItemOpen}
        companyId={activeCompany.id}
        projectId={projectId}
        processTemplate={activeProject?.process_template}
        showSprintSelection={hasSprints}
        defaultBacklogId={currentBacklog?.id || null}
        onClose={() => setCreateItemOpen(false)}
        onSaved={async () => {
          await Promise.all([loadItems(), loadMeta()]);
        }}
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
          await Promise.all([loadItems(), loadMeta(), refreshActiveBlocks()]);
        }}
        onOpenItem={(nextId) => setDetailItemId(nextId)}
      />
    </div>
  );
}
