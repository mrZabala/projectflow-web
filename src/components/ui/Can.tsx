import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useOptionalProjectPermissions } from '../../context/ProjectPermissionsContext';
import { AccountType } from '../../constants/enums';

interface CanProps {
  permission?: string;
  anyPermissions?: string[];
  accountTypes?: AccountType[];
  children: React.ReactNode;
}

export function Can({ permission, anyPermissions, accountTypes, children }: CanProps) {
  const { user, hasPermission } = useAuth();
  const projectPerms = useOptionalProjectPermissions();

  if (!user) return null;
  if (accountTypes && !accountTypes.includes(user.account_type)) return null;

  const check = (code: string) => {
    if (projectPerms && (code.startsWith('project.') || code.startsWith('workitem.') || code.startsWith('backlog.') || code.startsWith('sprint.') || code.startsWith('board.'))) {
      return projectPerms.hasProjectPermission(code);
    }
    return hasPermission(code);
  };

  if (permission && !check(permission)) return null;
  if (anyPermissions && anyPermissions.length > 0 && !anyPermissions.some(check)) {
    return null;
  }
  return <>{children}</>;
}
