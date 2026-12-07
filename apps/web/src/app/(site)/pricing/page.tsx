import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { PLANS } from '@plateping/config';
import { Alert, Container } from '@plateping/ui';
import { SiteHeader } from '@/components/site-chrome';
import { PageHero } from '@/components/page-hero';
import { Reveal, SpotlightCard } from '@/components/fx';
import { getT } from '@/lib/locale';

export const metadata = { title: 'Pricing' };
export default async function Pricing() {
  const { t, locale } = await getT();
  const money = (minor: number, c: string) => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { style: 'currency', currency: c, maximumFractionDigits: 0 }).format(minor / 100);
  return (
    <>
      <SiteHeader overlay />
      <PageHero title={t('pricing.title')} intro={t('pricing.sub')} />
      <main id="main"><Container className="py-16 sm:py-24">
        <Reveal><div className="grid gap-8 rounded-[28px] bg-brand-gradient p-8 text-white sm:p-12 md:grid-cols-[1fr_1.4fr] md:items-center"><p className="font-display text-h1 font-extrabold">{t('pricing.drivers')}</p><p className="text-lg leading-relaxed text-white/90">{t('pricing.drivers.d')}</p></div></Reveal>
        <div className="mt-14 max-w-2xl"><Alert tone="warning" title={t('pricing.proposal')}>{t('pricing.proposal.d')}</Alert></div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANS.filter((p) => p.code !== 'free').map((p, i) => (
            <Reveal key={p.code} delay={i * 90}><SpotlightCard light className="flex h-full flex-col p-8">
              <h2 className="font-display text-xl font-bold">{p.name}</h2>
              <p className="mt-4 font-display text-4xl font-extrabold">{p.priceMonthly == null ? t('pricing.custom') : money(p.priceMonthly, p.currency)}<span className="text-sm font-normal text-slate-500">{p.priceMonthly != null && t('pricing.perMonth')}</span></p>
              <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                {[t('pricing.seats', { n: p.entitlements.seats }), t('pricing.fleet', { n: p.entitlements.fleetVehicles }), t('pricing.incidents', { n: p.entitlements.incidentsPerMonth }), t('pricing.links', { n: p.entitlements.premisesLinks }), ...(p.entitlements.exportReports ? [t('pricing.export')] : []), ...(p.entitlements.apiAccess ? [t('pricing.api')] : [])].map((x) => <li key={x} className="flex items-start gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" aria-hidden />{x}</li>)}
              </ul>
            </SpotlightCard></Reveal>
          ))}
        </div>
        <p className="mt-8 max-w-2xl text-sm text-slate-600">{t('pricing.note')}</p>
        <Link href="/business" className="mt-8 inline-flex min-h-[52px] items-center gap-2 rounded-[12px] bg-brand-gradient px-6 font-semibold text-white shadow-glow hover:brightness-110">{t('pricing.cta')}<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /></Link>
      </Container></main>
    </>
  );
}
