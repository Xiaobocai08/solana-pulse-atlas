# Solana Pulse Atlas

**An onchain research journal for editors, ecosystem researchers and launchpad builders.** A pool can survive in a trending feed while its reserves thin out. A sector can gain market share even when few of its tokens outperform SOL. A treasury can disclose its holdings while leaving its cost basis unknown. The Atlas gives a writer the counts, denominators and source records behind all three stories.

This is an original project for the Long Tail Analytics, Data & Media track. The dataset, longitudinal panel, analytics, editorial interface and publishing studio were built for this entry. The app runs on Node 22 with built-in modules, bundled CSS and inline SVG. The supplied edition works offline.

## Run the journal

From this directory, start the local server.

```sh
node --v8-pool-size=1 src/server.mjs
```

Open **http://127.0.0.1:4173**. The verified snapshot ships with the application. There are no package installation or build steps — only Node 22+ is required.

### Three-minute judge walkthrough

1. **Executive brief** — Read the youngest cohort’s numerator and denominator. The field plate plots the observed reserve distribution of five venue families. Each rug mark represents a measured pool, and the ridges smooth log10 reserves with a 0.31-decade Gaussian bandwidth.
2. **Launchpad survival** — Switch trading venue, compare three floors and inspect the underlying pool rows. The fixed launch panel follows the same addresses across captures and records first detections of a half-reserve loss.
3. **Narrative rotation** — Compare market-cap and volume shares. Read the weekly share change and compare it with the proportion of eligible tokens beating SOL.
4. **Treasury risk** — Switch between SOL, BTC and ETH. Look up a company and compare its entry cost, spot mark, break-even cushion and losses under two spot shocks.
5. **Writer’s studio** — Select a chart, copy the iframe, then export the same edition to Markdown, rich HTML for Substack or a five-post X thread. The report downloads are standalone files.

### Editorial Screenshots

![Executive brief — Liquidity ridgelines and headline signals](screenshots/01-executive.png)
![Launchpad survival — Liquidity depth by pool age and venue filter](screenshots/02-survival.png)
![Narrative rotation — Sector market-cap vs volume share and weekly brief](screenshots/03-rotation.png)
![Writer’s studio — Live embeddable charts and Markdown / Substack / X exports](screenshots/04-studio.png)

## How CoinGecko API is used

- The tracked basket is an editorial selection from the first 250 results in CoinGecko’s Solana ecosystem category. Each eligible ID belongs to exactly one sector. The markets endpoint supplies cap, volume and 24h/7d/30d price changes. Historical daily market-cap observations provide the week’s two matched UTC endpoints. [Market data](https://docs.coingecko.com/reference/coins-markets) · [Historical caps](https://docs.coingecko.com/reference/coins-id-market-chart).
- The BTC, ETH and SOL company endpoints supply reported units, company names, supply percentages, entry costs and source marks. A single spot query supplies the three prices used to revalue holdings, with provider update timestamps. [Public treasuries](https://docs.coingecko.com/reference/companies-public-treasury) · [Simple price](https://docs.coingecko.com/reference/simple-price).
- Every normalized observation points to a source in `data/verified_research_snapshot.json` or carries its own exact observation time and URL. The edition timestamp records completion. Source timestamps record reception. Provider timestamps are retained where available.

## How Solana is used

GeckoTerminal’s Solana network supplies creation times, venue identifiers, pool addresses, reserve USD, 24h volume, buy/sell counts and 24h price change. Eight feed pages cover new, trending and network-ranked pools plus ranked Raydium, PumpSwap, Pump.fun, Meteora and Orca pools. Duplicate addresses contribute once. The newest successful feed measurement supplies the values and all feed memberships are preserved. The fixed panel is seeded from positive-reserve pools on the new-pool feed and revisited by address through the multi-pool endpoint. [GeckoTerminal API](https://api.geckoterminal.com/docs/index.html).

## Reading the numbers

| Research measure | Computation and interpretation |
| --- | --- |
| Liquidity floors | Count of measurable pools above each USD threshold divided by the age/venue sample. Age bands are left-inclusive at 1, 7 and 30 days. An empty band displays a dash. |
| Half-life and attrition | Kaplan–Meier time from enrollment to the first observed reserve ≤50% of that address’s initial reserve. Missing data ends follow-up at the last known reserve. Median remains open until estimated survival reaches 50%. Report includes exposure in pool-days and detections per 100 pool-days. |
| Churn and skew | Summed 24h volume / summed positive reserves on matched pools. Skew is 100 × (buys − sells) / (buys + sells) on measured trade counts. |
| Rotation | Current cap and volume shares use the tracked universe. Seven-day shifts compare actual midnight market caps of the same assets on both dates. Velocity is volume/cap. Relative attention is volume share/cap share. Sector returns use current-cap weights over assets with a measured return. |
| Breadth | Fraction of eligible non-SOL basket members with seven-day price return strictly greater than SOL’s. Global asset figures include activity on other chains. |
| Corporate concentration | For each asset, HHI is the sum of squared company percentage shares of listed units, from 0 to 10,000. Aggregate supply share sums provider-reported company supply percentages, subject to rounding. Source-level cap dominance and listed-versus-provider coverage are retained separately. |
| Cushion and stress | Spot mark = units × spot. PnL = mark − disclosed cost. Cushion = PnL / mark. Zero and missing entry values are treated as undisclosed. A 30% or 50% spot shock removes that fraction of the holding’s mark. |

Ranking and trending favor visible, active pools. Each pool is a distinct address and one token can trade in multiple venues. A PumpSwap venue label alone does not establish a verified Pump.fun graduation. The fixed panel has a specific enrollment time and finite follow-up. Weekly cap shifts can reflect repricing or issuance. Treasury stress covers the crypto position and omits corporate debt, other assets and hedges.

## Capture, fallback and refresh

```sh
node --v8-pool-size=1 scripts/capture.mjs
node --v8-pool-size=1 --test --test-concurrency=1
```

Live capture uses direct HTTPS (`ATLAS_PROXY=direct`) by default. Set `ATLAS_PROXY=http://host:port` if running behind an HTTP CONNECT proxy. `HOST` and `PORT` configure the listener. `.env.example` lists the optional settings. Node can load them with `node --env-file=.env src/server.mjs`.

The startup badge reads **VERIFIED SNAPSHOT** with the edition’s UTC time. **Refresh** fetches current feeds, markets, spots and holdings, revisits the fixed panel and atomically publishes the new edition. Completed daily historical points for the same comparison dates retain their original sources. A successful server refresh shows **LIVE** for 15 minutes. An upstream failure retains the entire last verified file and its timestamp. An embed re-reads the edition every five minutes and can trigger a stale refresh on the server. All browser assets are same-origin.

## Publishing and HTTP routes

To repeat the browser acceptance pass with a development installation of Playwright CLI and Chrome, run these commands from the project root with the journal running. The CLI uses a single headless browser and switches viewports sequentially.

```sh
playwright-cli --session=pulse-atlas open http://127.0.0.1:4173 --browser=chrome --config=scripts/playwright.config.json
playwright-cli --session=pulse-atlas run-code --filename=scripts/verify-browser.js
playwright-cli --session=pulse-atlas close
```

| Route | Output |
| --- | --- |
| `/`, `/survival`, `/rotation`, `/treasury`, `/studio` | Server-rendered reading and publishing pages |
| `/api/status`, `/api/research` | Edition status and complete computed research |
| `/api/survival`, `/api/rotation`, `/api/treasury` | Per-module JSON |
| `POST /api/refresh` | Coalesced refresh and resulting status |
| `/data/verified_research_snapshot.json` | Normalized source evidence and panel history |
| `/embed/survival`, `/embed/rotation`, `/embed/treasury` | Independent, frameable HTML charts with inline SVG |
| `/api/export/markdown`, `/api/export/substack`, `/api/export/thread` | Downloadable weekly reports |

Copy the iframe from the studio on the origin that will host it. A localhost snippet is viewable on the machine serving it. For email clients that strip iframes, the studio’s newsletter export carries the findings and source links as text and HTML.

See [the edition report](PULSE_ATLAS_REPORT.md) for measured findings and local verification. The MIT license covers the software. Market and onchain observations retain their provider attribution.
