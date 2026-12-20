import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../../api/client';
import { Modal } from '../../../components/ui/Modal';
import { WorkItemType } from '../../../constants/enums';
import { AreaPathItem } from '../types';

interface BulkAddTasksModalProps {
  open: boolean;
  companyId: string;
  projectId: string;
  backlogId: string | null;
  areaPaths: AreaPathItem[];
  onClose: () => void;
  onCreated: () => void;
}

function parseTitles(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '').trim())
    .filter(Boolean);
}

export function BulkAddTasksModal({
  open,
  companyId,
  projectId,
  backlogId,
  areaPaths,
  onClose,
  onCreated,
}: BulkAddTasksModalProps) {
  const [lines, setLines] = useState('');
  const [type, setType] = useState<WorkItemType>(WorkItemType.TASK);
  const [priority, setPriority] = useState(2);
  const [areaPathId, setAreaPathId] = useState('');
  const [saving, setSaving] = useState(false);
  const titles = useMemo(() => parseTitles(lines), [lines]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!titles.length || titles.length > 200) return;
    setSaving(true);
    try {
      await api.post(`/api/companies/${companyId}/projects/${projectId}/work-items/bulk`, {
        backlog_id: backlogId,
        area_path_id: areaPathId || null,
        default_type: type,
        default_priority: priority,
        items: titles.map((title) => ({ title })),
      });
      toast.success(`${titles.length} tarea(s) creadas.`);
      setLines('');
      onClose();
      onCreated();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Pegado masivo de tareas"
      subtitle="Pega una tarea por línea. Se admiten viñetas y numeración."
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium text-secondary">
            Tipo predeterminado
            <select
              value={type}
              onChange={(event) => setType(event.target.value as WorkItemType)}
              className="mt-1 h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary"
            >
              {Object.values(WorkItemType).map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-secondary">
            Prioridad predeterminada
            <select
              value={priority}
              onChange={(event) => setPriority(Number(event.target.value))}
              className="mt-1 h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary"
            >
              <option value={1}>1 — Crítica</option>
              <option value={2}>2 — Alta</option>
              <option value={3}>3 — Media</option>
              <option value={4}>4 — Baja</option>
            </select>
          </label>
          <label className="text-xs font-medium text-secondary">
            Área
            <select
              value={areaPathId}
              onChange={(event) => setAreaPathId(event.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary"
            >
              <option value="">Sin área</option>
              {areaPaths.map((area) => (
                <option key={area.id} value={area.id}>{area.full_path}</option>
              ))}
            </select>
          </label>
        </div>
        <textarea
          autoFocus
          rows={12}
          value={lines}
          onChange={(event) => setLines(event.target.value)}
          placeholder={'Diseñar la pantalla de inicio\\n- Crear endpoint de reportes\\n3. Validar experiencia móvil'}
          className="w-full resize-y rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <div className="flex items-center justify-between border-t border-border-default pt-3">
          <span className={`text-xs ${titles.length > 200 ? 'text-danger' : 'text-secondary'}`}>
            {titles.length} tareas detectadas{titles.length > 200 ? ' (máximo 200 por envío)' : ''}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-9 rounded-lg border border-border-default px-4 text-xs text-primary">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || titles.length === 0 || titles.length > 200}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50"
            >
              {saving ? 'Creando...' : `Crear ${titles.length} tareas`}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
