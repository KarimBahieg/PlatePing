# PlatePing — go-live guide (prototype)

> Same content as the interactive page `docs/go-live.html` (open it in a browser for tick-boxes, copy buttons and your own values filled into the commands). Goal: a public, working **prototype** in simulation mode with fictional data.
> `{BASE}`, `{DB}`, `{SECRET}` are placeholders for your site URL, database URL and APP_SECRET.

## 1. Install the tools  _(10 min; needs your accounts)_

You need Node.js to run the code, Git to upload it, and three free accounts.

1. Install **Node.js 20 or newer** (nodejs.org) and **Git** (git-scm.com).
2. Create accounts: **GitHub** (github.com), **Neon** (neon.tech — the database) and **Render** (render.com — the hosting). Check each service's current free plan before relying on it.

```bash
node -v && git --version
```

**Checker — you should see:**

- [ ] `node -v` prints `v20` or higher and git prints a version.
- [ ] You can sign in to GitHub, Neon and Render.

**If it did not work:**

- **command not found**: close and reopen the terminal after installing, or re-install.

## 2. Prove it works on your computer first  _(10 min; rehearsed on my side)_

If it does not run locally it will not run online. This is also your safety net.

1. Unzip `plateping.zip`, open a terminal in the `plateping` folder.

```bash
npm install
```
```bash
npm run setup
```
```bash
npm test
```
```bash
npm run dev
```

**Checker — you should see:**

- [ ] `npm test` ends with **Tests 73 passed (73)**.
- [ ] `http://localhost:3000` shows the PlatePing home page; `/report` loads.
- [ ] Stop the server with Ctrl+C when done.

**If it did not work:**

- **Port 3000 busy**: `npm run dev -- -p 3001`.
- **npm install fails**: you are on an old Node — check step 1.

## 3. Make your two secrets  _(2 min; rehearsed on my side)_

**APP_SECRET** protects sessions and encrypts stored data. **The outbox key** keeps the simulated-message page private.

1. Run the command, copy the 64-character result into the “APP_SECRET” field above and save it in a password manager.
2. Invent a word for the outbox key (letters/numbers only) and type it in the “Outbox key” field.

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Checker — you should see:**

- [ ] You have a 64-character value saved in two places.
- [ ] **Never change APP_SECRET later** without re-seeding: stored documents and demo admin accounts are encrypted with it.

## 4. Create the database and load the demo data  _(10 min; needs your accounts)_

The live app stores everything in PostgreSQL. Neon gives you one for free.

1. In Neon: **Create project** → pick the region nearest your testers → open **Connection details** → copy the connection string that starts with `postgresql://` and paste it into “Database URL” above.
2. Now create the tables, then add the fictional demo accounts. The **same APP_SECRET** must be used here and on Render.

```bash
DATABASE_URL='{DB}' APP_SECRET='{SECRET}' SIMULATION_MODE='true' npm run db:migrate
```
PowerShell:
```powershell
$env:DATABASE_URL="{DB}"; $env:APP_SECRET="{SECRET}"; $env:SIMULATION_MODE="true"; npm run db:migrate
```
```bash
DATABASE_URL='{DB}' APP_SECRET='{SECRET}' SIMULATION_MODE='true' npm run db:seed
```
PowerShell:
```powershell
$env:DATABASE_URL="{DB}"; $env:APP_SECRET="{SECRET}"; $env:SIMULATION_MODE="true"; npm run db:seed
```

**Checker — you should see:**

- [ ] First command prints **Applied: 0001_core.sql, 0002_recovery_support.sql**.
- [ ] Second prints **Seeded fictional demo data**.
- [ ] In Neon's SQL editor: `select count(*) from users;` returns **12**.

**If it did not work:**

- **connection / SSL error**: delete `&channel_binding=require` from the end of the URL, keep `?sslmode=require`.
- **password authentication failed**: re-copy the string; if you reset the password in Neon, copy again.

## 5. Upload the code to GitHub  _(5 min; needs your accounts)_

Render builds your site straight from a GitHub repository.

1. On GitHub create a **private** repository named `plateping` (empty — no README).
2. In the project folder run the commands, replacing `YOUR-NAME`.

```bash
git init && git add -A && git commit -m "PlatePing prototype"
```
```bash
git branch -M main && git remote add origin https://github.com/YOUR-NAME/plateping.git && git push -u origin main
```
```bash
git ls-files | grep -i env
```

**Checker — you should see:**

- [ ] The repo on GitHub shows `apps`, `packages`, `render.yaml`.
- [ ] The last command prints **only** `.env.example` — **not** `.env.local` (that file must never be uploaded).

**If it did not work:**

- **Windows**: replace `grep -i env` with `findstr /i env`.
- **Permission denied**: GitHub wants a personal access token instead of a password — create one in GitHub Settings → Developer settings.

## 6. Deploy on Render  _(15 min; needs your accounts)_

This runs the web app 24/7 on a public https address. The file `render.yaml` already describes the service.

1. Render dashboard → **New → Blueprint** → connect GitHub → choose `plateping` → Apply.
2. When asked for values: `DATABASE_URL` = your Neon URL, `APP_SECRET` = the value from step 3, `BASE_URL` = `https://plateping.onrender.com` (use the real address Render shows if it differs — you can edit it afterwards under Environment, then Save).
3. `DEV_OUTBOX_KEY` is generated for you: **replace it** with your own outbox key from step 3 (Environment tab) so you know it.
4. Wait for the first build (about 3–6 minutes). Copy the service URL into “Your site URL” above.

```bash
curl {BASE}/api/health
```

**Checker — you should see:**

- [ ] Render shows **Live** with a green dot.
- [ ] The curl prints `{"ok":true}` (or open that address in a browser).
- [ ] The home page opens at your URL with an amber/violet “Simulation mode” banner.

**If it did not work:**

- **First request is slow / times out**: free services sleep when idle — wait a minute and retry.
- **Build fails**: open the log; the last red line usually names a missing environment variable.
- **ok:false or 503**: wrong DATABASE_URL — re-paste it in Environment and redeploy.
- **Page works but links point at localhost**: BASE_URL is wrong — fix and redeploy.

## 7. Run the automatic checker  _(3 min; rehearsed on my side)_

One command tests the live site: 20 pages, Arabic layout, security headers, HTTPS, login protection, anti-enumeration, the report flow, the demo accounts and secret consistency.

1. Run it from the project folder.

```bash
BASE='{BASE}' DEMO='1' EXPECT_SIM='true' npm run check:live
```
PowerShell:
```powershell
$env:BASE="{BASE}"; $env:DEMO="1"; $env:EXPECT_SIM="true"; npm run check:live
```

**Checker — you should see:**

- [ ] The last line says **46 passed, 0 warning(s), 0 failed**.
- [ ] If you see any ❌ read its message; the table below says what to do.

**If it did not work:**

- **seeded admin … HTTP 500**: the APP_SECRET on Render differs from the one you used in step 4. Set them equal, then run step 4's `db:seed` again.
- **seeded demo driver can sign in … 401**: the demo data is missing — run step 4's seed against the same database.
- **outbox OPEN (warning)**: the outbox key is not set on Render — add `DEV_OUTBOX_KEY`.
- **site reachable ❌**: the service is asleep — open the URL once, wait, rerun.
- **security header missing**: you are not on the Next.js build from this repo (a proxy stripped headers).

## 8. Walk the real journey (human check)  _(10 min; rehearsed on my side)_

The checker proves the plumbing; this proves the experience. Use a phone for at least two of these.

1. Open the site at `{BASE}` and follow the list.


**Checker — you should see:**

- [ ] `/report` → country **Demo Land** → plate `DEMO 100` → Send. You land on a status page that says “Request accepted”.
- [ ] `/dev/outbox?key=YOUR-KEY` shows the simulated alert (title “PlatePing — Vehicle alert”, no plate in the text).
- [ ] Private window → `/sign-in` as `sara@plateping.test` / `PlatePing!Demo2026` → Alerts → open → **I'm coming**.
- [ ] The first tab's status page changes to “The driver is on the way” within ~5 seconds. Press **Mark as resolved**.
- [ ] Report `DEMO 999` (not registered): you get the **identical** “accepted” page. That sameness is the privacy feature.
- [ ] Press the language button (العربية): layout flips right-to-left; the plate stays left-to-right.
- [ ] On a phone the site shows a bottom tab bar after sign-in and nothing overflows sideways.
- [ ] Sign in at `/sign-in` as `reviewer@plateping.test` with the same password; it asks for a code — add secret `JBSWY3DPEHPK3PXP` to an authenticator app and enter the code. `/admin/verification` shows two waiting claims.
- [ ] `owner@palmcourt.test` → `/business` shows the Palm Court dashboard; `/r/palm-court-demo` is its public report link.

**If it did not work:**

- **Alert never arrives in the outbox**: the report was made less than 15 minutes ago from the same browser for the same plate — use another plate/browser, or wait.
- **“Captcha required”** after 2–3 reports in an hour: press the simulation button shown (that is the anti-abuse feature working).

## 9. Share it safely with testers  _(5 min; needs your accounts)_

A public simulation site is fine for a demo as long as nobody puts real data in it.

1. Send testers: the site URL and the demo accounts (`sara@plateping.test`, password `PlatePing!Demo2026`). Do not send admin accounts unless needed.
2. Tell them: **fictional data only**; the site may be slow on the first visit; messages are simulated.
3. Keep the outbox key to yourself — it exposes sign-up codes.


**Checker — you should see:**

- [ ] A tester (not you) completed steps 8.1–8.4 on their own phone.
- [ ] You know how to reset: in Neon SQL editor run `DROP SCHEMA public CASCADE; CREATE SCHEMA public;` then repeat step 4.

## 10. Optional: your own domain and the phone app  _(20 min; needs your accounts)_

A friendly address and the mobile prototype pointed at your live site.

1. **Domain:** Render → your service → Settings → Custom Domains → follow the DNS instructions, then update `BASE_URL` to the new address and redeploy. Re-run step 7.
2. **Mobile prototype:** in `apps/mobile` run the command and scan the QR code with the Expo Go app. It is the same backend, so sign in with the demo accounts.

```bash
EXPO_PUBLIC_API_URL='{BASE}' npx expo start
```
PowerShell:
```powershell
$env:EXPO_PUBLIC_API_URL="{BASE}"; npx expo start
```

**Checker — you should see:**

- [ ] The phone app signs in as Sara and shows the same alert you handled on the web.

**If it did not work:**

- **Network request failed**: the address must be https and reachable from the phone (not localhost).

## After the prototype

Real email (Resend + domain), `SIMULATION_MODE=false`, real push/SMS, Next.js 16 upgrade, private document storage, monitoring/backups, legal review, and a first pilot site in one market. See `docs/deployment.md` and `docs/security.md`. Re-run `npm run check:live` with `EXPECT_SIM=false`.
