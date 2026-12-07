import { notFound } from 'next/navigation';
import { Container } from '@plateping/ui';
import { SiteHeader } from '@/components/site-chrome';
import { OutboxActions } from '@/components/outbox-actions';
import { getDb } from '@/server/db';
import { isSimulation, outboxKeyOk } from '@/server/env';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Simulation outbox', robots: { index: false } };
/** Simulation only: shows what WOULD have been sent. 404 in production mode. */
export default async function Outbox({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  if (!isSimulation()) notFound();
  const key = (await searchParams).key;
  if (!outboxKeyOk(key)) notFound();
  const db = await getDb();
  const rows = await db.query('SELECT id::int, channel, provider, to_address, subject, body, deep_link, created_at FROM dev_outbox ORDER BY id DESC LIMIT 40');
  const msgs = await db.query(`SELECT id, channel, status, provider_message_id FROM notification_deliveries WHERE provider_message_id LIKE 'sim_%' ORDER BY created_at DESC LIMIT 20`);
  return (<><SiteHeader /><main id="main"><Container className="space-y-6 py-10">
    <h1 className="font-display text-h1 font-bold">Simulation outbox</h1><p className="max-w-2xl text-slate-600">Nothing here was really sent. Simulated email, SMS and push adapters write to this table. Use the buttons to send a <strong>correctly signed</strong> provider receipt through the real webhook endpoint.</p>
    <OutboxActions outboxKey={key} deliveries={msgs.map((m: any) => ({ id: m.id, channel: m.channel, status: m.status, messageId: m.provider_message_id }))} />
    <ul className="space-y-3">{rows.map((r: any) => <li key={r.id} className="rounded-xl bg-white p-4 ring-1 ring-slate-200"><p className="text-xs uppercase text-slate-500">{r.channel} via {r.provider} → <span dir="ltr">{r.to_address}</span> · {new Date(r.created_at).toLocaleTimeString()}</p><p className="mt-1 font-semibold">{r.subject}</p><p className="text-sm text-slate-700">{r.body}</p>{r.deep_link && <p className="mt-1 break-all text-sm"><a className="text-electric underline" href={r.deep_link}>{r.deep_link}</a></p>}</li>)}{rows.length === 0 && <li className="text-slate-500">Empty. Send a report to see alerts appear.</li>}</ul>
  </Container></main></>);
}
