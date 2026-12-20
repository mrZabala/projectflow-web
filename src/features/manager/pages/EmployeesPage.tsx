import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, Pencil, Plus, Users } from 'lucide-react';
import { api } from '../../../api/client';
import { AccessLevel, UserStatus } from '../../../constants/enums';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { Can } from '../../../components/ui/Can';
import { PaginationMeta } from '../../../components/ui/Pagination';
import { useManagerContext } from '../components/ManagerLayout';
import { CreateEmployeeModal } from '../components/CreateEmployeeModal';
import { EmployeeItem } from '../types';

const AVATAR_GRADIENTS = [
  'from-accent to-accent-hover',
  'from-success to-accent-hover',
  'from-accent to-accent-hover',
  'from-warning to-warning',
  'from-danger to-danger',
  'from-accent to-accent-hover',
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
}

function getGradient(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

export function EmployeesPage() {
  const { activeCompany, loadingCompanies, refreshCompanies, globalSearch } = useManagerContext();

  const [rows, setRows] = useState<EmployeeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [accessFilter, setAccessFilter] = useState<'' | AccessLevel>('');
  const [statusFilter, setStatusFilter] = useState<'' | UserStatus>('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeItem | null>(null);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });

  const effectiveSearch = (search || globalSearch).trim();

  const loadEmployees = useCallback(async () => {
    if (!activeCompany) {
      setRows([]);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get(`/api/companies/${activeCompany.id}/employees`, {
        params: {
          page,
          limit: 10,
          search: effectiveSearch || undefined,
          access_level: accessFilter || undefined,
          status: statusFilter || undefined,
        },
      });
      setRows(data.data || []);
      setMeta(data.meta);
    } finally {
      setLoading(false);
    }
  }, [activeCompany, page, effectiveSearch, accessFilter, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [activeCompany?.id, effectiveSearch, accessFilter, statusFilter]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  async function toggleStatus(emp: EmployeeItem) {
    if (!activeCompany) return;
    const nextStatus =
      emp.status === UserStatus.ACTIVE ? UserStatus.DISABLED : UserStatus.ACTIVE;
    await api.patch(`/api/companies/${activeCompany.id}/employees/${emp.id}`, {
      status: nextStatus,
    });
    toast.success(`Empleado actualizado a ${nextStatus}.`);
    loadEmployees();
  }

  async function copyCompanySlug() {
    if (!activeCompany?.slug) return;
    try {
      await navigator.clipboard.writeText(activeCompany.slug);
      toast.success('Slug de inicio de sesión copiado.');
    } catch {
      toast.error('No se pudo copiar el slug. Puedes seleccionarlo y copiarlo manualmente.');
    }
  }

  const columns: Column<EmployeeItem>[] = [
    {
      key: 'employee',
      header: 'Empleado',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${getGradient(
              r.email
            )} text-xs font-semibold text-primary ring-1 ring-border-default/50`}
          >
            {getInitials(r.full_name)}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-primary truncate">{r.full_name}</p>
            <p className="text-xs text-secondary truncate">{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'access',
      header: 'Nivel de acceso',
      render: (r) => (
        <Badge variant={r.access_level === AccessLevel.BASIC ? 'info' : 'warning'}>
          {r.access_level === AccessLevel.BASIC ? 'Basic' : 'Stakeholder'}
        </Badge>
      ),
    },
    {
      key: 'projects',
      header: 'Proyectos asignados',
      render: (r) =>
        r.projects && r.projects.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 max-w-xs">
            {r.projects.slice(0, 3).map((p) => (
              <span
                key={p.id}
                title={`${p.name} (${p.role_name})`}
                className="inline-flex items-center rounded-md border border-border-default bg-canvas px-2 py-0.5 text-[11px] text-secondary"
              >
                {p.name}
              </span>
            ))}
            {r.projects.length > 3 && (
              <span className="inline-flex items-center rounded-md border border-border-default bg-surface-subtle px-1.5 py-0.5 text-[11px] text-secondary">
                +{r.projects.length - 3}
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted">Sin asignar</span>
        ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (r) => (
        <Badge
          variant={
            r.status === UserStatus.ACTIVE
              ? 'success'
              : r.status === UserStatus.INVITED
                ? 'warning'
                : 'danger'
          }
        >
          {r.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (r) => {
        const isActive = r.status === UserStatus.ACTIVE;
        return (
          <Can permission="employee.manage">
            <div className="inline-flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setEditingEmployee(r);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-secondary hover:text-primary transition"
              >
                <Pencil className="h-3.5 w-3.5 text-secondary" />
                <span>Editar</span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                aria-label={isActive ? 'Desactivar empleado' : 'Activar empleado'}
                onClick={() => toggleStatus(r)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  isActive ? 'bg-accent' : 'bg-inset'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                    isActive ? 'translate-x-[18px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>
          </Can>
        );
      },
    },
  ];

  if (loadingCompanies) {
    return <div className="p-8 text-sm text-secondary">Cargando organización...</div>;
  }

  if (!activeCompany) {
    return (
      <div className="p-8 text-center text-sm text-secondary">
        Selecciona o crea una organización primero.
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-8 max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-secondary mb-1">
            <span>{activeCompany.name}</span>
            <span>/</span>
            <span className="text-primary">Empleados</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-primary flex items-center gap-2.5">
            <Users className="h-6 w-6 text-accent" />
            <span>Empleados / Usuarios</span>
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Crea usuarios una sola vez para <strong className="text-primary">@{activeCompany.email_domain}</strong> y luego asígnalos a tus proyectos.
          </p>
        </div>
      </div>

      <Can permission="employee.manage">
        <div className="flex flex-col gap-3 rounded-xl border border-accent/25 bg-accent/[0.05] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-primary">Slug para iniciar sesión</p>
            <p className="mt-1 text-xs text-secondary">
              Compártelo con tus usuarios; lo necesitan junto con su correo y contraseña para entrar.
            </p>
            <code className="mt-2 inline-block rounded-md border border-border-default bg-canvas px-2.5 py-1.5 text-sm font-medium text-accent">
              {activeCompany.slug}
            </code>
          </div>
          <button
            type="button"
            onClick={copyCompanySlug}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-primary hover:bg-surface-subtle"
          >
            <Copy className="h-3.5 w-3.5" />
            Copiar slug
          </button>
        </div>
      </Can>

      <DataTable
        columns={columns}
        data={rows}
        meta={meta}
        loading={loading}
        searchValue={search}
        searchPlaceholder="Buscar empleado por nombre o correo..."
        onSearchChange={(val) => {
          setPage(1);
          setSearch(val);
        }}
        onPageChange={setPage}
        emptyMessage="No hay empleados registrados en esta empresa."
        headerActions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={accessFilter}
              onChange={(e) => setAccessFilter(e.target.value as '' | AccessLevel)}
              aria-label="Filtrar por nivel de acceso"
              className="h-10 rounded-lg border border-border-default/80 bg-inset px-3 text-xs text-primary focus:border-accent focus:outline-none"
            >
              <option value="">Acceso: Todos</option>
              <option value={AccessLevel.BASIC}>Basic</option>
              <option value={AccessLevel.STAKEHOLDER}>Stakeholder</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | UserStatus)}
              aria-label="Filtrar por estado"
              className="h-10 rounded-lg border border-border-default/80 bg-inset px-3 text-xs text-primary focus:border-accent focus:outline-none"
            >
              <option value="">Estado: Todos</option>
              <option value={UserStatus.ACTIVE}>Activos</option>
              <option value={UserStatus.DISABLED}>Desactivados</option>
              <option value={UserStatus.INVITED}>Invitados</option>
            </select>

            <Can permission="employee.manage">
              <button
                type="button"
                onClick={() => {
                  setEditingEmployee(null);
                  setModalOpen(true);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs sm:text-sm font-semibold text-accent-fg hover:bg-accent-hover transition"
              >
                <Plus className="h-4 w-4" />
                <span>Nuevo empleado</span>
              </button>
            </Can>
          </div>
        }
      />

      <CreateEmployeeModal
        open={modalOpen}
        companyId={activeCompany.id}
        emailDomain={activeCompany.email_domain}
        editingEmployee={editingEmployee}
        onClose={() => setModalOpen(false)}
        onSaved={async () => {
          await Promise.all([loadEmployees(), refreshCompanies()]);
        }}
      />
    </div>
  );
}
