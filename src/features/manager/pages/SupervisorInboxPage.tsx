import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Check, Clock3, FileCheck2, RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../api/client';
import { useManagerContext } from '../components/ManagerLayout';
import { Pagination, PaginationMeta } from '../../../components/ui/Pagination';
import { ProjectItem } from '../types';

type InboxType = 'ALL' | 'ADHOC' | 'REQUESTS' | 'OVERTIME';
interface InboxItem {
  id: string;
  type: Exclude<InboxType, 'ALL'>;
  project_id: string | null;
  project_name: string | null;
  user_id: string;
  user_name: string;
  title: string;
  description: string | null;
  status: string;
  hours: number | null;
  created_at: string;
}
interface InboxResponse {
  data: InboxItem[];
  meta: PaginationMeta;
  counts: { adhoc_pending: number; requests_pending: number; overtime_pending: number };
}

const EMPTY_META: PaginationMeta = {
  total: 0, page: 1, limit: 20, totalPages: 1, hasNext: false, hasPrev: false,
};

const TABS: { id: InboxType; label: string }[] = [
  { id: 'ALL', label: 'Todas' },
  { id: 'ADHOC', label: 'Fuera de Tarea' },
  { id: 'REQUESTS', label: 'Excusas / Reclamos' },
  { id: 'OVERTIME', label: 'Horas Extras' },
];

export function SupervisorInboxPage() {
  const { activeCompany } = useManagerContext();
  const navigate = useNavigate();
  const [type, setType] = useState<InboxType>('ALL');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<InboxItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [counts, setCounts] = useState<InboxResponse['counts']>({
    adhoc_pending: 0, requests_pending: 0, overtime_pending: 0,
  });
  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [reviewId, setReviewId] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [convertId, setConvertId] = useState('');
  const [convertProjectId, setConvertProjectId] = useState('');

  const loadInbox = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const { data: response } = await api.get<InboxResponse>(
        `/api/companies/${activeCompany.id}/supervisor/inbox`,
        { params: { type, status: 'PENDING', page, limit: EMPTY_META.limit } }
      );
      setData(response.data || []);
      setMeta(response.meta || EMPTY_META);
      setCounts(response.counts || { adhoc_pending: 0, requests_pending: 0, overtime_pending: 0 });
    } catch {
      setData([]);
      toast.error('No se pudo cargar la bandeja de supervisión.');
    } finally {
      setLoading(false);
    }
  }, [activeCompany, page, type]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  useEffect(() => {
    if (!activeCompany) return;
    const controller = new AbortController();
    api.get(`/api/companies/${activeCompany.id}/projects`, { signal: controller.signal })
      .then(({ data: response }) => setProjects(response.data || []))
      .catch(() => {
        if (!controller.signal.aborted) toast.error('No se pudieron cargar los proyectos.');
      });
    return () => controller.abort();
  }, [activeCompany]);

  async function reviewAdhoc(item: InboxItem, status: 'ACKNOWLEDGED' | 'REJECTED') {
    if (!activeCompany) return;
    try {
      await api.patch(`/api/companies/${activeCompany.id}/adhoc-activities/${item.id}/review`, {
        status, review_note: reviewNote.trim() || undefined,
      });
      toast.success(status === 'ACKNOWLEDGED' ? 'Actividad validada.' : 'Actividad rechazada.');
      setReviewId('');
      setReviewNote('');
      await loadInbox();
    } catch {
      toast.error('No se pudo actualizar la actividad.');
    }
  }

  async function reviewRequest(item: InboxItem, status: 'APPROVED' | 'REJECTED') {
    if (!activeCompany) return;
    try {
      await api.patch(`/api/companies/${activeCompany.id}/requests/${item.id}/review`, {
        status, resolution_note: reviewNote.trim(),
      });
      toast.success(status === 'APPROVED' ? 'Solicitud aprobada.' : 'Solicitud rechazada.');
      setReviewId('');
      setReviewNote('');
      await loadInbox();
    } catch {
      toast.error('No se pudo revisar la solicitud.');
    }
  }

  async function convertAdhoc(item: InboxItem) {
    if (!activeCompany) return;
    const projectId = item.project_id || convertProjectId;
    if (!projectId) {
      toast.error('Selecciona el proyecto de destino.');
      return;
    }
    try {
      await api.post(`/api/companies/${activeCompany.id}/adhoc-activities/${item.id}/convert-to-task`, { project_id: projectId });
      toast.success('Actividad convertida en tarea.');
      setConvertId('');
      setConvertProjectId('');
      await loadInbox();
    } catch {
      toast.error('No se pudo convertir la actividad.');
    }
  }

  function countFor(typeId: InboxType) {
    if (typeId === 'ADHOC') return counts.adhoc_pending;
    if (typeId === 'REQUESTS') return counts.requests_pending;
    if (typeId === 'OVERTIME') return counts.overtime_pending;
    return counts.adhoc_pending + counts.requests_pending + counts.overtime_pending;
  }

  if (!activeCompany) return null;

  return (
    <div className="mx-auto max-w-[1300px] space-y-5 p-5 sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 flex items-center gap-2 text-xs text-secondary">
            <FileCheck2 className="h-3.5 w-3.5 text-accent" /> {activeCompany.name}
          </p>
          <h1 className="text-2xl font-semibold text-primary">Bandeja de Supervisión</h1>
          <p className="mt-1 text-sm text-secondary">Solicitudes y alertas pendientes de los equipos bajo tu alcance.</p>
        </div>
        <button type="button" onClick={() => void loadInbox()} disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-default px-3 text-xs text-secondary hover:bg-surface-subtle disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Actualizar
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { title: 'Fuera de Tarea', value: counts.adhoc_pending, icon: Activity },
          { title: 'Excusas / Reclamos', value: counts.requests_pending, icon: FileCheck2 },
          { title: 'Horas Extras', value: counts.overtime_pending, icon: Clock3 },
        ].map((card) => (
          <div key={card.title} className="flex items-center gap-3 rounded-xl border border-border-default bg-surface px-4 py-3">
            <card.icon className="h-5 w-5 text-accent" />
            <div><p className="text-xs text-secondary">{card.title}</p><p className="font-mono text-lg font-semibold text-primary">{card.value}</p></div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1 border-b border-border-default">
        {TABS.map((tab) => (
          <button key={tab.id} type="button" onClick={() => { setType(tab.id); setPage(1); }} className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium ${type === tab.id ? 'border-accent text-accent' : 'border-transparent text-secondary hover:text-primary'}`}>
            {tab.label}
            <span className="rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10px]">{countFor(tab.id)}</span>
          </button>
        ))}
      </div>

      <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
        {loading ? <p className="py-12 text-center text-xs text-secondary">Cargando bandeja...</p> : data.length ? (
          <div className="divide-y divide-border-default/70">
            {data.map((item) => (
              <article key={`${item.type}-${item.id}`} className="space-y-3 px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-accent/30 bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">{item.type === 'ADHOC' ? 'Fuera de Tarea' : item.type === 'REQUESTS' ? 'Solicitud' : 'Horas Extras'}</span>
                      <span className="text-[11px] text-secondary">{item.user_name} · {item.project_name || 'Empresa'} · {new Date(item.created_at).toLocaleString()}</span>
                    </div>
                    <h2 className="mt-1 text-sm font-semibold text-primary">{item.title}</h2>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-secondary">{item.description || (item.type === 'OVERTIME' ? `Estado: ${item.status}` : 'Sin descripción')}</p>
                  </div>
                  {item.hours !== null && <span className="rounded bg-surface-subtle px-2 py-1 font-mono text-xs text-primary">{item.hours} h</span>}
                </div>

                {item.type === 'ADHOC' && (
                  <div className="flex flex-wrap items-center gap-2">
                    {reviewId === item.id ? (
                      <>
                        <input value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} maxLength={2000} placeholder="Nota de observación" className="h-8 min-w-[220px] flex-1 rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" />
                        <button type="button" onClick={() => void reviewAdhoc(item, 'ACKNOWLEDGED')} className="inline-flex h-8 items-center gap-1 rounded-md bg-success/15 px-2.5 text-xs text-success"><Check className="h-3.5 w-3.5" /> Validar</button>
                        <button type="button" onClick={() => void reviewAdhoc(item, 'REJECTED')} className="inline-flex h-8 items-center gap-1 rounded-md bg-danger/10 px-2.5 text-xs text-danger"><X className="h-3.5 w-3.5" /> Rechazar</button>
                        <button type="button" onClick={() => setReviewId('')} className="h-8 px-2 text-xs text-muted">Cancelar</button>
                      </>
                    ) : (
                      <button type="button" onClick={() => { setReviewId(item.id); setReviewNote(''); }} className="inline-flex h-8 items-center gap-1 rounded-md bg-success/15 px-2.5 text-xs text-success"><Check className="h-3.5 w-3.5" /> Revisar</button>
                    )}
                    {convertId === item.id && !item.project_id && (
                      <select value={convertProjectId} onChange={(event) => setConvertProjectId(event.target.value)} className="h-8 rounded-md border border-border-default bg-canvas px-2 text-xs text-primary">
                        <option value="">Proyecto destino...</option>
                        {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                      </select>
                    )}
                    <button type="button" onClick={() => {
                      if (item.project_id || convertId === item.id) void convertAdhoc(item);
                      else setConvertId(item.id);
                    }} className="h-8 rounded-md border border-accent/35 px-2.5 text-xs text-accent hover:bg-accent/10">
                      {convertId === item.id ? 'Confirmar conversión' : 'Convertir a tarea'}
                    </button>
                  </div>
                )}
                {item.type === 'REQUESTS' && (
                  <div className="flex flex-wrap items-center gap-2">
                    {reviewId === item.id ? (
                      <>
                        <input value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} maxLength={5000} placeholder="Nota de resolución (opcional)" className="h-8 min-w-[220px] flex-1 rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" />
                        <button type="button" onClick={() => void reviewRequest(item, 'APPROVED')} className="inline-flex h-8 items-center gap-1 rounded-md bg-success/15 px-2.5 text-xs text-success"><Check className="h-3.5 w-3.5" /> Aprobar</button>
                        <button type="button" onClick={() => void reviewRequest(item, 'REJECTED')} className="inline-flex h-8 items-center gap-1 rounded-md bg-danger/10 px-2.5 text-xs text-danger"><X className="h-3.5 w-3.5" /> Rechazar</button>
                        <button type="button" onClick={() => setReviewId('')} className="h-8 px-2 text-xs text-muted">Cancelar</button>
                      </>
                    ) : (
                      <button type="button" onClick={() => { setReviewId(item.id); setReviewNote(''); }} className="inline-flex h-8 items-center gap-1 rounded-md border border-border-default px-2.5 text-xs text-primary hover:bg-surface-subtle">Revisar solicitud</button>
                    )}
                  </div>
                )}
                {item.type === 'OVERTIME' && (
                  <button type="button" onClick={() => navigate('/manager/overtime')} className="h-8 rounded-md border border-border-default px-2.5 text-xs text-primary hover:bg-surface-subtle">
                    Ver asignaciones de horas extras
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : <p className="py-12 text-center text-xs text-muted">No hay elementos en esta categoría.</p>}
        {meta.totalPages > 1 && <div className="border-t border-border-default p-3"><Pagination meta={meta} onPageChange={setPage} /></div>}
      </section>
    </div>
  );
}
