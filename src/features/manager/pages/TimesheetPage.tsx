import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, Download, RefreshCw } from 'lucide-react';
import { api } from '../../../api/client';
import { useManagerContext } from '../components/ManagerLayout';

interface TimesheetEntry {
  id: string;
  started_at: string;
  hours: number;
  is_billable: boolean;
  description: string | null;
  user_name: string;
  project_name: string;
  backlog_order: number;
  work_item_title: string;
}

interface TimesheetResponse {
  summary: {
    total_entries: number;
    total_hours: number;
    billable_hours: number;
    non_billable_hours: number;
  };
  data: TimesheetEntry[];
}

export function TimesheetPage() {
  const { activeCompany } = useManagerContext();
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 6 * 86400_000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(weekAgo);
  const [to, setTo] = useState(today);

  const query = useQuery({
    queryKey: ['company-timesheet', activeCompany?.id, from, to],
    enabled: Boolean(activeCompany?.id),
    queryFn: async () => {
      const { data } = await api.get<TimesheetResponse>(
        `/api/companies/${activeCompany!.id}/timesheet`,
        { params: { from, to } }
      );
      return data;
    },
  });

  const handleExportCsv = async () => {
    if (!activeCompany) return;
    const res = await api.get<Blob>(`/api/companies/${activeCompany.id}/timesheet`, {
      params: { from, to, format: 'csv' },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timesheet_${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = query.data?.summary || {
    total_entries: 0,
    total_hours: 0,
    billable_hours: 0,
    non_billable_hours: 0,
  };
  const rows = query.data?.data || [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-primary flex items-center gap-2">
            <Clock className="h-5 w-5 text-accent" /> Timesheet y Registro de Horas
          </h1>
          <p className="text-xs text-secondary">
            Horas trabajadas por tarea, clasificación facturable/interna y exportación a CSV.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-lg border border-border-default bg-surface px-3 py-1.5 text-xs text-primary"
          />
          <span className="text-xs text-muted">a</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-lg border border-border-default bg-surface px-3 py-1.5 text-xs text-primary"
          />
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 py-1.5 text-xs font-medium text-primary hover:bg-surface-subtle"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Actualizar
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" /> Exportar CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-border-default bg-surface p-4">
          <p className="text-[11px] text-muted uppercase">Total Horas</p>
          <p className="mt-1 text-2xl font-bold text-primary">{summary.total_hours}h</p>
        </div>
        <div className="rounded-xl border border-border-default bg-surface p-4">
          <p className="text-[11px] text-muted uppercase">Horas Facturables</p>
          <p className="mt-1 text-2xl font-bold text-success">{summary.billable_hours}h</p>
        </div>
        <div className="rounded-xl border border-border-default bg-surface p-4">
          <p className="text-[11px] text-muted uppercase">Horas Internas</p>
          <p className="mt-1 text-2xl font-bold text-secondary">{summary.non_billable_hours}h</p>
        </div>
        <div className="rounded-xl border border-border-default bg-surface p-4">
          <p className="text-[11px] text-muted uppercase">Registros</p>
          <p className="mt-1 text-2xl font-bold text-accent">{summary.total_entries}</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border-default bg-surface">
        <table className="min-w-full divide-y divide-border-default text-xs">
          <thead className="bg-surface-subtle text-left text-secondary">
            <tr>
              <th className="px-4 py-3">Fecha</th>
              <th className="px-4 py-3">Colaborador</th>
              <th className="px-4 py-3">Proyecto</th>
              <th className="px-4 py-3">Tarea</th>
              <th className="px-4 py-3 text-right">Horas</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Nota</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-default/60">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted">
                  Sin registros de tiempo en el rango seleccionado. Inicia el cronómetro desde cualquier tarea.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-surface-subtle/50">
                  <td className="px-4 py-2.5 text-secondary">{new Date(r.started_at).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5 font-medium text-primary">{r.user_name}</td>
                  <td className="px-4 py-2.5 text-secondary">{r.project_name}</td>
                  <td className="px-4 py-2.5 text-primary">
                    <span className="font-mono text-muted mr-1">#{r.backlog_order}</span>
                    {r.work_item_title}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-primary">{r.hours}h</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        r.is_billable ? 'bg-success/15 text-success' : 'bg-surface-subtle text-secondary'
                      }`}
                    >
                      {r.is_billable ? 'Facturable' : 'Interno'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-secondary max-w-xs truncate">{r.description || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
