import { Container } from '@plateping/ui';
import { Aurora } from './fx';

/** Dark aurora page header used by every inner marketing page. Title uses the same masked line reveal as the home hero. */
export function PageHero({ title, intro, eyebrow, children }: { title: string; intro?: string; eyebrow?: string; children?: React.ReactNode }) {
  return (
    <section className="on-dark relative isolate overflow-hidden bg-midnight">
      <Aurora />
      <Container className="relative pb-14 pt-[170px] sm:pb-20 sm:pt-[176px]">
        {eyebrow && <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-violet-300 rtl:tracking-normal"><span className="pp-ping-dot" aria-hidden />{eyebrow}</p>}
        <h1 className="max-w-4xl font-display text-[clamp(2.25rem,5.6vw,4.5rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-white"><span className="pp-line"><span>{title}</span></span></h1>
        {intro && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300 sm:text-xl">{intro}</p>}
        {children}
      </Container>
    </section>
  );
}
