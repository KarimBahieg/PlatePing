import { notFound } from 'next/navigation';
import { Alert, Badge } from '@plateping/ui';
import { can } from '@plateping/shared';
import { DecisionForm } from '@/components/admin-bits';
import { requireAdminPage } from '@/lib/session';
import { getClaim } from '@/server/vehicles';
import { HttpError } from '@/server/errors';

export default async function ClaimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, session } = await requireAdminPage('verification:review', `/admin/verification/${id}`);
  let c; try { c = await getClaim(db, session, id); } catch (e) { if (e instanceof HttpError) notFound(); throw e; }
  const canEvidence = can(session.user.adminRole, 'verification:evidence');
  return (
    <>
      <h1 className="font-display text-h1 font-bold"><span className="plate-text">{c.plate}</span> <span className="text-base font-normal text-slate-500">{c.jurisdiction}</span></h1>
      <dl className="grid max-w-2xl gap-2 text-sm sm:grid-cols-[11rem_1fr]">
        <dt className="text-slate-500">Claimant</dt><dd>{c.claimant}</dd>
        <dt className="text-slate-500">Contact verification</dt><dd>{c.contactVerified ? <Badge tone="success">Contact verified (not vehicle verified)</Badge> : <Badge tone="warning">Not verified</Badge>}</dd>
        <dt className="text-slate-500">Vehicle verification</dt><dd><Badge tone={c.vehicleStatus === 'vehicle_verified' ? 'success' : 'info'}>{c.vehicleStatus.replace('_', ' ')}</Badge></dd>
        <dt className="text-slate-500">Claim</dt><dd>{c.claimType.replace('_', ' ')} via {c.method.replace('_', ' ')} · {c.status.replace('_', ' ')} · relationship: {c.relationship}</dd>
      </dl>
      {c.otherClaimants > 0 && <Alert tone="warning">{c.otherClaimants} other account(s) have registered this plate in the same jurisdiction.</Alert>}
      <section><h2 className="mb-2 font-display text-h3 font-semibold">Evidence</h2>
        {c.evidence.length === 0 ? <p className="text-slate-600">None submitted.</p> : <ul className="space-y-2">{c.evidence.map((e) => <li key={e.id} className="flex items-center gap-3 text-sm"><span>{e.kind.replace('_', ' ')} · {e.mime} · {Math.round(e.size / 1024) || 1} KB</span>{e.purged ? <Badge>purged</Badge> : canEvidence ? <a className="font-semibold text-electric underline" target="_blank" rel="noreferrer" href={`/api/v1/admin/verification/evidence/${e.id}`}>View (audited)</a> : <Badge>no access</Badge>}</li>)}</ul>}
        <p className="mt-2 text-xs text-slate-500">Every view of an evidence file is written to the audit log. Files are encrypted at rest and deleted after the retention period.</p></section>
      <section><h2 className="mb-2 font-display text-h3 font-semibold">Review history</h2>{c.reviews.length === 0 ? <p className="text-slate-600">No reviews yet.</p> : <ul className="space-y-1 text-sm">{c.reviews.map((r, i) => <li key={i}>{new Date(r.at).toLocaleString()} — {r.reviewer}: <strong>{r.action.replace('_', ' ')}</strong>{r.note ? ` — ${r.note}` : ''}</li>)}</ul>}</section>
      <section><h2 className="mb-2 font-display text-h3 font-semibold">Decision</h2>
        <DecisionForm claimId={c.id} status={c.status} otherClaimants={c.otherClaimants} labels={{ note: 'Note (shown to the claimant when requesting more information or rejecting)', replace: 'Confirm ownership transfer: replace the current verified holder of this plate if there is one', contested: 'Competing claims exist. Approving supersedes them.', start: 'Start review', approve: 'Approve — vehicle verified', requestInfo: 'Request more information', reject: 'Reject', addNote: 'Add internal note', done: 'Saved.', transfer: 'Another account holds a verified registration. Tick “confirm ownership transfer” to replace it.' }} /></section>
    </>
  );
}
