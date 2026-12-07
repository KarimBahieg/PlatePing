'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Field, Input, Select } from '@plateping/ui';
import { api, ApiError } from '@/lib/api';

function useRun() {
  const router = useRouter(); const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setBusy(true); setMsg(null); try { await fn(); if (ok) setMsg({ tone: 'success', text: ok }); router.refresh(); } catch (e) { setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : 'Failed' }); } finally { setBusy(false); } };
  return { run, msg, busy, router };
}

export function CreateOrgForm() {
  const { run, msg, busy, router } = useRun(); const [name, setName] = useState(''); const [type, setType] = useState('compound');
  return (
    <form className="flex max-w-xl flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const o = await api<{ id: string }>('POST', '/orgs', { name, type }); router.push(`/business/${o.id}`); }); }}>
      <Field id="on" label="Organization name">{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />}</Field>
      <Field id="ot" label="Type">{(p) => <Select {...p} value={type} onChange={(e) => setType(e.target.value)}>{['compound', 'parking', 'mall', 'office', 'fleet', 'property_manager'].map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}</Select>}</Field>
      <Button type="submit" busy={busy}>Create organization</Button>{msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </form>
  );
}

export function FleetPanel({ orgId, fleet, jurisdictions, canManage }: { orgId: string; fleet: Array<{ id: string; plate: string; jurisdiction: string; nickname: string | null; verificationStatus: string }>; jurisdictions: Array<{ code: string; name: string }>; canManage: boolean }) {
  const { run, msg, busy } = useRun(); const [j, setJ] = useState(jurisdictions[0]?.code ?? 'ZZ'); const [plate, setPlate] = useState(''); const [nick, setNick] = useState('');
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">{fleet.map((v) => <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-3"><span><span className="plate-text font-bold">{v.plate}</span> <span className="text-sm text-slate-500">{v.jurisdiction} {v.nickname ?? ''} · {v.verificationStatus.replace('_', ' ')}</span></span>{canManage && <Button size="sm" variant="ghost" onClick={() => run(() => api('DELETE', `/orgs/${orgId}/vehicles/${v.id}`))}>Remove</Button>}</li>)}{fleet.length === 0 && <li className="px-4 py-6 text-slate-500">No fleet vehicles yet.</li>}</ul>
      {canManage && <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('POST', `/orgs/${orgId}/vehicles`, { jurisdiction: j, plate, nickname: nick || undefined }); setPlate(''); setNick(''); }, 'Added'); }}>
        <Field id="fj" label="Jurisdiction">{(p) => <Select {...p} value={j} onChange={(e) => setJ(e.target.value)}>{jurisdictions.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</Select>}</Field>
        <Field id="fp" label="Plate">{(p) => <Input {...p} dir="ltr" value={plate} onChange={(e) => setPlate(e.target.value)} required />}</Field>
        <Field id="fn" label="Label">{(p) => <Input {...p} value={nick} onChange={(e) => setNick(e.target.value)} />}</Field>
        <Button type="submit" busy={busy}>Add vehicle</Button></form>}
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <p className="text-sm text-slate-500">Fleet vehicles alert your operators. An organization is never assumed to own a vehicle just because it is parked on its premises.</p>
    </div>
  );
}

export function TeamPanel({ orgId, members }: { orgId: string; members: Array<{ id: string; role: string; displayName: string; email: string | null }> }) {
  const { run, msg, busy } = useRun(); const [email, setEmail] = useState(''); const [role, setRole] = useState('operator');
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">{members.map((m) => <li key={m.id} className="flex items-center justify-between px-4 py-3"><span>{m.displayName} <span className="text-sm text-slate-500">· {m.role}</span></span>{m.role !== 'owner' && <Button size="sm" variant="ghost" onClick={() => run(() => api('DELETE', `/orgs/${orgId}/members/${m.id}`))}>Remove</Button>}</li>)}</ul>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('POST', `/orgs/${orgId}/members`, { email, role }); setEmail(''); }, 'If that person has a PlatePing account, they were added.'); }}>
        <Field id="me" label="Email of an existing PlatePing user">{(p) => <Input {...p} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />}</Field>
        <Field id="mr" label="Role">{(p) => <Select {...p} value={role} onChange={(e) => setRole(e.target.value)}><option value="admin">Admin</option><option value="operator">Operator</option><option value="viewer">Viewer</option></Select>}</Field>
        <Button type="submit" busy={busy}>Add member</Button></form>{msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </div>
  );
}

export function PolicyPanel({ orgId, policy, categories }: { orgId: string; policy: { allowedCategories: string[]; dailyCapPerPlate: number; showMaskedPlates: boolean }; categories: Array<{ code: string; label: string }> }) {
  const { run, msg, busy } = useRun(); const [p, setP] = useState(policy);
  const toggle = (c: string) => setP({ ...p, allowedCategories: p.allowedCategories.includes(c) ? p.allowedCategories.filter((x) => x !== c) : [...p.allowedCategories, c] });
  return (
    <form className="max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => api('PUT', `/orgs/${orgId}/policy`, p), 'Policy saved'); }}>
      <fieldset className="space-y-2"><legend className="font-medium">Reasons accepted on your premises link</legend>{categories.map((c) => <label key={c.code} className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-electric" checked={p.allowedCategories.includes(c.code)} onChange={() => toggle(c.code)} />{c.label}</label>)}</fieldset>
      <Field id="cap" label="Alerts per plate per 24 hours" hint="Protects any single driver from repeat notifications.">{(x) => <Input {...x} type="number" min={1} max={20} value={p.dailyCapPerPlate} onChange={(e) => setP({ ...p, dailyCapPerPlate: Number(e.target.value) })} />}</Field>
      <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-electric" checked={p.showMaskedPlates} onChange={(e) => setP({ ...p, showMaskedPlates: e.target.checked })} />Show partially masked plates in the incident list (privacy control)</label>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}<Button type="submit" busy={busy} disabled={p.allowedCategories.length === 0}>Save policy</Button>
    </form>
  );
}

export function PlanPanel({ orgId, current, plans, simulation }: { orgId: string; current: string; plans: Array<{ code: string; name: string; priceMonthly: number | null; currency: string; entitlements: Record<string, unknown> }>; simulation: boolean }) {
  const { run, msg, busy } = useRun();
  return (
    <div className="space-y-4">
      <Alert tone="warning" title="Configurable proposal — not validated pricing">Plans and prices are configuration (<code>packages/config/src/plans.ts</code>). No payment provider is connected{simulation ? '; in simulation mode switching plans just records the choice.' : '.'}</Alert>
      <div className="grid gap-px overflow-hidden rounded-xl bg-slate-200 sm:grid-cols-4">{plans.map((p) => <div key={p.code} className="bg-white p-4"><p className="font-display text-lg font-bold">{p.name}</p><p className="text-sm text-slate-600">{p.priceMonthly == null ? 'Custom' : p.priceMonthly === 0 ? 'Free' : `${(p.priceMonthly / 100).toFixed(0)} ${p.currency}/mo (proposal)`}</p><p className="mt-2 text-xs text-slate-500">{String(p.entitlements.seats)} seats · {String(p.entitlements.fleetVehicles)} fleet vehicles · {String(p.entitlements.incidentsPerMonth)} incidents/mo</p><div className="mt-3">{p.code === current ? <span className="text-sm font-semibold text-success">Current plan</span> : <Button size="sm" variant="secondary" busy={busy} onClick={() => run(() => api('POST', `/orgs/${orgId}/plan`, { planCode: p.code }), 'Plan recorded')}>Select</Button>}</div></div>)}</div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </div>
  );
}
