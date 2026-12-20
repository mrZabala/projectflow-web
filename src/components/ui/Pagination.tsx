import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export function Pagination({
  meta,
  onPageChange,
}: {
  meta: PaginationMeta;
  onPageChange: (p: number) => void;
}) {
  if (meta.total === 0) return null;
  const start = (meta.page - 1) * meta.limit + 1;
  const end = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3 border-t border-border-default/80 bg-surface-subtle/60 text-xs text-secondary">
      <span>
        Mostrando <strong className="text-primary">{start}-{end}</strong> de{' '}
        <strong className="text-primary">{meta.total}</strong> registros
      </span>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPageChange(meta.page - 1)}
          disabled={!meta.hasPrev}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-default/80 bg-surface text-primary hover:bg-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Anterior
        </button>
        <span className="px-2.5 py-1.5 text-secondary">
          Página <strong>{meta.page}</strong> de {meta.totalPages}
        </span>
        <button
          onClick={() => onPageChange(meta.page + 1)}
          disabled={!meta.hasNext}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-default/80 bg-surface text-primary hover:bg-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          Siguiente <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
