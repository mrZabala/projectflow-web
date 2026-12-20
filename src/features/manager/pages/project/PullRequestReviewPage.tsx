import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  GitBranch,
  GitPullRequest,
  MessageSquare,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../../api/client';
import { useProjectPermissions } from '../../../../context/ProjectPermissionsContext';
import { useManagerContext } from '../../components/ManagerLayout';

interface ReviewFile {
  file_path: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string;
}

interface ReviewComment {
  id: string;
  file_path: string | null;
  line_number: number | null;
  body: string;
  author_name: string;
  created_at: string;
}

interface ReviewWorkItem {
  id: string;
  backlog_order: number;
  title: string;
  state: string;
  type: string;
}

interface PullRequestReview {
  id: string;
  title: string;
  description: string | null;
  url: string;
  provider: string;
  external_id: string;
  author_name: string | null;
  review_state: string;
  status: string;
  source_branch: string | null;
  target_branch: string | null;
  work_items: ReviewWorkItem[];
  has_api_token: boolean;
}

interface ReviewData {
  pull_request: PullRequestReview;
  files: ReviewFile[];
}

interface DiffLine {
  content: string;
  kind: 'added' | 'removed' | 'context' | 'meta';
  lineNumber: number | null;
  key: string;
}

function parsePatch(patch: string): DiffLine[] {
  let newLineNumber = 0;
  return patch.split('\n').map((content, index) => {
    const hunk = content.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      newLineNumber = Number(hunk[1]);
      return { content, kind: 'meta', lineNumber: null, key: `${index}-${content}` };
    }
    if (content.startsWith('+++') || content.startsWith('---') || content.startsWith('\\')) {
      return { content, kind: 'meta', lineNumber: null, key: `${index}-${content}` };
    }
    if (content.startsWith('+')) {
      const lineNumber = newLineNumber;
      newLineNumber += 1;
      return { content, kind: 'added', lineNumber, key: `${index}-${content}` };
    }
    if (content.startsWith('-')) {
      return { content, kind: 'removed', lineNumber: null, key: `${index}-${content}` };
    }
    if (content.startsWith(' ')) {
      const lineNumber = newLineNumber;
      newLineNumber += 1;
      return { content, kind: 'context', lineNumber, key: `${index}-${content}` };
    }
    return { content, kind: 'meta', lineNumber: null, key: `${index}-${content}` };
  });
}

function reviewStateLabel(state: string) {
  if (state === 'APPROVED') return 'Aprobado';
  if (state === 'CHANGES_REQUESTED') return 'Cambios solicitados';
  return 'Pendiente';
}

export function PullRequestReviewPage() {
  const { projectId, prId } = useParams<{ projectId: string; prId: string }>();
  const { activeCompany } = useManagerContext();
  const { hasProjectPermission } = useProjectPermissions();
  const navigate = useNavigate();
  const [review, setReview] = useState<PullRequestReview | null>(null);
  const [files, setFiles] = useState<ReviewFile[]>([]);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [selectedFile, setSelectedFile] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeComment, setActiveComment] = useState<{ file_path?: string; line_number?: number } | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [summary, setSummary] = useState('');
  const [saving, setSaving] = useState(false);

  const basePath = activeCompany && projectId && prId
    ? `/api/companies/${activeCompany.id}/projects/${projectId}/pull-requests/${prId}`
    : '';

  const loadReview = useCallback(async () => {
    if (!basePath) return;
    setLoading(true);
    setError('');
    try {
      const [filesResponse, commentsResponse] = await Promise.all([
        api.get<{ data: ReviewData }>(`${basePath}/files`),
        api.get<{ data: ReviewComment[] }>(`${basePath}/comments`),
      ]);
      const detail = filesResponse.data.data;
      setReview(detail.pull_request);
      setFiles(detail.files);
      setComments(commentsResponse.data.data);
      setSelectedFile((current) =>
        detail.files.some((file) => file.file_path === current)
          ? current
          : detail.files[0]?.file_path || ''
      );
    } catch {
      setError('No se pudo cargar el diff o la conversación del Pull Request.');
    } finally {
      setLoading(false);
    }
  }, [basePath]);

  useEffect(() => {
    void loadReview();
  }, [loadReview]);

  const currentFile = files.find((file) => file.file_path === selectedFile) || null;
  const diffLines = useMemo(
    () => currentFile ? parsePatch(currentFile.patch) : [],
    [currentFile]
  );
  const canReview = hasProjectPermission('workitem.edit');

  async function sendComment() {
    if (!basePath || !activeComment || !commentDraft.trim()) return;
    setSaving(true);
    try {
      await api.post(`${basePath}/comments`, {
        ...activeComment,
        body: commentDraft.trim(),
      });
      setCommentDraft('');
      setActiveComment(null);
      await loadReview();
      toast.success('Comentario de revisión enviado.');
    } catch {
      toast.error('No se pudo enviar el comentario.');
    } finally {
      setSaving(false);
    }
  }

  async function sendReview(decision: 'APPROVED' | 'CHANGES_REQUESTED' | 'COMMENT') {
    if (!basePath) return;
    setSaving(true);
    try {
      await api.post(`${basePath}/review`, { decision, summary: summary.trim() || undefined });
      toast.success(decision === 'APPROVED' ? 'Pull Request aprobado.' : decision === 'CHANGES_REQUESTED' ? 'Cambios solicitados.' : 'Comentario de revisión publicado.');
      await loadReview();
    } catch {
      toast.error('No se pudo publicar la revisión.');
    } finally {
      setSaving(false);
    }
  }

  if (!projectId || !prId || !activeCompany) return null;

  return (
    <div className="mx-auto max-w-[1500px] space-y-4 p-5 sm:p-8">
      <button
        type="button"
        onClick={() => navigate(`/manager/projects/${projectId}/pull-requests`)}
        className="inline-flex items-center gap-1.5 text-xs text-secondary hover:text-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Volver a Pull Requests
      </button>

      {loading ? (
        <div className="rounded-xl border border-border-default bg-surface px-5 py-14 text-center text-sm text-secondary">
          Cargando Pull Request y diff...
        </div>
      ) : error || !review ? (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-5 py-8 text-center text-sm text-danger">
          {error || 'Pull Request no encontrado.'}
        </div>
      ) : (
        <>
          <header className="rounded-xl border border-border-default bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="mb-1 flex items-center gap-2 text-xs text-secondary">
                  <GitPullRequest className="h-3.5 w-3.5 text-accent" />
                  {review.provider} #{review.external_id} · {review.author_name || 'Autor desconocido'}
                </p>
                <h1 className="text-xl font-semibold text-primary">{review.title}</h1>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-secondary">
                  <GitBranch className="h-3.5 w-3.5" />
                  <span className="font-mono">{review.source_branch || '—'}</span>
                  <span>→</span>
                  <span className="font-mono">{review.target_branch || '—'}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-border-default bg-surface-subtle px-2 py-1 text-[11px] text-secondary">
                  {reviewStateLabel(review.review_state)}
                </span>
                <a
                  href={review.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-default px-2.5 text-xs text-primary hover:bg-surface-subtle"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ver en {review.provider}
                </a>
                {canReview && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void sendReview('APPROVED')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-success/15 px-2.5 text-xs font-medium text-success hover:bg-success/25 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" /> Aprobar
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void sendReview('CHANGES_REQUESTED')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-warning/15 px-2.5 text-xs font-medium text-warning hover:bg-warning/25 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" /> Solicitar cambios
                    </button>
                  </>
                )}
              </div>
            </div>
            {!review.has_api_token && (
              <p className="mt-3 text-[11px] text-warning">
                No hay API Token configurado. Los comentarios y decisiones se guardarán localmente, pero no se publicarán en {review.provider}.
              </p>
            )}
          </header>

          {canReview && (
            <div className="flex flex-wrap gap-2 rounded-lg border border-border-default bg-surface p-3">
              <input
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                maxLength={4000}
                placeholder="Resumen opcional de la revisión..."
                className="h-9 min-w-[240px] flex-1 rounded-md border border-border-default bg-canvas px-3 text-xs text-primary placeholder:text-muted"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void sendReview('COMMENT')}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-default px-3 text-xs text-primary hover:bg-surface-subtle disabled:opacity-50"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Enviar comentario general
              </button>
            </div>
          )}

          <div className="grid min-h-[560px] gap-4 xl:grid-cols-[minmax(240px,0.75fr)_minmax(0,2fr)_minmax(250px,0.8fr)]">
            <section className="overflow-hidden rounded-xl border border-border-default bg-surface">
              <h2 className="border-b border-border-default px-4 py-3 text-xs font-semibold text-primary">
                Archivos ({files.length})
              </h2>
              <div className="max-h-[650px] overflow-y-auto">
                {files.map((file) => (
                  <button
                    key={file.file_path}
                    type="button"
                    onClick={() => setSelectedFile(file.file_path)}
                    className={`w-full border-b border-border-default/60 px-3 py-2.5 text-left ${selectedFile === file.file_path ? 'bg-accent/10' : 'hover:bg-surface-subtle'}`}
                  >
                    <span className="block break-all font-mono text-[11px] text-primary">{file.file_path}</span>
                    <span className="mt-1 flex gap-2 text-[10px]">
                      <span className="text-success">+{file.additions}</span>
                      <span className="text-danger">-{file.deletions}</span>
                      <span className="text-muted">{file.status}</span>
                    </span>
                  </button>
                ))}
                {!files.length && <p className="px-4 py-8 text-center text-xs text-muted">No hay archivos modificados.</p>}
              </div>
            </section>

            <section className="min-w-0 overflow-hidden rounded-xl border border-border-default bg-[#1e1e1e]">
              <div className="border-b border-white/10 px-4 py-3 font-mono text-xs text-slate-200">
                {currentFile?.file_path || 'Selecciona un archivo'}
              </div>
              <div className="max-h-[650px] overflow-auto py-2 font-mono text-[11px] leading-5">
                {currentFile ? diffLines.map((line) => (
                  <div
                    key={line.key}
                    className={`group flex min-w-max ${
                      line.kind === 'added' ? 'bg-emerald-500/15 text-emerald-200' :
                      line.kind === 'removed' ? 'bg-rose-500/15 text-rose-200' :
                      line.kind === 'meta' ? 'bg-sky-500/10 text-sky-300' : 'text-slate-300'
                    }`}
                  >
                    <span className="sticky left-0 flex w-8 shrink-0 justify-center bg-[#1e1e1e] text-slate-500">
                      {line.lineNumber || ''}
                    </span>
                    <span className="w-6 shrink-0 text-center">
                      {line.kind === 'added' ? '+' : line.kind === 'removed' ? '-' : ''}
                    </span>
                    <code className="whitespace-pre pr-3">{line.content.replace(/^[ +\-]/, '')}</code>
                    {canReview && line.lineNumber && currentFile && (
                      <button
                        type="button"
                        title={`Comentar línea ${line.lineNumber}`}
                        onClick={() => {
                          setActiveComment({ file_path: currentFile.file_path, line_number: line.lineNumber! });
                          setCommentDraft('');
                        }}
                        className="sticky right-2 ml-auto mr-2 hidden h-5 w-5 shrink-0 items-center justify-center rounded bg-accent text-white group-hover:flex"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )) : (
                  <p className="px-4 py-10 text-center text-xs text-slate-400">
                    {files.length ? 'Selecciona un archivo para ver su diff.' : 'Este Pull Request no tiene diff disponible.'}
                  </p>
                )}
              </div>
              {activeComment && (
                <div className="border-t border-white/10 bg-[#252526] p-3">
                  <p className="mb-2 text-[11px] text-slate-300">
                    {activeComment.file_path
                      ? `Comentario en ${activeComment.file_path}:${activeComment.line_number}`
                      : 'Comentario general'}
                  </p>
                  <textarea
                    value={commentDraft}
                    onChange={(event) => setCommentDraft(event.target.value)}
                    maxLength={4000}
                    rows={3}
                    className="w-full rounded-md border border-white/15 bg-[#1e1e1e] p-2 text-xs text-white"
                    placeholder="Escribe tu comentario..."
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" onClick={() => setActiveComment(null)} className="rounded px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10">Cancelar</button>
                    <button
                      type="button"
                      disabled={saving || !commentDraft.trim()}
                      onClick={() => void sendComment()}
                      className="inline-flex items-center gap-1 rounded bg-accent px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-50"
                    >
                      <Send className="h-3 w-3" /> Enviar
                    </button>
                  </div>
                </div>
              )}
            </section>

            <aside className="space-y-4">
              <section className="rounded-xl border border-border-default bg-surface p-4">
                <h2 className="text-xs font-semibold text-primary">Work Items vinculados</h2>
                <div className="mt-3 space-y-2">
                  {review.work_items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(`/manager/projects/${projectId}/board?item=${item.id}`)}
                      className="block w-full rounded-md border border-border-default bg-canvas p-2 text-left hover:border-accent/50"
                    >
                      <span className="font-mono text-[11px] text-accent">#{item.backlog_order}</span>
                      <span className="ml-1.5 text-xs text-primary">{item.title}</span>
                    </button>
                  ))}
                  {!review.work_items.length && <p className="text-[11px] text-muted">Sin Work Items vinculados.</p>}
                </div>
              </section>

              <section className="rounded-xl border border-border-default bg-surface">
                <div className="flex items-center justify-between border-b border-border-default px-4 py-3">
                  <h2 className="text-xs font-semibold text-primary">Conversación</h2>
                  {canReview && (
                    <button
                      type="button"
                      title="Añadir comentario general"
                      onClick={() => {
                        setActiveComment({});
                        setCommentDraft('');
                      }}
                      className="rounded p-1 text-secondary hover:bg-surface-subtle hover:text-primary"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="max-h-[380px] space-y-3 overflow-y-auto p-3">
                  {comments.map((comment) => (
                    <article key={comment.id} className="rounded-md border border-border-default bg-canvas p-2.5">
                      <p className="text-[10px] text-secondary">
                        {comment.author_name} · {comment.file_path ? `${comment.file_path}${comment.line_number ? `:${comment.line_number}` : ''}` : 'General'}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-primary">{comment.body}</p>
                    </article>
                  ))}
                  {!comments.length && <p className="py-5 text-center text-[11px] text-muted">Todavía no hay comentarios.</p>}
                </div>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
