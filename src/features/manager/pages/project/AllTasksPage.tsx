import { memo, useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckSquare, Filter, Search, X } from 'lucide-react';
import { api } from '../../../../api/client';
import { Pagination, PaginationMeta } from '../../../../components/ui/Pagination';
import { Can } from '../../../../components/ui/Can';
import { WorkItemDetailModal } from '../../components/WorkItemDetailModal';
import { useManagerContext } from '../../components/ManagerLayout';
import { SprintStatus, WorkItemState, WorkItemType } from '../../../../constants/enums';
import { AreaPathItem, ProjectMemberItem, SprintItem, WorkItemRow } from '../../types';

const EMPTY_META: PaginationMeta = {
  total: 0, page: 1, limit: 20, totalPages: 1, hasNext: false, hasPrev: false,
};

interface CapacityUser {
  user_id: string;
  full_name: string;
  available_hours_today: number;
  assigned_remaining_hours: number;
}

interface AllTasksRowProps {
  item: WorkItemRow;
  selected: boolean;
  onToggle: (id: string) => void;
  onOpen: (id: string) => void;
}

const AllTasksTableRow = memo(function AllTasksTableRow({
  item,
  selected,
  onToggle,
  onOpen,
}: AllTasksRowProps) {
  return (
    <tr className="cursor-pointer hover:bg-surface-subtle/60" onClick={() => onOpen(item.id)}>
      <td className="px-4 py-3" onClick={(event) => event.stopPropagation()}>
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggle(item.id)}
          aria-label={`Seleccionar ${item.title}`}
        />
      </td>
      <td className="px-3 py-3">
        <p className="font-medium text-primary">{item.title}</p>
        <p className="mt-0.5 font-mono text-[11px] text-muted">#{item.backlog_order} · {item.type}</p>
      </td>
      <td className="px-3 py-3 text-xs text-secondary">{item.sprint_name || 'Backlog'}</td>
      <td className="px-3 py-3">
        <span className="rounded-full bg-surface-subtle px-2 py-1 text-[11px] text-secondary">{item.state}</span>
        {item.is_blocked && <span className="ml-1 rounded-full bg-danger/10 px-2 py-1 text-[11px] text-danger">Bloqueada</span>}
      </td>
      <td className="px-3 py-3 text-xs text-secondary">{item.assignee_name || 'Sin asignar'}</td>
      <td className="px-3 py-3 text-xs text-secondary">{item.area_path || '—'}</td>
      <td className="px-3 py-3 font-mono text-xs text-secondary">{item.story_points ?? '—'} / {item.estimated_hours ?? '—'}h</td>
    </tr>
  );
});

export function AllTasksPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();
  const [rows, setRows] = useState<WorkItemRow[]>([]);
  const [sprints, setSprints] = useState<SprintItem[]>([]);
  const [members, setMembers] = useState<ProjectMemberItem[]>([]);
  const [areaPaths, setAreaPaths] = useState<AreaPathItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [sprintId, setSprintId] = useState('all');
  const [state, setState] = useState<'' | WorkItemState>('');
  const [type, setType] = useState<'' | WorkItemType>('');
  const [assignee, setAssignee] = useState('');
  const [areaPathId, setAreaPathId] = useState('');
  const [blocked, setBlocked] = useState<'' | 'true' | 'false'>('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [capacityUsers, setCapacityUsers] = useState<CapacityUser[]>([]);
  const [bulkAssignee, setBulkAssignee] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetSprint, setTargetSprint] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [detailId, setDetailId] = useState<string | null>(null);

  const loadItems = useCallback(async (signal: AbortSignal = new AbortController().signal) => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/work-items`,
        {
          params: {
            page,
            limit: EMPTY_META.limit,
            sprint_id: sprintId,
            state: state || undefined,
            type: type || undefined,
            assigned_to: assignee || undefined,
            area_path_id: areaPathId || undefined,
            is_blocked: blocked || undefined,
            search: debouncedSearch || undefined,
          },
          signal,
        }
      );
      if (signal.aborted) return;
      setRows(data.data || []);
      setMeta(data.meta || EMPTY_META);
      setSelectedIds([]);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [activeCompany, projectId, page, sprintId, state, type, assignee, areaPathId, blocked, debouncedSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => { setPage(1); }, [sprintId, state, type, assignee, areaPathId, blocked, debouncedSearch]);
  useEffect(() => {
    const controller = new AbortController();
    void loadItems(controller.signal).catch(() => undefined);
    return () => controller.abort();
  }, [loadItems]);

  useEffect(() => {
    if (!activeCompany || !projectId) return;
    Promise.all([
      api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/sprints`),
      api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/members`, {
        params: { page: 1, limit: 100 },
      }),
      api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/area-paths`),
      api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/capacity/users`),
    ]).then(([sprintsRes, membersRes, areaRes, capacityRes]) => {
      setSprints(sprintsRes.data.data || []);
      setMembers(membersRes.data.data || []);
      setAreaPaths(areaRes.data.data || []);
      setCapacityUsers(capacityRes.data.data || []);
    });
  }, [activeCompany, projectId]);

  const pageRows = rows;
  const pageMeta = meta;

  const toggleSelected = useCallback((id: string) => {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]);
  }, []);

  async function moveSelected() {
    if (!activeCompany || !projectId || !targetSprint || selectedIds.length === 0) return;
    try {
      await api.post(
        `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${targetSprint}/items`,
        { item_ids: selectedIds }
      );
      toast.success(`${selectedIds.length} tarea(s) movidas al Sprint.`);
      await loadItems();
    } catch {
      // Interceptor muestra el error.
    }
  }

  async function removeSelected() {
    if (!activeCompany || !projectId) return;
    const grouped = new Map<string, string[]>();
    for (const id of selectedIds) {
      const item = rows.find((row) => row.id === id);
      if (!item?.sprint_id) continue;
      grouped.set(item.sprint_id, [...(grouped.get(item.sprint_id) || []), id]);
    }
    try {
      await Promise.all([...grouped.entries()].flatMap(([sprint, ids]) =>
        ids.map((id) => api.delete(
          `/api/companies/${activeCompany.id}/projects/${projectId}/sprints/${sprint}/items/${id}`
        ))
      ));
      toast.success('Tareas devueltas al Backlog.');
      await loadItems();
    } catch {
      // Interceptor muestra el error.
    }
  }

  async function assignSelected() {
    if (!activeCompany || !projectId || !bulkAssignee || selectedIds.length === 0) return;
    setAssigning(true);
    try {
      await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}/work-items/bulk/assign`,
        {
          item_ids: selectedIds,
          assigned_to: bulkAssignee === 'unassigned' ? null : bulkAssignee,
        }
      );
      toast.success(
        bulkAssignee === 'unassigned'
          ? `${selectedIds.length} tarea(s) quedaron sin asignar.`
          : `${selectedIds.length} tarea(s) asignadas.`
      );
      setBulkAssignee('');
      await loadItems();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setAssigning(false);
    }
  }

  if (!activeCompany || !projectId) return null;

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 p-5 sm:p-8">
      <header>
        <p className="mb-1 text-xs text-secondary">{activeProject?.name || 'Proyecto'}</p>
        <h1 className="text-2xl font-semibold text-primary">Todas las tareas</h1>
        <p className="mt-1 text-sm text-secondary">
          Lista maestra de tareas de todos los Sprints y del Backlog.
        </p>
      </header>

      <section className="rounded-xl border border-border-default bg-surface p-4">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-secondary">
          <Filter className="h-3.5 w-3.5" /> Filtros
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          <label className="relative sm:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar tareas..." className="h-9 w-full rounded-lg border border-border-default bg-canvas pl-9 pr-3 text-xs text-primary" />
          </label>
          <select aria-label="Filtrar por Sprint" value={sprintId} onChange={(e) => setSprintId(e.target.value)} className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary">
            <option value="all">Sprint: Todos</option>
            <option value="none">Sin Sprint / Backlog</option>
            {sprints.map((sprint) => <option key={sprint.id} value={sprint.id}>{sprint.name}</option>)}
          </select>
          <select aria-label="Filtrar por estado" value={state} onChange={(e) => setState(e.target.value as '' | WorkItemState)} className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary">
            <option value="">Estado: Todos</option>
            {Object.values(WorkItemState).map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select aria-label="Filtrar por tipo" value={type} onChange={(e) => setType(e.target.value as '' | WorkItemType)} className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary">
            <option value="">Tipo: Todos</option>
            {Object.values(WorkItemType).map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select aria-label="Filtrar por responsable" value={assignee} onChange={(e) => setAssignee(e.target.value)} className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary">
            <option value="">Asignado: Todos</option>
            <option value="me">Mis tareas</option>
            {members.map((member) => <option key={member.user_id} value={member.user_id}>{member.full_name}</option>)}
          </select>
          <select aria-label="Filtrar por área" value={areaPathId} onChange={(e) => setAreaPathId(e.target.value)} className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary">
            <option value="">Área: Todas</option>
            {areaPaths.map((area) => <option key={area.id} value={area.id}>{area.full_path}</option>)}
          </select>
          <select aria-label="Filtrar bloqueos" value={blocked} onChange={(e) => setBlocked(e.target.value as '' | 'true' | 'false')} className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary">
            <option value="">Bloqueadas: Todas</option>
            <option value="true">Solo bloqueadas</option>
            <option value="false">No bloqueadas</option>
          </select>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
        <div className="flex items-center justify-between border-b border-border-default px-4 py-3 text-xs text-secondary">
          <span>{rows.length} tarea(s)</span>
          {selectedIds.length > 0 && (
            <button type="button" onClick={() => setSelectedIds([])} className="inline-flex items-center gap-1 text-accent">
              <X className="h-3.5 w-3.5" /> Limpiar selección
            </button>
          )}
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-secondary">Cargando tareas...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-surface-subtle text-xs text-secondary">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Seleccionar todas las tareas de esta página"
                      checked={pageRows.length > 0 && pageRows.every((item) => selectedIds.includes(item.id))}
                      onChange={() => {
                        const pageIds = pageRows.map((item) => item.id);
                        setSelectedIds((current) => pageIds.every((id) => current.includes(id))
                          ? current.filter((id) => !pageIds.includes(id))
                          : [...new Set([...current, ...pageIds])]);
                      }}
                    />
                  </th>
                  <th className="px-3 py-3 font-medium">Tarea</th>
                  <th className="px-3 py-3 font-medium">Sprint</th>
                  <th className="px-3 py-3 font-medium">Estado</th>
                  <th className="px-3 py-3 font-medium">Responsable</th>
                  <th className="px-3 py-3 font-medium">Área</th>
                  <th className="px-3 py-3 font-medium">Pts / Horas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {pageRows.map((item) => (
                  <AllTasksTableRow
                    key={item.id}
                    item={item}
                    selected={selectedIds.includes(item.id)}
                    onToggle={toggleSelected}
                    onOpen={setDetailId}
                  />
                ))}
                {!pageRows.length && <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-secondary">No hay tareas con esos filtros.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={pageMeta} onPageChange={setPage} />
      </section>

      <Can anyPermissions={['sprint.manage', 'workitem.edit']}>
        {selectedIds.length > 0 && (
          <div className="fixed bottom-5 left-1/2 z-40 flex w-[min(96vw,1040px)] -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-xl border border-border-default bg-card p-3 shadow-xl">
            <div className="flex items-center gap-2 text-xs font-medium text-primary">
              <CheckSquare className="h-4 w-4 text-accent" /> {selectedIds.length} seleccionadas
            </div>
            <div className="flex items-center gap-2">
              <Can permission="workitem.edit">
                <select value={bulkAssignee} onChange={(e) => setBulkAssignee(e.target.value)} aria-label="Asignar tareas seleccionadas" className="h-8 max-w-56 rounded-lg border border-border-default bg-canvas px-2 text-xs text-primary">
                  <option value="">Asignar responsable...</option>
                  {capacityUsers.map((member) => <option key={member.user_id} value={member.user_id}>{member.full_name} · {member.available_hours_today} h disponibles</option>)}
                  <option value="unassigned">Dejar sin asignar</option>
                </select>
                <button type="button" disabled={!bulkAssignee || assigning} onClick={() => void assignSelected()} className="h-8 rounded-lg border border-accent/50 px-3 text-xs font-semibold text-accent disabled:opacity-40">{assigning ? 'Asignando...' : 'Asignar'}</button>
              </Can>
              <Can permission="sprint.manage">
                <select value={targetSprint} onChange={(e) => setTargetSprint(e.target.value)} className="h-8 max-w-44 rounded-lg border border-border-default bg-canvas px-2 text-xs text-primary">
                  <option value="">Mover a Sprint...</option>
                  {sprints.filter((sprint) => sprint.status === SprintStatus.PLANNED || sprint.status === SprintStatus.ACTIVE).map((sprint) => <option key={sprint.id} value={sprint.id}>{sprint.name}</option>)}
                </select>
                <button type="button" disabled={!targetSprint} onClick={moveSelected} className="h-8 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg disabled:opacity-40">Mover seleccionadas</button>
                <button type="button" onClick={removeSelected} className="h-8 rounded-lg border border-border-default px-3 text-xs text-primary">Quitar de Sprint</button>
              </Can>
            </div>
          </div>
        )}
      </Can>

      <WorkItemDetailModal
        open={!!detailId}
        companyId={activeCompany.id}
        projectId={projectId}
        itemId={detailId}
        processTemplate={activeProject?.process_template}
        showSprintSelection={activeProject?.methodology !== 'SIMPLE'}
        onClose={() => setDetailId(null)}
        onUpdated={loadItems}
        onOpenItem={setDetailId}
      />
    </div>
  );
}
