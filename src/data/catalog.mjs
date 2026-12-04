export const CG = 'https://api.coingecko.com/api/v3';
export const GT = 'https://api.geckoterminal.com/api/v2/networks/solana';
export const DAY = 86_400_000;

// Editorial groupings. Every included ID must also occur in CoinGecko's Solana category.
export const sectors = [
  { id: 'core', name: 'Core infrastructure', short: 'Core', ids: ['solana', 'pyth-network'] },
  { id: 'defi', name: 'DeFi, DEX & perps', short: 'DeFi', ids: ['jupiter-exchange-solana', 'raydium', 'orca'] },
  { id: 'depin', name: 'DePIN & compute', short: 'DePIN', ids: ['render-token', 'grass', 'helium'] },
  { id: 'staking', name: 'Liquid staking', short: 'Staking', ids: ['jito-staked-sol', 'msol', 'jupiter-staked-sol'] },
  { id: 'memes', name: 'Memecoins', short: 'Memes', ids: ['bonk', 'dogwifcoin', 'fartcoin'] },
  { id: 'stable', name: 'Stablecoins', short: 'Stables', ids: ['usd-coin', 'tether'] },
  { id: 'rwa', name: 'RWA & tokenized gold', short: 'RWA / gold', ids: ['pax-gold', 'ondo-us-dollar-yield'] }
];

export const feeds = [
  ['new', 'new_pools'], ['trending', 'trending_pools'], ['top', 'pools'],
  ['raydium', 'dexes/raydium/pools'], ['pumpswap', 'dexes/pumpswap/pools'],
  ['pump-fun', 'dexes/pump-fun/pools'], ['meteora', 'dexes/meteora/pools'],
  ['orca', 'dexes/orca/pools']
];

export function number(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

export function nonnegative(value) {
  const n = number(value);
  return n !== null && n >= 0 ? n : null;
}
