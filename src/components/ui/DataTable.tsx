import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface Column<T> { header: string; cell: (row: T) => ReactNode; className?: string }

export function DataTable<T extends { id: string }>({ rows, columns, actions }: {
  rows: T[]; columns: Column<T>[]; actions?: (row: T) => ReactNode;
}) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-brand-100 text-left text-xs uppercase tracking-wide text-slate-500">
              {columns.map((c) => <th key={c.header} className={cn('px-4 py-3 font-semibold', c.className)}>{c.header}</th>)}
              {actions && <th className="px-4 py-3 text-right font-semibold">Ações</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-brand-50 transition-colors last:border-0 hover:bg-brand-50/50">
                {columns.map((c) => <td key={c.header} className={cn('px-4 py-3 align-middle', c.className)}>{c.cell(r)}</td>)}
                {actions && <td className="px-4 py-3"><div className="flex justify-end gap-1">{actions(r)}</div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="divide-y divide-brand-50 md:hidden">
        {rows.map((r) => (
          <div key={r.id} className="space-y-2 p-4">
            {columns.map((c) => (
              <div key={c.header} className="flex items-start justify-between gap-3 text-sm">
                <span className="shrink-0 text-slate-500">{c.header}</span>
                <span className="min-w-0 break-words text-right">{c.cell(r)}</span>
              </div>
            ))}
            {actions && <div className="flex flex-wrap justify-end gap-1 pt-1">{actions(r)}</div>}
          </div>
        ))}
      </div>
    </>
  );
}
