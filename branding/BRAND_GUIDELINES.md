# PlatePing brand guidelines

*Design language follows the PlatePing brand identity board ("The Intelligent P", navy → cobalt → purple, Inter + Cairo). Working name. Treat "PlatePing" as provisional until trademark and domain checks are complete.*

## 1. Brand story
Every driver has been on one side of the same small problem: a car that is in the way, and no way to reach whoever left it. The usual fixes — stickers, QR codes, a note under the wiper — need the owner to prepare ahead and the reporter to get lucky. PlatePing flips it: the plate is already on the car. Enter it, send a ping, resolve the issue — and nobody has to learn anything about anybody.

**Mission.** Make contacting the person responsible for a vehicle simple, fast, private and globally accessible.
**Tagline.** *Your car. Connected.* (alt: *One plate. One notification. One less problem.*)
**Positioning.** The privacy-first way to reach the person behind a registered vehicle — premium mobility-tech clarity, not a gadget, not surveillance.

## 2. Audience
| Who | Needs | Tone toward them |
|---|---|---|
| Blocked-in reporter, often irritated, on a phone, in a hurry | Fast, zero-friction, honest status | Calm, short, no jargon |
| Registered driver | Reachability without exposure, control over noise | Reassuring, respectful |
| Compound / parking / fleet operators | Fewer radio calls, measurable resolution, privacy compliance | Professional, specific |
| Trust & safety, support | Clarity and audit-ability | Neutral, precise |

## 3. Voice
Reliable · modern · practical · secure · international · friendly without being childish · premium without feeling exclusive.
- **Say only what we know.** "Sent" ≠ "delivered" ≠ "acknowledged". Never promise delivery.
- **Short sentences, active voice, concrete verbs.** "Send a notification", not "initiate a communication".
- **Never blame the person in the way.** Reporters are asked to be brief and polite; templates never accuse.
- **No fear marketing, no surveillance language** (no "track", "find", "locate", "owner lookup").
- Arabic copy is written natively, not translated word-for-word; keep register neutral (Modern Standard with plain vocabulary).

## 4. Logo — "The Intelligent P"
Selected from the three directions on the brand identity board (A: Connected Plate, B: Intelligent P, C: Global Signal). Direction B is rebuilt here as production vectors; the generated board image itself is **not** used as an asset.

The mark is a bold geometric **P** whose counter is a **forward arrow** (motion and signal — the notification leaving one person and reaching another), with a small **ping dot** at the foot of the bowl (the acknowledgement coming back). It uses the navy → cobalt → purple gradient on the glyph and a soft lavender dot.

| File (`branding/logo/`) | Use |
|---|---|
| `plateping-logo-primary.svg` / `-dark` / `-mono` | Stacked lockup (symbol over wordmark) |
| `plateping-logo-horizontal.svg` / `-dark` / `-mono` | Header and document lockup (symbol + wordmark; wordmark outlined from Inter Bold) |
| `plateping-mark.svg` / `-dark` / `-mono` / `-mono-white` | Standalone symbol |
| `plateping-app-icon.svg`, `-foreground.svg` | iOS/Android icons: deep-navy ground with cobalt/purple glow |
| `plateping-favicon.svg`, `plateping-social-avatar.svg` | Browser tab, social profile |
PNG exports in `branding/icons/`; everything regenerates with `npm run brand:build`.

**Wordmark:** "Plate" in navy (white on dark) + "Ping" in the cobalt→purple gradient (lavender gradient on dark). Inter Bold, tracking −2%. In Arabic UI the Latin wordmark is kept as is.
**Variants shown on the board:** primary horizontal, stacked, standalone symbol, standalone wordmark (use the gradient "Ping" only on the horizontal/stacked lockups), black on white (`-mono`), white on midnight (`-mono-white`), monochrome, small-size optimization (below 28 px use `plateping-favicon.svg`, which drops nothing but adds a navy tile for contrast).
**Clear space:** the width of the ping dot on all sides. **Minimum size:** symbol 16 px, horizontal lockup 96 px wide.

### Incorrect usage
Do not: recolour the gradient · place the light logo on dark or mid-tone grounds · stretch, rotate, outline or add shadows · replace the arrow with a different glyph · detach the dot · typeset the wordmark in another font · mirror the mark in RTL layouts · use the gradient wordmark at sizes where the purple end falls below 3:1 against its ground.

## 5. Colour
| Token | Hex | Role |
|---|---|---|
| Midnight navy | `#101828` | Brand ground, primary text on light |
| Cobalt | `#2F4FD8` | Gradient start, links on light, primary action start |
| Purple | `#7C3AED` (UI gradient end `#6D3AE6`) | Gradient end, accent |
| White glow / lavender | `#C4B5FD` → `#FFFFFF` | Ping dot, highlights on dark |
| Cloud white | `#F8FAFC` | Page background |
| Slate 50–900 | `#F8FAFC … #0F172A` | Neutrals, borders, secondary text (slate-600 minimum on white) |
| Electric blue | `#2563EB` | Focus ring and plain links where a gradient is unsuitable |
| Signal green | `#22C55E` | **Resolved/complete states only** |
**Gradient:** `linear-gradient(100deg, #2F4FD8, #6D3AE6)` for primary buttons and the plate strip; the hero ground is `#101828` with a purple glow top-right and a cobalt glow bottom-left (`.hero-glow`). Use gradients on: logo, primary actions, hero and splash grounds, plate strip. Everything else stays flat.
**Semantic colours stay functional, not gradient:** success `#15803D`/`#DCFCE7`, warning `#B45309`/`#FEF3C7`, error `#B91C1C`/`#FEE2E2`, info `#1D4ED8`/`#E0E7FF`, disabled `#94A3B8`/`#F1F5F9`. (The board's semantic swatches are gradient chips that do not communicate status, so they were not adopted.)
*Note:* the hex labels printed on the board are garbled; values above were taken from the swatches themselves and the original brief. White on `#2F4FD8` is 6.3:1 and on `#6D3AE6` 5.4:1 (AA).

## 6. Typography
| Role | Typeface | Notes |
|---|---|---|
| Latin — display, headings, body, UI | **Inter** (variable, 400–800) | Per the board's "primary brand font"; −2% tracking on headings |
| Arabic — all roles | **Cairo** (variable, 400–800) | Per the board's "complementary interface font (Arabic)"; Cairo also covers Latin glyphs for mixed text; tracking 0 |
| Plates & identifiers | **B612 Mono** 700, letter-spaced | Kept from the original system for plate legibility; always `direction: ltr` |
Open-licence (SIL OFL), self-hosted via Fontsource — no third-party font requests.
Scale: display `clamp(2.5–4.75rem)/1.02` · h1 `clamp(2–3.25rem)/1.08` · h2 `clamp(1.5–2.125rem)/1.15` · h3 `1.25rem` · body `1rem/1.6` · label `0.875rem/500` · caption `0.8125rem`.

## 7. Spacing, shape, motion
4 px base grid (4·8·12·16·24·32·48·64·96). Controls radius 10 px; panels 14–20 px; the **plate object** (`PlateBadge`/`PlateField`) uses a 2–3 px midnight border, a gradient left strip with the jurisdiction code, and monospaced letters — it is the product's signature element and appears in the hero, the report form and lists. Layouts prefer hairline-separated lists and two-column editorial structure over stacked card grids. Motion is short (≤ 350 ms), purposeful (status progress) and fully disabled by `prefers-reduced-motion`.

## 8. Iconography, photography, illustration
- Icons: 1.75–2 px stroke, rounded caps, same optical weight as the mark's arcs; no filled pictograms of cars.
- Photography: real parking and street situations, people shown calmly resolving (not confrontation), no number plates legible, no identifiable faces without release. Avoid hero stock imagery of gleaming cars.
- Illustration: flat, single-weight line, palette-limited; the plate and the arc motif are the only recurring graphic devices. No cartoon cars or mascots.

## 9. UI components (`packages/ui`)
`Button` (primary = brand gradient, secondary/ghost/danger/signal, 44 px min target) · `Field` (label, hint and error wired with `aria-describedby`) · `Input/Select/Textarea` · `PlateField` & `PlateBadge` · `Badge` (tone) · `Alert` (`role=alert` for errors) · `Container`. App-level: `DataTable`, verification badge (contact vs vehicle verification are always different wording and tone), status ladder.

## 10. Accessibility
WCAG 2.2 AA target: text contrast ≥ 4.5:1 (large 3:1), 44 px touch targets, visible focus on every interactive element, labels on every field, errors announced (`role=alert`), live regions for status changes, skip link, semantic headings, keyboard-operable menus (native `<details>`), `lang`/`dir` set on `<html>`, reduced-motion respected, no information conveyed by colour alone (badges carry text). *Automated contrast/axe checks and assistive-technology testing have not been run — see docs/limitations.md.*

## 11. Arabic and RTL
- `<html lang="ar" dir="rtl">`; layout uses logical utilities only (`ms-`, `pe-`, `text-start`, `border-s`…) — a test fails the build if physical `ml-/pr-/left-/text-left` slip in.
- **Plates, numbers in codes, e-mail, phone and URLs stay LTR** inside RTL text (`unicode-bidi: isolate`).
- Directional icons (arrows, progress) must be mirrored; the brand mark is **never** mirrored.
- Arabic uses Cairo; no italics, no letter-spacing, line-height +0.1.
- Dates and numbers use `ar-EG` formatting (Arabic-Indic digits are acceptable in UI copy, plates normalize both digit systems).

## 12. Examples of correct application
- **Header (web):** horizontal lockup on cloud white; on the home hero, app shell and business/admin consoles, dark lockup on the midnight glow ground.
- **Alert notification:** title "PlatePing — Vehicle alert", no plate, name or location in the lock-screen body.
- **Premises sign:** primary logo (mono for one-colour print) + "Blocked in? Scan nothing — open plateping… and enter the plate." with the premises URL set in B612 Mono.
- **Status copy:** "Request accepted" · "The driver has seen your request" · "On the way — about 4 min" · "Resolved" (never "Delivered" to a reporter).
