'use client';
import { useEffect, useRef, useState } from 'react';
import { Button, PlateField, Select, cx } from '@plateping/ui';
import { useT } from './locale-provider';

const STEPS = ['accepted', 'queued', 'sent', 'ack', 'resolved'] as const;

/** Fully client-side, fictional. Never calls the API and never sends anything. */
export function DemoWidget() {
  const { t } = useT();
  const [plate, setPlate] = useState('DEMO 100');
  const [reason, setReason] = useState('blocking');
  const [step, setStep] = useState(-1);
  const timers = useRef<number[]>([]);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const run = () => {
    timers.current.forEach(clearTimeout);
    setStep(0);
    STEPS.forEach((_, i) => { if (i > 0) timers.current.push(window.setTimeout(() => setStep(i), reduced ? 0 : i * 1100)); });
  };
  const running = step >= 0 && step < STEPS.length - 1;
  const label = (s: (typeof STEPS)[number]) => t(`demo.step.${s}`);

  return (
    <div className="on-dark rounded-[20px] bg-midnight-800 p-5 ring-1 ring-white/10 sm:p-7">
      <p className="font-display text-lg font-semibold text-white">{t('demo.title')}</p>
      <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div>
          <label htmlFor="demo-plate" className="mb-2 block text-sm font-medium text-slate-200">{t('demo.plate')}</label>
          <PlateField id="demo-plate" code="DEMO" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="DEMO 100" aria-describedby="demo-hint" disabled={running} />
          <p id="demo-hint" className="mt-2 text-[0.8125rem] text-slate-300">{t('demo.plate.hint')}</p>
        </div>
        <div>
          <label htmlFor="demo-reason" className="mb-2 block text-sm font-medium text-slate-200">{t('demo.reason')}</label>
          <Select id="demo-reason" value={reason} onChange={(e) => setReason(e.target.value)} disabled={running}>
            {['blocking', 'lights', 'window', 'alarm'].map((c) => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}
          </Select>
        </div>
        {step < STEPS.length - 1 ? (
          <Button type="submit" size="lg" variant="signal" className="w-full" busy={running} disabled={!plate.trim()}>{t('demo.send')}</Button>
        ) : (
          <Button type="button" size="lg" variant="secondary" className="w-full" onClick={() => setStep(-1)}>{t('demo.reset')}</Button>
        )}
      </form>

      <ol className="mt-6 space-y-0" aria-live="polite" aria-label="Demo progress">
        {STEPS.map((s, i) => {
          const on = i <= step;
          return (
            <li key={s} className={cx('flex items-start gap-3 border-s-2 ps-4 pb-4 last:pb-0 transition-colors', on ? (s === 'resolved' ? 'border-signal' : 'border-electric-400') : 'border-white/10')} style={{ opacity: on ? 1 : 0.35 }}>
              <span className={cx('mt-0.5 text-sm', on ? 'text-white' : 'text-slate-400')}>{label(s)}</span>
            </li>
          );
        })}
      </ol>
      {step >= 2 && (
        <div className="mt-4 animate-rise rounded-2xl bg-white p-4 text-midnight shadow-lg" role="img" aria-label="Simulated phone notification">
          <p className="text-[0.8125rem] font-semibold">{t('demo.phone.title')}</p>
          <p className="mt-1 text-sm text-slate-700">{t('demo.phone.body')}</p>
        </div>
      )}
      <p className="mt-5 text-[0.8125rem] leading-relaxed text-slate-300">{t('demo.note')}</p>
    </div>
  );
}
