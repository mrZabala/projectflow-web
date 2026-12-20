import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Eye, EyeOff, Lock, Plus, Trash2, User } from 'lucide-react';
import { api } from '../../../api/client';
import { Modal } from '../../../components/ui/Modal';
import { AccessLevel, UserStatus } from '../../../constants/enums';
import { EmployeeItem, ProjectItem, ProjectRoleItem } from '../types';

interface CreateEmployeeModalProps {
  open: boolean;
  companyId: string;
  emailDomain: string;
  editingEmployee?: EmployeeItem | null;
  onClose: () => void;
  onSaved: () => void;
}

interface InitialAssignment {
  project_id: string;
  role_id: string;
}

export function CreateEmployeeModal({
  open,
  companyId,
  emailDomain,
  editingEmployee = null,
  onClose,
  onSaved,
}: CreateEmployeeModalProps) {
  const [fullName, setFullName] = useState('');
  const [emailUser, setEmailUser] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [accessLevel, setAccessLevel] = useState<AccessLevel>(AccessLevel.BASIC);
  const [status, setStatus] = useState<UserStatus>(UserStatus.ACTIVE);
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [resetPassword, setResetPassword] = useState(false);
  const [assignments, setAssignments] = useState<InitialAssignment[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [roles, setRoles] = useState<ProjectRoleItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingEmployee) {
      setFullName(editingEmployee.full_name);
      setEmailUser(editingEmployee.email.split('@')[0] || '');
      setPassword('');
      setAccessLevel(editingEmployee.access_level);
      setStatus(editingEmployee.status);
      setPhone(editingEmployee.phone || '');
      setJobTitle(editingEmployee.job_title || '');
      setResetPassword(false);
      Promise.all([
        api.get(`/api/companies/${companyId}/projects`, { params: { page: 1, limit: 100 } }),
        api.get(`/api/companies/${companyId}/projects/roles`),
      ])
        .then(([projRes, roleRes]) => {
          setProjects(projRes.data?.data || []);
          setRoles(roleRes.data?.data || []);
          setAssignments(
            (editingEmployee.projects || []).map((project) => ({
              project_id: project.id,
              role_id:
                roleRes.data?.data?.find(
                  (role: ProjectRoleItem) =>
                    role.name.toLowerCase() === project.role_name.toLowerCase()
                )?.id || '',
            })).filter((assignment: InitialAssignment) => assignment.role_id)
          );
        })
        .catch(() => {});
    } else {
      setFullName('');
      setEmailUser('');
      setPassword('');
      setShowPassword(false);
      setAccessLevel(AccessLevel.BASIC);
      setAssignments([]);

      Promise.all([
        api.get(`/api/companies/${companyId}/projects`, { params: { page: 1, limit: 100 } }),
        api.get(`/api/companies/${companyId}/projects/roles`),
      ])
        .then(([projRes, roleRes]) => {
          setProjects(projRes.data?.data || []);
          setRoles(roleRes.data?.data || []);
        })
        .catch(() => {});
    }
  }, [open, editingEmployee, companyId]);

  function addAssignmentRow() {
    const used = new Set(assignments.map((a) => a.project_id));
    const availableProject = projects.find((p) => !used.has(p.id));
    const defaultRole =
      roles.find((r) => r.name.toLowerCase() === 'developer') ||
      roles.find((r) => r.name.toLowerCase() === 'contributor') ||
      roles[0];
    if (!availableProject || !defaultRole) return;
    setAssignments((prev) => [
      ...prev,
      { project_id: availableProject.id, role_id: defaultRole.id },
    ]);
  }

  function updateAssignment(index: number, patch: Partial<InitialAssignment>) {
    setAssignments((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  }

  function removeAssignment(index: number) {
    setAssignments((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingEmployee) {
        await api.patch(`/api/companies/${companyId}/employees/${editingEmployee.id}`, {
          full_name: fullName.trim(),
          email: `${emailUser.trim().toLowerCase()}@${emailDomain.toLowerCase()}`,
          access_level: accessLevel,
          status,
          phone: phone.trim() || null,
          job_title: jobTitle.trim() || null,
          reset_password: resetPassword,
          project_ids: assignments,
        });
        toast.success('Empleado actualizado correctamente.');
      } else {
        const cleanUser = emailUser.trim().toLowerCase().replace(/@.*$/, '');
        await api.post(`/api/companies/${companyId}/employees`, {
          full_name: fullName.trim(),
          email: `${cleanUser}@${emailDomain.toLowerCase()}`,
          password,
          access_level: accessLevel,
          project_ids: assignments,
        });
        toast.success('Empleado creado correctamente.');
      }
      onClose();
      onSaved();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={editingEmployee ? 'Editar Empleado' : 'Nuevo Empleado'}
      subtitle={
        editingEmployee
          ? editingEmployee.email
          : `Se creará con correo institucional @${emailDomain}`
      }
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Full name */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-primary">
            Nombre completo
          </label>
          <div className="flex items-center gap-2.5 rounded-lg border border-border-default bg-canvas px-3 focus-within:border-accent transition">
            <User className="h-4 w-4 shrink-0 text-secondary" />
            <input
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="María Pérez"
              className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
            />
          </div>
        </div>

        {/* Institutional email with fixed domain suffix */}
        {(
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">
              Usuario / Correo institucional
            </label>
            <div className="flex items-center overflow-hidden rounded-lg border border-border-default bg-canvas focus-within:border-accent transition">
              <input
                required
                minLength={2}
                pattern="[a-zA-Z0-9._-]+"
                title="Solo letras, números, puntos, guiones o guion bajo"
                value={emailUser}
                onChange={(e) =>
                  setEmailUser(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))
                }
                placeholder="maria.perez"
                className="h-10 w-full bg-transparent px-3 text-sm text-primary placeholder:text-muted focus:outline-none"
              />
              <span className="shrink-0 border-l border-border-default bg-surface px-3 py-2.5 text-xs text-secondary select-none">
                @{emailDomain}
              </span>
            </div>
          </div>
        )}

        {/* Temporary password */}
        {!editingEmployee && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">
              Contraseña temporal <span className="text-muted font-normal">(mín. 8 caracteres)</span>
            </label>
            <div className="flex items-center gap-2.5 rounded-lg border border-border-default bg-canvas px-3 focus-within:border-accent transition">
              <Lock className="h-4 w-4 shrink-0 text-secondary" />
              <input
                required
                type={showPassword ? 'text' : 'password'}
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="text-secondary hover:text-primary transition"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}

        {/* Global access level */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-primary">
            Nivel de acceso global
          </label>
          <select
            value={accessLevel}
            onChange={(e) => setAccessLevel(e.target.value as AccessLevel)}
            className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
          >
            <option value={AccessLevel.BASIC}>Basic — Acceso completo según rol del proyecto</option>
            <option value={AccessLevel.STAKEHOLDER}>Stakeholder — Acceso limitado (lectura / seguimiento)</option>
          </select>
        </div>

        {editingEmployee && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-primary">Estado</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as UserStatus)}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary"
              >
                <option value={UserStatus.ACTIVE}>Activo</option>
                <option value={UserStatus.DISABLED}>Desactivado</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-primary">Cargo</label>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-primary">Teléfono</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary"
              />
            </div>
            <label className="sm:col-span-2 flex items-center gap-2 text-xs text-secondary">
              <input
                type="checkbox"
                checked={resetPassword}
                onChange={(e) => setResetPassword(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              Solicitar cambio de contraseña al próximo inicio de sesión
            </label>
          </div>
        )}

        {/* Optional initial project assignments */}
        {projects.length > 0 && roles.length > 0 && (
          <div className="space-y-2.5 border-t border-border-default pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-primary">
                Proyectos iniciales <span className="text-muted font-normal">(opcional)</span>
              </span>
              {assignments.length < projects.length && (
                <button
                  type="button"
                  onClick={addAssignmentRow}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Asignar proyecto</span>
                </button>
              )}
            </div>

            {assignments.length === 0 ? (
              <p className="text-[11px] text-muted">
                Puedes asignarlo a proyectos ahora o hacerlo más tarde desde cada proyecto.
              </p>
            ) : (
              <div className="space-y-2">
                {assignments.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_150px_auto] gap-2 items-center">
                    <select
                      value={row.project_id}
                      onChange={(e) => updateAssignment(idx, { project_id: e.target.value })}
                      className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={row.role_id}
                      onChange={(e) => updateAssignment(idx, { role_id: e.target.value })}
                      className="h-9 rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeAssignment(idx)}
                      className="rounded-lg p-2 text-secondary hover:bg-danger/10 hover:text-danger transition"
                      aria-label="Quitar proyecto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-default">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
          >
            {submitting
              ? 'Guardando...'
              : editingEmployee
                ? 'Guardar cambios'
                : 'Crear empleado'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
