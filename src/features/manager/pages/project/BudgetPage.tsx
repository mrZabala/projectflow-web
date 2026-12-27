import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, DollarSign, Save } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../../../api/client';
import { useManagerContext } from '../../components/ManagerLayout';

interface BudgetResponse {
  budget: {
    currency: string;
    total_budget: number;
    default_billable_rate: number;
    default_cost_rate: number;
    alert_threshold_pct: number;
  };
  summary: {
    total_hours: number;
    billable_hours: number;
    total_internal_cost: number;
    total_billable_amount: number;
    remaining_budget: number;
    consumed_pct: number;
    alert_triggered: boolean;
    margin_amount: number;
    margin_pct: number;
  };
  members: {
    user_id: string;
    full_name: string;
    email: string;
    cost_rate: number;
    billable_rate: number;
    effective_cost_rate: number;
    effective_billable_rate: number;
    total_hours: number;
    billable_hours: number;
    internal_cost: number;
    billable_amount: number;
  }[];
}

export function BudgetPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeCompany } = useManagerContext();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['project-budget', activeCompany?.id, projectId],
    enabled: Boolean(activeCompany && projectId),
    queryFn: async () => {
      const { data } = await api.get<BudgetResponse>(
        `/api/companies/${activeCompany!.id}/projects/${projectId}/budget`
      );
      return data;
    },
  });

  const [currency, setCurrency] = useState('USD');
  const [totalBudget, setTotalBudget] = useState('0');
  const [defaultBill, setDefaultBill] = useState('0');
  const [defaultCost, setDefaultCost] = useState('0');
  const [alertPct, setAlertPct] = useState('80');
  const [rateEdits, setRateEdits] = useState<Record<string, { cost: string; bill: string }>>({});

  useEffect(() => {
    if (!query.data) return;
    const b = query.data.budget;
    setCurrency(b.currency || 'USD');
    setTotalBudget(String(b.total_budget || 0));
    setDefaultBill(String(b.default_billable_rate || 0));
    setDefaultCost(String(b.default_cost_rate || 0));
    setAlertPct(String(b.alert_threshold_pct || 80));
    const map: Record<string, { cost: string; bill: string }> = {};
    for (const m of query.data.members) {
      map[m.user_id] = { cost: String(m.cost_rate), bill: String(m.billable_rate) };
    }
    setRateEdits(map);
  }, [query.data]);

  const saveBudgetMutation = useMutation({
    mutationFn: () =>
      api.put(`/api/companies/${activeCompany!.id}/projects/${projectId}/budget`, {
        currency,
        total_budget: Number(totalBudget),
        default_billable_rate: Number(defaultBill),
        default_cost_rate: Number(defaultCost),
        alert_threshold_pct: Number(alertPct),
      }),
    onSuccess: () => {
      toast.success('Presupuesto del proyecto guardado.');
      qc.invalidateQueries({ queryKey: ['project-budget', activeCompany?.id, projectId] });
    },
  });

  const saveMemberRate = async (userId: string) => {
    const edit = rateEdits[userId];
    if (!edit) return;
    await api.put(`/api/companies/${activeCompany!.id}/projects/${projectId}/budget/rates/${userId}`, {
      cost_rate: Number(edit.cost || 0),
      billable_rate: Number(edit.bill || 0),
    });
    toast.success('Tarifa de colaborador actualizada.');
    qc.invalidateQueries({ queryKey: ['project-budget', activeCompany?.id, projectId] });
  };

  const summary = query.data?.summary;
  const members = query.data?.members || [];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-primary flex items-center gap-2">
          <DollarSign className="h-5 w-5 text-success" /> Presupuesto, Tarifas y Rentabilidad
        </h1>
        <p className="text-xs text-secondary">
          Cruce en vivo entre horas registradas en tareas (Time Logs), tarifas por colaborador y presupuesto contratado.
        </p>
      </div>

      {summary?.alert_triggered && (
        <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Alerta de consumo: este proyecto alcanzó el <strong>{summary.consumed_pct}%</strong> de su presupuesto configurado.
          </span>
        </div>
      )}

      {/* KPIs */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="rounded-xl border border-border-default bg-surface p-4">
            <p className="text-[11px] uppercase text-muted">Consumido</p>
            <p className="mt-1 text-2xl font-bold text-primary">{summary.consumed_pct}%</p>
            <p className="text-[11px] text-secondary">{summary.billable_hours}h facturables</p>
          </div>
          <div className="rounded-xl border border-border-default bg-surface p-4">
            <p className="text-[11px] uppercase text-muted">Facturable Acumulado</p>
            <p className="mt-1 text-xl font-bold text-accent">
              {currency} {summary.total_billable_amount.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-border-default bg-surface p-4">
            <p className="text-[11px] uppercase text-muted">Costo Interno</p>
            <p className="mt-1 text-xl font-bold text-secondary">
              {currency} {summary.total_internal_cost.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-border-default bg-surface p-4">
            <p className="text-[11px] uppercase text-muted">Presupuesto Restante</p>
            <p className={`mt-1 text-xl font-bold ${summary.remaining_budget < 0 ? 'text-danger' : 'text-primary'}`}>
              {currency} {summary.remaining_budget.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-border-default bg-surface p-4">
            <p className="text-[11px] uppercase text-muted">Margen Estimado</p>
            <p className="mt-1 text-xl font-bold text-success">
              {currency} {summary.margin_amount.toLocaleString()} ({summary.margin_pct}%)
            </p>
          </div>
        </div>
      )}

      {/* Config Form */}
      <div className="rounded-xl border border-border-default bg-surface p-5 space-y-4">
        <h2 className="text-sm font-semibold text-primary">Configuración de Presupuesto y Tarifas Base</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5 text-xs">
          <div>
            <label className="block text-muted mb-1">Moneda</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-lg border border-border-default bg-surface-subtle px-3 py-2 text-primary"
            >
              <option value="USD">USD</option>
              <option value="DOP">DOP</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
          <div>
            <label className="block text-muted mb-1">Presupuesto Total</label>
            <input
              type="number"
              value={totalBudget}
              onChange={(e) => setTotalBudget(e.target.value)}
              className="w-full rounded-lg border border-border-default bg-surface-subtle px-3 py-2 text-primary"
            />
          </div>
          <div>
            <label className="block text-muted mb-1">Tarifa Facturable / h</label>
            <input
              type="number"
              value={defaultBill}
              onChange={(e) => setDefaultBill(e.target.value)}
              className="w-full rounded-lg border border-border-default bg-surface-subtle px-3 py-2 text-primary"
            />
          </div>
          <div>
            <label className="block text-muted mb-1">Costo Interno / h</label>
            <input
              type="number"
              value={defaultCost}
              onChange={(e) => setDefaultCost(e.target.value)}
              className="w-full rounded-lg border border-border-default bg-surface-subtle px-3 py-2 text-primary"
            />
          </div>
          <div>
            <label className="block text-muted mb-1">Alerta (%)</label>
            <input
              type="number"
              min={10}
              max={100}
              value={alertPct}
              onChange={(e) => setAlertPct(e.target.value)}
              className="w-full rounded-lg border border-border-default bg-surface-subtle px-3 py-2 text-primary"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => saveBudgetMutation.mutate()}
          disabled={saveBudgetMutation.isPending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg hover:opacity-90"
        >
          <Save className="h-3.5 w-3.5" /> Guardar Presupuesto
        </button>
      </div>

      {/* Member Rates Table */}
      <div className="overflow-x-auto rounded-xl border border-border-default bg-surface">
        <table className="min-w-full divide-y divide-border-default text-xs">
          <thead className="bg-surface-subtle text-left text-secondary">
            <tr>
              <th className="px-4 py-3">Colaborador</th>
              <th className="px-4 py-3 text-right">Horas</th>
              <th className="px-4 py-3 text-right">Costo / h</th>
              <th className="px-4 py-3 text-right">Facturable / h</th>
              <th className="px-4 py-3 text-right">Costo Total</th>
              <th className="px-4 py-3 text-right">Facturable Total</th>
              <th className="px-4 py-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-default/60">
            {members.map((m) => (
              <tr key={m.user_id}>
                <td className="px-4 py-2.5">
                  <p className="font-medium text-primary">{m.full_name}</p>
                  <p className="text-[11px] text-muted">{m.email}</p>
                </td>
                <td className="px-4 py-2.5 text-right font-mono">{m.total_hours}h</td>
                <td className="px-4 py-2.5 text-right">
                  <input
                    type="number"
                    value={rateEdits[m.user_id]?.cost ?? '0'}
                    onChange={(e) =>
                      setRateEdits((prev) => ({
                        ...prev,
                        [m.user_id]: { ...(prev[m.user_id] || { bill: '0' }), cost: e.target.value },
                      }))
                    }
                    className="w-20 rounded border border-border-default bg-surface-subtle px-2 py-1 text-right text-primary"
                  />
                </td>
                <td className="px-4 py-2.5 text-right">
                  <input
                    type="number"
                    value={rateEdits[m.user_id]?.bill ?? '0'}
                    onChange={(e) =>
                      setRateEdits((prev) => ({
                        ...prev,
                        [m.user_id]: { ...(prev[m.user_id] || { cost: '0' }), bill: e.target.value },
                      }))
                    }
                    className="w-20 rounded border border-border-default bg-surface-subtle px-2 py-1 text-right text-primary"
                  />
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-secondary">
                  {currency} {m.internal_cost.toLocaleString()}
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-semibold text-success">
                  {currency} {m.billable_amount.toLocaleString()}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => void saveMemberRate(m.user_id)}
                    className="rounded-lg bg-surface-subtle px-2.5 py-1 font-semibold text-accent hover:bg-accent hover:text-accent-fg"
                  >
                    Guardar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
