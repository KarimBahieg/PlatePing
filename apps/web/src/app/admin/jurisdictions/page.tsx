import { Badge } from '@plateping/ui';
import { can } from '@plateping/shared';
import { ActionButton } from '@/components/admin-bits';
import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { jurisdictionAdmin, providerStatus } from '@/server/admin';

export default async function Jurisdictions() {
  const { db, session } = await requireAdminPage('jurisdiction:manage', '/admin/jurisdictions');
  const rows = await jurisdictionAdmin(db); const providers = can(session.user.adminRole, 'provider:view') ? providerStatus(db) : [];
  return <><h1 className="font-display text-h1 font-bold">Jurisdictions & providers</h1>
    <p className="max-w-2xl text-slate-600">Plate formats and verification methods live in <code>packages/config</code>. Here you can enable or disable a jurisdiction at runtime. Each one lists what needs qualified local legal review before launch.</p>
    <DataTable rows={rows} cols={[{ h: 'Code', c: (r) => <strong>{r.code}</strong> }, { h: 'Name', c: (r) => r.name }, { h: 'Verification methods', c: (r) => r.methods.join(', ') + (r.registryProvider ? '' : ' (no registry provider)') }, { h: 'Limited mode', c: (r) => (r.limitedVerification.enabled ? `on · ${r.limitedVerification.dailyCap}/day` : 'off') }, { h: 'Vehicles', c: (r) => `${r.vehicles} (${r.verified} verified)` }, { h: 'Legal review needed', c: (r) => <ul className="list-disc ps-4 text-xs">{r.legalReview.map((l: string) => <li key={l}>{l}</li>)}</ul> },
      { h: 'Enabled', c: (r) => <span className="flex items-center gap-2"><Badge tone={r.enabled ? 'success' : 'neutral'}>{r.enabled ? 'on' : 'off'}</Badge><ActionButton label={r.enabled ? 'Disable' : 'Enable'} path={`/admin/jurisdictions/${r.code}`} body={{ enabled: !r.enabled }} /></span> }]} />
    <h2 className="font-display text-h3 font-semibold">Notification providers</h2>
    <DataTable rows={providers} cols={[{ h: 'Provider', c: (p) => p.name }, { h: 'Channel', c: (p) => p.channel }, { h: 'Simulated', c: (p) => (p.simulated ? 'yes' : 'no') }, { h: 'Configured', c: (p) => (p.configured ? 'yes' : 'no') }, { h: 'Usable now', c: (p) => <Badge tone={p.usable ? 'success' : 'neutral'}>{p.usable ? 'usable' : 'not usable'}</Badge> }]} /></>;
}
