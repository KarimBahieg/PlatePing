# How to run PlatePing

You need **Node.js 20 or newer** (https://nodejs.org). Nothing else — no database server, no paid accounts.

## 1. Web app (website + driver app + admin + business)
```bash
unzip plateping.zip && cd plateping
npm install            # ~1 minute
npm run setup          # creates .env.local, the database and fictional demo data
npm run dev            # open http://localhost:3000
```
It runs in **simulation mode**: no email/SMS/push is really sent; the messages that *would* be sent appear at http://localhost:3000/dev/outbox.

### Try the main journey (5 minutes)
1. Open **http://localhost:3000/report** → country *Demo Land* → plate `DEMO 100` → reason → *Send notification*. You land on the request status page (keep it open).
2. Open **/dev/outbox** → see the simulated alert (no plate or name in it).
3. In a private window sign in at **/sign-in** as `sara@plateping.test` / `PlatePing!Demo2026` → *Alerts* → open it → *I'm coming* (or an estimate) → send a chat message.
4. Back on the status page (updates every 5 s): "The driver is on the way", then press *Mark as resolved*.
5. Register your own driver: **/sign-up** (the 6-digit code is shown in /dev/outbox), add a vehicle, start verification.

### Other demo accounts (password for all: `PlatePing!Demo2026`)
| Account | What it shows |
|---|---|
| `sara@plateping.test` | verified driver, plate `DEMO 100` |
| `omar@plateping.test` | limited-verification vehicle `DEMO 200` |
| `owner@palmcourt.test` | business owner; premises link `/r/palm-court-demo` |
| `reviewer@`, `safety@`, `support@`, `analyst@`, `admin@plateping.test` | admin roles — they also need an authenticator code: add secret `JBSWY3DPEHPK3PXP` to Google Authenticator/1Password (dev only) and enter the 6-digit code at sign-in |

### Useful commands
```bash
npm test               # 73 automated tests
npm run e2e            # live end-to-end journey + link crawl (needs `npm run build && npm start -- -p 3100` and BASE=http://localhost:3100)
npm run db:reset       # wipe and re-seed the local database
npm run build && npm start   # production build
```

## 2. Mobile app (Expo)
```bash
cd apps/mobile
npm install
# The phone must reach your computer: use your computer's LAN IP, not localhost
EXPO_PUBLIC_API_URL=http://192.168.x.x:3000 npx expo start
```
Scan the QR code with **Expo Go** (iOS/Android). Keep the web app (step 1) running. Push notifications need a physical device, an EAS project ID in `app.json` and `EXPO_PUSH_ENABLED=true` on the server; without them the alerts still appear in the app's Alerts tab.

## Troubleshooting
- *Port 3000 busy:* `npm run dev -- -p 3001`, and set `BASE_URL` in `.env.local`.
- *Start fresh:* delete the `.data` folder, then `npm run setup`.
- *Windows:* use PowerShell; set the mobile variable with `$env:EXPO_PUBLIC_API_URL="http://192.168.x.x:3000"; npx expo start`.
- Everything beyond simulation (real email/SMS/push, hosting, real registries) is described in `docs/integrations.md` and `docs/deployment.md`.
