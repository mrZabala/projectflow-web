import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Columns3,
  Folder,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../../../api/client';
import { ProcessTemplate, ProjectMethodology, ProjectVisibility } from '../../../constants/enums';
import { slugify } from '../../../utils/slugify';
import { EmployeeItem, ProjectRoleItem } from '../types';

interface CreateProjectModalProps {
  open: boolean;
  companyId: string;
  companyName?: string;
  companySlug: string;
  onClose: () => void;
  onCreated: () => void;
}

const METHODOLOGIES: {
  value: ProcessTemplate;
  label: string;
  description: string;
  badge?: string;
  icon: React.ElementType;
}[] = [
  {
    value: ProcessTemplate.SCRUM,
    label: 'Scrum',
    description:
      'Incluye ciclos de Sprints, priorización de Backlog, Tablero de sprints y gráficos Burndown.',
    badge: 'Recomendado para desarrollo ágil',
    icon: RefreshCw,
  },
  {
    value: ProcessTemplate.KANBAN,
    label: 'Kanban',
    description:
      'Flujo continuo de trabajo con columnas visuales, límites WIP y entrega incremental.',
    icon: Columns3,
  },
  {
    value: ProcessTemplate.AGILE,
    label: 'Agile',
    description:
      'Planificación iterativa flexible orientada a User Stories, tareas y seguimiento de bugs.',
    icon: Zap,
  },
];

export function CreateProjectModal({
  open,
  companyId,
  companyName,
  companySlug,
  onClose,
  onCreated,
}: CreateProjectModalProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<ProjectVisibility>(ProjectVisibility.PRIVATE);
  const [processTemplate, setProcessTemplate] = useState<ProcessTemplate>(ProcessTemplate.SCRUM);
  const [methodology, setMethodology] = useState<ProjectMethodology>(ProjectMethodology.SCRUM);
  const [methodMenuOpen, setMethodMenuOpen] = useState(false);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [roles, setRoles] = useState<ProjectRoleItem[]>([]);
  const [members, setMembers] = useState<{ user_id: string; role_id: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setSlug('');
    setSlugTouched(false);
    setDescription('');
    setVisibility(ProjectVisibility.PRIVATE);
    setProcessTemplate(ProcessTemplate.SCRUM);
    setMethodology(ProjectMethodology.SCRUM);
    setMethodMenuOpen(false);
    setMembers([]);

    Promise.all([
      api.get(`/api/companies/${companyId}/employees`, { params: { page: 1, limit: 100 } }),
      api.get(`/api/companies/${companyId}/projects/roles`),
    ])
      .then(([empRes, roleRes]) => {
        setEmployees(empRes.data?.data || []);
        setRoles(roleRes.data?.data || []);
      })
      .catch(() => {});
  }, [open, companyId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedMethod =
    METHODOLOGIES.find((m) => m.value === processTemplate) || METHODOLOGIES[0];
  const SelectedMethodIcon = selectedMethod.icon;
  const isSlugValid = slug.length >= 2 && /^[a-z0-9-]+$/.test(slug);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/api/companies/${companyId}/projects`, {
        name: name.trim(),
        slug: slug.trim() || slugify(name),
        description: description.trim() || undefined,
        visibility,
        process_template: processTemplate,
        methodology,
        members,
      });
      toast.success('Proyecto creado correctamente.');
      onClose();
      onCreated();
    } catch {
      // Interceptor muestra el Toast de error
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] max-h-[92vh] flex flex-col rounded-2xl border border-border-default bg-card shadow-xl ring-1 ring-inset ring-border-default/30"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-6 pt-5 pb-4 border-b border-border-default">
          <div className="flex items-start justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent/35 bg-accent/10 text-accent">
              <Folder className="h-5 w-5" />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-transparent p-1.5 text-secondary hover:border-border-default hover:bg-surface-subtle hover:text-primary transition"
              aria-label="Cerrar modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <h2 className="mt-3 text-lg font-semibold tracking-tight text-primary">
            Crear nuevo proyecto
          </h2>
          <p className="mt-1 text-xs text-secondary">
            Configura un espacio de trabajo con tableros ágiles, repositorios y control de acceso.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {/* Name */}
            <div>
              <label
                htmlFor="project-name"
                className="mb-1.5 block text-xs font-medium text-primary"
              >
                Nombre del proyecto <span className="text-accent">*</span>
              </label>
              <div className="flex items-center gap-2.5 rounded-lg border border-border-default bg-inset px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 transition">
                <Briefcase className="h-4 w-4 shrink-0 text-muted" />
                <input
                  id="project-name"
                  type="text"
                  required
                  minLength={2}
                  autoFocus
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="CuadreEnv Core"
                  className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
            </div>

            {/* Slug & URL */}
            <div>
              <label
                htmlFor="project-slug"
                className="mb-1.5 block text-xs font-medium text-primary"
              >
                Slug y URL del proyecto
              </label>
              <div className="flex items-center overflow-hidden rounded-lg border border-border-default bg-inset focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 transition">
                <span className="shrink-0 border-r border-border-default bg-surface-subtle px-3 py-2.5 text-xs text-secondary select-none">
                  projectflow.app/{companySlug}/
                </span>
                <input
                  id="project-slug"
                  type="text"
                  required
                  minLength={2}
                  pattern="[a-z0-9-]+"
                  title="Solo minúsculas, números y guiones"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                  }}
                  placeholder="cuadreenv-core"
                  className="h-10 w-full bg-transparent px-3 text-xs font-mono text-primary placeholder:text-muted focus:outline-none"
                />
                {isSlugValid && (
                  <CheckCircle2 className="mr-3 h-4 w-4 shrink-0 text-secondary" />
                )}
              </div>
              <p className="mt-1 text-[11px] text-muted">
                Identificador único para enlaces y API
              </p>
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="project-desc"
                className="mb-1.5 block text-xs font-medium text-primary"
              >
                Descripción <span className="text-muted font-normal">(opcional)</span>
              </label>
              <textarea
                id="project-desc"
                rows={3}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Sistema central para la gestión, cuadre y conciliación de envíos"
                className="w-full resize-none rounded-lg border border-border-default bg-inset p-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 transition"
              />
            </div>

            {/* Visibility (2 selectable cards) */}
            <div>
              <p className="mb-2 text-xs font-medium text-primary">Visibilidad</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setVisibility(ProjectVisibility.PRIVATE)}
                  className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-left transition ${
                    visibility === ProjectVisibility.PRIVATE
                      ? 'border-accent bg-accent/10 ring-1 ring-accent/40'
                      : 'border-border-default bg-inset hover:border-border-default'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      visibility === ProjectVisibility.PRIVATE
                        ? 'border-accent bg-accent'
                        : 'border-border-default'
                    }`}
                  >
                    {visibility === ProjectVisibility.PRIVATE && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <Lock className="h-3.5 w-3.5 text-accent" />
                      <span>Privado</span>
                    </div>
                    <p className="mt-1 text-[11px] text-secondary leading-snug">
                      Solo miembros invitados de {companyName || 'la empresa'} tienen acceso.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setVisibility(ProjectVisibility.PUBLIC)}
                  className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-left transition ${
                    visibility === ProjectVisibility.PUBLIC
                      ? 'border-accent bg-accent/10 ring-1 ring-accent/40'
                      : 'border-border-default bg-inset hover:border-border-default'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      visibility === ProjectVisibility.PUBLIC
                        ? 'border-accent bg-accent'
                        : 'border-border-default'
                    }`}
                  >
                    {visibility === ProjectVisibility.PUBLIC && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <Globe className="h-3.5 w-3.5 text-secondary" />
                      <span>Público</span>
                    </div>
                    <p className="mt-1 text-[11px] text-secondary leading-snug">
                      Cualquier usuario de la organización puede ver este proyecto.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Agile Methodology rich dropdown */}
            <div className="relative">
              <p className="mb-1.5 text-xs font-medium text-primary">
                Metodología ágil del proyecto
              </p>
              <button
                type="button"
                onClick={() => setMethodMenuOpen((o) => !o)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-border-default bg-inset px-3.5 py-3 text-left hover:border-border-default focus:border-accent focus:outline-none transition"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                    <SelectedMethodIcon className="h-3.5 w-3.5 text-secondary" />
                    <span>{selectedMethod.label}</span>
                  </div>
                  <p className="text-[11px] text-secondary leading-snug">
                    {selectedMethod.description}
                  </p>
                  {selectedMethod.badge && (
                    <span className="inline-flex items-center rounded border border-border-default bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-secondary">
                      {selectedMethod.badge}
                    </span>
                  )}
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-secondary transition-transform ${
                    methodMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {methodMenuOpen && (
                <div className="mt-1.5 rounded-md border border-border-default bg-card p-1.5 shadow-xl space-y-1">
                  {METHODOLOGIES.map((m) => {
                    const Icon = m.icon;
                    const active = m.value === processTemplate;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => {
                          setProcessTemplate(m.value);
                          setMethodology(
                            m.value === ProcessTemplate.KANBAN
                              ? ProjectMethodology.KANBAN
                              : m.value === ProcessTemplate.SCRUM
                                ? ProjectMethodology.SCRUM
                                : ProjectMethodology.SCRUM
                          );
                          setMethodMenuOpen(false);
                        }}
                        className={`flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition ${
                          active
                            ? 'bg-accent/15 text-accent-fg border border-accent/30'
                            : 'text-secondary hover:bg-surface-subtle border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <Icon className="h-3.5 w-3.5" />
                          <span>{m.label}</span>
                        </div>
                        <p className="text-[11px] text-secondary">{m.description}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-primary">Modo de trabajo</label>
              <select
                value={methodology}
                onChange={(e) => {
                  const value = e.target.value as ProjectMethodology;
                  setMethodology(value);
                  if (value === ProjectMethodology.KANBAN) setProcessTemplate(ProcessTemplate.KANBAN);
                  if (value !== ProjectMethodology.KANBAN) setProcessTemplate(ProcessTemplate.SCRUM);
                }}
                className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary"
              >
                <option value={ProjectMethodology.SCRUM}>Scrum</option>
                <option value={ProjectMethodology.KANBAN}>Kanban</option>
                <option value={ProjectMethodology.SIMPLE}>Tareas simples</option>
                <option value={ProjectMethodology.HYBRID}>Híbrido</option>
              </select>
            </div>

            {/* Initial Team (optional, role mandatory per member) */}
            {employees.length > 0 && roles.length > 0 && (
              <div className="space-y-2.5 border-t border-border-default pt-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                    <Users className="h-3.5 w-3.5 text-secondary" />
                    <span>
                      Equipo inicial <span className="text-muted font-normal">(opcional)</span>
                    </span>
                  </div>
                  {members.length < employees.length && (
                    <button
                      type="button"
                      onClick={() => {
                        const used = new Set(members.map((m) => m.user_id));
                        const nextEmp = employees.find((e) => !used.has(e.id));
                        const defaultRole =
                          roles.find((r) => r.name.toLowerCase() === 'contributor') || roles[0];
                        if (nextEmp && defaultRole) {
                          setMembers((prev) => [
                            ...prev,
                            { user_id: nextEmp.id, role_id: defaultRole.id },
                          ]);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Agregar miembro</span>
                    </button>
                  )}
                </div>

                {members.length === 0 ? (
                  <p className="text-[11px] text-muted">
                    Asigna empleados existentes de la empresa con su rol obligatorio en este proyecto.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {members.map((row, idx) => (
                      <div key={idx} className="grid grid-cols-[1fr_140px_auto] gap-2 items-center">
                        <select
                          required
                          value={row.user_id}
                          onChange={(e) =>
                            setMembers((prev) =>
                              prev.map((m, i) => (i === idx ? { ...m, user_id: e.target.value } : m))
                            )
                          }
                          className="h-9 rounded-lg border border-border-default bg-inset px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
                        >
                          {employees.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.full_name} ({e.email})
                            </option>
                          ))}
                        </select>
                        <select
                          required
                          value={row.role_id}
                          onChange={(e) =>
                            setMembers((prev) =>
                              prev.map((m, i) => (i === idx ? { ...m, role_id: e.target.value } : m))
                            )
                          }
                          className="h-9 rounded-lg border border-border-default bg-inset px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
                        >
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setMembers((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-lg p-2 text-secondary hover:bg-danger/10 hover:text-danger transition"
                          aria-label="Quitar miembro"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 flex items-center justify-between gap-3 border-t border-border-default bg-surface-subtle px-6 py-4 rounded-b-2xl">
            <span className="hidden sm:inline text-[11px] text-muted">Esc para cancelar</span>
            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-border-default bg-surface-subtle px-4 text-xs font-medium text-primary hover:bg-surface-subtle transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-50"
              >
                <span>{submitting ? 'Creando...' : 'Crear proyecto'}</span>
                {!submitting && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
