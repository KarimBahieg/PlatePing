import { Badge } from '@plateping/ui';
import { ActionButton } from '@/components/admin-bits';
import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { listSupport } from '@/server/support';

export default async function SupportQueue() {
  const { db } = await requireAdminPage('support:handle', '/admin/support');
  const rows = await listSupport(db);
  return <><h1 className="font-display text-h1 font-bold">Support requests</h1><p className="max-w-2xl text-slate-600">Messages from the contact and help forms. Reply addresses are not shown here; closing a request erases the address.</p>
    <DataTable rows={rows} empty="Inbox zero." cols={[{ h: 'From', c: (r) => r.user }, { h: 'Category', c: (r) => <Badge>{r.category}</Badge> }, { h: 'Message', c: (r) => <span className="whitespace-pre-wrap">{r.message}</span> }, { h: 'Reply address', c: (r) => (r.hasReplyAddress ? 'provided' : 'none') }, { h: 'When', c: (r) => new Date(r.createdAt).toLocaleString() },
      { h: 'Action', c: (r) => <span className="flex gap-2"><ActionButton label="Mark answered" path={`/admin/support/${r.id}`} body={{ status: 'answered' }} /><ActionButton label="Close" path={`/admin/support/${r.id}`} body={{ status: 'closed' }} variant="ghost" /></span> }]} /></>;
}
