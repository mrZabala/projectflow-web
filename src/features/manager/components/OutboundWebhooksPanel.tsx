import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Pencil, Plus, Send, Trash2, Webhook } from 'lucide-react';
import { api } from '../../../api/client';
import { Modal } from '../../../components/ui/Modal';
import { useConfirm } from '../../../context/ConfirmContext';
import { useProjectPermissions } from '../../../context/ProjectPermissionsContext';

type OutboundProvider = 'SLACK' | 'DISCORD' | 'TEAMS' | 'GENERIC';
type OutboundEvent =
  | 'CRITICAL_BLOCKER'
  | 'PR_MERGED'
  | 'CEREMONY_STARTED'
  | 'SPRINT_AT_RISK'
  | 'BLOCKER_NUDGE';

interface OutboundWebhook {
  id: string;
  project_id: string | null;
  name: string;
  provider: OutboundProvider;
  events: OutboundEvent[];
  is_enabled: boolean;
  target_host: string | null;
  has_target_url: boolean;
  created_at: string;
}

interface OutboundWebhookDraft {
  name: string;
  provider: OutboundProvider;
  target_url: string;
  events: OutboundEvent[];
}

const EVENT_OPTIONS: { value: OutboundEvent; label: string }[] = [
  { value: 'CRITICAL_BLOCKER', label: 'Bloqueo crítico' },
  { value: 'PR_MERGED', label: 'Pull Request integrado' },
  { value: 'CEREMONY_STARTED', label: 'Ceremonia iniciada' },
  { value: 'SPRINT_AT_RISK', label: 'Sprint en riesgo' },
  { value: 'BLOCKER_NUDGE', label: 'Toque de bloqueo' },
];

const PROVIDER_LABELS: Record<OutboundProvider, string> = {
  SLACK: 'Slack',
  DISCORD: 'Discord',
  TEAMS: 'Microsoft Teams',
  GENERIC: 'Webhook genérico',
};

const INITIAL_DRAFT: OutboundWebhookDraft = {
  name: '',
  provider: 'GENERIC',
  target_url: '',
  events: ['CRITICAL_BLOCKER', 'PR_MERGED', 'CEREMONY_STARTED', 'SPRINT_AT_RISK', 'BLOCKER_NUDGE'],
};

export function OutboundWebhooksPanel({
  companyId,
  projectId,
}: {
  companyId: string;
  projectId: string;
}) {
  const { hasProjectPermission } = useProjectPermissions();
  const confirm = useConfirm();
  const canEdit = hasProjectPermission('project.edit');
  const [webhooks, setWebhooks] = useState<OutboundWebhook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<OutboundWebhook | null>(null);
  const [draft, setDraft] = useState<OutboundWebhookDraft>(INITIAL_DRAFT);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  const endpoint = `/api/companies/${companyId}/outbound-webhooks`;
  const loadWebhooks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(endpoint, { params: { project_id: projectId } });
      setWebhooks((data.data || []).filter((webhook: OutboundWebhook) => webhook.project_id === projectId));
      setError('');
    } catch {
      setError('No se pudieron cargar los webhooks salientes.');
    } finally {
      setLoading(false);
    }
  }, [endpoint, projectId]);

  useEffect(() => {
    void loadWebhooks();
  }, [loadWebhooks]);

  function openCreate() {
    setEditingWebhook(null);
    setDraft(INITIAL_DRAFT);
    setModalOpen(true);
  }

  function openEdit(webhook: OutboundWebhook) {
    setEditingWebhook(webhook);
    setDraft({
      name: webhook.name,
      provider: webhook.provider,
      target_url: '',
      events: webhook.events,
    });
    setModalOpen(true);
  }

  function toggleEvent(event: OutboundEvent) {
    setDraft((current) => ({
      ...current,
      events: current.events.includes(event)
        ? current.events.filter((selected) => selected !== event)
        : [...current.events, event],
    }));
  }

  async function saveWebhook(event: FormEvent) {
    event.preventDefault();
    if (!draft.events.length) {
      toast.error('Selecciona al menos un evento.');
      return;
    }
    setSaving(true);
    try {
      if (editingWebhook) {
        const payload: Partial<OutboundWebhookDraft> = {
          name: draft.name,
          provider: draft.provider,
          events: draft.events,
        };
        if (draft.target_url.trim()) payload.target_url = draft.target_url.trim();
        await api.patch(`${endpoint}/${editingWebhook.id}`, payload);
        toast.success('Webhook actualizado.');
      } else {
        await api.post(endpoint, {
          ...draft,
          target_url: draft.target_url.trim(),
          project_id: projectId,
          is_enabled: true,
        });
        toast.success('Webhook creado.');
      }
      setModalOpen(false);
      await loadWebhooks();
    } catch {
      // The API interceptor displays validation and request errors.
    } finally {
      setSaving(false);
    }
  }

  async function toggleWebhook(webhook: OutboundWebhook) {
    try {
      await api.patch(`${endpoint}/${webhook.id}`, { is_enabled: !webhook.is_enabled });
      await loadWebhooks();
    } catch {
      // The API interceptor displays the request error.
    }
  }

  async function testWebhook(webhook: OutboundWebhook) {
    setTestingId(webhook.id);
    try {
      await api.post(`${endpoint}/${webhook.id}/test`);
      toast.success('La prueba se envió correctamente.');
    } catch {
      // The API interceptor displays the delivery error.
    } finally {
      setTestingId(null);
    }
  }

  async function deleteWebhook(webhook: OutboundWebhook) {
    if (
      !(await confirm({
        title: 'Eliminar webhook',
        message: `¿Eliminar la integración "${webhook.name}"?`,
        confirmLabel: 'Eliminar',
      }))
    ) return;
    try {
      await api.delete(`${endpoint}/${webhook.id}`);
      toast.success('Webhook eliminado.');
      await loadWebhooks();
    } catch {
      // The API interceptor displays the request error.
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Webhook className="h-4 w-4 text-accent" />
            Webhooks salientes
          </h2>
          <p className="mt-1 text-xs text-secondary">
            Envía eventos del proyecto a Slack, Teams, Discord u otro endpoint compatible.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-semibold text-accent-fg hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Añadir webhook
          </button>
        )}
      </header>

      {error && (
        <div role="alert" className="border-b border-danger/20 bg-danger/10 px-5 py-3 text-xs text-danger">
          {error}
          <button type="button" onClick={() => void loadWebhooks()} className="ml-2 underline">Reintentar</button>
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-secondary">Cargando webhooks...</div>
      ) : error ? (
        <div className="p-8 text-center text-xs text-secondary">
          Los webhooks no están disponibles hasta que se complete la carga.
        </div>
      ) : webhooks.length ? (
        <div className="divide-y divide-border-subtle">
          {webhooks.map((webhook) => (
            <article key={webhook.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-[220px] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-primary">{webhook.name}</h3>
                  <span className="rounded border border-border-default bg-surface-subtle px-1.5 py-0.5 text-[10px] text-secondary">
                    {PROVIDER_LABELS[webhook.provider]}
                  </span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                    webhook.is_enabled
                      ? 'border-success/30 bg-success/10 text-success'
                      : 'border-border-default bg-surface-subtle text-muted'
                  }`}>
                    {webhook.is_enabled ? 'Activo' : 'Pausado'}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs text-secondary">
                  {webhook.target_host || (webhook.has_target_url ? 'Destino configurado' : 'Sin destino')}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {webhook.events.map((event) => (
                    <span key={event} className="rounded bg-canvas px-1.5 py-0.5 text-[10px] text-secondary">
                      {EVENT_OPTIONS.find((option) => option.value === event)?.label || event}
                    </span>
                  ))}
                </div>
              </div>
              {canEdit && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void testWebhook(webhook)}
                    disabled={testingId === webhook.id || !webhook.is_enabled}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border-default px-2.5 py-1.5 text-xs text-secondary hover:bg-surface-subtle disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {testingId === webhook.id ? 'Enviando...' : 'Probar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleWebhook(webhook)}
                    className="rounded-md border border-border-default px-2.5 py-1.5 text-xs text-secondary hover:bg-surface-subtle"
                  >
                    {webhook.is_enabled ? 'Pausar' : 'Activar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(webhook)}
                    title="Editar"
                    className="rounded-md p-2 text-secondary hover:bg-surface-subtle hover:text-primary"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteWebhook(webhook)}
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
        <div className="px-6 py-10 text-center">
          <Webhook className="mx-auto h-7 w-7 text-muted" />
          <p className="mt-2 text-sm font-medium text-primary">No hay webhooks para este proyecto</p>
          <p className="mt-1 text-xs text-secondary">Añade una URL de destino para recibir los eventos seleccionados.</p>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingWebhook ? 'Editar webhook saliente' : 'Añadir webhook saliente'}
        subtitle="La URL se valida y cifra en el servidor; nunca se muestra completa después de guardarla."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={saveWebhook} className="space-y-4">
          <label className="block text-xs font-medium text-secondary">
            Nombre
            <input
              required
              minLength={2}
              maxLength={120}
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
            />
          </label>
          <label className="block text-xs font-medium text-secondary">
            Tipo de integración
            <select
              value={draft.provider}
              onChange={(event) => setDraft((current) => ({ ...current, provider: event.target.value as OutboundProvider }))}
              className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
            >
              {Object.entries(PROVIDER_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-secondary">
            URL de destino {editingWebhook && <span className="font-normal text-muted">(opcional al editar)</span>}
            <input
              type="url"
              required={!editingWebhook}
              maxLength={500}
              value={draft.target_url}
              onChange={(event) => setDraft((current) => ({ ...current, target_url: event.target.value }))}
              className="mt-1.5 h-9 w-full rounded-md border border-border-default bg-surface px-3 text-sm text-primary"
              placeholder={editingWebhook ? 'Deja vacío para conservar la URL actual' : 'https://...'}
            />
          </label>
          <fieldset>
            <legend className="mb-2 text-xs font-medium text-secondary">Eventos a enviar</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {EVENT_OPTIONS.map((event) => (
                <label key={event.value} className="flex items-center gap-2 rounded-md border border-border-default bg-surface px-3 py-2 text-xs text-primary">
                  <input
                    type="checkbox"
                    checked={draft.events.includes(event.value)}
                    onChange={() => toggleEvent(event.value)}
                    className="h-4 w-4 accent-accent"
                  />
                  {event.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-border-default px-3 py-2 text-xs text-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={saving || !draft.events.length} className="rounded-md bg-accent px-3 py-2 text-xs font-semibold text-accent-fg disabled:opacity-50">
              {saving ? 'Guardando...' : editingWebhook ? 'Guardar cambios' : 'Crear webhook'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
