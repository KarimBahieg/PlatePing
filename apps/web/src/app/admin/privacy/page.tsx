import { Badge } from '@plateping/ui';
import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { privacyRequests } from '@/server/admin';

export default async function Privacy() {
  const { db } = await requireAdminPage('privacy:handle', '/admin/privacy');
  const rows = await privacyRequests(db);
  return <><h1 className="font-display text-h1 font-bold">Privacy requests</h1><p className="max-w-2xl text-slate-600">Account deletion is self-service and immediate; this list proves each request was honoured without keeping personal data (only a keyed hash). Retention jobs (<code>npm run retention</code>) purge evidence, plates and messages on schedule — see docs/security.md.</p>
    <DataTable rows={rows} empty="No deletion requests yet." cols={[{ h: 'Reference', c: (r) => <code>{r.ref}</code> }, { h: 'Status', c: (r) => <Badge tone="success">{r.status}</Badge> }, { h: 'Requested', c: (r) => new Date(r.requestedAt).toLocaleString() }, { h: 'Completed', c: (r) => (r.completedAt ? new Date(r.completedAt).toLocaleString() : '—') }]} /></>;
}
