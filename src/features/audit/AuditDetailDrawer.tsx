import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { AuditSeverity } from '../../constants/enums';

export interface AuditLogItem {
  id: string;
  company_id: string | null;
  project_id: string | null;
  actor_id: string | null;
  actor_role: string;
  actor_email: string | null;
  actor_name: string | null;
  company_name?: string | null;
  project_name?: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  changes_json: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  } | null;
  metadata: {
    ip?: string | null;
    user_agent?: string | null;
    request_id?: string | null;
    origin?: string | null;
    entity_label?: string | null;
    reason?: string | null;
    [key: string]: unknown;
  };
  severity: AuditSeverity;
  created_at: string;
}

export function getSeverityBadgeClass(severity: AuditSeverity) {
  if (severity === AuditSeverity.CRITICAL) {
    return 'border-danger/40 bg-danger/15 text-danger';
  }
  if (severity === AuditSeverity.WARNING) {
    return 'border-warning/40 bg-warning/15 text-warning';
  }
  return 'border-border-default bg-surface-subtle text-secondary';
}

function getInitials(name?: string | null, role?: string) {
  if (role === 'SYSTEM') return 'SY';
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

function formatVal(val: unknown): string {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'string') return val;
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function summarizeUserAgent(ua?: string | null): string {
  if (!ua) return '—';
  let browser = 'Browser';
  if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Chrome/')) browser = 'Chrome';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Safari/')) browser = 'Safari';

  let os = '';
  if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS X')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';

  return os ? `${browser} / ${os}` : browser;
}

export function AuditDetailDrawer({
  log,
  onClose,
}: {
  log: AuditLogItem | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!log) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [log, onClose]);

  if (!log) return null;

  const displayName =
    log.actor_role === 'SYSTEM'
      ? 'Sistema (TamoEnWork)'
      : log.actor_name || log.actor_email || 'Usuario';

  const before = log.changes_json?.before || {};
  const after = log.changes_json?.after || {};
  const diffKeys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));

  const entityLabel =
    log.metadata?.entity_label ||
    (log.entity_id ? `${log.entity_type} #${log.entity_id.slice(0, 8)}` : log.entity_type);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-[460px] h-full flex flex-col border-l border-border-default bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border-default px-6 py-5">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-primary">Detalle de Auditoría</h2>
            <p className="mt-0.5 text-[11px] font-mono text-secondary truncate">
              Evento: {log.action} (ID: evt_{log.id.slice(0, 6)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="rounded-lg p-1 text-secondary hover:bg-surface-subtle hover:text-primary transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Actor & metadata card */}
          <div className="rounded-xl border border-border-default bg-surface p-4 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-border-default/80">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-hover text-xs font-semibold text-accent-fg">
                {getInitials(log.actor_name, log.actor_role)}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-primary truncate">{displayName}</p>
                <p className="text-[11px] text-secondary truncate">
                  {log.actor_email || '—'} · {log.actor_role}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-[110px_1fr] gap-y-2.5 text-xs">
              <dt className="text-secondary">Fecha:</dt>
              <dd className="text-primary tabular-nums">
                {new Date(log.created_at).toLocaleString()}
              </dd>

              <dt className="text-secondary">Dirección IP:</dt>
              <dd className="text-primary font-mono text-[11px]">
                {log.metadata?.ip || '—'}
              </dd>

              <dt className="text-secondary">Navegador:</dt>
              <dd className="text-primary">{summarizeUserAgent(log.metadata?.user_agent)}</dd>

              {log.company_name && (
                <>
                  <dt className="text-secondary">Empresa:</dt>
                  <dd className="text-primary">{log.company_name}</dd>
                </>
              )}

              {log.project_name && (
                <>
                  <dt className="text-secondary">Proyecto:</dt>
                  <dd className="text-primary">{log.project_name}</dd>
                </>
              )}

              <dt className="text-secondary">Entidad:</dt>
              <dd className="text-primary break-words">{entityLabel}</dd>

              <dt className="text-secondary">Severidad:</dt>
              <dd>
                <span
                  className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClass(
                    log.severity
                  )}`}
                >
                  {log.severity}
                </span>
              </dd>
            </dl>
          </div>

          {/* Diff section */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              Cambios detectados
            </p>
            <div className="rounded-xl border border-border-default bg-canvas p-4 space-y-3">
              <p className="text-xs font-semibold text-primary">
                Cambios detectados (Antes → Después)
              </p>

              {diffKeys.length === 0 ? (
                <p className="text-xs text-muted">
                  Este evento no registró cambios de campos anteriores/posteriores.
                </p>
              ) : (
                <div className="space-y-3">
                  {diffKeys.map((key) => (
                    <div key={key} className="space-y-1">
                      <p className="text-[11px] font-mono text-secondary">{key}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="rounded-md border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[11px] font-mono text-danger break-all">
                          − {formatVal(before[key])}
                        </div>
                        <div className="rounded-md border border-success/30 bg-success/10 px-2.5 py-1.5 text-[11px] font-mono text-success break-all">
                          + {formatVal(after[key])}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Technical footer card */}
          <div className="rounded-xl border border-border-default bg-surface p-4">
            <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-xs">
              <dt className="text-secondary">Request ID:</dt>
              <dd className="text-primary font-mono text-[11px]">
                {log.metadata?.request_id || '—'}
              </dd>
              <dt className="text-secondary">Origen:</dt>
              <dd className="text-primary">{log.metadata?.origin || 'Web Client'}</dd>
              {log.metadata?.reason && (
                <>
                  <dt className="text-secondary">Motivo:</dt>
                  <dd className="text-primary">{String(log.metadata.reason)}</dd>
                </>
              )}
            </dl>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-border-default px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle transition"
          >
            Cerrar
          </button>
        </div>
      </aside>
    </div>
  );
}
