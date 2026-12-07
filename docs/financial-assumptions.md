# PlatePing — financial assumptions worksheet

> **Every number in this document is an assumption, not data.** Nothing has been validated with customers, vendors or regulators. Use this as a structure for the real model; replace each input with quotes and measurements. Inputs live in code where applicable: plans in `packages/config/src/plans.ts`, cost-per-message in `.env` (`COST_*_USD`).

## 1. Infrastructure (monthly, USD, assumed)

| Stage | Assumed total | What it assumes |
|---|---|---|
| Launch (<5k vehicles) | $350 | managed PostgreSQL (HA from the Early stage), 1–3 app/worker containers, object storage, monitoring/error tracking, domain/DNS, backups |
| Early (5k–50k vehicles) | $1,200 | managed PostgreSQL (HA from the Early stage), 1–3 app/worker containers, object storage, monitoring/error tracking, domain/DNS, backups |
| Scale (50k–500k vehicles) | $6,500 | managed PostgreSQL (HA from the Early stage), 1–3 app/worker containers, object storage, monitoring/error tracking, domain/DNS, backups |

Additional one-offs not modelled: trademark & domain clearance, legal review per launch jurisdiction, penetration test, app-store developer accounts (Apple ≈ $99/yr, Google ≈ $25 once).

## 2. Notification costs (per delivered notification, assumed)

| Channel | Assumed unit cost | Basis (to be replaced by quotes) |
|---|---|---|
| Push (Expo/FCM/APNs) | $0.0000 | no per-message charge from FCM/APNs |
| Email (transactional) | $0.0004 | ≈ $0.40 per 1,000 |
| SMS | $0.045 | **highly country-specific**; MENA routes commonly cost more than US/EU; sender-ID registration can add fixed fees |

Assumed channel mix: 70% push, 20% email, 10% SMS; +15% for retries → **$0.0053 per alert**. SMS dominates cost, so the product defaults SMS **off** and requires verified phone + consent.

SMS sensitivity (cost per alert, 10% retries ignored → uses the same 1.15 factor):

| SMS price \ SMS share | 5% | 10% | 25% |
|---|---|---|---|
| $0.020 | $0.0012 | $0.0023 | $0.0058 |
| $0.045 | $0.0026 | $0.0052 | $0.0130 |
| $0.090 | $0.0052 | $0.0104 | $0.0259 |

## 3. Acquisition and conversion (assumed)

| Driver | Assumption | Note |
|---|---|---|
| Cost to acquire a registered, contact-verified vehicle | $1.50 – $4.00 | community/compound-led, referrals; paid social would be higher |
| Registration → contact verified | 70% | OTP friction |
| Contact verified → vehicle verified (where a path exists) | 35% | document/registry availability varies by country |
| Free → premium consumer | 1 – 2% | *no consumer premium price is proposed*; safety alerts stay free |
| B2B acquisition cost per site | $400 – $1,200 | sales-assisted, compound/parking operators |
| Review cost per manual verification | $0.40 | 4 min × $6/h reviewer |

## 4. B2B unit economics (from the configurable plan proposal)

| Plan | Proposed price / month | Source |
|---|---|---|
| Community | $49 | `plans.ts` — unvalidated |
| Operator | $199 | `plans.ts` — unvalidated |
| Enterprise | custom | — |

Assumed site mix 60% Community / 40% Operator → blended **$109 / site / month**.
Variable cost per site: 120 incidents × $0.0053 + $10 support = **$10.63** → contribution **$98.37 / site / month** (~90% margin before fixed costs).

Payback on B2B CAC: 4.1 – 12.2 months.

## 5. Break-even scenarios

| Scenario | Fixed monthly cost (assumed) | Paying sites to break even |
|---|---|---|
| Lean (no founder salary) | $2,500 | **25** |
| Base (one salary) | $8,500 | **86** |
| Growth (small team) | $24,500 | **249** |

Fixed cost = infrastructure ($350 launch) + tools/legal retainer/support contractor (≈$2,150) → $2,500; salaries added as shown.

## 6. What would change these numbers most

1. **SMS price and share** — a 25% SMS share at $0.09 is ≈ 5× the base per-alert cost.
2. **Verification cost** — if no registry exists, manual review dominates onboarding cost.
3. **Conversion of B2B pilots** — one compound brings hundreds of vehicles; sites are the real unit of growth.
4. **Abuse** — trust & safety headcount scales with incident volume, not revenue.

## 7. Metrics that should replace these assumptions first
Cost per delivered notification (dashboard shows it using the `COST_*` env values), resolution rate (principal metric), registration→verified conversion, abuse-report rate, B2B pilot-to-paid conversion.
