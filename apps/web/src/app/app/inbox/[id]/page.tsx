import { notFound } from 'next/navigation';
import { IncidentDetail } from '@/components/incident-actions';
import { requireUserPage } from '@/lib/session';
import { recipientView } from '@/server/incidents';
import { HttpError } from '@/server/errors';

export const metadata = { title: 'Alert' };
export default async function InboxItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, session } = await requireUserPage(`/app/inbox/${id}`); // deep links from notifications land here, signing in first
  try { return <IncidentDetail initial={JSON.parse(JSON.stringify(await recipientView(db, session, id)))} />; }
  catch (e) { if (e instanceof HttpError) notFound(); throw e; }
}
