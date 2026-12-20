import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  Lock,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { api } from '../../../../api/client';
import { SprintStatus, WorkItemState, WorkItemType } from '../../../../constants/enums';
import { useProjectPermissions } from '../../../../context/ProjectPermissionsContext';
import { useConfirm } from '../../../../context/ConfirmContext';
import { Can } from '../../../../components/ui/Can';
import { Pagination, PaginationMeta } from '../../../../components/ui/Pagination';
import { useManagerContext } from '../../components/ManagerLayout';
import { CreateDependencyModal } from '../../components/CreateDependencyModal';
import { WorkItemDetailModal } from '../../components/WorkItemDetailModal';
import { getProcessTemplateConfig, getWorkItemTypeLabel } from '../../config/processTemplates';
import { DependencyItemNode, DependencyRow, DependencySummary, SprintItem } from '../../types';

const PAGE_SIZE = 10;

function getTypePillClass(type: WorkItemType) {
  switch (type) {
    case WorkItemType.EPIC:
      return 'bg-accent/15 text-accent border-accent/30';
    case WorkItemType.USER_STORY:
      return 'bg-accent-hover/15 text-accent border-accent/30';
    case WorkItemType.BUG:
      return 'bg-danger/15 text-danger border-danger/30';
    case WorkItemType.ISSUE:
      return 'bg-warning/15 text-warning border-warning/30';
    default:
      return 'bg-accent/15 text-accent border-accent/30';
  }
}

function getStatePillClass(state: WorkItemState) {
  switch (state) {
    case WorkItemState.ACTIVE:
      return 'bg-accent-hover/15 text-accent border-accent/25';
    case WorkItemState.RESOLVED:
    case WorkItemState.CLOSED:
      return 'bg-success/15 text-success border-success/25';
    default:
      return 'bg-surface-subtle text-secondary border-border-default';
  }
}

function getInitials(name?: string | null) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

function TaskCell({
  node,
  stateLabel,
  typeLabel,
  onClick,
}: {
  node: DependencyItemNode;
  stateLabel: string;
  typeLabel: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left space-y-1.5 min-w-0 max-w-[340px]"
    >
      <div className="flex items-center gap-1.5">
        <span
          className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide font-mono ${getTypePillClass(
            node.type
          )}`}
        >
          {typeLabel} #{node.backlog_order}
        </span>
      </div>
      <p className="text-[13px] font-medium text-primary group-hover:text-accent transition truncate">
        {node.title}
      </p>
      <div className="flex items-center gap-2 text-[11px]">
        <span
          className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${getStatePillClass(
            node.state
          )}`}
        >
          {stateLabel}
        </span>
        {node.assigned_user ? (
          <span className="inline-flex items-center gap-1.5 text-secondary truncate">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-hover text-[8px] font-semibold text-accent-fg">
              {getInitials(node.assigned_user.full_name)}
            </span>
            <span className="truncate">{node.assigned_user.full_name}</span>
          </span>
        ) : (
          <span className="text-muted">Sin asignar</span>
        )}
      </div>
    </button>
  );
}

export function DependenciesPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject, refreshActiveBlocks } = useManagerContext();
  const { hasProjectPermission } = useProjectPermissions();
  const confirm = useConfirm();

  const tpl = getProcessTemplateConfig(activeProject?.process_template);
  const canEdit = hasProjectPermission('workitem.edit');

  const [rows, setRows] = useState<DependencyRow[]>([]);
  const [summary, setSummary] = useState<DependencySummary>({
    total_dependencies: 0,
    active_blocks: 0,
    unblocked_count: 0,
  });
  const [sprints, setSprints] = useState<SprintItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'' | 'BLOCKED' | 'UNBLOCKED'>('');
  const [sprintFilter, setSprintFilter] = useState<string>('all');
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeCompany || !projectId || !tpl.hasSprints) return;
    api
      .get(`/api/companies/${activeCompany.id}/projects/${projectId}/sprints`)
      .then(({ data }) => setSprints(data?.data || []))
      .catch(() => setSprints([]));
  }, [activeCompany, projectId, tpl.hasSprints]);

  const loadDependencies = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/dependencies`,
        {
          params: {
            status: statusFilter || undefined,
            sprint_id: sprintFilter !== 'all' ? sprintFilter : undefined,
            assigned_to: onlyMine ? 'me' : undefined,
            search: search.trim() || undefined,
          },
        }
      );
      setRows(data?.data || []);
      setSummary(
        data?.summary || { total_dependencies: 0, active_blocks: 0, unblocked_count: 0 }
      );
      setPage(1);
    } finally {
      setLoading(false);
    }
  }, [activeCompany, projectId, statusFilter, sprintFilter, onlyMine, search]);

  useEffect(() => {
    loadDependencies();
  }, [loadDependencies]);

  const meta: PaginationMeta = useMemo(() => {
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    return {
      total,
      page,
      limit: PAGE_SIZE,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }, [rows.length, page]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return rows.slice(start, start + PAGE_SIZE);
  }, [rows, page]);

  async function handleDelete(dep: DependencyRow) {
    if (!activeCompany || !projectId) return;
    if (
      !(await confirm({
        title: 'Eliminar dependencia',
        message: `¿Eliminar la dependencia entre #${dep.blocker.backlog_order} y #${dep.blocked.backlog_order}?`,
        confirmLabel: 'Eliminar',
      }))
    ) {
      return;
    }
    try {
      await api.delete(
        `/api/companies/${activeCompany.id}/projects/${projectId}/dependencies/${dep.link_id}`
      );
      toast.success('Dependencia eliminada.');
      await Promise.all([loadDependencies(), refreshActiveBlocks()]);
    } catch {
      // Interceptor muestra Toast
    }
  }

  if (!activeCompany || !projectId) return null;

  return (
    <div className="p-5 sm:p-6 max-w-[1560px] mx-auto space-y-5">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-secondary">
        <Link to="/manager/projects" className="hover:text-primary">
          {activeCompany.name}
        </Link>
        <span>/</span>
        <Link to={`/manager/projects/${projectId}/board`} className="hover:text-primary">
          {activeProject?.name || 'Proyecto'}
        </Link>
        <span>/</span>
        <span className="text-primary font-medium">Dependencias</span>
      </nav>

      {/* Title */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">
          Dependencias y Bloqueos
        </h1>
        <p className="text-xs text-secondary mt-1">
          Visualiza qué tareas deben completarse para desbloquear el flujo del proyecto.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-2.5 text-xs">
            <span className="text-secondary">Estado:</span>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as '' | 'BLOCKED' | 'UNBLOCKED')
              }
              aria-label="Filtrar por estado de bloqueo"
              className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer"
            >
              <option value="" className="bg-canvas">Todos</option>
              <option value="BLOCKED" className="bg-canvas">Bloqueadas</option>
              <option value="UNBLOCKED" className="bg-canvas">Desbloqueadas</option>
            </select>
          </div>

          {tpl.hasSprints && (
            <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-2.5 text-xs">
              <span className="text-secondary">
                {tpl.sprintsNavLabel === 'Iteraciones' ? 'Iteración:' : 'Sprint:'}
              </span>
              <select
                value={sprintFilter}
                onChange={(e) => setSprintFilter(e.target.value)}
                aria-label="Filtrar por sprint"
                className="bg-transparent font-medium text-primary focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-canvas">Todos</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id} className="bg-canvas">
                    {s.name} {s.status === SprintStatus.ACTIVE ? '(Activo)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOnlyMine((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
              onlyMine
                ? 'border-accent bg-accent/15 text-accent'
                : 'border-border-default bg-surface text-secondary hover:bg-surface-subtle'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Mis bloqueos</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar tarea o dependencias..."
              className="h-9 w-full rounded-lg border border-border-default bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <Can permission="workitem.edit">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Nueva dependencia</span>
            </button>
          </Can>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border-default bg-surface p-5">
          <p className="text-xs font-medium text-secondary">Dependencias totales</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-primary tabular-nums">
            {summary.total_dependencies}
          </p>
          <p className="mt-1 text-[11px] text-muted">Registradas en el proyecto</p>
        </div>

        <div className="rounded-xl border border-border-default bg-surface p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-secondary">Bloqueos activos</p>
            <AlertCircle
              className={`h-4 w-4 ${
                summary.active_blocks > 0 ? 'text-danger' : 'text-muted'
              }`}
            />
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight text-primary tabular-nums">
            {summary.active_blocks}
          </p>
          <p className="mt-1 text-[11px] text-muted">Retrasando tareas sucesoras</p>
        </div>

        <div className="rounded-xl border border-border-default bg-surface p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-secondary">Desbloqueadas</p>
            <CheckCircle2 className="h-4 w-4 text-success" />
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight text-primary tabular-nums">
            {summary.unblocked_count}
          </p>
          <p className="mt-1 text-[11px] text-muted">Listas para trabajar</p>
        </div>
      </div>

      {/* Dependencies Table */}
      <div className="rounded-xl border border-border-default bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-default bg-surface-subtle text-[11px] font-semibold uppercase tracking-wider text-secondary">
                <th className="px-5 py-3">Tarea predecesora (debe terminar)</th>
                <th className="px-3 py-3 text-center w-36"></th>
                <th className="px-5 py-3">Tarea bloqueada (en espera)</th>
                <th className="px-5 py-3 w-40">Estado</th>
                <th className="px-5 py-3 text-right w-28">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/75">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-xs text-secondary">
                    Cargando dependencias...
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-14 text-center">
                    <p className="text-sm font-medium text-secondary">
                      No hay dependencias registradas
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {statusFilter || sprintFilter !== 'all' || onlyMine || search
                        ? 'Prueba ajustando los filtros activos.'
                        : 'Crea una dependencia para rastrear qué tareas bloquean a otras.'}
                    </p>
                  </td>
                </tr>
              ) : (
                pagedRows.map((dep) => (
                  <tr key={dep.link_id} className="hover:bg-surface-subtle/50 transition">
                    <td className="px-5 py-4 align-middle">
                      <TaskCell
                        node={dep.blocker}
                        typeLabel={getWorkItemTypeLabel(dep.blocker.type, tpl)}
                        stateLabel={tpl.stateLabels[dep.blocker.state] || dep.blocker.state}
                        onClick={() => setDetailItemId(dep.blocker.id)}
                      />
                    </td>
                    <td className="px-3 py-4 align-middle text-center whitespace-nowrap">
                      <span className="text-[11px] font-medium text-secondary">
                        → bloquea a →
                      </span>
                    </td>
                    <td className="px-5 py-4 align-middle">
                      <TaskCell
                        node={dep.blocked}
                        typeLabel={getWorkItemTypeLabel(dep.blocked.type, tpl)}
                        stateLabel={tpl.stateLabels[dep.blocked.state] || dep.blocked.state}
                        onClick={() => setDetailItemId(dep.blocked.id)}
                      />
                    </td>
                    <td className="px-5 py-4 align-middle whitespace-nowrap">
                      {dep.is_active_block ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-warning/35 bg-warning/10 px-2.5 py-1 text-[11px] font-medium text-warning">
                          <Lock className="h-3 w-3" />
                          <span>Bloqueada</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-success/35 bg-success/10 px-2.5 py-1 text-[11px] font-medium text-success">
                          <Check className="h-3 w-3" />
                          <span>Desbloqueada</span>
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 align-middle text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailItemId(dep.blocked.id)}
                          title="Ver tarea bloqueada"
                          className="rounded-lg p-1.5 text-secondary hover:bg-surface-subtle hover:text-primary transition"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleDelete(dep)}
                            title="Eliminar dependencia"
                            className="rounded-lg p-1.5 text-secondary hover:bg-danger/10 hover:text-danger transition"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <CreateDependencyModal
        open={createOpen}
        companyId={activeCompany.id}
        projectId={projectId}
        onClose={() => setCreateOpen(false)}
        onCreated={async () => {
          await Promise.all([loadDependencies(), refreshActiveBlocks()]);
        }}
      />

      <WorkItemDetailModal
        open={!!detailItemId}
        companyId={activeCompany.id}
        projectId={projectId}
        itemId={detailItemId}
        processTemplate={activeProject?.process_template}
        onClose={() => setDetailItemId(null)}
        onUpdated={async () => {
          await Promise.all([loadDependencies(), refreshActiveBlocks()]);
        }}
        onOpenItem={(nextId) => setDetailItemId(nextId)}
      />
    </div>
  );
}
