'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Field, PlateField, Select, Textarea, cx } from '@plateping/ui';
import { api, ApiError, uuid } from '@/lib/api';
import { useT } from './locale-provider';
import type { Meta } from '@/lib/meta';

export function ReportForm({ meta, premises, premisesName }: { meta: Meta; premises?: string; premisesName?: string }) {
  const { t, locale } = useT();
  const router = useRouter();
  const [j, setJ] = useState(meta.jurisdictions.find((x) => x.code === 'ZZ')?.code ?? meta.jurisdictions[0]?.code ?? '');
  const [region, setRegion] = useState('');
  const [plate, setPlate] = useState('');
  const [category, setCategory] = useState(meta.categories[0]?.code ?? 'blocking');
  const [message, setMessage] = useState('');
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [needCaptcha, setNeedCaptcha] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const key = useMemo(() => uuid(), []); // idempotency: a double-tap or retry never sends two alerts
  const jur = meta.jurisdictions.find((x) => x.code === j);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null); setFieldError(null); setBusy(true);
    try {
      const r = await api<{ incidentToken: string }>('POST', '/reports', { jurisdiction: j, plate, region: region || undefined, category, message: message || undefined, premises, locale, captchaToken: captcha ?? undefined }, { 'Idempotency-Key': key });
      router.push(`/i/${r.incidentToken}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'captcha_required') { setNeedCaptcha(true); setError(t('report.err.captcha')); }
        else if (err.code === 'invalid_plate') setFieldError(t('report.err.plate', { example: jur?.example ?? '' }));
        else if (err.code === 'rate_limited') setError(t('report.err.rate'));
        else if (err.code === 'links_not_allowed') setError(t('report.err.links'));
        else setError(err.message);
      } else setError(t('err.network'));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {premisesName && <Alert tone="info">{t('report.premises', { name: premisesName })}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="rf-j" label={t('report.country')}>
          {(p) => <Select {...p} value={j} onChange={(e) => { setJ(e.target.value); setRegion(''); }}>{meta.jurisdictions.map((x) => <option key={x.code} value={x.code}>{locale === 'ar' ? x.nameAr : x.name}</option>)}</Select>}
        </Field>
        {jur && jur.regions.length > 0 && (
          <Field id="rf-r" label={t('report.region')} hint={t('report.region.hint')}>
            {(p) => <Select {...p} value={region} onChange={(e) => setRegion(e.target.value)}><option value="">—</option>{jur.regions.map((r) => <option key={r.code} value={r.code}>{locale === 'ar' && r.nameAr ? r.nameAr : r.name}</option>)}</Select>}
          </Field>
        )}
      </div>

      <p className="-mt-3 text-sm text-slate-600">{t('report.countryMissing')} <a className="font-semibold text-electric underline" href="/contact">{t('report.countryMissing.link')}</a></p>
      <Field id="rf-plate" label={t('report.plate')} hint={jur ? t('report.plate.hint', { example: jur.example }) : undefined} error={fieldError}>
        {(p) => <PlateField {...p} code={j.split('-')[0]} value={plate} onChange={(e) => setPlate(e.target.value)} required autoFocus />}
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-800">{t('report.reason')}</legend>
        <div className="space-y-2">
          {meta.categories.map((c) => (
            <label key={c.code} className={cx('flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[10px] px-4 py-2 ring-1 ring-inset transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-electric', category === c.code ? 'bg-electric-50 ring-2 ring-electric' : 'bg-white ring-slate-300 hover:bg-slate-50')}>
              <input type="radio" name="category" value={c.code} checked={category === c.code} onChange={() => setCategory(c.code)} className="h-4 w-4 accent-electric" />
              <span>{t(c.nameKey)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Field id="rf-msg" label={t('report.message')} hint={t('report.message.hint', { n: 240 - message.length })}>
        {(p) => <Textarea {...p} rows={3} maxLength={240} value={message} onChange={(e) => setMessage(e.target.value)} />}
      </Field>

      {needCaptcha && (
        <div className="space-y-2 rounded-[10px] bg-slate-100 p-4">
          <p className="text-sm font-medium">{t('report.captcha')}</p>
          {siteKey ? <TurnstileBox siteKey={siteKey} onToken={setCaptcha} /> : meta.simulationMode ? (
            <Button variant="secondary" onClick={() => setCaptcha('sim-ok')} disabled={!!captcha}>{captcha ? t('report.captcha.done') : t('report.captcha.sim')}</Button>
          ) : <Alert tone="danger">{t('report.captcha.missing')}</Alert>}
        </div>
      )}

      {error && <Alert tone="danger">{error}</Alert>}
      <Button type="submit" size="lg" className="w-full" busy={busy} disabled={!plate.trim() || (needCaptcha && !captcha)}>{t('report.submit')}</Button>
      <p className="text-[0.8125rem] leading-relaxed text-slate-600">{t('report.privacy')}</p>
    </form>
  );
}

function TurnstileBox({ siteKey, onToken }: { siteKey: string; onToken: (t: string) => void }) {
  const ref = (el: HTMLDivElement | null) => {
    if (!el || el.dataset.ready) return; el.dataset.ready = '1';
    const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
    s.onload = () => (window as any).turnstile.render(el, { sitekey: siteKey, callback: onToken });
    document.head.appendChild(s);
  };
  return <div ref={ref} />;
}
