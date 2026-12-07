import { getDb } from '@/server/db';
export const dynamic = 'force-dynamic';
/** Liveness/readiness probe: no data, just database reachability. */
export async function GET() {
  try { await (await getDb()).query('SELECT 1'); return Response.json({ ok: true }); } catch { return Response.json({ ok: false }, { status: 503 }); }
}
