import { AddVehicleForm } from '@/components/vehicle-forms';
import { requireUserPage } from '@/lib/session';
import { getMeta } from '@/lib/meta';
import { getT } from '@/lib/locale';

export const metadata = { title: 'Add a vehicle' };
export default async function NewVehicle() {
  await requireUserPage('/app/vehicles/new'); const { t } = await getT();
  return <div className="space-y-6"><h1 className="font-display text-h1 font-bold">{t('app.vehicles.add')}</h1><AddVehicleForm meta={await getMeta()} /></div>;
}
