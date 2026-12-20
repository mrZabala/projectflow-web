import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Activity, Check, Clock3, Download, FileText, Plus, RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../api/client';
import { useManagerContext } from '../components/ManagerLayout';
import { Pagination, PaginationMeta } from '../../../components/ui/Pagination';
import { ProjectItem } from '../types';

type AdhocStatus = 'PENDING_REVIEW' | 'ACKNOWLEDGED' | 'CONVERTED_TO_TASK' | 'REJECTED';
type AdhocCategory = 'DATA_LOAD' | 'DB_MAINTENANCE' | 'URGENT_SUPPORT' | 'DEPLOYMENT' | 'CLIENT_REQUEST' | 'OTHER';

interface AdhocActivity {
  id: string;
  project_id: string | null;
  project_name: string | null;
  user_id: string;
  user_name: string;
  title: string;
  description: string;
  category: AdhocCategory;
  work_date: string;
  hours_spent: number;
  has_evidence: boolean;
  evidence_link: string | null;
  status: AdhocStatus;
  can_review: boolean;
  can_convert: boolean;
  review_note: string | null;
  converted_work_item_id: string | null;
  created_at: string;
}

interface AdhocResponse {
  data: AdhocActivity[];
  meta: PaginationMeta;
  summary: {
    pending_count: number;
    hours_this_week: number;
    acknowledged_count: number;
  };
}

const EMPTY_META: PaginationMeta = {
  total: 0,
  page: 1,
  limit: 20,
  totalPages: 1,
  hasNext: false,
  hasPrev: false,
};

const CATEGORIES: { value: AdhocCategory; label: string }[] = [
  { value: 'DATA_LOAD', label: 'Carga / Limpieza de data' },
  { value: 'DB_MAINTENANCE', label: 'Mantenimiento BD' },
  { value: 'URGENT_SUPPORT', label: 'Soporte urgente' },
  { value: 'DEPLOYMENT', label: 'Despliegue' },
  { value: 'CLIENT_REQUEST', label: 'Solicitud de cliente/banco' },
  { value: 'OTHER', label: 'Otro' },
];

const STATUS_LABELS: Record<AdhocStatus, string> = {
  PENDING_REVIEW: 'Pendiente',
  ACKNOWLEDGED: 'Validada',
  CONVERTED_TO_TASK: 'Convertida a tarea',
  REJECTED: 'Rechazada',
};

function todayDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getStatusStyle(status: AdhocStatus) {
  if (status === 'ACKNOWLEDGED') return 'border-success/35 bg-success/10 text-success';
  if (status === 'CONVERTED_TO_TASK') return 'border-accent/35 bg-accent/10 text-accent';
  if (status === 'REJECTED') return 'border-danger/35 bg-danger/10 text-danger';
  return 'border-warning/35 bg-warning/10 text-warning';
}

export function AdhocActivitiesPage() {
  const { activeCompany } = useManagerContext();
  const [searchParams] = useSearchParams();
  const [activities, setActivities] = useState<AdhocActivity[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [summary, setSummary] = useState<AdhocResponse['summary']>({
    pending_count: 0,
    hours_this_week: 0,
    acknowledged_count: 0,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviewActivityId, setReviewActivityId] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [convertActivityId, setConvertActivityId] = useState('');
  const [convertProjectId, setConvertProjectId] = useState('');
  const [form, setForm] = useState({
    project_id: '',
    title: '',
    description: '',
    category: 'OTHER' as AdhocCategory,
    work_date: todayDate(),
    hours_spent: '1',
    evidence_url: '',
    evidence: null as File | null,
  });

  const loadActivities = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const { data } = await api.get<AdhocResponse>(
        `/api/companies/${activeCompany.id}/adhoc-activities`,
        { params: { page, limit: EMPTY_META.limit } }
      );
      setActivities(data.data || []);
      setMeta(data.meta || EMPTY_META);
      setSummary(data.summary || { pending_count: 0, hours_this_week: 0, acknowledged_count: 0 });
    } catch {
      setActivities([]);
      toast.error('No se pudieron cargar las actividades fuera de tarea.');
    } finally {
      setLoading(false);
    }
  }, [activeCompany, page]);

  useEffect(() => {
    void loadActivities();
  }, [loadActivities]);

  useEffect(() => {
    if (searchParams.get('new') === '1') setShowForm(true);
  }, [searchParams]);

  useEffect(() => {
    if (!activeCompany) return;
    const controller = new AbortController();
    api.get(`/api/companies/${activeCompany.id}/projects`, { signal: controller.signal })
      .then(({ data }) => setProjects(data.data || []))
      .catch(() => {
        if (!controller.signal.aborted) toast.error('No se pudieron cargar los proyectos.');
      });
    return () => controller.abort();
  }, [activeCompany]);

  async function submitActivity(event: FormEvent) {
    event.preventDefault();
    if (!activeCompany) return;
    setSubmitting(true);
    try {
      const payload = new FormData();
      if (form.project_id) payload.append('project_id', form.project_id);
      payload.append('title', form.title.trim());
      payload.append('description', form.description.trim());
      payload.append('category', form.category);
      payload.append('work_date', form.work_date);
      payload.append('hours_spent', form.hours_spent);
      if (form.evidence) payload.append('evidence', form.evidence);
      else if (form.evidence_url.trim()) payload.append('evidence_url', form.evidence_url.trim());
      await api.post(`/api/companies/${activeCompany.id}/adhoc-activities`, payload);
      toast.success('Actividad reportada para revisión.');
      setForm({
        project_id: '',
        title: '',
        description: '',
        category: 'OTHER',
        work_date: todayDate(),
        hours_spent: '1',
        evidence_url: '',
        evidence: null,
      });
      setShowForm(false);
      setPage(1);
      await loadActivities();
    } catch {
      toast.error('No se pudo reportar la actividad.');
    } finally {
      setSubmitting(false);
    }
  }

  async function reviewActivity(status: 'ACKNOWLEDGED' | 'REJECTED') {
    if (!activeCompany || !reviewActivityId) return;
    try {
      await api.patch(
        `/api/companies/${activeCompany.id}/adhoc-activities/${reviewActivityId}/review`,
        { status, review_note: reviewNote.trim() || undefined }
      );
      toast.success(status === 'ACKNOWLEDGED' ? 'Actividad validada.' : 'Actividad rechazada.');
      setReviewActivityId('');
      setReviewNote('');
      await loadActivities();
    } catch {
      toast.error('No se pudo guardar la revisión.');
    }
  }

  async function convertActivity(activity: AdhocActivity) {
    if (!activeCompany) return;
    const projectId = activity.project_id || convertProjectId;
    if (!projectId) {
      toast.error('Selecciona el proyecto de destino.');
      return;
    }
    try {
      await api.post(
        `/api/companies/${activeCompany.id}/adhoc-activities/${activity.id}/convert-to-task`,
        { project_id: projectId }
      );
      toast.success('Actividad convertida en Work Item.');
      setConvertActivityId('');
      setConvertProjectId('');
      await loadActivities();
    } catch {
      toast.error('No se pudo convertir la actividad en tarea.');
    }
  }

  async function downloadEvidence(activity: AdhocActivity) {
    if (!activeCompany) return;
    if (activity.evidence_link) {
      window.open(activity.evidence_link, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/adhoc-activities/${activity.id}/evidence`,
        { responseType: 'blob' }
      );
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'evidencia';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('No se pudo descargar la evidencia.');
    }
  }

  if (!activeCompany) return null;

  return (
    <div className="mx-auto max-w-[1300px] space-y-5 p-5 sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 flex items-center gap-2 text-xs text-secondary">
            <Activity className="h-3.5 w-3.5 text-accent" />
            {activeCompany.name}
          </p>
          <h1 className="text-2xl font-semibold text-primary">Fuera de Tarea</h1>
          <p className="mt-1 text-sm text-secondary">
            Reporta trabajo operativo real, registra el tiempo y adjunta evidencia para su revisión.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((value) => !value)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" />
          Reportar actividad extra
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Pendientes de revisar', value: summary.pending_count, icon: FileText, color: 'text-warning' },
          { label: 'Horas reportadas esta semana', value: `${Number(summary.hours_this_week || 0).toFixed(1)} h`, icon: Clock3, color: 'text-accent' },
          { label: 'Validadas', value: summary.acknowledged_count, icon: Check, color: 'text-success' },
        ].map((kpi) => (
          <div key={kpi.label} className="flex items-center gap-3 rounded-xl border border-border-default bg-surface px-4 py-3">
            <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
            <div>
              <p className="text-xs text-secondary">{kpi.label}</p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-primary">{kpi.value}</p>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <form onSubmit={submitActivity} className="grid gap-3 rounded-xl border border-border-default bg-surface p-4 sm:grid-cols-2">
          <label className="text-xs text-secondary">
            Proyecto (opcional)
            <select value={form.project_id} onChange={(event) => setForm((v) => ({ ...v, project_id: event.target.value }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary">
              <option value="">A nivel empresa</option>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
          </label>
          <label className="text-xs text-secondary">
            Categoría
            <select value={form.category} onChange={(event) => setForm((v) => ({ ...v, category: event.target.value as AdhocCategory }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary">
              {CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
            </select>
          </label>
          <label className="text-xs text-secondary">
            Fecha
            <input type="date" value={form.work_date} onChange={(event) => setForm((v) => ({ ...v, work_date: event.target.value }))} required className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" />
          </label>
          <label className="text-xs text-secondary">
            Horas dedicadas
            <input type="number" min="0.25" max="24" step="0.25" value={form.hours_spent} onChange={(event) => setForm((v) => ({ ...v, hours_spent: event.target.value }))} required className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" />
          </label>
          <label className="text-xs text-secondary sm:col-span-2">
            Título
            <input value={form.title} onChange={(event) => setForm((v) => ({ ...v, title: event.target.value }))} maxLength={200} required className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" />
          </label>
          <label className="text-xs text-secondary sm:col-span-2">
            Descripción de lo realizado
            <textarea value={form.description} onChange={(event) => setForm((v) => ({ ...v, description: event.target.value }))} rows={4} maxLength={10000} required className="mt-1 w-full rounded-md border border-border-default bg-canvas p-2 text-xs text-primary" />
          </label>
          <label className="text-xs text-secondary">
            Evidencia (opcional, máximo 15 MB)
            <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv" onChange={(event) => setForm((v) => ({ ...v, evidence: event.target.files?.[0] || null, evidence_url: '' }))} className="mt-1 block w-full text-xs text-secondary file:mr-2 file:rounded file:border-0 file:bg-surface-subtle file:px-2 file:py-1" />
          </label>
          <label className="text-xs text-secondary">
            O enlace HTTPS
            <input type="url" value={form.evidence_url} onChange={(event) => setForm((v) => ({ ...v, evidence_url: event.target.value, evidence: null }))} placeholder="https://..." className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" />
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setShowForm(false)} className="h-9 rounded-md border border-border-default px-3 text-xs text-secondary hover:bg-surface-subtle">Cancelar</button>
            <button type="submit" disabled={submitting} className="h-9 rounded-md bg-accent px-3 text-xs font-semibold text-accent-fg disabled:opacity-50">
              {submitting ? 'Enviando...' : 'Enviar a revisión'}
            </button>
          </div>
        </form>
      )}

      <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
        <div className="flex items-center justify-between border-b border-border-default px-4 py-3">
          <h2 className="text-sm font-semibold text-primary">Historial de actividades</h2>
          <button type="button" onClick={() => void loadActivities()} disabled={loading} className="rounded p-1.5 text-secondary hover:bg-surface-subtle hover:text-primary disabled:opacity-50" title="Actualizar">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
        {loading ? (
          <p className="py-12 text-center text-xs text-secondary">Cargando actividades...</p>
        ) : activities.length ? (
          <div className="divide-y divide-border-default/70">
            {activities.map((activity) => (
              <article key={activity.id} className="space-y-3 px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-primary">{activity.title}</h3>
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${getStatusStyle(activity.status)}`}>{STATUS_LABELS[activity.status]}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-secondary">
                      {activity.user_name} · {activity.project_name || 'Empresa'} · {new Date(`${activity.work_date}T00:00:00`).toLocaleDateString()} · {Number(activity.hours_spent).toFixed(2)} h · {CATEGORIES.find((c) => c.value === activity.category)?.label}
                    </p>
                  </div>
                  {activity.has_evidence && (
                    <button type="button" onClick={() => void downloadEvidence(activity)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-default px-2.5 text-xs text-secondary hover:bg-surface-subtle">
                      <Download className="h-3.5 w-3.5" /> Evidencia
                    </button>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-xs leading-5 text-secondary">{activity.description}</p>
                {activity.review_note && <p className="rounded-md bg-surface-subtle px-3 py-2 text-[11px] text-secondary">Nota de revisión: {activity.review_note}</p>}
                {activity.status === 'PENDING_REVIEW' && (activity.can_review || activity.can_convert) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {activity.can_review && reviewActivityId === activity.id ? (
                      <>
                        <input value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} maxLength={2000} placeholder="Nota de observación (opcional)" className="h-8 min-w-[220px] flex-1 rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" />
                        <button type="button" onClick={() => void reviewActivity('ACKNOWLEDGED')} className="inline-flex h-8 items-center gap-1 rounded-md bg-success/15 px-2.5 text-xs text-success hover:bg-success/25"><Check className="h-3.5 w-3.5" /> Validar</button>
                        <button type="button" onClick={() => void reviewActivity('REJECTED')} className="inline-flex h-8 items-center gap-1 rounded-md bg-danger/10 px-2.5 text-xs text-danger hover:bg-danger/20"><X className="h-3.5 w-3.5" /> Rechazar</button>
                        <button type="button" onClick={() => setReviewActivityId('')} className="h-8 rounded px-2 text-xs text-muted">Cancelar</button>
                      </>
                    ) : activity.can_review ? (
                      <button type="button" onClick={() => { setReviewActivityId(activity.id); setReviewNote(''); }} className="inline-flex h-8 items-center gap-1 rounded-md bg-success/15 px-2.5 text-xs text-success hover:bg-success/25"><Check className="h-3.5 w-3.5" /> Revisar</button>
                    ) : null}
                    {activity.can_convert && (
                      <>
                        {convertActivityId === activity.id && !activity.project_id && (
                          <select value={convertProjectId} onChange={(event) => setConvertProjectId(event.target.value)} className="h-8 rounded-md border border-border-default bg-canvas px-2 text-xs text-primary">
                            <option value="">Selecciona proyecto...</option>
                            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                          </select>
                        )}
                        <button type="button" onClick={() => {
                          if (activity.project_id) void convertActivity(activity);
                          else if (convertActivityId === activity.id) void convertActivity(activity);
                          else { setConvertActivityId(activity.id); setConvertProjectId(''); }
                        }} className="h-8 rounded-md border border-accent/35 px-2.5 text-xs text-accent hover:bg-accent/10">
                          {convertActivityId === activity.id ? 'Confirmar conversión' : 'Convertir a tarea'}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="py-12 text-center text-xs text-muted">Todavía no hay actividades reportadas.</p>
        )}
        {meta.totalPages > 1 && <div className="border-t border-border-default p-3"><Pagination meta={meta} onPageChange={setPage} /></div>}
      </section>
    </div>
  );
}
