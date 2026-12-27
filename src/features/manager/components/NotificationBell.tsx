import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../../../api/client';

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  project_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  priority?: 'NORMAL' | 'HIGH';
  is_read: boolean;
  created_at: string;
}

interface NotificationResponse {
  data: NotificationRow[];
  unread_count: number;
}

export function NotificationBell({ companyId }: { companyId: string }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const queryKey = ['notifications', companyId];
  const notifications = useQuery({
    queryKey,
    enabled: Boolean(companyId),
    queryFn: async ({ signal }) => {
      const { data } = await api.get<NotificationResponse>(
        `/api/companies/${companyId}/notifications`,
        { params: { unread_only: 'false', page: 1, limit: 20 }, signal }
      );
      return data;
    },
    refetchInterval: 60_000,
  });

  // Real-time SSE subscription (notifications + board_updated)
  useEffect(() => {
    if (!companyId) return;
    const token = localStorage.getItem('pf_access_token');
    if (!token) return;
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000';
    const controller = new AbortController();

    async function connectSse() {
      try {
        const res = await fetch(`${baseUrl}/api/companies/${companyId}/notifications/stream`, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
          signal: controller.signal,
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!controller.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            const eventLine = frame.split('\n').find((l) => l.startsWith('event:'));
            const dataLine = frame.split('\n').find((l) => l.startsWith('data:'));
            const eventName = eventLine?.replace('event:', '').trim();
            if (eventName === 'notification' && dataLine) {
              try {
                const payload = JSON.parse(dataLine.replace('data:', '').trim());
                if (payload?.title) toast.info(payload.title);
              } catch {
                // ignore malformed json
              }
              void queryClient.invalidateQueries({ queryKey });
            } else if (eventName === 'board_updated') {
              void queryClient.invalidateQueries({ queryKey: ['work-items'] });
              void queryClient.invalidateQueries({ queryKey: ['kanban'] });
            }
          }
        }
      } catch {
        // silent reconnect on next render / fallback to polling
      }
    }

    void connectSse();
    return () => controller.abort();
  }, [companyId, queryClient]);
  const rows = notifications.data?.data ?? [];
  const unreadCount = notifications.data?.unread_count ?? 0;

  const markAll = useMutation({
    mutationFn: () => api.post(`/api/companies/${companyId}/notifications/read-all`),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<NotificationResponse>(queryKey);
      if (previous) {
        queryClient.setQueryData<NotificationResponse>(queryKey, {
          ...previous,
          data: previous.data.map((row) => ({ ...row, is_read: true })),
          unread_count: 0,
        });
      }
      return previous;
    },
    onError: (_error, _variables, previous) => {
      if (previous) queryClient.setQueryData(queryKey, previous);
      toast.error('No se pudieron marcar las notificaciones como leídas.');
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const markRead = useMutation({
    mutationFn: (id: string) =>
      api.patch(`/api/companies/${companyId}/notifications/${id}/read`),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<NotificationResponse>(queryKey);
      const target = previous?.data.find((row) => row.id === id);
      if (previous && target && !target.is_read) {
        queryClient.setQueryData<NotificationResponse>(queryKey, {
          ...previous,
          data: previous.data.map((row) =>
            row.id === id ? { ...row, is_read: true } : row
          ),
          unread_count: Math.max(0, previous.unread_count - 1),
        });
      }
      return previous;
    },
    onError: (_error, _id, previous) => {
      if (previous) queryClient.setQueryData(queryKey, previous);
      toast.error('No se pudo marcar la notificación como leída.');
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  async function openRow(row: NotificationRow) {
    if (!row.is_read) await markRead.mutateAsync(row.id);
    setOpen(false);
    if (row.project_id && row.entity_type === 'WORK_ITEM') {
      navigate(`/manager/projects/${row.project_id}/board?item=${row.entity_id}`);
    } else if (row.project_id && row.entity_type === 'PULL_REQUEST') {
      navigate(`/manager/projects/${row.project_id}/pull-requests/${row.entity_id}`);
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        className="relative rounded-lg p-1.5 text-secondary hover:bg-surface-subtle hover:text-primary"
        title="Notificaciones"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-accent px-1 text-[11px] font-bold text-accent-fg">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-50 w-[340px] rounded-md border border-border-default bg-card shadow-xl">
          <div className="flex items-center justify-between border-b border-border-default px-3 py-2">
            <span className="text-xs font-semibold text-primary">Notificaciones</span>
            <button
              onClick={() => markAll.mutate()}
              disabled={markAll.isPending || unreadCount === 0}
              className="flex items-center gap-1 text-[11px] text-accent disabled:opacity-50"
            >
              <CheckCheck className="h-3 w-3" />
              Marcar todas
            </button>
          </div>
          <div className="max-h-[380px] overflow-y-auto">
            {notifications.isPending ? (
              <p className="px-3 py-6 text-center text-xs text-muted">Cargando...</p>
            ) : notifications.isError ? (
              <p className="px-3 py-6 text-center text-xs text-danger">
                No se pudieron cargar las notificaciones.
              </p>
            ) : rows.length ? (
              rows.map((row) => (
                <button
                  key={row.id}
                  onClick={() => void openRow(row).catch(() => undefined)}
                  className={`w-full border-b border-border-default/60 px-3 py-2.5 text-left ${
                    row.is_read ? '' : 'bg-accent-hover/5'
                  }`}
                >
                  <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
                    {row.type === 'BLOCKER_NUDGE' && (
                      <span className="rounded border border-warning/35 bg-warning/10 px-1.5 py-0.5 text-[10px] font-semibold text-warning">
                        Bloqueo
                      </span>
                    )}
                    {row.type === 'PULL_REQUEST_UPDATED' && (
                      <span className="rounded border border-accent/35 bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                        Revisión
                      </span>
                    )}
                    {row.title}
                  </p>
                  <p className="mt-1 text-[11px] text-secondary">{row.message}</p>
                </button>
              ))
            ) : (
              <p className="px-3 py-6 text-center text-xs text-muted">Sin notificaciones</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
