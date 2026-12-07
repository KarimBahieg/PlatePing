import { Badge } from '@plateping/ui';
import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { deliveryMonitor } from '@/server/admin';

export default async function Deliveries() {
  const { db } = await requireAdminPage('delivery:view', '/admin/deliveries');
  const d = await deliveryMonitor(db);
  return <><h1 className="font-display text-h1 font-bold">Delivery monitoring</h1>
    <DataTable rows={d.byStatus} empty="No deliveries in 7 days." cols={[{ h: 'Channel', c: (r: any) => r.channel }, { h: 'Status', c: (r: any) => r.status }, { h: 'Count (7d)', c: (r: any) => r.n }]} />
    <h2 className="font-display text-h3 font-semibold">Recent attempts</h2>
    <DataTable rows={d.recent} cols={[{ h: 'Channel', c: (r) => r.channel }, { h: 'Status', c: (r) => <Badge tone={r.status === 'dead' || r.status === 'failed' ? 'danger' : r.status === 'delivered' ? 'success' : 'neutral'}>{r.status}</Badge> }, { h: 'Provider', c: (r) => r.provider ?? '—' }, { h: 'Attempts', c: (r) => r.attempts }, { h: 'Last error', c: (r) => r.error ?? '—' }, { h: 'Created', c: (r) => new Date(r.createdAt).toLocaleString() }]} /></>;
}
