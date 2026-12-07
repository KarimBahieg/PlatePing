import type { z } from 'zod';
import { supportSchema } from '@plateping/shared';
import type { Db } from './db';
import type { Session } from './auth';
import { audit } from './audit';
import { keyed } from './crypto';
import { enforce } from './ratelimit';
import { notFound } from './errors';

/** Public contact/help form. Rate-limited per network and per device; the reply address is optional and erased on closure. */
export async function createSupportRequest(db: Db, input: z.infer<typeof supportSchema>, ctx: { ip: string; deviceId: string; session: Session | null }) {
  await enforce(db, 'support_ip', ctx.ip, { limit: 5, windowSec: 3600 });
  await enforce(db, 'support_device', keyed('device', ctx.deviceId), { limit: 8, windowSec: 86400 });
  const r = await db.one<{ id: string }>(
    `INSERT INTO support_requests (user_id, reply_to, category, message, locale) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [ctx.session?.user.id ?? null, input.replyTo ?? ctx.session?.user.email ?? null, input.category, input.message, input.locale]);
  return { id: r!.id, status: 'received' as const };
}

export async function listSupport(db: Db, status = 'open') {
  const rows = await db.query(`SELECT s.id, s.category, s.message, s.status, s.created_at, s.reply_to IS NOT NULL AS has_reply, u.display_name FROM support_requests s LEFT JOIN users u ON u.id = s.user_id WHERE s.status = $1 ORDER BY s.created_at LIMIT 100`, [status]);
  return rows.map((r: any) => ({ id: r.id, category: r.category, message: r.message, status: r.status, createdAt: r.created_at, hasReplyAddress: r.has_reply, user: r.display_name ?? 'Visitor' }));
}
export async function updateSupport(db: Db, admin: Session, id: string, status: 'answered' | 'closed', note?: string) {
  const r = await db.one(`UPDATE support_requests SET status = $2, handled_by = $3, handler_note = $4, handled_at = now(), reply_to = CASE WHEN $2 = 'closed' THEN NULL ELSE reply_to END WHERE id = $1 RETURNING id`, [id, status, admin.user.id, note ?? null]);
  if (!r) throw notFound();
  await audit(db, { userId: admin.user.id, role: admin.user.adminRole }, `support.${status}`, { type: 'support_request', id });
}
