import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, MessageSquare, Send, Unlock } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../../api/client';
import { ThemeToggle } from '../../../../components/ui/ThemeToggle';

interface PulseSnapshot {
  project: { name: string };
  sprint: { name: string; start_date: string; end_date: string } | null;
  progress: { total: number; completed: number; percentage: number };
  by_state: { name: string; count: number }[];
  waiting_for_client: {
    id: string;
    backlog_order: number;
    title: string;
    reason: string | null;
    since: string | null;
  }[];
  deliverables?: {
    id: string;
    backlog_order: number;
    title: string;
    type: string;
    state: string;
    completed_at: string | null;
    is_approved: boolean;
  }[];
  recent_feedback?: {
    id: string;
    client_name: string;
    action_type: string;
    message: string | null;
    created_at: string;
  }[];
}

export function ClientPulsePage() {
  const { token } = useParams();
  const [data, setData] = useState<PulseSnapshot | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [clientName, setClientName] = useState('');
  const [replyByItem, setReplyByItem] = useState<Record<string, string>>({});
  const [generalComment, setGeneralComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadSnapshot = () => {
    if (!token) {
      setInvalid(true);
      return;
    }
    api
      .get<PulseSnapshot>(`/api/public/pulse/${token}`)
      .then(({ data: snapshot }) => setData(snapshot))
      .catch(() => setInvalid(true));
  };

  useEffect(() => {
    loadSnapshot();
  }, [token]);

  const sendResponse = async (payload: {
    work_item_id?: string;
    action_type: 'APPROVE' | 'UNBLOCK' | 'COMMENT';
    message?: string;
  }) => {
    if (!token) return;
    setSubmitting(true);
    try {
      await api.post(`/api/public/pulse/${token}/respond`, {
        ...payload,
        client_name: clientName.trim() || 'Cliente',
      });
      toast.success(
        payload.action_type === 'APPROVE'
          ? 'Entregable aprobado.'
          : payload.action_type === 'UNBLOCK'
            ? 'Respuesta enviada y tarea desbloqueada.'
            : 'Comentario enviado al equipo.'
      );
      if (payload.work_item_id) {
        setReplyByItem((prev) => ({ ...prev, [payload.work_item_id!]: '' }));
      } else {
        setGeneralComment('');
      }
      loadSnapshot();
    } finally {
      setSubmitting(false);
    }
  };

  if (invalid) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-canvas p-8 text-sm text-secondary">
        <div className="absolute right-4 top-4">
          <ThemeToggle />
        </div>
        El enlace no es válido o ha expirado.
      </div>
    );
  }
  if (!data) {
    return (
      <div className="relative min-h-screen bg-canvas p-8 text-sm text-secondary">
        <div className="absolute right-4 top-4">
          <ThemeToggle />
        </div>
        Cargando estado del proyecto...
      </div>
    );
  }

  return (
    <main className="relative min-h-screen bg-canvas p-6 text-primary sm:p-10">
      <div className="absolute right-4 top-4 z-10">
        <ThemeToggle />
      </div>
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-muted">{data.project.name} · Portal de Cliente</p>
            <h1 className="mt-1 text-xl font-semibold">{data.sprint?.name || 'Progreso del proyecto'}</h1>
            {data.sprint && (
              <p className="mt-1 text-xs text-muted">
                {new Date(data.sprint.start_date).toLocaleDateString()} —{' '}
                {new Date(data.sprint.end_date).toLocaleDateString()}
              </p>
            )}
          </div>
          <div className="w-full sm:w-64">
            <label className="block text-[11px] text-muted mb-1">Tu nombre (para respuestas/aprobaciones)</label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ej. María Gómez"
              className="w-full rounded-lg border border-border-default bg-surface px-3 py-1.5 text-xs text-primary"
            />
          </div>
        </div>

        <section className="rounded-xl border border-border-default bg-surface p-5">
          <div className="flex items-center justify-between text-xs text-secondary">
            <span>Progreso del Sprint</span>
            <span>{data.progress.percentage}% completado</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-subtle">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${data.progress.percentage}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-muted">
            {data.progress.completed} de {data.progress.total} elementos completados
          </p>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl border border-border-default bg-surface p-4">
            <h2 className="text-xs font-semibold text-secondary">Resumen por estado</h2>
            {data.by_state.length ? (
              data.by_state.map((state) => (
                <div
                  key={state.name}
                  className="mt-3 flex justify-between border-b border-border-default pb-2 text-xs last:border-0"
                >
                  <span className="text-secondary">{state.name}</span>
                  <span className="text-primary font-semibold">{state.count}</span>
                </div>
              ))
            ) : (
              <p className="mt-3 text-xs text-muted">Sin elementos en este Sprint.</p>
            )}
          </section>

          <section className="rounded-xl border border-warning/25 bg-surface p-4 space-y-3">
            <h2 className="text-xs font-semibold text-warning">Esperando tu respuesta (Desbloquear)</h2>
            {data.waiting_for_client.length ? (
              data.waiting_for_client.map((item) => (
                <div key={item.id || item.backlog_order} className="border-b border-border-default pb-3 last:border-0 space-y-2">
                  <p className="text-xs font-semibold text-primary">
                    #{item.backlog_order} · {item.title}
                  </p>
                  {item.reason && <p className="text-[11px] text-secondary">{item.reason}</p>}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={replyByItem[item.id] || ''}
                      onChange={(e) => setReplyByItem((p) => ({ ...p, [item.id]: e.target.value }))}
                      placeholder="Escribe tu respuesta para desbloquear..."
                      className="flex-1 rounded-lg border border-border-default bg-canvas px-2.5 py-1.5 text-xs text-primary"
                    />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void sendResponse({
                          work_item_id: item.id,
                          action_type: 'UNBLOCK',
                          message: replyByItem[item.id] || 'Desbloqueado por el cliente',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-warning px-2.5 py-1.5 text-[11px] font-bold text-black hover:opacity-90"
                    >
                      <Unlock className="h-3 w-3" /> Desbloquear
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted">No hay bloqueos externos reportados.</p>
            )}
          </section>
        </div>

        {/* Deliverables Approval */}
        {(data.deliverables?.length || 0) > 0 && (
          <section className="rounded-xl border border-border-default bg-surface p-4 space-y-3">
            <h2 className="text-xs font-semibold text-primary">Entregables Completados (Aprobación de Cliente)</h2>
            <div className="divide-y divide-border-default/60">
              {data.deliverables!.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                  <div>
                    <span className="font-mono text-muted mr-1.5">#{d.backlog_order}</span>
                    <span className="font-medium text-primary">{d.title}</span>
                  </div>
                  {d.is_approved ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-[11px] font-semibold text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Aprobado
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        void sendResponse({
                          work_item_id: d.id,
                          action_type: 'APPROVE',
                          message: 'Entregable aprobado desde Client Pulse',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-success px-3 py-1 text-[11px] font-bold text-white hover:opacity-90"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Aprobar Entregable
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* General Client Comment */}
        <section className="rounded-xl border border-border-default bg-surface p-4 space-y-3">
          <h2 className="text-xs font-semibold text-primary flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-accent" /> Enviar comentario al equipo
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={generalComment}
              onChange={(e) => setGeneralComment(e.target.value)}
              placeholder="Escribe feedback, dudas o prioridades para el equipo..."
              className="flex-1 rounded-lg border border-border-default bg-canvas px-3 py-2 text-xs text-primary"
            />
            <button
              type="button"
              disabled={!generalComment.trim() || submitting}
              onClick={() => void sendResponse({ action_type: 'COMMENT', message: generalComment })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> Enviar
            </button>
          </div>
          {(data.recent_feedback?.length || 0) > 0 && (
            <div className="pt-2 space-y-1.5 border-t border-border-default/60">
              {data.recent_feedback!.slice(0, 6).map((f) => (
                <div key={f.id} className="text-[11px] text-secondary">
                  <strong className="text-primary">{f.client_name}</strong> ({f.action_type}): {f.message || '—'}{' '}
                  <span className="text-muted">· {new Date(f.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="text-center text-[11px] text-muted">
          Portal interactivo seguro generado por TamoEnWork.
        </p>
      </div>
    </main>
  );
}
