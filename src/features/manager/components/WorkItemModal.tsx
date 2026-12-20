import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../../api/client';
import { Modal } from '../../../components/ui/Modal';
import { ProcessTemplate, WorkItemState, WorkItemType } from '../../../constants/enums';
import { getProcessTemplateConfig } from '../config/processTemplates';
import { AreaPathItem, ProjectMemberItem, SprintItem, WorkItemRow } from '../types';

interface WorkItemModalProps {
  open: boolean;
  companyId: string;
  projectId: string;
  processTemplate?: ProcessTemplate;
  showSprintSelection?: boolean;
  editingItem?: WorkItemRow | null;
  defaultParentId?: string | null;
  defaultType?: WorkItemType;
  defaultSprintId?: string | null;
  defaultBacklogId?: string | null;
  defaultState?: WorkItemState;
  onClose: () => void;
  onSaved: () => void;
}

export function WorkItemModal({
  open,
  companyId,
  projectId,
  processTemplate,
  showSprintSelection = true,
  editingItem = null,
  defaultParentId = null,
  defaultType = WorkItemType.USER_STORY,
  defaultSprintId = null,
  defaultBacklogId = null,
  defaultState = WorkItemState.NEW,
  onClose,
  onSaved,
}: WorkItemModalProps) {
  const tpl = getProcessTemplateConfig(processTemplate);
  const canSelectSprint = showSprintSelection && tpl.hasSprints;
  const [type, setType] = useState<WorkItemType>(WorkItemType.USER_STORY);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [state, setState] = useState<WorkItemState>(WorkItemState.NEW);
  const [priority, setPriority] = useState(2);
  const [areaPathId, setAreaPathId] = useState('');
  const [sprintId, setSprintId] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [storyPoints, setStoryPoints] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [members, setMembers] = useState<ProjectMemberItem[]>([]);
  const [sprints, setSprints] = useState<SprintItem[]>([]);
  const [areaPaths, setAreaPaths] = useState<AreaPathItem[]>([]);

  useEffect(() => {
    if (!open) return;

    if (editingItem) {
      setType(editingItem.type);
      setTitle(editingItem.title);
      setDescription(editingItem.description || '');
      setState(editingItem.state);
      setPriority(editingItem.priority);
      setAreaPathId(editingItem.area_path_id || '');
      setSprintId(editingItem.sprint_id || '');
      setAssignedTo(editingItem.assigned_to || '');
      setStoryPoints(editingItem.story_points !== null && editingItem.story_points !== undefined ? String(editingItem.story_points) : '');
      setEstimatedHours(editingItem.estimated_hours !== null && editingItem.estimated_hours !== undefined ? String(editingItem.estimated_hours) : '');
    } else {
      setType(defaultParentId ? WorkItemType.TASK : defaultType);
      setTitle('');
      setDescription('');
      setState(defaultState);
      setPriority(2);
      setAreaPathId('');
      setSprintId(defaultSprintId || '');
      setAssignedTo('');
      setStoryPoints('');
      setEstimatedHours('');
    }

    Promise.all([
      api.get(`/api/companies/${companyId}/projects/${projectId}/members`, { params: { page: 1, limit: 100 } }),
      api.get(`/api/companies/${companyId}/projects/${projectId}/sprints`),
      api.get(`/api/companies/${companyId}/projects/${projectId}/area-paths`),
    ])
      .then(([memRes, sprRes, areaRes]) => {
        setMembers(memRes.data?.data || []);
        setSprints(sprRes.data?.data || []);
        setAreaPaths(areaRes.data?.data || []);
      })
      .catch(() => {});
  }, [open, editingItem, companyId, projectId, defaultParentId, defaultType, defaultSprintId, defaultState]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        type,
        title: title.trim(),
        description: description.trim() || null,
        state,
        priority: Number(priority),
        area_path_id: areaPathId || null,
        sprint_id: sprintId || null,
        backlog_id: editingItem ? editingItem.backlog_id ?? null : defaultBacklogId || null,
        assigned_to: assignedTo || null,
        ...(!editingItem && defaultParentId ? { parent_id: defaultParentId } : {}),
        story_points: storyPoints.trim() === '' ? null : Number(storyPoints),
        estimated_hours: estimatedHours.trim() === '' ? null : Number(estimatedHours),
      };

      if (editingItem) {
        await api.patch(
          `/api/companies/${companyId}/projects/${projectId}/work-items/${editingItem.id}`,
          payload
        );
        toast.success('Work Item actualizado.');
      } else {
        await api.post(`/api/companies/${companyId}/projects/${projectId}/work-items`, payload);
        toast.success('Work Item creado.');
      }
      onClose();
      onSaved();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={editingItem ? 'Editar Work Item' : defaultParentId ? 'Nueva tarea hija' : 'Nuevo Work Item'}
      subtitle="Solo puedes asignar tareas a miembros activos de este proyecto."
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Tipo</label>
            <select
              disabled={Boolean(defaultParentId)}
              value={type}
              onChange={(e) => setType(e.target.value as WorkItemType)}
              className="h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
            >
              {!defaultParentId && <option value={WorkItemType.EPIC}>EPIC</option>}
              {!defaultParentId && <option value={WorkItemType.USER_STORY}>{tpl.storyLabel}</option>}
              {!defaultParentId && <option value={WorkItemType.ISSUE}>ISSUE</option>}
              <option value={WorkItemType.TASK}>TASK</option>
              {!defaultParentId && <option value={WorkItemType.BUG}>BUG</option>}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Estado</label>
            <select
              value={state}
              onChange={(e) => setState(e.target.value as WorkItemState)}
              className="h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
            >
              <option value={WorkItemState.NEW}>{tpl.stateLabels[WorkItemState.NEW]}</option>
              <option value={WorkItemState.ACTIVE}>{tpl.stateLabels[WorkItemState.ACTIVE]}</option>
              <option value={WorkItemState.RESOLVED}>{tpl.stateLabels[WorkItemState.RESOLVED]}</option>
              <option value={WorkItemState.CLOSED}>{tpl.stateLabels[WorkItemState.CLOSED]}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Prioridad</label>
            <select
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
            >
              <option value={1}>1 — Crítica</option>
              <option value={2}>2 — Alta</option>
              <option value={3}>3 — Media</option>
              <option value={4}>4 — Baja</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-secondary">Título *</label>
          <input
            required
            maxLength={255}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Como usuario quiero..."
            className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-secondary">Descripción</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Criterios de aceptación o detalles técnicos..."
            className="w-full rounded-lg border border-border-default bg-canvas p-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none resize-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-secondary">
            Asignado a <span className="text-muted font-normal">(miembros del proyecto)</span>
          </label>
          <select
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            className="h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
          >
            <option value="">Sin asignar</option>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.full_name} — {m.email} ({m.role_name})
              </option>
            ))}
          </select>
        </div>

        <div className={`grid grid-cols-1 ${canSelectSprint ? 'sm:grid-cols-2' : ''} gap-3`}>
          {canSelectSprint && (
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">
                {tpl.sprintsNavLabel === 'Iteraciones' ? 'Iteración' : 'Sprint'}
              </label>
              <select
                value={sprintId}
                onChange={(e) => setSprintId(e.target.value)}
                className="h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
              >
                <option value="">Backlog (sin sprint)</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.status})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Area Path</label>
            <select
              value={areaPathId}
              onChange={(e) => setAreaPathId(e.target.value)}
              className="h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
            >
              <option value="">Sin área específica</option>
              {areaPaths.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.full_path}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Story Points</label>
            <input
              type="number"
              min={0}
              step="0.5"
              value={storyPoints}
              onChange={(e) => setStoryPoints(e.target.value)}
              placeholder="Ej: 5"
              className="h-9 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Horas estimadas</label>
            <input
              type="number"
              min={0}
              step="0.5"
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
              placeholder="Ej: 4"
              className="h-9 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-default">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
          >
            {submitting ? 'Guardando...' : editingItem ? 'Guardar cambios' : 'Crear Work Item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
