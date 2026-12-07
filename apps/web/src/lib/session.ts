import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Permission } from '@plateping/shared';
import { can } from '@plateping/shared';
import { getDb } from '@/server/db';
import { getSession } from '@/server/auth';

/** Server-component session lookup (cookie only; the same logic the API uses). */
export async function pageSession() {
  const h = await headers();
  const db = await getDb();
  return { db, session: await getSession(db, new Request('http://localhost/', { headers: { cookie: h.get('cookie') ?? '' } })) };
}
export async function requireUserPage(next = '/app') {
  const r = await pageSession();
  if (!r.session) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return { db: r.db, session: r.session };
}
export async function requireAdminPage(perm: Permission, next = '/admin') {
  const r = await requireUserPage(next);
  const u = r.session.user;
  if (!u.adminRole) redirect('/app');
  if (!u.mfaEnabled || !r.session.mfaPassed) redirect('/admin/mfa');
  if (!can(u.adminRole, perm)) redirect('/admin?denied=1');
  return r;
}
