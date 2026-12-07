import Link from 'next/link';
import { CreateOrgForm } from '@/components/business-panels';
import { requireUserPage } from '@/lib/session';
import { myOrgs } from '@/server/orgs';

export const metadata = { title: 'Business dashboard' };
export default async function Business() {
  const { db, session } = await requireUserPage('/business');
  const orgs = await myOrgs(db, session);
  return <><h1 className="font-display text-h1 font-bold">Your organizations</h1>
    {orgs.length > 0 && <ul className="divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">{orgs.map((o) => <li key={o.id}><Link href={`/business/${o.id}`} className="flex items-center justify-between px-4 py-4 hover:bg-slate-50"><span className="font-semibold">{o.name}</span><span className="text-sm text-slate-500">{o.type.replace('_', ' ')} · {o.role}</span></Link></li>)}</ul>}
    <section className="space-y-3"><h2 className="font-display text-h2 font-bold">Create an organization</h2><p className="max-w-xl text-slate-600">For compounds, car parks, malls, offices, fleets and property managers. You get a premises report link, fleet alerts, team roles and incident metrics — never owners&rsquo; personal data.</p><CreateOrgForm /></section></>;
}
