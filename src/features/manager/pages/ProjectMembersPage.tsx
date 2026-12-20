import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  FileUp,
  Kanban,
  Pencil,
  Plus,
  XCircle,
} from 'lucide-react';
import { api } from '../../../api/client';
import { AccessLevel, ProjectVisibility, WorkItemType } from '../../../constants/enums';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { Can } from '../../../components/ui/Can';
import { PaginationMeta } from '../../../components/ui/Pagination';
import { useManagerContext } from '../components/ManagerLayout';
import { useConfirm } from '../../../context/ConfirmContext';
import { AddProjectMemberDrawer } from '../components/AddProjectMemberDrawer';
import { ImportBacklogModal } from '../components/ImportBacklogModal';
import { ProjectItem, ProjectMemberItem, ProjectRoleItem, WorkItemRow } from '../types';

const AVATAR_GRADIENTS = [
  'from-accent to-accent-hover',
  'from-success to-accent-hover',
  'from-accent to-accent-hover',
  'from-warning to-warning',
  'from-danger to-danger',
  'from-accent to-accent-hover',
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

function getGradient(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function getRoleVariant(roleName: string): 'info' | 'success' | 'neutral' | 'warning' {
  const lower = roleName.toLowerCase();
  if (lower.includes('admin')) return 'info';
  if (lower.includes('contributor')) return 'success';
  if (lower.includes('stakeholder')) return 'warning';
  return 'neutral';
}

function formatRelativeDate(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Hace ${days} día${days === 1 ? '' : 's'}`;
  const months = Math.floor(days / 30);
  return `Hace ${months} mes${months === 1 ? '' : 'es'}`;
}

export function ProjectMembersPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const {
    activeCompany,
    loadingCompanies,
    setActiveProject,
    projectSubTab,
    setProjectSubTab,
  } = useManagerContext();

  const [project, setProject] = useState<ProjectItem | null>(null);
  const [roles, setRoles] = useState<ProjectRoleItem[]>([]);
  const [members, setMembers] = useState<ProjectMemberItem[]>([]);
  const [allMemberIds, setAllMemberIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [workItems, setWorkItems] = useState<WorkItemRow[]>([]);
  const [loadingWorkItems, setLoadingWorkItems] = useState(false);

  // Edit role modal
  const [editingMember, setEditingMember] = useState<ProjectMemberItem | null>(null);
  const [editRoleId, setEditRoleId] = useState('');
  const [savingRole, setSavingRole] = useState(false);

  // Settings tab form
  const [settingsForm, setSettingsForm] = useState({
    name: '',
    description: '',
    visibility: ProjectVisibility.PRIVATE,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });

  useEffect(() => {
    setProjectSubTab('members');
  }, [projectId, setProjectSubTab]);

  const loadProjectAndRoles = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    try {
      const [projRes, rolesRes] = await Promise.all([
        api.get(`/api/companies/${activeCompany.id}/projects/${projectId}`),
        api.get(`/api/companies/${activeCompany.id}/projects/roles`),
      ]);
      const proj: ProjectItem = projRes.data.data;
      setProject(proj);
      setActiveProject(proj);
      setRoles(rolesRes.data.data || []);
      setSettingsForm({
        name: proj.name,
        description: proj.description || '',
        visibility: proj.visibility,
      });
    } catch {
      setProject(null);
      setActiveProject(null);
    }
  }, [activeCompany, projectId, setActiveProject]);

  const loadMembers = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const [pagedRes, idsRes] = await Promise.all([
        api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/members`, {
          params: {
            page,
            limit: 10,
            search: search.trim() || undefined,
            role_id: roleFilter || undefined,
          },
        }),
        api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/members`, {
          params: { page: 1, limit: 100 },
        }),
      ]);
      setMembers(pagedRes.data.data || []);
      setMeta(pagedRes.data.meta);
      setAllMemberIds((idsRes.data.data || []).map((m: ProjectMemberItem) => m.user_id));
    } finally {
      setLoading(false);
    }
  }, [activeCompany, projectId, page, search, roleFilter]);

  useEffect(() => {
    loadProjectAndRoles();
  }, [loadProjectAndRoles]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const loadWorkItems = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoadingWorkItems(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/work-items`
      );
      setWorkItems(data.data || []);
    } finally {
      setLoadingWorkItems(false);
    }
  }, [activeCompany, projectId]);

  useEffect(() => {
    if (projectSubTab === 'boards') {
      loadWorkItems();
    }
  }, [projectSubTab, loadWorkItems]);

  async function handleSaveRole(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !projectId || !editingMember || !editRoleId) return;
    setSavingRole(true);
    try {
      await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}/members/${editingMember.user_id}`,
        { role_id: editRoleId }
      );
      toast.success('Rol actualizado correctamente.');
      setEditingMember(null);
      loadMembers();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSavingRole(false);
    }
  }

  async function handleRemoveMember(member: ProjectMemberItem) {
    if (!activeCompany || !projectId) return;
    if (
      !(await confirm({
        title: 'Quitar miembro',
        message: `¿Quitar a "${member.full_name}" de este proyecto? Seguirá activo en la empresa.`,
        confirmLabel: 'Quitar',
      }))
    ) {
      return;
    }
    await api.delete(
      `/api/companies/${activeCompany.id}/projects/${projectId}/members/${member.user_id}`
    );
    toast.success('Miembro removido del proyecto.');
    loadMembers();
  }

  async function handleSaveProjectSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !projectId) return;
    setSavingSettings(true);
    try {
      const { data } = await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}`,
        {
          name: settingsForm.name.trim(),
          description: settingsForm.description.trim() || null,
          visibility: settingsForm.visibility,
        }
      );
      setProject(data.data);
      setActiveProject(data.data);
      toast.success('Proyecto actualizado correctamente.');
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSavingSettings(false);
    }
  }

  const columns: Column<ProjectMemberItem>[] = [
    {
      key: 'member',
      header: 'Miembro',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${getGradient(
              r.email
            )} text-xs font-semibold text-primary ring-1 ring-border-default/50`}
          >
            {getInitials(r.full_name)}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-primary truncate">{r.full_name}</p>
            <p className="text-xs text-secondary truncate">{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Rol en este proyecto',
      render: (r) => <Badge variant={getRoleVariant(r.role_name)}>{r.role_name}</Badge>,
    },
    {
      key: 'access_source',
      header: 'Origen',
      render: (r) =>
        r.access_source === 'TEAM' ? (
          <Badge variant="info">Vía {r.team_name || 'equipo'}</Badge>
        ) : (
          <Badge variant="neutral">Individual</Badge>
        ),
    },
    {
      key: 'access_level',
      header: 'Nivel global',
      render: (r) => (
        <Badge variant="neutral">
          {r.access_level === AccessLevel.BASIC ? 'Basic' : 'Stakeholder'}
        </Badge>
      ),
    },
    {
      key: 'assigned_at',
      header: 'Fecha asignación',
      render: (r) => (
        <span className="text-xs text-secondary">{formatRelativeDate(r.assigned_at)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (r) => (
        r.access_source === 'INDIVIDUAL' ? (
          <Can permission="project.manage_members">
            <div className="inline-flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingMember(r);
                  setEditRoleId(r.role_id || '');
                }}
                className="rounded-md p-1.5 text-secondary hover:bg-surface-subtle hover:text-primary transition"
                title="Cambiar rol"
                aria-label="Cambiar rol"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleRemoveMember(r)}
                className="rounded-md p-1.5 text-secondary hover:bg-danger/10 hover:text-danger transition"
                title="Quitar del proyecto"
                aria-label="Quitar del proyecto"
              >
                <XCircle className="h-3.5 w-3.5" />
              </button>
            </div>
          </Can>
        ) : (
          <span className="text-xs text-muted">Administra el equipo</span>
        )
      ),
    },
  ];

  if (loadingCompanies) {
    return <div className="p-8 text-sm text-secondary">Cargando...</div>;
  }

  if (!activeCompany || !project) {
    return (
      <div className="p-8 text-sm text-secondary">
        Cargando proyecto...{' '}
        <Link to="/manager/projects" className="text-accent hover:underline ml-2">
          Volver a proyectos
        </Link>
      </div>
    );
  }

  const tabLabel =
    projectSubTab === 'boards'
      ? 'Tableros'
      : projectSubTab === 'members'
        ? 'Miembros'
        : 'Configuración';

  return (
    <div className="p-5 sm:p-8 max-w-[1400px] mx-auto space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-secondary">
        <Link to="/manager/projects" className="hover:text-primary transition">
          Proyectos
        </Link>
        <span>/</span>
        <span className="text-secondary">{project.name}</span>
        <span>/</span>
        <span className="text-primary font-medium">{tabLabel}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            {projectSubTab === 'members'
              ? `Miembros del Proyecto · ${project.name}`
              : projectSubTab === 'boards'
                ? `Backlog & Tableros · ${project.name}`
                : `Configuración · ${project.name}`}
          </h1>
          <p className="mt-1 text-sm text-secondary">
            {projectSubTab === 'members'
              ? 'Administra los usuarios asignados a este proyecto y sus roles.'
              : project.description || 'Gestiona el espacio de trabajo del proyecto.'}
          </p>
        </div>

        <Can permission="workitem.create">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3.5 text-xs font-medium text-primary hover:bg-surface-subtle hover:border-border-default transition"
          >
            <FileUp className="h-3.5 w-3.5 text-accent" />
            <span>Importar Backlog</span>
          </button>
        </Can>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-6 border-b border-border-default">
        {(
          [
            { id: 'boards', label: 'Tableros' },
            { id: 'members', label: 'Miembros', count: meta.total },
            { id: 'settings', label: 'Configuración' },
          ] as const
        ).map((tab) => {
          const active = projectSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === 'settings' && projectId) {
                  navigate(`/manager/projects/${projectId}/settings/overview`);
                } else {
                  setProjectSubTab(tab.id);
                }
              }}
              className={`relative flex items-center gap-2 pb-3 text-xs font-medium transition ${
                active ? 'text-primary' : 'text-secondary hover:text-primary'
              }`}
            >
              <span>{tab.label}</span>
              {'count' in tab && (
                <span className="rounded bg-surface-subtle border border-border-default px-1.5 py-0.5 text-[11px] font-semibold text-secondary tabular-nums">
                  {tab.count}
                </span>
              )}
              {active && (
                <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-accent rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {projectSubTab === 'members' && (
        <DataTable
          columns={columns}
          data={members}
          meta={meta}
          loading={loading}
          searchValue={search}
          searchPlaceholder="Buscar miembro por nombre o correo..."
          onSearchChange={(val) => {
            setPage(1);
            setSearch(val);
          }}
          onPageChange={setPage}
          emptyMessage="Aún no hay miembros asignados a este proyecto."
          headerActions={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => {
                  setPage(1);
                  setRoleFilter(e.target.value);
                }}
                aria-label="Filtrar por rol"
                className="h-10 rounded-lg border border-border-default/80 bg-inset px-3 text-xs text-primary focus:border-accent focus:outline-none"
              >
                <option value="">Filtrar por rol</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>

              <Can permission="project.manage_members">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs sm:text-sm font-semibold text-accent-fg hover:bg-accent-hover transition"
                >
                  <Plus className="h-4 w-4" />
                  <span>Agregar miembro</span>
                </button>
              </Can>
            </div>
          }
        />
      )}

      {projectSubTab === 'boards' && (
        loadingWorkItems ? (
          <div className="rounded-xl border border-border-default bg-surface p-10 text-center text-xs text-secondary">
            Cargando backlog...
          </div>
        ) : workItems.length === 0 ? (
          <div className="rounded-xl border border-border-default bg-surface p-12 text-center">
            <Kanban className="mx-auto h-10 w-10 text-muted mb-3" />
            <h3 className="text-base font-semibold text-primary">El backlog está vacío</h3>
            <p className="mt-1 text-xs text-secondary">
              Importa tus Épicas, User Stories, Tasks o Bugs desde JSON, CSV, Excel o PDF para comenzar.
            </p>
            <Can permission="workitem.create">
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition"
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>Importar Backlog</span>
              </button>
            </Can>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border-default bg-surface">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border-default bg-surface-subtle text-[11px] uppercase tracking-wider text-secondary">
                  <th className="px-4 py-3 w-14">Orden</th>
                  <th className="px-4 py-3 w-28">Tipo</th>
                  <th className="px-4 py-3">Título</th>
                  <th className="px-4 py-3 w-40">Área</th>
                  <th className="px-4 py-3 w-20">Prio</th>
                  <th className="px-4 py-3 w-24">Estado</th>
                  <th className="px-4 py-3 w-16 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/70">
                {workItems.map((wi) => (
                  <tr key={wi.id} className="hover:bg-surface-subtle/60 transition">
                    <td className="px-4 py-3 text-muted tabular-nums">#{wi.backlog_order}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          wi.type === WorkItemType.EPIC
                            ? 'info'
                            : wi.type === WorkItemType.USER_STORY
                              ? 'success'
                              : wi.type === WorkItemType.BUG
                                ? 'danger'
                                : 'neutral'
                        }
                      >
                        {wi.type === WorkItemType.USER_STORY ? 'STORY' : wi.type}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-primary">
                        {wi.parent_id ? <span className="text-muted mr-1.5">↳</span> : null}
                        {wi.title}
                      </p>
                      {wi.description && (
                        <p className="text-[11px] text-secondary truncate max-w-xl">
                          {wi.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-secondary truncate max-w-[160px]">
                      {wi.area_path || project.name}
                    </td>
                    <td className="px-4 py-3 text-secondary tabular-nums">P{wi.priority}</td>
                    <td className="px-4 py-3 text-secondary">{wi.state}</td>
                    <td className="px-4 py-3 text-right text-secondary tabular-nums">
                      {wi.story_points ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {projectSubTab === 'settings' && (
        <div className="max-w-lg rounded-xl border border-border-default bg-surface p-6">
          <form onSubmit={handleSaveProjectSettings} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-primary">
                Nombre del proyecto
              </label>
              <input
                required
                minLength={2}
                value={settingsForm.name}
                onChange={(e) => setSettingsForm((p) => ({ ...p, name: e.target.value }))}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-primary">Descripción</label>
              <textarea
                rows={3}
                value={settingsForm.description}
                onChange={(e) => setSettingsForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary focus:border-accent focus:outline-none resize-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-primary">Visibilidad</label>
              <select
                value={settingsForm.visibility}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, visibility: e.target.value as ProjectVisibility }))
                }
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
              >
                <option value={ProjectVisibility.PRIVATE}>Privado</option>
                <option value={ProjectVisibility.PUBLIC}>Público</option>
              </select>
            </div>
            <Can permission="project.create">
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
                >
                  {savingSettings ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </Can>
          </form>
        </div>
      )}

      {/* Drawer: Add Project Member */}
      <AddProjectMemberDrawer
        open={drawerOpen}
        companyId={activeCompany.id}
        projectId={project.id}
        projectName={project.name}
        existingMemberIds={allMemberIds}
        roles={roles}
        onClose={() => setDrawerOpen(false)}
        onAdded={loadMembers}
      />

      {/* Modal: Import Backlog */}
      <ImportBacklogModal
        open={importOpen}
        companyId={activeCompany.id}
        projectId={project.id}
        projectName={project.name}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          setProjectSubTab('boards');
          loadWorkItems();
        }}
      />

      {/* Modal: Change Member Role */}
      <Modal
        open={!!editingMember}
        title="Cambiar rol del miembro"
        subtitle={editingMember ? `${editingMember.full_name} · ${editingMember.email}` : undefined}
        maxWidthClass="max-w-sm"
        onClose={() => setEditingMember(null)}
      >
        <form onSubmit={handleSaveRole} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">
              Rol en {project.name}
            </label>
            <select
              required
              value={editRoleId}
              onChange={(e) => setEditRoleId(e.target.value)}
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border-default">
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="h-9 rounded-lg border border-border-default bg-surface-subtle/50 px-4 text-xs font-medium text-primary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingRole}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {savingRole ? 'Guardando...' : 'Actualizar rol'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
