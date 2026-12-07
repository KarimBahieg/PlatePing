'use client';
import { useEffect, useRef, useState } from 'react';
import { PlateField, Select } from '@plateping/ui';
import { Check } from 'lucide-react';
import { useT } from './locale-provider';
import { Mark } from './logo';
import { Magnet } from './fx';

const STEPS = ['accepted', 'queued', 'sent', 'ack', 'resolved'] as const;

/** Hero stage: a fully client-side, fictional run of the real workflow. Never calls the API and sends nothing. */
export function PingStage() {
  const { t } = useT();
  const [plate, setPlate] = useState('DEMO 100'); const [reason, setReason] = useState('blocking'); const [step, setStep] = useState(-1);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const run = () => {
    timers.current.forEach(clearTimeout); setStep(0);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    STEPS.forEach((_, i) => { if (i > 0) timers.current.push(window.setTimeout(() => setStep(i), reduced ? 0 : i * 1100)); });
  };
  const running = step >= 0 && step < STEPS.length - 1; const done = step === STEPS.length - 1;
  return (
    <div className="on-dark relative rounded-[28px] border border-white/10 bg-midnight-800/80 p-5 shadow-glow sm:p-7">
      <div className="flex items-center justify-between"><p className="font-display text-lg font-semibold text-white">{t('demo.title')}</p><span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">{t('stage.badge')}</span></div>
      <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div>
          <label htmlFor="demo-plate" className="mb-2 block text-sm font-medium text-slate-200">{t('demo.plate')}</label>
          <PlateField id="demo-plate" code="DEMO" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="DEMO 100" aria-describedby="demo-hint" disabled={running} />
          <p id="demo-hint" className="mt-2 text-[0.8125rem] text-slate-300">{t('demo.plate.hint')}</p>
        </div>
        <div className="space-y-3">
          <div><label htmlFor="demo-reason" className="mb-2 block text-sm font-medium text-slate-200">{t('demo.reason')}</label>
            <Select id="demo-reason" value={reason} onChange={(e) => setReason(e.target.value)} disabled={running}>{['blocking', 'lights', 'window', 'alarm'].map((c) => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}</Select></div>
          <Magnet full>
            {done
              ? <button type="button" data-ping className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[12px] border border-white/20 px-6 font-semibold text-white hover:bg-white/10" onClick={() => setStep(-1)}>{t('demo.reset')}</button>
              : <button type="submit" data-ping disabled={running || !plate.trim()} className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[12px] bg-brand-gradient px-6 font-semibold text-white shadow-glow hover:brightness-110 disabled:cursor-not-allowed disabled:bg-none disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none">{running && <span className="pp-ping-dot" aria-hidden />}{t('demo.send')}</button>}
          </Magnet>
        </div>
      </form>

      {/* progress rail + the step as text (never motion-only) */}
      <ol className="mt-6 grid grid-cols-5 gap-1.5" aria-label="Demo progress">
        {STEPS.map((s, i) => <li key={s} className="space-y-1.5"><span className={`block h-1.5 rounded-full transition-colors duration-500 ${i <= step ? (s === 'resolved' ? 'bg-signal' : 'bg-violet-300') : 'bg-white/15'}`} /><span className={`block text-[0.6875rem] leading-tight ${i <= step ? 'text-white' : 'text-slate-400'}`}>{t(`demo.rail.${s}`)}</span></li>)}
      </ol>
      <p className="mt-3 min-h-[1.5rem] text-sm text-slate-200" aria-live="polite">{step >= 0 ? t(`demo.step.${STEPS[step]}`) : ''}</p>

      {/* phone: lock-screen notification then the driver's reply */}
      {step >= 2 && <div className="mt-4 animate-rise rounded-[24px] border border-white/10 bg-midnight/80 p-3">
        <p className="mb-2 text-center text-[0.6875rem] text-slate-400">9:41</p>
        <div className={`rounded-2xl bg-white/90 p-3 text-midnight transition-all duration-500 ${step >= 2 ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>
          <div className="flex items-center gap-2"><Mark className="h-5 w-5" /><p className="text-[0.75rem] font-semibold">{t('demo.phone.title')}</p></div>
          <p className="mt-1 text-[0.8125rem] leading-snug text-slate-700">{t('demo.phone.body')}</p>
        </div>
        <div className={`mt-2 flex justify-end transition-all duration-500 ${step >= 3 ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}><p className="max-w-[85%] rounded-2xl bg-brand-gradient px-3 py-2 text-[0.8125rem] text-white">{t('demo.step.ack').replace(/^[^“"«]*[“"«]/, '').replace(/[”"»]$/, '')}</p></div>
        <div className={`mt-2 flex justify-center transition-all duration-500 ${done ? 'opacity-100' : 'opacity-0'}`}><span className="inline-flex items-center gap-1 rounded-full bg-signal px-3 py-1 text-xs font-semibold text-midnight"><Check className="h-3.5 w-3.5" aria-hidden />{t('status.resolved')}</span></div>
      </div>}
      <p className="mt-4 text-[0.8125rem] leading-relaxed text-slate-300">{t('demo.note')}</p>
    </div>
  );
}
