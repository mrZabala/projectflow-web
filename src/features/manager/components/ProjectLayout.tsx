import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { api } from '../../../api/client';
import { ProjectPermissionsProvider } from '../../../context/ProjectPermissionsContext';
import { useManagerContext } from './ManagerLayout';
import { ProjectItem } from '../types';

export function ProjectLayout() {
  const { projectId } = useParams<{ projectId: string }>();
  const managerCtx = useManagerContext();
  const { activeCompany, loadingCompanies, setActiveProject } = managerCtx;

  useEffect(() => {
    if (!activeCompany || !projectId) return;
    let cancelled = false;
    api
      .get(`/api/companies/${activeCompany.id}/projects/${projectId}`)
      .then(({ data }) => {
        if (!cancelled) setActiveProject(data.data as ProjectItem);
      })
      .catch(() => {
        if (!cancelled) setActiveProject(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCompany, projectId, setActiveProject]);

  if (loadingCompanies) {
    return <div className="p-8 text-sm text-secondary">Cargando proyecto...</div>;
  }

  if (!activeCompany || !projectId) {
    return <div className="p-8 text-sm text-secondary">Proyecto no encontrado.</div>;
  }

  return (
    <ProjectPermissionsProvider companyId={activeCompany.id} projectId={projectId}>
      <Outlet context={managerCtx} />
    </ProjectPermissionsProvider>
  );
}
