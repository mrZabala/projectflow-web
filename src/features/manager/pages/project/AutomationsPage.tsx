import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Activity, Pencil, Plus, Trash2, Zap } from 'lucide-react';
import { api } from '../../../../api/client';
import { Modal } from '../../../../components/ui/Modal';
import { useConfirm } from '../../../../context/ConfirmContext';
import { useProjectPermissions } from '../../../../context/ProjectPermissionsContext';
import { useManagerContext } from '../../components/ManagerLayout';

type AutomationTrigger =
  | 'CRITICAL_BUG_CREATED'
  | 'STALE_ACTIVE_48H'
  | 'ALL_SUBTASKS_RESOLVED'
  | 'PR_MERGED_TO_DEFAULT';
type AutomationAction =
  | 'ASSIGN_TO_TEAM_LEADER'
  | 'NOTIFY_TEAM_LEADER'
  | 'RESOLVE_PARENT_STORY'
  | 'RESOLVE_WORK_ITEM';

interface AutomationRule {
  id: string;
  name: string;
  trigger_type: AutomationTrigger;
  action_type: AutomationAction;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

const TRIGGERS: { value: AutomationTrigger; label: string; description: string }[] = [
  {
    value: 'CRITICAL_BUG_CREATED',
    label: 'Se crea un bug crítico',
    description: 'Cuando se crea un bug con prioridad crítica.',
  },
  {
    value: 'STALE_ACTIVE_48H',
    label: 'Tarea activa sin cambios por 48 h',
    description: 'Detecta trabajo activo que lleva dos días sin actualizarse.',
  },
  {
    value: 'ALL_SUBTASKS_RESOLVED',
    label: 'Todas las subtareas se resuelven',
    description: 'Se ejecuta cuando el último elemento hijo queda resuelto.',
  },
  {
    value: 'PR_MERGED_TO_DEFAULT',
    label: 'PR mergeado a la rama principal',
    description: 'Se ejecuta al integrar un PR en la rama predeterminada.',
  },
];

const ACTIONS: Record<AutomationTrigger, { value: AutomationAction; label: string }[]> = {
  CRITICAL_BUG_CREATED: [
    { value: 'ASSIGN_TO_TEAM_LEADER', label: 'Asignar al líder del equipo' },
    { value: 'NOTIFY_TEAM_LEADER', label: 'Notificar al líder del equipo' },
  ],
  STALE_ACTIVE_48H: [
    { value: 'ASSIGN_TO_TEAM_LEADER', label: 'Asignar al líder del equipo' },
    { value: 'NOTIFY_TEAM_LEADER', label: 'Notificar al líder del equipo' },
  ],
  ALL_SUBTASKS_RESOLVED: [
    { value: 'RESOLVE_PARENT_STORY', label: 'Resolver la historia padre' },
  ],
  PR_MERGED_TO_DEFAULT: [
    { value: 'RESOLVE_WORK_ITEM', label: 'Resolver el Work Item vinculado' },
  ],
};

const TRIGGER_LABELS = Object.fromEntries(TRIGGERS.map(({ value, label }) => [value, label])) as Record<
  AutomationTrigger,
  string
>;
const ACTION_LABELS = Object.fromEntries(
  Object.values(ACTIONS).flat().map(({ value, label }) => [value, label])
) as Record<AutomationAction, string>;

const EMPTY_FORM = {
  name: '',
  trigger_type: 'CRITICAL_BUG_CREATED' as AutomationTrigger,
  action_type: 'ASSIGN_TO_TEAM_LEADER' as AutomationAction,
};

export function AutomationsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();
  const { hasProjectPermission } = useProjectPermissions();
  const confirm = useConfirm();
  const canEdit = hasProjectPermission('project.edit');
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [runningCheck, setRunningCheck] = useState(false);
  const [editingRule, setEditingRule] = useState<AutomationRule | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadRules = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/automations`
      );
      setRules(data.data || []);
      setError('');
    } catch {
      setError('No se pudieron cargar las reglas de automatización.');
    } finally {
      setLoading(false);
    }
  }, [activeCompany?.id, projectId]);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  function openCreateForm() {
    setEditingRule(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEditForm(rule: AutomationRule) {
    setEditingRule(rule);
    setForm({
      name: rule.name,
      trigger_type: rule.trigger_type,
      action_type: rule.action_type,
    });
    setFormOpen(true);
  }

  async function saveRule(event: FormEvent) {
    event.preventDefault();
    if (!activeCompany || !projectId) return;
    setSaving(true);
    try {
      const endpoint = `/api/companies/${activeCompany.id}/projects/${projectId}/automations`;
      if (editingRule) {
        await api.patch(`${endpoint}/${editingRule.id}`, form);
        toast.success('Automatización actualizada.');
      } else {
        await api.post(endpoint, { ...form, is_enabled: true });
        toast.success('Automatización creada.');
      }
      setFormOpen(false);
      await loadRules();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSaving(false);
    }
  }

  async function toggleRule(rule: AutomationRule) {
    if (!activeCompany || !projectId) return;
    try {
      await api.patch(
        `/api/companies/${activeCompany.id}/projects/${projectId}/automations/${rule.id}`,
        { is_enabled: !rule.is_enabled }
      );
      await loadRules();
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  async function deleteRule(rule: AutomationRule) {
    if (!activeCompany || !projectId) return;
    if (!(await confirm({
      title: 'Eliminar automatización',
      message: `¿Eliminar la regla "${rule.name}"?`,
      confirmLabel: 'Eliminar',
      variant: 'danger',
    }))) return;
    try {
      await api.delete(
        `/api/companies/${activeCompany.id}/projects/${projectId}/automations/${rule.id}`
      );
      toast.success('Automatización eliminada.');
      await loadRules();
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  async function runStaleCheck() {
    if (!activeCompany || !projectId) return;
    setRunningCheck(true);
    try {
      const { data } = await api.post(
        `/api/companies/${activeCompany.id}/projects/${projectId}/automations/check-stale`
      );
      const checked = Number(data.data?.checked ?? 0);
      const notified = Number(data.data?.notified ?? 0);
      toast.success(`Revisión completada: ${checked} revisada(s), ${notified} notificada(s).`);
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setRunningCheck(false);
    }
  }

  if (!projectId || !activeCompany) return null;

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 p-5 sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 flex items-center gap-2 text-xs text-secondary">
            <Zap className="h-3.5 w-3.5 text-accent" />
            {activeProject?.name || 'Proyecto'}
          </p>
          <h1 className="text-2xl font-semibold text-primary">Automatizaciones</h1>
          <p className="mt-1 max-w-2xl text-sm text-secondary">
            Define reglas de proyecto para asignar, notificar o resolver trabajo automáticamente.
          </p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void runStaleCheck()}
              disabled={runningCheck}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-border-default bg-surface px-3 text-xs font-medium text-secondary hover:bg-surface-subtle disabled:opacity-50"
            >
              <Activity className="h-3.5 w-3.5" />
              {runningCheck ? 'Revisando...' : 'Revisar tareas inactivas'}
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3 text-xs font-semibold text-accent-fg hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              Nueva regla
            </button>
          </div>
        )}
      </header>

      {error && (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
          <button type="button" onClick={() => void loadRules()} className="ml-3 underline">
            Reintentar
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
        {loading ? (
          <div className="p-10 text-center text-sm text-secondary">Cargando automatizaciones...</div>
        ) : error ? (
          <div className="p-10 text-center text-sm text-secondary">
            Las reglas no están disponibles hasta que se complete la carga.
          </div>
        ) : rules.length ? (
          <div className="divide-y divide-border-default">
            {rules.map((rule) => (
              <article key={rule.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-[220px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-primary">{rule.name}</h2>
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                      rule.is_enabled
                        ? 'border-success/30 bg-success/10 text-success'
                        : 'border-border-default bg-surface-subtle text-muted'
                    }`}>
                      {rule.is_enabled ? 'Activa' : 'Pausada'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-secondary">
                    <span className="font-medium text-primary">{TRIGGER_LABELS[rule.trigger_type]}</span>
                    <span className="mx-2 text-muted">→</span>
                    {ACTION_LABELS[rule.action_type]}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void toggleRule(rule)}
                      className="rounded-md border border-border-default px-2.5 py-1.5 text-xs text-secondary hover:bg-surface-subtle"
                    >
                      {rule.is_enabled ? 'Pausar' : 'Activar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(rule)}
                      title="Editar"
                      className="rounded-md p-2 text-secondary hover:bg-surface-subtle hover:text-primary"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteRule(rule)}
                      title="Eliminar"
                      className="rounded-md p-2 text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <Zap className="mx-auto h-8 w-8 text-muted" />
            <h2 className="mt-3 text-sm font-semibold text-primary">Todavía no hay reglas</h2>
            <p className="mt-1 text-xs text-secondary">Crea una automatización para este proyecto.</p>
            {canEdit && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-4 inline-flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-xs font-semibold text-accent-fg hover:bg-accent-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Crear primera regla
              </button>
            )}
          </div>
        )}
      </section>

      <Modal
        open={formOpen}
        title={editingRule ? 'Editar automatización' : 'Nueva automatización'}
        subtitle="La combinación de disparador y acción debe ser compatible."
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={saveRule} className="space-y-4">
          <label className="block text-xs font-medium text-secondary">
            Nombre
            <input
              required
              minLength={2}
              maxLength={150}
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
              placeholder="Ej. Avisar al líder por bug crítico"
            />
          </label>
          <label className="block text-xs font-medium text-secondary">
            Disparador
            <select
              value={form.trigger_type}
              onChange={(event) => {
                const trigger = event.target.value as AutomationTrigger;
                setForm((current) => ({
                  ...current,
                  trigger_type: trigger,
                  action_type: ACTIONS[trigger][0].value,
                }));
              }}
              className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
            >
              {TRIGGERS.map((trigger) => (
                <option key={trigger.value} value={trigger.value}>{trigger.label}</option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] text-muted">
              {TRIGGERS.find((trigger) => trigger.value === form.trigger_type)?.description}
            </span>
          </label>
          <label className="block text-xs font-medium text-secondary">
            Acción
            <select
              value={form.action_type}
              onChange={(event) => setForm((current) => ({ ...current, action_type: event.target.value as AutomationAction }))}
              className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
            >
              {ACTIONS[form.trigger_type].map((action) => (
                <option key={action.value} value={action.value}>{action.label}</option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-md border border-border-default px-3 py-2 text-xs text-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rounded-md bg-accent px-3 py-2 text-xs font-semibold text-accent-fg disabled:opacity-50">
              {saving ? 'Guardando...' : editingRule ? 'Guardar cambios' : 'Crear regla'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
