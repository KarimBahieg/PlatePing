import Link from 'next/link';
import { Badge } from '@plateping/ui';
import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { reviewQueue } from '@/server/vehicles';

export default async function Queue() {
  const { db } = await requireAdminPage('verification:review', '/admin/verification');
  const rows = await reviewQueue(db);
  return <><h1 className="font-display text-h1 font-bold">Verification queue</h1><p className="text-slate-600">Claims waiting for human review. Contact verification is shown separately from vehicle verification.</p>
    <DataTable rows={rows} empty="No claims waiting." caption="Verification claims" cols={[
      { h: 'Plate', c: (r) => <Link className="plate-text font-bold text-electric underline" href={`/admin/verification/${r.id}`}>{r.plate}</Link> }, { h: 'Jurisdiction', c: (r) => r.jurisdiction }, { h: 'Claimant', c: (r) => r.claimant },
      { h: 'Method', c: (r) => `${r.method.replace('_', ' ')} (${r.claimType.replace('_', ' ')})` }, { h: 'Evidence', c: (r) => r.evidenceCount }, { h: 'Claim', c: (r) => <Badge tone={r.status === 'open' ? 'warning' : 'info'}>{r.status.replace('_', ' ')}</Badge> }, { h: 'Submitted', c: (r) => new Date(r.submittedAt).toLocaleString() },
    ]} /></>;
}
