import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Command,
  FolderKanban,
  Search,
  Ticket,
  UserRound,
  X,
} from 'lucide-react';
import { api } from '../../../api/client';

interface SearchResult {
  id: string;
  project_id?: string;
  project_name?: string;
  name?: string;
  title?: string;
  slug?: string;
  type?: string;
  state?: string;
  url?: string;
  full_name?: string;
  email?: string;
  backlog_order?: number;
  external_id?: string;
}

interface SearchResults {
  projects: SearchResult[];
  work_items: SearchResult[];
  wiki_pages: SearchResult[];
  pull_requests: SearchResult[];
  documents?: SearchResult[];
  employees: SearchResult[];
}

interface CommandPaletteProps {
  companyId: string | null;
  projectId: string | null;
  canCreateTask: boolean;
  canEditProject: boolean;
  initialQuery: string;
}

type PaletteItem = {
  id: string;
  label: string;
  detail: string;
  icon: typeof Search;
  action: () => void;
};

const EMPTY_RESULTS: SearchResults = {
  projects: [],
  work_items: [],
  wiki_pages: [],
  pull_requests: [],
  documents: [],
  employees: [],
};

export function CommandPalette({
  companyId,
  projectId,
  canCreateTask,
  canEditProject,
  initialQuery,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS);
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(false);
  const [attendance, setAttendance] = useState<{
    current_status: string;
    work_mode_required: boolean;
  } | null>(null);

  function close() {
    setOpen(false);
    setSelected(0);
  }

  function go(path: string) {
    close();
    navigate(path);
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setQuery('');
        setOpen(true);
      } else if (event.key === 'Escape') {
        close();
      }
    };
    const openFromSearch = () => {
      setQuery(initialQuery);
      setOpen(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open-command-palette', openFromSearch);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open-command-palette', openFromSearch);
    };
  }, [initialQuery]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(focusTimer);
  }, [open]);

  useEffect(() => {
    if (!open || !companyId || query.trim().length < 1) {
      setResults(EMPTY_RESULTS);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/api/companies/${companyId}/search`, {
          params: { q: query.trim(), limit: 10 },
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setResults(data.data || EMPTY_RESULTS);
      } catch {
        if (!controller.signal.aborted) setResults(EMPTY_RESULTS);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [companyId, open, query]);

  useEffect(() => {
    if (!open || !companyId) return;
    const controller = new AbortController();
    api.get(`/api/companies/${companyId}/attendance/today`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setAttendance({
            current_status: data.data?.current_status || 'NONE',
            work_mode_required: Boolean(data.settings?.require_work_mode),
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setAttendance(null);
      });
    return () => {
      controller.abort();
    };
  }, [companyId, open]);

  const actionItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [
      {
        id: 'calendar',
        label: 'Abrir calendario',
        detail: 'Eventos, sprints y ceremonias',
        icon: CalendarDays,
        action: () => go('/manager/calendar'),
      },
      {
        id: 'inbox',
        label: 'Ir a Mi Día',
        detail: 'Bandeja de trabajo',
        icon: Ticket,
        action: () => go('/manager/inbox'),
      },
    ];
    if (canCreateTask && projectId) {
      items.push({
        id: 'create-task',
        label: 'Crear nueva tarea',
        detail: 'Abrir el backlog del proyecto actual',
        icon: CheckCircle2,
        action: () => go(`/manager/projects/${projectId}/backlog`),
      });
    }
    if (canEditProject && projectId) {
      items.push({
        id: 'project-settings',
        label: 'Configurar proyecto',
        detail: 'Configuración general y automatizaciones',
        icon: FolderKanban,
        action: () => go(`/manager/projects/${projectId}/settings/overview`),
      });
    }
    if (attendance?.current_status === 'WORKING') {
      items.push({
        id: 'break',
        label: 'Iniciar break',
        detail: 'Registrar una pausa',
        icon: Clock3,
        action: () => void attendanceAction('event', 'BREAK_START'),
      });
    } else if (attendance?.current_status === 'ON_BREAK') {
      items.push({
        id: 'break-end',
        label: 'Finalizar break',
        detail: 'Volver a la jornada',
        icon: Clock3,
        action: () => void attendanceAction('event', 'BREAK_END'),
      });
    } else if (attendance?.current_status === 'NONE') {
      if (attendance.work_mode_required) {
        for (const [mode, label] of [['REMOTE', 'remoto'], ['ON_SITE', 'presencial']]) {
          items.push({
            id: `clock-in-${mode}`,
            label: `Marcar entrada (${label})`,
            detail: 'Iniciar la jornada de hoy',
            icon: Clock3,
            action: () => void attendanceAction('clock-in', mode),
          });
        }
      } else {
        items.push({
          id: 'clock-in',
          label: 'Marcar entrada',
          detail: 'Iniciar la jornada de hoy',
          icon: Clock3,
          action: () => void attendanceAction('clock-in'),
        });
      }
    }
    return items;
  }, [attendance, canCreateTask, canEditProject, projectId]);

  const resultItems = useMemo<PaletteItem[]>(() => {
    if (!query.trim()) return [];
    return [
      ...results.projects.map((result) => ({
        id: `project-${result.id}`,
        label: result.name || 'Proyecto',
        detail: 'Proyecto',
        icon: FolderKanban,
        action: () => go(`/manager/projects/${result.id}/board`),
      })),
      ...results.work_items.map((result) => ({
        id: `item-${result.id}`,
        label: `#${result.backlog_order} ${result.title || 'Work Item'}`,
        detail: `${result.project_name || 'Proyecto'} · ${result.state || ''}`,
        icon: CheckCircle2,
        action: () => go(`/manager/projects/${result.project_id}/tasks`),
      })),
      ...results.wiki_pages.map((result) => ({
        id: `wiki-${result.id}`,
        label: result.title || 'Página Wiki',
        detail: `${result.project_name || 'Proyecto'} · Wiki`,
        icon: Ticket,
        action: () => go(`/manager/projects/${result.project_id}/wiki`),
      })),
      ...(results.documents || []).map((result) => ({
        id: `doc-${result.id}`,
        label: result.title || 'Documento',
        detail: `${result.project_name || 'Proyecto'} · Documento`,
        icon: ArrowUpRight,
        action: () => go(`/manager/projects/${result.project_id}/documents`),
      })),
      ...results.pull_requests.map((result) => ({
        id: `pr-${result.id}`,
        label: result.title || `Pull Request ${result.external_id || ''}`,
        detail: `${result.project_name || 'Proyecto'} · Pull Request`,
        icon: ArrowUpRight,
        action: () => go(`/manager/projects/${result.project_id}/pull-requests`),
      })),
      ...results.employees.map((result) => ({
        id: `employee-${result.id}`,
        label: result.full_name || 'Empleado',
        detail: result.email || 'Empleado',
        icon: UserRound,
        action: () => go('/manager/employees'),
      })),
    ];
  }, [query, results]);

  const items = query.trim() ? resultItems : actionItems;

  async function attendanceAction(
    action: 'clock-in' | 'event',
    value?: string
  ) {
    if (!companyId) return;
    try {
      if (action === 'clock-in') {
        await api.post(`/api/companies/${companyId}/attendance/clock-in`, value ? { work_mode: value } : {});
      } else {
        await api.post(`/api/companies/${companyId}/attendance/event`, { event_type: value });
      }
      toast.success(action === 'clock-in' ? 'Entrada registrada.' : 'Jornada actualizada.');
      window.dispatchEvent(new Event('attendance-updated'));
      close();
    } catch {
      // The API interceptor displays the error toast.
    }
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelected((value) => Math.min(value + 1, items.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected((value) => Math.max(value - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      items[selected]?.action();
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-black/55 px-4 pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Búsqueda global"
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-border-default bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border-default px-4">
          <Search className="h-4 w-4 shrink-0 text-accent" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelected(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Buscar o ejecutar un comando..."
            className="h-14 min-w-0 flex-1 bg-transparent text-sm text-primary outline-none placeholder:text-muted"
          />
          <kbd className="hidden rounded border border-border-default px-1.5 py-0.5 text-[10px] text-muted sm:block">Esc</kbd>
          <button type="button" onClick={close} className="rounded p-1 text-secondary hover:bg-surface-subtle" aria-label="Cerrar búsqueda">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {loading && <p className="px-3 py-2 text-xs text-secondary">Buscando...</p>}
          {!loading && query.trim() && items.length === 0 && (
            <p className="px-3 py-5 text-center text-xs text-secondary">No se encontraron resultados.</p>
          )}
          {!query.trim() && (
            <p className="px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Acciones rápidas</p>
          )}
          {items.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.id}
                onMouseEnter={() => setSelected(index)}
                onClick={item.action}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${
                  selected === index ? 'bg-accent/15 text-primary' : 'text-secondary hover:bg-surface-subtle'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${selected === index ? 'text-accent' : 'text-muted'}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-primary">{item.label}</span>
                  <span className="block truncate text-[11px] text-muted">{item.detail}</span>
                </span>
                {selected === index && <Command className="h-3 w-3 text-muted" />}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3 border-t border-border-default px-4 py-2 text-[10px] text-muted">
          <span>↑ ↓ navegar</span><span>↵ abrir</span><span>Esc cerrar</span>
        </div>
      </section>
    </div>
  );
}
