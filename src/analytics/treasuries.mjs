import { money, pct, percent, total } from './format.mjs';

const symbols = { bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL' };

export function studyTreasuries(snapshot) {
  const assets = [];
  for (const [id, data] of Object.entries(snapshot.treasuries)) {
    const spot = snapshot.prices[id].usd;
    const base = { id, symbol: symbols[id], spot, spotAt: snapshot.prices[id].updatedAt, source: data.source };
    if (data.unavailable) { assets.push({ ...base, unavailable: true, rows: [] }); continue; }
    const holdings = total(data.companies, 'holdings');
    const rows = data.companies.map(c => {
      const mark = c.holdings * spot;
      const cost = c.entry > 0 ? c.entry : null;
      const pnl = cost === null ? null : mark - cost;
      const stresses = [0.30, 0.50].map(shock => {
        const loss = mark * shock, remaining = mark - loss;
        return { shock, loss, remaining, pnl: cost === null ? null : remaining - cost };
      });
      return { ...c, mark, cost, pnl, cushion: percent(pnl, mark), share: percent(c.holdings, holdings), stresses };
    }).sort((a, b) => b.holdings - a.holdings);
    const known = rows.filter(r => r.cost !== null);
    const knownMark = total(known, 'mark');
    const knownCost = total(known, 'cost');
    const hhi = holdings > 0 ? rows.reduce((sum, r) => sum + r.share ** 2, 0) : null;
    const top = rows[0];
    const commentary = `${top.name} holds ${pct(top.share)} of the ${base.symbol} units in the listed company sample. A 30% spot decline would reduce its reported holding’s value by ${money(top.stresses[0].loss)}. ${known.length} of ${rows.length} rows disclose a positive entry value.`;
    assets.push({ ...base, rows, holdings, hhi, top, known: known.length, knownMark, knownCost,
      knownPnl: known.length ? knownMark - knownCost : null, knownCushion: known.length ? percent(knownMark - knownCost, knownMark) : null,
      mark: holdings * spot, supplyShare: rows.every(r => r.supplyShare !== null) ? total(rows, 'supplyShare') : null,
      marketCapDominance: data.marketCapDominance ?? data.supplyShare, reportedHoldings: data.totalHoldings,
      listedCoverage: percent(holdings, data.totalHoldings), commentary });
  }
  const lead = assets.find(a => a.id === 'solana' && !a.unavailable) ?? assets.find(a => !a.unavailable);
  return { assets, leadId: lead.id, brief: lead.commentary, count: assets.reduce((n, a) => n + a.rows.length, 0),
    caveat: 'HHI sums squared percentage shares within each asset’s listed company holdings (0–10,000). Spot marks use one price pull. A zero or absent entry value means undisclosed cost. Stress measures the crypto holding only and excludes debt, hedges, cash and other assets.' };
}
