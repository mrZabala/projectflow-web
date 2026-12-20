import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../../../api/client';
import { AccountType, ProjectMethodology, ProjectVisibility } from '../../../constants/enums';
import { useAuth } from '../../../context/AuthContext';
import { useConfirm } from '../../../context/ConfirmContext';
import { Modal } from '../../../components/ui/Modal';
import { Badge } from '../../../components/ui/Badge';
import { useManagerContext } from '../components/ManagerLayout';
import { ProjectSettingsShell } from '../components/ProjectSettingsShell';
import { EmployeeItem, ProjectAdminItem, ProjectItem } from '../types';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

export function ProjectOverviewSettingsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { user, hasPermission } = useAuth();
  const confirm = useConfirm();
  const { activeCompany, setActiveProject } = useManagerContext();

  const [project, setProject] = useState<ProjectItem | null>(null);
  const [projectPerms, setProjectPerms] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState({
    name: '',
    description: '',
    visibility: ProjectVisibility.PRIVATE,
    methodology: ProjectMethodology.SCRUM,
  });
  const [saving, setSaving] = useState(false);

  const [admins, setAdmins] = useState<ProjectAdminItem[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [candidates, setCandidates] = useState<EmployeeItem[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

  const isOwner = user?.account_type === AccountType.OWNER;
  const canEditProject =
    isOwner || hasPermission('project.edit') || !!projectPerms['project.edit'];
  const canManageVisibility =
    isOwner ||
    hasPermission('project.manage_visibility') ||
    !!projectPerms['project.manage_visibility'];
  const canManageAdmins =
    isOwner ||
    hasPermission('project.manage_permissions') ||
    !!projectPerms['project.manage_permissions'];

  const loadAdmins = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoadingAdmins(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/admins`
      );
      setAdmins(data.data || []);
    } finally {
      setLoadingAdmins(false);
    }
  }, [activeCompany, projectId]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  async function openAddAdminModal() {
    if (!activeCompany) return;
    setAddOpen(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/employees`, {
        params: { page: 1, limit: 100 },
      });
      const adminIds = new Set(admins.map((a) => a.id));
      const available = (data.data || []).filter((e: EmployeeItem) => !adminIds.has(e.id));
      setCandidates(available);
      setSelectedUserId(available[0]?.id || '');
    } catch {
      setCandidates([]);
    }
  }

  async function handleSaveProject(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !projectId) return;
    setSaving(true);
    try {
      const { data } = await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}`,
        {
          name: form.name.trim(),
          description: form.description.trim() || null,
          methodology: form.methodology,
          ...(canManageVisibility ? { visibility: form.visibility } : {}),
        }
      );
      setProject(data.data);
      setActiveProject(data.data);
      toast.success('Información del proyecto actualizada.');
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSaving(false);
    }
  }

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !projectId || !selectedUserId) return;
    setAddingAdmin(true);
    try {
      await api.post(`/api/companies/${activeCompany.id}/projects/${projectId}/admins`, {
        user_id: selectedUserId,
      });
      toast.success('Administrador agregado al proyecto.');
      setAddOpen(false);
      loadAdmins();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setAddingAdmin(false);
    }
  }

  async function handleRemoveAdmin(admin: ProjectAdminItem) {
    if (!activeCompany || !projectId) return;
    if (!(await confirm({ title: 'Remover administrador', message: `¿Remover a "${admin.full_name}" como administrador de este proyecto?`, confirmLabel: 'Remover' }))) {
      return;
    }
    await api.delete(
      `/api/companies/${activeCompany.id}/projects/${projectId}/admins/${admin.id}`
    );
    toast.success('Administrador removido del proyecto.');
    loadAdmins();
  }

  return (
    <ProjectSettingsShell
      activeTab="overview"
      title={`Overview${project ? ` · ${project.name}` : ''}`}
      subtitle="Configuración general y administradores (líderes) del proyecto."
      onProjectLoaded={(proj) => {
        setProject(proj);
        setForm({
          name: proj.name,
          description: proj.description || '',
          visibility: proj.visibility,
          methodology: proj.methodology || ProjectMethodology.SCRUM,
        });
      }}
      onPermissionsLoaded={setProjectPerms}
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Project Details */}
        <section className="rounded-xl border border-border-default bg-surface p-6 space-y-4">
          <h2 className="text-sm font-semibold text-primary">Información del proyecto</h2>
          <form onSubmit={handleSaveProject} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-secondary">Nombre</label>
              <input
                required
                minLength={2}
                disabled={!canEditProject}
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-secondary">
                Descripción
              </label>
              <textarea
                rows={3}
                disabled={!canEditProject}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary focus:border-accent focus:outline-none resize-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-secondary">
                Visibilidad
              </label>
              <select
                disabled={!canManageVisibility}
                value={form.visibility}
                onChange={(e) =>
                  setForm((p) => ({ ...p, visibility: e.target.value as ProjectVisibility }))
                }
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none disabled:opacity-60"
              >
                <option value={ProjectVisibility.PRIVATE}>Privado</option>
                <option value={ProjectVisibility.PUBLIC}>Público</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-secondary">
                Modo de trabajo del proyecto
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    value: ProjectMethodology.SCRUM,
                    title: 'Scrum',
                    description: 'Backlog, Sprints, Story Points y ceremonias.',
                  },
                  {
                    value: ProjectMethodology.SIMPLE,
                    title: 'Solo tareas',
                    description: 'Asigna historias y tareas directamente, sin Sprints.',
                  },
                  {
                    value: ProjectMethodology.HYBRID,
                    title: 'Híbrido',
                    description: 'Combina planificación en Sprint con trabajo directo.',
                  },
                  {
                    value: ProjectMethodology.KANBAN,
                    title: 'Kanban',
                    description: 'Tablero continuo sin planificación por Sprint.',
                  },
                ].map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    disabled={!canEditProject}
                    onClick={() =>
                      setForm((current) => ({ ...current, methodology: mode.value }))
                    }
                    className={`rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      form.methodology === mode.value
                        ? 'border-accent bg-accent/10 ring-1 ring-accent/40'
                        : 'border-border-default bg-canvas hover:border-accent/50'
                    }`}
                  >
                    <span className="block text-sm font-semibold text-primary">{mode.title}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-secondary">
                      {mode.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {canEditProject && (
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            )}
          </form>
        </section>

        {/* Project Administrators */}
        <section className="rounded-xl border border-border-default bg-surface p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" />
                <span>Project administrators</span>
              </h2>
              <p className="mt-1 text-xs text-secondary">
                Líderes delegados con permisos administrativos sobre este proyecto.
              </p>
            </div>

            {canManageAdmins && (
              <button
                type="button"
                onClick={openAddAdminModal}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add administrator</span>
              </button>
            )}
          </div>

          {loadingAdmins ? (
            <p className="text-xs text-secondary py-4">Cargando administradores...</p>
          ) : admins.length === 0 ? (
            <div className="rounded-lg border border-border-default bg-canvas p-6 text-center text-xs text-secondary">
              Aún no hay administradores delegados. El dueño de la empresa siempre tiene control total.
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle rounded-lg border border-border-default bg-canvas">
              {admins.map((admin) => (
                <li
                  key={admin.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-hover text-xs font-semibold text-accent-fg">
                      {getInitials(admin.full_name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-primary truncate">
                        {admin.full_name}
                      </p>
                      <p className="text-[11px] text-secondary truncate">{admin.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="info">Project Admin</Badge>
                    {canManageAdmins && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAdmin(admin)}
                        className="rounded-md p-1.5 text-secondary hover:bg-danger/10 hover:text-danger transition"
                        title="Remover administrador"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Add administrator modal */}
      <Modal
        open={addOpen}
        title="Add administrator"
        subtitle="Selecciona un empleado de la empresa para asignarle el rol Project Admin."
        maxWidthClass="max-w-md"
        onClose={() => setAddOpen(false)}
      >
        <form onSubmit={handleAddAdmin} className="space-y-4">
          {candidates.length === 0 ? (
            <div className="rounded-lg border border-border-default bg-canvas p-3 text-xs text-secondary">
              No hay empleados disponibles para agregar como administradores.
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-primary">
                Empleado
              </label>
              <select
                required
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
              >
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} — {c.email}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border-default">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="h-9 rounded-lg border border-border-default bg-surface-subtle/50 px-4 text-xs font-medium text-primary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={addingAdmin || candidates.length === 0}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {addingAdmin ? 'Asignando...' : 'Agregar administrador'}
            </button>
          </div>
        </form>
      </Modal>
    </ProjectSettingsShell>
  );
}
