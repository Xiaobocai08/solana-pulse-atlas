import { mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { capture } from './capture.mjs';

export const snapshotPath = fileURLToPath(new URL('../../data/verified_research_snapshot.json', import.meta.url));
export async function readSnapshot(path = snapshotPath) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

// The exclusive lock serializes the CLI and server. A dead owner's lock can be recovered.
async function lockCapture(path) {
  try {
    const file = await open(path, 'wx');
    try { await file.writeFile(String(process.pid)); } finally { await file.close(); }
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const owner = Number(await readFile(path, 'utf8'));
    if (Number.isSafeInteger(owner) && owner > 0) {
      try { process.kill(owner, 0); } catch (probe) {
        if (probe.code === 'ESRCH') {
          await unlink(path);
          return lockCapture(path);
        }
      }
    }
    throw new Error('Another research capture is in progress');
  }
}

export async function saveCapture(path = snapshotPath, collect = capture) {
  await mkdir(dirname(path), { recursive: true });
  const lock = path + '.lock';
  await lockCapture(lock);
  const tmp = path + '.' + randomUUID() + '.tmp';
  try {
    const next = await collect(await readSnapshot(path));
    await writeFile(tmp, JSON.stringify(next, null, 2) + '\n', { flag: 'wx' });
    await rename(tmp, path);
    return next;
  } finally {
    await unlink(tmp).catch(e => { if (e.code !== 'ENOENT') throw e; });
    await unlink(lock);
  }
}
