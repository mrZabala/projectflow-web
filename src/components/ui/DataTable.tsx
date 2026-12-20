import React from 'react';
import { Search } from 'lucide-react';
import { Pagination, PaginationMeta } from './Pagination';

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  meta: PaginationMeta;
  loading?: boolean;
  searchValue?: string;
  searchPlaceholder?: string;
  onSearchChange?: (val: string) => void;
  onPageChange: (page: number) => void;
  headerActions?: React.ReactNode;
  emptyMessage?: string;
}

export function DataTable<T extends { id: string }>({
  columns,
  data,
  meta,
  loading = false,
  searchValue = '',
  searchPlaceholder = 'Buscar...',
  onSearchChange,
  onPageChange,
  headerActions,
  emptyMessage = 'No se encontraron registros.',
}: DataTableProps<T>) {
  return (
    <div className="rounded-xl border border-border-default/80 bg-surface/90 overflow-visible shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-border-default/80">
        {onSearchChange ? (
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-10 pl-10 pr-3.5 rounded-lg bg-inset border border-border-default/70 text-sm text-primary placeholder:text-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition"
            />
          </div>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-2.5">{headerActions}</div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border-default/80 bg-surface-subtle/70 text-[11px] uppercase tracking-wider text-secondary">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-5 py-3 font-semibold ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle/70 text-sm text-primary">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-12 text-center text-secondary">
                  Cargando datos...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-12 text-center text-muted">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr key={row.id} className="hover:bg-surface-subtle/35 transition">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-5 py-3.5 ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="overflow-hidden rounded-b-xl">
        <Pagination meta={meta} onPageChange={onPageChange} />
      </div>
    </div>
  );
}
