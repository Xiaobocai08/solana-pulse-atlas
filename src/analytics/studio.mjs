import { studySurvival } from './survival.mjs';
import { studyRotation } from './rotation.mjs';
import { studyTreasuries } from './treasuries.mjs';
import { chartInfo, rotationChart, survivalChart, treasuryChart } from './charts.mjs';
import { duration, escapeHtml as esc, fixed, money, pct, signed, utc } from './format.mjs';

export function makeEdition(snapshot) {
  return { capturedAt: snapshot.capturedAt, sources: snapshot.sources, coverage: snapshot.coverage,
    survival: studySurvival(snapshot), rotation: studyRotation(snapshot), treasury: studyTreasuries(snapshot) };
}

export function chartFor(id, edition) {
  if (id === 'survival') return survivalChart(edition.survival.buckets);
  if (id === 'rotation') return rotationChart(edition.rotation);
  if (id === 'treasury') return treasuryChart(edition.treasury.assets.find(a => a.id === edition.treasury.leadId));
  return null;
}

export function embedHtml(id, edition, mode) {
  const info = chartInfo[id];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="300"><title>${esc(info.label)} | Solana Pulse Atlas</title><style>
  *{box-sizing:border-box}body{margin:0;background:#fbf8f1;color:#202c29;font:14px Georgia,serif}figure{max-width:720px;margin:0 auto;padding:16px 18px}header,footer{font:10px/1.5 Consolas,monospace;text-transform:uppercase;letter-spacing:.06em}header{color:#146355}h1{font:normal clamp(22px,4.5vw,35px)/1.08 Georgia,serif;margin:5px 0 8px}svg{width:100%;display:block;max-height:255px}figcaption{margin:9px 0;line-height:1.4}footer{border-top:1px solid #a6aa9b;padding-top:7px;color:#455349}a{color:inherit}</style></head><body><figure><header>Solana Pulse Atlas · ${esc(mode)} · ${utc(edition.capturedAt)}</header><h1>${esc(info.title)}</h1>${chartFor(id, edition)}<figcaption>${esc(info.caption)}${id === 'treasury' ? ' Asset: ' + esc(edition.treasury.leadId) + '.' : ''}</figcaption><footer>Source · <a href="${id === 'survival' ? 'https://www.geckoterminal.com/solana/pools' : 'https://www.coingecko.com/en/api'}" target="_blank" rel="noreferrer">${id === 'survival' ? 'GeckoTerminal' : 'CoinGecko'}</a></footer></figure></body></html>`;
}

export const embedSnippet = (id, origin) => `<iframe src="${origin}/embed/${id}" title="Solana Pulse Atlas — ${chartInfo[id].label}" width="100%" height="440" loading="lazy" style="border:0"></iframe>`;

function reportSections(e) {
  const s = e.survival, r = e.rotation, t = e.treasury;
  const half = s.panel.halfLifeDays === null ? 'The panel median has not been reached.' : 'The estimated median detection time was ' + duration(s.panel.halfLifeDays) + '.';
  return [
    ['Launchpad liquidity', [s.retail, s.builders, s.flow, `Panel follow-up covers ${duration(s.panel.maxDays)} at most. ${s.panel.events} first half-reserve losses were observed. ${half}`]],
    ['Narrative rotation', [r.brief, r.attentionNote, `Weekly comparison runs from ${utc(r.start)} to ${utc(r.end)}.`]],
    ['Corporate treasury risk', t.assets.map(a => a.unavailable ? `${a.symbol} holdings are unavailable from this source.` : `${a.commentary} HHI is ${fixed(a.hhi, 0)}. A 50% shock would reduce the listed holdings’ value by ${money(a.mark * 0.5)}.`)],
    ['Method & limitations', [s.caveat, r.caveat, t.caveat]]
  ];
}

export function report(e, format = 'markdown') {
  const stamp = utc(e.capturedAt);
  const s = e.survival, r = e.rotation, t = e.treasury;
  if (format === 'thread') {
    const a = t.assets.find(v => v.id === t.leadId), young = s.buckets[0];
    return [
      `1/5 Solana Pulse Atlas · ${stamp}. This week’s field notes cover ${s.all.n} pools, ${r.tokens.length} ecosystem assets and ${t.count} company–asset disclosures.`,
      `2/5 ${young.thresholds[1].hits}/${young.n} sampled pools under 24h clear $50k. Ranked and trending feeds favor visible pools. The fixed launch panel has ${s.panel.events} observed half-reserve losses.`,
      `3/5 ${r.leader ? r.leader.name + ' led the seven-day share change (' + signed(r.leader.shift, ' pp') + '). ' : ''}${r.breadth.beats}/${r.breadth.eligible} eligible tokens beat SOL. Figures use global asset markets.`,
      `4/5 ${a.top.name} holds ${pct(a.top.share)} of listed corporate ${a.symbol}. A 30% spot drawdown takes ${money(a.top.stresses[0].loss)} off this holding.`,
      '5/5 Sources: CoinGecko market caps and public company treasuries, plus GeckoTerminal Solana pools. Cost-basis coverage varies by company. https://www.coingecko.com/en/api https://www.geckoterminal.com/solana/pools'
    ].join('\n\n');
  }
  const sections = reportSections(e);
  const sources = Object.entries(e.sources);
  if (format === 'substack') return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Solana Pulse Atlas | Weekly research brief</title></head><body><article><h1>Solana Pulse Atlas</h1><p>Weekly research brief · ${stamp}</p>${sections.map(([title, paras]) => `<h2>${esc(title)}</h2>${paras.map(p => '<p>' + esc(p) + '</p>').join('')}`).join('')}<h2>Source ledger</h2><ul>${sources.map(([key, v]) => `<li><a href="${esc(v.url)}">${esc(key)}</a> · ${utc(v.capturedAt)}</li>`).join('')}</ul></article></body></html>`;
  return `# Solana Pulse Atlas\n\nWeekly research brief · ${stamp}\n\n` + sections.map(([title, paras]) => `## ${title}\n\n${paras.join('\n\n')}`).join('\n\n') +
    '\n\n## Source ledger\n\n' + sources.map(([key, v]) => `- [${key}](${v.url}) · ${utc(v.capturedAt)}`).join('\n') + '\n';
}
