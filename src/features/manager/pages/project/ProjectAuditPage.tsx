import { useParams } from 'react-router-dom';
import { AuditLogsPage } from '../../../audit/AuditLogsPage';
import { useManagerContext } from '../../components/ManagerLayout';

export function ProjectAuditPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();

  if (!activeCompany || !projectId) return null;

  return (
    <AuditLogsPage
      scope="project"
      companyId={activeCompany.id}
      projectId={projectId}
      companyName={activeCompany.name}
      projectName={activeProject?.name}
    />
  );
}
