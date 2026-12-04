import { DAY, sectors } from '../data/catalog.mjs';
import { fixed, pct, percent, ratio, signed, total } from './format.mjs';

function weighted(rows, field) {
  const eligible = rows.filter(t => t.cap > 0 && Number.isFinite(t[field]));
  return ratio(eligible.reduce((sum, t) => sum + t.cap * t[field], 0), total(eligible, 'cap'));
}

export function studyRotation(snapshot) {
  const tokens = snapshot.tokens;
  const benchmark = tokens.find(t => t.id === 'solana').r7;
  const end = Date.parse(snapshot.sources.markets.capturedAt.slice(0, 10) + 'T00:00:00Z');
  const start = end - 7 * DAY;
  const matched = tokens.map(t => {
    const caps = new Map(t.caps);
    return { ...t, before: caps.get(start), after: caps.get(end) };
  }).filter(t => t.before > 0 && t.after > 0);
  const before = total(matched, 'before'), after = total(matched, 'after');
  const cap = total(tokens, 'cap'), volume = total(tokens, 'volume');
  const breadth = rows => {
    const eligible = rows.filter(t => t.id !== 'solana' && Number.isFinite(t.r7) && Number.isFinite(benchmark));
    const beats = eligible.filter(t => t.r7 > benchmark).length;
    return { beats, eligible: eligible.length, pct: percent(beats, eligible.length) };
  };
  const rows = sectors.map(({ id, name, short, ids }) => {
    const members = tokens.filter(t => t.sector === id);
    const both = matched.filter(t => t.sector === id);
    const value = total(members, 'cap');
    const capShare = percent(value, cap);
    const vol = total(members, 'volume');
    const volumeShare = percent(vol, volume);
    const oldShare = both.length ? percent(total(both, 'before'), before) : null;
    const closeShare = both.length ? percent(total(both, 'after'), after) : null;
    const paired = members.filter(t => t.cap > 0 && t.volume !== null);
    return { id, name, short, ids, included: members.map(t => t.id), count: members.length, matched: both.length,
      cap: value, volume: vol, capShare, volumeShare, velocity: ratio(total(paired, 'volume'), total(paired, 'cap')),
      attention: ratio(volumeShare, capShare), oldShare, closeShare, shift: closeShare === null ? null : closeShare - oldShare,
      r24: weighted(members, 'r24'), r7: weighted(members, 'r7'), r30: weighted(members, 'r30'), breadth: breadth(members) };
  });
  const movers = rows.filter(s => s.shift !== null).sort((a, b) => b.shift - a.shift);
  const leader = movers[0], laggard = movers.at(-1);
  const fastest = rows.filter(r => r.velocity !== null).sort((a, b) => b.velocity - a.velocity)[0];
  const diffusion = breadth(tokens);
  const eligible = tokens.filter(t => t.id !== 'solana' && Number.isFinite(t.r7));
  const positive = eligible.filter(t => t.r7 > 0).length;
  const brief = movers.length > 1
    ? `${leader.name} recorded the largest seven-day share change (${signed(leader.shift, ' pp')}). ${laggard.name} recorded the smallest (${signed(laggard.shift, ' pp')}). Both use the same ${matched.length}-token basket at the two UTC closes.`
    : 'There are too few matched UTC closes to rank weekly share changes.';
  const attentionNote = fastest
    ? `${fastest.name} traded ${fixed(fastest.velocity, 2)} dollars per dollar of capitalization in 24 hours. ${diffusion.beats} of ${diffusion.eligible} eligible tokens beat SOL’s ${signed(benchmark)} weekly return, a breadth reading of ${pct(diffusion.pct)}. ${positive} of those ${eligible.length} tokens posted a positive dollar return.`
    : 'No sector has a usable turnover denominator.';
  return { sectors: rows, tokens, cap, volume, matched: matched.length, benchmark, positive, breadth: diffusion, leader, laggard, fastest,
    start: new Date(start).toISOString(), end: new Date(end).toISOString(), brief, attentionNote,
    caveat: 'Fixed editorial basket from CoinGecko’s Solana ecosystem category. Capitalization and volume are global for each asset, including multichain stables and gold. Returns are current-cap-weighted price returns. Share moves can reflect issuance or prices and do not measure net flows.' };
}
