import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { AccessLevel, AccountType } from '../constants/enums';
import { useAuth } from './AuthContext';

export interface ProjectPermissionsContextValue {
  companyId: string;
  projectId: string;
  roleName: string | null;
  accessLevel: AccessLevel | null;
  permissions: string[];
  loading: boolean;
  hasProjectPermission: (code: string) => boolean;
  refreshPermissions: () => Promise<void>;
}

const ProjectPermissionsContext = createContext<ProjectPermissionsContextValue | null>(null);

export function ProjectPermissionsProvider({
  companyId,
  projectId,
  children,
}: {
  companyId: string;
  projectId: string;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ['project-permissions', user?.id, companyId, projectId];
  const permissionsQuery = useQuery({
    queryKey,
    enabled: Boolean(companyId && projectId && user?.id),
    queryFn: async ({ signal }) => {
      const { data } = await api.get<{
        role_name?: string | null;
        access_level?: AccessLevel | null;
        permissions?: string[];
      }>(
        `/api/companies/${companyId}/projects/${projectId}/my-permissions`,
        { signal }
      );
      return {
        roleName: data.role_name ?? null,
        accessLevel: data.access_level ?? null,
        permissions: data.permissions ?? [],
      };
    },
  });
  const roleName = permissionsQuery.data?.roleName ?? null;
  const accessLevel = permissionsQuery.data?.accessLevel ?? null;
  const permissions = permissionsQuery.data?.permissions ?? [];
  const refreshPermissions = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey });
  }, [queryClient, companyId, projectId, user?.id]);

  const permSet = useMemo(() => new Set(permissions), [permissions]);

  const hasProjectPermission = useCallback(
    (code: string) => {
      if (user?.account_type === AccountType.OWNER || user?.account_type === AccountType.SUPER_ADMIN) {
        return true;
      }
      return permSet.has(code);
    },
    [user?.account_type, permSet]
  );

  return (
    <ProjectPermissionsContext.Provider
      value={{
        companyId,
        projectId,
        roleName,
        accessLevel,
        permissions,
        loading: permissionsQuery.isPending,
        hasProjectPermission,
        refreshPermissions,
      }}
    >
      {children}
    </ProjectPermissionsContext.Provider>
  );
}

export function useOptionalProjectPermissions() {
  return useContext(ProjectPermissionsContext);
}

export function useProjectPermissions() {
  const ctx = useContext(ProjectPermissionsContext);
  if (!ctx) {
    throw new Error('useProjectPermissions debe usarse dentro de ProjectPermissionsProvider');
  }
  return ctx;
}
