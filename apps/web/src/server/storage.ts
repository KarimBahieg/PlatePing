import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { decrypt, encrypt, randomToken, sha256 } from './crypto';
import { evidenceDir } from './env';
import { findRoot } from './db';

/**
 * Private object storage for verification evidence. Files are AES-256-GCM encrypted BEFORE they reach storage,
 * are never served by a public URL, and are only readable through an audited admin endpoint.
 *
 * `LocalEncryptedStorage` is the development adapter (private directory, outside any web root).
 * For production implement `EvidenceStorage` against a private S3/GCS/Azure bucket with SSE-KMS and no public ACLs
 * (see docs/deployment.md) — the interface is deliberately tiny.
 */
export interface EvidenceStorage {
  put(bytes: Buffer): Promise<{ key: string; sha256: string }>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

export class LocalEncryptedStorage implements EvidenceStorage {
  constructor(private dir = path.isAbsolute(evidenceDir()) ? evidenceDir() : path.join(findRoot(), evidenceDir())) {}
  private file(key: string) {
    if (!/^[A-Za-z0-9_-]{20,}$/.test(key)) throw new Error('invalid_storage_key');
    return path.join(this.dir, key + '.enc');
  }
  async put(bytes: Buffer) {
    await mkdir(this.dir, { recursive: true });
    const key = randomToken(24);
    await writeFile(this.file(key), encrypt('evidence', bytes), { mode: 0o600 });
    return { key, sha256: sha256(bytes.toString('base64')) };
  }
  async get(key: string) { return decrypt('evidence', await readFile(this.file(key))); }
  async delete(key: string) { await rm(this.file(key), { force: true }); }
}

let override: EvidenceStorage | null = null;
export const setStorageForTests = (s: EvidenceStorage | null) => { override = s; };
export const getStorage = (): EvidenceStorage => override ?? new LocalEncryptedStorage();

export class MemoryStorage implements EvidenceStorage {
  m = new Map<string, Buffer>();
  async put(b: Buffer) { const key = randomToken(24); this.m.set(key, encrypt('evidence', b)); return { key, sha256: sha256(b.toString('base64')) }; }
  async get(k: string) { const v = this.m.get(k); if (!v) throw new Error('missing'); return decrypt('evidence', v); }
  async delete(k: string) { this.m.delete(k); }
}
