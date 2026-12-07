'use client';
import { useRouter } from 'next/navigation';
import { Button } from '@plateping/ui';
import { api } from '@/lib/api';
export function OutboxActions({ deliveries, outboxKey }: { outboxKey?: string; deliveries: Array<{ id: string; channel: string; status: string; messageId: string }> }) {
  const router = useRouter();
  return <ul className="space-y-2">{deliveries.map((d) => <li key={d.id} className="flex items-center gap-3 text-sm"><span className="w-24">{d.channel}</span><span className="w-24">{d.status}</span>{d.status !== 'delivered' && <Button size="sm" variant="secondary" onClick={async () => { await api('POST', '/dev/simulate-webhook', { messageId: d.messageId, type: 'delivered' }, outboxKey ? { 'x-outbox-key': outboxKey } : {}); router.refresh(); }}>Send signed “delivered” receipt</Button>}</li>)}</ul>;
}
