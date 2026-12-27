import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  Clock,
  Download,
  Paperclip,
  Play,
  Plus,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../api/client';

interface TimeLogRow {
  id: string;
  user_id: string;
  user_name: string;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number;
  is_billable: boolean;
  description: string | null;
}

interface ChecklistRow {
  id: string;
  title: string;
  is_completed: boolean;
  position: number;
}

interface AttachmentRow {
  id: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  uploaded_by_name: string;
  created_at: string;
}

interface Props {
  companyId: string;
  projectId: string;
  itemId: string;
  canEdit: boolean;
}

export function WorkItemProductivityPanel({ companyId, projectId, itemId, canEdit }: Props) {
  const [subTab, setSubTab] = useState<'time' | 'checklist' | 'attachments'>('time');

  // Time tracking state
  const [timeLogs, setTimeLogs] = useState<TimeLogRow[]>([]);
  const [activeTimer, setActiveTimer] = useState<TimeLogRow | null>(null);
  const [totalHours, setTotalHours] = useState(0);
  const [estimateHours, setEstimateHours] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [manualMinutes, setManualMinutes] = useState('30');
  const [manualBillable, setManualBillable] = useState(true);
  const [manualDesc, setManualDesc] = useState('');
  const [tick, setTick] = useState(0);

  // Checklists state
  const [checklists, setChecklists] = useState<ChecklistRow[]>([]);
  const [checkProgress, setCheckProgress] = useState({ total: 0, completed: 0, percentage: 0 });
  const [newCheckTitle, setNewCheckTitle] = useState('');

  // Attachments state
  const [attachments, setAttachments] = useState<AttachmentRow[]>([]);
  const [uploading, setUploading] = useState(false);

  const base = `/api/companies/${companyId}/projects/${projectId}/work-items/${itemId}`;

  const loadAll = async () => {
    try {
      const [tRes, cRes, aRes] = await Promise.all([
        api.get(`${base}/time-logs`),
        api.get(`${base}/checklists`),
        api.get(`${base}/attachments`),
      ]);
      setTimeLogs(tRes.data.data || []);
      setActiveTimer(tRes.data.active_timer || null);
      setTotalHours(Number(tRes.data.total_hours || 0));
      setEstimateHours(
        tRes.data.original_estimate_hours != null ? String(tRes.data.original_estimate_hours) : ''
      );
      setStartDate(tRes.data.start_date ? String(tRes.data.start_date).slice(0, 10) : '');
      setDueDate(tRes.data.due_date ? String(tRes.data.due_date).slice(0, 10) : '');

      setChecklists(cRes.data.data || []);
      setCheckProgress(cRes.data.progress || { total: 0, completed: 0, percentage: 0 });
      setAttachments(aRes.data.data || []);
    } catch {
      // handled silently if item is still loading
    }
  };

  useEffect(() => {
    if (companyId && projectId && itemId) void loadAll();
  }, [companyId, projectId, itemId]);

  useEffect(() => {
    if (!activeTimer) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  const elapsedSeconds = activeTimer
    ? Math.max(0, Math.floor((Date.now() - new Date(activeTimer.started_at).getTime()) / 1000))
    : 0;
  const elapsedLabel = `${String(Math.floor(elapsedSeconds / 3600)).padStart(2, '0')}:${String(
    Math.floor((elapsedSeconds % 3600) / 60)
  ).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`;
  void tick;

  const handleStartTimer = async () => {
    await api.post(`${base}/time-logs/start`, { is_billable: true });
    toast.success('Cronómetro iniciado.');
    await loadAll();
  };

  const handleStopTimer = async () => {
    await api.post(`${base}/time-logs/stop`);
    toast.success('Tiempo registrado.');
    await loadAll();
  };

  const handleManualLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number(manualMinutes)) return;
    await api.post(`${base}/time-logs`, {
      duration_minutes: Number(manualMinutes),
      is_billable: manualBillable,
      description: manualDesc.trim() || undefined,
    });
    setManualDesc('');
    toast.success('Tiempo agregado.');
    await loadAll();
  };

  const handleSavePlanning = async () => {
    await api.patch(`${base}/planning`, {
      original_estimate_hours: estimateHours ? Number(estimateHours) : null,
      start_date: startDate || null,
      due_date: dueDate || null,
    });
    toast.success('Planificación y fechas guardadas.');
    await loadAll();
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckTitle.trim()) return;
    await api.post(`${base}/checklists`, { title: newCheckTitle.trim() });
    setNewCheckTitle('');
    await loadAll();
  };

  const handleToggleChecklist = async (row: ChecklistRow) => {
    await api.patch(`${base}/checklists/${row.id}`, { is_completed: !row.is_completed });
    await loadAll();
  };

  const handleDeleteChecklist = async (id: string) => {
    await api.delete(`${base}/checklists/${id}`);
    await loadAll();
  };

  const handleUploadAttachment = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`${base}/attachments`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(`Archivo "${file.name}" adjuntado.`);
      await loadAll();
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadAttachment = async (att: AttachmentRow) => {
    const res = await api.get<Blob>(`${base}/attachments/${att.id}/download`, {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = att.file_name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAttachment = async (id: string) => {
    await api.delete(`${base}/attachments/${id}`);
    toast.success('Adjunto eliminado.');
    await loadAll();
  };

  const estNum = Number(estimateHours || 0);
  const timePct = estNum > 0 ? Math.min(100, Math.round((totalHours / estNum) * 100)) : 0;

  return (
    <div className="mt-4 rounded-xl border border-border-default bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-default pb-2.5">
        <div className="flex gap-1.5">
          {[
            { id: 'time' as const, label: `Tiempo (${totalHours}h)`, icon: Clock },
            {
              id: 'checklist' as const,
              label: `Checklist (${checkProgress.completed}/${checkProgress.total})`,
              icon: CheckSquare,
            },
            { id: 'attachments' as const, label: `Adjuntos (${attachments.length})`, icon: Paperclip },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  subTab === t.id
                    ? 'bg-accent text-accent-fg'
                    : 'text-secondary hover:bg-surface-subtle hover:text-primary'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Quick Play/Pause Timer */}
        <div className="flex items-center gap-2">
          {activeTimer ? (
            <button
              type="button"
              onClick={() => void handleStopTimer()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-danger px-2.5 py-1 text-xs font-bold text-white hover:opacity-90"
            >
              <Square className="h-3 w-3 fill-current" /> Detener ({elapsedLabel})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleStartTimer()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-success px-2.5 py-1 text-xs font-bold text-white hover:opacity-90"
            >
              <Play className="h-3 w-3 fill-current" /> Iniciar Cronómetro
            </button>
          )}
        </div>
      </div>

      {subTab === 'time' && (
        <div className="space-y-3 text-xs">
          {/* Estimate vs Logged & Roadmap Dates */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 rounded-lg bg-surface-subtle p-2.5">
            <div>
              <label className="block text-[11px] text-muted">Estimado (horas)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                disabled={!canEdit}
                value={estimateHours}
                onChange={(e) => setEstimateHours(e.target.value)}
                placeholder="Ej. 8"
                className="mt-0.5 w-full rounded border border-border-default bg-surface px-2 py-1 text-xs text-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] text-muted">Fecha inicio (Gantt)</label>
              <input
                type="date"
                disabled={!canEdit}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-0.5 w-full rounded border border-border-default bg-surface px-2 py-1 text-xs text-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] text-muted">Fecha límite (Gantt)</label>
              <input
                type="date"
                disabled={!canEdit}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-0.5 w-full rounded border border-border-default bg-surface px-2 py-1 text-xs text-primary"
              />
            </div>
            <div className="flex items-end">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void handleSavePlanning()}
                  className="w-full rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-fg hover:opacity-90"
                >
                  Guardar fechas
                </button>
              )}
            </div>
          </div>

          {estNum > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-secondary">
                <span>Invertido: {totalHours}h / Estimado: {estNum}h</span>
                <span className={totalHours > estNum ? 'text-danger font-bold' : 'text-success font-semibold'}>
                  {timePct}%
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className={`h-full rounded-full ${totalHours > estNum ? 'bg-danger' : 'bg-accent'}`}
                  style={{ width: `${timePct}%` }}
                />
              </div>
            </div>
          )}

          {/* Manual Time Log */}
          <form onSubmit={handleManualLog} className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              max={1440}
              value={manualMinutes}
              onChange={(e) => setManualMinutes(e.target.value)}
              className="w-20 rounded border border-border-default bg-surface px-2 py-1 text-xs text-primary"
              placeholder="Min"
            />
            <span className="text-muted">min</span>
            <input
              type="text"
              value={manualDesc}
              onChange={(e) => setManualDesc(e.target.value)}
              placeholder="Descripción del trabajo..."
              className="flex-1 min-w-[140px] rounded border border-border-default bg-surface px-2 py-1 text-xs text-primary"
            />
            <label className="inline-flex items-center gap-1 text-secondary">
              <input
                type="checkbox"
                checked={manualBillable}
                onChange={(e) => setManualBillable(e.target.checked)}
              />
              Facturable
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 font-semibold text-accent-fg"
            >
              <Plus className="h-3.5 w-3.5" /> Registrar
            </button>
          </form>

          {/* Logs list */}
          <div className="max-h-36 overflow-y-auto divide-y divide-border-default/60">
            {timeLogs.length === 0 ? (
              <p className="py-2 text-center text-muted">Sin registros de tiempo aún.</p>
            ) : (
              timeLogs.map((l) => (
                <div key={l.id} className="flex items-center justify-between py-1.5">
                  <div>
                    <span className="font-semibold text-primary">{l.user_name}</span>
                    <span className="mx-1.5 text-muted">·</span>
                    <span className="font-mono text-accent">
                      {l.ended_at ? `${Math.round(l.duration_minutes)} min` : 'En curso...'}
                    </span>
                    {l.is_billable && (
                      <span className="ml-1.5 rounded bg-success/15 px-1 text-[10px] text-success">
                        Facturable
                      </span>
                    )}
                    {l.description && <p className="text-[11px] text-secondary">{l.description}</p>}
                  </div>
                  {l.ended_at && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.delete(`${base}/time-logs/${l.id}`);
                        await loadAll();
                      }}
                      className="p-1 text-muted hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'checklist' && (
        <div className="space-y-2.5 text-xs">
          {checkProgress.total > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-secondary">
                <span>Progreso de subtareas</span>
                <span className="font-semibold text-primary">{checkProgress.percentage}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-success transition-all"
                  style={{ width: `${checkProgress.percentage}%` }}
                />
              </div>
            </div>
          )}

          <form onSubmit={handleAddChecklist} className="flex gap-2">
            <input
              type="text"
              value={newCheckTitle}
              onChange={(e) => setNewCheckTitle(e.target.value)}
              placeholder="Agregar subtarea rápida..."
              className="flex-1 rounded-lg border border-border-default bg-surface px-2.5 py-1.5 text-xs text-primary"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 font-semibold text-accent-fg"
            >
              <Plus className="h-3.5 w-3.5" /> Añadir
            </button>
          </form>

          <div className="space-y-1.5 max-h-44 overflow-y-auto">
            {checklists.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-lg bg-surface-subtle px-2.5 py-1.5"
              >
                <label className="flex items-center gap-2 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={c.is_completed}
                    onChange={() => void handleToggleChecklist(c)}
                  />
                  <span className={c.is_completed ? 'line-through text-muted' : 'text-primary'}>
                    {c.title}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => void handleDeleteChecklist(c.id)}
                  className="p-1 text-muted hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'attachments' && (
        <div className="space-y-2.5 text-xs">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border-default bg-surface-subtle px-3 py-3 text-secondary hover:border-accent">
            <Upload className="h-4 w-4 text-accent" />
            <span>{uploading ? 'Subiendo archivo...' : 'Adjuntar captura, PDF o documento (máx. 15 MB)'}</span>
            <input
              type="file"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                void handleUploadAttachment(f);
                e.target.value = '';
              }}
            />
          </label>

          <div className="divide-y divide-border-default/60 max-h-40 overflow-y-auto">
            {attachments.length === 0 ? (
              <p className="py-2 text-center text-muted">Sin archivos adjuntos en esta tarea.</p>
            ) : (
              attachments.map((att) => (
                <div key={att.id} className="flex items-center justify-between py-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-primary">{att.file_name}</p>
                    <p className="text-[11px] text-muted">
                      {(att.file_size_bytes / 1024).toFixed(1)} KB · {att.uploaded_by_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDownloadAttachment(att)}
                      className="rounded p-1 text-accent hover:bg-surface-subtle"
                      title="Descargar"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteAttachment(att.id)}
                        className="rounded p-1 text-muted hover:text-danger"
                        title="Eliminar"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
