import { ActionButton } from '@/components/admin-bits';
import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { listAppeals } from '@/server/admin';

export default async function Appeals() {
  const { db } = await requireAdminPage('appeal:decide', '/admin/appeals');
  const rows = await listAppeals(db);
  return <><h1 className="font-display text-h1 font-bold">Appeals</h1><p className="text-slate-600">Legitimate users who were restricted can appeal. Overturning an account appeal restores access.</p>
    <DataTable rows={rows} empty="No open appeals." cols={[{ h: 'User', c: (r) => r.user }, { h: 'Type', c: (r) => r.kind }, { h: 'Message', c: (r) => r.message }, { h: 'When', c: (r) => new Date(r.createdAt).toLocaleString() }, { h: 'Decision', c: (r) => <span className="flex gap-2"><ActionButton label="Overturn (restore)" path={`/admin/appeals/${r.id}`} body={{ outcome: 'overturned' }} variant="primary" /><ActionButton label="Uphold" path={`/admin/appeals/${r.id}`} body={{ outcome: 'upheld' }} /></span> }]} /></>;
}
