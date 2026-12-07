import type { ReactNode } from 'react';
export function DataTable<T>({ rows, cols, empty = 'Nothing here.', caption }: { rows: T[]; cols: Array<{ h: string; c: (r: T) => ReactNode; cls?: string }>; empty?: string; caption?: string }) {
  if (!rows.length) return <p className="py-6 text-slate-600">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200">
      <table className="w-full min-w-[640px] text-start text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-slate-50 text-start"><tr>{cols.map((c) => <th key={c.h} scope="col" className="px-4 py-3 text-start font-medium text-slate-600">{c.h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{rows.map((r, i) => <tr key={i} className="align-top">{cols.map((c) => <td key={c.h} className={`px-4 py-3 ${c.cls ?? ''}`}>{c.c(r)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
