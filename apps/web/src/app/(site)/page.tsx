import Link from 'next/link';
import { ArrowRight, BadgeCheck, Bell, Building2, Car, Languages, Lock, MessageCircle, Radio, ShieldCheck } from 'lucide-react';
import { Container, PlateBadge } from '@plateping/ui';
import { SiteHeader } from '@/components/site-chrome';
import { PingStage } from '@/components/ping-stage';
import { Aurora, CountUp, Magnet, Reveal, ScrambleLabel, SpotlightCard, SpotlightSection, WordsReveal } from '@/components/fx';
import { getT } from '@/lib/locale';

const LADDER = ['accepted', 'queued', 'sent', 'delivered', 'ack', 'resolved'] as const;
const MARQUEE = [1, 2, 3, 4, 5, 6] as const;

export default async function Home() {
  const { t, locale } = await getT();
  const primary = 'inline-flex min-h-[52px] items-center gap-2 rounded-[12px] bg-brand-gradient px-6 text-base font-semibold text-white shadow-glow transition hover:brightness-110 active:translate-y-px';
  const ghost = 'inline-flex min-h-[52px] items-center gap-2 rounded-[12px] border border-white/20 px-6 text-base font-semibold text-white transition hover:bg-white/10';
  return (
    <>
      <SiteHeader overlay />

      {/* ① HERO — aurora + masked headline + live stage */}
      <section className="on-dark relative isolate overflow-hidden bg-midnight">
        <Aurora />
        <SpotlightSection>
          <main id="main">
            <Container className="relative pb-20 pt-[168px] sm:pt-[158px] lg:pb-28">
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-violet-300 rtl:tracking-normal">
                <span className="pp-ping-dot" aria-hidden />{locale === 'en' ? <ScrambleLabel text={t('home.eyebrow')} /> : t('home.eyebrow')}
              </p>
              <h1 className="font-display text-[clamp(2.3rem,6.1vw,5.25rem)] font-extrabold leading-[1] tracking-[-0.035em] text-white">
                <span className="pp-line" style={{ '--i': 0 } as React.CSSProperties}><span>{t('home.h1.1')}</span></span>
                <span className="pp-line" style={{ '--i': 1 } as React.CSSProperties}><span>{t('home.h1.2')}</span></span>
                <span className="pp-line" style={{ '--i': 2 } as React.CSSProperties}><span><span className="pp-flow">{t('home.h1.3')}</span></span></span>
              </h1>
              <div className="mt-12 grid items-start gap-12 lg:grid-cols-[1fr_0.9fr] lg:gap-16">
                <div>
                  <Reveal delay={500}><p className="max-w-xl text-lg leading-relaxed text-slate-300 sm:text-xl">{t('hero.sub')}</p></Reveal>
                  <Reveal delay={650} className="mt-9 flex flex-wrap gap-3">
                    <Magnet><Link href="/sign-up" className={primary} data-ping>{t('hero.cta.register')}<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /></Link></Magnet>
                    <Magnet><Link href="/report" className={ghost}>{t('hero.cta.report')}</Link></Magnet>
                  </Reveal>
                  <Reveal delay={800}><p className="mt-7 max-w-lg text-sm leading-relaxed text-slate-400">{t('hero.caveat')}</p></Reveal>
                </div>
                <Reveal delay={350} className="lg:justify-self-end lg:w-full"><div id="demo"><PingStage /></div></Reveal>
              </div>
            </Container>
          </main>
        </SpotlightSection>
      </section>

      {/* ② FIRST SCROLL — manifesto marquee + facts */}
      <section aria-label={t('home.manifesto')} className="on-dark bg-brand-gradient py-6 text-white sm:py-8">
        <div className="pp-marquee" aria-hidden>
          <div className="pp-marquee__track">
            {[0, 1].map((k) => (
              <div key={k} className="pp-marquee__item font-display text-[clamp(2rem,6vw,4.5rem)] font-extrabold leading-none tracking-tight">
                {MARQUEE.map((n) => <span key={n} className="inline-flex items-center gap-14">{t(`home.marquee.${n}`)}<span className="pp-ping-dot !bg-white" /></span>)}
              </div>
            ))}
          </div>
        </div>
        <p className="sr-only">{MARQUEE.map((n) => t(`home.marquee.${n}`)).join('. ')}</p>
      </section>
      <section className="on-dark bg-midnight py-16 sm:py-20">
        <Container>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
            {([[0, 1], [1, 2], [6, 3], [2, 4]] as const).map(([n, k], i) => (
              <Reveal key={k} delay={i * 90} className="border-t border-white/15 pt-5">
                <dt className="font-display text-[clamp(3rem,7vw,5rem)] font-extrabold leading-none text-brand"><CountUp to={n} /></dt>
                <dd className="mt-3 max-w-[16rem] text-sm leading-relaxed text-slate-300">{t(`home.fact.${k}`)}</dd>
              </Reveal>
            ))}
          </dl>
        </Container>
      </section>

      {/* ③ BENTO — unequal spotlight cards */}
      <section className="on-dark bg-midnight-800 py-20 sm:py-28" aria-labelledby="bento-h">
        <Container>
          <div className="max-w-3xl"><WordsReveal as="h2" text={t('home.bento.title')} className="font-display text-h1 font-bold text-white" /><Reveal><p className="mt-4 max-w-xl text-lg text-slate-300">{t('home.bento.sub')}</p></Reveal></div>
          <span id="bento-h" className="sr-only">{t('home.bento.title')}</span>
          <div className="mt-12 grid gap-4 md:grid-cols-6 md:auto-rows-[minmax(190px,auto)]">
            <Reveal className="md:col-span-4 md:row-span-2"><SpotlightCard className="flex h-full flex-col justify-between gap-8 p-7 sm:p-9">
              <div><Radio className="h-6 w-6 text-violet-300" aria-hidden /><h3 className="mt-4 font-display text-h2 font-bold text-white">{t('home.bento.ladder.t')}</h3><p className="mt-3 max-w-md text-slate-300">{t('home.bento.ladder.d')}</p></div>
              <ol className="pp-ladder grid gap-x-8 gap-y-3 text-white sm:grid-cols-2">{LADDER.map((k, i) => <li key={k} style={{ '--i': i } as React.CSSProperties}><span className="font-display text-lg font-semibold">{t(`ladder.${k}`)}</span></li>)}</ol>
            </SpotlightCard></Reveal>
            <Reveal delay={90} className="md:col-span-2"><SpotlightCard className="flex h-full flex-col gap-4 p-7">
              <BadgeCheck className="h-6 w-6 text-violet-300" aria-hidden /><h3 className="font-display text-xl font-bold text-white">{t('home.bento.verif.t')}</h3>
              <div className="flex flex-wrap gap-2"><span className="rounded-full bg-info/20 px-3 py-1 text-[0.8125rem] font-medium text-cobalt-300">{t('ver.contact_verified')}</span><span className="rounded-full bg-signal/20 px-3 py-1 text-[0.8125rem] font-medium text-signal">{t('ver.vehicle_verified')}</span></div>
              <p className="text-sm leading-relaxed text-slate-300">{t('home.bento.verif.d')}</p>
            </SpotlightCard></Reveal>
            <Reveal delay={150} className="md:col-span-2"><SpotlightCard className="flex h-full flex-col gap-3 p-7">
              <MessageCircle className="h-6 w-6 text-violet-300" aria-hidden /><h3 className="font-display text-xl font-bold text-white">{t('home.bento.relay.t')}</h3>
              <p className="w-fit max-w-[85%] rounded-2xl bg-white/10 px-3 py-2 text-sm text-slate-100">{t('home.bento.relay.a')}</p>
              <p className="ms-auto w-fit max-w-[85%] rounded-2xl bg-brand-gradient px-3 py-2 text-sm text-white">{t('home.bento.relay.b')}</p>
              <p className="inline-flex items-center gap-2 text-xs text-slate-400"><Lock className="h-3.5 w-3.5" aria-hidden />{t('home.bento.relay.d')}</p>
            </SpotlightCard></Reveal>
            <Reveal delay={90} className="md:col-span-4"><SpotlightCard className="grid h-full gap-6 p-7 sm:p-9 lg:grid-cols-[1fr_1.1fr] lg:items-center">
              <div><ShieldCheck className="h-6 w-6 text-violet-300" aria-hidden /><h3 className="mt-4 font-display text-xl font-bold text-white sm:text-2xl">{t('home.bento.same.t')}</h3><p className="mt-2 text-sm leading-relaxed text-slate-300">{t('home.bento.same.d')}</p></div>
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-3" dir="ltr"><PlateBadge plate="DEMO 100" code="DEMO" size="sm" dark /><PlateBadge plate="DEMO 999" code="DEMO" size="sm" dark /><ArrowRight className="h-5 w-5 shrink-0 text-violet-300" aria-hidden /></div>
                <p className="rounded-2xl bg-white/10 p-3 text-sm leading-snug text-slate-100">{t('status.pending.d')}</p>
              </div>
            </SpotlightCard></Reveal>
            <Reveal delay={150} className="md:col-span-2"><SpotlightCard className="flex h-full flex-col gap-3 p-7">
              <Languages className="h-6 w-6 text-violet-300" aria-hidden /><h3 className="font-display text-xl font-bold text-white">{t('home.bento.ar.t')}</h3>
              <p className="text-sm leading-relaxed text-slate-300">{t('home.bento.ar.d')}</p>
              <div className="mt-auto grid gap-1.5 rounded-xl bg-white/5 p-3 text-sm text-slate-100"><p lang="en" dir="ltr">Your car. Connected.</p><p lang="ar" dir="rtl" className="font-semibold">سيارتك. متصلة.</p></div>
            </SpotlightCard></Reveal>
          </div>
        </Container>
      </section>

      {/* ④ CLEVER DETAIL — what a reporter learns about you */}
      <section className="py-20 sm:py-28" aria-labelledby="redact-h">
        <Container className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr]">
          <div><WordsReveal as="h2" text={t('home.redact.title')} className="font-display text-h1 font-bold" /><span id="redact-h" className="sr-only">{t('home.redact.title')}</span>
            <Reveal><p className="mt-5 max-w-md text-lg leading-relaxed text-slate-600">{t('home.redact.d')}</p></Reveal></div>
          <Reveal delay={120}><SpotlightCard light className="p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 rtl:tracking-normal">{t('home.redact.card')}</p>
            <dl className="mt-5 divide-y divide-slate-200">
              {(['name', 'phone', 'email', 'address', 'account'] as const).map((k) => (
                <div key={k} className="flex items-center justify-between gap-4 py-3"><dt className="text-sm text-slate-600">{t(`home.redact.${k}`)}</dt>
                  <dd><span className="pp-redact" tabIndex={0} role="img" aria-label={`${t(`home.redact.${k}`)}: ${t('home.redact.note')}`} data-note={t('home.redact.note')}>████████</span></dd></div>
              ))}
              <div className="flex items-center justify-between gap-4 py-3"><dt className="text-sm font-semibold">{t('home.redact.status')}</dt><dd className="inline-flex items-center gap-2 text-sm font-semibold text-success"><span className="h-2.5 w-2.5 rounded-full bg-signal" aria-hidden />{t('status.coming.eta', { n: 4 })}</dd></div>
            </dl>
            <p className="mt-4 text-[0.8125rem] text-slate-500">{t('home.redact.foot')}</p>
          </SpotlightCard></Reveal>
        </Container>
      </section>

      {/* ⑤ TWO JOURNEYS */}
      <section className="border-y border-slate-200 bg-white py-20 sm:py-24">
        <Container className="grid gap-px overflow-hidden rounded-[28px] bg-slate-200 md:grid-cols-2">
          {([['owner', Bell, '01'], ['reporter', Car, '02']] as const).map(([k, Icon, n]) => (
            <Reveal key={k} className="bg-white p-8 sm:p-12"><div className="flex items-start justify-between"><Icon className="h-7 w-7 text-cobalt" aria-hidden /><span className="font-display text-5xl font-extrabold text-slate-200">{n}</span></div>
              <h2 className="mt-8 font-display text-h2 font-bold">{t(`both.${k}.title`)}</h2><p className="mt-3 max-w-md leading-relaxed text-slate-600">{t(`both.${k}.body`)}</p></Reveal>
          ))}
        </Container>
      </section>

      {/* ⑥ TRUST */}
      <section className="on-dark relative isolate overflow-hidden bg-midnight py-20 sm:py-28" aria-labelledby="trust-h">
        <SpotlightSection><Container>
          <WordsReveal as="h2" text={t('trust.title')} className="max-w-3xl font-display text-h1 font-bold text-white" /><span id="trust-h" className="sr-only">{t('trust.title')}</span>
          <Reveal><p className="mt-4 text-lg text-slate-300">{t('trust.lead')}</p></Reveal>
          <ol className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <Reveal as="li" key={n} delay={n * 70} className="border-t border-white/15 pt-5"><span className="font-display text-sm font-semibold text-violet-300">0{n}</span>
                <h3 className="mt-2 font-display text-xl font-bold text-white">{t(`trust.${n}.t`)}</h3><p className="mt-2 max-w-md leading-relaxed text-slate-300">{t(`trust.${n}.d`)}</p></Reveal>
            ))}
          </ol>
          <Link href="/trust" className="mt-12 inline-flex items-center gap-2 font-semibold text-cobalt-300 underline-offset-4 hover:underline">{t('trust.more')}<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /></Link>
        </Container></SpotlightSection>
      </section>

      {/* ⑦ BUSINESS */}
      <section className="on-dark hero-glow py-20 sm:py-28">
        <Container className="grid items-center gap-12 lg:grid-cols-[1fr_1fr]">
          <div><Building2 className="h-7 w-7 text-violet-300" aria-hidden /><WordsReveal as="h2" text={t('biz.title')} className="mt-5 font-display text-h1 font-bold text-white" /><Reveal><p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-300">{t('biz.body')}</p>
            <Link href="/businesses" className="mt-8 inline-flex min-h-[52px] items-center gap-2 rounded-[12px] border border-white/20 px-6 font-semibold text-white hover:bg-white/10">{t('biz.cta')}<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /></Link></Reveal></div>
          <Reveal delay={120}><SpotlightCard className="p-5 sm:p-7"><div aria-label={t('home.dash.title')} role="group">
            <div className="flex items-center justify-between"><p className="font-display font-semibold text-white">{t('home.dash.title')}</p><span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-slate-300">{t('stage.badge')}</span></div>
            <div className="mt-4 grid grid-cols-3 gap-2">{([['12', 'home.dash.m1'], ['9', 'home.dash.m2'], ['6 min', 'home.dash.m3']] as const).map(([v, k]) => <div key={k} className="rounded-xl bg-white/5 p-3"><p className="font-display text-xl font-bold text-white">{v}</p><p className="text-[0.6875rem] leading-tight text-slate-400">{t(k)}</p></div>)}</div>
            <ul className="mt-4 divide-y divide-white/10 text-sm">
              {([['blocking', 'D••••00', 'coming'], ['lights', 'D••••04', 'resolved'], ['blocking', 'D••••12', 'pending']] as const).map(([c, p, s], i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-3"><span className="min-w-0 truncate text-slate-100">{t(`cat.${c}`)}</span><span className="plate-text text-slate-300">{p}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${s === 'resolved' ? 'bg-signal/20 text-signal' : s === 'coming' ? 'bg-cobalt/30 text-cobalt-300' : 'bg-white/10 text-slate-300'}`}>{t(`status.${s}`)}</span></li>
              ))}
            </ul><p className="mt-3 text-xs text-slate-400">{t('home.dash.foot')}</p></div></SpotlightCard></Reveal>
        </Container>
      </section>

      {/* ⑧ FAQ */}
      <section className="py-20 sm:py-28" aria-labelledby="faq-h">
        <Container className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr]">
          <div><WordsReveal as="h2" text={t('faq.title')} className="font-display text-h1 font-bold" /><span id="faq-h" className="sr-only">{t('faq.title')}</span><Link href="/faq" className="mt-6 inline-flex items-center gap-2 font-semibold text-cobalt hover:underline">{t('faq.more')}<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /></Link></div>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {[1, 2, 3, 4, 5].map((n) => (
              <details key={n} className="group py-5"><summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">{t(`faq.q${n}`)}<span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-xl text-cobalt transition-transform group-open:rotate-45 motion-reduce:transition-none">+</span></summary>
                <p className="mt-3 max-w-2xl leading-relaxed text-slate-600">{t(`faq.a${n}`)}</p></details>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
