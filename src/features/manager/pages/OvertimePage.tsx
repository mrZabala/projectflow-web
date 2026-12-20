import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, Check, Clock3, Moon, Plus, Save, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { AccountType } from '../../../constants/enums';
import { useManagerContext } from '../components/ManagerLayout';
import { ProjectItem } from '../types';

type OvertimeTab = 'assignments' | 'mine' | 'calculator' | 'settings';
type OvertimeStatus = 'ASSIGNED' | 'ACCEPTED' | 'DECLINED' | 'COMPLETED' | 'CANCELLED';

interface OvertimeAssignment {
  id: string;
  project_id: string | null;
  project_name: string | null;
  team_id: string | null;
  team_name: string | null;
  user_id: string;
  user_name: string;
  work_date: string;
  start_time: string | null;
  end_time: string | null;
  planned_hours: number;
  overtime_type: 'WEEKDAY' | 'NIGHT' | 'WEEKEND_HOLIDAY';
  reason: string;
  status: OvertimeStatus;
  employee_response_note: string | null;
  can_manage: boolean;
  is_assignee: boolean;
}

interface OvertimeSettings {
  standard_monthly_hours: number;
  weekday_multiplier: number;
  weekend_multiplier: number;
  night_multiplier: number;
  currency: string;
}

interface Calculation {
  hourly_rate: number;
  weekday_total: number;
  night_total: number;
  weekend_total: number;
  grand_total: number;
  currency: string;
  multipliers: { weekday: number; night: number; weekend_holiday: number };
}

interface TeamOption { id: string; name: string; members?: Array<{ id: string; full_name: string; email: string }> }
interface MemberOption { id: string; full_name: string; email: string }

const EMPTY_SETTINGS: OvertimeSettings = {
  standard_monthly_hours: 190,
  weekday_multiplier: 1.35,
  weekend_multiplier: 2,
  night_multiplier: 1.5,
  currency: 'DOP',
};

function isoDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function statusLabel(status: OvertimeStatus) {
  return ({
    ASSIGNED: 'Asignada',
    ACCEPTED: 'Aceptada',
    DECLINED: 'Rechazada',
    COMPLETED: 'Completada',
    CANCELLED: 'Cancelada',
  })[status];
}

function statusStyle(status: OvertimeStatus) {
  if (status === 'ACCEPTED' || status === 'COMPLETED') return 'border-success/35 bg-success/10 text-success';
  if (status === 'DECLINED') return 'border-danger/35 bg-danger/10 text-danger';
  if (status === 'CANCELLED') return 'border-border-default bg-surface-subtle text-muted';
  return 'border-warning/35 bg-warning/10 text-warning';
}

export function OvertimePage() {
  const { activeCompany } = useManagerContext();
  const { user, hasPermission } = useAuth();
  const canManage = user?.account_type === AccountType.OWNER || hasPermission('overtime.manage');
  const isOwner = user?.account_type === AccountType.OWNER;
  const [tab, setTab] = useState<OvertimeTab>('mine');
  const [assignments, setAssignments] = useState<OvertimeAssignment[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [settings, setSettings] = useState<OvertimeSettings>(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assignForm, setAssignForm] = useState({
    project_id: '',
    team_id: '',
    target_mode: 'TEAM' as 'TEAM' | 'USERS',
    user_ids: [] as string[],
    work_date: isoDate(),
    start_time: '',
    end_time: '',
    planned_hours: '2',
    overtime_type: 'WEEKDAY' as 'WEEKDAY' | 'NIGHT' | 'WEEKEND_HOLIDAY',
    reason: '',
  });
  const [calculator, setCalculator] = useState({
    input_mode: 'MONTHLY_SALARY' as 'MONTHLY_SALARY' | 'HOURLY_RATE',
    amount: '',
    weekday_hours: '0',
    night_hours: '0',
    weekend_holiday_hours: '0',
  });
  const [calculation, setCalculation] = useState<Calculation | null>(null);

  const loadAssignments = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/overtime/assignments`,
        { params: { page: 1, limit: 100 } }
      );
      setAssignments(data.data || []);
    } catch {
      setAssignments([]);
      toast.error('No se pudieron cargar las asignaciones de horas extras.');
    } finally {
      setLoading(false);
    }
  }, [activeCompany]);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  useEffect(() => {
    if (!activeCompany) return;
    const controller = new AbortController();
    Promise.all([
      api.get(`/api/companies/${activeCompany.id}/projects`, { signal: controller.signal }),
      api.get(`/api/companies/${activeCompany.id}/overtime/settings`, { signal: controller.signal }),
    ]).then(([projectsResponse, settingsResponse]) => {
      setProjects(projectsResponse.data.data || []);
      setSettings({ ...EMPTY_SETTINGS, ...settingsResponse.data.data });
    }).catch(() => {
      if (!controller.signal.aborted) toast.error('No se pudo cargar la configuración de horas extras.');
    });
    return () => controller.abort();
  }, [activeCompany]);

  useEffect(() => {
    if (!activeCompany || !assignForm.project_id) {
      setTeams([]);
      if (activeCompany && !assignForm.project_id && canManage) {
        const controller = new AbortController();
        api.get(`/api/companies/${activeCompany.id}/employees`, {
          params: { page: 1, limit: 100, status: 'ACTIVE' },
          signal: controller.signal,
        }).then(({ data }) => {
          setMembers((data.data || []).map((member: { id: string; full_name: string; email: string }) => ({
            id: member.id, full_name: member.full_name, email: member.email,
          })));
        }).catch(() => {
          if (!controller.signal.aborted) setMembers([]);
        });
        return () => controller.abort();
      }
      setMembers([]);
      return;
    }
    const controller = new AbortController();
    Promise.all([
      api.get(`/api/companies/${activeCompany.id}/projects/${assignForm.project_id}/teams`, {
        params: { page: 1, limit: 100 }, signal: controller.signal,
      }),
      api.get(`/api/companies/${activeCompany.id}/projects/${assignForm.project_id}/members`, {
        params: { page: 1, limit: 100 }, signal: controller.signal,
      }),
    ]).then(([teamResponse, memberResponse]) => {
      setTeams(teamResponse.data.data || []);
      setMembers((memberResponse.data.data || []).map((member: { user_id: string; full_name: string; email: string }) => ({
        id: member.user_id,
        full_name: member.full_name,
        email: member.email,
      })));
    }).catch(() => {
      if (!controller.signal.aborted) {
        setTeams([]);
        setMembers([]);
        toast.error('No se pudieron cargar los miembros y equipos del proyecto.');
      }
    });
    return () => controller.abort();
  }, [activeCompany, assignForm.project_id]);

  const ownAssignments = useMemo(
    () => assignments.filter((assignment) => assignment.is_assignee),
    [assignments]
  );
  const approvedMonthHours = ownAssignments
    .filter((assignment) => ['ACCEPTED', 'COMPLETED'].includes(assignment.status) && assignment.work_date.slice(0, 7) === isoDate().slice(0, 7))
    .reduce((sum, assignment) => sum + Number(assignment.planned_hours), 0);

  async function submitAssignment(event: FormEvent) {
    event.preventDefault();
    if (!activeCompany) return;
    const targetIds = assignForm.target_mode === 'TEAM' ? [] : assignForm.user_ids;
    if (assignForm.target_mode === 'USERS' && targetIds.length === 0) {
      toast.error('Selecciona al menos un usuario.');
      return;
    }
    setSaving(true);
    try {
      await api.post(`/api/companies/${activeCompany.id}/overtime/assignments`, {
        project_id: assignForm.project_id || null,
        team_id: assignForm.target_mode === 'TEAM' ? assignForm.team_id || null : null,
        user_ids: targetIds.length ? targetIds : undefined,
        work_date: assignForm.work_date,
        start_time: assignForm.start_time || undefined,
        end_time: assignForm.end_time || undefined,
        planned_hours: Number(assignForm.planned_hours),
        overtime_type: assignForm.overtime_type,
        reason: assignForm.reason.trim(),
      });
      toast.success('Horas extras asignadas y notificadas.');
      setShowAssignForm(false);
      setAssignForm((current) => ({ ...current, user_ids: [], team_id: '', reason: '' }));
      await loadAssignments();
    } catch {
      toast.error('No se pudo crear la asignación.');
    } finally {
      setSaving(false);
    }
  }

  async function respond(assignment: OvertimeAssignment, status: 'ACCEPTED' | 'DECLINED' | 'COMPLETED') {
    if (!activeCompany) return;
    try {
      await api.patch(`/api/companies/${activeCompany.id}/overtime/assignments/${assignment.id}/respond`, { status });
      toast.success(status === 'ACCEPTED' ? 'Horas extras confirmadas.' : status === 'DECLINED' ? 'Aviso de no disponibilidad enviado.' : 'Horas extras marcadas como completadas.');
      await loadAssignments();
    } catch {
      toast.error('No se pudo actualizar la respuesta.');
    }
  }

  async function calculate(event: FormEvent) {
    event.preventDefault();
    if (!activeCompany) return;
    try {
      const { data } = await api.post<{ data: Calculation }>(
        `/api/companies/${activeCompany.id}/overtime/calculate`,
        {
          input_mode: calculator.input_mode,
          amount: Number(calculator.amount),
          weekday_hours: Number(calculator.weekday_hours),
          night_hours: Number(calculator.night_hours),
          weekend_holiday_hours: Number(calculator.weekend_holiday_hours),
        }
      );
      setCalculation(data.data);
    } catch {
      toast.error('No se pudo calcular el pago de horas extras.');
    }
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (!activeCompany) return;
    try {
      const { data } = await api.put(`/api/companies/${activeCompany.id}/overtime/settings`, settings);
      setSettings(data.data);
      toast.success('Multiplicadores actualizados.');
    } catch {
      toast.error('No se pudo guardar la configuración.');
    }
  }

  if (!activeCompany) return null;

  const tabItems: { id: OvertimeTab; label: string }[] = [
    ...(canManage ? [{ id: 'assignments' as const, label: 'Asignaciones' }] : []),
    { id: 'mine', label: 'Mis Horas Extras' },
    { id: 'calculator', label: 'Calculadora' },
    ...(isOwner ? [{ id: 'settings' as const, label: 'Configuración' }] : []),
  ];

  return (
    <div className="mx-auto max-w-[1300px] space-y-5 p-5 sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs text-secondary">{activeCompany.name}</p>
          <h1 className="text-2xl font-semibold text-primary">Gestión de Horas Extras</h1>
          <p className="mt-1 text-sm text-secondary">Programa turnos, confirma disponibilidad y calcula estimaciones de pago.</p>
        </div>
        {canManage && tab === 'assignments' && (
          <button type="button" onClick={() => setShowAssignForm((value) => !value)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:bg-accent-hover">
            <Plus className="h-4 w-4" /> Asignar Horas Extras
          </button>
        )}
      </header>

      <div className="flex flex-wrap gap-1 border-b border-border-default">
        {tabItems.map((item) => (
          <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`border-b-2 px-3 py-2.5 text-xs font-medium ${tab === item.id ? 'border-accent text-accent' : 'border-transparent text-secondary hover:text-primary'}`}>
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'assignments' && canManage && (
        <section className="space-y-4">
          {showAssignForm && (
            <form onSubmit={submitAssignment} className="grid gap-3 rounded-xl border border-border-default bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs text-secondary">
                Proyecto (opcional)
                <select value={assignForm.project_id} onChange={(event) => setAssignForm((current) => ({ ...current, project_id: event.target.value, team_id: '', user_ids: [] }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary">
                  <option value="">Toda la empresa</option>
                  {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
              </label>
              <label className="text-xs text-secondary">
                Asignar a
                <select value={assignForm.target_mode} onChange={(event) => setAssignForm((current) => ({ ...current, target_mode: event.target.value as 'TEAM' | 'USERS', team_id: '', user_ids: [] }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary">
                  <option value="TEAM">Equipo completo</option><option value="USERS">Usuarios específicos</option>
                </select>
              </label>
              {assignForm.target_mode === 'TEAM' ? (
                <label className="text-xs text-secondary">
                  Equipo
                  <select value={assignForm.team_id} onChange={(event) => setAssignForm((current) => ({ ...current, team_id: event.target.value }))} disabled={!assignForm.project_id} required className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary disabled:opacity-50">
                    <option value="">Selecciona un equipo...</option>
                    {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                  </select>
                </label>
              ) : (
                <fieldset className="max-h-36 overflow-y-auto rounded-md border border-border-default p-2 text-xs text-secondary sm:col-span-2">
                  <legend className="px-1">Usuarios (selecciona uno o varios)</legend>
                  {members.map((member) => (
                    <label key={member.id} className="flex items-center gap-2 py-1">
                      <input type="checkbox" checked={assignForm.user_ids.includes(member.id)} onChange={(event) => setAssignForm((current) => ({
                        ...current,
                        user_ids: event.target.checked
                          ? [...current.user_ids, member.id]
                          : current.user_ids.filter((id) => id !== member.id),
                      }))} />
                      {member.full_name} <span className="text-muted">{member.email}</span>
                    </label>
                  ))}
                          {!members.length && <p className="py-2 text-muted">No hay miembros disponibles para seleccionar.</p>}
                </fieldset>
              )}
              <label className="text-xs text-secondary">Fecha<input type="date" value={assignForm.work_date} onChange={(event) => setAssignForm((current) => ({ ...current, work_date: event.target.value }))} required className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
              <label className="text-xs text-secondary">Horas planificadas<input type="number" min="0.25" max="16" step="0.25" value={assignForm.planned_hours} onChange={(event) => setAssignForm((current) => ({ ...current, planned_hours: event.target.value }))} required className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
              <label className="text-xs text-secondary">Tipo de recargo<select value={assignForm.overtime_type} onChange={(event) => setAssignForm((current) => ({ ...current, overtime_type: event.target.value as typeof current.overtime_type }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary"><option value="WEEKDAY">Normal</option><option value="NIGHT">Nocturna</option><option value="WEEKEND_HOLIDAY">Fin de semana / Feriado</option></select></label>
              <label className="text-xs text-secondary">Desde (opcional)<input type="time" value={assignForm.start_time} onChange={(event) => setAssignForm((current) => ({ ...current, start_time: event.target.value }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
              <label className="text-xs text-secondary">Hasta (opcional)<input type="time" value={assignForm.end_time} onChange={(event) => setAssignForm((current) => ({ ...current, end_time: event.target.value }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
              <label className="text-xs text-secondary sm:col-span-2 lg:col-span-3">Motivo<textarea value={assignForm.reason} onChange={(event) => setAssignForm((current) => ({ ...current, reason: event.target.value }))} maxLength={2000} rows={2} required className="mt-1 w-full rounded-md border border-border-default bg-canvas p-2 text-xs text-primary" /></label>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <button type="button" onClick={() => setShowAssignForm(false)} className="h-8 rounded-md border border-border-default px-3 text-xs text-secondary">Cancelar</button>
                <button type="submit" disabled={saving} className="h-8 rounded-md bg-accent px-3 text-xs font-semibold text-accent-fg disabled:opacity-50">{saving ? 'Asignando...' : 'Asignar y notificar'}</button>
              </div>
            </form>
          )}
          <AssignmentList rows={assignments} loading={loading} canManage onRespond={respond} />
        </section>
      )}

      {tab === 'mine' && (
        <section className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-border-default bg-surface p-4">
            <Clock3 className="h-5 w-5 text-accent" />
            <div><p className="text-xs text-secondary">Horas extras aceptadas / completadas este mes</p><p className="font-mono text-lg font-semibold text-primary">{approvedMonthHours.toFixed(1)} h</p></div>
          </div>
          <AssignmentList rows={ownAssignments} loading={loading} canManage={false} onRespond={respond} />
        </section>
      )}

      {tab === 'calculator' && (
        <div className="grid gap-4 xl:grid-cols-[1fr_0.8fr]">
          <form onSubmit={calculate} className="space-y-3 rounded-xl border border-border-default bg-surface p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-primary"><Calculator className="h-4 w-4 text-accent" /> Calculadora de horas extras</div>
            <label className="block text-xs text-secondary">Modo de entrada<select value={calculator.input_mode} onChange={(event) => setCalculator((current) => ({ ...current, input_mode: event.target.value as typeof current.input_mode }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary"><option value="MONTHLY_SALARY">Salario mensual</option><option value="HOURLY_RATE">Tarifa por hora</option></select></label>
            <label className="block text-xs text-secondary">{calculator.input_mode === 'MONTHLY_SALARY' ? 'Salario mensual' : 'Tarifa por hora'}<input type="number" min="0.01" step="0.01" value={calculator.amount} onChange={(event) => setCalculator((current) => ({ ...current, amount: event.target.value }))} required className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs text-secondary">Horas normales<input type="number" min="0" step="0.25" value={calculator.weekday_hours} onChange={(event) => setCalculator((current) => ({ ...current, weekday_hours: event.target.value }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
              <label className="text-xs text-secondary">Horas nocturnas<input type="number" min="0" step="0.25" value={calculator.night_hours} onChange={(event) => setCalculator((current) => ({ ...current, night_hours: event.target.value }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
              <label className="text-xs text-secondary">Fin de semana / feriado<input type="number" min="0" step="0.25" value={calculator.weekend_holiday_hours} onChange={(event) => setCalculator((current) => ({ ...current, weekend_holiday_hours: event.target.value }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
            </div>
            <button type="submit" className="h-9 rounded-md bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:bg-accent-hover">Calcular</button>
            <p className="text-[11px] text-muted">El salario ingresado solo se usa en este cálculo y no se guarda en el servidor.</p>
          </form>
          <div className="rounded-xl border border-border-default bg-surface p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-primary"><Moon className="h-4 w-4 text-warning" /> Resultado estimado</div>
            {calculation ? (
              <div className="mt-4 space-y-3 text-sm">
                <p className="flex justify-between text-secondary"><span>Tarifa hora base</span><strong className="text-primary">{calculation.currency} {calculation.hourly_rate.toFixed(2)}</strong></p>
                <p className="flex justify-between text-secondary"><span>Horas normales × {calculation.multipliers.weekday}</span><strong className="text-primary">{calculation.currency} {calculation.weekday_total.toFixed(2)}</strong></p>
                <p className="flex justify-between text-secondary"><span>Horas nocturnas × {calculation.multipliers.night}</span><strong className="text-primary">{calculation.currency} {calculation.night_total.toFixed(2)}</strong></p>
                <p className="flex justify-between text-secondary"><span>Fin de semana / feriado × {calculation.multipliers.weekend_holiday}</span><strong className="text-primary">{calculation.currency} {calculation.weekend_total.toFixed(2)}</strong></p>
                <div className="border-t border-border-default pt-3"><p className="flex justify-between font-semibold text-primary"><span>Total estimado</span><span>{calculation.currency} {calculation.grand_total.toFixed(2)}</span></p></div>
                <p className="text-[11px] text-muted">Asignaciones aceptadas/completadas este mes: {approvedMonthHours.toFixed(1)} h</p>
              </div>
            ) : <p className="mt-4 text-xs text-secondary">Ingresa tus datos para obtener el desglose. La configuración actual usa {settings.currency} y una base mensual de {settings.standard_monthly_hours} horas.</p>}
          </div>
        </div>
      )}

      {tab === 'settings' && isOwner && (
        <form onSubmit={saveSettings} className="grid gap-3 rounded-xl border border-border-default bg-surface p-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><h2 className="text-sm font-semibold text-primary">Multiplicadores de pago</h2><p className="mt-1 text-xs text-secondary">Solo se almacenan los factores; los salarios ingresados en la calculadora no se guardan.</p></div>
          {([
            ['standard_monthly_hours', 'Horas estándar mensuales'],
            ['weekday_multiplier', 'Multiplicador normal'],
            ['night_multiplier', 'Multiplicador nocturno'],
            ['weekend_multiplier', 'Multiplicador fin de semana / feriado'],
          ] as const).map(([field, label]) => (
            <label key={field} className="text-xs text-secondary">{label}<input type="number" min="0.01" step="0.01" value={settings[field]} onChange={(event) => setSettings((current) => ({ ...current, [field]: Number(event.target.value) }))} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
          ))}
          <label className="text-xs text-secondary">Moneda<input value={settings.currency} onChange={(event) => setSettings((current) => ({ ...current, currency: event.target.value }))} maxLength={10} className="mt-1 h-9 w-full rounded-md border border-border-default bg-canvas px-2 text-xs text-primary" /></label>
          <div className="flex items-end justify-end"><button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-semibold text-accent-fg"><Save className="h-3.5 w-3.5" /> Guardar configuración</button></div>
        </form>
      )}
    </div>
  );
}

function AssignmentList({
  rows, loading, canManage, onRespond,
}: {
  rows: OvertimeAssignment[];
  loading: boolean;
  canManage: boolean;
  onRespond: (assignment: OvertimeAssignment, status: 'ACCEPTED' | 'DECLINED' | 'COMPLETED') => void;
}) {
  if (loading) return <p className="py-12 text-center text-xs text-secondary">Cargando asignaciones...</p>;
  if (!rows.length) return <div className="rounded-xl border border-border-default bg-surface py-12 text-center text-xs text-muted">No hay asignaciones de horas extras.</div>;
  return (
    <div className="overflow-hidden rounded-xl border border-border-default bg-surface">
      {rows.map((assignment) => (
        <article key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default/70 px-4 py-4 last:border-b-0">
          <div className="min-w-[220px] flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-primary">{assignment.user_name}</h3>
              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${statusStyle(assignment.status)}`}>{statusLabel(assignment.status)}</span>
            </div>
            <p className="mt-1 text-xs text-secondary">{assignment.project_name || 'Empresa'}{assignment.team_name ? ` · ${assignment.team_name}` : ''} · {assignment.work_date} · {assignment.planned_hours} h · {assignment.overtime_type}</p>
            {(assignment.start_time || assignment.end_time) && <p className="mt-1 text-[11px] text-muted">{assignment.start_time?.slice(0, 5) || '—'} – {assignment.end_time?.slice(0, 5) || '—'}</p>}
            <p className="mt-1 text-xs text-secondary">{assignment.reason}</p>
            {assignment.employee_response_note && <p className="mt-1 text-[11px] text-muted">Respuesta: {assignment.employee_response_note}</p>}
          </div>
          {!canManage && assignment.is_assignee && (
            <div className="flex flex-wrap gap-2">
              {assignment.status === 'ASSIGNED' && (
                <>
                  <button type="button" onClick={() => onRespond(assignment, 'ACCEPTED')} className="inline-flex h-8 items-center gap-1 rounded-md bg-success/15 px-2.5 text-xs text-success"><Check className="h-3.5 w-3.5" /> Confirmar</button>
                  <button type="button" onClick={() => onRespond(assignment, 'DECLINED')} className="inline-flex h-8 items-center gap-1 rounded-md bg-danger/10 px-2.5 text-xs text-danger"><X className="h-3.5 w-3.5" /> No puedo</button>
                </>
              )}
              {assignment.status === 'ACCEPTED' && <button type="button" onClick={() => onRespond(assignment, 'COMPLETED')} className="inline-flex h-8 items-center gap-1 rounded-md border border-accent/35 px-2.5 text-xs text-accent"><Check className="h-3.5 w-3.5" /> Marcar completada</button>}
            </div>
          )}
          {canManage && assignment.can_manage && <span className="inline-flex items-center gap-1 text-[11px] text-muted"><Users className="h-3.5 w-3.5" /> Supervisión</span>}
        </article>
      ))}
    </div>
  );
}
