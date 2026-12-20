import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { GitBranch, Shield, SlidersHorizontal, UsersRound } from 'lucide-react';
import { api } from '../../../api/client';
import { useManagerContext } from './ManagerLayout';
import { ProjectItem } from '../types';

interface ProjectSettingsShellProps {
  activeTab: 'overview' | 'teams' | 'permissions' | 'integrations';
  title: string;
  subtitle: string;
  hideHeader?: boolean;
  onProjectLoaded?: (project: ProjectItem) => void;
  onPermissionsLoaded?: (perms: Record<string, boolean>) => void;
  children: React.ReactNode;
}

export function ProjectSettingsShell({
  activeTab,
  title,
  subtitle,
  hideHeader = false,
  onProjectLoaded,
  onPermissionsLoaded,
  children,
}: ProjectSettingsShellProps) {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, loadingCompanies, setActiveProject } = useManagerContext();
  const [project, setProject] = useState<ProjectItem | null>(null);

  useEffect(() => {
    if (!activeCompany || !projectId) return;
    let cancelled = false;
    Promise.all([
      api.get(`/api/companies/${activeCompany.id}/projects/${projectId}`),
      api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/my-permissions`),
    ])
      .then(([projRes, permRes]) => {
        if (cancelled) return;
        const proj: ProjectItem = projRes.data.data;
        setProject(proj);
        setActiveProject(proj);
        onProjectLoaded?.(proj);
        onPermissionsLoaded?.(permRes.data.data || {});
      })
      .catch(() => {
        if (!cancelled) setProject(null);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompany?.id, projectId]);

  if (loadingCompanies) {
    return <div className="p-8 text-sm text-secondary">Cargando...</div>;
  }

  if (!activeCompany || !projectId) {
    return <div className="p-8 text-sm text-secondary">Proyecto no encontrado.</div>;
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: SlidersHorizontal, to: `/manager/projects/${projectId}/settings/overview` },
    { id: 'teams', label: 'Teams', icon: UsersRound, to: `/manager/projects/${projectId}/settings/teams` },
    { id: 'permissions', label: 'Permissions', icon: Shield, to: `/manager/projects/${projectId}/settings/permissions` },
    { id: 'integrations', label: 'Integrations', icon: GitBranch, to: `/manager/projects/${projectId}/settings/integrations` },
  ] as const;

  return (
    <div className="p-5 sm:p-8 max-w-[1400px] mx-auto space-y-6">
      <nav className="flex flex-wrap items-center gap-2 text-xs text-secondary">
        <Link to="/manager/projects" className="hover:text-primary transition">
          Proyectos
        </Link>
        <span>/</span>
        <Link
          to={`/manager/projects/${projectId}/members`}
          className="hover:text-primary transition"
        >
          {project?.name || '...'}
        </Link>
        <span>/</span>
        <span className="text-secondary">Project Settings</span>
        <span>/</span>
        <span className="text-primary font-medium capitalize">{activeTab}</span>
      </nav>

      {!hideHeader && (
        <>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-primary">{title}</h1>
            <p className="mt-1 text-sm text-secondary">{subtitle}</p>
          </div>

          <div className="flex items-center gap-6 border-b border-border-default overflow-x-auto">
            {tabs.map(({ id, label, icon: Icon, to }) => {
              const active = activeTab === id;
              return (
                <Link
                  key={id}
                  to={to}
                  className={`relative flex items-center gap-2 pb-3 text-xs font-medium whitespace-nowrap transition ${
                    active ? 'text-primary' : 'text-secondary hover:text-primary'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-accent' : 'text-muted'}`} />
                  <span>{label}</span>
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-accent rounded-full" />
                  )}
                </Link>
              );
            })}
          </div>
        </>
      )}

      {children}
    </div>
  );
}
