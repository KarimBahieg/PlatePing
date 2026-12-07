import { useId } from 'react';
import { cx } from '@plateping/ui';

const P_BODY = 'M14 6H35A20 20 0 0 1 35 46H26V54A4 4 0 0 1 22 58H14A4 4 0 0 1 10 54V10A4 4 0 0 1 14 6Z';
const ARROW = 'M27.5 19.5H37.5V14.8L48.2 26L37.5 37.2V32.5H27.5Z';

/** "The Intelligent P": a bold P whose counter is a forward arrow, plus a ping dot. Navy → cobalt → purple. */
export function Mark({ className, dark }: { className?: string; dark?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''); // unique per instance: gradients inside a display:none copy must not capture another copy's ids
  const [a, b, c] = dark ? ['#3B5BDB', '#6D83F2', '#B79CFF'] : ['#14224F', '#2F4FD8', '#7C3AED'];
  const [d1, d2] = dark ? ['#FFFFFF', '#C4B5FD'] : ['#A78BFA', '#7C3AED'];
  return (
    <svg viewBox="0 0 64 64" className={cx('h-9 w-9', className)} aria-hidden>
      <defs>
        <linearGradient id={`g-${id}`} x1="10" y1="58" x2="56" y2="6" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={a} /><stop offset=".5" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
        <linearGradient id={`d-${id}`} x1="37" y1="48" x2="46" y2="57" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={d1} /><stop offset="1" stopColor={d2} /></linearGradient>
        <mask id={`m-${id}`}><rect width="64" height="64" fill="#fff" /><path d={ARROW} fill="#000" stroke="#000" strokeWidth="1.6" strokeLinejoin="round" /></mask>
      </defs>
      <path d={P_BODY} fill={`url(#g-${id})`} mask={`url(#m-${id})`} />
      <circle cx="41" cy="52" r="4.6" fill={`url(#d-${id})`} />
    </svg>
  );
}
export function Logo({ dark, className }: { dark?: boolean; className?: string }) {
  return (
    <span dir="ltr" className={cx('inline-flex items-center gap-2', className)}>
      <Mark dark={dark} />
      <span className={cx('font-display text-[1.45rem] font-bold leading-none', dark ? 'text-white' : 'text-midnight')}>
        Plate<span className={dark ? 'text-brand' : 'text-brand-light'}>Ping</span>
      </span>
    </span>
  );
}
