import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CalendarRange, Link2 } from 'lucide-react';
import { api } from '../../../../api/client';
import { useManagerContext } from '../../components/ManagerLayout';

interface RoadmapItem {
  id: string;
  backlog_order: number;
  title: string;
  type: string;
  state: string;
  sprint_name: string | null;
  start_date: string;
  due_date: string;
  assigned_to_name: string | null;
  checklist_total: number;
  checklist_done: number;
  logged_hours: number;
  progress: number;
  is_overdue: boolean;
}

interface RoadmapData {
  sprints: { id: string; name: string; start_date: string | null; end_date: string | null; status: string }[];
  items: RoadmapItem[];
  dependencies: { id: string; blocker_id: string; blocked_id: string; dependency_type: string }[];
}

export function RoadmapPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany } = useManagerContext();

  const query = useQuery({
    queryKey: ['project-roadmap', activeCompany?.id, projectId],
    enabled: Boolean(activeCompany && projectId),
    queryFn: async () => {
      const { data } = await api.get<RoadmapData>(
        `/api/companies/${activeCompany!.id}/projects/${projectId}/roadmap`
      );
      return data;
    },
  });

  const items = query.data?.items || [];
  const deps = query.data?.dependencies || [];

  const { minMs, totalSpanMs } = useMemo(() => {
    if (items.length === 0) {
      const now = Date.now();
      return { minMs: now, totalSpanMs: 14 * 86400_000 };
    }
    const starts = items.map((i) => new Date(i.start_date).getTime());
    const ends = items.map((i) => new Date(i.due_date).getTime());
    const min = Math.min(...starts);
    const max = Math.max(...ends, min + 7 * 86400_000);
    return { minMs: min, totalSpanMs: Math.max(86400_000, max - min) };
  }, [items]);

  const ticks = useMemo(() => {
    const arr: string[] = [];
    for (let i = 0; i <= 5; i++) {
      const d = new Date(minMs + (totalSpanMs * i) / 5);
      arr.push(d.toISOString().slice(0, 10));
    }
    return arr;
  }, [minMs, totalSpanMs]);

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-primary flex items-center gap-2">
            <CalendarRange className="h-5 w-5 text-accent" /> Roadmap & Gantt Timeline
          </h1>
          <p className="text-xs text-secondary">
            Línea de tiempo de Sprints, tareas, fechas límite, dependencias ({deps.length}) y alertas de retraso.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-secondary">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-success" /> Completado</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-accent" /> En Progreso</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-danger" /> Atrasado</span>
        </div>
      </div>

      <div className="rounded-xl border border-border-default bg-surface overflow-hidden">
        {/* Timeline Header */}
        <div className="grid grid-cols-12 border-b border-border-default bg-surface-subtle px-4 py-2.5 text-[11px] font-semibold text-secondary">
          <div className="col-span-4">Elemento / Responsable</div>
          <div className="col-span-8 flex justify-between">
            {ticks.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>

        <div className="divide-y divide-border-default/60">
          {query.isLoading ? (
            <p className="p-6 text-center text-xs text-muted">Cargando cronograma...</p>
          ) : items.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted">
              No hay elementos en el proyecto todavía. Crea tareas y define fechas en su detalle para visualizarlas aquí.
            </p>
          ) : (
            items.map((it) => {
              const sMs = new Date(it.start_date).getTime();
              const eMs = Math.max(sMs + 86400_000, new Date(it.due_date).getTime());
              const leftPct = Math.max(0, Math.min(96, ((sMs - minMs) / totalSpanMs) * 100));
              const widthPct = Math.max(4, Math.min(100 - leftPct, ((eMs - sMs) / totalSpanMs) * 100));
              const depCount = deps.filter((d) => d.blocked_id === it.id || d.blocker_id === it.id).length;
              const barColor =
                it.state === 'RESOLVED' || it.state === 'CLOSED'
                  ? 'bg-success'
                  : it.is_overdue
                    ? 'bg-danger'
                    : 'bg-accent';

              return (
                <div key={it.id} className="grid grid-cols-12 items-center px-4 py-2.5 text-xs hover:bg-surface-subtle/40">
                  <div className="col-span-4 pr-3 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-muted">#{it.backlog_order}</span>
                      <span className="truncate font-medium text-primary">{it.title}</span>
                      {it.is_overdue && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-danger" />}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                      <span>{it.assigned_to_name || 'Sin asignar'}</span>
                      {it.sprint_name && <span>· {it.sprint_name}</span>}
                      {depCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-warning">
                          <Link2 className="h-3 w-3" /> {depCount} dep.
                        </span>
                      )}
                      {it.logged_hours > 0 && <span>· {it.logged_hours}h</span>}
                    </div>
                  </div>
                  <div className="col-span-8 relative h-7 rounded bg-surface-subtle/70">
                    <div
                      title={`${it.title}: ${it.start_date} → ${it.due_date} (${it.progress}%)`}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      className={`absolute top-1 h-5 rounded-md ${barColor}/25 border border-${barColor.replace('bg-', '')}/50 overflow-hidden flex items-center px-1.5`}
                    >
                      <div
                        style={{ width: `${it.progress}%` }}
                        className={`absolute inset-y-0 left-0 ${barColor} opacity-80`}
                      />
                      <span className="relative z-10 truncate text-[10px] font-bold text-white drop-shadow">
                        {it.progress}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
