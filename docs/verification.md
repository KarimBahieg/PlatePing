# Vehicle verification

Contact verification (the *person*) and vehicle verification (the *plate↔person link*) are separate. A confirmed phone/email never makes a vehicle "verified".

## States (`packages/shared/src/verification.ts`)
`unverified → contact_verified → evidence_submitted → under_review → vehicle_verified`, plus `rejected`, `suspended`, `expired`. Illegal transitions throw; the matrix is unit-tested.

## Methods (per jurisdiction in `packages/config`)
1. **Registry provider** — `RegistryProvider` interface (`server/registry-providers.ts`). Disabled unless a provider is named in the jurisdiction config *and* configured. The only shipped provider is `simulated` (fictional plates `DEMO100/200/300` in `ZZ`, simulation mode only). **No real registry integration exists or is implied.** A real adapter must confirm a *claim* ("is X the registered keeper of plate Y?") under a lawful basis and contract; it must not return personal data.
2. **Document** — PDF/JPEG/PNG/WebP ≤ 5 MB, content-sniffed, encrypted, private; retention clock starts at decision (default 30 days, per jurisdiction); every admin read audited. *Prefer an identity/document-verification vendor that returns a pass/fail claim over storing documents — wire it as a new method.*
3. **Manual review** — queue with approve / reject / request info / notes; reviewer ≠ claimant; reviewer sees name + "contact verified" badge, never contact details.
4. **Authorized driver** — for leased/company/rental/family vehicles (`relationship` ≠ owner): claim type `authorized_driver` with authorization evidence. Owners can additionally invite **authorized drivers** (existing accounts, must accept) who receive alerts.

## Exclusivity, transfers, expiry
- DB: unique *verified* registration per `(jurisdiction, plate)`; unique `(user, jurisdiction, plate)`.
- Several **unverified** claimants may coexist; while contested **no alerts are delivered** (`suppress_reason=contested`).
- A verified claim supersedes other unverified claims on that plate.
- Approving over an existing verified holder requires an explicit `replaceExisting` (ownership transfer); the previous holder becomes `expired`; both are audited.
- Verification expires after 365 days (job moves `vehicle_verified → expired`); removing a vehicle deletes its evidence immediately.

## Limited-verification mode
Where no approved source exists (`limitedVerification.enabled`), contact-verified vehicles can receive alerts **with restrictions**: lower daily cap, no free-text from reporters, UI labels on both sides ("Limited verification"). Jurisdictions with it disabled (GB, DE, US states in the config) receive nothing until the vehicle is verified.
