import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Archive,
  ClipboardList,
  FlaskConical,
  FolderKanban,
  GitBranch,
  GitPullRequest,
  Layers3,
  LayoutGrid,
  MoreHorizontal,
  Package,
  Plus,
  Rocket,
  Search,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../../../api/client';
import {
  AccountType,
  ProcessTemplate,
  ProjectStatus,
  ProjectVisibility,
} from '../../../constants/enums';
import { useAuth } from '../../../context/AuthContext';
import { useConfirm } from '../../../context/ConfirmContext';
import { Can } from '../../../components/ui/Can';
import { Pagination, PaginationMeta } from '../../../components/ui/Pagination';
import { useManagerContext } from '../components/ManagerLayout';
import { CreateProjectModal } from '../components/CreateProjectModal';
import { getProcessTemplateConfig } from '../config/processTemplates';
import { ProjectItem } from '../types';
import { PullRequestsView } from '../components/PullRequestsView';

const PROJECT_AVATAR_COLORS = [
  'bg-gradient-to-br from-warning to-danger',
  'bg-gradient-to-br from-accent to-accent-hover',
  'bg-gradient-to-br from-accent to-accent-hover',
  'bg-gradient-to-br from-success to-accent-hover',
  'bg-gradient-to-br from-warning to-warning',
  'bg-gradient-to-br from-danger to-danger',
];

function getAvatarColor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PROJECT_AVATAR_COLORS[Math.abs(hash) % PROJECT_AVATAR_COLORS.length];
}

function formatTemplate(template: ProcessTemplate) {
  switch (template) {
    case ProcessTemplate.SCRUM:
      return 'Scrum';
    case ProcessTemplate.KANBAN:
      return 'Kanban';
    case ProcessTemplate.AGILE:
      return 'Agile';
  }
}

function formatRelativeDate(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `hace ${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours}h`;
  const days = Math.floor(hours / 24);
  return `hace ${days} día${days === 1 ? '' : 's'}`;
}

const getModulesForTemplate = (template: ProcessTemplate) => {
  if (template === ProcessTemplate.KANBAN) {
    return [
      { label: 'Kanban', icon: LayoutGrid, cls: 'bg-success/15 text-success border-success/25' },
      { label: 'Repos', icon: GitBranch, cls: 'bg-warning/15 text-warning border-warning/25' },
      { label: 'Pipelines', icon: Rocket, cls: 'bg-accent-hover/15 text-accent border-accent/25' },
    ];
  }
  if (template === ProcessTemplate.AGILE) {
    return [
      { label: 'Boards', icon: LayoutGrid, cls: 'bg-success/15 text-success border-success/25' },
      { label: 'Repos', icon: GitBranch, cls: 'bg-warning/15 text-warning border-warning/25' },
      { label: 'Pipelines', icon: Rocket, cls: 'bg-accent-hover/15 text-accent border-accent/25' },
      { label: 'Test Plans', icon: FlaskConical, cls: 'bg-accent/15 text-accent border-accent/25' },
    ];
  }
  return [
    { label: 'Sprints', icon: LayoutGrid, cls: 'bg-accent/15 text-accent border-accent/25' },
    { label: 'Repos', icon: GitBranch, cls: 'bg-warning/15 text-warning border-warning/25' },
    { label: 'Pipelines', icon: Rocket, cls: 'bg-accent-hover/15 text-accent border-accent/25' },
    { label: 'Test Plans', icon: FlaskConical, cls: 'bg-accent/15 text-accent border-accent/25' },
    { label: 'Artifacts', icon: Package, cls: 'bg-danger/15 text-danger border-danger/25' },
  ];
};

export function ProjectsPage() {
  const { user, hasPermission } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const {
    activeCompany,
    loadingCompanies,
    refreshCompanies,
    globalSearch,
    activeSection,
    setActiveSection,
  } = useManagerContext();

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'' | ProjectVisibility>('');
  const [templateFilter, setTemplateFilter] = useState<'' | ProcessTemplate>('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 9,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });

  const effectiveSearch = (search || globalSearch).trim();

  const loadProjects = useCallback(async () => {
    if (!activeCompany) {
      setProjects([]);
      setMeta((m) => ({ ...m, total: 0, totalPages: 1, hasNext: false, hasPrev: false }));
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/projects`, {
        params: {
          page,
          limit: 9,
          search: effectiveSearch || undefined,
          visibility: visibilityFilter || undefined,
          process_template: templateFilter || undefined,
        },
      });
      setProjects(data.data || []);
      setMeta(data.meta);
    } finally {
      setLoading(false);
    }
  }, [activeCompany, page, effectiveSearch, visibilityFilter, templateFilter]);

  useEffect(() => {
    setPage(1);
  }, [activeCompany?.id, effectiveSearch, visibilityFilter, templateFilter]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenuId]);

  const canManageProject =
    user?.account_type === AccountType.OWNER || hasPermission('project.create');
  const canDeleteProject =
    user?.account_type === AccountType.OWNER || hasPermission('project.delete');

  async function handleArchive(project: ProjectItem) {
    if (!activeCompany) return;
    setOpenMenuId(null);
    await api.patch(`/api/companies/${activeCompany.id}/projects/${project.id}`, {
      status: ProjectStatus.ARCHIVED,
    });
    toast.success(`Proyecto "${project.name}" archivado.`);
    await Promise.all([loadProjects(), refreshCompanies()]);
  }

  async function handleDelete(project: ProjectItem) {
    if (!activeCompany) return;
    setOpenMenuId(null);
    if (!(await confirm({ title: 'Eliminar proyecto', message: `¿Eliminar permanentemente el proyecto "${project.name}"?`, confirmLabel: 'Eliminar' }))) return;
    await api.delete(`/api/companies/${activeCompany.id}/projects/${project.id}`);
    toast.success(`Proyecto "${project.name}" eliminado.`);
    await Promise.all([loadProjects(), refreshCompanies()]);
  }

  if (loadingCompanies) {
    return (
      <div className="p-8 text-sm text-secondary">Cargando organización...</div>
    );
  }

  if (!activeCompany) {
    return (
      <div className="p-8 max-w-2xl mx-auto mt-12">
        <div className="rounded-xl border border-border-default bg-surface p-10 text-center">
          <FolderKanban className="mx-auto h-10 w-10 text-muted mb-3" />
          <h2 className="text-lg font-semibold text-primary">Aún no tienes organizaciones</h2>
          <p className="mt-1.5 text-sm text-secondary">
            Crea tu primera organización desde el panel izquierdo o solicita acceso a tu administrador.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-8 max-w-[1400px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-primary truncate">
            {activeCompany.name}
          </h1>
          <p className="mt-1 text-sm text-secondary truncate">
            {activeCompany.description || 'Organización y proyectos corporativos'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar proyectos..."
              className="h-9 w-full rounded-lg border border-border-default bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none transition"
            />
          </div>

          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value as '' | ProjectVisibility)}
            aria-label="Filtrar por visibilidad"
            className="h-9 rounded-lg border border-border-default bg-surface px-2.5 text-xs text-secondary focus:border-accent focus:outline-none"
          >
            <option value="">Visibilidad: Todas</option>
            <option value={ProjectVisibility.PRIVATE}>Privado</option>
            <option value={ProjectVisibility.PUBLIC}>Público</option>
          </select>

          <select
            value={templateFilter}
            onChange={(e) => setTemplateFilter(e.target.value as '' | ProcessTemplate)}
            aria-label="Filtrar por metodología"
            className="h-9 rounded-lg border border-border-default bg-surface px-2.5 text-xs text-secondary focus:border-accent focus:outline-none"
          >
            <option value="">Metodología: Todas</option>
            <option value={ProcessTemplate.SCRUM}>Scrum</option>
            <option value={ProcessTemplate.KANBAN}>Kanban</option>
            <option value={ProcessTemplate.AGILE}>Agile</option>
          </select>

          <Can permission="project.create">
            <button
              type="button"
              onClick={() => navigate('/manager/blueprints')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-secondary hover:bg-surface-subtle hover:text-primary transition"
            >
              <Layers3 className="h-4 w-4" />
              <span>Plantillas</span>
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo proyecto</span>
            </button>
          </Can>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-border-default">
        <button
          type="button"
          onClick={() => setActiveSection('projects')}
          className={`relative flex items-center gap-2 pb-3 text-xs font-medium transition ${
            activeSection === 'projects'
              ? 'text-primary'
              : 'text-secondary hover:text-primary'
          }`}
        >
          <span>Proyectos</span>
          <span className="rounded bg-surface-subtle border border-border-default px-1.5 py-0.5 text-[11px] font-semibold text-secondary tabular-nums">
            {meta.total}
          </span>
          {activeSection === 'projects' && (
            <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-accent rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('work-items')}
          className={`relative pb-3 text-xs font-medium transition ${
            activeSection === 'work-items'
              ? 'text-primary'
              : 'text-secondary hover:text-primary'
          }`}
        >
          Mis Work Items
          {activeSection === 'work-items' && (
            <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-accent rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('pull-requests')}
          className={`relative pb-3 text-xs font-medium transition ${
            activeSection === 'pull-requests'
              ? 'text-primary'
              : 'text-secondary hover:text-primary'
          }`}
        >
          Mis Pull Requests
          {activeSection === 'pull-requests' && (
            <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-accent rounded-full" />
          )}
        </button>
      </div>

      {/* Content */}
      {activeSection === 'projects' ? (
        loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-52 rounded-xl border border-border-default bg-surface p-5 animate-pulse"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-xl border border-border-default bg-surface p-12 text-center">
            <FolderKanban className="mx-auto h-10 w-10 text-muted mb-3" />
            <h3 className="text-base font-semibold text-primary">
              {effectiveSearch || visibilityFilter || templateFilter
                ? 'No hay proyectos que coincidan con el filtro'
                : 'Todavía no hay proyectos en esta organización'}
            </h3>
            <p className="mt-1 text-xs text-secondary">
              Crea tu primer proyecto para organizar tableros, sprints y entregas del equipo.
            </p>
            <Can permission="project.create">
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition"
              >
                <Plus className="h-4 w-4" />
                <span>Crear primer proyecto</span>
              </button>
            </Can>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {projects.map((project) => {
                const tpl = getProcessTemplateConfig(project.process_template);
                const TplIcon = tpl.icon;
                const modules = getModulesForTemplate(project.process_template);
                return (
                <article
                  key={project.id}
                  onClick={() => navigate(`/manager/projects/${project.id}/board`)}
                  className="group relative flex flex-col justify-between rounded-xl border border-border-default bg-surface p-5 transition hover:border-border-default cursor-pointer"
                >
                  <div>
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-base font-bold text-primary uppercase shadow-sm ${getAvatarColor(
                            project.slug
                          )}`}
                        >
                          {project.name[0]}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-primary truncate">
                            {project.name}
                          </h3>
                          <p className="text-[11px] text-muted font-mono truncate">
                            /{project.slug}
                          </p>
                        </div>
                      </div>

                      {(canManageProject || canDeleteProject) && (
                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuId(openMenuId === project.id ? null : project.id)
                            }
                            className="rounded-md p-1 text-muted hover:bg-surface-subtle hover:text-primary transition"
                            aria-label="Acciones del proyecto"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                          {openMenuId === project.id && (
                            <div className="absolute right-0 mt-1 w-36 rounded-md border border-border-default bg-card py-1 shadow-xl z-20">
                              {canManageProject && (
                                <button
                                  type="button"
                                  onClick={() => handleArchive(project)}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-primary hover:bg-surface-subtle"
                                >
                                  <Archive className="h-3.5 w-3.5 text-secondary" />
                                  <span>Archivar</span>
                                </button>
                              )}
                              {canDeleteProject && (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(project)}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-danger hover:bg-danger/10"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>Eliminar</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Description */}
                    <p className="mt-3.5 text-xs text-secondary leading-relaxed line-clamp-2 min-h-[2.4rem]">
                      {project.description || 'Sin descripción configurada para este proyecto.'}
                    </p>

                    {/* Modules row */}
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {modules.map(({ label, icon: Icon, cls }) => (
                        <div key={label} className="flex flex-col items-center gap-1">
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-md border ${cls}`}
                            title={label}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-[11px] text-muted">{label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Members pill + Footer */}
                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tpl.badgeClass}`}>
                        <TplIcon className="h-2.5 w-2.5" />
                        <span>{tpl.name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-surface-subtle px-2.5 py-0.5 text-[11px] text-secondary tabular-nums">
                        <Users className="h-3 w-3 text-secondary" />
                        <span>
                          {project.members_count ?? 0}{' '}
                          {(project.members_count ?? 0) === 1 ? 'miembro' : 'miembros'}
                        </span>
                      </span>
                      <span className="inline-flex items-center rounded-full border border-border-default bg-surface-subtle px-2.5 py-0.5 text-[11px] text-secondary capitalize">
                        {formatRelativeDate(project.created_at)}
                      </span>
                    </div>

                    <div className="pt-2.5 border-t border-border-default/80 text-[11px] text-muted">
                      {project.visibility === ProjectVisibility.PRIVATE ? 'Privado' : 'Público'} ·{' '}
                      {formatTemplate(project.process_template)}
                    </div>
                  </div>
                </article>
                );
              })}
            </div>

            {meta.totalPages > 1 && (
              <div className="rounded-xl border border-border-default overflow-hidden">
                <Pagination meta={meta} onPageChange={setPage} />
              </div>
            )}
          </div>
        )
      ) : activeSection === 'pull-requests' ? (
        <PullRequestsView companyId={activeCompany.id} scope="mine" />
      ) : (
        <div className="rounded-xl border border-border-default bg-surface p-12 text-center">
          {activeSection === 'work-items' && (
            <>
              <ClipboardList className="mx-auto h-9 w-9 text-muted mb-3" />
              <h3 className="text-sm font-semibold text-primary">Sin Work Items asignados</h3>
              <p className="mt-1 text-xs text-secondary">
                Aquí aparecerán tus épicas, historias, tareas y bugs en la siguiente fase.
              </p>
            </>
          )}
          {activeSection === 'favorites' && (
            <>
              <Star className="mx-auto h-9 w-9 text-muted mb-3" />
              <h3 className="text-sm font-semibold text-primary">Sin favoritos aún</h3>
              <p className="mt-1 text-xs text-secondary">
                Marca proyectos o tableros frecuentes para acceder más rápido.
              </p>
            </>
          )}
        </div>
      )}

      {/* Create Project Modal */}
      <CreateProjectModal
        open={createOpen}
        companyId={activeCompany.id}
        companyName={activeCompany.name}
        companySlug={activeCompany.slug}
        onClose={() => setCreateOpen(false)}
        onCreated={async () => {
          setPage(1);
          await Promise.all([loadProjects(), refreshCompanies()]);
        }}
      />
    </div>
  );
}
