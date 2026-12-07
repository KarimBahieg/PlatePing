import { redirect } from 'next/navigation';
import { ConsoleShell } from '@/components/console-shell';
import type { NavItem } from '@/components/app-nav';
import { pageSession } from '@/lib/session';
import { myOrgs } from '@/server/orgs';

export default async function BusinessLayout({ children }: { children: React.ReactNode }) {
  const { db, session } = await pageSession();
  if (!session) redirect('/sign-in?next=/business');
  const orgs = await myOrgs(db, session);
  const items: NavItem[] = [{ href: '/business', key: 'orgs', label: 'Organizations', icon: 'business', group: 'main' }, ...orgs.map((o): NavItem => ({ href: `/business/${o.id}`, key: o.id, label: o.name, icon: 'incidents', group: 'main' }))];
  return <ConsoleShell badge="Business" role={orgs.length ? `${orgs.length} organization${orgs.length > 1 ? 's' : ''}` : 'no organization yet'} items={items} backHref="/app" backLabel="Back to app">{children}</ConsoleShell>;
}
