#!/usr/bin/env node
// One-command local setup: env file, database migrations, fictional demo data. Safe to run again.
import { copyFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const major = Number(process.versions.node.split('.')[0]);
if (major < 20) { console.error(`Node 20 or newer is required (you have ${process.versions.node}).`); process.exit(1); }
if (!existsSync('.env.local')) { copyFileSync('.env.example', '.env.local'); console.log('✔ created .env.local from .env.example (simulation mode)'); }
else console.log('• .env.local already exists, keeping it');
const run = (c) => execSync(c, { stdio: 'inherit' });
run('npx tsx scripts/migrate.ts');
run('npx tsx scripts/seed.ts');
console.log('\n✔ Ready. Start the app with:  npm run dev   → http://localhost:3000');
console.log('  Demo login: sara@plateping.test / PlatePing!Demo2026   (driver)');
console.log('  Report page: http://localhost:3000/report  → plate "DEMO 100"');
console.log('  Simulated messages: http://localhost:3000/dev/outbox');
