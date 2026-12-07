import { getJurisdiction, type Jurisdiction } from '@plateping/config';
import { addVehicleSchema, assertTransition, canTransition, normalizePlate, type VerificationStatus } from '@plateping/shared';
import type { z } from 'zod';
import { audit } from './audit';
import type { Db } from './db';
import type { Session } from './auth';
import { badRequest, conflict, forbidden, HttpError, notFound } from './errors';
import { isSimulation } from './env';
import { getRegistryProvider } from './registry-providers';
import { getStorage } from './storage';

export function activeJurisdiction(code: string): Jurisdiction {
  const j = getJurisdiction(code);
  if (!j || (j.simulationOnly && !isSimulation())) throw badRequest('unsupported_jurisdiction', 'This registration jurisdiction is not supported yet');
  return j;
}

export async function assertJurisdictionEnabled(db: Db, code: string): Promise<Jurisdiction> {
  const j = activeJurisdiction(code);
  const row = await db.one('SELECT enabled FROM jurisdictions WHERE code = $1', [code]);
  if (!row?.enabled) throw badRequest('unsupported_jurisdiction', 'This registration jurisdiction is not enabled');
  return j;
}

const vehicleView = (r: any) => ({
  id: r.id, jurisdiction: r.jurisdiction_code, region: r.region_code, plate: r.plate_display, nickname: r.nickname, relationship: r.relationship,
  verificationStatus: r.verification_status as VerificationStatus, verificationMethod: r.verification_method, verifiedAt: r.verified_at, verificationExpiresAt: r.verification_expires_at,
  notifyEnabled: r.notify_enabled, createdAt: r.created_at,
});
export type VehicleView = ReturnType<typeof vehicleView>;

export async function addVehicle(db: Db, session: Session, input: z.infer<typeof addVehicleSchema>) {
  const j = await assertJurisdictionEnabled(db, input.jurisdiction);
  const p = normalizePlate(j, input.plate);
  if (!p.ok) throw new HttpError(422, 'invalid_plate', 'That plate does not match the format for this jurisdiction', { reason: p.reason });
  if (input.region && !j.regions?.some((r) => r.code === input.region)) throw badRequest('invalid_region');
  const status: VerificationStatus = session.user.emailVerified || session.user.phoneVerified ? 'contact_verified' : 'unverified';
  try {
    const v = await db.one(
      `INSERT INTO vehicles (owner_user_id, jurisdiction_code, region_code, plate_normalized, plate_display, nickname, relationship, verification_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [session.user.id, j.code, input.region ?? null, p.normalized, p.display, input.nickname ?? null, input.relationship, status],
    );
    await audit(db, { userId: session.user.id }, 'vehicle.add', { type: 'vehicle', id: v.id }, { jurisdiction: j.code });
    return vehicleView(v);
  } catch (e: any) {
    if (/duplicate key|unique/i.test(String(e?.message))) throw conflict('already_registered', 'You have already added this vehicle');
    throw e;
  }
}

export async function listVehicles(db: Db, session: Session) {
  const rows = await db.query('SELECT * FROM vehicles WHERE owner_user_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC', [session.user.id]);
  return rows.map(vehicleView);
}

/** Resource-level authorization: ownership is checked in SQL, never trusted from the client. */
export async function getOwnedVehicle(db: Db, session: Session, id: string) {
  const v = await db.one('SELECT * FROM vehicles WHERE id = $1 AND owner_user_id = $2 AND deleted_at IS NULL', [id, session.user.id]);
  if (!v) throw notFound('vehicle_not_found');
  return v;
}

export async function removeVehicle(db: Db, session: Session, id: string) {
  const v = await getOwnedVehicle(db, session, id);
  await db.tx(async (t) => {
    const ev = await t.query(`SELECT e.id, e.storage_key FROM verification_evidence e JOIN vehicle_claims c ON c.id = e.claim_id WHERE c.vehicle_id = $1 AND e.purged_at IS NULL`, [id]);
    for (const e of ev) { await getStorage().delete(e.storage_key); await t.query('UPDATE verification_evidence SET purged_at = now() WHERE id = $1', [e.id]); }
    await t.query('UPDATE vehicles SET deleted_at = now(), notify_enabled = false, updated_at = now() WHERE id = $1', [id]);
    await audit(t, { userId: session.user.id }, 'vehicle.remove', { type: 'vehicle', id: v.id });
  });
}

export async function setNotifyEnabled(db: Db, session: Session, id: string, enabled: boolean) {
  await getOwnedVehicle(db, session, id);
  await db.query('UPDATE vehicles SET notify_enabled = $2, updated_at = now() WHERE id = $1', [id, enabled]);
}

async function setStatus(db: Db, id: string, to: VerificationStatus, extra: { method?: string; verified?: boolean } = {}) {
  const cur = await db.one('SELECT verification_status FROM vehicles WHERE id = $1 FOR UPDATE', [id]);
  assertTransition(cur.verification_status, to);
  await db.query(
    `UPDATE vehicles SET verification_status = $2, verification_method = COALESCE($3, verification_method),
       verified_at = CASE WHEN $4 THEN now() ELSE verified_at END,
       verification_expires_at = CASE WHEN $4 THEN now() + interval '365 days' ELSE verification_expires_at END, updated_at = now() WHERE id = $1`,
    [id, to, extra.method ?? null, !!extra.verified],
  );
}

/** When one registration becomes independently verified, competing unverified claims on that plate lose eligibility. */
async function supersedeOthers(t: Db, winner: any) {
  await t.query(
    `UPDATE vehicles SET verification_status = 'rejected', updated_at = now()
     WHERE jurisdiction_code = $1 AND plate_normalized = $2 AND id <> $3 AND deleted_at IS NULL AND verification_status IN ('contact_verified','evidence_submitted','under_review','unverified')`,
    [winner.jurisdiction_code, winner.plate_normalized, winner.id],
  );
}

/** Start a verification attempt. Registry verification is immediate; the other methods open a reviewable claim. */
export async function startVerification(db: Db, session: Session, vehicleId: string, method: 'registry' | 'document' | 'manual' | 'authorized_driver') {
  const v = await getOwnedVehicle(db, session, vehicleId);
  const j = activeJurisdiction(v.jurisdiction_code);
  if (!j.verificationMethods.includes(method)) throw new HttpError(422, 'method_unavailable', 'This verification method is not available for this jurisdiction');
  if (!['contact_verified', 'rejected', 'expired'].includes(v.verification_status)) {
    throw new HttpError(409, 'invalid_state', v.verification_status === 'unverified' ? 'Verify your email or phone first' : 'A verification is already in progress or complete');
  }
  if (method === 'authorized_driver' && v.relationship === 'owner') throw badRequest('relationship_mismatch', 'Select your relationship to the vehicle (leased, company, rental or family) first');
  const claimType = v.relationship === 'owner' ? 'owner' : 'authorized_driver';

  if (method === 'registry') {
    const provider = getRegistryProvider(j.registryProvider);
    if (!provider || !provider.isConfigured()) throw new HttpError(422, 'method_unavailable', 'No registration-data provider is configured for this jurisdiction');
    const res = await provider.verify({ jurisdiction: j.code, plate: v.plate_normalized, claimantName: session.user.displayName });
    return db.tx(async (t) => {
      const claim = await t.one(
        `INSERT INTO vehicle_claims (vehicle_id, claimant_user_id, claim_type, method, status, registry_result, decided_at, decision_note)
         VALUES ($1,$2,$3,'registry',$4,$5, now(), $6) RETURNING id`,
        [v.id, session.user.id, claimType, res.verified ? 'approved' : 'rejected', JSON.stringify({ provider: provider.name, reference: res.reference ?? null }), res.verified ? 'registry' : res.reason ?? 'not_verified'],
      );
      if (res.verified) {
        await supersedeOthers(t, v);
        try { await setStatus(t, v.id, 'vehicle_verified', { method: 'registry', verified: true }); }
        catch (e: any) { if (/duplicate key|unique/i.test(String(e?.message))) throw conflict('plate_already_verified', 'This plate is already verified by another account. Submit evidence for manual review.'); throw e; }
      }
      await audit(t, { userId: session.user.id }, 'verification.registry', { type: 'vehicle', id: v.id }, { verified: res.verified, provider: provider.name });
      return { claimId: claim!.id, status: res.verified ? 'vehicle_verified' : 'contact_verified', verified: res.verified };
    });
  }

  const claim = await db.one(
    `INSERT INTO vehicle_claims (vehicle_id, claimant_user_id, claim_type, method, status) VALUES ($1,$2,$3,$4,'open') RETURNING id`,
    [v.id, session.user.id, claimType, method],
  );
  await audit(db, { userId: session.user.id }, 'verification.start', { type: 'vehicle', id: v.id }, { method });
  return { claimId: claim!.id, status: v.verification_status as string, verified: false };
}

const ALLOWED_MIME = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 5 * 1024 * 1024;

function sniff(b: Buffer): string | null {
  if (b.subarray(0, 4).toString() === '%PDF') return 'application/pdf';
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b.subarray(1, 4).toString() === 'PNG') return 'image/png';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

/** Attach evidence (or a written statement for manual review) to the caller's open claim, then submit it. */
export async function submitEvidence(db: Db, session: Session, vehicleId: string, input: { kind: 'registration_document' | 'authorization_letter' | 'other'; file?: { bytes: Buffer; mime: string }; statement?: string }) {
  const v = await getOwnedVehicle(db, session, vehicleId);
  const claim = await db.one(`SELECT * FROM vehicle_claims WHERE vehicle_id = $1 AND claimant_user_id = $2 AND status IN ('open','needs_info') ORDER BY submitted_at DESC LIMIT 1`, [v.id, session.user.id]);
  if (!claim) throw new HttpError(409, 'no_open_claim', 'Start a verification first');
  if (!input.file && !input.statement?.trim()) throw badRequest('evidence_required', 'Attach a document or write a statement');
  const j = activeJurisdiction(v.jurisdiction_code);

  await db.tx(async (t) => {
    if (input.file) {
      const { bytes, mime } = input.file;
      if (bytes.length === 0 || bytes.length > MAX_BYTES) throw new HttpError(413, 'file_too_large', 'Files must be under 5 MB');
      const real = sniff(bytes);
      if (!ALLOWED_MIME.has(mime) || !real || real !== mime) throw new HttpError(415, 'unsupported_file', 'Upload a PDF, JPEG, PNG or WebP file');
      const stored = await getStorage().put(bytes);
      await t.query(
        `INSERT INTO verification_evidence (claim_id, uploader_user_id, kind, storage_key, mime_type, size_bytes, sha256) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [claim.id, session.user.id, input.kind, stored.key, mime, bytes.length, stored.sha256],
      );
    }
    if (input.statement?.trim()) {
      const stored = await getStorage().put(Buffer.from(input.statement.trim().slice(0, 2000)));
      await t.query(
        `INSERT INTO verification_evidence (claim_id, uploader_user_id, kind, storage_key, mime_type, size_bytes, sha256) VALUES ($1,$2,'other',$3,'text/plain',$4,$5)`,
        [claim.id, session.user.id, stored.key, input.statement.length, stored.sha256],
      );
    }
    await t.query(`UPDATE vehicle_claims SET status = 'open' WHERE id = $1`, [claim.id]);
    const cur = (await t.one('SELECT verification_status s FROM vehicles WHERE id = $1 FOR UPDATE', [v.id]))!.s as VerificationStatus;
    if (canTransition(cur, 'evidence_submitted')) await setStatus(t, v.id, 'evidence_submitted');
    await audit(t, { userId: session.user.id }, 'verification.evidence_submitted', { type: 'vehicle', id: v.id }, { claim: claim.id, retentionDays: j.evidenceRetentionDays });
  });
  return { status: 'evidence_submitted' };
}

// --- authorized drivers --------------------------------------------------------------------------------------
export async function inviteDriver(db: Db, session: Session, vehicleId: string, email: string) {
  const v = await getOwnedVehicle(db, session, vehicleId);
  const u = await db.one(`SELECT id FROM users WHERE lower(email) = $1 AND status = 'active' AND id <> $2`, [email.toLowerCase(), session.user.id]);
  if (u) await db.query(`INSERT INTO authorized_drivers (vehicle_id, user_id, invited_by) VALUES ($1,$2,$3) ON CONFLICT (vehicle_id, user_id) DO UPDATE SET status = 'pending' WHERE authorized_drivers.status = 'revoked'`, [v.id, u.id, session.user.id]);
  await audit(db, { userId: session.user.id }, 'driver.invite', { type: 'vehicle', id: v.id });
  // Same response whether or not the invitee has an account (no account enumeration).
}
export async function respondToInvite(db: Db, session: Session, inviteId: string, accept: boolean) {
  const r = await db.one(`UPDATE authorized_drivers SET status = $3 WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING id`, [inviteId, session.user.id, accept ? 'active' : 'revoked']);
  if (!r) throw notFound('invite_not_found');
}
export async function revokeDriver(db: Db, session: Session, vehicleId: string, driverId: string) {
  await getOwnedVehicle(db, session, vehicleId);
  await db.query(`UPDATE authorized_drivers SET status = 'revoked' WHERE id = $1 AND vehicle_id = $2`, [driverId, vehicleId]);
}
export async function listDrivers(db: Db, session: Session, vehicleId: string) {
  await getOwnedVehicle(db, session, vehicleId);
  return (await db.query(`SELECT d.id, d.status, u.display_name FROM authorized_drivers d JOIN users u ON u.id = d.user_id WHERE d.vehicle_id = $1 AND d.status <> 'revoked'`, [vehicleId])).map((r: any) => ({ id: r.id, status: r.status, displayName: r.display_name }));
}
export async function myInvites(db: Db, session: Session) {
  return (await db.query(`SELECT d.id, v.plate_display, v.jurisdiction_code FROM authorized_drivers d JOIN vehicles v ON v.id = d.vehicle_id WHERE d.user_id = $1 AND d.status = 'pending'`, [session.user.id])).map((r: any) => ({ id: r.id, plate: r.plate_display, jurisdiction: r.jurisdiction_code }));
}

// --- ownership transfer ----------------------------------------------------------------------------------------
/** Owner releases a verified vehicle (sold/transferred). The plate becomes claimable by the next keeper immediately. */
export async function releaseVehicle(db: Db, session: Session, vehicleId: string) {
  await removeVehicle(db, session, vehicleId);
}

// --- admin review ------------------------------------------------------------------------------------------------
export async function reviewQueue(db: Db, filter: { status?: string } = {}) {
  const rows = await db.query(
    `SELECT c.id, c.status, c.method, c.claim_type, c.submitted_at, v.plate_display, v.jurisdiction_code, v.verification_status, v.relationship,
            u.display_name, (SELECT count(*)::int FROM verification_evidence e WHERE e.claim_id = c.id AND e.purged_at IS NULL) AS evidence_count
     FROM vehicle_claims c JOIN vehicles v ON v.id = c.vehicle_id JOIN users u ON u.id = c.claimant_user_id
     WHERE ($1::text IS NULL AND c.status IN ('open','under_review','needs_info') AND c.method <> 'registry') OR c.status = $1
     ORDER BY c.submitted_at ASC LIMIT 200`,
    [filter.status ?? null],
  );
  return rows.map((r: any) => ({ id: r.id, status: r.status, method: r.method, claimType: r.claim_type, submittedAt: r.submitted_at, plate: r.plate_display, jurisdiction: r.jurisdiction_code, vehicleStatus: r.verification_status, relationship: r.relationship, claimant: r.display_name, evidenceCount: r.evidence_count }));
}

export async function getClaim(db: Db, admin: Session, claimId: string) {
  const c = await db.one(
    `SELECT c.*, v.plate_display, v.jurisdiction_code, v.verification_status, v.relationship, u.display_name, u.email_verified_at, u.phone_verified_at
     FROM vehicle_claims c JOIN vehicles v ON v.id = c.vehicle_id JOIN users u ON u.id = c.claimant_user_id WHERE c.id = $1`, [claimId]);
  if (!c) throw notFound();
  const evidence = await db.query('SELECT id, kind, mime_type, size_bytes, created_at, purged_at FROM verification_evidence WHERE claim_id = $1 ORDER BY created_at', [claimId]);
  const reviews = await db.query(`SELECT r.action, r.note, r.created_at, u.display_name AS reviewer FROM verification_reviews r JOIN users u ON u.id = r.reviewer_id WHERE r.claim_id = $1 ORDER BY r.created_at`, [claimId]);
  const contested = await db.one(`SELECT count(*)::int n FROM vehicles WHERE jurisdiction_code = $1 AND plate_normalized = (SELECT plate_normalized FROM vehicles WHERE id = $2) AND deleted_at IS NULL AND id <> $2`, [c.jurisdiction_code, c.vehicle_id]);
  await audit(db, { userId: admin.user.id, role: admin.user.adminRole }, 'verification.claim_viewed', { type: 'claim', id: claimId });
  return {
    id: c.id, status: c.status, method: c.method, claimType: c.claim_type, plate: c.plate_display, jurisdiction: c.jurisdiction_code, vehicleStatus: c.verification_status, relationship: c.relationship,
    claimant: c.display_name, contactVerified: !!(c.email_verified_at || c.phone_verified_at), otherClaimants: contested?.n ?? 0, submittedAt: c.submitted_at,
    evidence: evidence.map((e: any) => ({ id: e.id, kind: e.kind, mime: e.mime_type, size: e.size_bytes, createdAt: e.created_at, purged: !!e.purged_at })),
    reviews: reviews.map((r: any) => ({ action: r.action, note: r.note, at: r.created_at, reviewer: r.reviewer })),
  };
}

/** Every read of evidence is individually audited. Returns decrypted bytes; the route streams them with no-store headers. */
export async function readEvidence(db: Db, admin: Session, evidenceId: string) {
  const e = await db.one('SELECT * FROM verification_evidence WHERE id = $1', [evidenceId]);
  if (!e || e.purged_at) throw notFound('evidence_not_found');
  await audit(db, { userId: admin.user.id, role: admin.user.adminRole }, 'verification.evidence_read', { type: 'evidence', id: evidenceId }, { claim: e.claim_id });
  return { bytes: await getStorage().get(e.storage_key), mime: e.mime_type as string };
}

export async function decideClaim(db: Db, admin: Session, claimId: string, action: 'start_review' | 'approve' | 'reject' | 'request_info' | 'note', note?: string, replaceExisting = false) {
  return db.tx(async (t) => {
    const c = await t.one('SELECT c.*, v.jurisdiction_code, v.plate_normalized FROM vehicle_claims c JOIN vehicles v ON v.id = c.vehicle_id WHERE c.id = $1 FOR UPDATE OF c', [claimId]);
    if (!c) throw notFound();
    if (c.claimant_user_id === admin.user.id) throw forbidden('self_review_forbidden'); // no reviewing your own claim
    const j = activeJurisdiction(c.jurisdiction_code);
    const vehicleId = c.vehicle_id;
    const curV = (await t.one('SELECT verification_status s FROM vehicles WHERE id = $1 FOR UPDATE', [vehicleId]))!.s as VerificationStatus;
    const final = ['approved', 'rejected', 'withdrawn'].includes(c.status);
    if (final && action !== 'note') throw new HttpError(409, 'claim_closed', 'This claim has already been decided');

    if (action === 'start_review') {
      if (curV !== 'evidence_submitted') throw new HttpError(409, 'invalid_state', 'No submitted evidence to review');
      await setStatus(t, vehicleId, 'under_review');
      await t.query(`UPDATE vehicle_claims SET status = 'under_review' WHERE id = $1`, [claimId]);
    } else if (action === 'approve') {
      if (curV === 'evidence_submitted') await setStatus(t, vehicleId, 'under_review');
      else if (curV !== 'under_review') throw new HttpError(409, 'invalid_state', 'Claim is not under review');
      const holder = await t.one(`SELECT id FROM vehicles WHERE jurisdiction_code = $1 AND plate_normalized = $2 AND verification_status = 'vehicle_verified' AND deleted_at IS NULL AND id <> $3`, [c.jurisdiction_code, c.plate_normalized, vehicleId]);
      if (holder) {
        if (!replaceExisting) throw conflict('plate_already_verified', 'Another account holds a verified registration for this plate. Confirm a transfer to replace it.');
        await setStatus(t, holder.id, 'expired'); // ownership transfer: previous holder loses verified status
        await audit(t, { userId: admin.user.id, role: admin.user.adminRole }, 'verification.transfer', { type: 'vehicle', id: holder.id }, { replacedBy: vehicleId });
      }
      await supersedeOthers(t, { id: vehicleId, jurisdiction_code: c.jurisdiction_code, plate_normalized: c.plate_normalized });
      await setStatus(t, vehicleId, 'vehicle_verified', { method: c.method, verified: true });
      await t.query(`UPDATE vehicle_claims SET status = 'approved', decided_at = now(), decided_by = $2, decision_note = $3 WHERE id = $1`, [claimId, admin.user.id, note ?? null]);
      await t.query(`UPDATE verification_evidence SET retention_until = now() + make_interval(days => $2) WHERE claim_id = $1`, [claimId, j.evidenceRetentionDays]);
    } else if (action === 'reject') {
      if (curV === 'evidence_submitted') await setStatus(t, vehicleId, 'under_review');
      else if (curV !== 'under_review') throw new HttpError(409, 'invalid_state', 'Claim is not under review');
      await setStatus(t, vehicleId, 'rejected');
      await t.query(`UPDATE vehicle_claims SET status = 'rejected', decided_at = now(), decided_by = $2, decision_note = $3 WHERE id = $1`, [claimId, admin.user.id, note ?? null]);
      await t.query(`UPDATE verification_evidence SET retention_until = now() + make_interval(days => $2) WHERE claim_id = $1`, [claimId, j.evidenceRetentionDays]);
    } else if (action === 'request_info') {
      if (curV === 'under_review') await setStatus(t, vehicleId, 'evidence_submitted');
      await t.query(`UPDATE vehicle_claims SET status = 'needs_info', decision_note = $2 WHERE id = $1`, [claimId, note ?? null]);
    }
    await t.query('INSERT INTO verification_reviews (claim_id, reviewer_id, action, note) VALUES ($1,$2,$3,$4)', [claimId, admin.user.id, action, note ?? null]);
    await audit(t, { userId: admin.user.id, role: admin.user.adminRole }, `verification.${action}`, { type: 'claim', id: claimId });
  });
}

/** Claimant's own view of their claim state (decision note is shown so they know what to fix). */
export async function myClaimState(db: Db, session: Session, vehicleId: string) {
  await getOwnedVehicle(db, session, vehicleId);
  const c = await db.one(`SELECT id, status, method, decision_note, submitted_at FROM vehicle_claims WHERE vehicle_id = $1 ORDER BY submitted_at DESC LIMIT 1`, [vehicleId]);
  return c ? { id: c.id, status: c.status, method: c.method, note: c.decision_note, submittedAt: c.submitted_at } : null;
}
