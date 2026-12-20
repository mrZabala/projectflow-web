import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Plus, Trash2, UsersRound, X } from 'lucide-react';
import { api } from '../../../api/client';
import { AccountType, ProjectMethodology } from '../../../constants/enums';
import { useAuth } from '../../../context/AuthContext';
import { useConfirm } from '../../../context/ConfirmContext';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { PaginationMeta } from '../../../components/ui/Pagination';
import { useManagerContext } from '../components/ManagerLayout';
import { ProjectSettingsShell } from '../components/ProjectSettingsShell';
import { EmployeeItem, ProjectGroupItem, ProjectItem, ProjectMemberItem, TeamItem } from '../types';

export function ProjectTeamsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { user, hasPermission } = useAuth();
  const confirm = useConfirm();
  const { activeCompany } = useManagerContext();

  const [project, setProject] = useState<ProjectItem | null>(null);
  const [projectPerms, setProjectPerms] = useState<Record<string, boolean>>({});
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });

  // Create team drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [groups, setGroups] = useState<ProjectGroupItem[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [adminIds, setAdminIds] = useState<string[]>([]);
  const [addAdminsAsMembers, setAddAdminsAsMembers] = useState(true);
  const [roleId, setRoleId] = useState('');
  const [workMode, setWorkMode] = useState<ProjectMethodology | ''>('');
  const [individualMembers, setIndividualMembers] = useState<ProjectMemberItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const isOwner = user?.account_type === AccountType.OWNER;
  const canManageTeams =
    isOwner || hasPermission('project.manage_teams') || !!projectPerms['project.manage_teams'];

  const loadTeams = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/teams`,
        { params: { page, limit: 10, search: search.trim() || undefined } }
      );
      setTeams(data.data || []);
      setMeta(data.meta);
    } finally {
      setLoading(false);
    }
  }, [activeCompany, projectId, page, search]);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  async function openCreateDrawer() {
    if (!activeCompany || !projectId) return;
    setName('');
    setDescription('');
    setMemberIds([]);
    setAdminIds([]);
    setAddAdminsAsMembers(true);
    setWorkMode('');
    setDrawerOpen(true);

    try {
      const [empRes, grpRes, memberRes] = await Promise.all([
        api.get(`/api/companies/${activeCompany.id}/employees`, { params: { page: 1, limit: 100 } }),
        api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/groups`),
        api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/members`, {
          params: { page: 1, limit: 100 },
        }),
      ]);
      setEmployees(empRes.data.data || []);
      setIndividualMembers(
        (memberRes.data.data || []).filter(
          (member: ProjectMemberItem) => member.access_source === 'INDIVIDUAL'
        )
      );
      const onlyGroups = (grpRes.data.data || []).filter(
        (g: ProjectGroupItem) => g.kind === 'GROUP'
      );
      setGroups(onlyGroups);
      const defaultGrp =
        onlyGroups.find((g: ProjectGroupItem) => g.name.toLowerCase() === 'contributor') ||
        onlyGroups[0];
      setRoleId(defaultGrp?.id || '');
    } catch {
      // Silenciar
    }
  }

  function toggleSelection(id: string, list: string[], setter: (v: string[]) => void) {
    if (list.includes(id)) {
      setter(list.filter((item) => item !== id));
    } else {
      setter([...list, id]);
    }
  }

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !projectId) return;
    const selectedIds = new Set(memberIds);
    if (addAdminsAsMembers) {
      for (const adminId of adminIds) selectedIds.add(adminId);
    }
    const directConflicts = individualMembers.filter((member) => selectedIds.has(member.user_id));
    let consolidateDuplicates = false;
    if (directConflicts.length) {
      const accepted = await confirm({
        title: 'Consolidar miembros en el equipo',
        message: `${directConflicts.map((member) => member.full_name).join(', ')} ya participa(n) individualmente en este proyecto. ¿Deseas consolidar su origen de acceso como miembro(s) del equipo? Sus permisos asignados se conservarán.`,
        confirmLabel: 'Consolidar',
        variant: 'warning',
      });
      if (!accepted) return;
      consolidateDuplicates = true;
    }
    setSubmitting(true);
    try {
      await api.post(`/api/companies/${activeCompany.id}/projects/${projectId}/teams`, {
        name: name.trim(),
        description: description.trim() || undefined,
        member_ids: memberIds,
        admin_ids: adminIds,
        add_admins_as_members: addAdminsAsMembers,
        role_id: roleId || null,
        work_mode: workMode || null,
        consolidate_duplicates: consolidateDuplicates,
      });
      toast.success('Equipo creado correctamente.');
      setDrawerOpen(false);
      loadTeams();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTeamModeChange(team: TeamItem, value: string) {
    if (!activeCompany || !projectId) return;
    const nextMode = value ? (value as ProjectMethodology) : null;
    try {
      await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}/teams/${team.id}`,
        { work_mode: nextMode }
      );
      toast.success(`Modo de trabajo de "${team.name}" actualizado.`);
      await loadTeams();
    } catch {
      // Interceptor muestra Toast.
    }
  }

  async function handleDeleteTeam(team: TeamItem) {
    if (!activeCompany || !projectId) return;
    if (!(await confirm({ title: 'Eliminar equipo', message: `¿Eliminar el equipo "${team.name}"?`, confirmLabel: 'Eliminar' }))) return;
    await api.delete(`/api/companies/${activeCompany.id}/projects/${projectId}/teams/${team.id}`);
    toast.success('Equipo eliminado correctamente.');
    loadTeams();
  }

  const columns: Column<TeamItem>[] = [
    {
      key: 'name',
      header: 'Equipo',
      render: (t) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default bg-canvas text-accent">
            <UsersRound className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-primary truncate">
              {t.name}
              {t.is_default && (
                <span className="ml-2 text-[11px] font-normal text-secondary">(Default)</span>
              )}
            </p>
            <p className="text-xs text-secondary truncate max-w-md">
              {t.description || 'Sin descripción'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'group',
      header: 'Grupo de permisos',
      render: (t) =>
        t.role_name ? (
          <Badge variant="info">{t.role_name}</Badge>
        ) : (
          <span className="text-xs text-muted">Sin asignar</span>
        ),
    },
    {
      key: 'members',
      header: 'Miembros',
      render: (t) => (
        <span className="text-xs text-secondary tabular-nums">
          {t.members_count} miembro{t.members_count === 1 ? '' : 's'}
          {t.admins_count > 0 && (
            <span className="text-muted"> · {t.admins_count} admin</span>
          )}
        </span>
      ),
    },
    {
      key: 'work_mode',
      header: 'Modo de trabajo',
      render: (team) =>
        canManageTeams ? (
          <select
            aria-label={`Modo de trabajo de ${team.name}`}
            value={team.work_mode || ''}
            onChange={(event) => void handleTeamModeChange(team, event.target.value)}
            className="h-8 rounded-md border border-border-default bg-surface px-2 text-xs text-secondary"
          >
            <option value="">Heredar del proyecto</option>
            <option value={ProjectMethodology.SCRUM}>Scrum</option>
            <option value={ProjectMethodology.KANBAN}>Kanban</option>
            <option value={ProjectMethodology.SIMPLE}>Solo tareas</option>
            <option value={ProjectMethodology.HYBRID}>Híbrido</option>
          </select>
        ) : (
          <span className="text-xs text-secondary">
            {team.work_mode || project?.methodology || 'Heredado'}
          </span>
        ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (t) =>
        canManageTeams ? (
          <button
            type="button"
            onClick={() => handleDeleteTeam(t)}
            className="rounded-md p-1.5 text-secondary hover:bg-danger/10 hover:text-danger transition"
            title="Eliminar equipo"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        ) : null,
    },
  ];

  return (
    <ProjectSettingsShell
      activeTab="teams"
      title={`Teams${project ? ` · ${project.name}` : ''}`}
      subtitle="Organiza a los miembros del proyecto en equipos con administradores y grupos de permisos."
      onProjectLoaded={setProject}
      onPermissionsLoaded={setProjectPerms}
    >
      <DataTable
        columns={columns}
        data={teams}
        meta={meta}
        loading={loading}
        searchValue={search}
        searchPlaceholder="Buscar equipo..."
        onSearchChange={(val) => {
          setPage(1);
          setSearch(val);
        }}
        onPageChange={setPage}
        emptyMessage="No hay equipos creados en este proyecto aún."
        headerActions={
          canManageTeams ? (
            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs sm:text-sm font-semibold text-accent-fg hover:bg-accent-hover transition"
            >
              <Plus className="h-4 w-4" />
              <span>New team</span>
            </button>
          ) : null
        }
      />

      {/* Drawer: Create a new team */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-[440px] flex-col border-l border-border-default bg-card shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-border-default px-6 py-5">
              <div>
                <h2 className="text-base font-semibold text-primary">Create a new team</h2>
                <p className="mt-1 text-xs text-secondary">
                  Define el equipo, sus integrantes y el grupo de permisos inicial.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1 text-secondary hover:bg-surface-subtle hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreateTeam}
              className="flex flex-1 flex-col justify-between overflow-y-auto"
            >
              <div className="space-y-4 p-6">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-primary">
                    Nombre del equipo
                  </label>
                  <input
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Backend Core"
                    className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-primary">
                    Descripción <span className="text-muted font-normal">(opcional)</span>
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Equipo encargado de APIs y servicios"
                    className="w-full rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none resize-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-primary">
                    Modo de trabajo
                  </label>
                  <select
                    value={workMode}
                    onChange={(event) => setWorkMode(event.target.value as ProjectMethodology | '')}
                    className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary"
                  >
                    <option value="">Heredar del proyecto</option>
                    <option value={ProjectMethodology.SCRUM}>Scrum</option>
                    <option value={ProjectMethodology.KANBAN}>Kanban</option>
                    <option value={ProjectMethodology.SIMPLE}>Solo tareas</option>
                    <option value={ProjectMethodology.HYBRID}>Híbrido</option>
                  </select>
                </div>

                {/* Members checklist */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-primary">
                    Miembros ({memberIds.length})
                  </label>
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-border-default bg-canvas divide-y divide-border-subtle/60">
                    {employees.length === 0 ? (
                      <p className="p-3 text-xs text-muted">No hay empleados en la empresa.</p>
                    ) : (
                      employees.map((emp) => (
                        <label
                          key={emp.id}
                          className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-surface"
                        >
                          <input
                            type="checkbox"
                            checked={memberIds.includes(emp.id)}
                            onChange={() => toggleSelection(emp.id, memberIds, setMemberIds)}
                            className="h-3.5 w-3.5 accent-accent"
                          />
                          <span className="text-primary truncate">{emp.full_name}</span>
                          <span className="text-muted truncate ml-auto text-[11px]">
                            {individualMembers.some((member) => member.user_id === emp.id)
                              ? 'Miembro individual'
                              : emp.email}
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                {/* Admins checklist */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-primary">
                    Administradores ({adminIds.length})
                  </label>
                  <div className="max-h-32 overflow-y-auto rounded-lg border border-border-default bg-canvas divide-y divide-border-subtle/60">
                    {employees.length === 0 ? (
                      <p className="p-3 text-xs text-muted">No hay empleados disponibles.</p>
                    ) : (
                      employees.map((emp) => (
                        <label
                          key={emp.id}
                          className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-surface"
                        >
                          <input
                            type="checkbox"
                            checked={adminIds.includes(emp.id)}
                            onChange={() => toggleSelection(emp.id, adminIds, setAdminIds)}
                            className="h-3.5 w-3.5 accent-accent"
                          />
                          <span className="text-primary truncate">{emp.full_name}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-secondary select-none">
                  <input
                    type="checkbox"
                    checked={addAdminsAsMembers}
                    onChange={(e) => setAddAdminsAsMembers(e.target.checked)}
                    className="h-3.5 w-3.5 accent-accent"
                  />
                  <span>Add admin(s) to team as member(s)</span>
                </label>

                {/* Initial permission group */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-primary">
                    Grupo de permisos inicial
                  </label>
                  <select
                    value={roleId}
                    onChange={(e) => setRoleId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
                  >
                    <option value="">Sin grupo asignado</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.display_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-border-default px-6 py-4">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
                >
                  {submitting ? 'Creando...' : 'Create team'}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </ProjectSettingsShell>
  );
}
