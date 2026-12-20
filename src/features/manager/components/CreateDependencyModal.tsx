import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ArrowDown, Link2, Search } from 'lucide-react';
import { api } from '../../../api/client';
import { Modal } from '../../../components/ui/Modal';
import { WorkItemRow } from '../types';

interface CreateDependencyModalProps {
  open: boolean;
  companyId: string;
  projectId: string;
  defaultBlockerId?: string;
  defaultBlockedId?: string;
  onClose: () => void;
  onCreated: () => void;
}

function formatOption(item: WorkItemRow) {
  return `#${item.backlog_order} [${item.type}] ${item.title}`;
}

export function CreateDependencyModal({
  open,
  companyId,
  projectId,
  defaultBlockerId = '',
  defaultBlockedId = '',
  onClose,
  onCreated,
}: CreateDependencyModalProps) {
  const [items, setItems] = useState<WorkItemRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [blockerQuery, setBlockerQuery] = useState('');
  const [blockedQuery, setBlockedQuery] = useState('');
  const [blockerId, setBlockerId] = useState(defaultBlockerId);
  const [blockedId, setBlockedId] = useState(defaultBlockedId);

  useEffect(() => {
    if (!open) return;
    setBlockerId(defaultBlockerId);
    setBlockedId(defaultBlockedId);
    setBlockerQuery('');
    setBlockedQuery('');
    setLoading(true);
    api
      .get(`/api/companies/${companyId}/projects/${projectId}/work-items`)
      .then(({ data }) => setItems(data?.data || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [open, companyId, projectId, defaultBlockerId, defaultBlockedId]);

  const filteredBlockers = useMemo(() => {
    const q = blockerQuery.trim().toLowerCase();
    return items.filter(
      (i) =>
        i.id !== blockedId &&
        (!q ||
          i.title.toLowerCase().includes(q) ||
          `#${i.backlog_order}`.includes(q) ||
          i.type.toLowerCase().includes(q))
    );
  }, [items, blockedId, blockerQuery]);

  const filteredBlocked = useMemo(() => {
    const q = blockedQuery.trim().toLowerCase();
    return items.filter(
      (i) =>
        i.id !== blockerId &&
        (!q ||
          i.title.toLowerCase().includes(q) ||
          `#${i.backlog_order}`.includes(q) ||
          i.type.toLowerCase().includes(q))
    );
  }, [items, blockerId, blockedQuery]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!blockerId || !blockedId) {
      toast.error('Selecciona ambas tareas.');
      return;
    }
    if (blockerId === blockedId) {
      toast.error('Una tarea no puede bloquearse a sí misma.');
      return;
    }
    setSaving(true);
    try {
      await api.post(`/api/companies/${companyId}/projects/${projectId}/dependencies`, {
        blocker_item_id: blockerId,
        blocked_item_id: blockedId,
      });
      toast.success('Dependencia creada correctamente.');
      onCreated();
      onClose();
    } catch {
      // Interceptor muestra Toast con el error exacto (ej. ciclo o duplicado)
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Nueva dependencia"
      subtitle="Define qué tarea debe terminarse primero para desbloquear otra."
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Blocker selector */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-primary">
            Tarea que bloquea (predecesora) *
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={blockerQuery}
              onChange={(e) => setBlockerQuery(e.target.value)}
              placeholder="Buscar por #ID o título..."
              className="h-8 w-full rounded-t-lg border border-b-0 border-border-default bg-inset pl-8 pr-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>
          <select
            required
            disabled={loading}
            size={4}
            value={blockerId}
            onChange={(e) => setBlockerId(e.target.value)}
            className="w-full rounded-b-lg border border-border-default bg-canvas p-1 text-xs text-primary focus:border-accent focus:outline-none"
          >
            {filteredBlockers.length === 0 ? (
              <option disabled value="">
                {loading ? 'Cargando tareas...' : 'Sin coincidencias'}
              </option>
            ) : (
              filteredBlockers.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                  className="rounded px-2 py-1.5 checked:bg-accent checked:text-accent-fg"
                >
                  {formatOption(item)} ({item.state})
                </option>
              ))
            )}
          </select>
        </div>

        {/* Arrow indicator */}
        <div className="flex items-center justify-center gap-2 text-[11px] font-medium text-warning/90">
          <span className="h-px flex-1 bg-surface-subtle" />
          <span className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-0.5">
            <ArrowDown className="h-3 w-3" />
            <span>bloquea a</span>
          </span>
          <span className="h-px flex-1 bg-surface-subtle" />
        </div>

        {/* Blocked selector */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-primary">
            Tarea bloqueada (en espera) *
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={blockedQuery}
              onChange={(e) => setBlockedQuery(e.target.value)}
              placeholder="Buscar por #ID o título..."
              className="h-8 w-full rounded-t-lg border border-b-0 border-border-default bg-inset pl-8 pr-3 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>
          <select
            required
            disabled={loading}
            size={4}
            value={blockedId}
            onChange={(e) => setBlockedId(e.target.value)}
            className="w-full rounded-b-lg border border-border-default bg-canvas p-1 text-xs text-primary focus:border-accent focus:outline-none"
          >
            {filteredBlocked.length === 0 ? (
              <option disabled value="">
                {loading ? 'Cargando tareas...' : 'Sin coincidencias'}
              </option>
            ) : (
              filteredBlocked.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                  className="rounded px-2 py-1.5 checked:bg-accent checked:text-accent-fg"
                >
                  {formatOption(item)} ({item.state})
                </option>
              ))
            )}
          </select>
        </div>

        <p className="text-[11px] text-secondary">
          El sistema valida automáticamente que no se creen bloqueos circulares. Cuando la tarea
          predecesora pase a <span className="text-primary">Resolved</span> o{' '}
          <span className="text-primary">Closed</span>, el bloqueo se liberará automáticamente.
        </p>

        <div className="flex justify-end gap-2 border-t border-border-default pt-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle transition"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || !blockerId || !blockedId}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-50"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>{saving ? 'Guardando...' : 'Crear dependencia'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
