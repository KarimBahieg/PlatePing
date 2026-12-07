# PlatePing — DESIGN.md (public website)

Source inputs: PlatePing brand identity board ("The Intelligent P", navy → cobalt → purple, Inter + Cairo), `docs/prd.md` (audience, tone, pages), the original brief (premium global mobility tech, restrained, accessible, Arabic/RTL from day one).
Interaction level: **L2 — fluid interaction** (scroll reveals, pointer spotlight, magnet CTA, nav state change, marquee). No WebGL, no scroll-jacking, no pinning. Stack: Next.js + Tailwind (existing), CSS variables for every colour.

## 1. Visual Theme & Atmosphere
**One line:** *a calm control room for a very human problem* — deep navy ground, a soft cobalt/purple aurora, razor-clean Inter type, and one physical object (the plate) that everything orbits.
Keywords: premium · precise · luminous · private · global · quietly playful.
Philosophy: the product's promise is *reach the person, never expose the person*. The design says it twice: **light** (aurora glow, gradients, signal pings) for connection; **redaction** (black bars, neutral answers) for privacy. Motion is always *informational* (a state advancing, a ping leaving) — never decoration for its own sake.
Sections alternate dark (hero, manifesto, bento, business, CTA) and light (privacy, journeys, FAQ) so the page has rhythm and the data-heavy parts stay readable.

## 2. Color Palette & Roles
```css
:root {
  /* brand — RGB triplets so every colour supports alpha: rgb(var(--c-ink) / .5) */
  --c-ink: 16 24 40;          /* #101828 midnight navy — ground, primary text on light */
  --c-ink-2: 24 34 51;        /* raised surface on dark */
  --c-ink-3: 31 43 64;        /* borders/hover on dark */
  --c-cobalt: 47 79 216;      /* #2F4FD8 gradient start, links on light */
  --c-cobalt-400: 109 131 242;
  --c-cobalt-300: 142 162 248;
  --c-violet: 124 58 237;     /* #7C3AED gradient end */
  --c-violet-500: 109 58 230; /* #6D3AE6 button gradient end (AA with white) */
  --c-violet-400: 167 139 250;
  --c-violet-300: 196 181 253;/* lavender — ping dot, highlights on dark */
  --c-signal: 34 197 94;      /* #22C55E resolved/complete ONLY */
  --c-cloud: 248 250 252;     /* page background (light) */
  --c-white: 255 255 255;
  --c-slate-100: 241 245 249; --c-slate-200: 226 232 240; --c-slate-300: 203 213 225;
  --c-slate-500: 100 116 139; --c-slate-600: 71 85 105; --c-slate-700: 51 65 85;
  /* semantic (functional, never gradients) */
  --c-success: 21 128 61; --c-warning: 180 83 9; --c-danger: 185 28 28; --c-info: 29 78 216;
  --c-focus: 37 99 235;       /* focus ring */
  /* gradients */
  --g-brand: linear-gradient(100deg, rgb(var(--c-cobalt)), rgb(var(--c-violet-500)));
  --g-text-dark: linear-gradient(100deg, rgb(var(--c-cobalt-300)), rgb(var(--c-violet-300)));
  --g-text-light: linear-gradient(100deg, rgb(var(--c-cobalt)), rgb(var(--c-violet)));
}
```
Roles: ink = ground & headings on light · cobalt→violet = action, emphasis, the P · lavender = the "ping" · signal = *done* · cloud = light sections · slate = secondary text (slate-600 minimum on light; slate-300 on dark).
Contrast: white on cobalt 6.3:1, on violet-500 5.4:1; slate-300 on ink 11:1; lavender on ink 9:1.

## 3. Typography Rules
```css
/* self-hosted via Fontsource (no third-party request) */
@import '@fontsource-variable/inter';   /* Latin: display + body */
@import '@fontsource-variable/cairo';   /* Arabic (and Latin fallback in mixed text) */
@import '@fontsource/b612-mono/700.css';/* plates & identifiers only */
--font-display: 'Inter Variable', 'Inter', system-ui, sans-serif;
--font-arabic: 'Cairo Variable', 'Cairo', 'Inter Variable', system-ui, sans-serif;
--font-plate: 'B612 Mono', ui-monospace, monospace;
```
| Level | Size | Weight | Line | Tracking |
|---|---|---|---|---|
| Hero H1 | clamp(2.75rem, 7.2vw, 6rem) | 800 | 0.98 | −0.035em |
| H2 | clamp(1.9rem, 4vw, 3.25rem) | 750 | 1.05 | −0.03em |
| H3 | 1.25–1.5rem | 650 | 1.25 | −0.015em |
| Body | 1rem (lead 1.125–1.25rem) | 400 | 1.65 | 0 |
| Label / eyebrow | 0.8125rem | 600 | 1.3 | +0.08em uppercase (Latin only) |
| Plate | 1.25–2.5rem | 700 | 1 | +0.16em, always `direction:ltr` |
Arabic: tracking 0, line-height +0.12, weights capped at 700, no uppercase/italic. Forbidden: Times/Arial fallbacks as primary, Space Grotesk, decorative display faces, more than 3 families.
Text decoration: hero line 3 uses a flowing brand gradient (text-dark); section H2s are solid (no gradient); one gradient word per section maximum.

## 4. Component Stylings
All states shown; every colour is a variable.
```css
/* Primary button */
.pp-btn { background: var(--g-brand); color: rgb(var(--c-white)); min-height: 52px; padding: 0 1.5rem; border-radius: 12px; font-weight: 650;
  box-shadow: 0 8px 30px -12px rgb(var(--c-violet) / .7); transition: transform .2s, filter .2s, box-shadow .2s; }
.pp-btn:hover { filter: brightness(1.1); box-shadow: 0 12px 38px -12px rgb(var(--c-violet) / .85); }
.pp-btn:active { transform: translateY(1px) scale(.99); }
.pp-btn:focus-visible { outline: 3px solid rgb(var(--c-cobalt-300)); outline-offset: 3px; }
.pp-btn:disabled { background: rgb(var(--c-slate-300)); color: rgb(var(--c-slate-500)); box-shadow: none; }
/* Ghost (on dark): 1px rgb(white/.2) border, hover bg white/.08, same focus ring */
/* Spotlight card */
.pp-card { position: relative; border: 1px solid rgb(var(--c-white) / .09); background: rgb(var(--c-white) / .04); border-radius: 22px; overflow: hidden; }
.pp-card::before { content: ''; position: absolute; inset: 0; opacity: 0; transition: opacity .25s;
  background: radial-gradient(360px circle at var(--mx) var(--my), rgb(var(--c-cobalt-300) / .22), transparent 65%); }
.pp-card:hover::before, .pp-card:focus-within::before { opacity: 1; }
.pp-card:hover { border-color: rgb(var(--c-cobalt-300) / .45); }
/* Nav: transparent over hero → solid ink glass after 12px scroll (backdrop blur ≤ 12px, header only) */
/* Plate (signature): white body, 3px ink border, gradient strip with jurisdiction code, B612 Mono letters */
/* Links: cobalt on light, cobalt-300 on dark, underline offset 4px on hover, focus ring 3px */
/* Tags/badges: pill, semantic tinted bg + text, never colour-only */
```
## 5. Layout Principles
12-col grid, container max 1200px (`px-5 sm:px-8`), section padding `clamp(4.5rem, 10vw, 8rem)`. Spacing scale 4·8·12·16·24·32·48·64·96·128. Bento uses unequal spans (2×2, 1×2, 2×1, 1×1) — never a grid of equal cards. Logical properties only (ms/me/ps/pe/text-start/border-s) so RTL mirrors for free. Max line length 62ch.

## 6. Depth & Elevation
Dark: layers are expressed by border + glow, not drop shadows: `0 0 0 1px rgb(white/.08)`, hover `0 18px 60px -20px rgb(violet/.55)`. Light: `0 1px 2px rgb(ink/.06), 0 12px 32px -16px rgb(ink/.18)`. Plate: inset highlight + `0 10px 30px -12px rgb(ink/.55)`. Header glass: `backdrop-filter: blur(12px)` max.

## 7. Animation & Interaction (L2)
Dependencies: none (CSS + IntersectionObserver + rAF). Signature moments (6 required categories):
| Category | Implementation |
|---|---|
| Text — Hero H1 | `pp-line` mask reveal per line (translateY 110%→0, 0.9s cubic-bezier(.2,.8,.2,1), 120ms stagger) + flowing gradient on line 3 (`background-position` loop) |
| Text — Section H2 | per-word rise on scroll (`WordsReveal`, 45ms stagger) |
| Text — Label | `ScrambleLabel`: characters resolve left→right over 700ms on first view (Latin only; aria-label holds real text) |
| Animation — element | `Magnet` CTA (pull ≤ 10px toward pointer, rAF-throttled, hover:hover only) + sonar **ping** ripple on click of any `[data-ping]` and on the logo mark |
| Component — interactive | Bento `SpotlightCard`s (pointer-tracked light via `--mx/--my`, rAF-throttled) and the live **PingStage** demo |
| Background — atmosphere | CSS **Aurora**: three radial-gradient layers drifting by `transform` (no `filter: blur`), plus a faint grid |
Wow moments: **(1) Hero** aurora + masked headline + live stage with sonar rings · **(2) First scroll** manifesto marquee (huge type, CSS translateX) with count-up facts · **(3) Bento** unequal spotlight cards · **Clever detail:** the "what a reporter sees about you" panel is a profile where every personal field is a black bar — hover/focus a bar and it says *"never shown"*; and clicking the logo sends a sonar ping; the footer says *"You made it to the bottom. Nobody is blocked in here."*
```css
@media (prefers-reduced-motion: reduce) { .pp-aurora *, .pp-line > span, .pp-flow, .pp-marquee__track, .pp-ripple { animation: none !important; }
  .pp-reveal { opacity: 1 !important; transform: none !important; } }
```
Performance: no `filter: blur` on moving elements; no WebGL; pointermove rAF-throttled; marquee/aurora are compositor-only transforms; `backdrop-filter` header only; effects pause (`animation-play-state`) when off-screen via IntersectionObserver for the aurora.

## 8. Do's and Don'ts
Do:
1. Let the plate be the hero object; repeat it (hero, forms, lists).
2. Use gradient only on: P mark, primary button, plate strip, one word per section, hero ground.
3. Pair every claim with its limit ("only registered, eligible vehicles can receive alerts").
4. Keep sections alternating dark/light for rhythm; keep tables/forms on light.
5. Give every interactive element hover, active, focus-visible and disabled states.
6. Show *real product states* in visuals (ladder, redaction, relay) rather than stock imagery.
7. Test every layout in Arabic; plates, numbers and URLs stay LTR inside RTL text.
Don't:
1. No stock photos of cars, no cartoon vehicles, no mascots.
2. No "tracking / locate / find the owner" language or imagery (map pins, radar sweeps of people).
3. No `filter: blur` on moving elements, no WebGL, no scroll-hijacking, no autoplay video.
4. No more than one gradient word per heading; no gradient body text.
5. No invented statistics or customer logos — facts about the product only.
6. No green except for resolved/complete states; no red/amber as decoration.
7. No hard-coded hex in components — variables only.
8. Don't hide meaning in motion: every animated state also exists as text.

## 9. Responsive Behavior
Breakpoints: 640 (sm), 768 (md), 1024 (lg), 1280 (xl). Mobile-first. ≤ 640: single column, hero stage below copy, bento stacks (spans collapse to 1), marquee slows 35%, nav → `<details>` menu with 44px rows, magnet/spotlight disabled (no hover). Touch targets ≥ 44×44. No horizontal overflow at 320px (tables/code scroll inside containers). RTL: mirrored layout via logical properties; marquee direction flips; arrows mirrored with `rtl:rotate-180`; the logo is never mirrored. `viewport-fit=cover` with safe-area padding.
