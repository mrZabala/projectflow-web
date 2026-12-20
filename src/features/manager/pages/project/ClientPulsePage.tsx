import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../../../api/client';
import { ThemeToggle } from '../../../../components/ui/ThemeToggle';

interface PulseSnapshot {
  project: { name: string };
  sprint: { name: string; start_date: string; end_date: string } | null;
  progress: { total: number; completed: number; percentage: number };
  by_state: { name: string; count: number }[];
  waiting_for_client: {
    backlog_order: number;
    title: string;
    reason: string | null;
    since: string | null;
  }[];
}

export function ClientPulsePage() {
  const { token } = useParams();
  const [data, setData] = useState<PulseSnapshot | null>(null);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!token) {
      setInvalid(true);
      return;
    }
    api
      .get<PulseSnapshot>(`/api/public/pulse/${token}`)
      .then(({ data: snapshot }) => setData(snapshot))
      .catch(() => setInvalid(true));
  }, [token]);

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
      <div className="mx-auto max-w-3xl">
        <p className="text-xs text-muted">{data.project.name}</p>
        <h1 className="mt-1 text-xl font-semibold">{data.sprint?.name || 'Progreso del proyecto'}</h1>
        {data.sprint && (
          <p className="mt-1 text-xs text-muted">
            {new Date(data.sprint.start_date).toLocaleDateString()} —{' '}
            {new Date(data.sprint.end_date).toLocaleDateString()}
          </p>
        )}
        <section className="mt-6 rounded-xl border border-border-default bg-surface p-5">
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
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl border border-border-default bg-surface p-4">
            <h2 className="text-xs font-semibold text-secondary">Resumen por estado</h2>
            {data.by_state.length ? (
              data.by_state.map((state) => (
                <div
                  key={state.name}
                  className="mt-3 flex justify-between border-b border-border-default pb-2 text-xs last:border-0"
                >
                  <span className="text-secondary">{state.name}</span>
                  <span className="text-primary">{state.count}</span>
                </div>
              ))
            ) : (
              <p className="mt-3 text-xs text-muted">Sin elementos en este Sprint.</p>
            )}
          </section>
          <section className="rounded-xl border border-warning/25 bg-surface p-4">
            <h2 className="text-xs font-semibold text-warning">Esperando respuesta del cliente</h2>
            {data.waiting_for_client.length ? (
              data.waiting_for_client.map((item) => (
                <div key={item.backlog_order} className="mt-3 border-b border-border-default pb-2 last:border-0">
                  <p className="text-xs text-primary">
                    #{item.backlog_order} · {item.title}
                  </p>
                  {item.reason && <p className="mt-1 text-[11px] text-secondary">{item.reason}</p>}
                  {item.since && (
                    <p className="mt-1 text-[11px] text-muted">
                      Esperando desde {new Date(item.since).toLocaleString()}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p className="mt-3 text-xs text-muted">No hay bloqueos externos reportados.</p>
            )}
          </section>
        </div>
        <p className="mt-6 text-center text-[11px] text-muted">
          Vista de solo lectura generada por TamoEnWork.
        </p>
      </div>
    </main>
  );
}
