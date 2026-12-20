import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CalendarClock, Clock3, Coffee, Settings2, Users } from 'lucide-react';
import { api } from '../../../api/client';
import { Can } from '../../../components/ui/Can';
import { Pagination, PaginationMeta } from '../../../components/ui/Pagination';
import { useManagerContext } from '../components/ManagerLayout';

type AttendanceSession = {
  id: string;
  work_date: string;
  work_mode: 'REMOTE' | 'ON_SITE' | null;
  current_status: 'WORKING' | 'ON_BREAK' | 'RESTROOM' | 'CLOCKED_OUT';
  clock_in_at: string;
  clock_out_at: string | null;
};

type AttendanceEvent = { id: string; event_type: string; event_at: string; note: string | null };
type AttendanceHistoryRow = AttendanceSession & { user_id: string; full_name: string; events: AttendanceEvent[] };
type AttendanceSettings = {
  daily_work_hours: number;
  allowed_break_minutes: number;
  allow_multiple_breaks: boolean;
  require_work_mode: boolean;
};

const EMPTY_META: PaginationMeta = {
  total: 0, page: 1, limit: 20, totalPages: 1, hasNext: false, hasPrev: false,
};

function formatTime(value?: string | null) {
  return value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
}

export function AttendancePage() {
  const { activeCompany } = useManagerContext();
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [events, setEvents] = useState<AttendanceEvent[]>([]);
  const [team, setTeam] = useState<Array<{ user_id: string; full_name: string; current_status: string; work_mode: string | null; clock_in_at: string | null; clock_out_at: string | null }>>([]);
  const [history, setHistory] = useState<AttendanceHistoryRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [settings, setSettings] = useState<AttendanceSettings>({
    daily_work_hours: 8,
    allowed_break_minutes: 30,
    allow_multiple_breaks: true,
    require_work_mode: true,
  });
  const [capacity, setCapacity] = useState<{
    daily_work_hours: number;
    logged_hours_today: number;
    today_target_hours: number;
    overtime_hours_today: number;
    active_tasks: number;
    active_hours: number;
    sprints: Array<{ sprint_id: string; sprint_name: string; capacity_hours: number; logged_hours: number; assigned_remaining_hours: number; available_hours_today: number }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [workMode, setWorkMode] = useState<'REMOTE' | 'ON_SITE'>('REMOTE');
  const [savingAttendance, setSavingAttendance] = useState(false);

  const load = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const [todayRes, historyRes, capacityRes] = await Promise.all([
        api.get(`/api/companies/${activeCompany.id}/attendance/today`),
        api.get(`/api/companies/${activeCompany.id}/attendance/history`, {
          params: { page, limit: EMPTY_META.limit },
        }),
        api.get(`/api/companies/${activeCompany.id}/my-capacity`),
      ]);
      setSession(todayRes.data.data || null);
      setEvents(todayRes.data.events || []);
      setSettings(todayRes.data.settings);
      setTeam(todayRes.data.team || []);
      setHistory(historyRes.data.data || []);
      setMeta(historyRes.data.meta || EMPTY_META);
      setCapacity(capacityRes.data.data || null);
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setLoading(false);
    }
  }, [activeCompany, page]);

  useEffect(() => { void load(); }, [load]);

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCompany) return;
    setSavingSettings(true);
    try {
      const { data } = await api.put(`/api/companies/${activeCompany.id}/attendance/settings`, settings);
      setSettings(data.data);
      toast.success('Configuración de jornada actualizada.');
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSavingSettings(false);
    }
  }

  async function attendanceAction(action: 'clock-in' | 'clock-out' | 'event', eventType?: string) {
    if (!activeCompany) return;
    setSavingAttendance(true);
    try {
      if (action === 'clock-in') {
        await api.post(
          `/api/companies/${activeCompany.id}/attendance/clock-in`,
          settings.require_work_mode ? { work_mode: workMode } : {}
        );
      } else if (action === 'clock-out') {
        await api.post(`/api/companies/${activeCompany.id}/attendance/clock-out`);
      } else {
        await api.post(`/api/companies/${activeCompany.id}/attendance/event`, { event_type: eventType });
      }
      toast.success(action === 'clock-in' ? 'Entrada registrada.' : action === 'clock-out' ? 'Salida registrada.' : 'Jornada actualizada.');
      window.dispatchEvent(new Event('attendance-updated'));
      await load();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSavingAttendance(false);
    }
  }

  if (!activeCompany) return null;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-8">
      <header>
        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-secondary">{activeCompany.name}</p>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary">
          <CalendarClock className="h-6 w-6 text-accent" /> Asistencia y capacidad
        </h1>
        <p className="mt-1 text-sm text-secondary">Controla tu jornada, revisa el historial y consulta la carga activa.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-border-default bg-surface p-4">
          <p className="text-xs text-secondary">Estado actual</p>
          <p className="mt-2 text-lg font-semibold text-primary">
            {session?.current_status === 'WORKING' ? 'En jornada' : session?.current_status === 'ON_BREAK' ? 'En break' : session?.current_status === 'RESTROOM' ? 'Ausencia breve' : session?.current_status === 'CLOCKED_OUT' ? 'Jornada cerrada' : 'Sin entrada'}
          </p>
          <p className="mt-1 text-xs text-secondary">
            {session ? `${session.work_mode === 'REMOTE' ? 'Remoto' : session.work_mode === 'ON_SITE' ? 'Presencial' : 'Modalidad no especificada'} · Entrada ${formatTime(session.clock_in_at)}` : 'Usa los controles para registrar entrada.'}
          </p>
        </div>
        <div className="rounded-xl border border-border-default bg-surface p-4">
          <p className="text-xs text-secondary">Jornada diaria</p>
          <p className="mt-2 text-lg font-semibold text-primary">{capacity?.daily_work_hours ?? settings.daily_work_hours} h</p>
          <p className="mt-1 text-xs text-secondary">Horas registradas hoy: {capacity?.logged_hours_today ?? 0} h</p>
        </div>
        <div className="rounded-xl border border-border-default bg-surface p-4">
          <p className="text-xs text-secondary">Capacidad objetivo de hoy</p>
          <p className="mt-2 text-lg font-semibold text-primary">{capacity?.today_target_hours ?? settings.daily_work_hours} h</p>
          <p className="mt-1 text-xs text-secondary">Incluye carryover: {capacity?.overtime_hours_today ?? 0} h overtime registrado</p>
        </div>
        <div className="rounded-xl border border-border-default bg-surface p-4">
          <p className="text-xs text-secondary">Tareas abiertas asignadas</p>
          <p className="mt-2 text-lg font-semibold text-primary">{capacity?.active_tasks ?? 0}</p>
          <p className="mt-1 text-xs text-secondary">{capacity?.active_hours ?? 0} h estimadas restantes</p>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-2 rounded-xl border border-border-default bg-surface p-4">
        {!session ? (
          <>
            {settings.require_work_mode && <label className="text-xs text-secondary">Modalidad
              <select value={workMode} onChange={(e) => setWorkMode(e.target.value as 'REMOTE' | 'ON_SITE')} className="ml-2 h-9 rounded-lg border border-border-default bg-canvas px-2 text-xs text-primary"><option value="REMOTE">Remoto</option><option value="ON_SITE">Presencial</option></select>
            </label>}
            <button type="button" disabled={savingAttendance} onClick={() => void attendanceAction('clock-in')} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">Marcar entrada</button>
          </>
        ) : session.current_status === 'WORKING' ? (
          <>
            <button type="button" disabled={savingAttendance} onClick={() => void attendanceAction('event', 'BREAK_START')} className="h-9 rounded-lg border border-border-default px-3 text-xs text-primary disabled:opacity-50">Iniciar break</button>
            <button type="button" disabled={savingAttendance} onClick={() => void attendanceAction('event', 'RESTROOM_START')} className="h-9 rounded-lg border border-border-default px-3 text-xs text-primary disabled:opacity-50">Ausencia breve</button>
            <button type="button" disabled={savingAttendance} onClick={() => void attendanceAction('clock-out')} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">Marcar salida</button>
          </>
        ) : session.current_status === 'ON_BREAK' ? (
          <button type="button" disabled={savingAttendance} onClick={() => void attendanceAction('event', 'BREAK_END')} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">Finalizar break</button>
        ) : session.current_status === 'RESTROOM' ? (
          <button type="button" disabled={savingAttendance} onClick={() => void attendanceAction('event', 'RESTROOM_END')} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">Finalizar ausencia breve</button>
        ) : <p className="text-xs text-secondary">Tu jornada de hoy ya fue cerrada.</p>}
      </section>

      {capacity?.sprints.length ? (
        <section className="rounded-xl border border-border-default bg-surface p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary">
            <Clock3 className="h-4 w-4 text-accent" /> Capacidad de Sprints activos
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {capacity.sprints.map((sprint) => (
              <div key={sprint.sprint_id} className="rounded-lg border border-border-default bg-canvas p-3">
                <p className="text-sm font-medium text-primary">{sprint.sprint_name}</p>
                <p className="mt-1 text-xs text-secondary">
                  {sprint.logged_hours} h registradas · {sprint.assigned_remaining_hours} h asignadas · {sprint.available_hours_today} h disponibles hoy
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                  <div className="h-full bg-accent" style={{ width: `${sprint.capacity_hours ? Math.min(100, sprint.logged_hours / sprint.capacity_hours * 100) : 0}%` }} />
                </div>
                <p className="mt-1 text-right text-[11px] text-muted">{sprint.capacity_hours} h de capacidad</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <Can anyPermissions={['company.edit', 'employee.manage', 'project.manage_members']}>
        <section className="rounded-xl border border-border-default bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-primary">
            <Settings2 className="h-4 w-4 text-accent" /> Configuración de jornada de la empresa
          </h2>
          <form onSubmit={saveSettings} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs text-secondary">Horas laborales al día
              <input type="number" min="0.25" max="24" step="0.25" required value={settings.daily_work_hours} onChange={(e) => setSettings({ ...settings, daily_work_hours: Number(e.target.value) })} className="mt-1 h-9 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
            </label>
            <label className="text-xs text-secondary">Minutos de break permitidos
              <input type="number" min="0" max="600" step="1" required value={settings.allowed_break_minutes} onChange={(e) => setSettings({ ...settings, allowed_break_minutes: Number(e.target.value) })} className="mt-1 h-9 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
            </label>
            <label className="flex items-center gap-2 self-end rounded-lg border border-border-default bg-canvas px-3 py-2.5 text-xs text-primary">
              <input type="checkbox" checked={settings.allow_multiple_breaks} onChange={(e) => setSettings({ ...settings, allow_multiple_breaks: e.target.checked })} /> Permitir varios breaks
            </label>
            <label className="flex items-center gap-2 self-end rounded-lg border border-border-default bg-canvas px-3 py-2.5 text-xs text-primary">
              <input type="checkbox" checked={settings.require_work_mode} onChange={(e) => setSettings({ ...settings, require_work_mode: e.target.checked })} /> Registrar modalidad
            </label>
            <div className="sm:col-span-2 lg:col-span-4">
              <button type="submit" disabled={savingSettings} className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50">
                {savingSettings ? 'Guardando...' : 'Guardar configuración'}
              </button>
            </div>
          </form>
        </section>
      </Can>

      {team.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
          <div className="border-b border-border-default px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-primary"><Users className="h-4 w-4 text-accent" /> Equipo hoy</h2>
            <p className="mt-1 text-xs text-secondary">La salida informativa al baño solo registra presencia y no forma parte del cálculo de Cycle Time.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-surface-subtle text-xs text-secondary"><tr><th className="px-5 py-3">Empleado</th><th className="px-5 py-3">Estado</th><th className="px-5 py-3">Modalidad</th><th className="px-5 py-3">Entrada / salida</th></tr></thead>
              <tbody className="divide-y divide-border-subtle">
                {team.map((employee) => <tr key={employee.user_id}><td className="px-5 py-3 font-medium text-primary">{employee.full_name}</td><td className="px-5 py-3 text-secondary">{employee.current_status.replace(/_/g, ' ')}</td><td className="px-5 py-3 text-secondary">{employee.work_mode === 'REMOTE' ? 'Remoto' : employee.work_mode === 'ON_SITE' ? 'Presencial' : '—'}</td><td className="px-5 py-3 text-xs text-secondary">{formatTime(employee.clock_in_at)} / {formatTime(employee.clock_out_at)}</td></tr>)}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
        <div className="border-b border-border-default px-5 py-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-primary"><Coffee className="h-4 w-4 text-accent" /> Historial de asistencia</h2>
          <p className="mt-1 text-xs text-secondary">Solo tú y el personal autorizado pueden consultar este historial.</p>
        </div>
        {loading ? <div className="p-8 text-center text-sm text-secondary">Cargando historial...</div> : history.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-surface-subtle text-xs text-secondary"><tr><th className="px-5 py-3">Fecha</th><th className="px-5 py-3">Jornada</th><th className="px-5 py-3">Modalidad</th><th className="px-5 py-3">Eventos</th></tr></thead>
              <tbody className="divide-y divide-border-subtle">
                {history.map((entry) => <tr key={entry.id}><td className="px-5 py-3 text-primary">{entry.work_date.slice(0, 10)}</td><td className="px-5 py-3 text-xs text-secondary">{formatTime(entry.clock_in_at)} — {formatTime(entry.clock_out_at)}</td><td className="px-5 py-3 text-secondary">{entry.work_mode === 'REMOTE' ? 'Remoto' : 'Presencial'}</td><td className="px-5 py-3 text-xs text-secondary">{entry.events.map((event) => `${event.event_type.replace(/_/g, ' ')} ${formatTime(event.event_at)}`).join(' · ') || '—'}</td></tr>)}
              </tbody>
            </table>
          </div>
        ) : <div className="p-8 text-center text-sm text-secondary">No hay jornadas registradas.</div>}
        <Pagination meta={meta} onPageChange={setPage} />
      </section>

      {events.length > 0 && <p className="text-xs text-muted">Eventos de hoy: {events.map((event) => `${event.event_type.replace(/_/g, ' ')} ${formatTime(event.event_at)}`).join(' · ')}</p>}
    </div>
  );
}
