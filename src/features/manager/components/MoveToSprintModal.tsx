import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../../api/client';
import { Modal } from '../../../components/ui/Modal';
import { SprintStatus } from '../../../constants/enums';
import { ProjectMemberItem, SprintItem } from '../types';

type AssignmentStrategy = 'KEEP' | 'UNASSIGNED' | 'ROUND_ROBIN';

interface MoveToSprintModalProps {
  open: boolean;
  companyId: string;
  projectId: string;
  backlogId: string | null;
  itemIds: string[];
  sprints: SprintItem[];
  members: ProjectMemberItem[];
  onClose: () => void;
  onMoved: () => void;
}

function formatDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function MoveToSprintModal({
  open,
  companyId,
  projectId,
  backlogId,
  itemIds,
  sprints,
  members,
  onClose,
  onMoved,
}: MoveToSprintModalProps) {
  const availableSprints = useMemo(
    () => sprints.filter((sprint) =>
      sprint.status === SprintStatus.PLANNED || sprint.status === SprintStatus.ACTIVE
    ),
    [sprints]
  );
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [sprintId, setSprintId] = useState('');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [startDate, setStartDate] = useState(formatDate(new Date()));
  const [endDate, setEndDate] = useState(formatDate(new Date(Date.now() + 14 * 86400000)));
  const [participants, setParticipants] = useState<string[]>([]);
  const [strategy, setStrategy] = useState<AssignmentStrategy>('KEEP');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(availableSprints.length ? 'existing' : 'new');
    setSprintId(availableSprints[0]?.id || '');
    setName('');
    setGoal('');
    setStartDate(formatDate(new Date()));
    setEndDate(formatDate(new Date(Date.now() + 14 * 86400000)));
    setParticipants([]);
    setStrategy('KEEP');
  }, [open, availableSprints]);

  function toggleParticipant(id: string) {
    setParticipants((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!itemIds.length || (mode === 'existing' && !sprintId)) return;
    setSaving(true);
    try {
      const path = backlogId
        ? `/api/companies/${companyId}/projects/${projectId}/backlogs/${backlogId}/move-to-sprint`
        : `/api/companies/${companyId}/projects/${projectId}/backlog/move-to-sprint`;
      const { data } = await api.post(path, {
        item_ids: itemIds,
        ...(mode === 'existing'
          ? { sprint_id: sprintId }
          : { new_sprint: { name: name.trim(), goal: goal.trim() || undefined, start_date: startDate, end_date: endDate } }),
        participant_ids: participants,
        assignment_strategy: strategy,
      });
      toast.success(data.message || `${itemIds.length} tarea(s) asignadas al Sprint.`);
      onClose();
      onMoved();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Planificar Sprint"
      subtitle={`${itemIds.length} tarea(s) seleccionadas · elige el Sprint y su equipo`}
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex gap-2 border-b border-border-default pb-3">
          <button type="button" onClick={() => setMode('existing')} className={`rounded-lg px-3 py-2 text-xs ${mode === 'existing' ? 'bg-accent/15 text-accent' : 'text-secondary hover:bg-surface-subtle'}`}>
            Sprint existente
          </button>
          <button type="button" onClick={() => setMode('new')} className={`rounded-lg px-3 py-2 text-xs ${mode === 'new' ? 'bg-accent/15 text-accent' : 'text-secondary hover:bg-surface-subtle'}`}>
            Crear nuevo Sprint
          </button>
        </div>

        {mode === 'existing' ? (
          <label className="block text-xs font-medium text-secondary">
            Sprint destino
            <select required value={sprintId} onChange={(event) => setSprintId(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary">
              <option value="">Selecciona un Sprint</option>
              {availableSprints.map((sprint) => <option key={sprint.id} value={sprint.id}>{sprint.name} ({sprint.status})</option>)}
            </select>
          </label>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-secondary sm:col-span-2">
              Nombre
              <input required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
            </label>
            <label className="text-xs font-medium text-secondary">
              Inicio
              <input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary" />
            </label>
            <label className="text-xs font-medium text-secondary">
              Fin
              <input required type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary" />
            </label>
            <label className="text-xs font-medium text-secondary sm:col-span-2">
              Objetivo
              <input maxLength={500} value={goal} onChange={(event) => setGoal(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
            </label>
          </div>
        )}

        <fieldset>
          <legend className="mb-2 text-xs font-semibold text-primary">Participantes del Sprint</legend>
          <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border border-border-default p-3 sm:grid-cols-2">
            {members.map((member) => (
              <label key={member.user_id} className="flex items-center gap-2 text-xs text-secondary">
                <input type="checkbox" checked={participants.includes(member.user_id)} onChange={() => toggleParticipant(member.user_id)} />
                <span className="truncate">{member.full_name} <span className="text-muted">· {member.role_name}</span></span>
              </label>
            ))}
            {!members.length && <span className="text-xs text-muted">No hay miembros de proyecto disponibles.</span>}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="mb-2 text-xs font-semibold text-primary">Asignación de tareas</legend>
          {([
            ['KEEP', 'Mantener asignación actual'],
            ['UNASSIGNED', 'Dejar sin asignar'],
            ['ROUND_ROBIN', 'Repartir entre participantes'],
          ] as const).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-xs text-secondary">
              <input type="radio" name="assignment-strategy" value={value} checked={strategy === value} onChange={() => setStrategy(value)} />
              {label}
            </label>
          ))}
          {strategy === 'ROUND_ROBIN' && participants.length === 0 && (
            <p className="text-xs text-warning">Selecciona al menos un participante para repartir las tareas.</p>
          )}
        </fieldset>

        <div className="flex justify-end gap-2 border-t border-border-default pt-3">
          <button type="button" onClick={onClose} className="h-9 rounded-lg border border-border-default px-4 text-xs text-primary">Cancelar</button>
          <button
            type="submit"
            disabled={saving || !itemIds.length || (mode === 'existing' && !sprintId) || (mode === 'new' && endDate < startDate) || (strategy === 'ROUND_ROBIN' && participants.length === 0)}
            className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50"
          >
            {saving ? 'Planificando...' : `Mover ${itemIds.length} tareas al Sprint`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
