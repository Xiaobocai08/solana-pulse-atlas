import { chartInfo, dexName, ridgelines, rotationChart, survivalChart, treasuryChart, velocityChart } from './analytics/charts.mjs';
import { embedSnippet, report } from './analytics/studio.mjs';
import { duration, escapeHtml as esc, fixed, money, pct, signed, utc } from './analytics/format.mjs';

export const navigation = { '/': 'Executive brief', '/survival': 'Launchpad survival', '/rotation': 'Narrative rotation', '/treasury': 'Treasury risk', '/studio': 'Writer’s studio' };
const icons = {
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  diagonal: '<path d="M6 18 18 6M7 6h11v11"/>',
  refresh: '<path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  rotate: '<circle cx="12" cy="12" r="9"/><path d="m7 16 3-7 7-2-3 7z"/>',
  bank: '<path d="m2 8 10-5 10 5H2Zm2 12h16M6 10v7m6-7v7m6-7v7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="1"/><path d="M16 8V3H4v13h4"/>',
  book: '<path d="M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v14"/>',
  down: '<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>'
};
function icon(name) { return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`; }
function brand() { return `<a class="brand" href="/" aria-label="Solana Pulse Atlas, home"><img src="/mark.svg" width="47" height="47" alt=""><span>Solana <i>Pulse</i> Atlas</span></a>`; }
const dayLabel = date => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(date));
const kicker = text => `<div class="kicker"><span></span>${esc(text)}</div>`;
const button = (href, label, symbol = 'arrow') => `<a class="button" href="${esc(href)}">${esc(label)} ${icon(symbol)}</a>`;
function table(headings, rows) {
  return `<div class="table-wrap" tabindex="0" aria-label="${esc(headings[0])} data table"><table><thead><tr>${headings.map(v => '<th scope="col">' + esc(v) + '</th>').join('')}</tr></thead><tbody>${rows.map(row => '<tr>' + row.map((v, i) => i ? '<td>' + esc(v) + '</td>' : '<th scope="row">' + esc(v) + '</th>').join('') + '</tr>').join('')}</tbody></table></div>`;
}
function cardFigure(id, chart, note = '') {
  const info = chartInfo[id];
  return `<figure class="chart-card"><div class="figure-meta"><span>RESEARCH FIGURE</span><span>${esc(info.label)}</span></div><h3>${esc(info.title)}</h3>${chart}<figcaption>${esc(note || info.caption)}</figcaption></figure>`;
}
function sources(e) {
  return `<details id="sources" class="sources"><summary>Source ledger & capture times <span> ${Object.keys(e.sources).length} endpoints</span></summary><p>UTC reception times for every published source. The snapshot also preserves provider update times where available.</p><div class="ledger">${Object.entries(e.sources).map(([key, v]) => `<div><a href="${esc(v.url)}" rel="noreferrer" target="_blank">${esc(key)} ↗</a><time datetime="${esc(v.capturedAt)}">${utc(v.capturedAt)}</time></div>`).join('')}</div><a class="text-link" href="/data/verified_research_snapshot.json" download>Download the evidence JSON ${icon('down')}</a></details>`;
}
function fact(value, caption) { return `<div><strong>${esc(value)}</strong><span>${esc(caption)}</span></div>`; }
function miniBars(values) {
  const max = Math.max(1, ...values.map(v => Math.abs(v ?? 0)));
  return `<svg viewBox="0 0 82 40" class="mini-chart" aria-hidden="true">${values.map((v, i) => {
    const height = v === null ? 0 : Math.abs(v) / max * 34;
    const step = 78 / values.length;
    return `<rect x="${2 + i * step}" y="${38 - height}" width="${step * .66}" height="${height}" fill="var(--accent)" opacity="${0.38 + .6 * (i + 1) / values.length}"/>`;
  }).join('')}<path d="M0 39h82" stroke="currentColor" opacity=".35"/></svg>`;
}
function signal(href, style, glyph, desk, value, headline, detail, series) {
  return `<a class="signal ${style}" href="${href}"><div class="signal-name">${icon(glyph)} <span>${esc(desk)}</span>${icon('diagonal')}</div><div class="signal-data"><strong>${esc(value)}</strong>${miniBars(series)}</div><h3>${esc(headline)}</h3><p>${esc(detail)}</p></a>`;
}
function executive(e) {
  const s = e.survival, r = e.rotation, t = e.treasury, a = t.assets.find(x => x.id === t.leadId);
  const first = s.buckets[0];
  const lead = s.panel.revisited
    ? `In up to ${duration(s.panel.maxDays)} of follow-up, <strong>${s.panel.events} of ${s.panel.revisited} re-observed launch pools</strong> lost at least half their starting reserves. Across the wider sample, ${first.thresholds[1].hits} of ${first.n} pools under a day old held $50,000 or more.`
    : `Of ${first.n} sampled Solana pools less than a day old, <strong>${first.thresholds[1].hits} held at least $50,000</strong> in liquidity. What can today’s reserves tell us about a launch’s staying power?`;
  return `<section class="cover"><div class="lead">${kicker('The weekly field report')}<h1>Life after<br><em>launch.</em></h1><p class="dek">${lead}</p>${button('/survival', 'Read the survival study')}<div class="byline"><span class="byline-line"></span>Atlas Research Desk <span>·</span> ${esc(dayLabel(e.capturedAt))}</div></div>
  <figure class="atlas-plate"><div class="figure-meta"><span><b class="plate-dot"></b> FIELD PLATE 01</span><span>ONCHAIN LIQUIDITY</span></div><h2>The liquidity ridgelines</h2><p class="plate-sub">The distribution of pool reserves across five Solana venue families.</p><div class="ridge-wide">${ridgelines(s)}</div><div class="ridge-small">${ridgelines(s, true)}</div><figcaption><span>POOL RESERVE · USD, LOG SCALE</span><span>Source: GeckoTerminal</span></figcaption></figure></section>
  <section class="signals"><div class="section-rule"><h2>Signals in this edition</h2><span>FROM THE RESEARCH DESK</span></div><div class="signal-grid">
  ${signal('/survival', 'copper', 'layers', 'Pool survival', pct(first.thresholds[0].pct), 'The first liquidity floor', `${first.thresholds[0].hits} of ${first.n} young pools held at least $10k at observation.`, s.buckets.map(b => b.thresholds[0].pct))}
  ${signal('/rotation', 'green', 'rotate', 'Sector rotation', pct(r.breadth.pct), 'Breadth beyond SOL', `${r.breadth.beats} of ${r.breadth.eligible} eligible basket tokens beat SOL over seven days.`, r.sectors.map(k => k.breadth.pct))}
  ${signal('/treasury', 'blue', 'bank', 'Treasury risk', pct(a.top.share), 'One holder’s weight', `${a.top.name}’s share of the listed corporate ${a.symbol} holdings.`, a.rows.slice(0, 6).map(k => k.share))}
  </div></section><section class="notes"><div>${kicker('The weekly narrative')}<h2>Where share moved</h2></div><div><p>${esc(r.brief)}</p><a class="text-link" href="/rotation">Read the rotation brief ${icon('arrow')}</a></div></section>`;
}
function sectionHead(eyebrow, title, accent, description) {
  return `<header class="chapter">${kicker(eyebrow)}<h1>${title} <em>${accent}</em></h1><p>${esc(description)}</p></header>`;
}
function selector(route, name, values, current, labelText) {
  return `<form class="filter" action="${route}" method="get"><label for="choose-${name}">${esc(labelText)}</label><select id="choose-${name}" name="${name}" data-auto-submit>${values.map(([id, name]) => `<option value="${esc(id)}"${id === current ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select><button class="apply">Apply</button></form>`;
}
function survival(e, q) {
  const s = e.survival, dex = s.dexes.find(d => d.dex === q.get('dex')), cut = dex ?? s.all;
  const buckets = dex?.buckets ?? s.buckets, panel = s.panel;
  return sectionHead('Study / Market structure', 'Launchpad', 'survival.', 'How often does a visible pool hold meaningful depth as it ages? Compare reserve floors, trading churn and the addresses being followed from launch.') +
    selector('/survival', 'dex', [['all', 'All venues'], ...s.dexes.map(d => [d.dex, dexName(d.dex)])], dex?.dex ?? 'all', 'Trading venue') +
    `<div class="research-grid">${cardFigure('survival', survivalChart(buckets))}<aside class="margin-note">${kicker('Reading the pool sample')}<h2>Depth at a glance</h2><div class="fact-list">${fact(cut.n, 'Unique measured pools')}${fact(fixed(cut.churn, 2) + '×', '24h volume / measured reserves')}${fact(signed(cut.skew), 'Buy/sell count imbalance')}</div></aside></div>
    <h2 class="subhead">Reserve floors by age</h2>${table(['Pool age', 'Sample', '≥ $10k', '≥ $50k', '≥ $250k', 'Churn', 'Imbalance'], buckets.map(b => [b.label, b.n, ...b.thresholds.map(v => v.pct === null ? '—' : `${v.hits}/${b.n} · ${pct(v.pct)}`), b.churn === null ? '—' : fixed(b.churn, 2) + '×', signed(b.skew)]))}
    <div class="editorial-note"><h2>The launch panel</h2><p>${esc(s.builders)}</p><div class="stats-row">${fact(panel.enrolled, 'Enrolled addresses')}${fact(panel.revisited, 'Re-observed')}${fact(panel.events, 'First half-reserve losses')}${fact(duration(panel.halfLifeDays), 'Median time to half reserve')}</div><p>At the last supported observation, estimated cumulative attrition was ${pct(panel.attritionPct)}. Exposure totals ${fixed(panel.poolDays, 3)} pool-days, with ${fixed(panel.per100PoolDays, 2)} detections per 100 pool-days. Longest follow-up: ${duration(panel.maxDays)}. ${panel.missing} addresses were censored on a missing lookup.</p><p class="method">Kaplan–Meier uses time from enrollment to the first observed reserve at or below half of that pool’s initial reserve. A missing lookup ends follow-up at the last known reserve. Breaches between visits can be missed. A median requires the curve to reach 50%.</p></div>
    <div class="notes"><div>${kicker('Research notes')}<h2>For readers and builders</h2></div><div><p>${esc(s.retail)}</p><p>${esc(s.flow)}</p><p class="method">${esc(s.caveat)} The oldest band includes the 30-day boundary.</p></div></div>
    <details class="sources"><summary>Inspect sampled pools <span>${cut.n} addresses</span></summary>${table(['Pool', 'DEX', 'Created (UTC)', 'Reserve', '24h volume', 'Buys / sells', '24h price', 'Pool address'], s.pools.filter(p => !dex || p.dex === dex.dex).map(p => [p.name, dexName(p.dex), p.createdAt, money(p.reserve), money(p.volume), (p.buys ?? '—') + ' / ' + (p.sells ?? '—'), signed(p.change24), p.address]))}</details>`;
}
function rotation(e, q) {
  const r = e.rotation;
  const velocity = q.get('view') === 'velocity';
  return sectionHead('Study / Ecosystem breadth', 'Narrative', 'rotation.', 'Trace the distance between capital, trading activity and the number of tokens actually outperforming SOL.') +
    `<div class="choices" aria-label="Rotation chart view"><a href="/rotation" ${velocity ? '' : 'aria-current="true"'}>Share bars</a><a href="/rotation?view=velocity" ${velocity ? 'aria-current="true"' : ''}>Velocity map</a></div><div class="research-grid">${cardFigure('rotation', velocity ? velocityChart(r) : rotationChart(r), velocity ? 'Sectors to the right gained weekly share. Sectors above the horizontal line traded faster than the basket average. Numbers identify sectors in the legend.' : '')}<aside class="margin-note">${kicker('The weekly read')}<h2>Where share moved</h2><p>${esc(r.brief)}</p><p>${esc(r.attentionNote)}</p></aside></div>
    <h2 class="subhead">Sector breadth & velocity</h2>${table(['Sector', 'Market cap', 'Cap share', '24h volume', 'Vol. share', 'Vol / cap', '7d shift', 'Beat SOL'], r.sectors.map(s => [s.name, money(s.cap), pct(s.capShare), money(s.volume), pct(s.volumeShare), fixed(s.velocity, 3) + '×', signed(s.shift, ' pp'), pct(s.breadth.pct) + ' (' + s.breadth.beats + '/' + s.breadth.eligible + ')']))}
    <h2 class="subhead">Price performance</h2>${table(['Sector', '24 hours', '7 days', '30 days', 'Relative attention'], r.sectors.map(s => [s.name, signed(s.r24), signed(s.r7), signed(s.r30), fixed(s.attention, 2) + '×']))}
    <div class="notes"><div>${kicker('Method')}<h2>The matched basket</h2></div><div><p>${esc(r.caveat)}</p><p>${r.matched} of ${r.tokens.length} tokens have caps at both ${utc(r.start)} and ${utc(r.end)}. Relative attention divides volume share by cap share. Breadth excludes SOL itself and missing seven-day returns.</p></div></div>
    <details class="sources"><summary>Inspect the token basket <span>${r.tokens.length} assets</span></summary>${table(['Token', 'Sector', 'Market cap', 'Volume', '24h', '7d', '30d'], r.tokens.map(t => [t.name, t.sector, money(t.cap), money(t.volume), signed(t.r24), signed(t.r7), signed(t.r30)]))}</details>`;
}
function treasury(e, q) {
  const t = e.treasury, asset = t.assets.find(a => a.id === q.get('asset')) ?? t.assets.find(a => a.id === t.leadId);
  const head = sectionHead('Study / Balance-sheet exposure', 'Treasury', 'risk.', 'Measure how corporate holdings are distributed, which cost bases are disclosed and what a spot-price shock does to each position.') +
    selector('/treasury', 'asset', t.assets.map(a => [a.id, a.symbol]), asset.id, 'Treasury asset');
  if (asset.unavailable) return head + '<p>CoinGecko has no published holdings for this asset in this edition.</p>';
  return head + `<div class="research-grid">${cardFigure('treasury', treasuryChart(asset), asset.symbol + ' · ' + chartInfo.treasury.caption)}<aside class="margin-note">${kicker('Balance-sheet note')}<h2>${esc(asset.symbol)} concentration</h2><p>${esc(asset.commentary)}</p><div class="fact-list compact">${fact(fixed(asset.hhi, 0), 'HHI / 10,000')}${fact(pct(asset.supplyShare), 'Supply share, summed disclosures')}</div></aside></div>
    <div class="stats-row">${fact(money(asset.mark), 'All listed holdings at spot')}${fact(money(asset.knownPnl), 'Aggregate PnL, disclosed bases')}${fact(signed(asset.knownCushion), 'Cushion, disclosed bases')}${fact(asset.known + ' / ' + asset.rows.length, 'Known entry values')}</div>
    <h2 class="subhead">Company stress ledger <small>${esc(asset.symbol)}</small></h2><p class="method">Spot ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(asset.spot)} as of ${utc(asset.spotAt)}. Stress columns show the USD decrease in the crypto holding.</p>
    ${table(['Company', 'Units', 'Entry cost', 'Spot mark', 'PnL', 'Cushion', '−30% loss', '−50% loss'], asset.rows.map(v => [v.name, new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(v.holdings), money(v.cost), money(v.mark), money(v.pnl), signed(v.cushion), money(v.stresses[0].loss), money(v.stresses[1].loss)]))}
    <div class="notes"><div>${kicker('Method')}<h2>Coverage matters</h2></div><div><p>${esc(t.caveat)}</p><p>The listed positions account for ${pct(asset.listedCoverage)} of the provider’s aggregate units. Cushion is (mark − entry) / mark. A negative cushion places spot below the disclosed break-even level.</p></div></div>`;
}
function studio(e, q, origin) {
  const id = Object.hasOwn(chartInfo, q.get('chart')) ? q.get('chart') : 'survival';
  const format = ['markdown', 'substack', 'thread'].includes(q.get('format')) ? q.get('format') : 'markdown';
  const snippet = embedSnippet(id, origin);
  const copy = (target, title) => `<button class="button copy" type="button" data-copy="${target}">${icon('copy')} ${title}</button>`;
  const formats = { markdown: 'Markdown', substack: 'Substack HTML', thread: 'X thread' };
  return sectionHead('Tools / Publication', 'Writer’s', 'studio.', 'Publish the research in your own story. Each embed carries its source and observation time, and each export uses the figures in this edition.') +
    `<div class="studio-grid"><section><h2>Embed a chart</h2><div class="choices">${Object.keys(chartInfo).map(k => `<a ${k === id ? 'aria-current="true"' : ''} href="/studio?chart=${k}&amp;format=${format}">${k}</a>`).join('')}</div><iframe class="preview" src="/embed/${id}" title="Preview of ${esc(chartInfo[id].label)}"></iframe><label class="control-label" for="embed-code">Iframe embed code</label><textarea id="embed-code" data-chart="${id}" rows="3" readonly>${esc(snippet)}</textarea>${copy('embed-code', 'Copy embed code')}</section>
    <section><h2>Weekly research export</h2><div class="choices">${Object.entries(formats).map(([k, v]) => `<a ${k === format ? 'aria-current="true"' : ''} href="/studio?chart=${id}&amp;format=${k}">${v}</a>`).join('')}</div><label class="control-label" for="report-text">${esc(formats[format])} edition</label><textarea class="export-text" id="report-text" data-format="${format}" readonly>${esc(report(e, format))}</textarea><div class="actions">${copy('report-text', 'Copy ' + (format === 'markdown' ? 'Markdown report' : formats[format]))}<a class="text-link" download href="/api/export/${format}">${icon('down')} Download</a></div><p class="method">${format === 'substack' ? 'Copy into Substack’s editor to paste formatted paragraphs and source links. The download contains standalone HTML.' : 'The export includes the publication timestamp, findings and source attribution.'}</p></section></div><div id="copy-status" role="status"></div>`;
}

export function page(path, e, status, query, origin) {
  const section = path === '/' ? executive(e) : path === '/survival' ? survival(e, query) : path === '/rotation' ? rotation(e, query) : path === '/treasury' ? treasury(e, query) : studio(e, query, origin);
  const stamp = utc(e.capturedAt);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#fbf8f1"><title>${navigation[path]} | Solana Pulse Atlas</title><link rel="icon" href="/mark.svg" type="image/svg+xml"><link rel="stylesheet" href="/paper.css"><script defer src="/reader.js"></script></head><body>
  <a class="skip" href="#reading">Skip to research</a><div class="shell"><header class="mast"><div class="identity">${brand()}<div class="brand-note">Independent onchain<br>research journal</div></div><div class="mast-actions"><span id="freshness" class="badge ${status.mode === 'LIVE' ? 'live' : ''}" data-mode="${status.mode}" title="${esc(status.message || stamp)}"><i></i><span>${status.mode} <time datetime="${e.capturedAt}">${stamp}</time></span></span><button id="refresh" class="refresh" type="button" aria-label="Refresh live data">${icon('refresh')} <span>Refresh</span></button></div></header>
  <nav aria-label="Research sections">${Object.entries(navigation).map(([url, name]) => `<a href="${url}"${url === path ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav>${status.message ? `<p class="fallback" role="status">${esc(status.message)}</p>` : ''}<span class="sr" id="refresh-msg" role="status"></span><main id="reading">${section}${sources(e)}</main>
  <footer class="footer"><span>Solana <i>Pulse</i> Atlas</span><p>Powered by <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko</a> &amp; <a href="https://www.geckoterminal.com/solana/pools" target="_blank" rel="noreferrer">GeckoTerminal</a></p></footer></div></body></html>`;
}
