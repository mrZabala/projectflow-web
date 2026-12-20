import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { FolderTree, Plus, Trash2 } from 'lucide-react';
import { api } from '../../../../api/client';
import { Can } from '../../../../components/ui/Can';
import { Modal } from '../../../../components/ui/Modal';
import { useManagerContext } from '../../components/ManagerLayout';
import { useConfirm } from '../../../../context/ConfirmContext';
import { AreaPathItem } from '../../types';

export function AreaPathsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();
  const confirm = useConfirm();

  const [flat, setFlat] = useState<AreaPathItem[]>([]);
  const [tree, setTree] = useState<AreaPathItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAreas = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/companies/${activeCompany.id}/projects/${projectId}/area-paths`
      );
      setFlat(data.data || []);
      setTree(data.tree || []);
    } finally {
      setLoading(false);
    }
  }, [activeCompany, projectId]);

  useEffect(() => {
    loadAreas();
  }, [loadAreas]);

  function openCreate(defaultParentId = '') {
    setName('');
    setParentId(defaultParentId);
    setModalOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCompany || !projectId) return;
    setSaving(true);
    try {
      await api.post(`/api/companies/${activeCompany.id}/projects/${projectId}/area-paths`, {
        name: name.trim(),
        parent_id: parentId || null,
      });
      toast.success('Área creada correctamente.');
      setModalOpen(false);
      loadAreas();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(node: AreaPathItem) {
    if (!activeCompany || !projectId) return;
    if (!(await confirm({ title: 'Eliminar área', message: `¿Eliminar el área "${node.full_path}" y sus sub-áreas?`, confirmLabel: 'Eliminar' }))) return;
    await api.delete(
      `/api/companies/${activeCompany.id}/projects/${projectId}/area-paths/${node.id}`
    );
    toast.success('Área eliminada.');
    loadAreas();
  }

  function renderNode(node: AreaPathItem, depth = 0) {
    return (
      <div key={node.id}>
        <div
          className="flex items-center justify-between gap-3 border-b border-border-default/70 px-4 py-3 hover:bg-surface-subtle/60 transition"
          style={{ paddingLeft: `${16 + depth * 24}px` }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderTree className="h-4 w-4 text-accent shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-primary truncate">{node.name}</p>
              <p className="text-[11px] text-muted font-mono truncate">{node.full_path}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="rounded bg-canvas border border-border-default px-2 py-0.5 text-[11px] text-secondary tabular-nums">
              {node.work_items_count ?? 0} ítems
            </span>
            <Can permission="board.configure">
              <button
                type="button"
                onClick={() => openCreate(node.id)}
                className="inline-flex items-center gap-1 rounded border border-border-default bg-canvas px-2 py-1 text-[11px] text-secondary hover:border-accent/50 hover:text-primary transition"
              >
                <Plus className="h-3 w-3" />
                <span>Sub-área</span>
              </button>
              <button
                type="button"
                onClick={() => handleDelete(node)}
                className="rounded p-1.5 text-secondary hover:bg-danger/10 hover:text-danger transition"
                title="Eliminar área"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </Can>
          </div>
        </div>
        {node.children && node.children.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  }

  if (!activeCompany || !projectId) return null;

  return (
    <div className="p-5 sm:p-6 max-w-[1000px] mx-auto space-y-5">
      <nav className="flex items-center gap-2 text-xs text-secondary">
        <Link to="/manager/projects" className="hover:text-primary">
          {activeCompany.name}
        </Link>
        <span>/</span>
        <span className="text-secondary">{activeProject?.name || 'Proyecto'}</span>
        <span>/</span>
        <span className="text-primary font-medium">Area Paths</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary flex items-center gap-2">
            <FolderTree className="h-5 w-5 text-accent" />
            <span>Area Paths</span>
          </h1>
          <p className="text-xs text-secondary mt-0.5">
            Organiza tus Work Items por módulos, equipos o componentes funcionales.
          </p>
        </div>

        <Can permission="board.configure">
          <button
            type="button"
            onClick={() => openCreate('')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva área</span>
          </button>
        </Can>
      </div>

      <div className="overflow-hidden rounded-xl border border-border-default bg-surface">
        {loading ? (
          <div className="p-8 text-center text-xs text-secondary">Cargando áreas...</div>
        ) : tree.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted">
            No hay áreas definidas en este proyecto.
          </div>
        ) : (
          tree.map((node) => renderNode(node))
        )}
      </div>

      <Modal
        open={modalOpen}
        title={parentId ? 'Crear sub-área' : 'Nueva área'}
        maxWidthClass="max-w-md"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Área padre</label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-xs text-primary focus:border-accent focus:outline-none"
            >
              <option value="">Ninguna (área raíz)</option>
              {flat.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.full_path}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">Nombre *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value.replace(/\//g, ''))}
              placeholder="Backend"
              className="h-10 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-default">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs text-primary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {saving ? 'Creando...' : 'Crear área'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
