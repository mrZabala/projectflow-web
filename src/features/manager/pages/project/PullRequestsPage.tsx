import { useEffect, useState } from 'react';
import { GitPullRequest } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { api } from '../../../../api/client';
import { PullRequestsView } from '../../components/PullRequestsView';
import { useManagerContext } from '../../components/ManagerLayout';
import { ProjectCommitsView } from '../../components/ProjectCommitsView';
import { ProjectRepositoryItem } from '../../types';

type GitHistoryTab = 'pull-requests' | 'commits';

export function PullRequestsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();
  const companyId = activeCompany?.id;
  const [activeTab, setActiveTab] = useState<GitHistoryTab>('pull-requests');
  const [repositories, setRepositories] = useState<ProjectRepositoryItem[]>([]);
  const [repositoriesError, setRepositoriesError] = useState('');

  useEffect(() => {
    if (!projectId || !companyId) return;
    const controller = new AbortController();
    setRepositories([]);
    setRepositoriesError('');
    api
      .get(`/api/companies/${companyId}/projects/${projectId}/repositories`, {
        signal: controller.signal,
      })
      .then(({ data }) => setRepositories(data.data || []))
      .catch(() => {
        if (!controller.signal.aborted) {
          setRepositoriesError('No se pudieron cargar los repositorios conectados.');
        }
      });
    return () => controller.abort();
  }, [companyId, projectId]);

  if (!projectId || !companyId || !activeCompany) return null;

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-8">
      <div>
        <p className="mb-1 flex items-center gap-2 text-xs text-secondary">
          <GitPullRequest className="h-3.5 w-3.5 text-accent" />
          {activeProject?.name || 'Proyecto'}
        </p>
        <h1 className="text-2xl font-semibold text-primary">Pull Requests y commits</h1>
        <p className="mt-1 text-sm text-secondary">
          Consulta las revisiones de código y el historial de cambios de los repositorios del proyecto.
        </p>
      </div>
      <div role="tablist" aria-label="Historial Git del proyecto" className="flex gap-2 border-b border-border-default">
        {([
          { id: 'pull-requests', label: 'Pull Requests' },
          { id: 'commits', label: 'Historial de commits' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            id={`git-history-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`git-history-panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`border-b-2 px-3 py-2 text-sm font-medium transition ${
              activeTab === tab.id
                ? 'border-accent text-accent'
                : 'border-transparent text-secondary hover:text-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {activeTab === 'pull-requests' ? (
        <div
          id="git-history-panel-pull-requests"
          role="tabpanel"
          aria-labelledby="git-history-tab-pull-requests"
        >
          <PullRequestsView
            companyId={companyId}
            projectId={projectId}
            repositories={repositories}
          />
        </div>
      ) : (
        <div
          id="git-history-panel-commits"
          role="tabpanel"
          aria-labelledby="git-history-tab-commits"
        >
          <ProjectCommitsView
            companyId={companyId}
            projectId={projectId}
            repositories={repositories}
            repositoriesError={repositoriesError}
          />
        </div>
      )}
    </div>
  );
}
