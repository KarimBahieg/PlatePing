import Link from 'next/link';
import { Badge } from '@plateping/ui';
import { can } from '@plateping/shared';
import { ActionButton } from '@/components/admin-bits';
import { DataTable } from '@/components/data-table';
import { requireAdminPage } from '@/lib/session';
import { listUsers } from '@/server/admin';

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { db, session } = await requireAdminPage('user:view_basic', '/admin/users');
  const q = (await searchParams).q;
  const rows = await listUsers(db, session, q);
  const canSuspend = can(session.user.adminRole, 'user:suspend');
  return <><h1 className="font-display text-h1 font-bold">Users</h1>
    <form className="flex max-w-md gap-2"><label className="sr-only" htmlFor="q">Search by name or ID</label><input id="q" name="q" defaultValue={q} placeholder="Name or user ID" className="min-h-[44px] w-full rounded-[10px] bg-white px-3 ring-1 ring-inset ring-slate-300" /><button className="rounded-[10px] bg-midnight px-4 font-semibold text-white">Search</button></form>
    <p className="text-sm text-slate-500">Contact details are masked. Full details need a super administrator or a time-boxed, audited support grant.</p>
    <DataTable rows={rows} cols={[{ h: 'Name', c: (r) => <Link className="text-electric underline" href={`/admin/users/${r.id}`}>{r.displayName}</Link> }, { h: 'Email', c: (r) => r.emailMasked ?? '—' }, { h: 'Status', c: (r) => <Badge tone={r.status === 'active' ? 'success' : 'danger'}>{r.status}</Badge> }, { h: 'Contact', c: (r) => (r.contactVerified ? 'verified' : 'not verified') }, { h: 'Vehicles', c: (r) => r.vehicles }, { h: 'Role', c: (r) => r.adminRole ?? '—' },
      ...(canSuspend ? [{ h: 'Action', c: (r: any) => r.status === 'active' ? <ActionButton label="Suspend" path={`/admin/users/${r.id}/status`} body={{ status: 'suspended', reason: 'Admin action' }} confirmText="Suspend this account? Their sessions will be revoked." variant="danger" /> : <ActionButton label="Reinstate" path={`/admin/users/${r.id}/status`} body={{ status: 'active' }} /> }] : [])]} /></>;
}
