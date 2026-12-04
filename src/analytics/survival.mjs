import { DAY } from '../data/catalog.mjs';
import { fixed, pct, percent, ratio, total } from './format.mjs';

export const thresholds = [10000, 50000, 250000];
export const ageLabels = ['<24h', '1–7d', '7–30d', '≥30d'];
export function ageBucket(days) {
  return days < 1 ? 0 : days < 7 ? 1 : days < 30 ? 2 : 3;
}

function summarize(pools) {
  const trades = pools.filter(p => p.buys !== null && p.sells !== null);
  const turnover = pools.filter(p => p.volume !== null && p.reserve > 0);
  const buys = total(trades, 'buys');
  const sells = total(trades, 'sells');
  return {
    n: pools.length,
    thresholds: thresholds.map(usd => {
      const hits = pools.filter(p => p.reserve >= usd).length;
      return { usd, hits, pct: percent(hits, pools.length) };
    }),
    churn: ratio(total(turnover, 'volume'), total(turnover, 'reserve')),
    skew: percent(buys - sells, buys + sells), buys, sells, tradeCoverage: trades.length, churnCoverage: turnover.length
  };
}

// Each first observed breach is interval-censored in reality. KM places it at detection.
// A missing lookup censors at the last known reserve. No value is imputed across a gap.
export function panelSurvival(panel) {
  const records = [];
  let revisited = 0;
  let missing = 0;
  for (const member of panel) {
    const [first, ...followup] = member.observations;
    if (!(first?.reserve > 0)) continue;
    let last = first;
    let event = false;
    let seen = false;
    for (const row of followup) {
      if (row.reserve === null) { missing++; break; }
      if (Date.parse(row.at) <= Date.parse(last.at)) continue;
      seen = true;
      last = row;
      if (row.reserve <= first.reserve / 2) { event = true; break; }
    }
    if (seen) revisited++;
    records.push({ days: (Date.parse(last.at) - Date.parse(first.at)) / DAY, event });
  }
  const times = [...new Set(records.filter(r => r.event).map(r => r.days))].sort((a, b) => a - b);
  let survival = 1;
  let halfLifeDays = null;
  const curve = [];
  for (const days of times) {
    const atRisk = records.filter(r => r.days >= days).length;
    const events = records.filter(r => r.event && r.days === days).length;
    survival *= 1 - events / atRisk;
    curve.push({ days, atRisk, events, survival });
    if (survival <= 0.5 && halfLifeDays === null) halfLifeDays = days;
  }
  const events = records.filter(r => r.event).length;
  const poolDays = total(records, 'days');
  return {
    enrolled: records.length, revisited, missing, events, poolDays, curve, halfLifeDays,
    attritionPct: revisited ? 100 * (1 - survival) : null,
    per100PoolDays: percent(events, poolDays), maxDays: Math.max(0, ...records.map(r => r.days))
  };
}

export function studySurvival(snapshot) {
  const pools = snapshot.pools.map(p => {
    const ageDays = (Date.parse(snapshot.sources[p.source].capturedAt) - Date.parse(p.createdAt)) / DAY;
    const n = p.buys !== null && p.sells !== null ? p.buys + p.sells : null;
    return { ...p, ageDays, bucket: ageBucket(ageDays), churn: ratio(p.volume, p.reserve), skew: n ? percent(p.buys - p.sells, n) : null };
  });
  const breakdown = rows => ageLabels.map((label, i) => ({ label, ...summarize(rows.filter(p => p.bucket === i)) }));
  const buckets = breakdown(pools);
  const dexes = [...new Set(pools.map(p => p.dex))].sort().map(dex => {
    const rows = pools.filter(p => p.dex === dex);
    return { dex, ...summarize(rows), buckets: breakdown(rows) };
  });
  const panel = panelSurvival(snapshot.panel);
  const young = buckets[0], old = buckets[3];
  const retail = young.n
    ? `${young.thresholds[1].hits} of ${young.n} pools under 24 hours old cleared $50,000 in reserves (${pct(young.thresholds[1].pct)}). For a reader sizing a trade, this sets a first depth screen. Execution still depends on the venue and order size.`
    : 'The feed returned no measured pools under 24 hours old.';
  const builders = `The older sample contains ${old.n} pools, including ${old.thresholds[1].hits} above $50,000. Ranked feeds favor visible venues. Builders can follow the ${panel.enrolled} fixed launch addresses to see how often the same pool loses half its starting reserve.`;
  const all = summarize(pools);
  const flow = `Across ${all.churnCoverage} matched pools, 24-hour volume was ${fixed(all.churn, 2)}× measured reserves. The count-based buy/sell imbalance was ${pct(all.skew)} across ${all.tradeCoverage} pools.`;
  return { pools, buckets, dexes, panel, all, retail, builders, flow,
    caveat: 'Age bands describe unique pool addresses in new, trending and ranked feeds. Trading venues can host several pools for one token. Ranking favors active pools. DEX identifies the trading venue and does not establish a token’s launch origin.' };
}
