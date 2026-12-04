import { escapeHtml as esc, fixed, money, pct } from './format.mjs';

const ink = '#202d2a', teal = '#126357', red = '#b34b2d', blue = '#415d82', rule = '#d3d2c4';
const palette = [teal, red, blue];
const mono = 'ui-monospace,Consolas,monospace';

function svg(title, description, width, height, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="data-figure" role="img" aria-label="${esc(title + '. ' + description)}"><title>${esc(title)}</title><desc>${esc(description)}</desc><g font-family="${mono}" fill="${ink}">${content}</g></svg>`;
}
const label = (x, y, text, size = 12, anchor = 'start', color = ink) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${color}">${esc(text)}</text>`;
const line = (x, y, x2, y2, color = rule, dashed = '') => `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${color}" ${dashed ? 'stroke-dasharray="' + dashed + '"' : ''}/>`;
const rect = (x, y, w, h, color) => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${h}" fill="${color}"/>`;
const f = n => Number(n.toFixed(2));
export const dexName = dex => ({ 'pump-fun': 'Pump.fun', pumpswap: 'PumpSwap', meteora: 'Meteora', raydium: 'Raydium', orca: 'Orca' })[dex] ?? dex;

function venueGroup(dex) {
  if (dex.startsWith('meteora')) return 'Meteora';
  if (dex.startsWith('raydium')) return 'Raydium';
  if (dex.startsWith('orca')) return 'Orca';
  return dexName(dex);
}

// An equal-area Gaussian kernel per positive pool, on a log10 USD reserve axis.
// Curves share a vertical scale. The contour strokes subdivide the same curve.
export function ridgelines(study, compact = false) {
  const groups = ['Pump.fun', 'PumpSwap', 'Meteora', 'Raydium', 'Orca'].map(name => ({
    name, values: study.pools.filter(p => venueGroup(p.dex) === name && p.reserve > 0).map(p => Math.log10(p.reserve))
  }));
  const all = groups.flatMap(g => g.values);
  const lo = 2;
  const hi = Math.max(7, Math.ceil(Math.max(...all))) + 0.2;
  const left = compact ? 88 : 127, right = compact ? 386 : 645, width = right - left;
  const gutter = left - (compact ? 25 : 32);
  const x = n => left + (n - lo) / (hi - lo) * width;
  const bandwidth = 0.31;
  for (const group of groups) {
    group.heights = Array.from({ length: 170 }, (_, i) => {
      const sample = lo + (hi - lo) * i / 169;
      return group.values.reduce((sum, v) => sum + Math.exp(-0.5 * ((sample - v) / bandwidth) ** 2), 0) / (group.values.length || 1);
    });
  }
  const peak = Math.max(0.001, ...groups.flatMap(g => g.heights));
  let content = line(gutter, 6, gutter, 244, rule, '2 4') + label(gutter, 263, '<$100', compact ? 8 : 11, 'middle', '#54635a');
  for (let exponent = Math.ceil(lo); exponent <= Math.floor(hi); exponent++) {
    const at = x(exponent);
    content += line(at, 6, at, 244, rule, '2 4') + label(at, 263, money(10 ** exponent), compact ? 9 : 12, 'middle', '#54635a');
  }
  groups.forEach((group, i) => {
    const base = 48 + 46 * i;
    const color = i === 0 ? red : teal;
    const points = scale => group.heights.map((v, j) => `${f(left + width * j / 169)},${f(base - 43 * v / peak * scale)}`).join(' ');
    content += line(left, base, right, base, '#c3c9b9');
    content += `<g><title>${esc(group.name)} · ${group.values.length} positive-reserve pools</title><polygon points="${left},${base} ${points(1)} ${right},${base}" fill="${i === 0 ? '#eddac6' : '#c5d8bf'}"/>`;
    for (let band = 1; band <= 8; band++) content += `<polyline points="${points(band / 8)}" fill="none" stroke="${color}" stroke-width="${band === 8 ? 1.6 : 0.68}" opacity="${band === 8 ? 1 : 0.72}"/>`;
    for (const v of group.values) {
      const at = v < lo ? gutter : f(x(v));
      content += line(at, base + 1, at, base + 5, color);
    }
    content += '</g>' + label(2, base - 6, group.name, compact ? 12 : 14) + label(2, base + 9, 'n=' + group.values.length, 10, 'start', '#5b665e');
  });
  return svg('The liquidity ridgelines', 'Five venue families. Each rug mark is a positive-reserve pool. Sub-$100 marks share the left gutter. Curves show density from $100 upward.', compact ? 404 : 666, 274, content);
}

export const chartInfo = {
  survival: { title: 'How much liquidity remains?', label: 'Liquidity by pool age', caption: 'Each bar is the share of sampled pools in an age band meeting a reserve floor. The denominator appears beneath each band.' },
  rotation: { title: 'Where attention outruns capital', label: 'Capital and volume shares', caption: 'Paired bars compare each sector’s share of the basket’s global capitalization and its reported 24-hour trading volume.' },
  treasury: { title: 'Who carries the exposure?', label: 'Treasury concentration & PnL', caption: 'Largest holders by units. Left bars show share of listed holdings. Right bars show spot mark less disclosed entry cost.' }
};

export function survivalChart(buckets) {
  const left = 49, top = 28, floor = 187, step = 143;
  let g = '';
  for (const p of [0, 25, 50, 75, 100]) {
    const y = floor - (floor - top) * p / 100;
    g += line(left, y, 633, y, rule, p ? '3 4' : '') + label(left - 8, y + 4, p + '%', 12, 'end');
  }
  buckets.forEach((b, i) => {
    const x = left + 27 + i * step;
    b.thresholds.forEach((v, j) => {
      if (v.pct === null) return;
      const h = v.pct / 100 * (floor - top);
      g += `<g><title>${esc(b.label)} · ${money(v.usd)} · ${v.hits}/${b.n} (${pct(v.pct)})</title>${rect(x + j * 25, floor - h, 21, h, palette[j])}</g>`;
    });
    g += label(x + 36, 211, b.label, 16, 'middle') + label(x + 36, 229, 'n=' + b.n, 12, 'middle');
    if (!b.n) g += label(x + 36, 112, 'No pools', 13, 'middle');
  });
  [10000, 50000, 250000].forEach((v, i) => { g += rect(76 + 176 * i, 250, 11, 11, palette[i]) + label(95 + 176 * i, 260, '≥ ' + money(v), 14); });
  return svg(chartInfo.survival.label, chartInfo.survival.caption, 650, 273, g);
}

export function rotationChart(study) {
  const left = 131, width = 453;
  const max = Math.max(10, Math.ceil(Math.max(...study.sectors.flatMap(s => [s.capShare, s.volumeShare])) / 10) * 10);
  let g = '';
  for (let p = 0; p <= max; p += max / 4) {
    const x = left + p / max * width;
    g += line(x, 22, x, 245, rule, '2 4') + label(x, 262, fixed(p, p % 1 ? 1 : 0) + '%', 13, 'middle');
  }
  study.sectors.forEach((s, i) => {
    const y = 28 + i * 32;
    g += label(left - 12, y + 10, s.short, 15, 'end');
    g += `<g><title>${esc(s.name)} · cap ${pct(s.capShare)} · volume ${pct(s.volumeShare)}</title>${rect(left, y - 5, s.capShare / max * width, 8, teal)}${rect(left, y + 5, s.volumeShare / max * width, 8, red)}</g>`;
  });
  g += rect(136, 281, 11, 11, teal) + label(156, 291, 'Market cap', 14) + rect(329, 281, 11, 11, red) + label(349, 291, '24h volume', 14);
  return svg(chartInfo.rotation.label, chartInfo.rotation.caption, 650, 306, g);
}

export function velocityChart(study) {
  const rows = study.sectors.filter(s => Number.isFinite(s.shift) && Number.isFinite(s.velocity));
  const left = 78, right = 555, top = 35, bottom = 204;
  const extent = Math.max(.01, ...rows.map(s => Math.abs(s.shift))) * 1.15;
  const max = Math.max(.01, ...rows.map(s => s.velocity)) * 1.12;
  const avg = study.volume / study.cap;
  const x = v => left + (v + extent) / (2 * extent) * (right - left);
  const y = v => bottom - v / max * (bottom - top);
  let g = label(left, 17, '24H VOLUME / MARKET CAP', 12);
  for (let i = 0; i <= 4; i++) {
    const v = max * i / 4;
    g += line(left, y(v), right, y(v), rule, '2 4') + label(left - 8, y(v) + 4, fixed(v, 2) + '×', 13, 'end');
  }
  g += line(x(0), top, x(0), bottom, ink, '4 4');
  g += line(left, y(avg), right, y(avg), red, '5 3') + label(right + 4, y(avg) + 4, 'basket', 12, 'start', red);
  for (const v of [-extent, 0, extent]) g += label(x(v), 226, fixed(v, 2), 13, 'middle');
  g += label((left + right) / 2, 250, '7-DAY MARKET SHARE SHIFT (pp)', 13, 'middle');
  rows.forEach((s, i) => {
    const color = s.shift >= 0 ? teal : blue;
    const number = String(i + 1);
    g += `<g><title>${esc(s.name)} · ${fixed(s.shift, 3)} pp · ${fixed(s.velocity, 3)}×</title><circle cx="${x(s.shift)}" cy="${y(s.velocity)}" r="9" fill="${color}" stroke="#fbf8f1"/>${label(x(s.shift), y(s.velocity) + 4, number, 12, 'middle', '#fff')}</g>`;
    const lx = 30 + (i % 4) * 154, ly = 281 + Math.floor(i / 4) * 22;
    g += label(lx, ly, number + '  ' + s.short, 14, 'start', color);
  });
  return svg('Sector velocity quadrant', 'Right of center gained basket share over seven days. Above the dashed horizontal line, 24-hour turnover exceeded the basket average.', 650, 316, g);
}

export function treasuryChart(asset) {
  if (asset.unavailable) return svg('Holdings unavailable', 'CoinGecko did not return holdings for this asset.', 650, 110, label(24, 59, 'Holdings unavailable'));
  const rows = asset.rows.slice(0, 5);
  const max = Math.max(1, ...rows.map(r => Math.abs(r.pnl ?? 0)));
  const center = 490;
  let g = label(144, 22, 'HOLDINGS SHARE', 13) + label(center, 22, 'MARK − COST', 13, 'middle');
  g += line(center, 33, center, rows.length * 39 + 36, rule);
  rows.forEach((r, i) => {
    const y = 56 + i * 39;
    const name = r.name.length > 16 ? r.name.slice(0, 15) + '…' : r.name;
    g += label(3, y + 4, name, 13) + rect(144, y - 8, 134, 11, '#e3e4d9') +
      rect(144, y - 8, 1.34 * r.share, 11, teal) + label(285, y + 3, pct(r.share), 13);
    if (r.pnl === null) g += label(center + 8, y + 3, 'Undisclosed', 12, 'start', '#616960');
    else {
      const w = Math.abs(r.pnl) / max * 90;
      g += `<g><title>${esc(r.name)} · ${money(r.pnl)}</title>${rect(r.pnl < 0 ? center - w : center, y - 9, w, 11, r.pnl < 0 ? red : teal)}</g>`;
      g += label(center, y + 16, money(r.pnl), 11, 'middle');
    }
  });
  g += label(center, rows.length * 39 + 53, 'Loss  ←  $0  →  Gain', 12, 'middle');
  return svg(asset.symbol + ' treasury concentration and PnL', chartInfo.treasury.caption, 650, rows.length * 39 + 66, g);
}
