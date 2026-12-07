import { notFound } from 'next/navigation';
import { Alert, Badge } from '@plateping/ui';
import { requireAdminPage } from '@/lib/session';
import { userDetail } from '@/server/admin';
import { HttpError } from '@/server/errors';

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, session } = await requireAdminPage('user:view_basic', `/admin/users/${id}`);
  let u; try { u = await userDetail(db, session, id); } catch (e) { if (e instanceof HttpError) notFound(); throw e; }
  return <><h1 className="font-display text-h1 font-bold">{u.displayName}</h1>
    {!u.fullAccess && <Alert tone="info">Contact details are masked for your role. A super administrator can grant time-boxed support access.</Alert>}
    <dl className="grid max-w-xl gap-2 text-sm sm:grid-cols-[9rem_1fr]"><dt className="text-slate-500">Status</dt><dd><Badge tone={u.status === 'active' ? 'success' : 'danger'}>{u.status}</Badge> {u.suspendedReason}</dd><dt className="text-slate-500">Email</dt><dd>{u.email ?? '—'}</dd><dt className="text-slate-500">Phone</dt><dd dir="ltr" className="text-start">{u.phone ?? '—'}</dd><dt className="text-slate-500">Joined</dt><dd>{new Date(u.createdAt).toLocaleDateString()}</dd></dl>
    <h2 className="font-display text-h3 font-semibold">Vehicles</h2><ul className="text-sm">{u.vehicles.map((v) => <li key={v.id}><span className="plate-text font-bold">{v.plate}</span> {v.jurisdiction} — {v.status.replace('_', ' ')} ({v.relationship})</li>)}{u.vehicles.length === 0 && <li className="text-slate-500">None</li>}</ul></>;
}
