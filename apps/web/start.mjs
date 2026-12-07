// Production start: honours $PORT (Render, Fly, Railway, Heroku…) and listens on all interfaces.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const port = process.env.PORT || '3000';
const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '-p', port, '-H', '0.0.0.0'], { stdio: 'inherit', env: process.env });
child.on('exit', (code) => process.exit(code ?? 0));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => child.kill(sig));
