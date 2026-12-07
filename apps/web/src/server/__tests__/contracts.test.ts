import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { DICTIONARIES, translate } from '@plateping/shared';
import { INCIDENT_CATEGORIES } from '@plateping/config';
import { ROUTES } from '../router';
import { buildOpenApi } from '../../../../../scripts/gen_openapi';

const ROOT = path.resolve(__dirname, '../../../../..');
const walk = (d: string, out: string[] = []): string[] => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (f === 'node_modules' || f === '.next' || f === '__tests__') continue; statSync(p).isDirectory() ? walk(p, out) : /\.(tsx?|ts)$/.test(f) && out.push(p); } return out; };
const webSrc = walk(path.join(ROOT, 'apps/web/src'));
const read = (f: string) => readFileSync(f, 'utf8');

describe('API documentation', () => {
  it('docs/openapi.yaml lists every route in the router (no undocumented endpoints)', () => {
    expect(readFileSync(path.join(ROOT, 'docs/openapi.yaml'), 'utf8')).toBe(buildOpenApi());
    expect(ROUTES.length).toBeGreaterThan(60);
  });
  it('every non-public route declares an auth mode and public routes never require a session', () => {
    for (const r of ROUTES) expect(['none', 'user', 'admin', 'org']).toContain(r.auth ?? 'none');
    const publicPaths = ROUTES.filter((r) => (r.auth ?? 'none') === 'none').map((r) => `${r.method} ${r.path}`);
    expect(publicPaths).not.toContain('GET /me');
  });
});

describe('localization', () => {
  const used = new Set<string>();
  for (const f of webSrc.filter((f) => f.endsWith('.tsx'))) for (const m of read(f).matchAll(/\bt\(\s*'([A-Za-z0-9_.]+)'/g)) used.add(m[1]);
  for (const c of ['cat', 'ver', 'istatus', 'status', 'reply', 'abuse', 'rel', 'method', 'ch', 'drv']) void c;
  it('every translation key used in the UI exists in English', () => { expect([...used].filter((k) => !(k in DICTIONARIES.en))).toEqual([]); });
  it('Arabic has every English key (no silent fallbacks)', () => { expect(Object.keys(DICTIONARIES.en).filter((k) => !(k in DICTIONARIES.ar))).toEqual([]); });
  it('interpolation placeholders match across languages', () => {
    const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
    for (const k of Object.keys(DICTIONARIES.en)) expect(ph(DICTIONARIES.ar[k]), k).toBe(ph(DICTIONARIES.en[k]));
  });
  it('all incident categories and verification states are translated', () => {
    for (const c of INCIDENT_CATEGORIES) expect(translate('ar', c.nameKey)).not.toBe(c.nameKey);
    for (const s of ['unverified', 'contact_verified', 'evidence_submitted', 'under_review', 'vehicle_verified', 'rejected', 'suspended', 'expired']) { expect(DICTIONARIES.en[`ver.${s}`]).toBeTruthy(); expect(DICTIONARIES.en[`ver.${s}.d`]).toBeTruthy(); }
  });
  it('contact-verified copy never claims vehicle ownership', () => { expect(DICTIONARIES.en['ver.contact_verified.d']).toMatch(/does NOT confirm/i); });
});

describe('design system (DESIGN.md)', () => {
  const HEX = /(?<![\w&/-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![\w-])/g;
  const files = [
    ...walk(path.join(ROOT, 'apps/web/src/app/(site)')), ...walk(path.join(ROOT, 'apps/web/src/components')).filter((f) => !f.endsWith('logo.tsx')),
    path.join(ROOT, 'apps/web/src/app/globals.css'), path.join(ROOT, 'apps/web/tailwind.config.ts'), path.join(ROOT, 'packages/ui/src/index.tsx'),
  ].filter((f) => /\.(tsx|css|ts)$/.test(f));
  it('website code references colours only through CSS variables (no hard-coded hex)', () => {
    const bad: string[] = [];
    for (const f of files) { const m = read(f).replace(/href="#[^"]*"|id="#?[^"]*"|`#[^`]*`/g, '').match(HEX); if (m) bad.push(`${path.relative(ROOT, f)}: ${[...new Set(m)].join(', ')}`); }
    expect(bad).toEqual([]);
  });
  it('declares the token set and reduced-motion fallbacks for every signature effect', () => {
    const css = read(path.join(ROOT, 'apps/web/src/app/globals.css'));
    for (const v of ['--c-ink', '--c-cobalt', '--c-violet', '--c-signal', '--c-cloud', '--g-brand']) expect(css).toContain(v);
    const rm = css.slice(css.indexOf('prefers-reduced-motion: reduce', css.indexOf('Website system')));
    for (const cls of ['.pp-aurora i', '.pp-line', '.pp-flow', '.pp-marquee__track', '.pp-ripple', '.pp-reveal', '.pp-word']) expect(rm).toContain(cls);
  });
  it('avoids the performance anti-patterns the design forbids', () => {
    const css = read(path.join(ROOT, 'apps/web/src/app/globals.css'));
    expect(css.match(/(?<!backdrop-)filter:\s*blur/g)).toBeNull(); // no blur filters on animated elements
    const blurs = [...css.matchAll(/backdrop-filter:\s*blur\((\d+)px\)/g)].map((m) => Number(m[1])); expect(Math.max(0, ...blurs)).toBeLessThanOrEqual(14);
    for (const f of walk(path.join(ROOT, 'apps/web/src'))) expect(read(f), f).not.toMatch(/from 'three'|from 'gsap'|from '@studio-freight\/lenis'/);
  });
});

describe('RTL readiness', () => {
  it('UI source uses logical (start/end) utilities rather than physical left/right', () => {
    const offenders: string[] = [];
    const bad = /(?<![\w-])(ml|mr|pl|pr)-(\d|\[|px)|(?<![\w-])text-(left|right)\b|(?<![\w:-])(left|right)-(\d|\[|0)|border-(l|r)(?![\w])|rounded-(l|r)-|(?<![\w-])float-(left|right)/g;
    for (const f of [...webSrc, ...walk(path.join(ROOT, 'packages/ui/src'))].filter((f) => f.endsWith('.tsx'))) {
      const m = read(f).match(bad); if (m) offenders.push(`${path.relative(ROOT, f)}: ${[...new Set(m)].join(', ')}`);
    }
    expect(offenders).toEqual([]);
  });
  it('renders Arabic copy and plate text direction correctly in the interactive demo', async () => {
    const { LocaleProvider } = await import('../../components/locale-provider');
    const { DemoWidget } = await import('../../components/demo-widget');
    const html = renderToString(createElement(LocaleProvider, { locale: 'ar', children: createElement(DemoWidget) }));
    expect(html).toContain('جرّب الآن');
    expect(html).toMatch(/dir="ltr"[^>]*>.*DEMO/s); // plate field stays LTR inside an RTL page
    expect(html).not.toContain('Try it');
  });
  it('declares RTL on the document element for Arabic and sets a responsive viewport', () => {
    const layout = read(path.join(ROOT, 'apps/web/src/app/layout.tsx'));
    expect(layout).toMatch(/dir=\{dir\}/); expect(layout).toMatch(/width: 'device-width'/);
    expect(read(path.join(ROOT, 'packages/shared/src/i18n.ts'))).toMatch(/RTL_LOCALES.*'ar'/);
  });
  it('supports reduced motion and visible focus in global styles', () => {
    const css = read(path.join(ROOT, 'apps/web/src/app/globals.css'));
    expect(css).toMatch(/prefers-reduced-motion: reduce/); expect(css).toMatch(/:focus-visible/);
  });
});
