import { CG, GT, DAY, feeds, sectors, number, nonnegative } from './catalog.mjs';
import { makeReader } from './network.mjs';

function requireData(condition, label) {
  if (!condition) throw new Error('Incomplete upstream evidence (' + label + ')');
}

function poolRow(item, source, feed) {
  const a = item.attributes ?? {};
  const address = a.address;
  const dex = item.relationships?.dex?.data?.id;
  const reserve = nonnegative(a.reserve_in_usd);
  const createdAt = a.pool_created_at;
  if (!address || !dex || !Number.isFinite(Date.parse(createdAt)) || Date.parse(createdAt) > Date.parse(source.capturedAt) || reserve === null) return null;
  return {
    address, name: a.name, dex, createdAt, reserve, volume: nonnegative(a.volume_usd?.h24),
    buys: nonnegative(a.transactions?.h24?.buys), sells: nonnegative(a.transactions?.h24?.sells),
    change24: number(a.price_change_percentage?.h24), source: feed, feeds: [feed]
  };
}

async function readPools(read, sources) {
  const unique = new Map();
  const coverage = [];
  for (const [feed, path] of feeds) {
    const { body, source } = await read(GT + '/' + path + '?page=1');
    requireData(Array.isArray(body.data) && body.data.length, feed);
    sources[feed] = source;
    let usable = 0;
    const accepted = [];
    for (const item of body.data) {
      const row = poolRow(item, source, feed);
      if (!row) continue;
      usable++;
      accepted.push(row);
      const previous = unique.get(row.address);
      if (previous) row.feeds = [...new Set([...previous.feeds, feed])];
      unique.set(row.address, row);
    }
    requireData(usable > 0, feed + ' fields');
    coverage.push({ feed, returned: body.data.length, usable, accepted });
  }
  return { pools: [...unique.values()], coverage: coverage.map(({ accepted, ...c }) => c), launches: coverage[0].accepted };
}

async function followPanel(previous, launches, read, sources) {
  if (!previous?.panel?.length) {
    return launches.filter(p => p.reserve > 0 && Date.parse(sources.new.capturedAt) - Date.parse(p.createdAt) < DAY)
      .slice(0, 20).map(p => ({
        address: p.address, dex: p.dex, name: p.name, createdAt: p.createdAt,
        observations: [{ at: sources.new.capturedAt, url: sources.new.url, reserve: p.reserve }]
      }));
  }
  const panel = structuredClone(previous.panel);
  const { body, source } = await read(GT + '/pools/multi/' + panel.map(p => p.address).join(','));
  requireData(Array.isArray(body.data), 'panel follow-up');
  sources.panel = source;
  const observed = new Map(body.data.map(p => [p.attributes.address, nonnegative(p.attributes.reserve_in_usd)]));
  for (const member of panel) {
    member.observations.push({ at: source.capturedAt, url: source.url, reserve: observed.get(member.address) ?? null });
  }
  return panel;
}

function coinRow(a, sector) {
  return {
    id: a.id, name: a.name, symbol: a.symbol, sector, updatedAt: a.last_updated, source: 'markets',
    cap: nonnegative(a.market_cap), volume: nonnegative(a.total_volume), price: nonnegative(a.current_price),
    r24: number(a.price_change_percentage_24h_in_currency ?? a.price_change_percentage_24h),
    r7: number(a.price_change_percentage_7d_in_currency), r30: number(a.price_change_percentage_30d_in_currency)
  };
}

async function readMarkets(read, sources, previous) {
  const { body, source } = await read(CG + '/coins/markets?vs_currency=usd&category=solana-ecosystem&per_page=250&page=1&price_change_percentage=24h,7d,30d');
  requireData(Array.isArray(body) && body.length, 'Solana market basket');
  sources.markets = source;
  const listed = new Map(body.map(a => [a.id, a]));
  const tokens = [];
  for (const sector of sectors) {
    for (const id of sector.ids) {
      if (listed.has(id)) tokens.push(coinRow(listed.get(id), sector.id));
    }
    requireData(tokens.some(t => t.sector === sector.id && t.cap > 0), sector.name);
  }
  requireData(tokens.some(t => t.id === 'solana' && t.r7 !== null), 'SOL benchmark');
  const close = Date.parse(source.capturedAt.slice(0, 10) + 'T00:00:00Z');
  for (const token of tokens) {
    const key = 'history-' + token.id;
    const cached = previous?.tokens.find(t => t.id === token.id);
    if (cached?.caps.some(([t]) => t === close) && cached.caps.some(([t]) => t === close - 7 * DAY)) {
      token.caps = cached.caps;
      sources[key] = previous.sources[key];
    } else {
      const series = await read(CG + '/coins/' + token.id + '/market_chart?vs_currency=usd&days=8&interval=daily');
      requireData(Array.isArray(series.body.market_caps), key);
      token.caps = series.body.market_caps.filter(([t, v]) => t % DAY === 0 && t <= close && number(v) > 0);
      sources[key] = series.source;
    }
    token.historySource = key;
  }
  return tokens;
}

async function readTreasuries(read, sources) {
  const result = {};
  for (const id of ['bitcoin', 'ethereum', 'solana']) {
    const key = 'treasury-' + id;
    const url = CG + '/companies/public_treasury/' + id;
    let first;
    try { first = await read(url); }
    catch (error) {
      if (id !== 'solana' || ![400, 404].includes(error.status)) throw error;
      sources[key] = { url, capturedAt: new Date().toISOString(), status: error.status };
      result[id] = { source: key, unavailable: true };
      continue;
    }
    const body = first.body;
    requireData(Array.isArray(body.companies) && body.companies.length && nonnegative(body.total_holdings) > 0 && nonnegative(body.market_cap_dominance) !== null, key);
    sources[key] = first.source;
    const companies = [];
    let rows = body.companies;
    let page = 1;
    while (rows.length) {
      const pageKey = page === 1 ? key : key + '-' + page;
      for (const a of rows) {
        requireData(a.name && nonnegative(a.total_holdings) !== null, pageKey + ' company');
        companies.push({ name: a.name, symbol: a.symbol, country: a.country, holdings: nonnegative(a.total_holdings),
          entry: nonnegative(a.total_entry_value_usd), providerMark: nonnegative(a.total_current_value_usd),
          supplyShare: nonnegative(a.percentage_of_total_supply), source: pageKey });
      }
      if (rows.length < 250) break;
      page++;
      const more = await read(url + '?per_page=250&page=' + page);
      sources[key + '-' + page] = more.source;
      requireData(Array.isArray(more.body.companies), 'treasury pagination');
      rows = more.body.companies;
    }
    result[id] = { source: key, totalHoldings: number(body.total_holdings), providerValue: number(body.total_value_usd),
      marketCapDominance: number(body.market_cap_dominance), companies };
  }
  return result;
}

export async function capture(previous = null, read = makeReader()) {
  const startedAt = new Date().toISOString();
  const sources = {};
  const { pools, coverage, launches } = await readPools(read, sources);
  const panel = await followPanel(previous, launches, read, sources);
  requireData(panel.length, 'new-pool panel');
  const tokens = await readMarkets(read, sources, previous);
  const treasuries = await readTreasuries(read, sources);
  const spot = await read(CG + '/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_last_updated_at=true');
  sources.spot = spot.source;
  const prices = {};
  for (const id of ['bitcoin', 'ethereum', 'solana']) {
    requireData(number(spot.body[id]?.usd) > 0 && number(spot.body[id]?.last_updated_at) > 0, id + ' spot');
    prices[id] = { usd: spot.body[id].usd, updatedAt: new Date(spot.body[id].last_updated_at * 1000).toISOString(), source: 'spot' };
  }
  return { schemaVersion: 1, startedAt, capturedAt: new Date().toISOString(), sources, coverage, pools, panel, tokens, treasuries, prices };
}
