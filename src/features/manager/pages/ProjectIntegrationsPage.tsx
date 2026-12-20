import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  GitBranch,
  Globe,
  Plus,
  Save,
  Server,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../../api/client';
import { GitProvider } from '../../../constants/enums';
import { useProjectPermissions } from '../../../context/ProjectPermissionsContext';
import { useConfirm } from '../../../context/ConfirmContext';
import { Can } from '../../../components/ui/Can';
import { useManagerContext } from '../components/ManagerLayout';
import { ProjectSettingsShell } from '../components/ProjectSettingsShell';
import { ConnectRepositoryModal } from '../components/ConnectRepositoryModal';
import { ProjectRepositoryItem } from '../types';
import { OutboundWebhooksPanel } from '../components/OutboundWebhooksPanel';

interface RepositorySettingsDraft {
  default_branch: string;
  auto_transition_on_merge: boolean;
  smart_linking_enabled: boolean;
  status: 'ACTIVE' | 'DISCONNECTED';
  api_token: string;
  clear_api_token: boolean;
}

function getProviderMeta(provider: GitProvider) {
  switch (provider) {
    case GitProvider.GITHUB:
      return { label: 'GitHub', icon: Code2, cls: 'bg-inset/40 text-primary border-border-default/30' };
    case GitProvider.GITLAB:
      return { label: 'GitLab', icon: GitBranch, cls: 'bg-warning/15 text-warning border-warning/30' };
    case GitProvider.BITBUCKET:
      return { label: 'Bitbucket', icon: Server, cls: 'bg-accent-hover/15 text-accent border-accent/30' };
    case GitProvider.AZURE_REPOS:
      return { label: 'Azure Repos', icon: Globe, cls: 'bg-accent/15 text-accent border-accent/30' };
    default:
      return { label: 'Genérico', icon: Globe, cls: 'bg-accent/15 text-accent border-accent/30' };
  }
}

export function ProjectIntegrationsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany } = useManagerContext();
  const { hasProjectPermission } = useProjectPermissions();
  const confirm = useConfirm();
  const canEdit = hasProjectPermission('project.edit');

  const [repos, setRepos] = useState<ProjectRepositoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingRepoId, setEditingRepoId] = useState<string | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<RepositorySettingsDraft>({
    default_branch: 'main',
    auto_transition_on_merge: true,
    smart_linking_enabled: true,
    status: 'ACTIVE',
    api_token: '',
    clear_api_token: false,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const loadRepos = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/repositories`
      );
      setRepos(data?.data || []);
    } finally {
      setLoading(false);
    }
  }, [activeCompany, projectId]);

  useEffect(() => {
    loadRepos();
  }, [loadRepos]);

  async function handleCopyUrl(repo: ProjectRepositoryItem) {
    try {
      await navigator.clipboard.writeText(repo.webhook_url);
      setCopiedId(repo.id);
      toast.success('Webhook URL copiada.');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('No se pudo copiar la URL.');
    }
  }

  async function handleDelete(repo: ProjectRepositoryItem) {
    if (!activeCompany || !projectId) return;
    if (!(await confirm({ title: 'Desconectar repositorio', message: `¿Desconectar el repositorio "${repo.name}"?`, confirmLabel: 'Desconectar' }))) return;
    try {
      await api.delete(
        `/api/companies/${activeCompany.id}/projects/${projectId}/repositories/${repo.id}`
      );
      toast.success('Repositorio desconectado.');
      loadRepos();
    } catch {
      // Interceptor muestra Toast
    }
  }

  function startEditing(repo: ProjectRepositoryItem) {
    setSettingsDraft({
      default_branch: repo.default_branch,
      auto_transition_on_merge: repo.auto_transition_on_merge,
      smart_linking_enabled: repo.smart_linking_enabled,
      status: repo.status,
      api_token: '',
      clear_api_token: false,
    });
    setEditingRepoId(repo.id);
  }

  async function handleSaveSettings() {
    if (!activeCompany || !projectId || !editingRepoId) return;
    setSavingSettings(true);
    try {
      const { api_token, clear_api_token, ...settings } = settingsDraft;
      await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}/repositories/${editingRepoId}`,
        {
          ...settings,
          ...(api_token.trim()
            ? { api_token: api_token.trim() }
            : clear_api_token
              ? { api_token: null }
              : {}),
        }
      );
      toast.success('Configuración del repositorio actualizada.');
      setEditingRepoId(null);
      await loadRepos();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSavingSettings(false);
    }
  }

  if (!activeCompany || !projectId) return null;

  return (
    <ProjectSettingsShell
      activeTab="integrations"
      title="Repositorios e Integraciones"
      subtitle="Conecta GitHub, GitLab, Bitbucket o Azure Repos mediante Webhooks para vincular commits, ramas y PRs con tus Work Items."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-secondary">
            Menciona <span className="font-mono text-primary">#104</span> o{' '}
            <span className="font-mono text-primary">PF-104</span> en ramas, commits o PRs para
            vincular automáticamente. Usa <span className="font-mono text-primary">closes #104</span>{' '}
            para resolver al hacer merge.
          </div>
          <Can permission="project.edit">
            <button
              type="button"
              onClick={() => setConnectOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition"
            >
              <Plus className="h-4 w-4" />
              <span>Conectar repositorio</span>
            </button>
          </Can>
        </div>

        <div className="rounded-xl border border-border-default bg-surface overflow-hidden">
          {loading ? (
            <div className="py-12 text-center text-xs text-secondary">Cargando repositorios...</div>
          ) : repos.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <GitBranch className="h-8 w-8 text-muted mx-auto" />
              <p className="text-sm font-medium text-primary">
                No hay repositorios conectados
              </p>
              <p className="text-xs text-muted">
                Conecta tu primer repositorio para habilitar Smart Linking y cierre automático.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle">
              {repos.map((repo) => {
                const pm = getProviderMeta(repo.provider);
                const Icon = pm.icon;
                return (
                  <div
                    key={repo.id}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-5 py-4 hover:bg-surface-subtle/40 transition"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold ${pm.cls}`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{pm.label}</span>
                        </span>
                        <a
                          href={repo.repo_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-accent truncate"
                        >
                          <span>{repo.name}</span>
                          <ExternalLink className="h-3 w-3 text-secondary" />
                        </a>
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
                            repo.status === 'ACTIVE'
                              ? 'border-success/35 bg-success/15 text-success'
                              : 'border-border-default bg-surface-subtle text-secondary'
                          }`}
                        >
                          {repo.status === 'ACTIVE' ? 'Activo' : 'Desconectado'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-secondary">
                        <span>
                          Rama principal:{' '}
                          <strong className="font-mono text-primary">{repo.default_branch}</strong>
                        </span>
                        <span>
                          Smart Linking:{' '}
                          <strong className="text-primary">
                            {repo.smart_linking_enabled ? 'Activo' : 'Inactivo'}
                          </strong>
                        </span>
                        <span>
                          Auto-transición en merge:{' '}
                          <strong className="text-primary">
                            {repo.auto_transition_on_merge ? 'Sí' : 'No'}
                          </strong>
                        </span>
                        <span>
                          Token Code Review:{' '}
                          <strong className="text-primary">
                            {repo.has_api_token ? 'Configurado' : 'No configurado'}
                          </strong>
                        </span>
                        <span>
                          Último evento:{' '}
                          <strong className="text-primary">
                            {repo.last_event_at
                              ? new Date(repo.last_event_at).toLocaleString()
                              : 'Sin eventos aún'}
                          </strong>
                        </span>
                      </div>

                      {editingRepoId === repo.id && (
                        <div className="mt-3 grid gap-3 rounded-lg border border-border-default bg-canvas p-3 sm:grid-cols-2">
                          <label className="text-[11px] font-medium text-secondary">
                            Rama principal
                            <input
                              value={settingsDraft.default_branch}
                              onChange={(event) =>
                                setSettingsDraft((current) => ({
                                  ...current,
                                  default_branch: event.target.value,
                                }))
                              }
                              className="mt-1 h-8 w-full rounded-md border border-border-default bg-surface px-2 text-xs text-primary"
                            />
                          </label>
                          <label className="text-[11px] font-medium text-secondary">
                            Estado
                            <select
                              value={settingsDraft.status}
                              onChange={(event) =>
                                setSettingsDraft((current) => ({
                                  ...current,
                                  status: event.target.value as RepositorySettingsDraft['status'],
                                }))
                              }
                              className="mt-1 h-8 w-full rounded-md border border-border-default bg-surface px-2 text-xs text-primary"
                            >
                              <option value="ACTIVE">Activo</option>
                              <option value="DISCONNECTED">Desconectado</option>
                            </select>
                          </label>
                          <label className="text-[11px] font-medium text-secondary sm:col-span-2">
                            API Token (Code Review)
                            <input
                              type="password"
                              autoComplete="new-password"
                              value={settingsDraft.api_token}
                              onChange={(event) =>
                                setSettingsDraft((current) => ({
                                  ...current,
                                  api_token: event.target.value,
                                  clear_api_token: false,
                                }))
                              }
                              placeholder={repo.has_api_token ? 'Token guardado; vacío conserva el actual' : 'Token opcional'}
                              className="mt-1 h-8 w-full rounded-md border border-border-default bg-surface px-2 text-xs text-primary"
                            />
                            <span className="mt-1 block font-normal text-muted">
                              GitHub: acceso de lectura al código y Pull Requests, y escritura de revisiones. GitLab: API con permisos de lectura y escritura de Merge Requests.
                            </span>
                            {repo.has_api_token && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSettingsDraft((current) => ({
                                    ...current,
                                    api_token: '',
                                    clear_api_token: true,
                                  }))
                                }
                                className="mt-1 text-[11px] text-danger hover:underline"
                              >
                                Quitar token guardado
                              </button>
                            )}
                          </label>
                          <label className="flex items-center gap-2 text-xs text-secondary">
                            <input
                              type="checkbox"
                              checked={settingsDraft.smart_linking_enabled}
                              onChange={(event) =>
                                setSettingsDraft((current) => ({
                                  ...current,
                                  smart_linking_enabled: event.target.checked,
                                }))
                              }
                              className="h-4 w-4 accent-accent"
                            />
                            Smart Linking de Work Items
                          </label>
                          <label className="flex items-center gap-2 text-xs text-secondary">
                            <input
                              type="checkbox"
                              checked={settingsDraft.auto_transition_on_merge}
                              onChange={(event) =>
                                setSettingsDraft((current) => ({
                                  ...current,
                                  auto_transition_on_merge: event.target.checked,
                                }))
                              }
                              className="h-4 w-4 accent-accent"
                            />
                            Transicionar Work Items al hacer merge
                          </label>
                          <div className="flex justify-end gap-2 sm:col-span-2">
                            <button
                              type="button"
                              onClick={() => setEditingRepoId(null)}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-border-default px-2.5 text-xs text-secondary hover:bg-surface-subtle"
                            >
                              <X className="h-3.5 w-3.5" />
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveSettings}
                              disabled={savingSettings || !settingsDraft.default_branch.trim()}
                              className="inline-flex h-8 items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-medium text-accent-fg hover:bg-accent-hover disabled:opacity-50"
                            >
                              <Save className="h-3.5 w-3.5" />
                              {savingSettings ? 'Guardando...' : 'Guardar'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            editingRepoId === repo.id
                              ? setEditingRepoId(null)
                              : startEditing(repo)
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary hover:bg-surface-subtle"
                        >
                          <Settings2 className="h-3.5 w-3.5 text-secondary" />
                          <span>{editingRepoId === repo.id ? 'Cerrar' : 'Configuración'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(repo)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary hover:bg-surface-subtle"
                      >
                        {copiedId === repo.id ? (
                          <Check className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-secondary" />
                        )}
                        <span>Copiar Webhook URL</span>
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleDelete(repo)}
                          title="Desconectar repositorio"
                          className="rounded-lg p-1.5 text-secondary hover:bg-danger/10 hover:text-danger transition"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <OutboundWebhooksPanel companyId={activeCompany.id} projectId={projectId} />

      <ConnectRepositoryModal
        open={connectOpen}
        companyId={activeCompany.id}
        projectId={projectId}
        onClose={() => setConnectOpen(false)}
        onConnected={loadRepos}
      />
    </ProjectSettingsShell>
  );
}
