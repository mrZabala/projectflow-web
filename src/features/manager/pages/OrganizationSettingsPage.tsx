import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Archive,
  Check,
  Code2,
  ExternalLink,
  GitBranch,
  Globe,
  RotateCcw,
  Server,
  Settings,
} from 'lucide-react';
import { api } from '../../../api/client';
import { AccountType, GitProvider, ProjectStatus } from '../../../constants/enums';
import { useAuth } from '../../../context/AuthContext';
import { Pagination, PaginationMeta } from '../../../components/ui/Pagination';
import { useManagerContext } from '../components/ManagerLayout';
import { CompanyRepositoryItem, ProjectItem } from '../types';

type SettingsTab = 'connections' | 'archived';

const EMPTY_META: PaginationMeta = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNext: false,
  hasPrev: false,
};

function providerLabel(provider: GitProvider) {
  switch (provider) {
    case GitProvider.GITHUB:
      return { label: 'GitHub', Icon: Code2 };
    case GitProvider.GITLAB:
      return { label: 'GitLab', Icon: GitBranch };
    case GitProvider.BITBUCKET:
      return { label: 'Bitbucket', Icon: Server };
    case GitProvider.AZURE_REPOS:
      return { label: 'Azure Repos', Icon: Globe };
    default:
      return { label: 'Genérico', Icon: Globe };
  }
}

export function OrganizationSettingsPage() {
  const { activeCompany } = useManagerContext();
  const { user } = useAuth();
  const [tab, setTab] = useState<SettingsTab>('connections');
  const [repositories, setRepositories] = useState<CompanyRepositoryItem[]>([]);
  const [archivedProjects, setArchivedProjects] = useState<ProjectItem[]>([]);
  const [canRestore, setCanRestore] = useState<Set<string>>(new Set());
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [connectionsError, setConnectionsError] = useState(false);
  const [archivedProjectsError, setArchivedProjectsError] = useState(false);
  const [slackWebhook, setSlackWebhook] = useState('');
  const [teamsWebhook, setTeamsWebhook] = useState('');
  const [smtpEnabled, setSmtpEnabled] = useState(false);
  const [savingChannels, setSavingChannels] = useState(false);

  useEffect(() => {
    if (!activeCompany) return;
    api
      .get(`/api/companies/${activeCompany.id}/notifications/channels`)
      .then(({ data }) => {
        setSlackWebhook(data.data?.slack_webhook_url || '');
        setTeamsWebhook(data.data?.teams_webhook_url || '');
        setSmtpEnabled(Boolean(data.data?.smtp_enabled));
      })
      .catch(() => undefined);
  }, [activeCompany]);

  const handleSaveChannels = async () => {
    if (!activeCompany) return;
    setSavingChannels(true);
    try {
      await api.put(`/api/companies/${activeCompany.id}/notifications/channels`, {
        slack_webhook_url: slackWebhook.trim() || null,
        teams_webhook_url: teamsWebhook.trim() || null,
        smtp_enabled: smtpEnabled,
      });
      toast.success('Canales de notificación guardados.');
    } finally {
      setSavingChannels(false);
    }
  };

  const loadConnections = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/repositories`);
      setRepositories(data.data || []);
      setConnectionsError(false);
    } catch {
      setConnectionsError(true);
    } finally {
      setLoading(false);
    }
  }, [activeCompany]);

  const loadArchivedProjects = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/projects`, {
        params: { status: ProjectStatus.ARCHIVED, page, limit: EMPTY_META.limit },
      });
      const projects: ProjectItem[] = data.data || [];
      setArchivedProjects(projects);
      setMeta(data.meta || EMPTY_META);
      setArchivedProjectsError(false);

      if (user?.account_type === AccountType.OWNER) {
        setCanRestore(new Set(projects.map((project) => project.id)));
        return;
      }

      const permissions = await Promise.all(
        projects.map(async (project) => {
          try {
            const response = await api.get(
              `/api/companies/${activeCompany.id}/projects/${project.id}/my-permissions`
            );
            return response.data.permissions?.includes('project.edit') ? project.id : null;
          } catch {
            return null;
          }
        })
      );
      setCanRestore(new Set(permissions.filter((id): id is string => Boolean(id))));
    } catch {
      setArchivedProjectsError(true);
      setCanRestore(new Set());
    } finally {
      setLoading(false);
    }
  }, [activeCompany, page, user?.account_type]);

  useEffect(() => {
    setPage(1);
  }, [activeCompany?.id]);

  useEffect(() => {
    if (tab === 'connections') loadConnections();
    else loadArchivedProjects();
  }, [tab, loadConnections, loadArchivedProjects]);

  async function restoreProject(project: ProjectItem) {
    if (!activeCompany || !canRestore.has(project.id)) return;
    setRestoringId(project.id);
    try {
      await api.patch(`/api/companies/${activeCompany.id}/projects/${project.id}`, {
        status: ProjectStatus.ACTIVE,
      });
      toast.success(`Proyecto "${project.name}" restaurado.`);
      await loadArchivedProjects();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setRestoringId(null);
    }
  }

  const tabs: { id: SettingsTab; label: string; Icon: typeof Settings }[] = [
    { id: 'connections', label: 'Conexiones Git', Icon: GitBranch },
    { id: 'archived', label: 'Proyectos archivados', Icon: Archive },
  ];

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-8">
      <header>
        <p className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-secondary">
          <Settings className="h-3.5 w-3.5 text-accent" />
          {activeCompany?.name || 'Organización'}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-primary">
          Configuración de la organización
        </h1>
        <p className="mt-1 text-sm text-secondary">
          Consulta las conexiones de repositorios y administra proyectos archivados.
        </p>
      </header>

      <div className="flex flex-wrap gap-2 border-b border-border-default">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition ${
              tab === id
                ? 'border-accent text-primary'
                : 'border-transparent text-secondary hover:text-primary'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'connections' ? (
        <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
          <div className="flex items-center justify-between border-b border-border-default px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-primary">Repositorios conectados</h2>
              <p className="mt-1 text-xs text-secondary">
                Las conexiones aparecen según los proyectos a los que tienes acceso.
              </p>
            </div>
            <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-xs text-secondary tabular-nums">
              {repositories.length}
            </span>
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-secondary">Cargando conexiones...</div>
          ) : connectionsError ? (
            <div className="p-8 text-center text-sm text-danger">
              No se pudieron cargar las conexiones de la organización.
            </div>
          ) : repositories.length === 0 ? (
            <div className="p-10 text-center">
              <GitBranch className="mx-auto mb-3 h-8 w-8 text-muted" />
              <p className="text-sm font-medium text-primary">No hay repositorios conectados</p>
              <p className="mt-1 text-xs text-secondary">
                Conecta repositorios desde la configuración de integraciones de cada proyecto.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-surface-subtle text-xs text-secondary">
                  <tr>
                    <th className="px-5 py-3 font-medium">Repositorio</th>
                    <th className="px-5 py-3 font-medium">Proyecto</th>
                    <th className="px-5 py-3 font-medium">Rama</th>
                    <th className="px-5 py-3 font-medium">Smart Linking</th>
                    <th className="px-5 py-3 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {repositories.map((repository) => {
                    const { label, Icon } = providerLabel(repository.provider);
                    return (
                      <tr key={repository.id} className="hover:bg-surface-subtle/60">
                        <td className="px-5 py-3.5">
                          <a
                            href={repository.repo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 font-medium text-primary hover:text-accent"
                          >
                            <Icon className="h-4 w-4 text-secondary" />
                            <span>{repository.name}</span>
                            <ExternalLink className="h-3 w-3 text-muted" />
                          </a>
                          <p className="mt-1 pl-6 text-xs text-secondary">{label}</p>
                        </td>
                        <td className="px-5 py-3.5 text-secondary">{repository.project_name}</td>
                        <td className="px-5 py-3.5 font-mono text-xs text-secondary">
                          {repository.default_branch}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {repository.smart_linking_enabled ? (
                            <span className="text-success">Activo</span>
                          ) : (
                            <span className="text-muted">Desactivado</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs ${
                              repository.status === 'ACTIVE'
                                ? 'bg-success/10 text-success'
                                : 'bg-surface-subtle text-secondary'
                            }`}
                          >
                            {repository.status === 'ACTIVE' ? 'Conectado' : 'Desconectado'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
          <div className="border-b border-border-default px-5 py-4">
            <h2 className="text-sm font-semibold text-primary">Proyectos archivados</h2>
            <p className="mt-1 text-xs text-secondary">
              Los proyectos restaurados volverán a aparecer en la lista de proyectos activos.
            </p>
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-secondary">Cargando proyectos...</div>
          ) : archivedProjectsError ? (
            <div className="p-8 text-center text-sm text-danger">
              No se pudieron cargar los proyectos archivados.
            </div>
          ) : archivedProjects.length === 0 ? (
            <div className="p-10 text-center">
              <Archive className="mx-auto mb-3 h-8 w-8 text-muted" />
              <p className="text-sm font-medium text-primary">No hay proyectos archivados</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="bg-surface-subtle text-xs text-secondary">
                    <tr>
                      <th className="px-5 py-3 font-medium">Proyecto</th>
                      <th className="px-5 py-3 font-medium">Visibilidad</th>
                      <th className="px-5 py-3 font-medium">Miembros</th>
                      <th className="px-5 py-3 font-medium text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {archivedProjects.map((project) => (
                      <tr key={project.id} className="hover:bg-surface-subtle/60">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-primary">{project.name}</p>
                          <p className="mt-0.5 text-xs text-secondary">{project.slug}</p>
                        </td>
                        <td className="px-5 py-3.5 text-secondary">{project.visibility}</td>
                        <td className="px-5 py-3.5 tabular-nums text-secondary">
                          {project.members_count ?? 0}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {canRestore.has(project.id) ? (
                            <button
                              type="button"
                              disabled={restoringId === project.id}
                              onClick={() => restoreProject(project)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle disabled:opacity-50"
                            >
                              {restoringId === project.id ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <RotateCcw className="h-3.5 w-3.5" />
                              )}
                              {restoringId === project.id ? 'Restaurando...' : 'Restaurar'}
                            </button>
                          ) : (
                            <span className="text-xs text-muted">Sin permiso de edición</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={meta} onPageChange={setPage} />
            </>
          )}
        </section>
      )}

      {user?.account_type === AccountType.OWNER && (
        <section className="rounded-xl border border-border-default bg-surface p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-primary">
              Canales de Notificación Externos (Slack / Microsoft Teams / Email)
            </h2>
            <p className="text-xs text-secondary">
              Además de las notificaciones en tiempo real (SSE), reenvía alertas de asignaciones, menciones y Client Pulse a tus canales de equipo.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
            <div>
              <label className="block text-muted mb-1">Slack Incoming Webhook URL</label>
              <input
                type="url"
                value={slackWebhook}
                onChange={(e) => setSlackWebhook(e.target.value)}
                placeholder="https://hooks.slack.com/services/..."
                className="w-full rounded-lg border border-border-default bg-canvas px-3 py-2 text-primary"
              />
            </div>
            <div>
              <label className="block text-muted mb-1">Microsoft Teams Webhook URL</label>
              <input
                type="url"
                value={teamsWebhook}
                onChange={(e) => setTeamsWebhook(e.target.value)}
                placeholder="https://outlook.office.com/webhook/..."
                className="w-full rounded-lg border border-border-default bg-canvas px-3 py-2 text-primary"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-secondary">
              <input
                type="checkbox"
                checked={smtpEnabled}
                onChange={(e) => setSmtpEnabled(e.target.checked)}
              />
              Habilitar envío por correo (SMTP) cuando esté configurado en el servidor
            </label>
            <button
              type="button"
              disabled={savingChannels}
              onClick={() => void handleSaveChannels()}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg hover:opacity-90 disabled:opacity-50"
            >
              {savingChannels ? 'Guardando...' : 'Guardar Canales'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
