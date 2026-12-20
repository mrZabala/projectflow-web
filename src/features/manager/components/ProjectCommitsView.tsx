import { useEffect, useState } from 'react';
import {
  Clipboard,
  ExternalLink,
  FileCode2,
  GitBranch,
  GitCommit,
  Loader2,
  Minus,
  Pencil,
  Plus,
  Search,
  Settings,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../../../api/client';
import { Pagination, PaginationMeta } from '../../../components/ui/Pagination';
import { ProjectPermissionsProvider } from '../../../context/ProjectPermissionsContext';
import { ProjectCommitItem, ProjectRepositoryItem } from '../types';
import { WorkItemDetailModal } from './WorkItemDetailModal';

interface ProjectCommitsViewProps {
  companyId: string;
  projectId: string;
  repositories: ProjectRepositoryItem[];
  repositoriesError?: string;
}

interface SelectedWorkItem {
  id: string;
  processTemplate: ProjectCommitItem['process_template'];
}

const EMPTY_META: PaginationMeta = {
  total: 0,
  page: 1,
  limit: 20,
  totalPages: 1,
  hasNext: false,
  hasPrev: false,
};

function formatCommittedAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Fecha desconocida'
    : new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function ProjectCommitsView({
  companyId,
  projectId,
  repositories,
  repositoriesError,
}: ProjectCommitsViewProps) {
  const navigate = useNavigate();
  const [commits, setCommits] = useState<ProjectCommitItem[]>([]);
  const [meta, setMeta] = useState(EMPTY_META);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [repositoryId, setRepositoryId] = useState('');
  const [branch, setBranch] = useState('');
  const [author, setAuthor] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [selectedWorkItem, setSelectedWorkItem] = useState<SelectedWorkItem | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const activeRepository =
    repositories.find((repository) => repository.id === repositoryId && repository.status === 'ACTIVE') ||
    repositories.find((repository) => repository.status === 'ACTIVE');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [repositoryId, branch, author, debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api
      .get(`/api/companies/${companyId}/projects/${projectId}/commits`, {
        params: {
          repository_id: repositoryId || undefined,
          branch: branch.trim() || undefined,
          author: author.trim() || undefined,
          search: debouncedSearch || undefined,
          page,
          limit: EMPTY_META.limit,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        setCommits(data.data || []);
        setMeta(data.meta || EMPTY_META);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setCommits([]);
        setMeta(EMPTY_META);
        setError('No se pudo cargar el historial de commits.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [companyId, projectId, repositoryId, branch, author, debouncedSearch, page, reloadKey]);

  async function diagnoseWebhook() {
    if (!activeRepository) return;
    setTestingWebhook(true);
    try {
      const { data } = await api.post(
        `/api/companies/${companyId}/projects/${projectId}/repositories/${activeRepository.id}/test-webhook`
      );
      if (data.data.has_received_events) {
        toast.success(
          `Webhook conectado. Último evento: ${formatCommittedAt(data.data.last_event_at)}`
        );
      } else {
        toast.info(`${data.message} URL: ${data.data.webhook_url}`);
      }
    } catch {
      toast.error('No se pudo consultar el estado del webhook.');
    } finally {
      setTestingWebhook(false);
    }
  }

  async function copySha(sha: string) {
    try {
      await navigator.clipboard.writeText(sha);
      toast.success('SHA copiado.');
    } catch {
      toast.error('No se pudo copiar el SHA.');
    }
  }

  function openSettings() {
    navigate(`/manager/projects/${projectId}/settings/integrations`);
  }

  if (repositoriesError) {
    return (
      <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
        {repositoriesError}
      </div>
    );
  }

  if (!repositories.length) {
    return (
      <div className="rounded-xl border border-border-default bg-surface px-6 py-10 text-center">
        <GitBranch className="mx-auto h-8 w-8 text-muted" />
        <h2 className="mt-3 text-base font-semibold text-primary">No hay repositorios conectados</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-secondary">
          Conecta GitHub, GitLab, Bitbucket o Azure Repos para recibir Pull Requests y commits del proyecto.
        </p>
        <button
          type="button"
          onClick={openSettings}
          className="mt-4 inline-flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover"
        >
          <Settings className="h-4 w-4" />
          Ir a Configuración → Git
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar commit, SHA o rama..."
            aria-label="Buscar commits"
            className="h-9 w-full rounded-md border border-border-default bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
          />
        </div>
        <select
          value={repositoryId}
          onChange={(event) => setRepositoryId(event.target.value)}
          aria-label="Filtrar por repositorio"
          className="h-9 max-w-[220px] rounded-md border border-border-default bg-surface px-2.5 text-xs text-secondary"
        >
          <option value="">Todos los repositorios</option>
          {repositories.map((repository) => (
            <option key={repository.id} value={repository.id}>
              {repository.name}
            </option>
          ))}
        </select>
        <input
          value={branch}
          onChange={(event) => setBranch(event.target.value)}
          placeholder="Rama"
          aria-label="Filtrar por rama"
          className="h-9 w-36 rounded-md border border-border-default bg-surface px-2.5 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <input
          value={author}
          onChange={(event) => setAuthor(event.target.value)}
          placeholder="Autor"
          aria-label="Filtrar por autor"
          className="h-9 w-36 rounded-md border border-border-default bg-surface px-2.5 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void diagnoseWebhook()}
          disabled={!activeRepository || testingWebhook}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-border-default bg-surface px-3 text-xs font-medium text-secondary hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
        >
          {testingWebhook ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitBranch className="h-3.5 w-3.5" />}
          Probar webhook
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-border-default bg-surface px-6 py-12 text-center text-sm text-secondary">
          Cargando historial...
        </div>
      ) : commits.length === 0 ? (
        <div className="rounded-xl border border-border-default bg-surface px-6 py-10 text-center">
          <GitCommit className="mx-auto h-8 w-8 text-muted" />
          <h2 className="mt-3 text-base font-semibold text-primary">
            {error ? 'No se pudo cargar el historial' : 'Aún no hay commits'}
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-secondary">
            {error
              ? 'Comprueba tu conexión e inténtalo de nuevo.'
              : 'Los commits aparecerán aquí al llegar un evento push al webhook del repositorio.'}
          </p>
          {error && (
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-4 rounded-md border border-border-default px-3 py-2 text-sm text-secondary hover:bg-surface-subtle"
            >
              Reintentar
            </button>
          )}
          {!error && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => void diagnoseWebhook()}
                disabled={!activeRepository || testingWebhook}
                className="inline-flex items-center gap-2 rounded-md border border-border-default bg-surface px-3 py-2 text-sm font-medium text-secondary hover:bg-surface-subtle disabled:opacity-50"
              >
                {testingWebhook ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitBranch className="h-4 w-4" />}
                Probar webhook
              </button>
              <button
                type="button"
                onClick={openSettings}
                className="inline-flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover"
              >
                <Settings className="h-4 w-4" />
                Ir a Configuración → Git
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border-default bg-surface">
          <ul className="divide-y divide-border-default">
            {commits.map((commit) => (
              <li key={commit.id} className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <GitCommit className="h-4 w-4 shrink-0 text-accent" />
                      <p className="min-w-0 flex-1 text-sm font-semibold text-primary">
                        {commit.message.split('\n')[0] || '(sin mensaje)'}
                      </p>
                      <button
                        type="button"
                        onClick={() => void copySha(commit.sha)}
                        title="Copiar SHA completo"
                        className="inline-flex items-center gap-1 rounded border border-border-default px-1.5 py-0.5 font-mono text-[11px] text-secondary hover:border-accent/50 hover:text-accent"
                      >
                        {commit.short_sha}
                        <Clipboard className="h-3 w-3" />
                      </button>
                      {commit.url && (
                        <a
                          href={commit.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Abrir commit en el proveedor Git"
                          className="text-muted hover:text-accent"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-secondary">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <GitBranch className="h-3 w-3" />
                        {commit.branch}
                      </span>
                      <span>{commit.author_name || commit.author_email || 'Autor desconocido'}</span>
                      <span>{formatCommittedAt(commit.committed_at)}</span>
                      <span>{commit.repository_name}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {commit.files_added_count > 0 && (
                      <span className="inline-flex items-center gap-1 rounded border border-success/25 bg-success/10 px-1.5 py-0.5 text-[11px] text-success">
                        <Plus className="h-3 w-3" />{commit.files_added_count}
                      </span>
                    )}
                    {commit.files_modified_count > 0 && (
                      <span className="inline-flex items-center gap-1 rounded border border-accent/25 bg-accent/10 px-1.5 py-0.5 text-[11px] text-accent">
                        <Pencil className="h-3 w-3" />{commit.files_modified_count}
                      </span>
                    )}
                    {commit.files_removed_count > 0 && (
                      <span className="inline-flex items-center gap-1 rounded border border-danger/25 bg-danger/10 px-1.5 py-0.5 text-[11px] text-danger">
                        <Minus className="h-3 w-3" />{commit.files_removed_count}
                      </span>
                    )}
                  </div>
                </div>

                {commit.message.split('\n').slice(1).join('\n').trim() && (
                  <details className="mt-2 text-xs text-secondary">
                    <summary className="w-fit cursor-pointer select-none hover:text-primary">Ver descripción completa</summary>
                    <pre className="mt-2 whitespace-pre-wrap font-sans">{commit.message.split('\n').slice(1).join('\n').trim()}</pre>
                  </details>
                )}

                {(commit.files_added.length + commit.files_modified.length + commit.files_removed.length) > 0 && (
                  <details className="mt-2 text-xs">
                    <summary className="inline-flex w-fit cursor-pointer select-none items-center gap-1 text-secondary hover:text-primary">
                      <FileCode2 className="h-3.5 w-3.5" />
                      Archivos cambiados
                    </summary>
                    <div className="mt-2 grid gap-1 sm:grid-cols-2">
                      {commit.files_added.map((file) => (
                        <p key={`added-${file}`} className="truncate text-success" title={file}>+ {file}</p>
                      ))}
                      {commit.files_modified.map((file) => (
                        <p key={`modified-${file}`} className="truncate text-accent" title={file}>~ {file}</p>
                      ))}
                      {commit.files_removed.map((file) => (
                        <p key={`removed-${file}`} className="truncate text-danger" title={file}>− {file}</p>
                      ))}
                    </div>
                  </details>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {commit.work_items.length ? (
                    commit.work_items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        title={item.title}
                        onClick={() => setSelectedWorkItem({ id: item.id, processTemplate: commit.process_template })}
                        className="rounded border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-mono text-[11px] text-accent hover:bg-accent/20"
                      >
                        #{item.backlog_order}
                      </button>
                    ))
                  ) : (
                    <span className="text-[11px] text-muted">Sin Work Item vinculado</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <Pagination meta={meta} onPageChange={setPage} />
        </div>
      )}

      {selectedWorkItem && (
        <ProjectPermissionsProvider companyId={companyId} projectId={projectId}>
          <WorkItemDetailModal
            open
            companyId={companyId}
            projectId={projectId}
            itemId={selectedWorkItem.id}
            processTemplate={selectedWorkItem.processTemplate}
            onClose={() => setSelectedWorkItem(null)}
            onUpdated={() => setReloadKey((key) => key + 1)}
          />
        </ProjectPermissionsProvider>
      )}
    </div>
  );
}
