'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Field, Input, Textarea } from '@plateping/ui';
import { api, ApiError } from '@/lib/api';

/** One-click admin action → API call → refresh. Server enforces permission regardless of what the UI shows. */
export function ActionButton({ label, method = 'POST', path, body, confirmText, variant = 'secondary' }: { label: string; method?: string; path: string; body?: object; confirmText?: string; variant?: 'primary' | 'secondary' | 'danger' | 'ghost' }) {
  const router = useRouter(); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  return (
    <span className="inline-flex flex-col gap-1">
      <Button size="sm" variant={variant} busy={busy} onClick={async () => { if (confirmText && !confirm(confirmText)) return; setBusy(true); setErr(null); try { await api(method, path, body ?? {}); router.refresh(); } catch (e) { setErr(e instanceof ApiError ? e.message : 'Failed'); } finally { setBusy(false); } }}>{label}</Button>
      {err && <span role="alert" className="text-xs text-danger">{err}</span>}
    </span>
  );
}

export function DecisionForm({ claimId, status, otherClaimants, labels }: { claimId: string; status: string; otherClaimants: number; labels: Record<string, string> }) {
  const router = useRouter(); const [note, setNote] = useState(''); const [replace, setReplace] = useState(false); const [msg, setMsg] = useState<{ t: 'success' | 'danger'; s: string } | null>(null); const [busy, setBusy] = useState<string | null>(null);
  const send = async (action: string) => { setBusy(action); setMsg(null); try { await api('POST', `/admin/verification/claims/${claimId}/decision`, { action, note: note || undefined, replaceExisting: replace || undefined }); setMsg({ t: 'success', s: labels.done }); router.refresh(); } catch (e) { setMsg({ t: 'danger', s: e instanceof ApiError ? (e.code === 'plate_already_verified' ? labels.transfer : e.message) : 'Failed' }); } finally { setBusy(null); } };
  const closed = ['approved', 'rejected', 'withdrawn'].includes(status);
  return (
    <div className="max-w-xl space-y-4">
      <Field id="note" label={labels.note}>{(p) => <Textarea {...p} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-electric" checked={replace} onChange={(e) => setReplace(e.target.checked)} /><span>{labels.replace}</span></label>
      {otherClaimants > 0 && <Alert tone="warning">{labels.contested}</Alert>}
      {msg && <Alert tone={msg.t}>{msg.s}</Alert>}
      <div className="flex flex-wrap gap-2">
        {!closed && <>
          {status === 'open' && <Button variant="secondary" busy={busy === 'start_review'} onClick={() => send('start_review')}>{labels.start}</Button>}
          <Button variant="signal" busy={busy === 'approve'} onClick={() => send('approve')}>{labels.approve}</Button>
          <Button variant="secondary" busy={busy === 'request_info'} onClick={() => send('request_info')}>{labels.requestInfo}</Button>
          <Button variant="danger" busy={busy === 'reject'} onClick={() => send('reject')}>{labels.reject}</Button>
        </>}
        <Button variant="ghost" busy={busy === 'note'} disabled={!note.trim()} onClick={() => send('note')}>{labels.addNote}</Button>
      </div>
    </div>
  );
}

export function MfaEnroll({ enabled, labels }: { enabled: boolean; labels: Record<string, string> }) {
  const router = useRouter(); const [secret, setSecret] = useState<{ secret: string; uri: string } | null>(null); const [code, setCode] = useState(''); const [err, setErr] = useState<string | null>(null);
  if (enabled) return <Alert tone="success">{labels.enabled}</Alert>;
  return (
    <div className="max-w-md space-y-4">
      {!secret ? <Button onClick={async () => setSecret(await api('POST', '/me/mfa/enroll', {}))}>{labels.start}</Button> : (
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); try { await api('POST', '/me/mfa/confirm', { code }); router.push('/admin'); router.refresh(); } catch (x) { setErr(x instanceof ApiError ? x.message : 'Failed'); } }}>
          <p className="text-sm">{labels.scan}</p><code dir="ltr" className="block break-all rounded-lg bg-slate-100 p-3 text-sm">{secret.secret}</code>
          <Field id="mfa" label={labels.code} error={err}>{(p) => <Input {...p} inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />}</Field>
          <Button type="submit" disabled={code.length !== 6}>{labels.confirm}</Button>
        </form>
      )}
    </div>
  );
}
