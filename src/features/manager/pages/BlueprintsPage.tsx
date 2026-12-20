import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, CopyPlus, Layers3, Plus, Rocket, Trash2 } from 'lucide-react';
import { api } from '../../../api/client';
import { Can } from '../../../components/ui/Can';
import { Modal } from '../../../components/ui/Modal';
import { useConfirm } from '../../../context/ConfirmContext';
import { useManagerContext } from '../components/ManagerLayout';

interface Blueprint {
  id: string;
  name: string;
  description: string | null;
  methodology: string | null;
  created_at: string;
}

interface ProjectOption {
  id: string;
  name: string;
  slug: string;
}

type ModalMode = 'create' | 'instantiate';

function toProjectKey(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
}

export function BlueprintsPage() {
  const { activeCompany } = useManagerContext();
  const confirm = useConfirm();
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modalMode, setModalMode] = useState<ModalMode>('create');
  const [selectedBlueprint, setSelectedBlueprint] = useState<Blueprint | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sourceProjectId, setSourceProjectId] = useState('');
  const [form, setForm] = useState({
    name: '',
    description: '',
    key: '',
    visibility: 'PRIVATE' as 'PRIVATE' | 'PUBLIC',
  });

  const loadData = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const [blueprintResponse, projectResponse] = await Promise.all([
        api.get(`/api/companies/${activeCompany.id}/blueprints`),
        api.get(`/api/companies/${activeCompany.id}/projects`, { params: { page: 1, limit: 100 } }),
      ]);
      setBlueprints(blueprintResponse.data.data || []);
      setProjects(projectResponse.data.data || []);
      setError('');
    } catch {
      setError('No se pudieron cargar las plantillas o los proyectos de la organización.');
    } finally {
      setLoading(false);
    }
  }, [activeCompany?.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreate() {
    setSelectedBlueprint(null);
    setSourceProjectId('');
    setForm({ name: '', description: '', key: '', visibility: 'PRIVATE' });
    setModalMode('create');
    setModalOpen(true);
  }

  function openInstantiate(blueprint: Blueprint) {
    setSelectedBlueprint(blueprint);
    setForm({
      name: '',
      description: (blueprint.description || '').slice(0, 500),
      key: '',
      visibility: 'PRIVATE',
    });
    setModalMode('instantiate');
    setModalOpen(true);
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    if (!activeCompany) return;
    setSaving(true);
    try {
      if (modalMode === 'create') {
        if (!sourceProjectId) {
          toast.error('Selecciona el proyecto del que se creará la plantilla.');
          return;
        }
        await api.post(
          `/api/companies/${activeCompany.id}/blueprints/from-project/${sourceProjectId}`,
          { name: form.name, description: form.description }
        );
        toast.success('Plantilla creada desde el proyecto.');
      } else if (selectedBlueprint) {
        await api.post(
          `/api/companies/${activeCompany.id}/blueprints/${selectedBlueprint.id}/instantiate`,
          {
            name: form.name,
            key: form.key,
            description: form.description,
            visibility: form.visibility,
          }
        );
        toast.success('Proyecto creado desde la plantilla.');
      }
      setModalOpen(false);
      await loadData();
    } catch {
      // The API interceptor displays validation and request errors.
    } finally {
      setSaving(false);
    }
  }

  async function deleteBlueprint(blueprint: Blueprint) {
    if (!activeCompany) return;
    if (
      !(await confirm({
        title: 'Eliminar plantilla',
        message: `¿Eliminar la plantilla "${blueprint.name}"? Esta acción no se puede deshacer.`,
        confirmLabel: 'Eliminar',
      }))
    ) return;
    try {
      await api.delete(`/api/companies/${activeCompany.id}/blueprints/${blueprint.id}`);
      toast.success('Plantilla eliminada.');
      await loadData();
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  if (!activeCompany) return null;

  const modalTitle = modalMode === 'create' ? 'Crear plantilla desde un proyecto' : 'Crear proyecto desde plantilla';

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 p-5 sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/manager/projects" className="mb-3 inline-flex items-center gap-1.5 text-xs text-secondary hover:text-primary">
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a proyectos
          </Link>
          <p className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-secondary">
            <Layers3 className="h-3.5 w-3.5 text-accent" />
            {activeCompany.name}
          </p>
          <h1 className="text-2xl font-semibold text-primary">Plantillas de proyecto</h1>
          <p className="mt-1 max-w-2xl text-sm text-secondary">
            Guarda la estructura de un proyecto como plantilla y reutilízala para crear proyectos nuevos.
          </p>
        </div>
        <Can permission="project.create">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3 text-xs font-semibold text-accent-fg hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" />
            Crear plantilla
          </button>
        </Can>
      </header>

      {error && (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
          <button type="button" onClick={() => void loadData()} className="ml-3 underline">Reintentar</button>
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
        {loading ? (
          <div className="p-10 text-center text-sm text-secondary">Cargando plantillas...</div>
        ) : error ? (
          <div className="p-10 text-center text-sm text-secondary">
            Las plantillas no están disponibles hasta que se complete la carga.
          </div>
        ) : blueprints.length ? (
          <div className="divide-y divide-border-default">
            {blueprints.map((blueprint) => (
              <article key={blueprint.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-[220px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-primary">{blueprint.name}</h2>
                    {blueprint.methodology && (
                      <span className="rounded border border-border-default bg-surface-subtle px-1.5 py-0.5 text-[10px] text-secondary">
                        {blueprint.methodology}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-secondary">
                    {blueprint.description || 'Sin descripción'}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    Creada {new Date(blueprint.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Can permission="project.create">
                    <button
                      type="button"
                      onClick={() => openInstantiate(blueprint)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border-default px-2.5 py-1.5 text-xs font-medium text-secondary hover:bg-surface-subtle hover:text-primary"
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      Usar plantilla
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteBlueprint(blueprint)}
                      title="Eliminar plantilla"
                      className="rounded-md p-2 text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </Can>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <CopyPlus className="mx-auto h-8 w-8 text-muted" />
            <h2 className="mt-3 text-sm font-semibold text-primary">Aún no hay plantillas</h2>
            <p className="mt-1 text-xs text-secondary">
              Crea una plantilla a partir de un proyecto existente para volver a usar su estructura.
            </p>
          </div>
        )}
      </section>

      <Modal open={modalOpen} title={modalTitle} onClose={() => setModalOpen(false)}>
        <form onSubmit={submitForm} className="space-y-4">
          {modalMode === 'create' ? (
            <label className="block text-xs font-medium text-secondary">
              Proyecto de origen
              <select
                required
                value={sourceProjectId}
                onChange={(event) => setSourceProjectId(event.target.value)}
                className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
              >
                <option value="">Selecciona un proyecto...</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
              {!projects.length && <span className="mt-1 block text-[11px] text-muted">No hay proyectos disponibles.</span>}
            </label>
          ) : (
            <>
              <p className="rounded-md border border-border-default bg-surface-subtle px-3 py-2 text-xs text-secondary">
                Se copiarán los Area Paths, elementos activos del backlog y páginas de Wiki de «{selectedBlueprint?.name}».
              </p>
              <label className="block text-xs font-medium text-secondary">
                Nombre del proyecto
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  value={form.name}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    name: event.target.value,
                    key: toProjectKey(event.target.value),
                  }))}
                  className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
                />
              </label>
              <label className="block text-xs font-medium text-secondary">
                Identificador del proyecto
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  pattern="[a-z0-9-]+"
                  value={form.key}
                  onChange={(event) => setForm((current) => ({ ...current, key: event.target.value }))}
                  className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 font-mono text-sm text-primary"
                />
              </label>
              <label className="block text-xs font-medium text-secondary">
                Visibilidad
                <select
                  value={form.visibility}
                  onChange={(event) => setForm((current) => ({ ...current, visibility: event.target.value as 'PRIVATE' | 'PUBLIC' }))}
                  className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
                >
                  <option value="PRIVATE">Privado</option>
                  <option value="PUBLIC">Público</option>
                </select>
              </label>
            </>
          )}
          <label className="block text-xs font-medium text-secondary">
            {modalMode === 'create' ? 'Nombre de la plantilla' : 'Descripción del proyecto'}
            <input
              required={modalMode === 'create'}
              minLength={modalMode === 'create' ? 2 : undefined}
              maxLength={modalMode === 'create' ? 150 : 500}
              value={modalMode === 'create' ? form.name : form.description}
              onChange={(event) => {
                const value = event.target.value;
                setForm((current) => modalMode === 'create'
                  ? { ...current, name: value }
                  : { ...current, description: value });
              }}
              className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
            />
          </label>
          {modalMode === 'create' && (
            <label className="block text-xs font-medium text-secondary">
              Descripción (opcional)
              <textarea
                maxLength={1000}
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                rows={3}
                className="mt-1.5 w-full resize-y rounded-md border border-border-default bg-surface px-3 py-2 text-sm text-primary"
              />
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-border-default px-3 py-2 text-xs text-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={saving || (modalMode === 'create' && projects.length === 0)} className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-xs font-semibold text-accent-fg disabled:opacity-50">
              {modalMode === 'create' ? <Plus className="h-3.5 w-3.5" /> : <Rocket className="h-3.5 w-3.5" />}
              {saving ? 'Guardando...' : modalMode === 'create' ? 'Crear plantilla' : 'Crear proyecto'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
