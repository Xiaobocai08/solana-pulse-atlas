import assert from 'node:assert/strict';
import test from 'node:test';
import { readSnapshot } from '../src/data/store.mjs';
import { DAY, feeds, sectors } from '../src/data/catalog.mjs';
import { ageBucket, panelSurvival } from '../src/analytics/survival.mjs';
import { makeEdition, report, embedHtml, embedSnippet } from '../src/analytics/studio.mjs';
import { chartInfo, ridgelines } from '../src/analytics/charts.mjs';

const snapshot = await readSnapshot();
const e = makeEdition(snapshot);
const sum = (a, key) => a.reduce((n, x) => n + x[key], 0);
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-8 * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test('published evidence has exact UTC times and only designated upstream URLs', () => {
  const end = Date.parse(snapshot.capturedAt);
  assert.ok(end >= Date.parse(snapshot.startedAt));
  for (const s of Object.values(snapshot.sources)) {
    const u = new URL(s.url);
    assert.equal(u.protocol, 'https:');
    assert.ok((u.host === 'api.coingecko.com' && u.pathname.startsWith('/api/v3/')) ||
      (u.host === 'api.geckoterminal.com' && u.pathname.startsWith('/api/v2/networks/solana/')));
    assert.equal(u.username + u.password, '');
    assert.match(s.capturedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    assert.ok(Date.parse(s.capturedAt) <= end);
  }
});

test('all specified pool feeds, deduplication, launch timestamps and measurement lineage', () => {
  assert.deepEqual(snapshot.coverage.map(c => c.feed), feeds.map(([id]) => id));
  assert.ok(snapshot.coverage.every(c => c.returned >= c.usable && c.usable > 0));
  assert.equal(new Set(snapshot.pools.map(p => p.address)).size, snapshot.pools.length);
  for (const p of e.survival.pools) {
    assert.ok(p.reserve >= 0 && p.ageDays >= 0);
    assert.ok(p.feeds.includes(p.source) && p.feeds.every(f => snapshot.sources[f]));
    assert.equal(p.bucket, ageBucket(p.ageDays));
  }
});

test('age boundaries and per-venue percentages use actual hits and monotone reserve floors', () => {
  assert.deepEqual([0, .999, 1, 6.99, 7, 29.99, 30, 31].map(ageBucket), [0, 0, 1, 1, 2, 2, 3, 3]);
  const s = e.survival;
  assert.equal(sum(s.dexes, 'n'), s.all.n);
  for (const [group, raw] of [[{ ...s.all, buckets: s.buckets }, s.pools], ...s.dexes.map(d => [d, s.pools.filter(p => p.dex === d.dex)])]) {
    assert.equal(sum(group.buckets, 'n'), raw.length);
    for (const [i, b] of group.buckets.entries()) {
      const rows = raw.filter(p => p.bucket === i);
      assert.equal(b.n, rows.length);
      for (const v of b.thresholds) {
        assert.equal(v.hits, rows.filter(p => p.reserve >= v.usd).length);
        if (b.n) near(v.pct, v.hits / b.n * 100);
        else assert.equal(v.pct, null);
      }
      if (b.n) assert.ok(b.thresholds[2].pct <= b.thresholds[1].pct && b.thresholds[1].pct <= b.thresholds[0].pct);
    }
  }
});

test('turnover and buy/sell skew reconcile to eligible paired raw observations', () => {
  const s = e.survival, paired = s.pools.filter(p => p.volume !== null && p.reserve > 0);
  near(s.all.churn, sum(paired, 'volume') / sum(paired, 'reserve'));
  near(s.all.skew, 100 * (s.all.buys - s.all.sells) / (s.all.buys + s.all.sells));
  assert.ok(Math.abs(s.all.skew) <= 100);
});

test('fixed panel uses same addresses, right censoring and first detections', () => {
  const p = e.survival.panel;
  assert.equal(new Set(snapshot.panel.map(m => m.address)).size, p.enrolled);
  let events = 0, days = 0;
  for (const m of snapshot.panel) {
    const first = m.observations[0];
    assert.ok(first.reserve > 0 && first.url.includes('new_pools'));
    let last = first;
    for (const o of m.observations.slice(1)) {
      assert.ok(o.url.includes(m.address) && Date.parse(o.at) >= Date.parse(last.at));
      if (o.reserve === null) break;
      last = o;
      if (o.reserve <= first.reserve / 2) { events++; break; }
    }
    days += (Date.parse(last.at) - Date.parse(first.at)) / DAY;
  }
  assert.equal(events, p.events); near(days, p.poolDays);
  if (days) near(p.per100PoolDays, events / days * 100);
  let survival = 1;
  for (const step of p.curve) {
    survival *= 1 - step.events / step.atRisk;
    near(step.survival, survival);
  }
  assert.equal(p.halfLifeDays, p.curve.find(v => v.survival <= .5)?.days ?? null);
  const enrollmentOnly = panelSurvival(snapshot.panel.map(m => ({ ...m, observations: m.observations.slice(0, 1) })));
  for (const key of ['halfLifeDays', 'attritionPct', 'per100PoolDays']) assert.equal(enrollmentOnly[key], null);
});

test('observed losses supply a finite KM median when the loss subgroup is isolated', () => {
  const members = snapshot.panel.filter(m => {
    for (const o of m.observations.slice(1)) {
      if (o.reserve === null) return false;
      if (o.reserve <= m.observations[0].reserve / 2) return true;
    }
    return false;
  });
  if (!members.length) {
    assert.equal(e.survival.panel.halfLifeDays, null);
    return;
  }
  const sample = panelSurvival(members);
  assert.equal(sample.events, members.length);
  near(sample.attritionPct, 100);
  assert.ok(sample.halfLifeDays > 0 && sample.halfLifeDays <= sample.maxDays);
  const gap = members.map(m => ({ ...m, observations: [m.observations[0], { ...m.observations[1], reserve: null }, ...m.observations.slice(1)] }));
  const stopped = panelSurvival(gap);
  assert.equal(stopped.missing, members.length);
  assert.equal(stopped.events, 0);
  assert.equal(stopped.poolDays, 0);
});

test('cap and volume shares sum to 100%, token membership is exclusive, velocity and returns reconcile', () => {
  const r = e.rotation;
  assert.equal(r.sectors.length, sectors.length);
  assert.equal(new Set(r.tokens.map(t => t.id)).size, r.tokens.length);
  near(sum(r.sectors, 'capShare'), 100); near(sum(r.sectors, 'volumeShare'), 100);
  for (const s of r.sectors) {
    const rows = r.tokens.filter(t => t.sector === s.id);
    assert.ok(rows.every(t => s.ids.includes(t.id) && snapshot.sources[t.source] && snapshot.sources[t.historySource]));
    near(s.capShare, sum(rows, 'cap') / r.cap * 100);
    const paired = rows.filter(t => t.cap > 0 && t.volume !== null);
    near(s.velocity, sum(paired, 'volume') / sum(paired, 'cap'));
    near(s.attention, s.volumeShare / s.capShare);
    for (const field of ['r24', 'r7', 'r30']) {
      const eligible = rows.filter(t => t[field] !== null && t.cap > 0);
      if (eligible.length) near(s[field], eligible.reduce((n, t) => n + t.cap * t[field], 0) / sum(eligible, 'cap'));
      else assert.equal(s[field], null);
    }
  }
});

test('weekly shifts use observed caps at exactly seven UTC midnights apart on a common basket', () => {
  const r = e.rotation, start = Date.parse(r.start), end = Date.parse(r.end);
  assert.equal(end - start, 7 * DAY); assert.equal(end % DAY, 0);
  const matched = r.tokens.map(t => ({ id: t.sector, a: new Map(t.caps).get(start), b: new Map(t.caps).get(end) })).filter(t => t.a > 0 && t.b > 0);
  assert.ok(matched.length > 0); assert.equal(r.matched, matched.length);
  near(sum(r.sectors.filter(s => s.shift !== null), 'shift'), 0);
  for (const s of r.sectors) {
    const rows = matched.filter(t => t.id === s.id);
    if (rows.length) near(s.shift, 100 * (sum(rows, 'b') / sum(matched, 'b') - sum(rows, 'a') / sum(matched, 'a')));
    else assert.equal(s.shift, null);
  }
});

test('breadth excludes SOL and unavailable returns and commentary reflects actual leaders', () => {
  const r = e.rotation, eligible = r.tokens.filter(t => t.id !== 'solana' && t.r7 !== null);
  assert.equal(r.breadth.beats, eligible.filter(t => t.r7 > r.benchmark).length);
  assert.equal(r.breadth.eligible, eligible.length);
  near(r.breadth.pct, r.breadth.beats / eligible.length * 100);
  assert.ok(r.brief.includes(r.leader.name) && r.brief.includes(r.laggard.name));
  assert.ok(r.attentionNote.includes(r.fastest.name));
});

test('asset-level HHI satisfies concentration bounds, spot and supply totals reconcile', () => {
  for (const a of e.treasury.assets.filter(a => !a.unavailable)) {
    assert.ok(a.spot > 0 && Number.isFinite(Date.parse(a.spotAt)));
    near(sum(a.rows, 'share'), 100);
    const positions = a.rows.filter(row => row.holdings > 0);
    assert.ok(a.hhi + 1e-8 >= 10000 / positions.length && a.hhi <= 10000 + 1e-8);
    near(a.hhi, positions.reduce((n, r) => n + (100 * r.holdings / a.holdings) ** 2, 0));
    near(a.mark, sum(a.rows, 'mark'));
    if (a.rows.every(r => r.supplyShare !== null)) near(a.supplyShare, sum(a.rows, 'supplyShare'));
    assert.ok(a.listedCoverage >= 0);
  }
});

test('company PnL, cushion and both stressed balances reconcile exactly', () => {
  for (const a of e.treasury.assets) for (const r of a.rows) {
    assert.equal(r.mark, r.holdings * a.spot);
    assert.equal(r.pnl, r.entry > 0 ? r.mark - r.entry : null);
    if (r.cost !== null && r.mark > 0) near(r.cushion, 100 * r.pnl / r.mark);
    else assert.equal(r.cushion, null);
    assert.deepEqual(r.stresses.map(x => x.shock), [.3, .5]);
    for (const s of r.stresses) {
      assert.equal(s.loss, r.mark * s.shock);
      near(s.remaining + s.loss, r.mark);
      assert.equal(s.pnl, r.cost === null ? null : s.remaining - r.cost);
    }
  }
});

test('embeddable documents and accessible field map contain finite self-contained SVGs', () => {
  for (const id of Object.keys(chartInfo)) {
    const html = embedHtml(id, e, 'VERIFIED SNAPSHOT');
    assert.match(html, /^<!doctype html><html lang="en">/);
    assert.match(html, /<svg[^>]*role="img"/);
    assert.match(html, /<\/svg>.*<\/figure><\/body><\/html>$/s);
    assert.doesNotMatch(html, /<(script|link|img|iframe)\b|NaN|Infinity/);
    assert.ok(embedSnippet(id, 'https://example.org').includes('src="https://example.org/embed/' + id + '"'));
  }
  assert.doesNotMatch(ridgelines(e.survival), /NaN|Infinity/);
});

test('all publication formats carry edition and disclosures and each X post fits', () => {
  const md = report(e), html = report(e, 'substack'), thread = report(e, 'thread');
  for (const name of ['Launchpad liquidity', 'Narrative rotation', 'Corporate treasury risk', 'Method & limitations', 'Source ledger']) {
    assert.ok(md.includes('## ' + name)); assert.ok(html.includes(name.replace('&', '&amp;')));
  }
  for (const s of Object.values(snapshot.sources)) assert.ok(md.includes(s.url));
  for (const text of [md, html, thread]) assert.ok(text.includes(snapshot.capturedAt.slice(0, 10)));
  const posts = thread.split('\n\n');
  assert.equal(posts.length, 5);
  assert.ok(posts.every((p, i) => p.startsWith((i + 1) + '/5 ') && [...p].length <= 280));
});
