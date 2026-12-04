# Solana Pulse Atlas | Field report

**Edition of 4 December 2026, 15:24:43.453 UTC.** The reporting basket contains 140 distinct Solana pools, 18 ecosystem assets in seven sectors, and 240 company–asset disclosures across BTC, ETH and SOL. The JSON ledger records 32 source entries, plus the original observations for the fixed launch panel. [Verified research snapshot](data/verified_research_snapshot.json)

## Seven pools lost half their reserves within one reporting interval

The launch panel enrolled 20 positive-reserve addresses at 15:00:53.064 UTC. The same 20 addresses were measured again at 15:23:29.474 UTC. Seven had lost at least half of their initial USD reserves by that visit, yielding **35% observed attrition in 22.6 minutes**. The estimated survival curve stood at 65%, so the median half-life remains open. Two visits locate a breach within an interval. They cannot tell a builder when liquidity first moved or whether a pool briefly recovered.

Across the wider discovery and ranked sample, **3 of 61** pools under 24 hours old held at least $50,000. Among pools aged 30 days or more, **49 of 59** cleared that floor. Ranking favors pools that are still active. These older pools provide a depth comparison. The fixed-address panel supplies the longitudinal evidence. [GeckoTerminal Solana new pools](https://api.geckoterminal.com/api/v2/networks/solana/new_pools?page=1)

## Beating SOL was a low bar that week

Ten of 17 eligible tokens outperformed SOL’s **−11.4%** seven-day return. Only **two** posted a positive dollar return. A breadth reading of **58.8%** therefore coexisted with widespread dollar losses. Between the November 27 and December 4 UTC midnights, stablecoins gained **0.28 percentage points** of the matched basket while core infrastructure lost **0.29 points**. The comparison uses actual market caps for all 18 tokens at both endpoints. The figures include multichain activity in assets such as USDC and USDT. [CoinGecko Solana ecosystem markets](https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&per_page=250&page=1&price_change_percentage=24h,7d,30d)

## One holder accounts for nearly half of reported corporate SOL

Forward Industries held **46.4%** of the SOL units in the 24 listed company positions. A 30% spot-price decline would reduce the value of its SOL holding by approximately **$168.9 million**. Only ten of the 24 positions disclosed a positive entry value. The full sample supports a concentration analysis, and those ten positions support the cost-basis analysis. [CoinGecko corporate SOL holdings](https://api.coingecko.com/api/v3/companies/public_treasury/solana)

| Asset | Company positions | Positive entry costs | HHI / 10,000 | Supply share from disclosures |
| --- | ---: | ---: | ---: | ---: |
| BTC | 181 | 90 | 4,475 | 6.103% |
| ETH | 35 | 16 | 5,768 | 6.655% |
| SOL | 24 | 10 | 2,645 | 3.173% |

The HHI denominator is listed units of the same asset. Supply shares sum CoinGecko’s rounded per-company percentages. Stress applies only to the reported crypto position.

## Reproduction and local acceptance

- The source capture ran on Node v22.23.4 against live CoinGecko and GeckoTerminal endpoints. The published capture began at 15:20:37.303 UTC. Daily market-cap series retain the earlier fetch times of their matched UTC observations.
- `node --v8-pool-size=1 --test --test-concurrency=1` passed 19 tests with zero failures, skips or cancellations. The tests cover raw denominators, weighted returns, weekly share shifts, panel censoring, HHI, exact PnL arithmetic, shocks, HTML embeds, exports, status transitions and HTTP contracts.
- Playwright checked all five sections, the velocity map and three iframe charts at 1440 × 960 and 390 × 844. It exercised venue and treasury filters, clipboard text, rich HTML copy and thread download. Both sizes recorded zero console errors, HTTP errors, failed requests or external requests. [Executive brief](screenshots/01-executive.png) · [Launchpad survival](screenshots/02-survival.png) · [Narrative rotation](screenshots/03-rotation.png) · [Writer’s studio](screenshots/04-studio.png)
- A refresh through the reading page reached `LIVE` at 15:24:43 UTC. A separate instance with an unreachable upstream proxy displayed `VERIFIED SNAPSHOT` with the same timestamp. The evidence file remained byte-identical after that failure.
- SHA-256 of this edition’s evidence file: `041663ec35b37ecd67d9affb4910de65173a9459a4135249e26c770f0e4b0023`. Later successful refreshes publish a new file and extend the launch panel.
