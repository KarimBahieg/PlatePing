import { describe, expect, it } from 'vitest';
import { normalizePlate, maskPlate, vehicleKey } from '../plate';
import { advance, publicStatus } from '../incident';
import { inQuietHours, shouldDefer } from '../quiet-hours';
import { can } from '../permissions';
import { JURISDICTIONS } from '@plateping/config';

describe('plate normalization', () => {
  it('normalizes case, separators and digit scripts into one key', () => {
    const variants = ['ABC 1234', 'abc-1234', 'ABC·1234', ' a b c 1 2 3 4 '];
    for (const v of variants) expect(normalizePlate('SA', v)).toMatchObject({ ok: true, normalized: 'ABC1234' });
    expect(normalizePlate('SA', 'ا ب ح ١٢٣٤')).toMatchObject({ ok: true, normalized: 'ABJ1234' }); // Arabic letters + Arabic-Indic digits
    expect(normalizePlate('EG', '٥٦٧ س ص ع')).toMatchObject({ ok: false }); // wrong order for the configured format
  });
  it('validates per-jurisdiction formats instead of assuming one global format', () => {
    expect(normalizePlate('GB', 'AB12 CDE')).toMatchObject({ ok: true, normalized: 'AB12CDE' });
    expect(normalizePlate('GB', 'ABC1234')).toMatchObject({ ok: false, reason: 'invalid_format' });
    expect(normalizePlate('SA', 'AB1')).toMatchObject({ ok: false });
    expect(normalizePlate('MA', '12345 | أ | 6')).toMatchObject({ ok: true, normalized: '12345A6' });
    expect(normalizePlate('DE', 'M AB 1234')).toMatchObject({ ok: true });
  });
  it('rejects hostile or malformed input', () => {
    for (const bad of ['', '   ', "'; DROP TABLE vehicles;--", '<script>1</script>', 'A'.repeat(50), '🚗🚗🚗']) expect(normalizePlate('GB', bad).ok).toBe(false);
    expect(normalizePlate('XX', 'ABC123')).toMatchObject({ ok: false, reason: 'unknown_jurisdiction' });
  });
  it('treats plates as unique only within a jurisdiction', () => {
    expect(vehicleKey('US-CA', 'ABC1234')).not.toBe(vehicleKey('US-NY', 'ABC1234'));
  });
  it('masks plates for organization views', () => { expect(maskPlate('DEMO100')).toBe('D••••00'); });
  it('every jurisdiction accepts its own documented example (config sanity)', () => {
    for (const j of JURISDICTIONS) {
      const r = normalizePlate(j, j.plateFormats[0].example);
      expect(r.ok, `${j.code}: ${j.plateFormats[0].example}`).toBe(true);
    }
  });
});

describe('incident status', () => {
  it('only moves forward and collapses to a non-leaky public status', () => {
    expect(advance('acknowledged', 'delivered')).toBe('acknowledged');
    expect(advance('sent', 'delivered')).toBe('delivered');
    expect(advance('resolved', 'coming')).toBe('resolved');
    for (const s of ['accepted', 'queued', 'sent', 'delivered', 'suppressed'] as const) expect(publicStatus(s)).toBe('pending');
  });
});

describe('quiet hours', () => {
  const q = { start: '22:00', end: '07:00', timezone: 'Africa/Cairo' };
  it('handles windows wrapping midnight in the recipient time zone', () => {
    expect(inQuietHours(q, new Date('2026-06-01T20:30:00Z'))).toBe(true); // 23:30 Cairo (UTC+3 in summer)
    expect(inQuietHours(q, new Date('2026-06-01T12:00:00Z'))).toBe(false);
  });
  it('lets safety alerts through only when escalation is enabled', () => {
    const t = new Date('2026-06-01T20:30:00Z');
    expect(shouldDefer(q, { severity: 'safety', emergencyEscalation: true }, t)).toBe(false);
    expect(shouldDefer(q, { severity: 'safety', emergencyEscalation: false }, t)).toBe(true);
    expect(shouldDefer(q, { severity: 'routine', emergencyEscalation: true }, t)).toBe(true);
  });
});

describe('rbac matrix', () => {
  it('gives each admin role only what it needs', () => {
    expect(can('support_agent', 'verification:evidence')).toBe(false);
    expect(can('verification_reviewer', 'user:suspend')).toBe(false);
    expect(can('analyst', 'audit:view')).toBe(false);
    expect(can('super_admin', 'role:manage')).toBe(true);
    expect(can(null, 'analytics:view')).toBe(false);
  });
});
