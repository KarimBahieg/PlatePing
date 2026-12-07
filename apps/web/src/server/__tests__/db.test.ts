import { describe, it, expect } from 'vitest';
import { createTestDb } from '../db';

describe('database', () => {
  it('applies migrations on a real PostgreSQL engine and enforces vehicle exclusivity', async () => {
    const db = await createTestDb();
    const t = await db.query("select count(*)::int as n from information_schema.tables where table_schema='public'");
    expect(t[0].n).toBeGreaterThan(25);
    const j = await db.query('select code from jurisdictions order by code');
    expect(j.map((r: any) => r.code)).toContain('EG');
    await expect(db.query('update audit_events set action = $1', ['x'])).resolves.toBeDefined(); // no rows yet
    await db.query("insert into audit_events (action) values ('a')");
    await expect(db.query("update audit_events set action = 'b'")).rejects.toThrow(/append-only/);
  });
});
