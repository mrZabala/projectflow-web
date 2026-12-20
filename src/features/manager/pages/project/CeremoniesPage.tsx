import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CalendarDays, CheckCircle2, Clock3, Play, Plus, Trash2 } from 'lucide-react';
import { api } from '../../../../api/client';
import { useManagerContext } from '../../components/ManagerLayout';
import { Modal } from '../../../../components/ui/Modal';
import { Can } from '../../../../components/ui/Can';

const CEREMONY_TYPES = [
  { value: 'SPRINT_PLANNING', label: 'Sprint Planning', duration: '2 h' },
  { value: 'DAILY_SCRUM', label: 'Daily Scrum', duration: '15 min' },
  { value: 'SPRINT_REVIEW', label: 'Sprint Review', duration: '1 h' },
  { value: 'SPRINT_RETROSPECTIVE', label: 'Sprint Retrospective', duration: '45 min' },
  { value: 'BACKLOG_REFINEMENT', label: 'Backlog Refinement', duration: '1 h' },
] as const;

interface Ceremony {
  id: string;
  ceremony_type: string;
  title: string;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  scheduled_at: string;
  duration_minutes: number | null;
  notes: string | null;
  facilitator_name: string | null;
}

export function CeremoniesPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany } = useManagerContext();
  const [ceremonies, setCeremonies] = useState<Ceremony[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<(typeof CEREMONY_TYPES)[number]['value']>('DAILY_SCRUM');
  const [scheduledAt, setScheduledAt] = useState('');

  const load = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/ceremonies`
      );
      setCeremonies(data.data || []);
    } finally {
      setLoading(false);
    }
  }, [activeCompany, projectId]);

  useEffect(() => { void load(); }, [load]);

  async function createCeremony() {
    if (!activeCompany || !projectId || !title.trim() || !scheduledAt) return;
    try {
      await api.post(`/api/companies/${activeCompany.id}/projects/${projectId}/ceremonies`, {
        ceremony_type: type,
        title: title.trim(),
        scheduled_at: new Date(scheduledAt).toISOString(),
      });
      toast.success('Ceremonia programada.');
      setOpen(false);
      setTitle('');
      setScheduledAt('');
      await load();
    } catch {
      // Interceptor muestra el error.
    }
  }

  async function setStatus(ceremony: Ceremony, status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') {
    if (!activeCompany || !projectId) return;
    await api.patch(
      `/api/companies/${activeCompany.id}/projects/${projectId}/ceremonies/${ceremony.id}/status`,
      { status }
    );
    toast.success(status === 'COMPLETED' ? 'Ceremonia finalizada.' : 'Estado actualizado.');
    await load();
  }

  async function removeCeremony(ceremony: Ceremony) {
    if (!activeCompany || !projectId) return;
    await api.delete(
      `/api/companies/${activeCompany.id}/projects/${projectId}/ceremonies/${ceremony.id}`
    );
    toast.success('Ceremonia eliminada.');
    await load();
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-primary">Ceremonias Scrum</h1>
          <p className="mt-1 text-sm text-secondary">Planifica, registra acuerdos y controla cada ceremonia.</p>
        </div>
        <Can permission="ceremony.manage">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg"
          >
            <Plus className="h-4 w-4" /> Nueva ceremonia
          </button>
        </Can>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {CEREMONY_TYPES.map((ceremony) => (
          <button
            key={ceremony.value}
            type="button"
            onClick={() => { setType(ceremony.value); setOpen(true); }}
            className="rounded-xl border border-border-default bg-surface p-4 text-left hover:bg-surface-subtle"
          >
            <CalendarDays className="mb-3 h-4 w-4 text-accent" />
            <p className="text-xs font-semibold text-primary">{ceremony.label}</p>
            <p className="mt-1 text-[11px] text-secondary">{ceremony.duration}</p>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-border-default bg-surface p-8 text-center text-sm text-secondary">Cargando ceremonias...</div>
      ) : ceremonies.length === 0 ? (
        <div className="rounded-xl border border-border-default bg-surface p-10 text-center">
          <Clock3 className="mx-auto mb-3 h-8 w-8 text-muted" />
          <p className="text-sm font-medium text-primary">No hay ceremonias programadas</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {ceremonies.map((ceremony) => (
            <article key={ceremony.id} className="flex flex-col justify-between gap-3 rounded-xl border border-border-default bg-surface p-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-surface-subtle px-2 py-1 text-[11px] text-secondary">{ceremony.ceremony_type}</span>
                  <span className="text-[11px] text-muted">{ceremony.status}</span>
                </div>
                <h2 className="mt-2 text-sm font-semibold text-primary">{ceremony.title}</h2>
                <p className="mt-1 text-xs text-secondary">
                  {new Date(ceremony.scheduled_at).toLocaleString()} · {ceremony.facilitator_name || 'Sin facilitador'}
                </p>
              </div>
              <Can permission="ceremony.manage">
                <div className="flex items-center gap-2">
                  {ceremony.status !== 'IN_PROGRESS' && ceremony.status !== 'COMPLETED' && (
                    <button type="button" onClick={() => setStatus(ceremony, 'IN_PROGRESS')} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-3 text-xs text-accent">
                      <Play className="h-3.5 w-3.5" /> Iniciar ahora
                    </button>
                  )}
                  {ceremony.status === 'IN_PROGRESS' && (
                    <button type="button" onClick={() => setStatus(ceremony, 'COMPLETED')} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-success/30 bg-success/10 px-3 text-xs text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Finalizar
                    </button>
                  )}
                  <button type="button" onClick={() => removeCeremony(ceremony)} className="rounded-lg p-2 text-secondary hover:bg-danger/10 hover:text-danger" title="Eliminar">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </Can>
            </article>
          ))}
        </div>
      )}

      <Modal open={open} title="Nueva ceremonia" onClose={() => setOpen(false)} maxWidthClass="max-w-lg">
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">Tipo</label>
            <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary">
              {CEREMONY_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">Título</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-primary">Fecha y hora</label>
            <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
          </div>
          <div className="flex justify-end gap-2 border-t border-border-default pt-3">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-lg border border-border-default px-4 text-xs text-primary">Cancelar</button>
            <button type="button" onClick={createCeremony} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg">Programar</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
