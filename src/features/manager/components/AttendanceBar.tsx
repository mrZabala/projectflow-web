import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Clock3, LogIn, LogOut, Pause, RotateCcw, Timer } from 'lucide-react';
import { api } from '../../../api/client';

type AttendanceSession = {
  id: string;
  current_status: 'WORKING' | 'ON_BREAK' | 'RESTROOM' | 'CLOCKED_OUT';
  work_mode: 'REMOTE' | 'ON_SITE' | null;
  clock_in_at: string;
  clock_out_at: string | null;
};

interface AttendanceBarProps {
  companyId: string;
}

export function AttendanceBar({ companyId }: AttendanceBarProps) {
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [workMode, setWorkMode] = useState<'REMOTE' | 'ON_SITE'>('REMOTE');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [requireWorkMode, setRequireWorkMode] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get(`/api/companies/${companyId}/attendance/today`);
      setSession(data.data || null);
      setRequireWorkMode(Boolean(data.settings?.require_work_mode));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [companyId]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 60_000);
    const handleRefresh = () => void refresh();
    window.addEventListener('focus', handleRefresh);
    window.addEventListener('attendance-updated', handleRefresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleRefresh);
      window.removeEventListener('attendance-updated', handleRefresh);
    };
  }, [refresh]);

  async function submit(action: 'clock-in' | 'clock-out' | 'event', eventType?: string) {
    setLoading(true);
    try {
      if (action === 'clock-in') {
        await api.post(`/api/companies/${companyId}/attendance/clock-in`, requireWorkMode ? { work_mode: workMode } : {});
      } else if (action === 'clock-out') {
        await api.post(`/api/companies/${companyId}/attendance/clock-out`);
      } else {
        await api.post(`/api/companies/${companyId}/attendance/event`, { event_type: eventType });
      }
      await refresh();
      toast.success(action === 'clock-in' ? 'Entrada registrada.' : action === 'clock-out' ? 'Salida registrada.' : 'Jornada actualizada.');
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setLoading(false);
    }
  }

  const statusLabel = session?.current_status === 'ON_BREAK'
    ? 'En break'
    : session?.current_status === 'RESTROOM'
      ? 'Ausencia breve'
      : session?.current_status === 'CLOCKED_OUT'
        ? 'Jornada cerrada'
        : session
          ? 'En jornada'
          : 'Sin entrada';

  return (
    <div className="hidden lg:flex items-center gap-1.5 rounded-lg border border-border-default bg-canvas px-2 py-1">
      <Link
        to="/manager/attendance"
        className="flex items-center gap-1.5 pr-1 text-[11px] text-secondary hover:text-primary"
        title="Abrir asistencia y capacidad"
      >
        <Clock3 className="h-3.5 w-3.5 text-accent" />
        <span>{loadError ? 'Asistencia' : statusLabel}</span>
      </Link>
      {session?.current_status === 'WORKING' ? (
        <>
          <button type="button" disabled={loading} onClick={() => submit('event', 'BREAK_START')} title="Iniciar break" className="rounded p-1 text-secondary hover:bg-surface-subtle hover:text-primary disabled:opacity-50">
            <Pause className="h-3.5 w-3.5" />
          </button>
          <button type="button" disabled={loading} onClick={() => submit('event', 'RESTROOM_START')} title="Registrar ausencia breve" className="rounded p-1 text-secondary hover:bg-surface-subtle hover:text-primary disabled:opacity-50">
            <Timer className="h-3.5 w-3.5" />
          </button>
          <button type="button" disabled={loading} onClick={() => submit('clock-out')} title="Marcar salida" className="rounded p-1 text-secondary hover:bg-surface-subtle hover:text-primary disabled:opacity-50">
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </>
      ) : session?.current_status === 'ON_BREAK' ? (
        <button type="button" disabled={loading} onClick={() => submit('event', 'BREAK_END')} title="Finalizar break" className="rounded p-1 text-secondary hover:bg-surface-subtle hover:text-primary disabled:opacity-50">
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      ) : session?.current_status === 'RESTROOM' ? (
        <button type="button" disabled={loading} onClick={() => submit('event', 'RESTROOM_END')} title="Finalizar ausencia breve" className="rounded p-1 text-secondary hover:bg-surface-subtle hover:text-primary disabled:opacity-50">
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      ) : !session ? (
        <>
          {requireWorkMode && <select
            value={workMode}
            onChange={(event) => setWorkMode(event.target.value as 'REMOTE' | 'ON_SITE')}
            aria-label="Modalidad de trabajo"
            className="h-6 rounded border border-border-default bg-surface px-1 text-[10px] text-primary"
          >
            <option value="REMOTE">Remoto</option>
            <option value="ON_SITE">Presencial</option>
          </select>}
          <button type="button" disabled={loading} onClick={() => submit('clock-in')} title="Marcar entrada" className="rounded p-1 text-accent hover:bg-accent/10 disabled:opacity-50">
            <LogIn className="h-3.5 w-3.5" />
          </button>
        </>
      ) : null}
    </div>
  );
}
