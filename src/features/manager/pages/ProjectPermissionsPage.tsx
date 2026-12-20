import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ChevronDown, Search, Shield, Users } from 'lucide-react';
import { api } from '../../../api/client';
import { AccessLevel, AccountType, PermissionState } from '../../../constants/enums';
import { useAuth } from '../../../context/AuthContext';
import { Badge } from '../../../components/ui/Badge';
import { useManagerContext } from '../components/ManagerLayout';
import { ProjectSettingsShell } from '../components/ProjectSettingsShell';
import {
  PermissionMatrixItem,
  ProjectAdminItem,
  ProjectGroupItem,
  ProjectItem,
} from '../types';

function getGroupAvatarStyle(grp: ProjectGroupItem) {
  if (grp.kind === 'TEAM') return 'bg-success';
  const lower = grp.name.toLowerCase();
  if (lower.includes('admin')) return 'bg-accent';
  if (lower.includes('contributor')) return 'bg-accent';
  if (lower.includes('developer')) return 'bg-accent';
  if (lower.includes('stakeholder')) return 'bg-warning';
  return 'bg-inset';
}

function getEffectSelectStyle(effect: PermissionState) {
  switch (effect) {
    case PermissionState.ALLOW:
      return 'border-success/35 bg-success/15 text-success';
    case PermissionState.DENY:
      return 'border-danger/35 bg-danger/15 text-danger';
    default:
      return 'border-border-default bg-surface-subtle text-secondary';
  }
}

export function ProjectPermissionsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { user, hasPermission } = useAuth();
  const { activeCompany } = useManagerContext();

  const [project, setProject] = useState<ProjectItem | null>(null);
  const [projectPerms, setProjectPerms] = useState<Record<string, boolean>>({});

  const [groups, setGroups] = useState<ProjectGroupItem[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<ProjectGroupItem | null>(null);
  const [groupMenuOpen, setGroupMenuOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'permissions' | 'members' | 'member-of' | 'settings'>(
    'permissions'
  );
  const [permSearch, setPermSearch] = useState('');

  const [categories, setCategories] = useState<Record<string, PermissionMatrixItem[]>>({
    General: [],
    Boards: [],
  });
  const [initialEffects, setInitialEffects] = useState<Record<string, PermissionState>>({});
  const [draftEffects, setDraftEffects] = useState<Record<string, PermissionState>>({});
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [saving, setSaving] = useState(false);

  const [groupMembers, setGroupMembers] = useState<ProjectAdminItem[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const isOwner = user?.account_type === AccountType.OWNER;
  const canManagePermissions =
    isOwner ||
    hasPermission('project.manage_permissions') ||
    !!projectPerms['project.manage_permissions'];

  const loadGroups = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoadingGroups(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/groups`
      );
      const list: ProjectGroupItem[] = data.data || [];
      setGroups(list);
      setSelectedGroup((prev) => {
        if (prev && list.some((g) => g.id === prev.id && g.kind === prev.kind)) return prev;
        return (
          list.find((g) => g.kind === 'GROUP' && g.name.toLowerCase() === 'developer') ||
          list.find((g) => g.kind === 'GROUP' && g.name.toLowerCase() === 'contributor') ||
          list.find((g) => g.kind === 'GROUP') ||
          list[0] ||
          null
        );
      });
    } finally {
      setLoadingGroups(false);
    }
  }, [activeCompany, projectId]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const effectiveRoleId =
    selectedGroup?.kind === 'TEAM' ? selectedGroup.role_id || null : selectedGroup?.id || null;

  useEffect(() => {
    if (!activeCompany || !projectId || !effectiveRoleId) {
      setCategories({ General: [], Boards: [] });
      setInitialEffects({});
      setDraftEffects({});
      setGroupMembers([]);
      return;
    }

    if (detailTab === 'permissions') {
      setLoadingMatrix(true);
      api
        .get(
          `/api/companies/${activeCompany.id}/projects/${projectId}/groups/${effectiveRoleId}/permissions`
        )
        .then(({ data }) => {
          const cats = data.data?.categories || { General: [], Boards: [] };
          setCategories(cats);
          const loaded: Record<string, PermissionState> = {};
          for (const item of data.data?.permissions || []) {
            loaded[item.id] = item.effect as PermissionState;
          }
          setInitialEffects(loaded);
          setDraftEffects(loaded);
        })
        .finally(() => setLoadingMatrix(false));
    } else if (detailTab === 'members') {
      setLoadingMembers(true);
      api
        .get(
          `/api/companies/${activeCompany.id}/projects/${projectId}/groups/${effectiveRoleId}/members`
        )
        .then(({ data }) => setGroupMembers(data.data || []))
        .finally(() => setLoadingMembers(false));
    }
  }, [activeCompany, projectId, effectiveRoleId, detailTab]);

  const hasUnsavedChanges = useMemo(() => {
    const keys = Object.keys(draftEffects);
    if (keys.length !== Object.keys(initialEffects).length) return true;
    return keys.some((k) => draftEffects[k] !== initialEffects[k]);
  }, [draftEffects, initialEffects]);

  const filteredCategories = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    if (!q) return categories;
    const out: Record<string, PermissionMatrixItem[]> = { General: [], Boards: [] };
    for (const cat of ['General', 'Boards'] as const) {
      out[cat] = (categories[cat] || []).filter(
        (p) =>
          (p.label || '').toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q)
      );
    }
    return out;
  }, [categories, permSearch]);

  async function handleSavePermissions() {
    if (!activeCompany || !projectId || !effectiveRoleId || !hasUnsavedChanges) return;
    setSaving(true);
    try {
      const payload = Object.entries(draftEffects).map(([permission_id, effect]) => ({
        permission_id,
        effect,
      }));
      await api.put(
        `/api/companies/${activeCompany.id}/projects/${projectId}/groups/${effectiveRoleId}/permissions`,
        { permissions: payload }
      );
      setInitialEffects({ ...draftEffects });
      toast.success('Permisos guardados correctamente.');
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSaving(false);
    }
  }

  return (
    <ProjectSettingsShell
      activeTab="permissions"
      title={`Permissions${project ? ` · ${project.name}` : ''}`}
      subtitle="Controla los permisos granulares (Allow / Deny / Not set) por grupo de seguridad."
      hideHeader
      onProjectLoaded={setProject}
      onPermissionsLoaded={setProjectPerms}
    >
      <div className="max-w-[980px] mx-auto space-y-5">
        <section className="rounded-xl border border-border-default bg-surface p-4">
          <h2 className="text-sm font-semibold text-primary">Roles del proyecto</h2>
          <p className="mt-1 text-xs text-secondary">Foco recomendado y alcance operativo de cada rol.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Product Owner', 'Valor, Backlog y Sprint Review'],
              ['Scrum Master', 'Proceso, Sprints y ceremonias'],
              ['Team Leader', 'Asignación, ejecución y dependencias'],
              ['Developer', 'Tareas, estado técnico y Pull Requests'],
              ['QA', 'Calidad, Bugs, validación y cierre'],
              ['Stakeholder', 'Consulta y feedback'],
              ['Reader', 'Solo lectura'],
            ].map(([role, focus]) => (
              <div key={role} className="rounded-lg border border-border-subtle bg-surface-subtle/50 px-3 py-2.5">
                <p className="text-xs font-semibold text-primary">{role}</p>
                <p className="mt-1 text-[11px] text-secondary">{focus}</p>
              </div>
            ))}
          </div>
        </section>
        {/* Selected Group Banner Card */}
        {loadingGroups ? (
          <div className="h-20 rounded-xl border border-border-default bg-surface animate-pulse" />
        ) : selectedGroup ? (
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border-default bg-surface px-5 py-4">
            <div className="flex items-center gap-4 min-w-0">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold text-primary uppercase shadow-sm ${getGroupAvatarStyle(
                  selectedGroup
                )}`}
              >
                {selectedGroup.display_name[0]}
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-semibold tracking-tight text-primary truncate">
                  {project ? `[${project.name}]\\` : ''}
                  {selectedGroup.display_name}
                </h1>
                <p className="mt-0.5 text-xs text-secondary truncate">
                  {selectedGroup.description ||
                    'Miembros de este grupo heredan los permisos definidos abajo.'}
                </p>
              </div>
            </div>

            {/* Group switcher dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setGroupMenuOpen((o) => !o)}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-border-default bg-surface-subtle px-3 text-xs font-medium text-primary hover:bg-surface-subtle transition"
              >
                <span>Cambiar grupo</span>
                <ChevronDown className="h-3.5 w-3.5 text-secondary" />
              </button>
              {groupMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-64 rounded-md border border-border-default bg-card p-1.5 shadow-xl z-30">
                  {groups.map((grp) => {
                    const key = `${grp.kind}-${grp.team_id || grp.id}`;
                    const active =
                      selectedGroup.kind === grp.kind &&
                      (selectedGroup.team_id || selectedGroup.id) === (grp.team_id || grp.id);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSelectedGroup(grp);
                          setGroupMenuOpen(false);
                          setDetailTab('permissions');
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                          active
                            ? 'bg-accent/15 text-accent-fg font-medium'
                            : 'text-secondary hover:bg-surface-subtle'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {grp.kind === 'TEAM' ? (
                            <Users className="h-3.5 w-3.5 text-secondary shrink-0" />
                          ) : (
                            <Shield className="h-3.5 w-3.5 text-accent shrink-0" />
                          )}
                          <span className="truncate">{grp.display_name}</span>
                        </span>
                        <span className="text-[11px] text-muted">{grp.members_count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {/* Sub-tabs + Search input row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-default">
          <div className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                { id: 'permissions', label: 'Permissions' },
                { id: 'members', label: 'Members' },
                { id: 'member-of', label: 'Member of' },
                { id: 'settings', label: 'Settings' },
              ] as const
            ).map((tab) => {
              const active = detailTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id)}
                  className={`relative pb-3 text-xs font-medium whitespace-nowrap transition ${
                    active ? 'text-primary' : 'text-secondary hover:text-primary'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-accent rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          {detailTab === 'permissions' && (
            <div className="relative mb-2 sm:mb-1.5 w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
              <input
                type="text"
                value={permSearch}
                onChange={(e) => setPermSearch(e.target.value)}
                placeholder="Buscar permisos..."
                className="h-8 w-full rounded-lg border border-border-default bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none transition"
              />
            </div>
          )}
        </div>

        {/* Content Card */}
        {detailTab === 'permissions' ? (
          <div className="overflow-hidden rounded-xl border border-border-default bg-surface">
            {!effectiveRoleId ? (
              <div className="p-10 text-center text-xs text-secondary">
                Este equipo aún no tiene un grupo de permisos asignado.
              </div>
            ) : loadingMatrix ? (
              <div className="p-10 text-center text-xs text-secondary">
                Cargando matriz de permisos...
              </div>
            ) : (
              <>
                {(['General', 'Boards'] as const).map((cat) => {
                  const items = filteredCategories[cat] || [];
                  if (items.length === 0) return null;
                  return (
                    <div key={cat}>
                      <div className="border-b border-border-default bg-surface-subtle px-5 py-2.5 text-xs font-medium text-secondary">
                        {cat}
                      </div>
                      <div className="divide-y divide-border-subtle/70">
                        {items.map((perm) => {
                          const value = draftEffects[perm.id] ?? PermissionState.NOT_SET;
                          return (
                            <div
                              key={perm.id}
                              className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-surface-subtle transition"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs sm:text-[13px] text-primary truncate">
                                    {perm.label || perm.code}
                                  </span>
                                  {perm.requires_basic && (
                                    <span
                                      title="Este permiso requiere licencia global Basic"
                                      className="hidden sm:inline rounded bg-surface-subtle px-1.5 py-0.5 text-[11px] font-medium text-secondary"
                                    >
                                      Basic
                                    </span>
                                  )}
                                </div>
                              </div>

                              {canManagePermissions ? (
                                <select
                                  value={value}
                                  onChange={(e) =>
                                    setDraftEffects((prev) => ({
                                      ...prev,
                                      [perm.id]: e.target.value as PermissionState,
                                    }))
                                  }
                                  aria-label={`Permiso ${perm.label || perm.code}`}
                                  className={`h-8 w-28 shrink-0 rounded-md border px-2.5 text-xs font-medium focus:outline-none transition cursor-pointer ${getEffectSelectStyle(
                                    value
                                  )}`}
                                >
                                  <option
                                    value={PermissionState.ALLOW}
                                    className="bg-canvas text-success"
                                  >
                                    Allow
                                  </option>
                                  <option
                                    value={PermissionState.DENY}
                                    className="bg-canvas text-danger"
                                  >
                                    Deny
                                  </option>
                                  <option
                                    value={PermissionState.NOT_SET}
                                    className="bg-canvas text-secondary"
                                  >
                                    Not set
                                  </option>
                                </select>
                              ) : (
                                <Badge
                                  variant={
                                    value === PermissionState.ALLOW
                                      ? 'success'
                                      : value === PermissionState.DENY
                                        ? 'danger'
                                        : 'neutral'
                                  }
                                >
                                  {value === PermissionState.ALLOW
                                    ? 'Allow'
                                    : value === PermissionState.DENY
                                      ? 'Deny'
                                      : 'Not set'}
                                </Badge>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {canManagePermissions && (
                  <div className="flex items-center justify-end gap-4 border-t border-border-default bg-surface-subtle px-5 py-3.5">
                    {hasUnsavedChanges && (
                      <span className="text-xs font-medium text-warning">
                        Cambios sin guardar
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleSavePermissions}
                      disabled={saving || !hasUnsavedChanges}
                      className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {saving ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        ) : detailTab === 'members' ? (
          <div className="overflow-hidden rounded-xl border border-border-default bg-surface">
            {loadingMembers ? (
              <div className="p-10 text-center text-xs text-secondary">Cargando miembros...</div>
            ) : groupMembers.length === 0 ? (
              <div className="p-10 text-center text-xs text-secondary">
                No hay miembros asignados directamente a este grupo.
              </div>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {groupMembers.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-primary truncate">{m.full_name}</p>
                      <p className="text-[11px] text-secondary truncate">{m.email}</p>
                    </div>
                    <Badge variant="neutral">
                      {m.access_level === AccessLevel.BASIC ? 'Basic' : 'Stakeholder'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-border-default bg-surface p-10 text-center text-xs text-secondary">
            {detailTab === 'member-of'
              ? 'La herencia entre grupos anidados estará disponible en una próxima actualización.'
              : 'Los grupos del sistema mantienen su nombre y alcance protegidos.'}
          </div>
        )}
      </div>
    </ProjectSettingsShell>
  );
}
