import { redirect } from 'next/navigation';
import { can, type Permission } from '@plateping/shared';
import { ConsoleShell } from '@/components/console-shell';
import type { NavItem } from '@/components/app-nav';
import { pageSession } from '@/lib/session';

const NAV: Array<[string, string, NavItem['icon'], Permission]> = [
  ['/admin', 'Overview', 'admin', 'analytics:view'], ['/admin/verification', 'Verification queue', 'verification', 'verification:review'], ['/admin/abuse', 'Abuse reports', 'abuse', 'abuse:handle'], ['/admin/appeals', 'Appeals', 'appeals', 'appeal:decide'],
  ['/admin/incidents', 'Incidents', 'incidents', 'incident:view'], ['/admin/deliveries', 'Deliveries', 'deliveries', 'delivery:view'], ['/admin/users', 'Users', 'users', 'user:view_basic'], ['/admin/jurisdictions', 'Jurisdictions & providers', 'jurisdictions', 'jurisdiction:manage'],
  ['/admin/audit', 'Audit log', 'audit', 'audit:view'], ['/admin/privacy', 'Privacy requests', 'privacy', 'privacy:handle'], ['/admin/support', 'Support requests', 'support', 'support:handle'],
];
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { session } = await pageSession();
  if (!session) redirect('/sign-in?next=/admin');
  if (!session.user.adminRole) redirect('/app');
  const role = session.user.adminRole;
  const items: NavItem[] = NAV.filter(([, , , p]) => can(role, p)).map(([href, label, icon]) => ({ href, key: label, label, icon, group: 'main' }));
  return <ConsoleShell badge="Admin" role={role.replace('_', ' ')} items={items} backHref="/app" backLabel="Back to app">{children}</ConsoleShell>;
}
