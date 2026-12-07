import { Badge } from '@plateping/ui';
import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { listIncidentsAdmin } from '@/server/admin';

export default async function Incidents() {
  const { db } = await requireAdminPage('incident:view', '/admin/incidents');
  const rows = await listIncidentsAdmin(db);
  return <><h1 className="font-display text-h1 font-bold">Incidents</h1><p className="text-slate-600">Plates are shown only as a short keyed reference. Admins see the full status ladder; reporters do not.</p>
    <DataTable rows={rows} empty="No incidents yet." cols={[{ h: 'Ref', c: (r) => <code>{r.plateRef}</code> }, { h: 'Jurisdiction', c: (r) => r.jurisdiction }, { h: 'Reason', c: (r) => r.category }, { h: 'Status', c: (r) => <Badge tone={r.status === 'resolved' ? 'success' : 'neutral'}>{r.status}</Badge> }, { h: 'Matched', c: (r) => (r.matched ? 'yes' : 'no') }, { h: 'Suppressed', c: (r) => r.suppressReason ?? '—' }, { h: 'Restricted', c: (r) => (r.restricted ? 'limited verification' : '—') }, { h: 'Created', c: (r) => new Date(r.createdAt).toLocaleString() }]} /></>;
}
