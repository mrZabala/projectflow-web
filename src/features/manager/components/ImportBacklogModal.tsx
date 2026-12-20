import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { api } from '../../../api/client';
import { WorkItemState, WorkItemType } from '../../../constants/enums';
import { Badge } from '../../../components/ui/Badge';
import { BacklogItem, ImportPreviewItem, ImportWorkItemData, SprintItem } from '../types';

interface ImportBacklogModalProps {
  open: boolean;
  companyId: string;
  projectId: string;
  projectName: string;
  defaultBacklogId?: string | null;
  onClose: () => void;
  onImported: () => void;
}

const VALID_TYPES = new Set<string>(Object.values(WorkItemType));
const VALID_STATES = new Set<string>(Object.values(WorkItemState));
const ACCEPTED_EXT = '.json,.csv,.xlsx,.xls,.pdf';
const MAX_BYTES = 5 * 1024 * 1024;

function validateClientItem(data: ImportWorkItemData): string[] {
  const errors: string[] = [];
  if (!data.title || !data.title.trim()) errors.push('El título es obligatorio.');
  if (!VALID_TYPES.has(data.type)) errors.push('Tipo inválido.');
  if (!VALID_STATES.has(data.state)) errors.push('Estado inválido.');
  const prio = Number(data.priority);
  if (!Number.isInteger(prio) || prio < 1 || prio > 4) errors.push('Prioridad debe ser 1-4.');
  if (data.story_points !== null && data.story_points !== undefined && Number(data.story_points) < 0) {
    errors.push('Story points negativos.');
  }
  return errors;
}

function getTypeBadge(type: string) {
  switch (type) {
    case WorkItemType.EPIC:
      return <Badge variant="info">EPIC</Badge>;
    case WorkItemType.USER_STORY:
      return <Badge variant="success">STORY</Badge>;
    case WorkItemType.BUG:
      return <Badge variant="danger">BUG</Badge>;
    case WorkItemType.TASK:
      return <Badge variant="neutral">TASK</Badge>;
    default:
      return <Badge variant="danger">{type || '?'}</Badge>;
  }
}

export function ImportBacklogModal({
  open,
  companyId,
  projectId,
  projectName,
  defaultBacklogId = null,
  onClose,
  onImported,
}: ImportBacklogModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [fileName, setFileName] = useState('');
  const [items, setItems] = useState<ImportPreviewItem[]>([]);
  const [backlogs, setBacklogs] = useState<BacklogItem[]>([]);
  const [sprints, setSprints] = useState<SprintItem[]>([]);
  const [targetBacklogId, setTargetBacklogId] = useState('');
  const [targetSprintId, setTargetSprintId] = useState('');

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setDragging(false);
    setUploading(false);
    setConfirming(false);
    setFileName('');
    setItems([]);
    setTargetBacklogId(defaultBacklogId || '');
    setTargetSprintId('');
    Promise.all([
      api.get(`/api/companies/${companyId}/projects/${projectId}/backlogs`),
      api.get(`/api/companies/${companyId}/projects/${projectId}/sprints`),
    ])
      .then(([bRes, sRes]) => {
        setBacklogs(bRes.data?.data || []);
        setSprints(sRes.data?.data || []);
      })
      .catch(() => {});
  }, [open, companyId, projectId, defaultBacklogId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading && !confirming) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, uploading, confirming, onClose]);

  const summary = useMemo(() => {
    const valid = items.filter((i) => i.valid).length;
    return { total: items.length, valid, errors: items.length - valid };
  }, [items]);

  if (!open) return null;

  async function processFile(file: File) {
    if (file.size > MAX_BYTES) {
      toast.error('El archivo supera el límite de 5 MB.');
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['json', 'csv', 'xlsx', 'xls', 'pdf'].includes(ext)) {
      toast.error('Formato no soportado. Usa JSON, CSV, Excel (.xlsx) o PDF.');
      return;
    }

    setUploading(true);
    setFileName(file.name);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post(
        `/api/companies/${companyId}/projects/${projectId}/backlog/import/preview`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      setItems(data.items || []);
      setStep(2);
    } catch {
      // Interceptor muestra el Toast
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }

  async function handleDownloadTemplate(format: 'json' | 'csv' | 'xlsx') {
    try {
      const { data } = await api.get(
        `/api/companies/${companyId}/projects/${projectId}/backlog/import/template`,
        { params: { format }, responseType: 'blob' }
      );
      const url = window.URL.createObjectURL(new Blob([data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `projectflow-backlog-template.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('No se pudo descargar la plantilla.');
    }
  }

  function updateRowData(rowNumber: number, patch: Partial<ImportWorkItemData>) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.row !== rowNumber) return item;
        const nextData = { ...item.data, ...patch };
        const errs = validateClientItem(nextData);
        return { ...item, data: nextData, errors: errs, valid: errs.length === 0 };
      })
    );
  }

  function removeRow(rowNumber: number) {
    setItems((prev) => prev.filter((item) => item.row !== rowNumber));
  }

  function excludeInvalidRows() {
    setItems((prev) => prev.filter((item) => item.valid));
  }

  async function handleConfirm() {
    const validItems = items.filter((i) => i.valid).map((i) => i.data);
    if (validItems.length === 0) {
      toast.error('No hay ítems válidos para importar.');
      return;
    }
    setConfirming(true);
    try {
      const { data } = await api.post(
        `/api/companies/${companyId}/projects/${projectId}/backlog/import/confirm`,
        {
          backlog_id: targetBacklogId || null,
          sprint_id: targetSprintId || null,
          items: validItems,
        }
      );
      toast.success(data.message || `Se importaron ${validItems.length} ítems.`);
      onClose();
      onImported();
    } catch {
      // Interceptor muestra Toast
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={() => !uploading && !confirming && onClose()}
    >
      <div
        className={`w-full ${
          step === 2 ? 'max-w-5xl' : 'max-w-xl'
        } max-h-[90vh] flex flex-col rounded-2xl border border-border-default bg-card shadow-xl transition-all`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 border-b border-border-default px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent/35 bg-accent/10 text-accent">
              <FileUp className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-primary">
                Importar Backlog · {projectName}
              </h2>
              <p className="mt-0.5 text-xs text-secondary">
                {step === 1
                  ? 'Paso 1 de 2 — Sube un archivo JSON, CSV, Excel (.xlsx) o PDF.'
                  : `Paso 2 de 2 — Revisa y valida los ítems de "${fileName}".`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading || confirming}
            className="rounded-lg p-1.5 text-secondary hover:bg-surface-subtle hover:text-primary transition"
            aria-label="Cerrar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 1 ? (
            <div className="space-y-5">
              {/* Drag & Drop zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition ${
                  dragging
                    ? 'border-accent bg-accent/10'
                    : 'border-border-default bg-canvas hover:border-border-default'
                }`}
              >
                <UploadCloud className="h-10 w-10 text-accent mb-3" />
                <p className="text-sm font-medium text-primary">
                  {uploading
                    ? 'Analizando y validando archivo...'
                    : 'Arrastra tu archivo aquí o haz clic para seleccionar'}
                </p>
                <p className="mt-1 text-xs text-secondary">
                  Formatos soportados: JSON, CSV, Excel (.xlsx) y PDF · Máximo 5 MB
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_EXT}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) processFile(f);
                  }}
                />
              </div>

              {/* Optional target Backlog & Sprint */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-secondary">
                    Backlog destino <span className="text-muted font-normal">(opcional)</span>
                  </label>
                  <select
                    value={targetBacklogId}
                    onChange={(e) => setTargetBacklogId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
                  >
                    <option value="">Según archivo / Sin backlog</option>
                    {backlogs.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-secondary">
                    Sprint destino <span className="text-muted font-normal">(opcional)</span>
                  </label>
                  <select
                    value={targetSprintId}
                    onChange={(e) => setTargetSprintId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border-default bg-canvas px-2.5 text-xs text-primary focus:border-accent focus:outline-none"
                  >
                    <option value="">Según archivo / Sin sprint</option>
                    {sprints.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* PDF hint */}
              <div className="rounded-lg border border-border-default bg-canvas p-3.5 text-[11px] text-secondary leading-relaxed">
                <strong className="text-primary">Consejo para PDF:</strong> usa líneas que inicien
                con <code className="text-accent">EPIC:</code>,{' '}
                <code className="text-accent">US:</code>,{' '}
                <code className="text-accent">TASK:</code> o{' '}
                <code className="text-accent">BUG:</code>. En JSON puedes incluir{' '}
                <code className="text-accent">temp_id</code> y{' '}
                <code className="text-accent">parent_temp_id</code> (o{' '}
                <code className="text-accent">children</code>) para conservar jerarquías.
              </div>

              {/* Download templates */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-default bg-canvas px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-secondary">
                  <Download className="h-3.5 w-3.5 text-secondary" />
                  <span>Descargar plantilla de ejemplo:</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadTemplate('json')}
                    className="inline-flex items-center gap-1 rounded-md border border-border-default bg-surface px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-subtle transition"
                  >
                    <FileText className="h-3 w-3 text-accent" />
                    <span>JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadTemplate('csv')}
                    className="inline-flex items-center gap-1 rounded-md border border-border-default bg-surface px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-subtle transition"
                  >
                    <FileText className="h-3 w-3 text-success" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadTemplate('xlsx')}
                    className="inline-flex items-center gap-1 rounded-md border border-border-default bg-surface px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-subtle transition"
                  >
                    <FileSpreadsheet className="h-3 w-3 text-success" />
                    <span>Excel</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Summary bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-lg border border-border-default bg-canvas px-3 py-1.5 text-xs text-secondary">
                    Total: <strong className="text-primary tabular-nums">{summary.total}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-success/30 bg-success/10 px-3 py-1.5 text-xs text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Válidos: <strong className="tabular-nums">{summary.valid}</strong>
                  </span>
                  {summary.errors > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs text-danger">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Con errores: <strong className="tabular-nums">{summary.errors}</strong>
                    </span>
                  )}
                </div>

                {summary.errors > 0 && (
                  <button
                    type="button"
                    onClick={excludeInvalidRows}
                    className="h-8 rounded-lg border border-danger/30 bg-danger/10 px-3 text-xs font-medium text-danger hover:bg-danger/20 transition"
                  >
                    Excluir ítems con error ({summary.errors})
                  </button>
                )}
              </div>

              {/* Preview Table */}
              <div className="overflow-x-auto rounded-xl border border-border-default bg-canvas">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border-default bg-surface text-[11px] uppercase tracking-wider text-secondary">
                      <th className="px-3 py-2.5 w-10">#</th>
                      <th className="px-3 py-2.5 w-28">Tipo</th>
                      <th className="px-3 py-2.5 min-w-[240px]">Título</th>
                      <th className="px-3 py-2.5 w-36">Área</th>
                      <th className="px-3 py-2.5 w-20">Prio</th>
                      <th className="px-3 py-2.5 w-28">Estado</th>
                      <th className="px-3 py-2.5 w-16">Pts</th>
                      <th className="px-3 py-2.5 w-44">Validación</th>
                      <th className="px-3 py-2.5 w-10 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle/70">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-8 text-center text-muted">
                          No quedan ítems en la lista.
                        </td>
                      </tr>
                    ) : (
                      items.map((item) => (
                        <tr
                          key={item.row}
                          className={item.valid ? 'hover:bg-surface/60' : 'bg-danger/[0.04]'}
                        >
                          <td className="px-3 py-2.5 text-muted tabular-nums">{item.row}</td>
                          <td className="px-3 py-2.5">
                            {VALID_TYPES.has(item.data.type) ? (
                              getTypeBadge(item.data.type)
                            ) : (
                              <select
                                value={item.data.type}
                                onChange={(e) =>
                                  updateRowData(item.row, { type: e.target.value })
                                }
                                className="h-7 rounded border border-danger/40 bg-surface px-1.5 text-[11px] text-danger"
                              >
                                <option value="">Elegir...</option>
                                {Object.values(WorkItemType).map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="text"
                              value={item.data.title}
                              onChange={(e) =>
                                updateRowData(item.row, { title: e.target.value })
                              }
                              className={`h-7 w-full rounded border bg-transparent px-2 text-xs text-primary focus:outline-none ${
                                !item.data.title.trim()
                                  ? 'border-danger/50'
                                  : 'border-transparent hover:border-border-default focus:border-accent'
                              }`}
                            />
                            {item.data.parent_temp_id && (
                              <span className="ml-2 text-[11px] text-muted">
                                ↳ Padre: {item.data.parent_temp_id}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-secondary truncate max-w-[140px]">
                            {item.data.area_path || projectName}
                          </td>
                          <td className="px-3 py-2.5 text-secondary tabular-nums">
                            P{item.data.priority}
                          </td>
                          <td className="px-3 py-2.5 text-secondary">{item.data.state}</td>
                          <td className="px-3 py-2.5 text-secondary tabular-nums">
                            {item.data.story_points ?? '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            {item.valid ? (
                              <div className="space-y-0.5">
                                <Badge variant={item.warnings && item.warnings.length > 0 ? 'warning' : 'success'}>
                                  {item.warnings && item.warnings.length > 0 ? 'Con aviso' : 'Válido'}
                                </Badge>
                                {item.warnings && item.warnings.length > 0 && (
                                  <p className="text-[11px] text-warning leading-tight">
                                    {item.warnings.join(' ')}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <Badge variant="danger">Error</Badge>
                                <p className="text-[11px] text-danger leading-tight">
                                  {item.errors.join(' ')}
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => removeRow(item.row)}
                              className="rounded p-1 text-muted hover:bg-danger/10 hover:text-danger transition"
                              title="Eliminar fila"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-t border-border-default bg-surface-subtle px-6 py-4 rounded-b-2xl">
          {step === 2 ? (
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={confirming}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3.5 text-xs font-medium text-primary hover:bg-surface-subtle transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Subir otro archivo</span>
            </button>
          ) : (
            <span className="text-[11px] text-muted">Nada se guarda hasta confirmar.</span>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading || confirming}
              className="h-9 rounded-lg border border-border-default bg-surface px-4 text-xs font-medium text-primary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            {step === 2 && (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={confirming || summary.valid === 0}
                className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {confirming
                  ? 'Importando...'
                  : `Confirmar importación (${summary.valid} ${
                      summary.valid === 1 ? 'ítem' : 'ítems'
                    })`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
