import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { auditLog } from '@/server/admin';

export default async function Audit({ searchParams }: { searchParams: Promise<{ action?: string }> }) {
  const { db } = await requireAdminPage('audit:view', '/admin/audit');
  const a = (await searchParams).action;
  const rows = await auditLog(db, { action: a });
  return <><h1 className="font-display text-h1 font-bold">Audit log</h1><p className="text-slate-600">Append-only: the database rejects updates and deletes. Try <a className="underline" href="?action=verification.evidence_read">evidence reads</a>.</p>
    <DataTable rows={rows} cols={[{ h: 'When', c: (r) => new Date(r.at).toLocaleString() }, { h: 'Actor', c: (r) => `${r.actor ?? 'system'}${r.role ? ` (${r.role})` : ''}` }, { h: 'Action', c: (r) => <code>{r.action}</code> }, { h: 'Target', c: (r) => `${r.targetType ?? ''} ${r.targetId?.slice(0, 8) ?? ''}` }]} /></>;
}
