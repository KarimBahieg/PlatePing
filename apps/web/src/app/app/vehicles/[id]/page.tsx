import { notFound } from 'next/navigation';
import { PlateBadge } from '@plateping/ui';
import { getJurisdiction } from '@plateping/config';
import { VerificationBadge } from '@/components/app-bits';
import { VehiclePanel } from '@/components/vehicle-forms';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';
import { listVehicles, listDrivers, myClaimState } from '@/server/vehicles';
import { PrefsForm } from '@/components/prefs-form';
import { getPreferences } from '@/server/prefs';

export default async function VehicleDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, session } = await requireUserPage(`/app/vehicles/${id}`); const { t } = await getT();
  const v = (await listVehicles(db, session)).find((x) => x.id === id);
  if (!v) notFound();
  const j = getJurisdiction(v.jurisdiction)!;
  const [claim, drivers, prefs] = await Promise.all([myClaimState(db, session, id), listDrivers(db, session, id), getPreferences(db, session, id)]);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-4"><PlateBadge plate={v.plate} code={v.jurisdiction.split('-')[0]} size="lg" /><VerificationBadge status={v.verificationStatus} t={t} /></div>
      <VehiclePanel id={id} status={v.verificationStatus} methods={j.verificationMethods.filter((m) => m !== 'registry' || j.registryProvider)} relationship={v.relationship} claim={claim ? { status: claim.status, note: claim.note } : null} notifyEnabled={v.notifyEnabled} drivers={drivers} />
      <section className="space-y-3 border-t border-slate-200 pt-8"><h2 className="font-display text-h2 font-bold">{t('settings.vehicle')}</h2><p className="text-sm text-slate-600">{prefs.inherited ? t('settings.inherited') : t('settings.custom')}</p><PrefsForm initial={prefs} vehicleId={id} emailOk={session.user.emailVerified} phoneOk={session.user.phoneVerified} /></section>
    </div>
  );
}
