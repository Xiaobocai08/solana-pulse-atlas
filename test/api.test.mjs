import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, readdir, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readSnapshot, saveCapture } from '../src/data/store.mjs';
import { createJournal } from '../src/server.mjs';

const snapshot = await readSnapshot();
async function journal(t, options = {}) {
  const server = createJournal(snapshot, { automatic: false, now: () => Date.parse(snapshot.capturedAt), ...options });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  return (path, init) => fetch(origin + path, init);
}

test('five pages, three self-contained chart embeds and all browser assets return HTTP 200', async t => {
  const get = await journal(t);
  for (const path of ['/', '/survival', '/rotation', '/treasury', '/studio', '/embed/survival', '/embed/rotation', '/embed/treasury']) {
    const r = await get(path);
    assert.equal(r.status, 200, path);
    assert.ok(r.headers.get('content-type').startsWith('text/html'));
    const text = await r.text();
    assert.match(text, /<!doctype html>/i);
    if (path.startsWith('/embed/')) assert.ok(r.headers.get('content-security-policy').includes('frame-ancestors *'));
    else assert.match(text, /VERIFIED SNAPSHOT/);
  }
  for (const path of ['/paper.css', '/reader.js', '/mark.svg', '/favicon.ico']) assert.equal((await get(path)).status, 200, path);
});

test('all data and export endpoints agree with the published snapshot', async t => {
  const get = await journal(t);
  for (const path of ['/api/status', '/api/research', '/api/survival', '/api/rotation', '/api/treasury', '/data/verified_research_snapshot.json']) {
    const r = await get(path);
    assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /json/);
    const data = await r.json();
    if ('capturedAt' in data) assert.equal(data.capturedAt, snapshot.capturedAt);
    if (path.startsWith('/data/')) assert.deepEqual(data, snapshot);
  }
  for (const [path, type] of [['markdown', 'text/markdown'], ['substack', 'text/html'], ['thread', 'text/plain']]) {
    const r = await get('/api/export/' + path);
    assert.equal(r.status, 200); assert.ok(r.headers.get('content-type').startsWith(type));
    assert.match(r.headers.get('content-disposition'), /attachment/);
    assert.ok((await r.text()).includes('Solana Pulse Atlas'));
  }
});

test('filters, export choices and unsupported paths have explicit HTTP contracts', async t => {
  const get = await journal(t);
  assert.match(await (await get('/survival?dex=pumpswap')).text(), /value="pumpswap" selected/);
  assert.match(await (await get('/treasury?asset=ethereum')).text(), /value="ethereum" selected/);
  const quadrant = await get('/rotation?view=velocity');
  assert.equal(quadrant.status, 200);
  assert.match(await quadrant.text(), /Sector velocity quadrant/);
  const studio = await (await get('/studio?chart=rotation&format=thread')).text();
  assert.ok(studio.includes('data-format="thread"') && studio.includes('src="/embed/rotation"'));
  for (const path of ['/api/export/nope', '/embed/__proto__', '/missing']) assert.equal((await get(path)).status, 404);
  assert.equal((await get('/api/refresh')).status, 405);
  assert.equal((await get('/api/refresh', { method: 'POST', headers: { Origin: 'https://example.org' } })).status, 403);
  const head = await get('/embed/survival', { method: 'HEAD' });
  assert.equal(head.status, 200); assert.equal(await head.text(), '');
});

test('live, rate-limit, offline and recovery badges preserve evidence across failures', async t => {
  let failure = null;
  const get = await journal(t, { refresh: async () => { if (failure) throw new Error(failure); return snapshot; } });
  const update = async () => { const r = await get('/api/refresh', { method: 'POST' }); assert.equal(r.status, 200); return r.json(); };
  assert.equal((await update()).mode, 'LIVE');
  for (failure of ['HTTP 429', 'Network unavailable']) {
    const fallback = await update();
    assert.equal(fallback.mode, 'VERIFIED SNAPSHOT');
    assert.ok(fallback.message.includes(failure));
    assert.deepEqual(await (await get('/data/verified_research_snapshot.json')).json(), snapshot);
    assert.match(await (await get('/')).text(), /VERIFIED SNAPSHOT/);
  }
  failure = null;
  assert.equal((await update()).mode, 'LIVE');
  assert.match(await (await get('/')).text(), /data-mode="LIVE"/);
});

test('concurrent refreshes coalesce, and the live badge expires', async t => {
  let finish, start, calls = 0, time = Date.parse(snapshot.capturedAt);
  const began = new Promise(resolve => { start = resolve; });
  const get = await journal(t, { now: () => time, refresh: () => { calls++; start(); return new Promise(r => { finish = r; }); } });
  const one = get('/api/refresh', { method: 'POST' });
  await began;
  const two = get('/api/refresh', { method: 'POST' });
  await (await get('/api/status')).json();
  finish(snapshot);
  await Promise.all([one, two]);
  assert.equal(calls, 1);
  assert.equal((await (await get('/api/status')).json()).mode, 'LIVE');
  time += 16 * 60_000;
  assert.equal((await (await get('/api/status')).json()).mode, 'VERIFIED SNAPSHOT');
});

test('failed publication preserves the file byte for byte and releases the lock', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pulse-atlas-test-'));
  const path = join(dir, 'edition.json');
  try {
    await saveCapture(path, async () => snapshot);
    const before = await readFile(path);
    await assert.rejects(saveCapture(path, async () => { throw new Error('offline'); }), /offline/);
    assert.deepEqual(await readFile(path), before);
    assert.deepEqual(await readdir(dir), ['edition.json']);
  } finally { await unlink(path); await rmdir(dir); }
});
