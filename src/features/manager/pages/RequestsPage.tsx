import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Download, FilePlus2, Inbox, RefreshCw } from 'lucide-react';
import { api } from '../../../api/client';
import { Modal } from '../../../components/ui/Modal';
import { Pagination, PaginationMeta } from '../../../components/ui/Pagination';
import { useManagerContext } from '../components/ManagerLayout';
import { useAuth } from '../../../context/AuthContext';
import { AccountType } from '../../../constants/enums';

type EmployeeRequest = {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  request_type: 'EXCUSE' | 'CLAIM' | 'SCHEDULE_ADJUSTMENT' | 'OTHER';
  subject: string;
  description: string;
  incident_date: string | null;
  has_evidence: boolean;
  status: 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewed_by: string | null;
  resolution_note: string | null;
  reviewed_at: string | null;
  created_at: string;
};

const EMPTY_META: PaginationMeta = { total: 0, page: 1, limit: 20, totalPages: 1, hasNext: false, hasPrev: false };

const requestLabels: Record<EmployeeRequest['request_type'], string> = {
  EXCUSE: 'Justificante',
  CLAIM: 'Reclamo',
  SCHEDULE_ADJUSTMENT: 'Ajuste de horario',
  OTHER: 'Otro',
};

export function RequestsPage() {
  const { activeCompany } = useManagerContext();
  const { user, hasPermission } = useAuth();
  const canReview = user?.account_type === AccountType.OWNER ||
    ['company.edit', 'employee.manage', 'project.manage_members'].some(hasPermission);
  const [requests, setRequests] = useState<EmployeeRequest[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ request_type: 'OTHER', subject: '', description: '', incident_date: '' });
  const [evidence, setEvidence] = useState<File | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const loadRequests = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/requests`, {
        params: { page, limit: EMPTY_META.limit, status: statusFilter || undefined },
      });
      setRequests(data.data || []);
      setMeta(data.meta || EMPTY_META);
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setLoading(false);
    }
  }, [activeCompany, page, statusFilter]);

  useEffect(() => { setPage(1); }, [activeCompany?.id, statusFilter]);
  useEffect(() => { void loadRequests(); }, [loadRequests]);

  async function createRequest(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCompany) return;
    setCreating(true);
    const body = new FormData();
    body.append('request_type', form.request_type);
    body.append('subject', form.subject.trim());
    body.append('description', form.description.trim());
    if (form.incident_date) body.append('incident_date', form.incident_date);
    if (evidence) body.append('evidence', evidence);
    try {
      await api.post(`/api/companies/${activeCompany.id}/requests`, body);
      toast.success('Solicitud enviada para revisión.');
      setModalOpen(false);
      setForm({ request_type: 'OTHER', subject: '', description: '', incident_date: '' });
      setEvidence(null);
      await loadRequests();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setCreating(false);
    }
  }

  async function downloadEvidence(request: EmployeeRequest) {
    if (!activeCompany) return;
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/requests/${request.id}/evidence`, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `evidencia-${request.id}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  async function review(request: EmployeeRequest, nextStatus: 'IN_REVIEW' | 'APPROVED' | 'REJECTED') {
    if (!activeCompany) return;
    try {
      await api.patch(`/api/companies/${activeCompany.id}/requests/${request.id}/review`, {
        status: nextStatus,
        resolution_note: reviewNotes[request.id] || '',
      });
      toast.success('Revisión de la solicitud guardada.');
      await loadRequests();
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  if (!activeCompany) return null;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-secondary">{activeCompany.name}</p>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary"><Inbox className="h-6 w-6 text-accent" /> Solicitudes de empleados</h1>
          <p className="mt-1 text-sm text-secondary">{canReview ? 'Revisa solicitudes y evidencias privadas del equipo.' : 'Envía una solicitud y consulta su estado de revisión.'}</p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg">
          <FilePlus2 className="h-4 w-4" /> Nueva solicitud
        </button>
      </header>

      <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-primary">Solicitudes</h2>
            <p className="mt-1 text-xs text-secondary">{meta.total} registro(s)</p>
          </div>
          <div className="flex items-center gap-2">
            {canReview && <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar por estado" className="h-8 rounded-lg border border-border-default bg-canvas px-2 text-xs text-primary"><option value="">Todos los estados</option><option value="PENDING">Pendientes</option><option value="IN_REVIEW">En revisión</option><option value="APPROVED">Aprobadas</option><option value="REJECTED">Rechazadas</option></select>}
            <button type="button" onClick={() => void loadRequests()} aria-label="Actualizar solicitudes" className="rounded-lg border border-border-default p-2 text-secondary hover:text-primary"><RefreshCw className="h-3.5 w-3.5" /></button>
          </div>
        </div>
        {loading ? <div className="p-10 text-center text-sm text-secondary">Cargando solicitudes...</div> : requests.length === 0 ? <div className="p-10 text-center text-sm text-secondary">No hay solicitudes para mostrar.</div> : (
          <div className="divide-y divide-border-subtle">
            {requests.map((request) => (
              <article key={request.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-primary">{request.subject}</h3>
                      <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] text-secondary">{requestLabels[request.request_type]}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] ${request.status === 'APPROVED' ? 'bg-success/10 text-success' : request.status === 'REJECTED' ? 'bg-danger/10 text-danger' : 'bg-warning/10 text-warning'}`}>{request.status.replace(/_/g, ' ')}</span>
                    </div>
                    <p className="mt-1 text-xs text-secondary">{canReview ? `${request.user_name} · ${request.user_email} · ` : ''}{new Date(request.created_at).toLocaleString()}{request.incident_date ? ` · Fecha relacionada: ${request.incident_date.slice(0, 10)}` : ''}</p>
                  </div>
                  {request.has_evidence && <button type="button" onClick={() => void downloadEvidence(request)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-default px-3 text-xs text-primary hover:bg-surface-subtle"><Download className="h-3.5 w-3.5" /> Evidencia</button>}
                </div>
                <p className="whitespace-pre-wrap text-sm text-secondary">{request.description}</p>
                {request.resolution_note && <p className="rounded-lg border border-border-default bg-canvas p-3 text-xs text-secondary"><strong className="text-primary">Respuesta:</strong> {request.resolution_note}</p>}
                {canReview && (request.status === 'PENDING' || request.status === 'IN_REVIEW') && (
                  <div className="flex flex-col gap-2 border-t border-border-subtle pt-3 sm:flex-row">
                    <input value={reviewNotes[request.id] ?? request.resolution_note ?? ''} onChange={(e) => setReviewNotes({ ...reviewNotes, [request.id]: e.target.value })} placeholder="Nota de revisión (opcional)" className="h-9 min-w-0 flex-1 rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary" />
                    <button type="button" onClick={() => void review(request, 'IN_REVIEW')} className="h-9 rounded-lg border border-border-default px-3 text-xs text-primary">En revisión</button>
                    <button type="button" onClick={() => void review(request, 'APPROVED')} className="h-9 rounded-lg bg-success/15 px-3 text-xs font-medium text-success">Aprobar</button>
                    <button type="button" onClick={() => void review(request, 'REJECTED')} className="h-9 rounded-lg bg-danger/10 px-3 text-xs font-medium text-danger">Rechazar</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
        <Pagination meta={meta} onPageChange={setPage} />
      </section>

      <Modal open={modalOpen} title="Nueva solicitud" subtitle="Los archivos adjuntos se guardan en almacenamiento privado." onClose={() => setModalOpen(false)}>
        <form onSubmit={createRequest} className="space-y-4">
          <label className="block text-xs font-medium text-primary">Tipo
            <select value={form.request_type} onChange={(e) => setForm({ ...form, request_type: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary"><option value="EXCUSE">Justificante</option><option value="CLAIM">Reclamo</option><option value="SCHEDULE_ADJUSTMENT">Ajuste de horario</option><option value="OTHER">Otro</option></select>
          </label>
          <label className="block text-xs font-medium text-primary">Asunto
            <input required maxLength={200} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
          </label>
          <label className="block text-xs font-medium text-primary">Descripción
            <textarea required rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary" />
          </label>
          <label className="block text-xs font-medium text-primary">Fecha relacionada (opcional)
            <input type="date" value={form.incident_date} onChange={(e) => setForm({ ...form, incident_date: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
          </label>
          <label className="block text-xs font-medium text-primary">Evidencia (PDF, PNG, JPG, WEBP o TXT; máximo 15 MB)
            <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,application/pdf,image/png,image/jpeg,image/webp,text/plain" onChange={(e) => setEvidence(e.target.files?.[0] || null)} className="mt-1 block w-full text-xs text-secondary file:mr-3 file:rounded-md file:border-0 file:bg-surface-subtle file:px-3 file:py-2 file:text-xs file:text-primary" />
          </label>
          <button type="submit" disabled={creating} className="h-10 w-full rounded-lg bg-accent text-sm font-semibold text-accent-fg disabled:opacity-50">{creating ? 'Enviando...' : 'Enviar solicitud'}</button>
        </form>
      </Modal>
    </div>
  );
}
