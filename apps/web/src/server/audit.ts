import type { Db } from './db';

export interface Actor { userId?: string | null; role?: string | null; ipHash?: string | null }

/** Append-only audit trail (DB trigger forbids update/delete). Never put secrets or document contents in metadata. */
export async function audit(db: Db, actor: Actor, action: string, target?: { type?: string; id?: string; orgId?: string | null }, metadata: Record<string, unknown> = {}) {
  await db.query(
    `INSERT INTO audit_events (actor_user_id, actor_role, action, target_type, target_id, organization_id, metadata, ip_hash) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [actor.userId ?? null, actor.role ?? null, action, target?.type ?? null, target?.id ?? null, target?.orgId ?? null, JSON.stringify(metadata), actor.ipHash ?? null],
  );
}
