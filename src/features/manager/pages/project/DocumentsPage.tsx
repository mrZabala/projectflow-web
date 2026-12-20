import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Download, FileText, Search, Trash2, UploadCloud } from 'lucide-react';
import { api } from '../../../../api/client';
import { Can } from '../../../../components/ui/Can';
import { Pagination, PaginationMeta } from '../../../../components/ui/Pagination';
import { useConfirm } from '../../../../context/ConfirmContext';
import { useManagerContext } from '../../components/ManagerLayout';

type ProjectDocument = {
  id: string;
  title: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  category: 'SPEC' | 'CONTRACT' | 'DIAGRAM' | 'MANUAL' | 'GENERAL';
  uploaded_by_name: string;
  created_at: string;
};

const EMPTY_META: PaginationMeta = { total: 0, page: 1, limit: 20, totalPages: 1, hasNext: false, hasPrev: false };

function formatBytes(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function DocumentsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();
  const confirm = useConfirm();
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileCategory, setFileCategory] = useState<ProjectDocument['category']>('GENERAL');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadDocuments = useCallback(async (signal: AbortSignal = new AbortController().signal) => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/documents`, {
        params: { page, limit: EMPTY_META.limit, category: category || undefined, search: debouncedSearch || undefined },
        signal,
      });
      if (signal.aborted) return;
      setDocuments(data.data || []);
      setMeta(data.meta || EMPTY_META);
    } catch (error) {
      if (!signal.aborted) throw error;
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [activeCompany, projectId, page, category, debouncedSearch]);

  useEffect(() => { setPage(1); }, [activeCompany?.id, projectId, category, debouncedSearch]);
  useEffect(() => {
    const controller = new AbortController();
    void loadDocuments(controller.signal).catch(() => undefined);
    return () => controller.abort();
  }, [loadDocuments]);

  async function uploadDocument(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCompany || !projectId || !file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.error('El archivo excede el máximo permitido de 15 MB.');
      return;
    }
    const body = new FormData();
    body.append('title', title.trim());
    body.append('category', fileCategory);
    body.append('file', file);
    setUploading(true);
    try {
      await api.post(`/api/companies/${activeCompany.id}/projects/${projectId}/documents`, body);
      toast.success('Documento privado subido.');
      setTitle('');
      setFile(null);
      setFileCategory('GENERAL');
      const input = document.getElementById('project-document-file') as HTMLInputElement | null;
      if (input) input.value = '';
      await loadDocuments();
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setUploading(false);
    }
  }

  async function downloadDocument(item: ProjectDocument) {
    if (!activeCompany || !projectId) return;
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/documents/${item.id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = item.file_name;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  async function deleteDocument(item: ProjectDocument) {
    if (!activeCompany || !projectId) return;
    const accepted = await confirm({ title: 'Eliminar documento', message: `¿Eliminar “${item.title}” y su archivo privado?`, confirmLabel: 'Eliminar' });
    if (!accepted) return;
    try {
      await api.delete(`/api/companies/${activeCompany.id}/projects/${projectId}/documents/${item.id}`);
      toast.success('Documento eliminado.');
      await loadDocuments();
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  if (!activeCompany || !projectId) return null;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-8">
      <header>
        <p className="mb-1 text-xs text-secondary">{activeProject?.name || 'Proyecto'}</p>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary"><FileText className="h-6 w-6 text-accent" /> Documentos del proyecto</h1>
        <p className="mt-1 text-sm text-secondary">Archivos privados, disponibles únicamente para miembros autorizados del proyecto.</p>
      </header>

      <Can permission="workitem.edit">
        <form onSubmit={uploadDocument} className="grid gap-3 rounded-xl border border-border-default bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs text-secondary lg:col-span-2">Título
            <input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Especificación técnica" className="mt-1 h-9 w-full rounded-lg border border-border-default bg-canvas px-3 text-sm text-primary" />
          </label>
          <label className="text-xs text-secondary">Categoría
            <select value={fileCategory} onChange={(e) => setFileCategory(e.target.value as ProjectDocument['category'])} className="mt-1 h-9 w-full rounded-lg border border-border-default bg-canvas px-2 text-xs text-primary"><option value="GENERAL">General</option><option value="SPEC">Especificación</option><option value="CONTRACT">Contrato</option><option value="DIAGRAM">Diagrama</option><option value="MANUAL">Manual</option></select>
          </label>
          <label className="text-xs text-secondary lg:col-span-1">Archivo (máximo 15 MB)
            <input id="project-document-file" type="file" required onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-1 block w-full text-[11px] text-secondary file:mr-2 file:rounded-md file:border-0 file:bg-surface-subtle file:px-2 file:py-2 file:text-[11px] file:text-primary" />
          </label>
          <button type="submit" disabled={uploading || !file} className="inline-flex h-9 items-center justify-center gap-2 self-end rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg disabled:opacity-50"><UploadCloud className="h-4 w-4" />{uploading ? 'Subiendo...' : 'Subir archivo'}</button>
        </form>
      </Can>

      <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default px-5 py-4">
          <div><h2 className="text-sm font-semibold text-primary">Archivos</h2><p className="mt-1 text-xs text-secondary">{meta.total} documento(s)</p></div>
          <div className="flex items-center gap-2">
            <label className="relative"><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar documento..." className="h-8 w-52 rounded-lg border border-border-default bg-canvas pl-8 pr-2 text-xs text-primary" /></label>
            <select aria-label="Filtrar categoría" value={category} onChange={(e) => setCategory(e.target.value)} className="h-8 rounded-lg border border-border-default bg-canvas px-2 text-xs text-primary"><option value="">Todas</option><option value="SPEC">Especificación</option><option value="CONTRACT">Contrato</option><option value="DIAGRAM">Diagrama</option><option value="MANUAL">Manual</option><option value="GENERAL">General</option></select>
          </div>
        </div>
        {loading ? <div className="p-10 text-center text-sm text-secondary">Cargando documentos...</div> : documents.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-surface-subtle text-xs text-secondary"><tr><th className="px-5 py-3">Documento</th><th className="px-5 py-3">Categoría</th><th className="px-5 py-3">Tamaño</th><th className="px-5 py-3">Subido por</th><th className="px-5 py-3 text-right">Acciones</th></tr></thead>
              <tbody className="divide-y divide-border-subtle">
                {documents.map((item) => <tr key={item.id}><td className="px-5 py-3"><p className="font-medium text-primary">{item.title}</p><p className="mt-0.5 text-xs text-secondary">{item.file_name} · {new Date(item.created_at).toLocaleDateString()}</p></td><td className="px-5 py-3 text-xs text-secondary">{item.category}</td><td className="px-5 py-3 text-xs text-secondary">{formatBytes(Number(item.file_size_bytes))}</td><td className="px-5 py-3 text-xs text-secondary">{item.uploaded_by_name}</td><td className="px-5 py-3"><div className="flex justify-end gap-1"><button type="button" onClick={() => void downloadDocument(item)} title="Descargar" className="rounded-lg p-2 text-accent hover:bg-accent/10"><Download className="h-4 w-4" /></button><Can permission="workitem.edit"><button type="button" onClick={() => void deleteDocument(item)} title="Eliminar" className="rounded-lg p-2 text-danger hover:bg-danger/10"><Trash2 className="h-4 w-4" /></button></Can></div></td></tr>)}
              </tbody>
            </table>
          </div>
        ) : <div className="p-10 text-center text-sm text-secondary">No hay documentos para mostrar.</div>}
        <Pagination meta={meta} onPageChange={setPage} />
      </section>
    </div>
  );
}
