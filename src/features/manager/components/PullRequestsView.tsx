import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Code2,
  ExternalLink,
  GitBranch,
  GitPullRequest,
  Globe,
  Search,
  Server,
} from 'lucide-react';
import { api } from '../../../api/client';
import {
  GitPrCheckState,
  GitPrReviewState,
  GitPrStatus,
  GitProvider,
} from '../../../constants/enums';
import { ProjectPermissionsProvider } from '../../../context/ProjectPermissionsContext';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { PaginationMeta } from '../../../components/ui/Pagination';
import { WorkItemDetailModal } from './WorkItemDetailModal';
import {
  ProjectRepositoryItem,
  PullRequestItem,
  PullRequestSummary,
  PullRequestWorkItem,
} from '../types';

interface PullRequestsViewProps {
  companyId: string;
  projectId?: string;
  scope?: 'mine' | 'all';
  repositories?: ProjectRepositoryItem[];
}

interface SelectedWorkItem {
  id: string;
  projectId: string;
  processTemplate: PullRequestItem['process_template'];
}

const EMPTY_META: PaginationMeta = {
  total: 0,
  page: 1,
  limit: 20,
  totalPages: 1,
  hasNext: false,
  hasPrev: false,
};

const EMPTY_SUMMARY: PullRequestSummary = {
  open_count: 0,
  merged_count: 0,
  closed_count: 0,
  changes_requested_count: 0,
};

function getProviderMeta(provider: GitProvider) {
  switch (provider) {
    case GitProvider.GITHUB:
      return { label: 'GitHub', Icon: Code2, color: 'text-primary' };
    case GitProvider.GITLAB:
      return { label: 'GitLab', Icon: GitBranch, color: 'text-warning' };
    case GitProvider.BITBUCKET:
      return { label: 'Bitbucket', Icon: Server, color: 'text-accent' };
    case GitProvider.AZURE_REPOS:
      return { label: 'Azure Repos', Icon: Globe, color: 'text-accent' };
    default:
      return { label: 'Genérico', Icon: Globe, color: 'text-secondary' };
  }
}

function getStatusStyle(status: GitPrStatus) {
  if (status === GitPrStatus.MERGED) return 'border-accent/35 bg-accent/15 text-accent';
  if (status === GitPrStatus.CLOSED) return 'border-danger/35 bg-danger/15 text-danger';
  return 'border-success/35 bg-success/15 text-success';
}

function getReviewLabel(state: GitPrReviewState) {
  if (state === GitPrReviewState.APPROVED) return 'Aprobado';
  if (state === GitPrReviewState.CHANGES_REQUESTED) return 'Cambios solicitados';
  return 'Pendiente';
}

function getReviewStyle(state: GitPrReviewState) {
  if (state === GitPrReviewState.APPROVED) return 'border-success/35 bg-success/15 text-success';
  if (state === GitPrReviewState.CHANGES_REQUESTED) {
    return 'border-warning/35 bg-warning/15 text-warning';
  }
  return 'border-border-default bg-surface-subtle text-secondary';
}

function getCheckLabel(state: GitPrCheckState) {
  if (state === GitPrCheckState.SUCCEEDED) return 'Checks OK';
  if (state === GitPrCheckState.FAILED) return 'Checks fallidos';
  return 'Checks pendientes';
}

function getCheckStyle(state: GitPrCheckState) {
  if (state === GitPrCheckState.SUCCEEDED) return 'border-success/35 bg-success/15 text-success';
  if (state === GitPrCheckState.FAILED) return 'border-danger/35 bg-danger/15 text-danger';
  return 'border-border-default bg-surface-subtle text-secondary';
}

export function PullRequestsView({
  companyId,
  projectId,
  scope = 'all',
  repositories: providedRepositories,
}: PullRequestsViewProps) {
  const navigate = useNavigate();
  const [rows, setRows] = useState<PullRequestItem[]>([]);
  const [loadedRepositories, setLoadedRepositories] = useState<ProjectRepositoryItem[]>([]);
  const [error, setError] = useState('');
  const repositories = providedRepositories ?? loadedRepositories;
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [summary, setSummary] = useState<PullRequestSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | GitPrStatus>('');
  const [provider, setProvider] = useState<'' | GitProvider>('');
  const [repositoryId, setRepositoryId] = useState('');
  const [author, setAuthor] = useState('');
  const [hasWorkItem, setHasWorkItem] = useState<'' | 'true' | 'false'>('');
  const [selectedWorkItem, setSelectedWorkItem] = useState<SelectedWorkItem | null>(null);

  const loadPullRequests = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const basePath = `/api/companies/${companyId}`;
      const endpoint = projectId
        ? `${basePath}/projects/${projectId}/pull-requests`
        : `${basePath}/pull-requests`;
      const { data } = await api.get(endpoint, {
        params: {
          scope: projectId ? undefined : scope,
          page,
          limit: EMPTY_META.limit,
          search: search.trim() || undefined,
          status: status || undefined,
          provider: provider || undefined,
          repository_id: repositoryId || undefined,
          author: author.trim() || undefined,
          has_work_item: hasWorkItem || undefined,
        },
      });
      setRows(data.data || []);
      setMeta(data.meta || EMPTY_META);
      setSummary(data.summary || EMPTY_SUMMARY);
      setError('');
    } catch {
      setRows([]);
      setMeta(EMPTY_META);
      setSummary(EMPTY_SUMMARY);
      setError('No se pudieron cargar los Pull Requests. Intenta actualizar la vista.');
    } finally {
      setLoading(false);
    }
  }, [
    companyId,
    projectId,
    scope,
    page,
    search,
    status,
    provider,
    repositoryId,
    author,
    hasWorkItem,
  ]);

  useEffect(() => {
    setPage(1);
  }, [companyId, projectId, scope, search, status, provider, repositoryId, author, hasWorkItem]);

  useEffect(() => {
    void loadPullRequests();
  }, [loadPullRequests]);

  useEffect(() => {
    if (providedRepositories !== undefined) return;
    if (!projectId || !companyId) {
      setLoadedRepositories([]);
      return;
    }
    api
      .get(`/api/companies/${companyId}/projects/${projectId}/repositories`)
      .then(({ data }) => setLoadedRepositories(data.data || []))
      .catch(() => setLoadedRepositories([]));
  }, [companyId, projectId, providedRepositories]);

  const columns: Column<PullRequestItem>[] = [
    {
      key: 'pull-request',
      header: 'Pull Request',
      render: (pr) => {
        const { Icon, label, color } = getProviderMeta(pr.provider);
        return (
          <div className="flex min-w-[220px] items-start gap-2.5">
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} aria-label={label} />
            <div className="min-w-0">
              <a
                href={projectId ? `/manager/projects/${projectId}/pull-requests/${pr.id}` : pr.url}
                target={projectId ? undefined : '_blank'}
                rel={projectId ? undefined : 'noreferrer'}
                onClick={(event) => {
                  if (projectId) {
                    event.preventDefault();
                    navigate(`/manager/projects/${projectId}/pull-requests/${pr.id}`);
                  }
                }}
                className="inline-flex max-w-full items-center gap-1 text-xs font-semibold text-primary hover:text-accent"
              >
                <span className="font-mono text-secondary">#{pr.external_id}</span>
                <span className="truncate">{pr.title.replace(/^#\S+\s*/, '')}</span>
                {projectId
                  ? <GitPullRequest className="h-3 w-3 shrink-0 text-muted" />
                  : <ExternalLink className="h-3 w-3 shrink-0 text-muted" />}
              </a>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                <span>{pr.repository_name || label}</span>
                {!projectId && (
                  <span className="rounded border border-border-default bg-surface-subtle px-1.5 py-0.5 text-secondary">
                    {pr.project_name}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'branches',
      header: 'Ramas',
      render: (pr) => (
        <div className="min-w-[150px] text-[11px] text-secondary">
          <span className="font-mono">{pr.source_branch || '—'}</span>
          <span className="mx-1.5 text-muted">→</span>
          <span className="font-mono">{pr.target_branch || '—'}</span>
        </div>
      ),
    },
    {
      key: 'author',
      header: 'Autor',
      render: (pr) => (
        <div className="min-w-[120px] text-xs text-secondary">
          <p className="truncate">{pr.author_name || 'Desconocido'}</p>
          {pr.author_email && <p className="truncate text-[11px] text-muted">{pr.author_email}</p>}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (pr) => (
        <div className="flex min-w-[110px] flex-wrap gap-1.5">
          <span className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${getStatusStyle(pr.pr_status)}`}>
            {pr.pr_status}
          </span>
          {pr.is_draft && (
            <span className="rounded border border-border-default bg-surface-subtle px-1.5 py-0.5 text-[11px] text-secondary">
              Draft
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'review',
      header: 'Revisión / Checks',
      render: (pr) => (
        <div className="flex min-w-[145px] flex-col items-start gap-1">
          <span className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${getReviewStyle(pr.review_state)}`}>
            {getReviewLabel(pr.review_state)}
          </span>
          <span className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${getCheckStyle(pr.checks_state)}`}>
            {getCheckLabel(pr.checks_state)}
          </span>
        </div>
      ),
    },
    {
      key: 'work-items',
      header: 'Work Items',
      render: (pr) => (
        <div className="flex min-w-[120px] flex-wrap gap-1">
          {pr.work_items.length ? (
            pr.work_items.map((item: PullRequestWorkItem) => (
              <button
                key={item.id}
                type="button"
                title={item.title}
                onClick={() =>
                  setSelectedWorkItem({
                    id: item.id,
                    projectId: pr.project_id,
                    processTemplate: pr.process_template,
                  })
                }
                className="rounded border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-mono text-[11px] text-accent hover:bg-accent/20"
              >
                #{item.backlog_order}
              </button>
            ))
          ) : (
            <span className="text-[11px] text-muted">Sin Work Item</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {projectId && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: 'Abiertos', value: summary.open_count, color: 'text-success' },
            { label: 'Mergeados', value: summary.merged_count, color: 'text-accent' },
            {
              label: 'Cambios solicitados',
              value: summary.changes_requested_count,
              color: 'text-warning',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-lg border border-border-default bg-surface px-4 py-3"
            >
              <p className="text-xs text-secondary">{kpi.label}</p>
              <p className={`mt-1 font-mono text-xl font-semibold tabular-nums ${kpi.color}`}>
                {kpi.value}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar Pull Requests..."
            aria-label="Buscar Pull Requests"
            className="h-9 w-full rounded-md border border-border-default bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
          />
        </div>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as '' | GitPrStatus)}
          aria-label="Filtrar por estado"
          className="h-9 rounded-md border border-border-default bg-surface px-2.5 text-xs text-secondary"
        >
          <option value="">Todos los estados</option>
          <option value={GitPrStatus.OPEN}>Open</option>
          <option value={GitPrStatus.MERGED}>Merged</option>
          <option value={GitPrStatus.CLOSED}>Closed</option>
        </select>
        <select
          value={provider}
          onChange={(event) => setProvider(event.target.value as '' | GitProvider)}
          aria-label="Filtrar por proveedor"
          className="h-9 rounded-md border border-border-default bg-surface px-2.5 text-xs text-secondary"
        >
          <option value="">Todos los proveedores</option>
          {Object.values(GitProvider).map((providerValue) => (
            <option key={providerValue} value={providerValue}>
              {getProviderMeta(providerValue).label}
            </option>
          ))}
        </select>
        {projectId && (
          <>
            <select
              value={repositoryId}
              onChange={(event) => setRepositoryId(event.target.value)}
              aria-label="Filtrar por repositorio"
              className="h-9 max-w-[190px] rounded-md border border-border-default bg-surface px-2.5 text-xs text-secondary"
            >
              <option value="">Todos los repositorios</option>
              {repositories.map((repository) => (
                <option key={repository.id} value={repository.id}>
                  {repository.name}
                </option>
              ))}
            </select>
            <input
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              placeholder="Autor"
              aria-label="Filtrar por autor"
              className="h-9 w-36 rounded-md border border-border-default bg-surface px-2.5 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
            <select
              value={hasWorkItem}
              onChange={(event) =>
                setHasWorkItem(event.target.value as '' | 'true' | 'false')
              }
              aria-label="Filtrar por Work Item vinculado"
              className="h-9 rounded-md border border-border-default bg-surface px-2.5 text-xs text-secondary"
            >
              <option value="">Work Item: Todos</option>
              <option value="true">Vinculado</option>
              <option value="false">Sin vínculo</option>
            </select>
          </>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}
      <DataTable
        columns={columns}
        data={rows}
        meta={meta}
        loading={loading}
        onPageChange={setPage}
        emptyMessage={error ? 'No se pudieron cargar los Pull Requests.' : 'No hay Pull Requests que coincidan con los filtros.'}
      />

      {selectedWorkItem && (
        <ProjectPermissionsProvider companyId={companyId} projectId={selectedWorkItem.projectId}>
          <WorkItemDetailModal
            open
            companyId={companyId}
            projectId={selectedWorkItem.projectId}
            itemId={selectedWorkItem.id}
            processTemplate={selectedWorkItem.processTemplate}
            onClose={() => setSelectedWorkItem(null)}
            onUpdated={loadPullRequests}
          />
        </ProjectPermissionsProvider>
      )}
    </div>
  );
}
