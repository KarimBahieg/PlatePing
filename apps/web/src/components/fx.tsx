'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const hoverCapable = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Adds `is-in` once the element enters the viewport (one-shot IntersectionObserver). */
function useInView<T extends HTMLElement>(threshold = 0.2) {
  const ref = useRef<T>(null); const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold, rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    // Fallback: if the observer is throttled (fast scroll, background tab), reveal anything already above the fold line.
    let raf = 0; const check = () => { raf = 0; if (el.getBoundingClientRect().top < window.innerHeight * 0.95) setSeen(true); };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); }; window.addEventListener('scroll', onScroll, { passive: true }); check();
    return () => { io.disconnect(); window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [seen, threshold]);
  return [ref, seen] as const;
}

export function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'li' | 'section' | 'p' | 'span' }) {
  const [ref, seen] = useInView<HTMLElement>(0.15);
  const T = Tag as any;
  return <T ref={ref} className={`pp-reveal ${seen ? 'is-in' : ''} ${className}`} style={{ '--d': `${delay}ms` } as CSSProperties}>{children}</T>;
}

/** Section headings: words rise one after another when scrolled into view. Real text stays in the DOM (aria-label). */
export function WordsReveal({ text, as: Tag = 'h2', className = '' }: { text: string; as?: 'h1' | 'h2' | 'h3'; className?: string }) {
  const [ref, seen] = useInView<HTMLElement>(0.3); const T = Tag as any;
  return (
    <T ref={ref} aria-label={text} className={`${className} ${seen ? 'is-in' : ''}`}>
      {text.split(' ').map((w, i) => <span key={i} aria-hidden className="pp-word" style={{ '--w': i } as CSSProperties}>{w}{'\u00A0'}</span>)}
    </T>
  );
}

/** Eyebrow label: characters resolve left→right on first view. Latin only; the true text is the accessible name. */
export function ScrambleLabel({ text, className = '' }: { text: string; className?: string }) {
  const [ref, seen] = useInView<HTMLSpanElement>(0.6); const [out, setOut] = useState(text);
  useEffect(() => {
    if (!seen || reducedMotion() || !/^[\x20-\x7E]+$/.test(text)) return;
    const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; const start = performance.now(); let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 700); const settled = Math.floor(p * text.length);
      setOut(text.split('').map((c, i) => (i < settled || c === ' ' ? c : glyphs[Math.floor(Math.random() * glyphs.length)])).join(''));
      if (p < 1) raf = requestAnimationFrame(tick); else setOut(text);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [seen, text]);
  return <span ref={ref} aria-label={text} className={className}><span aria-hidden>{out}</span></span>;
}

export function CountUp({ to, className = '' }: { to: number; className?: string }) {
  const [ref, seen] = useInView<HTMLSpanElement>(0.6); const [n, setN] = useState(to);
  useEffect(() => {
    if (!seen || reducedMotion() || to === 0) return; setN(0); const s = performance.now(); let raf = 0;
    const tick = (t: number) => { const p = Math.min(1, (t - s) / 900); setN(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [seen, to]);
  return <span ref={ref} className={className} aria-label={String(to)}><span aria-hidden>{n}</span></span>;
}

/** Pointer-tracked light for a container (sets --mx/--my). rAF-throttled; only on hover-capable devices. */
function usePointerLight<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current; if (!el || !hoverCapable()) return; let raf = 0, x = 0, y = 0;
    const apply = () => { raf = 0; el.style.setProperty('--mx', `${x}px`); el.style.setProperty('--my', `${y}px`); };
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); x = e.clientX - r.left; y = e.clientY - r.top; if (!raf) raf = requestAnimationFrame(apply); };
    const enter = () => el.classList.add('pp-spot-on'), leave = () => el.classList.remove('pp-spot-on');
    el.addEventListener('pointermove', move, { passive: true }); el.addEventListener('pointerenter', enter); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerenter', enter); el.removeEventListener('pointerleave', leave); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return ref;
}
export function SpotlightCard({ children, className = '', light = false }: { children: ReactNode; className?: string; light?: boolean }) {
  const ref = usePointerLight<HTMLDivElement>();
  return <div ref={ref} className={`pp-card ${light ? 'pp-card--light' : ''} ${className}`}>{children}</div>;
}
export function SpotlightSection({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = usePointerLight<HTMLDivElement>();
  return <div ref={ref} className={`relative ${className}`}><div className="pp-spot" aria-hidden />{children}</div>;
}

/** Magnetic pull toward the pointer (≤ 10px). Disabled on touch and for reduced motion. */
export function Magnet({ children, strength = 0.28, full = false }: { children: ReactNode; strength?: number; full?: boolean }) {
  const wrap = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = wrap.current; if (!el || !hoverCapable() || reducedMotion()) return; const inner = el.firstElementChild as HTMLElement | null; if (!inner) return; let raf = 0, tx = 0, ty = 0;
    const apply = () => { raf = 0; inner.style.transform = `translate3d(${tx}px, ${ty}px, 0)`; };
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); tx = Math.max(-10, Math.min(10, dx * strength)); ty = Math.max(-10, Math.min(10, dy * strength)); if (!raf) raf = requestAnimationFrame(apply); };
    const leave = () => { tx = ty = 0; if (!raf) raf = requestAnimationFrame(apply); };
    const pad = 28; const zone = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return e.clientX > r.left - pad && e.clientX < r.right + pad && e.clientY > r.top - pad && e.clientY < r.bottom + pad; };
    const onMove = (e: PointerEvent) => (zone(e) ? move(e) : leave());
    window.addEventListener('pointermove', onMove, { passive: true }); inner.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)';
    return () => window.removeEventListener('pointermove', onMove);
  }, [strength]);
  return <span ref={wrap} className={full ? 'block' : 'inline-block'}>{children}</span>;
}

/** Global sonar ping: clicking any [data-ping] element (or the logo) sends three expanding rings. */
export function PingRipple() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = (e.target as HTMLElement | null)?.closest('[data-ping]') as HTMLElement | null; if (!t || reducedMotion()) return;
      const r = t.getBoundingClientRect(); const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
      for (let i = 0; i < 3; i++) { const d = document.createElement('span'); d.className = 'pp-ripple'; d.style.left = `${x}px`; d.style.top = `${y}px`; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); setTimeout(() => d.remove(), 1400); }
    };
    document.addEventListener('click', onClick); return () => document.removeEventListener('click', onClick);
  }, []);
  return null;
}

/** Toggles `is-scrolled` on #site-header (transparent over the hero → glass after 12px). */
export function HeaderScroll() {
  useEffect(() => {
    const el = document.getElementById('site-header'); if (!el) return; let raf = 0;
    const apply = () => { raf = 0; el.classList.toggle('is-scrolled', window.scrollY > 12); };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(apply); }; apply();
    window.addEventListener('scroll', onScroll, { passive: true }); return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return null;
}

/** Aurora layer; its drift animation pauses while off-screen. */
export function Aurora({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle('is-paused', !e.isIntersecting)); io.observe(el); return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`pp-aurora ${className}`} aria-hidden><i /><i /><i /></div>;
}
