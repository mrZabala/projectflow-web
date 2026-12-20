import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Copy,
  Link2,
  LockKeyhole,
  RefreshCw,
  Timer,
  UserRound,
  UsersRound,
  XCircle,
} from 'lucide-react';
import { api } from '../../../../api/client';
import { useProjectPermissions } from '../../../../context/ProjectPermissionsContext';

interface AtRiskItem {
  id: string;
  backlog_order: number;
  title: string;
  type: string;
  priority: number;
  assignee_name: string | null;
  assignee_email: string | null;
  is_waiting_client: boolean;
  waiting_client_reason: string | null;
  blocking_count: number;
  blocked_by_count: number;
  blocked_items: { id: string; backlog_order: number; title: string }[];
  estimated_hours: number;
  available_hours: number;
  overrun_hours: number;
  expected_delay_days: number;
  is_late: boolean;
  reason: string;
}

interface RebalanceSuggestion {
  work_item_id: string;
  backlog_order: number;
  title: string;
  from_user_id: string | null;
  from_user_name: string | null;
  to_user_id: string;
  to_user_name: string;
  active_tasks: number;
  capacity_utilization: number;
  available_days: number;
  estimated_resolution_hours: number;
  unblocks: { id: string; backlog_order: number; title: string }[];
  reason: string;
}

interface PulseLink {
  id: string;
  label: string;
  expires_at: string;
  is_active: boolean;
  is_expired?: boolean;
}

interface RiskReport {
  sprint_risk_level: 'ON_TRACK' | 'AT_RISK' | 'CRITICAL';
  sprint: { id: string; name: string; goal: string | null } | null;
  summary: {
    days_remaining: number;
    blocking_tasks: number;
    waiting_client_tasks: number;
    total_items: number;
    completed_items: number;
    total_points: number;
    completed_points: number;
    progress_percentage: number;
    capacity_utilization: number;
  };
  at_risk_items: AtRiskItem[];
  rebalance_suggestions: RebalanceSuggestion[];
}

const riskLabels = {
  ON_TRACK: 'En tiempo',
  AT_RISK: 'En riesgo',
  CRITICAL: 'Crítico',
};

const riskStyles = {
  ON_TRACK: 'border-success/30 bg-success/10 text-success',
  AT_RISK: 'border-warning/30 bg-warning/10 text-warning',
  CRITICAL: 'border-danger/30 bg-danger/10 text-danger',
};

function initials(name: string | null) {
  return name
    ? name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase()
    : '?';
}

export function AutopilotPage({
  companyId: companyIdProp,
  projectId: projectIdProp,
}: {
  companyId?: string;
  projectId?: string;
}) {
  const params = useParams();
  const companyId = companyIdProp || localStorage.getItem('pf_active_company_id') || '';
  const projectId = projectIdProp || params.projectId || '';
  const { hasProjectPermission } = useProjectPermissions();
  const canManagePulseLinks = hasProjectPermission('project.edit');
  const [report, setReport] = useState<RiskReport | null>(null);
  const [links, setLinks] = useState<PulseLink[]>([]);
  const [label, setLabel] = useState('Cliente');
  const [expires, setExpires] = useState(
    () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16)
  );
  const [loading, setLoading] = useState(true);
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [busyLink, setBusyLink] = useState<string | null>(null);
  const [lastGeneratedUrl, setLastGeneratedUrl] = useState('');

  const load = useCallback(async () => {
    if (!companyId || !projectId) return;
    setLoading(true);
    try {
      const [riskResponse, linksResponse] = await Promise.all([
        api.get<RiskReport>(
          `/api/companies/${companyId}/projects/${projectId}/autopilot/risk-report`
        ),
        api.get<{ data: PulseLink[] }>(
          `/api/companies/${companyId}/projects/${projectId}/pulse-links`
        ),
      ]);
      setReport(riskResponse.data);
      setLinks(linksResponse.data.data || []);
    } finally {
      setLoading(false);
    }
  }, [companyId, projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function copyUrl(url: string, successMessage = 'Enlace copiado.') {
    setLastGeneratedUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      toast.success(successMessage);
    } catch {
      toast.error('No se pudo copiar. Copia el enlace mostrado manualmente.');
    }
  }

  async function applyRebalance(suggestion: RebalanceSuggestion) {
    setBusyItem(suggestion.work_item_id);
    try {
      await api.post(
        `/api/companies/${companyId}/projects/${projectId}/autopilot/rebalance`,
        {
          work_item_id: suggestion.work_item_id,
          from_user_id: suggestion.from_user_id,
          to_user_id: suggestion.to_user_id,
          reason: suggestion.reason,
        }
      );
      toast.success('Rebalanceo aplicado.');
      await load();
    } finally {
      setBusyItem(null);
    }
  }

  async function createPulseLink() {
    const { data } = await api.post(
      `/api/companies/${companyId}/projects/${projectId}/pulse-links`,
      { label, expires_at: new Date(expires).toISOString() }
    );
    await copyUrl(data.url);
    await load();
  }

  async function copyExistingLink(linkId: string) {
    setBusyLink(linkId);
    try {
      const { data } = await api.post(
        `/api/companies/${companyId}/projects/${projectId}/pulse-links/${linkId}/token`
      );
      await copyUrl(data.url, 'Token renovado; enlace anterior invalidado y URL copiada.');
    } finally {
      setBusyLink(null);
    }
  }

  async function revokePulseLink(linkId: string) {
    setBusyLink(linkId);
    try {
      await api.delete(
        `/api/companies/${companyId}/projects/${projectId}/pulse-links/${linkId}`
      );
      toast.success('Enlace revocado.');
      await load();
    } finally {
      setBusyLink(null);
    }
  }

  if (loading && !report) {
    return <div className="p-6 text-sm text-secondary">Calculando riesgos del Sprint...</div>;
  }
  if (!report) {
    return (
      <div className="p-6">
        <p className="text-sm text-secondary">No se pudo cargar el reporte de Autopilot.</p>
        <button onClick={() => void load()} className="mt-3 text-xs text-accent">
          Reintentar
        </button>
      </div>
    );
  }

  const summary = report.summary;
  const progress = summary.progress_percentage;

  return (
    <div className="mx-auto max-w-[1500px] p-5 lg:p-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-lg font-semibold text-primary">Autopilot de Entregas</h1>
          <p className="mt-1 text-xs text-muted">
            Predicción de riesgo del Sprint y rebalanceo inteligente de carga.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded-lg p-2 text-secondary hover:bg-surface-subtle hover:text-primary disabled:opacity-50"
          title="Actualizar riesgos"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <section className="mt-5 grid gap-4 rounded-xl border border-border-default bg-surface p-4 md:grid-cols-[1.05fr_1fr_1fr] md:items-center">
        <div>
          <p className="text-sm font-semibold text-primary">
            {report.sprint?.name || 'Sin Sprint activo'}
            <span
              className={`ml-2 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${riskStyles[report.sprint_risk_level]}`}
            >
              <AlertTriangle className="h-3 w-3" />
              {riskLabels[report.sprint_risk_level]}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-muted">
            {report.sprint?.goal || 'Meta y capacidad del Sprint'}
          </p>
        </div>
        <div className="space-y-2 text-[11px]">
          <p className="flex items-center gap-2 text-secondary">
            <Clock3 className="h-3.5 w-3.5 text-secondary" />
            {summary.days_remaining} días hábiles restantes
          </p>
          <p className="flex items-center gap-2 text-warning">
            <AlertTriangle className="h-3.5 w-3.5" />
            {summary.blocking_tasks} tareas bloqueadoras en riesgo
          </p>
          <p className="flex items-center gap-2 text-secondary">
            <UsersRound className="h-3.5 w-3.5" />
            Capacidad general: {summary.capacity_utilization}% utilizada
          </p>
        </div>
        <div>
          <p className="text-right text-xs font-medium text-secondary">
            {summary.total_points > 0
              ? `${summary.completed_points} / ${summary.total_points} pts completados (${progress}%)`
              : `${summary.completed_items} / ${summary.total_items} ítems completados (${progress}%)`}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-subtle">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary">
            Tareas en riesgo
            <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] text-secondary">
              {report.at_risk_items.length}
            </span>
          </h2>
          {report.at_risk_items.length ? (
            report.at_risk_items.map((item) => (
              <article
                key={item.id}
                className="mb-3 rounded-xl border border-border-default bg-surface p-3.5"
              >
                <p className="text-xs font-medium text-primary">
                  #{item.backlog_order} <span className="text-muted">{item.type}</span> · {item.title}
                </p>
                <div className="mt-2 flex items-center gap-2 text-[11px] text-secondary">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-subtle text-[11px] text-primary">
                    {initials(item.assignee_name)}
                  </span>
                  {item.assignee_name || 'Sin asignar'}
                  {item.assignee_email && <span className="text-muted">{item.assignee_email}</span>}
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-warning">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  {item.is_late && item.expected_delay_days > 0
                    ? `Retraso estimado: +${item.expected_delay_days} días de desviación`
                    : item.reason}
                </p>
                {item.is_late && (
                  <p className="mt-1 text-[11px] text-secondary">
                    Motivo: {item.reason} ({item.estimated_hours} h estimadas vs. {item.available_hours} h disponibles).
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.blocked_items.map((blocked) => (
                    <span
                      key={blocked.id}
                      className="inline-flex items-center gap-1 rounded border border-warning/25 bg-warning/10 px-2 py-1 text-[11px] text-warning"
                    >
                      <LockKeyhole className="h-3 w-3" />
                      Bloquea #{blocked.backlog_order}
                    </span>
                  ))}
                  {item.is_waiting_client && (
                    <span className="inline-flex items-center gap-1 rounded border border-accent/25 bg-accent/10 px-2 py-1 text-[11px] text-accent">
                      <Timer className="h-3 w-3" />
                      Esperando cliente
                    </span>
                  )}
                  {!item.blocked_items.length && !item.is_waiting_client && (
                    <span className="rounded border border-border-default px-2 py-1 text-[11px] text-muted">
                      Prioridad {item.priority}
                    </span>
                  )}
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-xl border border-border-default bg-surface p-8 text-center text-xs text-muted">
              <CheckCircle2 className="mx-auto mb-2 h-5 w-5 text-success" />
              Sin riesgos detectados
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-sm font-semibold text-primary">
            Rebalanceo en 1 clic <span className="text-[11px] font-normal text-muted">(Sugerencias)</span>
          </h2>
          {report.rebalance_suggestions.length ? (
            report.rebalance_suggestions.map((suggestion) => (
              <article
                key={suggestion.work_item_id}
                className="mb-3 rounded-xl border border-border-default bg-surface p-3.5"
              >
                <p className="text-xs font-medium text-primary">
                  Reasignar #{suggestion.backlog_order} de {suggestion.from_user_name || 'Sin asignar'} →{' '}
                  {suggestion.to_user_name}
                </p>
                <p className="mt-1.5 text-[11px] text-secondary">
                  {suggestion.to_user_name} tiene {suggestion.available_days} días hábiles disponibles
                  ({suggestion.active_tasks} tareas activas, capacidad {suggestion.capacity_utilization}%).
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {suggestion.unblocks.map((item) => (
                    <span
                      key={item.id}
                      className="rounded-full bg-success/10 px-2 py-1 text-[11px] text-success"
                    >
                      Desbloquea #{item.backlog_order}
                    </span>
                  ))}
                  <span className="rounded-full bg-success/10 px-2 py-1 text-[11px] text-success">
                    Tiempo estimado de resolución: {suggestion.estimated_resolution_hours} h
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busyItem === suggestion.work_item_id}
                  onClick={() => void applyRebalance(suggestion)}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-accent px-3 py-2 text-xs font-medium text-accent-fg hover:bg-accent disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {busyItem === suggestion.work_item_id ? 'Aplicando...' : 'Aplicar rebalanceo'}
                </button>
              </article>
            ))
          ) : (
            <div className="rounded-xl border border-border-default bg-surface p-6 text-xs text-muted">
              No hay un miembro con capacidad suficiente para las tareas en riesgo.
            </div>
          )}
        </section>
      </div>

      <section className="mt-5 rounded-xl border border-border-default bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-surface-subtle p-2 text-secondary">
              <Link2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-xs font-semibold text-primary">
                Client Pulse Link <span className="font-normal text-muted">(Portal de solo lectura para clientes)</span>
              </h2>
              <p className="mt-1 text-[11px] text-muted">
                {links.find((link) => link.is_active && !link.is_expired)
                      ? `Enlace público activo · Expira el ${new Date(links.find((link) => link.is_active && !link.is_expired)!.expires_at).toLocaleDateString()} · Acceso seguro de solo lectura`
                  : 'Comparte el progreso del Sprint sin crear una cuenta para el cliente.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canManagePulseLinks && links.filter((link) => link.is_active && !link.is_expired).map((link) => (
              <React.Fragment key={link.id}>
                <button
                  type="button"
                  disabled={busyLink === link.id}
                  onClick={() => void copyExistingLink(link.id)}
                  title="Genera una nueva URL y deja de funcionar el enlace anterior"
                  className="flex items-center gap-1.5 rounded-md border border-border-default px-3 py-1.5 text-[11px] text-secondary hover:bg-surface-subtle disabled:opacity-50"
                >
                  <Copy className="h-3 w-3" />
                  {busyLink === link.id ? 'Generando...' : 'Copiar enlace'}
                </button>
                <button
                  type="button"
                  disabled={busyLink === link.id}
                  onClick={() => void revokePulseLink(link.id)}
                  className="flex items-center gap-1.5 rounded-md border border-danger/30 px-3 py-1.5 text-[11px] text-danger hover:bg-danger/10 disabled:opacity-50"
                >
                  <XCircle className="h-3 w-3" />
                  Revocar
                </button>
              </React.Fragment>
            ))}
            {canManagePulseLinks && <input
              aria-label="Etiqueta del enlace"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              className="w-24 rounded-md border border-border-default bg-canvas px-2 py-1.5 text-[11px] text-primary"
            />}
            {canManagePulseLinks && <input
              aria-label="Fecha de expiración"
              type="datetime-local"
              value={expires}
              onChange={(event) => setExpires(event.target.value)}
              className="rounded-md border border-border-default bg-canvas px-2 py-1.5 text-[11px] text-primary"
            />}
            {canManagePulseLinks && <button
              type="button"
              onClick={() => void createPulseLink()}
              className="flex items-center gap-1.5 rounded-md border border-border-default px-3 py-1.5 text-[11px] text-primary hover:bg-surface-subtle"
            >
              <Link2 className="h-3 w-3" />
              Generar enlace
            </button>}
          </div>
        </div>
        {lastGeneratedUrl && (
          <p className="mt-3 truncate rounded-md border border-border-default bg-canvas px-3 py-2 font-mono text-[11px] text-accent">
            {lastGeneratedUrl}
          </p>
        )}
      </section>
    </div>
  );
}
