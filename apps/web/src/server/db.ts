import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Database access. PostgreSQL everywhere:
 *  - production / staging: `pg` pool against DATABASE_URL (managed PostgreSQL)
 *  - local development and tests: PGlite — a real PostgreSQL engine compiled to WASM, running in-process, so the
 *    exact same SQL migrations and constraints are exercised without installing a database server.
 */
export interface Db {
  query<T = any>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T = any>(sql: string, params?: unknown[]): Promise<T | null>;
  /** Run a multi-statement script (migrations). No parameters. */
  exec(sql: string): Promise<void>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function wrap(runner: { query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>; exec?: (sql: string) => Promise<unknown> }, txFn: Db['tx'], close: () => Promise<void>): Db {
  return {
    async exec(sql) { if (runner.exec) await runner.exec(sql); else await runner.query(sql); },
    async query(sql, params) { return (await runner.query(sql, params)).rows; },
    async one(sql, params) { return (await runner.query(sql, params)).rows[0] ?? null; },
    tx: txFn,
    close,
  };
}

export function findRoot(): string {
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (existsSync(path.join(dir, 'database', 'migrations'))) return dir;
    dir = path.dirname(dir);
  }
  throw new Error('Cannot locate repository root (database/migrations)');
}

async function openPglite(dataDir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dataDir) mkdirSync(dataDir, { recursive: true });
  const pg = dataDir ? new PGlite(dataDir) : new PGlite();
  await pg.waitReady;
  const mk = (t: any): Db => wrap(t, (fn) => t.transaction((inner: any) => fn(mk(inner))), async () => {});
  const root = wrap(pg, (fn) => pg.transaction((inner: any) => fn(mk(inner))), () => pg.close());
  return root;
}

async function openPg(url: string): Promise<Db> {
  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX ?? 10), ssl: process.env.DB_SSL === 'false' ? false : url.includes('localhost') ? false : { rejectUnauthorized: true } });
  const mk = (c: any): Db => wrap(c, async (fn) => fn(mk(c)), async () => {});
  return wrap(
    pool,
    async (fn) => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const r = await fn(mk(c));
        await c.query('COMMIT');
        return r;
      } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
    },
    () => pool.end(),
  );
}

export async function migrate(db: Db, dir = path.join(findRoot(), 'database', 'migrations')) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const done = new Set((await db.query<{ name: string }>('SELECT name FROM schema_migrations')).map((r) => r.name));
  const applied: string[] = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(f)) continue;
    await db.tx(async (t) => {
      await t.exec(readFileSync(path.join(dir, f), 'utf8'));
      await t.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
    });
    applied.push(f);
  }
  return applied;
}

const g = globalThis as unknown as { __ppDb?: Promise<Db> };

/** Singleton for the running process (survives Next.js hot reloads). */
export function getDb(): Promise<Db> {
  if (!g.__ppDb) {
    g.__ppDb = (async () => {
      const url = process.env.DATABASE_URL;
      const db = url ? await openPg(url) : await openPglite(process.env.PGLITE_DIR ?? path.join(findRoot(), '.data', 'pglite'));
      if (process.env.AUTO_MIGRATE !== 'false') {
        await migrate(db);
        const { syncReferenceData } = await import('./reference');
        await syncReferenceData(db);
      }
      return db;
    })();
  }
  return g.__ppDb;
}

/** Fresh, isolated in-memory PostgreSQL for tests. */
export async function createTestDb(): Promise<Db> {
  // TEST_DATABASE_URL runs the same suite against a real PostgreSQL server (use `vitest --no-file-parallelism`: each test file resets the schema).
  const db = process.env.TEST_DATABASE_URL ? await openPg(process.env.TEST_DATABASE_URL) : await openPglite();
  if (process.env.TEST_DATABASE_URL) await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(db);
  const { syncReferenceData } = await import('./reference');
  await syncReferenceData(db);
  return db;
}

export function setDbForTests(db: Db) { g.__ppDb = Promise.resolve(db); }
