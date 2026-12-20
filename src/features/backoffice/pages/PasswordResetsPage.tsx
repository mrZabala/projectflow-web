import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../../api/client';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { PasswordResetStatus } from '../../../constants/enums';
import { PaginationMeta } from '../../../components/ui/Pagination';
import { useBackofficeContext } from '../../../components/layout/BackofficeLayout';

interface ResetRow {
  id: string;
  full_name: string;
  email: string;
  reason: string | null;
  status: PasswordResetStatus;
  created_at: string;
}

export function PasswordResetsPage() {
  const { refreshCounts } = useBackofficeContext();
  const [rows, setRows] = useState<ResetRow[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<ResetRow | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0, page: 1, limit: 10, totalPages: 1, hasNext: false, hasPrev: false,
  });

  function loadResets(targetPage = page) {
    setLoading(true);
    api.get('/api/backoffice/password-resets', { params: { page: targetPage, limit: 10 } })
      .then(({ data }) => { setRows(data.data); setMeta(data.meta); })
      .finally(() => setLoading(false));
  }

  useEffect(() => { loadResets(page); }, [page]);

  async function handleResolve(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    await api.post(`/api/backoffice/password-resets/${selected.id}/resolve`, {
      temporary_password: tempPassword,
    });
    toast.success('Contraseña temporal asignada y sesiones anteriores revocadas.');
    setSelected(null);
    setTempPassword('');
    loadResets(page);
    refreshCounts();
  }

  const columns: Column<ResetRow>[] = [
    { key: 'owner', header: 'Dueño', render: (r) => <div><p className="font-medium text-primary">{r.full_name}</p><p className="text-xs text-secondary">{r.email}</p></div> },
    { key: 'reason', header: 'Motivo', render: (r) => <span className="text-secondary">{r.reason || 'Sin especificar'}</span> },
    { key: 'status', header: 'Estado', render: (r) => <Badge variant={r.status === PasswordResetStatus.PENDING ? 'warning' : 'success'}>{r.status}</Badge> },
    {
      key: 'actions', header: 'Acciones',
      render: (r) =>
        r.status === PasswordResetStatus.PENDING ? (
          <button onClick={() => setSelected(r)} className="text-xs px-3 py-1 rounded-md bg-accent hover:bg-accent-hover text-accent-fg">
            Asignar clave
          </button>
        ) : <span className="text-xs text-muted">Resuelta</span>,
    },
  ];

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-primary">Solicitudes de Contraseña</h1>
        <p className="text-sm text-secondary">Restablece el acceso a dueños de empresa.</p>
      </div>
      <DataTable columns={columns} data={rows} meta={meta} loading={loading} onPageChange={setPage} />
      <Modal open={!!selected} title={`Restablecer clave: ${selected?.full_name}`} onClose={() => setSelected(null)}>
        <form onSubmit={handleResolve} className="space-y-4">
          <input
            type="password" required minLength={8} value={tempPassword}
            onChange={(e) => setTempPassword(e.target.value)}
            placeholder="Nueva contraseña temporal (mín. 8 caracteres)"
            className="w-full px-3.5 py-2.5 rounded-lg bg-inset border border-border-default text-primary focus:outline-none focus:border-accent"
          />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg font-medium">
            Confirmar restablecimiento
          </button>
        </form>
      </Modal>
    </div>
  );
}
