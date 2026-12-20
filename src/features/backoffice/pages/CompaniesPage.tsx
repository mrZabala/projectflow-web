import React, { useEffect, useState } from 'react';
import { api } from '../../../api/client';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { CompanyStatus } from '../../../constants/enums';
import { PaginationMeta } from '../../../components/ui/Pagination';

interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  email_domain: string;
  owner_name: string;
  owner_email: string;
  status: CompanyStatus;
}

export function CompaniesPage() {
  const [rows, setRows] = useState<CompanyRow[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0, page: 1, limit: 10, totalPages: 1, hasNext: false, hasPrev: false,
  });

  useEffect(() => {
    setLoading(true);
    api.get('/api/backoffice/companies', { params: { page, limit: 10, search } })
      .then(({ data }) => { setRows(data.data); setMeta(data.meta); })
      .finally(() => setLoading(false));
  }, [page, search]);

  const columns: Column<CompanyRow>[] = [
    { key: 'name', header: 'Empresa', render: (r) => <div><p className="font-medium text-primary">{r.name}</p><p className="text-xs text-secondary">@{r.slug}</p></div> },
    { key: 'domain', header: 'Dominio Institucional', render: (r) => <span className="text-secondary">@{r.email_domain}</span> },
    { key: 'owner', header: 'Dueño', render: (r) => <div><p className="text-primary">{r.owner_name}</p><p className="text-xs text-secondary">{r.owner_email}</p></div> },
    { key: 'status', header: 'Estado', render: (r) => <Badge variant={r.status === CompanyStatus.ACTIVE ? 'success' : 'warning'}>{r.status}</Badge> },
  ];

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-primary">Empresas</h1>
        <p className="text-sm text-secondary">Listado global de todas las empresas registradas.</p>
      </div>
      <DataTable
        columns={columns} data={rows} meta={meta} loading={loading}
        searchValue={search} searchPlaceholder="Buscar empresa o dueño..."
        onSearchChange={(val) => { setPage(1); setSearch(val); }}
        onPageChange={setPage}
      />
    </div>
  );
}
