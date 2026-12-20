import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Info, X } from 'lucide-react';
import { api } from '../../../api/client';
import { EmployeeItem, ProjectRoleItem } from '../types';

interface AddProjectMemberDrawerProps {
  open: boolean;
  companyId: string;
  projectId: string;
  projectName: string;
  existingMemberIds: string[];
  roles: ProjectRoleItem[];
  onClose: () => void;
  onAdded: () => void;
}

export function AddProjectMemberDrawer({
  open,
  companyId,
  projectId,
  projectName,
  existingMemberIds,
  roles,
  onClose,
  onAdded,
}: AddProjectMemberDrawerProps) {
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api
      .get(`/api/companies/${companyId}/employees`, { params: { page: 1, limit: 100 } })
      .then(({ data }) => {
        const all: EmployeeItem[] = data.data || [];
        const existingSet = new Set(existingMemberIds);
        const available = all.filter((e) => !existingSet.has(e.id));
        setEmployees(available);
        setSelectedUserId(available[0]?.id || '');
      })
      .finally(() => setLoading(false));

    const defaultRole =
      roles.find((r) => r.name.toLowerCase() === 'contributor') || roles[0];
    setSelectedRoleId(defaultRole?.id || '');
  }, [open, companyId, existingMemberIds, roles]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId || !selectedRoleId) return;
    setSubmitting(true);
    try {
      await api.post(`/api/companies/${companyId}/projects/${projectId}/members`, {
        user_id: selectedUserId,
        role_id: selectedRoleId,
      });
      toast.success('Empleado asignado al proyecto correctamente.');
      onClose();
      onAdded();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-[400px] flex-col border-l border-border-default bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border-default px-6 py-5">
          <div>
            <h2 className="text-base font-semibold text-primary">Agregar empleado al proyecto</h2>
            <p className="mt-1 text-xs text-secondary">
              Asigna un empleado existente de la empresa a {projectName}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-secondary hover:bg-surface-subtle hover:text-primary transition"
            aria-label="Cerrar panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col justify-between overflow-y-auto">
          <div className="space-y-5 p-6">
            <div>
              <label
                htmlFor="member-employee"
                className="mb-1.5 block text-xs font-medium text-primary"
              >
                Seleccionar empleado
              </label>
              {loading ? (
                <div className="h-10 rounded-lg border border-border-default bg-canvas px-3 flex items-center text-xs text-muted">
                  Cargando empleados...
                </div>
              ) : employees.length === 0 ? (
                <div className="rounded-lg border border-border-default bg-canvas p-3 text-xs text-secondary">
                  No hay empleados disponibles para asignar. Todos ya son miembros o aún no has creado empleados en la empresa.
                </div>
              ) : (
                <select
                  id="member-employee"
                  required
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} — {emp.email}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label
                htmlFor="member-role"
                className="mb-1.5 block text-xs font-medium text-primary"
              >
                Rol en este proyecto
              </label>
              <select
                id="member-role"
                required
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Info note */}
            <div className="flex items-start gap-2.5 rounded-lg border border-accent/30 bg-accent/10 p-3.5 text-xs text-accent/90 leading-relaxed">
              <Info className="h-4 w-4 shrink-0 text-accent mt-0.5" />
              <p>
                El nivel de acceso global (Basic/Stakeholder) sigue aplicando como límite para las capacidades en el proyecto.
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-border-default px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || employees.length === 0 || !selectedUserId || !selectedRoleId}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Asignando...' : 'Asignar al proyecto'}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
