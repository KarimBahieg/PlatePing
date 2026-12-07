import { handle } from '@/server/router';
export interface Meta {
  simulationMode: boolean;
  jurisdictions: Array<{ code: string; country: string; name: string; nameAr: string; regions: Array<{ code: string; name: string; nameAr?: string }>; example: string; limitedVerification: boolean; verificationMethods: string[]; defaultLocale: 'en' | 'ar' }>;
  categories: Array<{ code: string; severity: string; nameKey: string }>;
}
export async function getMeta(): Promise<Meta> {
  const r = await handle(new Request('http://localhost/api/v1/meta'));
  return (await r.json()).data;
}
