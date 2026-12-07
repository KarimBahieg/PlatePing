import { existsSync } from 'node:fs';
import path from 'node:path';
const f = path.resolve(__dirname, '..', '.env.local');
if (existsSync(f)) (process as any).loadEnvFile(f);
