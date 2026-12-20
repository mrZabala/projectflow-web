import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { BookOpen, FilePlus2, Save, Trash2 } from 'lucide-react';
import { api } from '../../../../api/client';
import { Modal } from '../../../../components/ui/Modal';
import { useConfirm } from '../../../../context/ConfirmContext';
import { useProjectPermissions } from '../../../../context/ProjectPermissionsContext';
import { useManagerContext } from '../../components/ManagerLayout';
import { Can } from '../../../../components/ui/Can';

interface WikiPageItem {
  id: string;
  parent_id: string | null;
  title: string;
  slug: string;
  content_markdown: string;
  updated_at: string;
}

function pageDepth(page: WikiPageItem, pages: WikiPageItem[]) {
  let depth = 0;
  let parentId = page.parent_id;
  const seen = new Set<string>();
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    depth++;
    parentId = pages.find((candidate) => candidate.id === parentId)?.parent_id || null;
  }
  return depth;
}

function MarkdownPreview({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const rendered: React.ReactNode[] = [];
  let codeLines: string[] = [];
  let inCode = false;
  lines.forEach((line, index) => {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        rendered.push(<pre key={`code-${index}`} className="my-2 overflow-x-auto rounded-lg bg-canvas p-3 text-xs text-primary"><code>{codeLines.join('\n')}</code></pre>);
        codeLines = [];
      }
      inCode = !inCode;
      return;
    }
    if (inCode) {
      codeLines.push(line);
      return;
    }
    if (!line.trim()) {
      rendered.push(<div key={`space-${index}`} className="h-2" />);
    } else if (line.startsWith('### ')) {
      rendered.push(<h3 key={index} className="mt-3 text-sm font-semibold text-primary">{line.slice(4)}</h3>);
    } else if (line.startsWith('## ')) {
      rendered.push(<h2 key={index} className="mt-4 text-base font-semibold text-primary">{line.slice(3)}</h2>);
    } else if (line.startsWith('# ')) {
      rendered.push(<h1 key={index} className="mt-4 text-lg font-bold text-primary">{line.slice(2)}</h1>);
    } else if (/^\s*[-*]\s+/.test(line)) {
      rendered.push(<p key={index} className="pl-4 text-sm text-secondary">• {line.replace(/^\s*[-*]\s+/, '')}</p>);
    } else {
      rendered.push(<p key={index} className="text-sm leading-6 text-secondary">{line}</p>);
    }
  });
  if (inCode) rendered.push(<pre key="code-end" className="my-2 overflow-x-auto rounded-lg bg-canvas p-3 text-xs text-primary"><code>{codeLines.join('\n')}</code></pre>);
  return <div>{rendered}</div>;
}

export function WikiPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany, activeProject } = useManagerContext();
  const confirm = useConfirm();
  const { hasProjectPermission } = useProjectPermissions();
  const canEdit = hasProjectPermission('workitem.edit');
  const [pages, setPages] = useState<WikiPageItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [title, setTitle] = useState('');
  const [parentId, setParentId] = useState('');
  const [content, setContent] = useState('');
  const [preview, setPreview] = useState(false);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadPages = useCallback(async () => {
    if (!activeCompany || !projectId) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/projects/${projectId}/wiki/pages`);
      const list: WikiPageItem[] = data.data || [];
      setPages(list);
      if (!creating && selectedId && !list.some((page) => page.id === selectedId)) {
        setSelectedId('');
        setTitle('');
        setContent('');
        setParentId('');
      }
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setLoading(false);
    }
  }, [activeCompany, projectId, creating, selectedId]);

  useEffect(() => { void loadPages(); }, [loadPages]);

  const selected = useMemo(() => pages.find((page) => page.id === selectedId) || null, [pages, selectedId]);

  function selectPage(page: WikiPageItem) {
    setCreating(false);
    setSelectedId(page.id);
    setTitle(page.title);
    setParentId(page.parent_id || '');
    setContent(page.content_markdown);
    setPreview(false);
  }

  function startCreate() {
    setCreating(true);
    setSelectedId('');
    setTitle('');
    setParentId('');
    setContent('');
    setPreview(false);
  }

  async function savePage(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCompany || !projectId) return;
    setSaving(true);
    try {
      if (creating) {
        const { data } = await api.post(`/api/companies/${activeCompany.id}/projects/${projectId}/wiki/pages`, {
          title: title.trim(),
          parent_id: parentId || null,
          content_markdown: content,
        });
        toast.success('Página de Wiki creada.');
        await loadPages();
        selectPage(data.data);
      } else if (selected) {
        const { data } = await api.patch(`/api/companies/${activeCompany.id}/projects/${projectId}/wiki/pages/${selected.id}`, {
          title: title.trim(),
          parent_id: parentId || null,
          content_markdown: content,
        });
        toast.success('Página de Wiki guardada.');
        await loadPages();
        selectPage(data.data);
      }
    } catch {
      // The API interceptor displays the error toast.
    } finally {
      setSaving(false);
    }
  }

  async function deletePage() {
    if (!activeCompany || !projectId || !selected) return;
    try {
      await api.delete(`/api/companies/${activeCompany.id}/projects/${projectId}/wiki/pages/${selected.id}`);
      toast.success('Página eliminada.');
      setDeleteOpen(false);
      setSelectedId('');
      setTitle('');
      setContent('');
      await loadPages();
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  if (!activeCompany || !projectId) return null;

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 p-5 sm:p-8">
      <header>
        <p className="mb-1 text-xs text-secondary">{activeProject?.name || 'Proyecto'}</p>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary"><BookOpen className="h-6 w-6 text-accent" /> Wiki del proyecto</h1>
        <p className="mt-1 text-sm text-secondary">Documentación de equipo en Markdown, con estructura de páginas.</p>
      </header>

      <div className="grid min-h-[620px] gap-4 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="rounded-xl border border-border-default bg-surface p-3">
          <div className="mb-3 flex items-center justify-between gap-2 px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-secondary">Páginas</h2>
            <Can permission="workitem.edit">
              <button type="button" onClick={startCreate} className="rounded-md p-1.5 text-accent hover:bg-accent/10" aria-label="Crear página"><FilePlus2 className="h-4 w-4" /></button>
            </Can>
          </div>
          {loading ? <p className="p-3 text-xs text-secondary">Cargando páginas...</p> : pages.length ? (
            <nav className="space-y-1">
              {pages.slice().sort((a, b) => pageDepth(a, pages) - pageDepth(b, pages) || a.title.localeCompare(b.title)).map((page) => (
                <button key={page.id} type="button" onClick={() => selectPage(page)} className={`w-full truncate rounded-lg py-2 pr-2 text-left text-xs transition ${page.id === selectedId ? 'bg-accent/10 font-medium text-accent' : 'text-secondary hover:bg-surface-subtle hover:text-primary'}`} style={{ paddingLeft: `${12 + pageDepth(page, pages) * 14}px` }}>
                  {page.title}
                </button>
              ))}
            </nav>
          ) : <p className="p-3 text-xs text-secondary">Aún no hay páginas de Wiki.</p>}
        </aside>

        <section className="min-w-0 rounded-xl border border-border-default bg-surface">
          {creating || selected ? (
            <form onSubmit={savePage} className="flex h-full flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-default p-4">
                <input required maxLength={200} readOnly={!canEdit} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título de la página" className="h-10 min-w-[220px] flex-1 rounded-lg border border-border-default bg-canvas px-3 text-base font-semibold text-primary read-only:opacity-75" />
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setPreview(!preview)} className="h-9 rounded-lg border border-border-default px-3 text-xs text-primary">{preview ? 'Editar' : 'Vista previa'}</button>
                  <Can permission="workitem.edit">
                    {!creating && <button type="button" onClick={() => setDeleteOpen(true)} className="rounded-lg p-2 text-danger hover:bg-danger/10" title="Eliminar página"><Trash2 className="h-4 w-4" /></button>}
                    <button type="submit" disabled={saving} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg disabled:opacity-50"><Save className="h-3.5 w-3.5" />{saving ? 'Guardando...' : creating ? 'Crear página' : 'Guardar'}</button>
                  </Can>
                </div>
              </div>
              <label className="flex items-center gap-3 border-b border-border-subtle px-4 py-3 text-xs text-secondary">
                <span>Página padre</span>
                <select disabled={!canEdit} value={parentId} onChange={(e) => setParentId(e.target.value)} className="h-8 min-w-48 rounded-lg border border-border-default bg-canvas px-2 text-xs text-primary disabled:opacity-70">
                  <option value="">Raíz</option>
                  {pages.filter((page) => page.id !== selectedId).map((page) => <option key={page.id} value={page.id}>{'— '.repeat(pageDepth(page, pages))}{page.title}</option>)}
                </select>
              </label>
              <div className="grid flex-1 lg:grid-cols-2">
                <textarea disabled={!canEdit} value={content} onChange={(e) => setContent(e.target.value)} maxLength={500000} aria-label="Contenido Markdown" placeholder="# Título&#10;&#10;Escribe aquí la documentación del equipo..." className={`${preview ? 'hidden lg:block' : ''} min-h-[420px] resize-y border-b border-border-subtle bg-canvas p-4 font-mono text-sm leading-6 text-primary outline-none disabled:opacity-75 lg:border-b-0 lg:border-r`} />
                <div className={`${preview ? '' : 'hidden lg:block'} min-h-[420px] overflow-auto p-5`}><MarkdownPreview content={content} /></div>
              </div>
              <p className="border-t border-border-subtle px-4 py-2 text-[11px] text-muted">{selected ? `Última actualización: ${new Date(selected.updated_at).toLocaleString()}` : 'La página y su contenido serán visibles para los miembros autorizados del proyecto.'}</p>
            </form>
          ) : (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center p-8 text-center">
              <BookOpen className="mb-3 h-9 w-9 text-muted" />
              <p className="text-sm font-medium text-primary">Selecciona una página</p>
              <p className="mt-1 text-xs text-secondary">O crea una nueva página para documentar el proyecto.</p>
              <Can permission="workitem.edit"><button type="button" onClick={startCreate} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg"><FilePlus2 className="h-4 w-4" /> Nueva página</button></Can>
            </div>
          )}
        </section>
      </div>

      <Modal open={deleteOpen} title="Eliminar página de Wiki" subtitle="Las páginas hijas pasarán a la raíz del árbol." onClose={() => setDeleteOpen(false)}>
        <p className="mb-5 text-sm text-secondary">¿Eliminar “{selected?.title}”? Esta acción no se puede deshacer.</p>
        <div className="flex justify-end gap-2"><button type="button" onClick={() => setDeleteOpen(false)} className="h-9 rounded-lg border border-border-default px-3 text-xs text-primary">Cancelar</button><button type="button" onClick={() => void deletePage()} className="h-9 rounded-lg bg-danger px-3 text-xs font-semibold text-white">Eliminar</button></div>
      </Modal>
    </div>
  );
}
