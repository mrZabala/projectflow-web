import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react';
import { api } from '../../../api/client';
import { useManagerContext } from '../components/ManagerLayout';

interface CalendarEvent {
  event_id: string;
  event_type: 'SPRINT' | 'CEREMONY' | 'APPROVED_EXCUSE';
  project_id: string | null;
  project_name?: string | null;
  title: string;
  status: string | null;
  event_date: string;
  details: Record<string, unknown>;
}

type CalendarView = 'month' | 'week';

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function startOfWeek(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - day);
  return start;
}

function getRange(date: Date, view: CalendarView) {
  if (view === 'week') {
    const start = startOfWeek(date);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start, end };
  }
  return {
    start: new Date(date.getFullYear(), date.getMonth(), 1),
    end: new Date(date.getFullYear(), date.getMonth() + 1, 0),
  };
}

function eventColor(type: CalendarEvent['event_type']) {
  if (type === 'SPRINT') return 'border-accent/40 bg-accent/15 text-accent';
  if (type === 'CEREMONY') return 'border-success/40 bg-success/15 text-success';
  return 'border-warning/40 bg-warning/15 text-warning';
}

export function CalendarPage() {
  const { activeCompany } = useManagerContext();
  const navigate = useNavigate();
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [view, setView] = useState<CalendarView>('month');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);

  const range = useMemo(() => getRange(anchorDate, view), [anchorDate, view]);
  const loadEvents = useCallback(async () => {
    if (!activeCompany?.id) {
      setEvents([]);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/calendar`, {
        params: {
          from: dateKey(range.start),
          to: dateKey(range.end),
          limit: 200,
        },
      });
      setEvents(data.data || []);
    } finally {
      setLoading(false);
    }
  }, [activeCompany?.id, range.start, range.end]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const days = useMemo(() => {
    if (view === 'week') {
      return Array.from({ length: 7 }, (_, index) => {
        const day = new Date(range.start);
        day.setDate(day.getDate() + index);
        return day;
      });
    }
    const start = startOfWeek(range.start);
    const end = new Date(range.end);
    end.setDate(end.getDate() + (7 - ((end.getDay() + 6) % 7) - 1));
    const count = Math.ceil((end.getTime() - start.getTime() + 86_400_000) / 86_400_000);
    return Array.from({ length: count }, (_, index) => {
      const day = new Date(start);
      day.setDate(day.getDate() + index);
      return day;
    });
  }, [range, view]);

  const eventsByDate = useMemo(() => {
    const grouped = new Map<string, CalendarEvent[]>();
    events.forEach((event) => {
      const key = event.event_date.slice(0, 10);
      grouped.set(key, [...(grouped.get(key) || []), event]);
    });
    return grouped;
  }, [events]);

  function moveRange(direction: -1 | 1) {
    setAnchorDate((current) => {
      const next = new Date(current);
      if (view === 'week') next.setDate(next.getDate() + direction * 7);
      else next.setMonth(next.getMonth() + direction);
      return next;
    });
  }

  function openEvent(event: CalendarEvent) {
    if (event.event_type === 'APPROVED_EXCUSE') {
      navigate('/manager/requests');
      return;
    }
    if (!event.project_id) return;
    navigate(
      event.event_type === 'SPRINT'
        ? `/manager/projects/${event.project_id}/sprints`
        : `/manager/projects/${event.project_id}/ceremonies`
    );
  }

  const title = view === 'week'
    ? `${range.start.toLocaleDateString('es', { day: 'numeric', month: 'short' })} – ${range.end.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}`
    : anchorDate.toLocaleDateString('es', { month: 'long', year: 'numeric' });

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-accent" />
            <h1 className="text-2xl font-bold capitalize text-primary">Calendario</h1>
          </div>
          <p className="mt-1 text-xs text-secondary">Sprints, ceremonias y ausencias aprobadas de la empresa.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-border-default bg-surface p-0.5">
            {(['month', 'week'] as const).map((option) => (
              <button
                type="button"
                key={option}
                onClick={() => setView(option)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  view === option ? 'bg-accent text-accent-fg' : 'text-secondary hover:text-primary'
                }`}
              >
                {option === 'month' ? 'Mes' : 'Semana'}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setAnchorDate(new Date())} className="rounded-lg border border-border-default px-3 py-2 text-xs text-secondary hover:bg-surface">
            Hoy
          </button>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
        <div className="flex items-center justify-between border-b border-border-default px-4 py-3">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => moveRange(-1)} className="rounded-md p-1.5 text-secondary hover:bg-surface-subtle" aria-label="Periodo anterior">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => moveRange(1)} className="rounded-md p-1.5 text-secondary hover:bg-surface-subtle" aria-label="Periodo siguiente">
              <ChevronRight className="h-4 w-4" />
            </button>
            <h2 className="ml-1 text-sm font-semibold capitalize text-primary">{title}</h2>
          </div>
          <div className="hidden items-center gap-3 text-[10px] text-secondary sm:flex">
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-accent" />Sprints</span>
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-success" />Ceremonias</span>
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-warning" />Ausencias</span>
          </div>
        </div>
        <div className={`grid grid-cols-7 ${view === 'week' ? 'min-h-[520px]' : ''}`}>
          {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => (
            <div key={day} className="border-b border-border-default px-2 py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-muted">{day}</div>
          ))}
          {days.map((day) => {
            const key = dateKey(day);
            const dayEvents = eventsByDate.get(key) || [];
            const inMonth = day.getMonth() === anchorDate.getMonth();
            return (
              <div
                key={key}
                className={`min-h-[112px] border-b border-r border-border-subtle p-1.5 sm:min-h-[135px] ${
                  view === 'week' ? 'min-h-[420px]' : ''
                } ${inMonth || view === 'week' ? 'bg-surface' : 'bg-canvas/40'}`}
              >
                <span className={`mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${
                  key === dateKey(new Date()) ? 'bg-accent font-bold text-accent-fg' : inMonth ? 'text-primary' : 'text-muted'
                }`}>
                  {day.getDate()}
                </span>
                <div className="space-y-1">
                  {dayEvents.slice(0, view === 'week' ? 12 : 3).map((event) => (
                    <button
                      type="button"
                      key={`${event.event_type}-${event.event_id}`}
                      onClick={() => openEvent(event)}
                      title={`${event.title}${event.project_name ? ` · ${event.project_name}` : ''}`}
                      className={`block w-full truncate rounded border px-1.5 py-1 text-left text-[10px] leading-tight hover:brightness-110 ${eventColor(event.event_type)}`}
                    >
                      {event.event_type === 'SPRINT' && 'Sprint · '}
                      {event.event_type === 'CEREMONY' && 'Ceremonia · '}
                      {event.event_type === 'APPROVED_EXCUSE' && 'Ausencia · '}
                      {event.title}
                    </button>
                  ))}
                  {view === 'month' && dayEvents.length > 3 && (
                    <span className="px-1 text-[9px] text-muted">+{dayEvents.length - 3} más</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {!loading && events.length === 0 && (
          <div className="flex items-center justify-center gap-2 p-4 text-xs text-muted">
            <Clock3 className="h-3.5 w-3.5" /> No hay eventos en este periodo.
          </div>
        )}
        {loading && <div className="p-3 text-center text-xs text-secondary">Cargando eventos...</div>}
      </section>
    </div>
  );
}
