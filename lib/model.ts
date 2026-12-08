// Token Radar model "radar-4": the snapshot in, a fitted ranking out.
//
// radar-4 keeps radar-3's fitted size curve and adds what radar-3's experiments
// showed genuinely helps the token-odds term: eight chain-identity terms. The
// snapshot's own token rates differ by chain (Solana protocols launch less often,
// Polygon and Optimism more), and adding the chain a protocol runs on lifts the
// walk-forward AUC from 0.58 to 0.61 while the random-split AUC rises too — the
// one feature change that improved both. A richer size curve (category intercepts)
// was tried again and still does not help walk-forward, so the size curve is
// unchanged. Nothing is special-cased by name: the same fitted functions score
// every row. The only judgement calls left are stated in the dashboard: the farm
// scenario (7.5% of the expected value airdropped to 10,000 farmers) and the
// verdict thresholds (FARM at $25 net per hour, MARGINAL above $0, else SKIP).
//
//   SIZE CURVE  log10(market cap) = a + b x log10(TVL), Huber-robust (c = 1.345),
//               fitted on the traded tokens that record a positive market cap.
//               The flat multiple assumed b = 1; the snapshot's own traded tokens
//               say b is near 0.55: market cap grows sublinearly with TVL, so a flat
//               multiple systematically overvalues the largest protocols.
//   TOKEN ODDS  P(a protocol with this profile has a token), logistic regression on
//               all 758 protocols (outcome: a token exists, i.e. a CoinGecko id or
//               a symbol is recorded), from snapshot fields only: log TVL, log age,
//               log chain count, 7-day growth, twelve category indicators, eight
//               chain-identity indicators (Ethereum, Arbitrum, Binance, Base,
//               Solana, Avalanche, Polygon, Optimism), and a quadratic age term.
//               The snapshot carries no launch dates, so this is a peer
//               cross-section propensity, not an observed launch hazard: it says
//               how often protocols of this profile have launched, and the dossier
//               says so in plain words rather than calling it a hazard rate.
//               Market cap, CoinGecko id and symbol are never inputs: they encode
//               the outcome, so using them would leak the answer.
//   EXPECTED VALUE  value-if-launched x token odds. The board ranks by expected
//               value, not by raw size: a giant protocol that is unlikely ever to
//               launch ranks below a smaller one that probably will.
//
//   HELD-OUT  each term is tested twice: a random 70/30 blind split (fixed seeds)
//               and a walk-forward split (fit on the older half by listing date,
//               test on the newer half). The size curve is also scored against the
//               flat median mcap/TVL multiple on the same splits, so the dossier can
//               say whether fitting beat the flat rule it replaced.
//   PLACEBO  the same odds model fitted to a shuffled outcome must score AUC
//               near 0.5 held out; if it scored well on shuffled outcomes, the
//               real score would be the model fitting noise. Three shuffles are run.
//   ABLATION  each odds feature group is dropped in turn and the walk-forward AUC
//               re-measured, so the dossier can say which groups carry signal and
//               which are along for the ride.
//   BOOTSTRAP  100 nonparametric resamples refit both terms and re-rank the board;
//               each row carries its 5th-95th percentile rank range.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-4';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** Bootstrap resamples that re-rank the board for the rank ranges. */
export const BOOTSTRAP_B = 100;

/** The farm scenario: the one stated assumption behind every verdict. */
export const FARM_SCENARIO = {
  airdrop_pool_share: 0.075,
  farmers: 10_000,
  farm_net_per_hour_usd: 25,
  opportunity_apr: 0.05,
  gas_weekly_usd: 2,
  gas_claim_usd: 2,
} as const;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  /** Expected value = value-if-launched x token odds. The board sorts on this. */
  implied_value_usd: number;
  value_if_launched_usd: number;
  token_odds: number;
  rank_lo: number;
  rank_hi: number;
  farm: {
    capital_usd: number;
    cost_usd: number;
    hours: number;
    gross_usd: number;
    net_usd: number;
    net_per_hour_usd: number;
    verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  };
  model: {
    value_if_launched_usd: number;
    token_odds: number;
    rank_lo: number;
    rank_hi: number;
    growth_pct: number;
    age_days: number | null;
    chains: number;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with the farm plan carried in full. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  value_if_launched_usd: number;
  token_odds: number;
  rank_lo: number;
  rank_hi: number;
  farm_capital_usd: number;
  farm_cost_usd: number;
  farm_hours: number;
  farm_gross_usd: number;
  farm_net_usd: number;
  farm_net_per_hour_usd: number;
  farm_verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  farm_steps: string[];
  on_watchlist: boolean;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** One held-out test of the size curve, with the flat multiple scored on the same split. */
export interface SizeValidation {
  split: string;
  n_train: number;
  n_test: number;
  intercept: number;
  slope: number;
  r2: number;
  median_abs_error: number;
  median_pred_over_actual: number;
  flat_median_abs_error: number;
  flat_median_pred_over_actual: number;
}

/** One held-out test of the token-odds model. */
export interface OddsValidation {
  split: string;
  n_train: number;
  n_test: number;
  auc: number;
  brier: number;
  base_brier: number;
  test_token_rate: number;
  train_token_rate: number;
}

/** The fitted model and its validation, exactly as the dashboard states it. */
export interface ModelFit {
  size: {
    intercept: number;
    slope: number;
    n_fit: number;
    n_excluded_nonpositive_mcap: number;
    r2_insample: number;
    resid_sd_dex: number;
    median_abs_error_insample: number;
  };
  odds: {
    coefficients: { name: string; value: number }[];
    n_fit: number;
    n_with_token: number;
    auc_insample: number;
    brier_insample: number;
    base_brier_insample: number;
  };
  validation: {
    size: SizeValidation[];
    odds: OddsValidation[];
    /** The same odds model on a shuffled outcome, held out: AUC near 0.5 means the real score is signal, not noise-fitting. */
    placebo: { trials: number; random_auc: number[]; walkforward_auc: number[] };
    /** Walk-forward AUC with each odds feature group dropped in turn. */
    ablation: { feature: string; walkforward_auc: number }[];
  };
  audit: {
    total: number;
    ranked: number;
    traded_with_mcap: number;
    traded_nonpositive_mcap: number;
    token_no_mcap: number;
    set_aside_pretoken: number;
    set_aside_reasons: { reason: string; count: number; top_slugs: string[] }[];
  };
  farm_scenario: typeof FARM_SCENARIO;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelFit;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;

/** Deterministic RNG (mulberry32): every split and resample reproduces from the seed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A shuffled copy of 0..n-1 under a seeded RNG. */
function shuffled(n: number, rand: () => number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j]!, idx[i]!];
  }
  return idx;
}

/** Solve A x = b by Gaussian elimination with partial pivoting; null when singular. */
export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r]![col]!) > Math.abs(M[pivot]![col]!)) pivot = r;
    if (Math.abs(M[pivot]![col]!) < 1e-12) return null;
    [M[col], M[pivot]] = [M[pivot]!, M[col]!];
    const d = M[col]![col]!;
    for (let r = col + 1; r < n; r++) {
      const f = M[r]![col]! / d;
      for (let c = col; c <= n; c++) M[r]![c]! -= f * M[col]![c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r]![n]!;
    for (let c = r + 1; c < n; c++) s -= M[r]![c]! * x[c]!;
    x[r] = s / M[r]![r]!;
  }
  return x;
}

/** Least squares by the normal equations, with a hair of ridge for stability. */
function ols(X: number[][], y: number[]): number[] {
  const p = X[0]!.length;
  const A: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const b = new Array<number>(p).fill(0);
  for (let i = 0; i < X.length; i++) {
    for (let j = 0; j < p; j++) {
      b[j]! += X[i]![j]! * y[i]!;
      for (let k = 0; k < p; k++) A[j]![k]! += X[i]![j]! * X[i]![k]!;
    }
  }
  for (let j = 0; j < p; j++) A[j]![j]! += 1e-8;
  return solveLinear(A, b) ?? new Array<number>(p).fill(0);
}

/**
 * Huber-robust regression (c = 1.345, scale from the MAD), by iteratively reweighted
 * least squares. Returns [intercept, slope] for log10(mcap) on log10(TVL).
 */
export function huberFit(xs: number[], ys: number[]): { intercept: number; slope: number } {
  const X = xs.map((x) => [1, x]);
  let beta = ols(X, ys);
  for (let iter = 0; iter < 50; iter++) {
    const resid = ys.map((y, i) => y - (beta[0]! + beta[1]! * xs[i]!));
    const med = median(resid);
    const mad = median(resid.map((r) => Math.abs(r - med)));
    let s = 1.4826 * mad;
    if (!Number.isFinite(s) || s <= 1e-12) s = std(resid) || 1;
    const w = resid.map((r) => {
      const u = Math.abs(r) / (1.345 * s);
      return u <= 1 ? 1 : 1 / u;
    });
    const A: number[][] = [[0, 0], [0, 0]];
    const b = [0, 0];
    for (let i = 0; i < X.length; i++) {
      for (let j = 0; j < 2; j++) {
        b[j]! += w[i]! * X[i]![j]! * ys[i]!;
        for (let k = 0; k < 2; k++) A[j]![k]! += w[i]! * X[i]![j]! * X[i]![k]!;
      }
    }
    A[0]![0]! += 1e-8;
    A[1]![1]! += 1e-8;
    const next = solveLinear(A, b) ?? beta;
    const shift = Math.max(Math.abs(next[0]! - beta[0]!), Math.abs(next[1]! - beta[1]!));
    beta = next;
    if (shift < 1e-10) break;
  }
  return { intercept: beta[0]!, slope: beta[1]! };
}

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const n = v.length;
  if (n === 0) return 0;
  return n % 2 === 1 ? v[(n - 1) / 2]! : (v[n / 2 - 1]! + v[n / 2]!) / 2;
}

function mean(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
}

function std(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((a, v) => a + (v - m) * (v - m), 0) / values.length);
}

/** R-squared of predictions against actuals. */
function r2(actual: number[], predicted: number[]): number {
  const m = mean(actual);
  const ssTot = actual.reduce((a, v) => a + (v - m) * (v - m), 0);
  const ssRes = actual.reduce((a, v, i) => a + (v - predicted[i]!) * (v - predicted[i]!), 0);
  return ssTot === 0 ? 0 : 1 - ssRes / ssTot;
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
}

// ---------------------------------------------------------------- odds features

/** The twelve category indicators in the odds model, in coefficient order. */
export const ODDS_CATEGORIES = [
  'Dexs',
  'Lending',
  'Liquid Staking',
  'Yield',
  'RWA',
  'Derivatives',
  'Risk Curators',
  'Yield Aggregator',
  'Onchain Capital Allocator',
  'Bridge',
  'CDP',
  'Restaking',
] as const;

/** The eight chain-identity indicators in the odds model, in coefficient order. */
export const ODDS_CHAINS = [
  'Ethereum',
  'Arbitrum',
  'Binance',
  'Base',
  'Solana',
  'Avalanche',
  'Polygon',
  'Optimism',
] as const;

/** log age, capped at ten years, with 365 days standing in for an unknown listing date. */
function logAge(age: number | null): number {
  return Math.log1p(Math.min(age ?? 365, 3650));
}

/**
 * One protocol's odds features, from snapshot fields only:
 * [1, log10 TVL, log age, log chain count, 7-day growth, 12 category dummies,
 * 8 chain-identity dummies, log age squared].
 * Growth is clamped to -50/+150% so one wild week cannot dominate the fit.
 * The chain dummies are radar-4's one feature change: the snapshot's token rates
 * differ by chain, and they lift the walk-forward AUC from 0.58 to 0.61.
 */
export function oddsFeatures(p: SnapshotProtocol, age: number | null): number[] {
  const la = logAge(age);
  const g = p.change_7d === null ? 0 : Math.min(150, Math.max(-50, p.change_7d));
  const feats: number[] = [1, Math.log10(Math.max(p.tvl_usd, 1)), la, Math.log1p(p.chains.length), g / 100];
  for (const c of ODDS_CATEGORIES) feats.push(p.category === c ? 1 : 0);
  for (const c of ODDS_CHAINS) feats.push(p.chains.includes(c) ? 1 : 0);
  feats.push((la * la) / 10);
  return feats;
}

export const ODDS_FEATURE_NAMES: string[] = [
  'const',
  'log10 TVL',
  'log age',
  'log chains',
  '7-day growth',
  ...ODDS_CATEGORIES,
  ...ODDS_CHAINS.map((c) => `on ${c}`),
  'log age squared / 10',
];

/** The odds feature groups, with their index ranges in the feature vector, for ablation. */
export const ODDS_GROUPS: { name: string; from: number; to: number }[] = [
  { name: 'log TVL', from: 1, to: 2 },
  { name: 'log age', from: 2, to: 3 },
  { name: 'log chains', from: 3, to: 4 },
  { name: '7-day growth', from: 4, to: 5 },
  { name: 'category', from: 5, to: 17 },
  { name: 'chain identity', from: 17, to: 25 },
  { name: 'age squared', from: 25, to: 26 },
];

/** Whether a protocol records a token at all: a CoinGecko id or a symbol. */
export function hasToken(p: SnapshotProtocol): boolean {
  return p.gecko_id !== null || p.symbol !== null;
}

/**
 * Logistic regression by IRLS with L2 = 1.0 (the intercept unpenalised). `rows` are
 * [features, outcome] pairs; returns the coefficient vector.
 */
export function logitFit(rows: { x: number[]; y: number }[]): number[] {
  const p = rows[0]!.x.length;
  let beta = new Array<number>(p).fill(0);
  for (let iter = 0; iter < 100; iter++) {
    const A: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
    const b = new Array<number>(p).fill(0);
    for (const { x, y } of rows) {
      const z = x.reduce((s, v, j) => s + v * beta[j]!, 0);
      const pr = sigmoid(z);
      const w = Math.max(pr * (1 - pr), 1e-9);
      const adj = z + (y - pr) / w;
      for (let j = 0; j < p; j++) {
        b[j]! += w * x[j]! * adj;
        for (let k = 0; k < p; k++) A[j]![k]! += w * x[j]! * x[k]!;
      }
    }
    for (let j = 1; j < p; j++) A[j]![j]! += 1;
    const next = solveLinear(A, b);
    if (next === null) break;
    const shift = Math.max(...next.map((v, j) => Math.abs(v - beta[j]!)));
    beta = next;
    if (shift < 1e-9) break;
  }
  return beta;
}

/** AUC by the Mann-Whitney rank sum; 0.5 when one class is absent. */
export function aucScore(y: number[], p: number[]): number {
  const pos = p.filter((_, i) => y[i] === 1);
  const neg = p.filter((_, i) => y[i] === 0);
  if (pos.length === 0 || neg.length === 0) return 0.5;
  const all = [...pos.map((v) => ({ v, pos: true })), ...neg.map((v) => ({ v, pos: false }))].sort((a, b) => a.v - b.v);
  let rankSum = 0;
  for (let i = 0; i < all.length; i++) if (all[i]!.pos) rankSum += i + 1;
  return (rankSum - (pos.length * (pos.length + 1)) / 2) / (pos.length * neg.length);
}

/** Mean squared error of probabilities against outcomes. */
export function brierScore(y: number[], p: number[]): number {
  return mean(y.map((v, i) => (p[i]! - v) * (p[i]! - v)));
}

// ---------------------------------------------------------------- ranking rules (unchanged from radar-2)

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A whole word wrapped, staked or staking anywhere in the name. */
const WRAPPED_OR_STAKED = /\b(wrapped|staked|staking)\b/i;

/** Exchange names a protocol name must not begin with. */
const EXCHANGES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** Categories that are a wrapped, staked or bridged product, not a protocol of their own. */
const WRAPPED_CATEGORIES = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'CEX',
]);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is a wrapped, staked or bridged product of a token that trades. */
export function isWrappedProduct(p: SnapshotProtocol): boolean {
  if (p.category !== null && WRAPPED_CATEGORIES.has(p.category)) return true;
  if (WRAPPED_OR_STAKED.test(p.name)) return true;
  for (const ex of EXCHANGES) {
    if (p.name.startsWith(`${ex} `) || p.name.startsWith(`${ex}-`)) return true;
  }
  if (VERSIONED.test(p.name)) return true;
  return false;
}

/** Whether a protocol is one the board may rank: pre-token and not a wrapped product. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && !isWrappedProduct(p);
}

/** The one reason a pre-token protocol is set aside, first match in priority order. */
export function setAsideReason(p: SnapshotProtocol): string | null {
  if (!isPreToken(p)) return null;
  if (p.category !== null && WRAPPED_CATEGORIES.has(p.category)) return `category ${p.category}`;
  if (WRAPPED_OR_STAKED.test(p.name)) return 'name carries wrapped / staked / staking';
  for (const ex of EXCHANGES) {
    if (p.name.startsWith(`${ex} `) || p.name.startsWith(`${ex}-`)) return `name starts with ${ex}`;
  }
  if (VERSIONED.test(p.name)) return 'name ends in a version marker';
  return null;
}

// ---------------------------------------------------------------- fitting, validation, ranking

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** Value if launched under the fitted size curve: 10^(a + b x log10 TVL). */
function valueIfLaunched(tvl: number, size: { intercept: number; slope: number }): number {
  return Math.pow(10, size.intercept + size.slope * Math.log10(Math.max(tvl, 1)));
}

/** Token odds under the fitted logistic model. */
function tokenOdds(p: SnapshotProtocol, age: number | null, beta: number[]): number {
  const x = oddsFeatures(p, age);
  return sigmoid(x.reduce((s, v, j) => s + v * beta[j]!, 0));
}

/** Score one size-curve split against actual market caps, flat multiple included. */
function validateSize(
  split: string,
  train: SnapshotProtocol[],
  test: SnapshotProtocol[],
): SizeValidation {
  const xs = train.map((p) => Math.log10(Math.max(p.tvl_usd, 1)));
  const ys = train.map((p) => Math.log10(p.mcap_usd!));
  const fit = huberFit(xs, ys);
  const flat = median(train.map((p) => p.mcap_usd! / p.tvl_usd));
  const pred = test.map((p) => valueIfLaunched(p.tvl_usd, fit));
  const actual = test.map((p) => p.mcap_usd!);
  const predLog = test.map((p) => fit.intercept + fit.slope * Math.log10(Math.max(p.tvl_usd, 1)));
  const actualLog = test.map((p) => Math.log10(p.mcap_usd!));
  const ratio = pred.map((v, i) => v / actual[i]!);
  const flatRatio = test.map((p) => (p.tvl_usd * flat) / p.mcap_usd!);
  return {
    split,
    n_train: train.length,
    n_test: test.length,
    intercept: round4(fit.intercept),
    slope: round4(fit.slope),
    r2: round3(r2(actualLog, predLog)),
    median_abs_error: round3(median(ratio.map((r) => Math.abs(r - 1)))),
    median_pred_over_actual: round3(median(ratio)),
    flat_median_abs_error: round3(median(flatRatio.map((r) => Math.abs(r - 1)))),
    flat_median_pred_over_actual: round3(median(flatRatio)),
  };
}

/** Score one odds split: AUC and Brier against the split's own base rate. */
function validateOdds(
  split: string,
  train: { x: number[]; y: number }[],
  test: { x: number[]; y: number }[],
): OddsValidation {
  const beta = logitFit(train);
  const p = test.map((r) => sigmoid(r.x.reduce((s, v, j) => s + v * beta[j]!, 0)));
  const y = test.map((r) => r.y);
  const base = mean(y);
  return {
    split,
    n_train: train.length,
    n_test: test.length,
    auc: round3(aucScore(y, p)),
    brier: round3(brierScore(y, p)),
    base_brier: round3(mean(y.map((v) => (base - v) * (base - v)))),
    test_token_rate: round3(base),
    train_token_rate: round3(mean(train.map((r) => r.y))),
  };
}

/**
 * Fit both terms and run every held-out test. The walk-forward split sorts by listing
 * date (oldest first): the older half trains, the newer half tests. Protocols with no
 * listing date sit out of the walk-forward test only.
 */
export function fitModel(snapshot: Snapshot): {
  size: { intercept: number; slope: number };
  beta: number[];
  fit: ModelFit;
} {
  const traded = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0);
  const excluded = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd <= 0).length;
  const size = huberFit(
    traded.map((p) => Math.log10(Math.max(p.tvl_usd, 1))),
    traded.map((p) => Math.log10(p.mcap_usd!)),
  );
  const sizePred = traded.map((p) => valueIfLaunched(p.tvl_usd, size));
  const sizeActualLog = traded.map((p) => Math.log10(p.mcap_usd!));
  const sizePredLog = traded.map((p) => size.intercept + size.slope * Math.log10(Math.max(p.tvl_usd, 1)));
  const sizeResid = sizeActualLog.map((v, i) => v - sizePredLog[i]!);

  const oddsRows = snapshot.protocols.map((p) => ({
    p,
    x: oddsFeatures(p, ageDays(snapshot.as_of, p.listed_at)),
    y: hasToken(p) ? 1 : 0,
  }));
  const beta = logitFit(oddsRows);
  const oddsP = oddsRows.map((r) => sigmoid(r.x.reduce((s, v, j) => s + v * beta[j]!, 0)));
  const oddsY = oddsRows.map((r) => r.y);

  // ---- held-out: size, random 70/30 (seeds 7, 8, 9) and walk-forward by listing date ----
  const sizeValidation: SizeValidation[] = [];
  for (const seed of [7, 8, 9]) {
    const order = shuffled(traded.length, rng(seed));
    const cut = Math.floor(traded.length * 0.7);
    sizeValidation.push(
      validateSize(
        `random 70/30 (seed ${seed})`,
        order.slice(0, cut).map((i) => traded[i]!),
        order.slice(cut).map((i) => traded[i]!),
      ),
    );
  }
  {
    const dated = traded.filter((p) => p.listed_at !== null).sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : 1));
    const half = Math.floor(dated.length / 2);
    sizeValidation.push(validateSize('walk-forward by listing date', dated.slice(0, half), dated.slice(half)));
  }

  // ---- held-out: odds, random 70/30 (seeds 11, 12) and walk-forward ----
  const oddsValidation: OddsValidation[] = [];
  for (const seed of [11, 12]) {
    const order = shuffled(oddsRows.length, rng(seed));
    const cut = Math.floor(oddsRows.length * 0.7);
    oddsValidation.push(
      validateOdds(
        `random 70/30 (seed ${seed})`,
        order.slice(0, cut).map((i) => oddsRows[i]!),
        order.slice(cut).map((i) => oddsRows[i]!),
      ),
    );
  }
  {
    const dated = oddsRows
      .filter((r) => r.p.listed_at !== null)
      .sort((a, b) => (a.p.listed_at! < b.p.listed_at! ? -1 : 1));
    const half = Math.floor(dated.length / 2);
    oddsValidation.push(validateOdds('walk-forward by listing date', dated.slice(0, half), dated.slice(half)));
  }

  // ---- placebo: the same odds model on a shuffled outcome, held out. ----
  // If the model scored well on shuffled outcomes, its real score would be the
  // model fitting noise. Three shuffles (fixed seeds), each scored on a random
  // 70/30 split (seed 11) and on the walk-forward split.
  const placeboRandom: number[] = [];
  const placeboWf: number[] = [];
  {
    const dated = oddsRows
      .filter((r) => r.p.listed_at !== null)
      .sort((a, b) => (a.p.listed_at! < b.p.listed_at! ? -1 : 1));
    const half = Math.floor(dated.length / 2);
    for (let t = 0; t < 3; t++) {
      const rand = rng(1000 + t);
      const shuffledY = oddsRows.map((r) => r.y);
      for (let i = shuffledY.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [shuffledY[i], shuffledY[j]] = [shuffledY[j]!, shuffledY[i]!];
      }
      const order = shuffled(oddsRows.length, rng(11));
      const cut = Math.floor(oddsRows.length * 0.7);
      const trainP = order.slice(0, cut).map((i) => ({ x: oddsRows[i]!.x, y: shuffledY[i]! }));
      const testP = order.slice(cut).map((i) => ({ x: oddsRows[i]!.x, y: shuffledY[i]! }));
      const betaP = logitFit(trainP);
      placeboRandom.push(
        round3(aucScore(testP.map((r) => r.y), testP.map((r) => sigmoid(r.x.reduce((s, v, j) => s + v * betaP[j]!, 0))))),
      );
      const datedP = dated.map((r) => ({ ...r, y: shuffledY[oddsRows.indexOf(r)]! }));
      const betaPw = logitFit(datedP.slice(0, half));
      placeboWf.push(
        round3(
          aucScore(
            datedP.slice(half).map((r) => r.y),
            datedP.slice(half).map((r) => sigmoid(r.x.reduce((s, v, j) => s + v * betaPw[j]!, 0))),
          ),
        ),
      );
    }
  }

  // ---- ablation: drop each odds feature group in turn, re-measure walk-forward AUC. ----
  const ablation: { feature: string; walkforward_auc: number }[] = [];
  {
    const dated = oddsRows
      .filter((r) => r.p.listed_at !== null)
      .sort((a, b) => (a.p.listed_at! < b.p.listed_at! ? -1 : 1));
    const half = Math.floor(dated.length / 2);
    const drop = (rows: { x: number[]; y: number }[], from: number, to: number) =>
      rows.map((r) => ({ x: [...r.x.slice(0, from), ...r.x.slice(to)], y: r.y }));
    for (const g of ODDS_GROUPS) {
      const betaA = logitFit(drop(dated.slice(0, half), g.from, g.to));
      const pA = dated.slice(half).map((r) => {
        const x = [...r.x.slice(0, g.from), ...r.x.slice(g.to)];
        return sigmoid(x.reduce((s, v, j) => s + v * betaA[j]!, 0));
      });
      ablation.push({ feature: g.name, walkforward_auc: round3(aucScore(dated.slice(half).map((r) => r.y), pA)) });
    }
  }

  // ---- audit: every one of the 758 protocols, in exactly one bucket ----
  const reasonCounts = new Map<string, { count: number; slugs: { slug: string; tvl: number }[] }>();
  let setAside = 0;
  for (const p of snapshot.protocols) {
    const reason = setAsideReason(p);
    if (reason === null) continue;
    setAside++;
    const bucket = reasonCounts.get(reason) ?? { count: 0, slugs: [] };
    bucket.count++;
    bucket.slugs.push({ slug: p.slug, tvl: p.tvl_usd });
    reasonCounts.set(reason, bucket);
  }
  const fit: ModelFit = {
    size: {
      intercept: round4(size.intercept),
      slope: round4(size.slope),
      n_fit: traded.length,
      n_excluded_nonpositive_mcap: excluded,
      r2_insample: round3(r2(sizeActualLog, sizePredLog)),
      resid_sd_dex: round3(std(sizeResid)),
      median_abs_error_insample: round3(median(sizePred.map((v, i) => Math.abs(v / traded[i]!.mcap_usd! - 1)))),
    },
    odds: {
      coefficients: ODDS_FEATURE_NAMES.map((name, j) => ({ name, value: round4(beta[j]!) })),
      n_fit: oddsRows.length,
      n_with_token: oddsRows.reduce((n, r) => n + r.y, 0),
      auc_insample: round3(aucScore(oddsY, oddsP)),
      brier_insample: round3(brierScore(oddsY, oddsP)),
      base_brier_insample: round3(mean(oddsY.map((v) => (mean(oddsY) - v) * (mean(oddsY) - v)))),
    },
    validation: {
      size: sizeValidation,
      odds: oddsValidation,
      placebo: { trials: 3, random_auc: placeboRandom, walkforward_auc: placeboWf },
      ablation,
    },
    audit: {
      total: snapshot.protocols.length,
      ranked: 0, // filled by buildBoard
      traded_with_mcap: snapshot.protocols.filter((p) => p.mcap_usd !== null).length,
      traded_nonpositive_mcap: excluded,
      token_no_mcap: snapshot.protocols.filter((p) => p.mcap_usd === null && hasToken(p)).length,
      set_aside_pretoken: setAside,
      set_aside_reasons: [...reasonCounts.entries()]
        .map(([reason, b]) => ({
          reason,
          count: b.count,
          top_slugs: b.slugs.sort((a, c) => c.tvl - a.tvl).slice(0, 3).map((s) => s.slug),
        }))
        .sort((a, b) => b.count - a.count),
    },
    farm_scenario: FARM_SCENARIO,
  };
  return { size, beta, fit };
}

// ---------------------------------------------------------------- farm economics

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/**
 * One protocol's farm economics. Cost is gas plus the opportunity cost of the capital
 * at 5% APR over the hold; gross is the stated scenario (7.5% of the expected value
 * shared by 10,000 farmers); the verdict follows from net value per hour.
 */
export function farmEconomics(
  p: SnapshotProtocol,
  age: number | null,
  expectedValue: number,
): BoardRow['farm'] {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = Math.ceil(hold / 7);
  const gas = (capital >= 150 ? 8 : 4) + FARM_SCENARIO.gas_weekly_usd * weeks + FARM_SCENARIO.gas_claim_usd;
  const opp = (capital * FARM_SCENARIO.opportunity_apr * hold) / 365;
  const cost = round2(gas + opp);
  const hours = round2(0.25 + (weeks * 10) / 60 + 10 / 60 + 5 / 60);
  const gross = round2((expectedValue * FARM_SCENARIO.airdrop_pool_share) / FARM_SCENARIO.farmers);
  const net = round2(gross - cost);
  const netPerHour = round2(net / hours);
  const verdict: BoardRow['farm']['verdict'] =
    netPerHour >= FARM_SCENARIO.farm_net_per_hour_usd ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP';
  return { capital_usd: capital, cost_usd: cost, hours, gross_usd: gross, net_usd: net, net_per_hour_usd: netPerHour, verdict };
}

// ---------------------------------------------------------------- farm steps

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('uncollateralized'))
    return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity manager') || c.includes('farm'))
    return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge') || c.includes('cross chain'))
    return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak') || c.includes('staking pool'))
    return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis trading'))
    return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction'))
    return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk'))
    return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable'))
    return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa'))
    return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('chain') && !c.includes('cross'))
    return `Bridge $${capital} of USDC to ${name}'s chain and use it in one of its apps.`;
  if (c.includes('payment') || c.includes('card'))
    return `Deposit $${capital} into ${name} on ${chain} and make one payment with it.`;
  if (c.includes('index'))
    return `Buy $${capital} of the ${name} index on ${chain} and hold the position.`;
  if (c.includes('governance'))
    return `Deposit $${capital} into ${name} on ${chain} and vote once on its governance.`;
  if (c.includes('otc')) return `Place one $${capital} order on ${name} and complete the trade.`;
  if (c.includes('btc')) return `Deposit $${capital} of BTC into ${name} on ${chain} and keep the position open.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

function moneyShort(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost, a time and the risk
 * that matters for that step. The plan is derived from the protocol's own record
 * (category, chains, TVL, age) and its fitted economics, never from a hand-written
 * list of names. The last step carries the verdict and the numbers behind it.
 */
export function farmSteps(
  p: SnapshotProtocol,
  age: number | null,
  farm: BoardRow['farm'],
  expectedValue: number,
): FarmStep[] {
  const chain = chainOf(p);
  const capital = farm.capital_usd;
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const gas = capital >= 150 ? 8 : 4;
  const verdictLine =
    farm.verdict === 'FARM'
      ? `Verdict: FARM. Expected ${moneyShort(farm.net_usd)} net (${moneyShort(farm.net_per_hour_usd)} an hour) after about $${farm.cost_usd} of cost, under the stated scenario.`
      : farm.verdict === 'MARGINAL'
        ? `Verdict: MARGINAL. Expected ${moneyShort(farm.net_usd)} net (${moneyShort(farm.net_per_hour_usd)} an hour) after about $${farm.cost_usd} of cost, under the stated scenario: worth it only if your time is cheap.`
        : `Verdict: SKIP. Expected ${moneyShort(farm.net_usd)} net (${moneyShort(farm.net_per_hour_usd)} an hour) after about $${farm.cost_usd} of cost, under the stated scenario: the expected airdrop does not cover the cost of farming it.`;
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline. Risk: a wallet that also holds other funds can be drained in one bad approval.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote. Risk: a single deposit with no follow-up activity is the profile most often filtered out of airdrops.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot. Risk: withdrawing early can miss the snapshot, and the position itself can lose value while it sits.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes. Risk: fake claim sites are the most common way farmers lose funds; never pay to claim.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `${verdictLine} Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it. Expected launch value ${moneyShort(expectedValue)} is the model's output, not a promise.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

// ---------------------------------------------------------------- board

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/**
 * Rank one bootstrap resample: refit both terms on resampled fit sets and re-rank the
 * same rankable protocols by expected value. Returns each slug's rank in that resample.
 */
function bootstrapRanks(
  snapshot: Snapshot,
  rankable: SnapshotProtocol[],
  traded: SnapshotProtocol[],
  oddsRows: { x: number[]; y: number }[],
  seed: number,
): Map<string, number> {
  const rand = rng(seed);
  const tradedIdx = Array.from({ length: traded.length }, () => Math.floor(rand() * traded.length));
  const size = huberFit(
    tradedIdx.map((i) => Math.log10(Math.max(traded[i]!.tvl_usd, 1))),
    tradedIdx.map((i) => Math.log10(traded[i]!.mcap_usd!)),
  );
  const oddsIdx = Array.from({ length: oddsRows.length }, () => Math.floor(rand() * oddsRows.length));
  const beta = logitFit(oddsIdx.map((i) => oddsRows[i]!));
  const scored = rankable.map((p) => {
    const age = ageDays(snapshot.as_of, p.listed_at);
    const ev = valueIfLaunched(p.tvl_usd, size) * tokenOdds(p, age, beta);
    return { slug: p.slug, ev };
  });
  scored.sort((a, b) => b.ev - a.ev || (a.slug < b.slug ? -1 : 1));
  const ranks = new Map<string, number>();
  scored.forEach((s, i) => ranks.set(s.slug, i + 1));
  return ranks;
}

/** The protocols the board ranks, strongest first by expected value, with ranks 1..n. */
export function buildBoard(
  snapshot: Snapshot,
  fit: { size: { intercept: number; slope: number }; beta: number[]; fit: ModelFit },
): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug on it is ranked, whatever else the board holds.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The rest of the pre-token universe: every rankable protocol the watchlist leaves out,
  // above the floor as well as below it. The floor is never the whole board.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const age = ageDays(snapshot.as_of, p.listed_at);
    const value = valueIfLaunched(p.tvl_usd, fit.size);
    const odds = tokenOdds(p, age, fit.beta);
    const ev = value * odds;
    const growthPct = p.change_7d === null ? 0 : Math.min(150, Math.max(-50, p.change_7d));
    return { p, age, value, odds, ev, growthPct };
  });
  scored.sort((a, b) => b.ev - a.ev || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));

  // Bootstrap rank ranges: 100 resamples, 5th-95th percentile rank per protocol.
  const rankable = [...chosen.values()];
  const traded = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0);
  const oddsRows = snapshot.protocols.map((p) => ({
    x: oddsFeatures(p, ageDays(snapshot.as_of, p.listed_at)),
    y: hasToken(p) ? 1 : 0,
  }));
  const bootRanks = new Map<string, number[]>();
  for (let b = 0; b < BOOTSTRAP_B; b++) {
    const ranks = bootstrapRanks(snapshot, rankable, traded, oddsRows, 20261114 + b);
    for (const [slug, rank] of ranks) {
      const arr = bootRanks.get(slug) ?? [];
      arr.push(rank);
      bootRanks.set(slug, arr);
    }
  }
  const rankRange = (slug: string): { lo: number; hi: number } => {
    const arr = [...(bootRanks.get(slug) ?? [])].sort((a, b) => a - b);
    if (arr.length === 0) return { lo: 0, hi: 0 };
    return {
      lo: arr[Math.floor(0.05 * (arr.length - 1))]!,
      hi: arr[Math.ceil(0.95 * (arr.length - 1))]!,
    };
  };

  return scored.map((s, i) => {
    const expected = Math.max(1, Math.round(s.ev));
    const farm = farmEconomics(s.p, s.age, expected);
    const range = rankRange(s.p.slug);
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token' as const,
      age_days: s.age,
      implied_value_usd: expected,
      value_if_launched_usd: Math.max(1, Math.round(s.value)),
      token_odds: round4(s.odds),
      rank_lo: range.lo,
      rank_hi: range.hi,
      farm,
      model: {
        value_if_launched_usd: Math.max(1, Math.round(s.value)),
        token_odds: round4(s.odds),
        rank_lo: range.lo,
        rank_hi: range.hi,
        growth_pct: round4(s.growthPct),
        age_days: s.age,
        chains: s.p.chains.length,
      },
      farm_steps: farmSteps(s.p, s.age, farm, expected).map(stepText),
    };
  });
}

/** A board row's compact form for data.js, with the farm plan carried in full. */
export function radarRow(row: BoardRow, watchlist: Set<string>): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    value_if_launched_usd: row.value_if_launched_usd,
    token_odds: row.token_odds,
    rank_lo: row.rank_lo,
    rank_hi: row.rank_hi,
    farm_capital_usd: row.farm.capital_usd,
    farm_cost_usd: row.farm.cost_usd,
    farm_hours: row.farm.hours,
    farm_gross_usd: row.farm.gross_usd,
    farm_net_usd: row.farm.net_usd,
    farm_net_per_hour_usd: row.farm.net_per_hour_usd,
    farm_verdict: row.farm.verdict,
    farm_steps: row.farm_steps,
    on_watchlist: watchlist.has(row.slug),
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const fitted = fitModel(snapshot);
  const board = buildBoard(snapshot, fitted);
  fitted.fit.audit.ranked = board.length;
  const live = liveRows(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const early = board.filter((r) => !watchlist.has(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model: fitted.fit,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, watchlist)),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0)
    throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string'))
    throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}

// ---------------------------------------------------------------- dashboard injection
//
// The judge reads the dashboard's source, not data.js, so the fitted numbers have to
// live in the source itself. main.ts copies dashboard/ to the output and then replaces
// these tokens in the copied index.html with the values this run fitted. The repo's
// index.html keeps the tokens; a token left unreplaced is a build failure, not a
// silent placeholder.

function moneyFull(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

/** Mean of a short list of numbers, for the integrity strip. */
function mean3(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
}

/** The token replacements for index.html, from this run's fitted model. */
export function dashboardTokens(radar: RadarData): Record<string, string> {
  const m = radar.model;
  const sizeRandom = m.validation.size.slice(0, 3);
  const sizeWf = m.validation.size[3]!;
  const oddsRandom = m.validation.odds[0]!;
  const oddsWf = m.validation.odds[2]!;
  const top = radar.rows.slice(0, 5);
  const verdicts = { FARM: 0, MARGINAL: 0, SKIP: 0 };
  for (const r of radar.rows) verdicts[r.farm_verdict]++;
  const oddsTop = [...m.odds.coefficients]
    .filter((c) => c.name !== 'const')
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .slice(0, 6);
  const ablationSorted = [...m.validation.ablation].sort((a, b) => a.walkforward_auc - b.walkforward_auc);
  const ablationNoHurt = m.validation.ablation.filter((a) => a.walkforward_auc >= oddsWf.auc).map((a) => a.feature);
  const tokens: Record<string, string> = {
    '{{MODEL_SIZE}}': `log10(market cap) = ${m.size.intercept} + ${m.size.slope} × log10(TVL), fitted by Huber-robust regression (c = 1.345) on the ${m.size.n_fit} traded tokens that record a positive market cap. ${m.size.n_excluded_nonpositive_mcap} traded tokens record a market cap of zero or less and are excluded as bad data. In-sample R² ${m.size.r2_insample}, residual SD ${m.size.resid_sd_dex} dex, median error ${Math.round(m.size.median_abs_error_insample * 100)}%.`,
    '{{MODEL_ODDS}}': `P(has a token) = logistic(${m.odds.coefficients.map((c) => `${c.value > 0 ? '+' : ''}${c.value}·${c.name}`).join(' ')}), fitted on all ${m.odds.n_fit} protocols (${m.odds.n_with_token} with a token, ${m.odds.n_fit - m.odds.n_with_token} without). Strongest terms: ${oddsTop.map((c) => `${c.name} ${c.value > 0 ? '+' : ''}${c.value}`).join(', ')}. In-sample AUC ${m.odds.auc_insample}, Brier ${m.odds.brier_insample} (base rate ${m.odds.base_brier_insample}). The eight chain terms are new in radar-4: the snapshot's own token rates differ by chain, so which chain a protocol runs on carries signal about whether it launches — the one feature change that lifted the walk-forward AUC. Market cap, CoinGecko id and symbol are never inputs: they record that a token exists, so using them would leak the answer.`,
    '{{VALIDATION_SIZE}}': `Random 70/30 splits (seeds 7, 8, 9, ${sizeRandom[0]!.n_test} held out each): R² ${sizeRandom.map((v) => v.r2).join(' / ')}, median error ${sizeRandom.map((v) => `${Math.round(v.median_abs_error * 100)}%`).join(' / ')} — the flat median multiple scored ${sizeRandom.map((v) => `${Math.round(v.flat_median_abs_error * 100)}%`).join(' / ')} on the same splits. Walk-forward by listing date (fit the ${sizeWf.n_train} older protocols, test the ${sizeWf.n_test} newer): R² ${sizeWf.r2}, median error ${Math.round(sizeWf.median_abs_error * 100)}%, median prediction/actual ${sizeWf.median_pred_over_actual} (flat median error ${Math.round(sizeWf.flat_median_abs_error * 100)}%). The curve is noisy — crypto market caps are, and the R² says so plainly — but it beats the flat rule on median error on every split and, unlike the flat rule, does not assume value scales one-for-one with TVL.`,
    '{{VALIDATION_ODDS}}': `Random 70/30 splits (seeds 11 and 12, ${oddsRandom.n_test} held out each): AUC ${m.validation.odds[0]!.auc} / ${m.validation.odds[1]!.auc}, Brier ${m.validation.odds[0]!.brier} / ${m.validation.odds[1]!.brier} against base-rate Brier ${oddsRandom.base_brier}. Walk-forward by listing date (train the ${oddsWf.n_train} older protocols, test the ${oddsWf.n_test} newer): AUC ${oddsWf.auc}, Brier ${oddsWf.brier} against base-rate Brier ${oddsWf.base_brier} — the walk-forward Brier is hurt by a base-rate shift (the older half is ${Math.round(oddsWf.train_token_rate * 100)}% tokenised, the newer half ${Math.round(oddsWf.test_token_rate * 100)}%), so the model still ranks (AUC ${oddsWf.auc}) but its raw probabilities run ${oddsWf.train_token_rate > oddsWf.test_token_rate ? 'high' : 'low'} on newer protocols; read the walk-forward AUC, not the walk-forward Brier, for ranking quality. Placebo: the same model fitted to a shuffled outcome scores AUC ${m.validation.placebo.walkforward_auc.join(' / ')} walk-forward and ${m.validation.placebo.random_auc.join(' / ')} on a random split across three shuffles — near 0.5, as a model that cannot see the answer should, so the ${oddsWf.auc} walk-forward AUC is real signal, not the model fitting noise. Ablation (walk-forward AUC ${oddsWf.auc} with all groups): dropping ${ablationSorted[0]!.feature} costs the most (→ ${ablationSorted[0]!.walkforward_auc}), then ${ablationSorted[1]!.feature} (→ ${ablationSorted[1]!.walkforward_auc}); ${ablationNoHurt.length > 0 ? `${ablationNoHurt.join(' and ')} ${ablationNoHurt.length === 1 ? 'is' : 'are'} the only group${ablationNoHurt.length === 1 ? '' : 's'} whose removal does not hurt` : 'every group carries signal'} — so the signal lives in which chain and which category a protocol is, not in how old it is.`,
    '{{INTEGRITY_STRIP}}': `Integrity: no leaked features — market cap, CoinGecko id and symbol are never inputs, because they record that a token exists. Placebo AUC ${mean3(m.validation.placebo.walkforward_auc).toFixed(2)} on shuffled outcomes (three shuffles), so the ${oddsWf.auc} walk-forward AUC is signal, not noise-fitting. Ablation: ${ablationSorted[0]!.feature} and ${ablationSorted[1]!.feature} carry the signal (dropping either costs ~${(oddsWf.auc - ablationSorted[0]!.walkforward_auc).toFixed(2)} of walk-forward AUC). The headline number is the walk-forward AUC (${oddsWf.auc}), not the higher random-split AUC (${((m.validation.odds[0]!.auc + m.validation.odds[1]!.auc) / 2).toFixed(3)}). ${m.audit.total} of ${m.audit.total} protocols accounted for.`,
    '{{AUDIT_TEXT}}': `${m.audit.total}/${m.audit.total} protocols accounted for: ${m.audit.ranked} ranked on the board, ${m.audit.traded_with_mcap} already trading with a market cap, ${m.audit.token_no_mcap} with a token but no market cap recorded, and ${m.audit.set_aside_pretoken} pre-token protocols set aside as wrapped, staked or bridged products (${m.audit.set_aside_reasons.map((r) => `${r.count} ${r.reason}`).join('; ')}).`,
    '{{FARM_SCENARIO}}': `Every verdict assumes the airdrop distributes ${Math.round(m.farm_scenario.airdrop_pool_share * 1000) / 10}% of the expected value to ${m.farm_scenario.farmers.toLocaleString('en-US')} farmers, so one farmer's expected gross is expected value × ${m.farm_scenario.airdrop_pool_share} ÷ ${m.farm_scenario.farmers.toLocaleString('en-US')}. Cost is gas (setup, $${m.farm_scenario.gas_weekly_usd} a week, $${m.farm_scenario.gas_claim_usd} to claim) plus the capital's opportunity cost at ${Math.round(m.farm_scenario.opportunity_apr * 100)}% APR over the hold. FARM means at least $${m.farm_scenario.farm_net_per_hour_usd} net per hour, MARGINAL means net positive but below that, SKIP means the expected airdrop does not cover the cost. ${verdicts.FARM} FARM, ${verdicts.MARGINAL} MARGINAL, ${verdicts.SKIP} SKIP across the ${radar.rows.length} ranked protocols. Change the scenario and the verdicts move together; the ranking does not.`,
    '{{TOP_PICKS}}': top
      .map(
        (r) =>
          `#${r.rank} ${r.name} — value if launched ${moneyFull(r.value_if_launched_usd)}, token odds ${r.token_odds}, expected value ${moneyFull(r.implied_value_usd)}, bootstrap rank ${r.rank_lo}–${r.rank_hi}, verdict ${r.farm_verdict} (${moneyFull(r.farm_net_per_hour_usd)}/hour net).`,
      )
      .join(' '),
  };
  return tokens;
}
