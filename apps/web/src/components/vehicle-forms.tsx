'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Field, Input, PlateField, Select, Textarea } from '@plateping/ui';
import { api, ApiError } from '@/lib/api';
import { useT } from './locale-provider';
import type { Meta } from '@/lib/meta';

export function AddVehicleForm({ meta }: { meta: Meta }) {
  const { t, locale } = useT(); const router = useRouter();
  const [j, setJ] = useState(meta.jurisdictions.find((x) => x.code === 'ZZ')?.code ?? meta.jurisdictions[0]?.code ?? '');
  const [region, setRegion] = useState(''); const [plate, setPlate] = useState(''); const [nick, setNick] = useState(''); const [rel, setRel] = useState('owner');
  const [err, setErr] = useState<string | null>(null); const [perr, setPerr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const jur = meta.jurisdictions.find((x) => x.code === j);
  return (
    <form className="max-w-xl space-y-5" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setErr(null); setPerr(null);
      try { const v = await api<{ id: string }>('POST', '/vehicles', { jurisdiction: j, plate, region: region || undefined, nickname: nick || undefined, relationship: rel }); router.push(`/app/vehicles/${v.id}`); router.refresh(); }
      catch (x) { if (x instanceof ApiError && x.code === 'invalid_plate') setPerr(t('report.err.plate', { example: jur?.example ?? '' })); else setErr(x instanceof ApiError ? x.message : t('err.network')); setBusy(false); }
    }}>
      <Field id="av-j" label={t('report.country')}>{(p) => <Select {...p} value={j} onChange={(e) => { setJ(e.target.value); setRegion(''); }}>{meta.jurisdictions.map((x) => <option key={x.code} value={x.code}>{locale === 'ar' ? x.nameAr : x.name}</option>)}</Select>}</Field>
      {jur && jur.regions.length > 0 && <Field id="av-r" label={t('report.region')}>{(p) => <Select {...p} value={region} onChange={(e) => setRegion(e.target.value)}><option value="">—</option>{jur.regions.map((r) => <option key={r.code} value={r.code}>{locale === 'ar' && r.nameAr ? r.nameAr : r.name}</option>)}</Select>}</Field>}
      {jur?.limitedVerification && <Alert tone="info" title={t('limited.title')}>{t('limited.body')}</Alert>}
      <Field id="av-p" label={t('report.plate')} hint={jur ? t('report.plate.hint', { example: jur.example }) : undefined} error={perr}>{(p) => <PlateField {...p} large={false} code={j.split('-')[0]} value={plate} onChange={(e) => setPlate(e.target.value)} required />}</Field>
      <Field id="av-rel" label={t('veh.relationship')} hint={t('veh.relationship.hint')}>{(p) => <Select {...p} value={rel} onChange={(e) => setRel(e.target.value)}>{['owner', 'leased', 'company', 'rental', 'family'].map((r) => <option key={r} value={r}>{t(`rel.${r}`)}</option>)}</Select>}</Field>
      <Field id="av-n" label={t('veh.nickname')}>{(p) => <Input {...p} maxLength={40} value={nick} onChange={(e) => setNick(e.target.value)} />}</Field>
      {err && <Alert tone="danger">{err}</Alert>}
      <Button type="submit" size="lg" busy={busy} disabled={!plate.trim()}>{t('app.vehicles.add')}</Button>
    </form>
  );
}

export function VehiclePanel({ id, status, methods, relationship, claim, notifyEnabled, drivers }: { id: string; status: string; methods: string[]; relationship: string; claim: { status: string; note: string | null } | null; notifyEnabled: boolean; drivers: Array<{ id: string; status: string; displayName: string }> }) {
  const { t } = useT(); const router = useRouter();
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false); const [method, setMethod] = useState<string | null>(null); const [statement, setStatement] = useState(''); const [file, setFile] = useState<File | null>(null); const [email, setEmail] = useState('');
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setBusy(true); setMsg(null); try { await fn(); if (ok) setMsg({ tone: 'success', text: ok }); router.refresh(); } catch (e) { setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : t('err.network') }); } finally { setBusy(false); } };
  const canStart = ['contact_verified', 'rejected', 'expired'].includes(status);
  const needEvidence = ['contact_verified', 'rejected', 'expired', 'evidence_submitted'].includes(status) && (method || claim?.status === 'open' || claim?.status === 'needs_info');

  return (
    <div className="space-y-8">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <section aria-labelledby="vv" className="space-y-4">
        <h2 id="vv" className="font-display text-h2 font-bold">{t('veh.verification')}</h2>
        <p className="max-w-2xl text-slate-600">{t(`ver.${status}.d`)}</p>
        {claim?.note && <Alert tone="info" title={t('veh.reviewerNote')}>{claim.note}</Alert>}
        {status === 'unverified' && <Alert tone="warning">{t('veh.needContact')}</Alert>}
        {canStart && !method && claim?.status !== 'open' && (
          <div className="space-y-2">
            <p className="text-sm font-medium">{t('veh.choose')}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {methods.filter((m) => m !== 'authorized_driver' || relationship !== 'owner').map((m) => (
                <button key={m} type="button" disabled={busy} className="rounded-xl bg-white p-4 text-start ring-1 ring-inset ring-slate-300 hover:ring-electric focus-visible:ring-2" onClick={() => {
                  if (m === 'registry') run(async () => { const r = await api<{ verified: boolean }>('POST', `/vehicles/${id}/verification`, { method: m }); setMsg({ tone: r.verified ? 'success' : 'danger', text: r.verified ? t('veh.registry.ok') : t('veh.registry.no') }); });
                  else run(async () => { await api('POST', `/vehicles/${id}/verification`, { method: m }); setMethod(m); });
                }}>
                  <span className="font-semibold">{t(`method.${m}`)}</span><span className="mt-1 block text-sm text-slate-600">{t(`method.${m}.d`)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {needEvidence && (
          <form className="max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => {
            const fd = new FormData(); fd.set('kind', method === 'authorized_driver' ? 'authorization_letter' : 'registration_document'); if (file) fd.set('file', file); if (statement) fd.set('statement', statement);
            const r = await fetch(`/api/v1/vehicles/${id}/evidence`, { method: 'POST', body: fd, credentials: 'same-origin' });
            if (!r.ok) throw new ApiError(r.status, 'e', (await r.json()).error?.message ?? 'Upload failed');
            setMethod(null); setFile(null); setStatement('');
          }, t('veh.submitted')); }}>
            <Field id="ev-f" label={t('veh.evidence.file')} hint={t('veh.evidence.hint')}>{(p) => <input {...p} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm file:me-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2.5 file:font-medium" />}</Field>
            <Field id="ev-s" label={t('veh.evidence.statement')}>{(p) => <Textarea {...p} rows={3} maxLength={2000} value={statement} onChange={(e) => setStatement(e.target.value)} />}</Field>
            <Button type="submit" busy={busy} disabled={!file && !statement.trim()}>{t('veh.evidence.submit')}</Button>
          </form>
        )}
      </section>

      <section aria-labelledby="vn" className="space-y-3">
        <h2 id="vn" className="font-display text-h2 font-bold">{t('veh.alerts')}</h2>
        <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-electric" checked={notifyEnabled} onChange={(e) => run(() => api('PATCH', `/vehicles/${id}`, { notifyEnabled: e.target.checked }))} /><span>{t('veh.alerts.on')}</span></label>
      </section>

      <section aria-labelledby="vd" className="space-y-3">
        <h2 id="vd" className="font-display text-h2 font-bold">{t('veh.drivers')}</h2>
        <p className="max-w-xl text-sm text-slate-600">{t('veh.drivers.d')}</p>
        <ul className="divide-y divide-slate-200">{drivers.map((d) => <li key={d.id} className="flex items-center justify-between py-2"><span>{d.displayName} <span className="text-sm text-slate-500">({t(`drv.${d.status}`)})</span></span><Button size="sm" variant="ghost" onClick={() => run(() => api('DELETE', `/vehicles/${id}/drivers/${d.id}`))}>{t('veh.drivers.remove')}</Button></li>)}</ul>
        <form className="flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('POST', `/vehicles/${id}/drivers`, { email }); setEmail(''); }, t('veh.drivers.invited')); }}>
          <label className="sr-only" htmlFor="drv">{t('auth.email')}</label><Input id="drv" type="email" placeholder={t('auth.email')} value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Button type="submit" variant="secondary" busy={busy}>{t('veh.drivers.invite')}</Button>
        </form>
      </section>

      <section className="border-t border-slate-200 pt-6">
        <Button variant="danger" onClick={() => { if (confirm(t('veh.remove.confirm'))) run(async () => { await api('DELETE', `/vehicles/${id}`); router.push('/app/vehicles'); }); }}>{t('veh.remove')}</Button>
      </section>
    </div>
  );
}
