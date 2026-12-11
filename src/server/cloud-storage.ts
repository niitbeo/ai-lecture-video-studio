import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { getStore } from '@netlify/blobs';

export function isServerlessRuntime(): boolean {
  return Boolean(
    process.env.NETLIFY ||
      process.env.NETLIFY_LOCAL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.VERCEL,
  );
}

const TMP_DATA_DIR = path.join(os.tmpdir(), 'ai-lecture-studio-data');
const TMP_TTS_DIR = path.join(os.tmpdir(), 'ai-lecture-studio-tts');
const BLOB_TIMEOUT_MS = 1200;

const g = globalThis as unknown as {
  __studioJsonMem?: Map<string, unknown>;
  __studioAudioMem?: Map<string, Buffer>;
  __studioWriteLocks?: Map<string, Promise<void>>;
};
if (!g.__studioJsonMem) g.__studioJsonMem = new Map();
if (!g.__studioAudioMem) g.__studioAudioMem = new Map();
if (!g.__studioWriteLocks) g.__studioWriteLocks = new Map();

async function withLocalWriteLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = g.__studioWriteLocks!.get(key) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((r) => {
    release = r;
  });
  const tail = prev.then(() => next);
  g.__studioWriteLocks!.set(key, tail);
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (g.__studioWriteLocks!.get(key) === tail) {
      g.__studioWriteLocks!.delete(key);
    }
  }
}

async function atomicWriteFile(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const isSensitiveSecretFile = /(?:studio-settings|api-keys)\.json$/i.test(filePath);
  const fileMode = isSensitiveSecretFile ? 0o600 : 0o644;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
  await fs.writeFile(tmpPath, content, { encoding: 'utf8', mode: fileMode });
  try {
    await fs.rename(tmpPath, filePath);
    if (isSensitiveSecretFile) {
      await fs.chmod(filePath, 0o600).catch(() => {});
    }
  } catch (err) {
    await fs.unlink(tmpPath).catch(() => {});
    throw err;
  }
}

export async function localFileExists(localPath: string): Promise<boolean> {
  try {
    const st = await fs.stat(localPath);
    return st.size > 0;
  } catch {
    return false;
  }
}

function withTimeout<T>(promise: Promise<T>, ms = BLOB_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Blobs timeout after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export async function readJsonStorage<T>(localPath: string, blobKey: string): Promise<T | null> {
  if (!isServerlessRuntime()) {
    const backupPath = `${localPath}.backup.json`;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const raw = await fs.readFile(localPath, 'utf8');
        if (raw.trim()) {
          return JSON.parse(raw) as T;
        }
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === 'ENOENT') break;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 40));
          continue;
        }
      }
    }
    // Auto-recover from rolling backup if primary JSON was ever corrupted or truncated
    try {
      const bakRaw = await fs.readFile(backupPath, 'utf8');
      if (bakRaw.trim()) {
        return JSON.parse(bakRaw) as T;
      }
    } catch {
      // No backup available
    }
    return null;
  }

  // 1. Instant warm-lambda memory cache (0ms)
  if (g.__studioJsonMem!.has(blobKey)) {
    return g.__studioJsonMem!.get(blobKey) as T;
  }

  // 2. Fast /tmp cache
  try {
    const tmpRaw = await fs.readFile(path.join(TMP_DATA_DIR, `${blobKey}.json`), 'utf8');
    const parsed = JSON.parse(tmpRaw) as T;
    g.__studioJsonMem!.set(blobKey, parsed);
    return parsed;
  } catch {
    // miss
  }

  // 3. Persistent Netlify Blobs with hard 3.5s timeout so Lambda can NEVER hang 30s
  try {
    const store = getStore('ai-lecture-studio');
    const data = await withTimeout(store.get(blobKey, { type: 'json' }));
    if (data !== null && data !== undefined) {
      g.__studioJsonMem!.set(blobKey, data);
      await fs.mkdir(TMP_DATA_DIR, { recursive: true }).catch(() => {});
      await fs.writeFile(path.join(TMP_DATA_DIR, `${blobKey}.json`), JSON.stringify(data), 'utf8').catch(() => {});
      return data as T;
    }
  } catch {
    // non-fatal fallback
  }

  return null;
}

export async function writeJsonStorage(
  localPath: string,
  blobKey: string,
  value: unknown,
): Promise<void> {
  if (!isServerlessRuntime()) {
    await withLocalWriteLock(localPath, async () => {
      const serialized = JSON.stringify(value, null, 2);
      const backupPath = `${localPath}.backup.json`;
      // Preserve last known-good file as backup before replacing primary
      try {
        const prevRaw = await fs.readFile(localPath, 'utf8');
        if (prevRaw.trim().length > 2) {
          JSON.parse(prevRaw);
          await atomicWriteFile(backupPath, prevRaw);
        }
      } catch {
        // Ignore if primary didn't exist yet or was unreadable
      }
      await atomicWriteFile(localPath, serialized);
    });
    return;
  }

  g.__studioJsonMem!.set(blobKey, value);

  try {
    await fs.mkdir(TMP_DATA_DIR, { recursive: true });
    await fs.writeFile(path.join(TMP_DATA_DIR, `${blobKey}.json`), JSON.stringify(value), 'utf8');
  } catch {
    // non-fatal
  }

  try {
    const store = getStore('ai-lecture-studio');
    await withTimeout(store.setJSON(blobKey, value));
  } catch {
    // non-fatal if blobs context unavailable
  }
}

export async function readAudioBufferStorage(
  localCacheDir: string,
  audioId: string,
): Promise<Buffer | null> {
  if (!isServerlessRuntime()) {
    try {
      const buf = await fs.readFile(path.join(localCacheDir, `${audioId}.mp3`));
      return buf.byteLength > 256 ? buf : null;
    } catch {
      return null;
    }
  }

  const mem = g.__studioAudioMem!.get(audioId);
  if (mem && mem.byteLength > 256) return mem;

  try {
    const tmpBuf = await fs.readFile(path.join(TMP_TTS_DIR, `${audioId}.mp3`));
    if (tmpBuf.byteLength > 256) {
      g.__studioAudioMem!.set(audioId, tmpBuf);
      return tmpBuf;
    }
  } catch {
    // miss
  }

  try {
    const store = getStore('ai-lecture-tts');
    const arr = await withTimeout(store.get(`${audioId}.mp3`, { type: 'arrayBuffer' }));
    if (arr && arr.byteLength > 256) {
      const buf = Buffer.from(arr);
      g.__studioAudioMem!.set(audioId, buf);
      await fs.mkdir(TMP_TTS_DIR, { recursive: true }).catch(() => {});
      await fs.writeFile(path.join(TMP_TTS_DIR, `${audioId}.mp3`), buf).catch(() => {});
      return buf;
    }
  } catch {
    // miss
  }

  return null;
}

export async function writeAudioBufferStorage(
  localCacheDir: string,
  audioId: string,
  buf: Buffer,
): Promise<string> {
  if (!isServerlessRuntime()) {
    await fs.mkdir(localCacheDir, { recursive: true });
    const target = path.join(localCacheDir, `${audioId}.mp3`);
    await fs.writeFile(target, buf);
    return target;
  }

  g.__studioAudioMem!.set(audioId, buf);
  await fs.mkdir(TMP_TTS_DIR, { recursive: true });
  const tmpTarget = path.join(TMP_TTS_DIR, `${audioId}.mp3`);
  await fs.writeFile(tmpTarget, buf);

  try {
    const store = getStore('ai-lecture-tts');
    await withTimeout(
      store.set(`${audioId}.mp3`, new Blob([new Uint8Array(buf)], { type: 'audio/mpeg' })),
    );
  } catch {
    // non-fatal
  }
  return tmpTarget;
}
