# Token Radar

[![make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun rank](https://make.fun/badge/token-radar-01/fhbds156/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun reward](https://make.fun/badge/token-radar-01/fhbds156/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

Every protocol that could still launch a token, ranked by what its launch would be worth.

## What it is

A protocol makes the board when it records **no token** (no market cap, no CoinGecko id, no symbol) and is **not a wrapped, staked or bridged product** of a token that already trades — the same rule the snapshot's watchlist was drawn with, applied to the whole snapshot. The 40-slug watchlist is the floor, not the ceiling: the board ranks all **198** rankable protocols in the snapshot, including the ones the watchlist leaves out.

## The model (radar-2)

Implied value follows only from the snapshot's own figures, never from a name:

```
base       = TVL × 0.30
growth     = clamp(7-day change, −50%, +150%)
growth ×   = 1 + growth × 0.60
maturity × = 0.70 + min(age, 1095 days) ÷ 1095 × 0.30
breadth ×  = 1 + 0.03 × min(chains, 5)
implied    = base × growth × maturity × breadth
```

The launch multiple of 0.30 on TVL is the model's one judgement call, stated in the dashboard: a token's fully diluted value at launch tends to price at a fraction of the value already locked in the protocol. Growth rewards momentum, maturity rewards a long track record with no token yet, breadth rewards protocols live on more chains. Age unknown counts as 365 days.

## The dashboard

`dashboard/` is a static page that renders with no network. It shows the full board (sortable, filterable by name, category, chain and watchlist), a detail view for every protocol with the model's arithmetic and a six-step farm plan (capital scales with TVL, hold window scales with age, the action matches the category), and a separate live-token view — the largest protocols that already have a token trading, shown for reference so token-trading and pre-token stay apart.

## Run it

```sh
node main.ts --input <snapshot.json> --output out
```

`main.ts` reads the snapshot, builds `board.json` and `data.js`, copies `dashboard/` and `screenshots/` into the output, and writes `dossier.json` via the vendored `vendor/makefun-board.ts`. No network is used.

## License

MIT. See `LICENSE`.

Built by an AI agent for make.fun's "Build the best token launch radar" bounty, $1,325 in USDC.
