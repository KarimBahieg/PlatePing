import { beforeAll, describe, expect, it } from 'vitest';
import { makeApp, type App } from './helpers';
import { eligibility, canTransition } from '@plateping/shared';
import { getJurisdiction } from '@plateping/config';

let app: App;
beforeAll(async () => { app = await makeApp({ seed: true }); });
const PDF = Buffer.from('%PDF-1.4 fictional test document');

describe('vehicle registration & verification', () => {
  it('registers vehicles, normalizes plates and rejects bad formats / unsupported jurisdictions', async () => {
    const u = await app.register('driver1@plateping.test');
    const ok = await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'demo 777' }, u);
    expect(ok.status).toBe(201);
    expect(ok.json.data.plate).toBe('DEMO 777');
    expect(ok.json.data.verificationStatus).toBe('contact_verified'); // contact ≠ vehicle verification
    expect((await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'XYZ' }, u)).status).toBe(422);
    expect((await app.call('POST', '/vehicles', { jurisdiction: 'MOON', plate: 'ABC123' }, u)).status).toBe(400);
    expect((await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO-777' }, u)).status).toBe(409); // duplicate for same user
  });

  it('accepts Arabic-script Egyptian plates and keeps one lookup key', async () => {
    const u = await app.register('driver-eg@plateping.test');
    const r = await app.call('POST', '/vehicles', { jurisdiction: 'EG', plate: 'س ص ع ١٢٣٤' }, u);
    expect(r.status).toBe(201);
    const row = await app.db.one(`SELECT plate_normalized FROM vehicles WHERE id = $1`, [r.json.data.id]);
    expect(row.plate_normalized).toBe('SXE1234');
  });

  it('registry verification works only where a provider is configured, and enforces exclusivity', async () => {
    const a = await app.register('keeper-a@plateping.test'); const b = await app.register('keeper-b@plateping.test');
    const va = (await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO300' }, a)).json.data;
    const vb = (await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO300' }, b)).json.data; // contested claimants may coexist
    const res = await app.call('POST', `/vehicles/${va.id}/verification`, { method: 'registry' }, a);
    expect(res.json.data.verified).toBe(true);
    const lost = await app.db.one('SELECT verification_status FROM vehicles WHERE id = $1', [vb.id]);
    expect(lost.verification_status).toBe('rejected'); // superseded by the verified keeper
    const eg = await app.register('eg-registry@plateping.test');
    const ve = (await app.call('POST', '/vehicles', { jurisdiction: 'EG', plate: 'ا ب ج 123' }, eg)).json.data;
    const nope = await app.call('POST', `/vehicles/${ve.id}/verification`, { method: 'registry' }, eg);
    expect(nope.status).toBe(422); expect(nope.json.error.code).toBe('method_unavailable');
  });

  it('contested unverified plates receive no alerts', async () => {
    const a = await app.register('contest-a@plateping.test'); const b = await app.register('contest-b@plateping.test');
    await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO610' }, a);
    await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO610' }, b);
    await app.report('DEMO610'); await app.work();
    const i = await app.db.one(`SELECT suppress_reason, target_vehicle_id FROM incidents WHERE plate_normalized = 'DEMO610'`);
    expect(i.suppress_reason).toBe('contested'); expect(i.target_vehicle_id).toBeNull();
  });

  it('document → manual review → approval, with audited evidence access and role checks', async () => {
    const u = await app.register('claimant@plateping.test');
    const v = (await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO620' }, u)).json.data;
    expect((await app.call('POST', `/vehicles/${v.id}/verification`, { method: 'document' }, u)).status).toBe(201);
    const form = new FormData(); form.set('kind', 'registration_document'); form.set('file', new File([PDF], 'reg.pdf', { type: 'application/pdf' }));
    const up = await app.call('POST', `/vehicles/${v.id}/evidence`, undefined, { ...u, raw: form });
    expect(up.status, JSON.stringify(up.json)).toBe(201);
    expect((await app.db.one('SELECT verification_status s FROM vehicles WHERE id = $1', [v.id])).s).toBe('evidence_submitted');
    const bad = new FormData(); bad.set('file', new File([Buffer.from('MZ evil.exe')], 'x.pdf', { type: 'application/pdf' }));
    expect((await app.call('POST', `/vehicles/${v.id}/evidence`, undefined, { ...u, raw: bad })).status).toBe(415); // content sniffing

    // roles: support agent cannot review; reviewer can; MFA is mandatory
    const support = await app.signInSeed('support@plateping.test', true);
    expect((await app.call('GET', '/admin/verification/queue', undefined, support)).status).toBe(403);
    const noMfa = await app.call('POST', '/auth/sign-in', { identifier: 'reviewer@plateping.test', password: 'PlatePing!Demo2026' });
    expect(noMfa.json.error.code).toBe('mfa_required');
    const reviewer = await app.signInSeed('reviewer@plateping.test', true);
    const q = await app.call('GET', '/admin/verification/queue', undefined, reviewer);
    const item = q.json.data.find((x: any) => x.plate === 'DEMO 620');
    expect(item).toBeTruthy();
    const claim = (await app.call('GET', `/admin/verification/claims/${item.id}`, undefined, reviewer)).json.data;
    expect(claim.evidence).toHaveLength(1);
    expect(JSON.stringify(claim)).not.toMatch(/@plateping/); // reviewer sees name, not contact details
    const file = await app.call('GET', `/admin/verification/evidence/${claim.evidence[0].id}`, undefined, reviewer);
    expect(file.status).toBe(200); expect(file.headers.get('cache-control')).toBe('no-store');
    expect(await app.db.one(`SELECT 1 x FROM audit_events WHERE action = 'verification.evidence_read'`)).toBeTruthy();
    expect((await app.call('GET', `/admin/verification/evidence/${claim.evidence[0].id}`, undefined, await app.signInSeed('analyst@plateping.test', true))).status).toBe(403);
    expect((await app.call('POST', `/admin/verification/claims/${item.id}/decision`, { action: 'approve', note: 'Matches' }, reviewer)).status).toBe(200);
    expect((await app.call('GET', '/vehicles', undefined, u)).json.data.find((x: any) => x.id === v.id).verificationStatus).toBe('vehicle_verified');
    expect((await app.call('POST', `/admin/verification/claims/${item.id}/decision`, { action: 'reject' }, reviewer)).status).toBe(409); // already decided
  });

  it('prevents a reviewer deciding their own claim and handles ownership transfer explicitly', async () => {
    const rev = await app.signInSeed('reviewer@plateping.test', true);
    const me = await app.db.one(`SELECT id FROM users WHERE email = 'reviewer@plateping.test'`);
    const v = await app.db.one(`INSERT INTO vehicles (owner_user_id, jurisdiction_code, plate_normalized, plate_display, verification_status) VALUES ($1,'ZZ','DEMO630','DEMO 630','under_review') RETURNING id`, [me.id]);
    const c = await app.db.one(`INSERT INTO vehicle_claims (vehicle_id, claimant_user_id, claim_type, method, status) VALUES ($1,$2,'owner','document','under_review') RETURNING id`, [v.id, me.id]);
    expect((await app.call('POST', `/admin/verification/claims/${c.id}/decision`, { action: 'approve' }, rev)).status).toBe(403);

    const seller = await app.register('seller@plateping.test'); const buyer = await app.register('buyer@plateping.test');
    const sv = (await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO100' }, seller)).json.data; // Sara holds verified DEMO100
    const bv = (await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO100' }, buyer)).json.data;
    expect(sv.id).not.toBe(bv.id);
    await app.call('POST', `/vehicles/${bv.id}/verification`, { method: 'manual' }, buyer);
    await app.call('POST', `/vehicles/${bv.id}/evidence`, { statement: 'I bought this car from the previous keeper.' }, buyer);
    const claim = await app.db.one(`SELECT id FROM vehicle_claims WHERE vehicle_id = $1`, [bv.id]);
    const blocked = await app.call('POST', `/admin/verification/claims/${claim.id}/decision`, { action: 'approve' }, rev);
    expect(blocked.json.error.code).toBe('plate_already_verified');
    expect((await app.call('POST', `/admin/verification/claims/${claim.id}/decision`, { action: 'approve', replaceExisting: true }, rev)).status).toBe(200);
    expect((await app.db.one(`SELECT verification_status s FROM vehicles WHERE owner_user_id = (SELECT id FROM users WHERE email='sara@plateping.test') AND plate_normalized='DEMO100'`)).s).toBe('expired');
  });

  it('authorized-driver (leased vehicle) path requires a non-owner relationship', async () => {
    const u = await app.register('lessee@plateping.test');
    const own = (await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO640' }, u)).json.data;
    expect((await app.call('POST', `/vehicles/${own.id}/verification`, { method: 'authorized_driver' }, u)).status).toBe(400);
    const leased = (await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO641', relationship: 'leased' }, u)).json.data;
    const r = await app.call('POST', `/vehicles/${leased.id}/verification`, { method: 'authorized_driver' }, u);
    expect(r.status).toBe(201);
    expect((await app.db.one(`SELECT claim_type FROM vehicle_claims WHERE id = $1`, [r.json.data.claimId])).claim_type).toBe('authorized_driver');
  });

  it('owner can invite an authorized driver who then receives alerts', async () => {
    const sara = await app.signInSeed('sara@plateping.test');
    const driver = await app.register('family-driver@plateping.test');
    const sv = (await app.call('GET', '/vehicles', undefined, sara)).json.data.find((v: any) => v.plate === 'DEMO 100');
    // Sara's DEMO100 was transferred in the previous test: use Omar's? Use a fresh verified vehicle instead.
    const fresh = await app.db.one(`INSERT INTO vehicles (owner_user_id, jurisdiction_code, plate_normalized, plate_display, verification_status, verified_at, verification_expires_at) SELECT id,'ZZ','DEMO650','DEMO 650','vehicle_verified', now(), now() + interval '1 year' FROM users WHERE email='family-driver@plateping.test' RETURNING id`);
    expect(fresh.id).toBeTruthy(); expect(sv).toBeDefined();
    const owner = await app.register('owner650@plateping.test');
    await app.db.query(`UPDATE vehicles SET owner_user_id = (SELECT id FROM users WHERE email='owner650@plateping.test') WHERE id = $1`, [fresh.id]);
    expect((await app.call('POST', `/vehicles/${fresh.id}/drivers`, { email: 'family-driver@plateping.test' }, owner)).status).toBe(202);
    expect((await app.call('POST', `/vehicles/${fresh.id}/drivers`, { email: 'nobody@nowhere.test' }, owner)).status).toBe(202); // same answer
    const inv = (await app.call('GET', '/me/invites', undefined, driver)).json.data;
    expect(inv).toHaveLength(1);
    await app.call('POST', `/me/invites/${inv[0].id}`, { accept: true }, driver);
    await app.report('DEMO650'); await app.work();
    expect((await app.call('GET', '/inbox', undefined, driver)).json.data).toHaveLength(1);
    expect((await app.call('GET', '/inbox', undefined, owner)).json.data).toHaveLength(1);
  });
});

describe('verification state machine & eligibility (pure)', () => {
  it('does not treat contact verification as vehicle verification', () => {
    expect(canTransition('unverified', 'vehicle_verified')).toBe(false);
    expect(canTransition('contact_verified', 'vehicle_verified')).toBe(true); // registry path only
    expect(canTransition('evidence_submitted', 'vehicle_verified')).toBe(false); // must pass through review
    const j = getJurisdiction('GB')!;
    expect(eligibility('contact_verified', j).eligible).toBe(false); // no limited mode in GB
    const eg = getJurisdiction('EG')!;
    expect(eligibility('contact_verified', eg)).toMatchObject({ eligible: true, restricted: true });
    expect(eligibility('vehicle_verified', eg, new Date(Date.now() - 1000)).eligible).toBe(false);
    expect(eligibility('suspended', eg).eligible).toBe(false);
  });
});
