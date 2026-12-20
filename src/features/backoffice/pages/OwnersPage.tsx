import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Building2,
  Eye,
  EyeOff,
  Globe,
  Hash,
  Lock,
  Mail,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { api } from '../../../api/client';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { UserStatus } from '../../../constants/enums';
import { PaginationMeta } from '../../../components/ui/Pagination';
import { useBackofficeContext } from '../../../components/layout/BackofficeLayout';
import { useConfirm } from '../../../context/ConfirmContext';
import { slugify } from '../../../utils/slugify';

interface OwnerRow {
  id: string;
  full_name: string;
  email: string;
  status: UserStatus;
  max_companies: number;
  max_projects_per_company: number;
  max_employees: number;
  current_companies: number;
  created_at?: string;
}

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

function getAvatarGradient(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function getStatusBadge(status: UserStatus) {
  switch (status) {
    case UserStatus.ACTIVE:
      return <Badge variant="success">ACTIVE</Badge>;
    case UserStatus.INVITED:
      return <Badge variant="warning">INVITED</Badge>;
    default:
      return <Badge variant="danger">DISABLED</Badge>;
  }
}

const EMPTY_OWNER_FORM = {
  full_name: '',
  email: '',
  password: '',
  max_companies: 1,
  max_projects_per_company: 3,
  max_employees: 10,
  company_name: '',
  company_slug: '',
  email_domain: '',
};

const EMPTY_COMPANY_FORM = {
  name: '',
  slug: '',
  email_domain: '',
  description: '',
};

export function OwnersPage() {
  const { counts, refreshCounts } = useBackofficeContext();
  const confirm = useConfirm();
  const [rows, setRows] = useState<OwnerRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | UserStatus>('ALL');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  // Create / Edit Owner modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOwner, setEditingOwner] = useState<OwnerRow | null>(null);
  const [form, setForm] = useState(EMPTY_OWNER_FORM);
  const [initialSlugTouched, setInitialSlugTouched] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  // Add additional company modal
  const [companyTargetOwner, setCompanyTargetOwner] = useState<OwnerRow | null>(null);
  const [companyForm, setCompanyForm] = useState(EMPTY_COMPANY_FORM);
  const [extraSlugTouched, setExtraSlugTouched] = useState(false);
  const [savingCompany, setSavingCompany] = useState(false);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });

  async function loadOwners(targetPage = page, targetSearch = search) {
    setLoading(true);
    try {
      const { data } = await api.get('/api/backoffice/owners', {
        params: { page: targetPage, limit: 10, search: targetSearch },
      });
      setRows(data.data);
      setMeta(data.meta);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOwners(page, search);
  }, [page, search]);

  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenuId]);

  const filteredRows = useMemo(() => {
    if (statusFilter === 'ALL') return rows;
    return rows.filter((r) => r.status === statusFilter);
  }, [rows, statusFilter]);

  const kpis = useMemo(() => {
    const activeInPage = rows.filter((r) => r.status === UserStatus.ACTIVE).length;
    const totalCompanyLimit = rows.reduce((acc, r) => acc + r.max_companies, 0);
    const totalEmployeeLimit = rows.reduce((acc, r) => acc + r.max_employees, 0);
    return { activeInPage, totalCompanyLimit, totalEmployeeLimit };
  }, [rows]);

  function openCreateModal() {
    setEditingOwner(null);
    setForm(EMPTY_OWNER_FORM);
    setInitialSlugTouched(false);
    setShowPassword(false);
    setModalOpen(true);
  }

  function openEditModal(owner: OwnerRow) {
    setEditingOwner(owner);
    setForm({
      ...EMPTY_OWNER_FORM,
      full_name: owner.full_name,
      email: owner.email,
      max_companies: owner.max_companies,
      max_projects_per_company: owner.max_projects_per_company,
      max_employees: owner.max_employees,
    });
    setModalOpen(true);
  }

  function openAddCompanyModal(owner: OwnerRow) {
    setCompanyTargetOwner(owner);
    setCompanyForm(EMPTY_COMPANY_FORM);
    setExtraSlugTouched(false);
  }

  async function handleSaveOwner(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingOwner) {
        await api.patch(`/api/backoffice/owners/${editingOwner.id}`, {
          full_name: form.full_name.trim(),
          max_companies: form.max_companies,
          max_projects_per_company: form.max_projects_per_company,
          max_employees: form.max_employees,
        });
        toast.success('Dueño actualizado correctamente.');
        setModalOpen(false);
        await Promise.all([loadOwners(page, search), refreshCounts()]);
      } else {
        await api.post('/api/backoffice/owners', {
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          password: form.password,
          max_companies: form.max_companies,
          max_projects_per_company: form.max_projects_per_company,
          max_employees: form.max_employees,
          company_name: form.company_name.trim(),
          company_slug: form.company_slug.trim() || slugify(form.company_name),
          email_domain: form.email_domain.trim(),
        });
        toast.success('Dueño y primera empresa creados correctamente.');
        setModalOpen(false);
        setForm(EMPTY_OWNER_FORM);
        await Promise.all([loadOwners(1, search), refreshCounts()]);
      }
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCompany(e: React.FormEvent) {
    e.preventDefault();
    if (!companyTargetOwner) return;
    setSavingCompany(true);
    try {
      await api.post(`/api/backoffice/owners/${companyTargetOwner.id}/companies`, {
        name: companyForm.name.trim(),
        slug: companyForm.slug.trim() || slugify(companyForm.name),
        email_domain: companyForm.email_domain.trim(),
        description: companyForm.description.trim() || undefined,
      });
      toast.success(`Empresa agregada a ${companyTargetOwner.full_name}.`);
      setCompanyTargetOwner(null);
      await Promise.all([loadOwners(page, search), refreshCounts()]);
    } catch {
      // Interceptor muestra Toast
    } finally {
      setSavingCompany(false);
    }
  }

  async function toggleStatus(owner: OwnerRow) {
    const nextStatus =
      owner.status === UserStatus.ACTIVE ? UserStatus.DISABLED : UserStatus.ACTIVE;
    await api.patch(`/api/backoffice/owners/${owner.id}/status`, { status: nextStatus });
    toast.success(`Dueño actualizado a ${nextStatus}.`);
    loadOwners(page, search);
  }

  async function handleDelete(owner: OwnerRow) {
    setOpenMenuId(null);
    if (!(await confirm({ title: 'Eliminar dueño', message: `¿Eliminar al dueño "${owner.full_name}" y sus empresas asociadas?`, confirmLabel: 'Eliminar' }))) {
      return;
    }
    await api.delete(`/api/backoffice/owners/${owner.id}`);
    toast.success('Dueño eliminado correctamente.');
    await Promise.all([loadOwners(page, search), refreshCounts()]);
  }

  const columns: Column<OwnerRow>[] = [
    {
      key: 'name',
      header: 'Dueño',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${getAvatarGradient(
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
      key: 'companies',
      header: 'Empresas (Act / Máx)',
      render: (r) => (
        <span className="font-medium text-primary tabular-nums">
          {r.current_companies}{' '}
          <span className="text-muted font-normal">/ {r.max_companies}</span>
        </span>
      ),
    },
    {
      key: 'quotas',
      header: 'Límites de cuota',
      render: (r) => (
        <span className="text-secondary text-xs sm:text-sm tabular-nums">
          {r.max_projects_per_company} proy · {r.max_employees} usrs
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (r) => getStatusBadge(r.status),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (r) => {
        const isActive = r.status === UserStatus.ACTIVE;
        const reachedLimit = r.current_companies >= r.max_companies;
        return (
          <div className="inline-flex items-center justify-end gap-2.5">
            {!reachedLimit && (
              <button
                type="button"
                onClick={() => openAddCompanyModal(r)}
                className="inline-flex items-center gap-1 rounded-md border border-border-default/80 bg-inset px-2.5 py-1 text-xs font-medium text-accent hover:border-accent/50 hover:bg-accent-hover/10 transition"
                title="Agregar empresa adicional"
              >
                <Plus className="h-3 w-3" />
                <span>Empresa</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openEditModal(r)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary transition"
            >
              <Pencil className="h-3.5 w-3.5 text-secondary" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-label={isActive ? 'Desactivar dueño' : 'Activar dueño'}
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

            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenMenuId(openMenuId === r.id ? null : r.id)}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-secondary hover:bg-surface-subtle hover:text-primary transition"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
                <span>Más</span>
              </button>
              {openMenuId === r.id && (
                <div className="absolute right-0 mt-1.5 w-44 rounded-lg border border-border-default/80 bg-surface py-1 shadow-xl z-30 text-left">
                  <button
                    type="button"
                    onClick={() => handleDelete(r)}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-danger hover:bg-danger/10 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Eliminar dueño</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      },
    },
  ];

  return (
    <div className="p-5 sm:p-7 space-y-6 max-w-[1440px] mx-auto">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary">Dueños de Empresas</h1>
        <p className="mt-1 text-sm text-secondary">
          Administra cuentas, cuotas, empresas y límites de acceso globales.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border-default/80 bg-surface/90 px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-secondary">Dueños Totales</p>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="text-2xl font-bold text-primary tabular-nums">
              {counts.ownersTotal || meta.total}
            </span>
            <span className="text-xs font-medium text-success">
              {kpis.activeInPage} activos
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border-default/80 bg-surface/90 px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-secondary">Empresas Creadas</p>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-primary tabular-nums">
              {counts.companiesTotal}
            </span>
            <span className="text-xs text-secondary tabular-nums">
              / {kpis.totalCompanyLimit} límite
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border-default/80 bg-surface/90 px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-secondary">Cuota de Empleados</p>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-primary tabular-nums">
              {kpis.totalEmployeeLimit}
            </span>
            <span className="text-xs text-secondary">máx. asignados</span>
          </div>
        </div>

        <Link
          to="/backoffice/password-resets"
          className="rounded-xl border border-border-default/80 bg-surface/90 px-5 py-4 shadow-sm hover:border-warning/40 transition block"
        >
          <p className="text-xs font-medium text-secondary">Resets Pendientes</p>
          <div className="mt-2.5 flex items-center gap-2.5">
            <span
              className={`text-2xl font-bold tabular-nums ${
                counts.pendingResets > 0 ? 'text-warning' : 'text-primary'
              }`}
            >
              {counts.pendingResets}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                counts.pendingResets > 0
                  ? 'border-warning/35 bg-warning/10 text-warning'
                  : 'border-border-default bg-surface-subtle/60 text-secondary'
              }`}
            >
              {counts.pendingResets} solicitud{counts.pendingResets === 1 ? '' : 'es'}
            </span>
          </div>
        </Link>
      </div>

      {/* Owners Table */}
      <DataTable
        columns={columns}
        data={filteredRows}
        meta={meta}
        loading={loading}
        searchValue={search}
        searchPlaceholder="Buscar dueño por nombre o correo..."
        onSearchChange={(val) => {
          setPage(1);
          setSearch(val);
        }}
        onPageChange={setPage}
        emptyMessage="No hay dueños registrados aún."
        headerActions={
          <>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | UserStatus)}
              aria-label="Filtrar por estado"
              className="h-10 rounded-lg border border-border-default/80 bg-inset px-3 text-xs font-medium text-primary focus:outline-none focus:border-accent transition"
            >
              <option value="ALL">Todos</option>
              <option value={UserStatus.ACTIVE}>Activos</option>
              <option value={UserStatus.INVITED}>Invitados</option>
              <option value={UserStatus.DISABLED}>Desactivados</option>
            </select>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs sm:text-sm font-semibold text-accent-fg hover:bg-accent-hover transition"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo Dueño</span>
            </button>
          </>
        }
      />

      {/* Modal: Create (Owner + First Company) / Edit Owner */}
      <Modal
        open={modalOpen}
        title={editingOwner ? 'Editar Dueño' : 'Crear Dueño y Empresa Inicial'}
        subtitle={
          editingOwner
            ? 'Actualiza los datos y límites de cuota del dueño.'
            : 'Se crearán el dueño y su primera empresa de forma atómica.'
        }
        maxWidthClass="max-w-lg"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveOwner} className="space-y-5">
          {/* Section 1: Owner Data */}
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-secondary">
              <User className="h-3.5 w-3.5 text-accent" />
              <span>Datos del Dueño</span>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-secondary">
                Nombre completo
              </label>
              <div className="flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3 focus-within:border-accent transition">
                <User className="h-4 w-4 shrink-0 text-secondary" />
                <input
                  required
                  minLength={2}
                  placeholder="Carlos Méndez"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-secondary">
                Correo electrónico <span className="text-muted font-normal">(único global)</span>
              </label>
              <div
                className={`flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3 transition ${
                  editingOwner ? 'opacity-60 cursor-not-allowed' : 'focus-within:border-accent'
                }`}
              >
                <Mail className="h-4 w-4 shrink-0 text-secondary" />
                <input
                  required
                  type="email"
                  disabled={!!editingOwner}
                  placeholder="carlos@mendeztech.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none disabled:cursor-not-allowed"
                />
              </div>
            </div>

            {!editingOwner && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-secondary">
                  Contraseña temporal <span className="text-muted font-normal">(mín. 8 caracteres)</span>
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3 focus-within:border-accent transition">
                  <Lock className="h-4 w-4 shrink-0 text-secondary" />
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    minLength={8}
                    placeholder="••••••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="text-secondary hover:text-primary transition"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-secondary">
                  Máx. Empresas
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.max_companies}
                  onChange={(e) =>
                    setForm({ ...form, max_companies: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="h-9 w-full rounded-lg border border-border-default/70 bg-inset px-3 text-sm text-primary tabular-nums focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-secondary">
                  Máx. Proy/Emp
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.max_projects_per_company}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      max_projects_per_company: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="h-9 w-full rounded-lg border border-border-default/70 bg-inset px-3 text-sm text-primary tabular-nums focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-secondary">
                  Máx. Empleados
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.max_employees}
                  onChange={(e) =>
                    setForm({ ...form, max_employees: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="h-9 w-full rounded-lg border border-border-default/70 bg-inset px-3 text-sm text-primary tabular-nums focus:border-accent focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: First Company (only when creating) */}
          {!editingOwner && (
            <div className="space-y-3.5 border-t border-border-default/90 pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-secondary">
                <Building2 className="h-3.5 w-3.5 text-accent" />
                <span>Primera Empresa (Obligatoria)</span>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-secondary">
                  Nombre de la empresa
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-border-default/70 bg-inset px-3 focus-within:border-accent transition">
                  <Building2 className="h-4 w-4 shrink-0 text-secondary" />
                  <input
                    required
                    minLength={2}
                    placeholder="CuadreEnv SRL"
                    value={form.company_name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        company_name: val,
                        company_slug: initialSlugTouched ? prev.company_slug : slugify(val),
                      }));
                    }}
                    className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-secondary">
                    Slug para empleados
                  </label>
                  <div className="flex items-center gap-2 rounded-lg border border-border-default/70 bg-inset px-3 focus-within:border-accent transition">
                    <Hash className="h-3.5 w-3.5 shrink-0 text-secondary" />
                    <input
                      required
                      minLength={2}
                      pattern="[a-z0-9-]+"
                      title="Solo minúsculas, números y guiones"
                      placeholder="cuadreenv"
                      value={form.company_slug}
                      onChange={(e) => {
                        setInitialSlugTouched(true);
                        setForm({
                          ...form,
                          company_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                        });
                      }}
                      className="h-10 w-full bg-transparent text-sm font-mono text-primary placeholder:text-muted focus:outline-none"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    Los empleados usarán este slug en /login
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-secondary">
                    Dominio institucional
                  </label>
                  <div className="flex items-center gap-2 rounded-lg border border-border-default/70 bg-inset px-3 focus-within:border-accent transition">
                    <Globe className="h-3.5 w-3.5 shrink-0 text-secondary" />
                    <input
                      required
                      minLength={3}
                      placeholder="cuadreenv.app"
                      value={form.email_domain}
                      onChange={(e) => setForm({ ...form, email_domain: e.target.value })}
                      className="h-10 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-default/90">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-9 rounded-lg border border-border-default/80 bg-surface-subtle/50 px-4 text-xs font-medium text-primary hover:bg-surface-subtle transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover transition disabled:opacity-50"
            >
              {saving
                ? 'Guardando...'
                : editingOwner
                  ? 'Guardar cambios'
                  : 'Crear Dueño y Empresa'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add Additional Company to Existing Owner */}
      <Modal
        open={!!companyTargetOwner}
        title="Agregar Empresa"
        subtitle={
          companyTargetOwner
            ? `Para ${companyTargetOwner.full_name} (${companyTargetOwner.current_companies}/${companyTargetOwner.max_companies} usadas)`
            : undefined
        }
        maxWidthClass="max-w-md"
        onClose={() => setCompanyTargetOwner(null)}
      >
        <form onSubmit={handleAddCompany} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-secondary">
              Nombre de la empresa
            </label>
            <input
              required
              minLength={2}
              placeholder="Nueva División SRL"
              value={companyForm.name}
              onChange={(e) => {
                const val = e.target.value;
                setCompanyForm((prev) => ({
                  ...prev,
                  name: val,
                  slug: extraSlugTouched ? prev.slug : slugify(val),
                }));
              }}
              className="h-10 w-full rounded-lg border border-border-default/70 bg-inset px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-secondary">
              Slug para empleados
            </label>
            <input
              required
              minLength={2}
              pattern="[a-z0-9-]+"
              placeholder="nueva-division"
              value={companyForm.slug}
              onChange={(e) => {
                setExtraSlugTouched(true);
                setCompanyForm({
                  ...companyForm,
                  slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                });
              }}
              className="h-10 w-full rounded-lg border border-border-default/70 bg-inset px-3 text-sm font-mono text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-muted">
              Los empleados usarán este slug en /login
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-secondary">
              Dominio institucional
            </label>
            <input
              required
              minLength={3}
              placeholder="nuevadivision.com"
              value={companyForm.email_domain}
              onChange={(e) => setCompanyForm({ ...companyForm, email_domain: e.target.value })}
              className="h-10 w-full rounded-lg border border-border-default/70 bg-inset px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-secondary">
              Descripción <span className="text-muted font-normal">(opcional)</span>
            </label>
            <input
              placeholder="Descripción breve de la empresa"
              value={companyForm.description}
              onChange={(e) => setCompanyForm({ ...companyForm, description: e.target.value })}
              className="h-10 w-full rounded-lg border border-border-default/70 bg-inset px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border-default/90">
            <button
              type="button"
              onClick={() => setCompanyTargetOwner(null)}
              className="h-9 rounded-lg border border-border-default/80 bg-surface-subtle/50 px-4 text-xs font-medium text-primary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingCompany}
              className="h-9 rounded-lg bg-accent px-4 text-xs font-semibold text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              {savingCompany ? 'Guardando...' : 'Agregar Empresa'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
