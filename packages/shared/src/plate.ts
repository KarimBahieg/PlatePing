import { getJurisdiction, type Jurisdiction } from '@plateping/config';

export type PlateResult =
  | { ok: true; normalized: string; display: string; formatId: string }
  | { ok: false; reason: 'unknown_jurisdiction' | 'empty' | 'too_long' | 'invalid_characters' | 'invalid_format' };

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

/** Characters removed everywhere: whitespace, separators, tatweel, Arabic diacritics, bidi marks. */
const STRIP = /[\s\-_.·•|\/\\,\u0640\u064B-\u065F\u0670\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

/**
 * Normalize a user-entered plate for a jurisdiction. Pure and deterministic: the same visual plate typed in
 * Arabic-Indic digits, with spaces, or in lower case produces the same key. No jurisdiction logic lives
 * elsewhere — everything comes from the Jurisdiction config.
 */
export function normalizePlate(jurisdictionOrCode: Jurisdiction | string, input: string): PlateResult {
  const j = typeof jurisdictionOrCode === 'string' ? getJurisdiction(jurisdictionOrCode) : jurisdictionOrCode;
  if (!j) return { ok: false, reason: 'unknown_jurisdiction' };
  if (typeof input !== 'string') return { ok: false, reason: 'empty' };
  if (input.length > 40) return { ok: false, reason: 'too_long' };

  let s = input.normalize('NFKC');
  s = s.replace(/[٠-٩]/g, (c) => String(ARABIC_INDIC.indexOf(c))).replace(/[۰-۹]/g, (c) => String(PERSIAN.indexOf(c)));
  s = s.replace(STRIP, '');
  if (j.stripExtra) for (const ch of j.stripExtra) s = s.split(ch).join('');
  if (!s) return { ok: false, reason: 'empty' };

  let out = '';
  for (const ch of s) {
    const mapped = j.letterMap?.[ch];
    if (mapped) out += mapped;
    else if (/^[A-Za-z0-9]$/.test(ch)) out += ch.toUpperCase();
    else return { ok: false, reason: 'invalid_characters' };
  }
  if (out.length < 2 || out.length > 10) return { ok: false, reason: out.length > 10 ? 'too_long' : 'invalid_format' };

  const fmt = j.plateFormats.find((f) => new RegExp(f.pattern).test(out));
  if (!fmt) return { ok: false, reason: 'invalid_format' };
  return { ok: true, normalized: out, display: displayPlate(out), formatId: fmt.id };
}

/** Group runs of letters and digits: "ABC1234" → "ABC 1234". */
export function displayPlate(normalized: string): string {
  return normalized.replace(/([A-Z])([0-9])/g, '$1 $2').replace(/([0-9])([A-Z])/g, '$1 $2');
}

/** Partially hide a plate for organization views: "DEMO100" → "D••••00". */
export function maskPlate(normalized: string): string {
  if (normalized.length <= 3) return '•'.repeat(normalized.length);
  return normalized[0] + '•'.repeat(normalized.length - 3) + normalized.slice(-2);
}

/** Composite vehicle identifier. A plate is only unique within its jurisdiction. */
export function vehicleKey(jurisdictionCode: string, normalized: string): string {
  return `${jurisdictionCode}:${normalized}`;
}
