import { Badge } from '@plateping/ui';
import { ActionButton } from '@/components/admin-bits';
import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { listAbuse } from '@/server/admin';

export default async function Abuse() {
  const { db } = await requireAdminPage('abuse:handle', '/admin/abuse');
  const rows = await listAbuse(db);
  return <><h1 className="font-display text-h1 font-bold">Abuse & harassment reports</h1>
    <DataTable rows={rows} empty="No open reports." cols={[{ h: 'Filed by', c: (r) => <Badge>{r.filedBy}</Badge> }, { h: 'Reason', c: (r) => r.reason.replace('_', ' ') }, { h: 'Details', c: (r) => r.details ?? '—' }, { h: 'Category', c: (r) => `${r.category ?? '—'} · ${r.jurisdiction ?? ''}` }, { h: 'When', c: (r) => new Date(r.createdAt).toLocaleString() },
      { h: 'Action', c: (r) => <span className="flex flex-wrap gap-2"><ActionButton label="Action + suspend reporter" path={`/admin/abuse/${r.id}`} body={{ action: 'actioned', suspendReporter: true }} confirmText="Suspend the reporting account (if registered)?" variant="danger" /><ActionButton label="Mark actioned" path={`/admin/abuse/${r.id}`} body={{ action: 'actioned' }} /><ActionButton label="Dismiss" path={`/admin/abuse/${r.id}`} body={{ action: 'dismissed' }} variant="ghost" /></span> }]} /></>;
}
