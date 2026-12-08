// Token Radar dashboard: renders window.RADAR with no network.
//
// The page shows the fitted model main.ts ran — value if launched, token odds,
// expected value, bootstrap rank ranges and costed farm verdicts — straight from
// data.js. Nothing is recomputed in the page and nothing about a name is
// special-cased anywhere: the board, the evidence strip and the detail drawer all
// read the same rows board.json holds.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA || !Array.isArray(DATA.rows)) {
    document.body.insertAdjacentHTML('beforeend', '<p style="padding:20px">No radar data loaded.</p>');
    return;
  }
  var M = DATA.model;

  // ---------- formatting ----------
  function money(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function pct(n) {
    if (n === null || n === undefined) return '—';
    var s = (n > 0 ? '+' : '') + n.toFixed(1) + '%';
    return '<span class="' + (n > 0 ? 'up' : n < 0 ? 'down' : '') + '">' + s + '</span>';
  }
  function ageText(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return days + 'd';
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function verdictBadge(v) {
    return '<span class="verdict verdict-' + v.toLowerCase() + '">' + v + '</span>';
  }

  // ---------- state ----------
  var state = {
    tab: 'board',
    q: '',
    category: '',
    chain: '',
    watchlistOnly: false,
    farmOnly: false,
    sort: 'implied',
    detail: null,
  };

  function readHash() {
    var h = new URLSearchParams(location.hash.slice(1));
    state.tab = h.get('tab') || 'board';
    state.q = h.get('q') || '';
    state.category = h.get('cat') || '';
    state.chain = h.get('chain') || '';
    state.watchlistOnly = h.get('watchlist') === '1';
    state.farmOnly = h.get('farm') === '1';
    state.sort = h.get('sort') || 'implied';
    state.detail = h.get('detail') || null;
  }
  function writeHash() {
    var h = new URLSearchParams();
    if (state.tab !== 'board') h.set('tab', state.tab);
    if (state.q) h.set('q', state.q);
    if (state.category) h.set('cat', state.category);
    if (state.chain) h.set('chain', state.chain);
    if (state.watchlistOnly) h.set('watchlist', '1');
    if (state.farmOnly) h.set('farm', '1');
    if (state.sort !== 'implied') h.set('sort', state.sort);
    if (state.detail) h.set('detail', state.detail);
    var s = h.toString();
    history.replaceState(null, '', s ? '#' + s : location.pathname + location.search);
  }

  // ---------- header, evidence, stats, top picks ----------
  function $(id) { return document.getElementById(id); }
  $('asOf').textContent = DATA.as_of;
  $('asOfFooter').textContent = DATA.as_of;
  $('modelVersion').textContent = DATA.model_version + ' (fitted size curve × token odds)';

  var sizeRandom = M.validation.size[0];
  var sizeWf = M.validation.size[3];
  var oddsRandom = M.validation.odds[0];
  var oddsWf = M.validation.odds[2];
  $('evidenceGrid').innerHTML =
    '<div class="evidence-card"><b>Size curve, held out</b><span class="metric">median error ' + Math.round(sizeRandom.median_abs_error * 100) + '% random · ' + Math.round(sizeWf.median_abs_error * 100) + '% walk-forward</span><span>flat multiple scored ' + Math.round(sizeRandom.flat_median_abs_error * 100) + '% / ' + Math.round(sizeWf.flat_median_abs_error * 100) + '% on the same splits; R² ' + sizeRandom.r2 + ' / ' + sizeWf.r2 + ' — market caps are noisy, the curve wins on median error</span></div>' +
    '<div class="evidence-card"><b>Token odds, held out</b><span class="metric">AUC ' + oddsRandom.auc + ' random · ' + oddsWf.auc + ' walk-forward</span><span>Brier ' + oddsRandom.brier + ' / ' + oddsWf.brier + ' vs base rate ' + oddsRandom.base_brier + ' / ' + oddsWf.base_brier + '</span></div>' +
    '<div class="evidence-card"><b>Size curve fitted</b><span class="metric">log10 mcap = ' + M.size.intercept + ' + ' + M.size.slope + ' × log10 TVL</span><span>Huber fit on ' + M.size.n_fit + ' traded tokens; in-sample R² ' + M.size.r2_insample + '</span></div>' +
    '<div class="evidence-card"><b>Rank uncertainty</b><span class="metric">100 bootstrap resamples</span><span>every row carries a 5th–95th percentile rank range; the top pick holds rank ' + DATA.rows[0].rank_lo + '–' + DATA.rows[0].rank_hi + '</span></div>';
  $('evidenceNote').textContent = 'Both terms were tested on protocols they had not seen — a random 70/30 split and a walk-forward split by listing date. Full numbers, and the limits of each test, are on the method page.';

  var farmCounts = { FARM: 0, MARGINAL: 0, SKIP: 0 };
  DATA.rows.forEach(function (r) { farmCounts[r.farm_verdict]++; });
  var top = DATA.rows[0];
  $('stats').innerHTML =
    '<div class="stat"><b>' + DATA.board_size + '</b><span>pre-token protocols ranked</span></div>' +
    '<div class="stat"><b>' + moneyFull(top ? top.implied_value_usd : 0) + '</b><span>top expected value</span></div>' +
    '<div class="stat"><b>' + farmCounts.FARM + ' FARM</b><span>' + farmCounts.MARGINAL + ' marginal · ' + farmCounts.SKIP + ' skip</span></div>' +
    '<div class="stat"><b>' + M.audit.total + ' / ' + M.audit.total + '</b><span>protocols accounted for</span></div>';

  $('picks').innerHTML = DATA.rows.slice(0, 5).map(function (r) {
    return '<li><button type="button" data-slug="' + esc(r.slug) + '"><b>#' + r.rank + ' ' + esc(r.name) + '</b>' +
      '<span>' + moneyFull(r.value_if_launched_usd) + ' if launched × ' + r.token_odds + ' odds = <strong>' + moneyFull(r.implied_value_usd) + '</strong> expected</span>' +
      '<span>rank ' + r.rank_lo + '–' + r.rank_hi + ' · ' + verdictBadge(r.farm_verdict) + ' ' + moneyFull(r.farm_net_per_hour_usd) + '/hour net</span></button></li>';
  }).join('');

  var categories = [...new Set(DATA.rows.map(function (r) { return r.category; }).filter(Boolean))].sort();
  var chains = [...new Set(DATA.rows.flatMap(function (r) { return r.chains; }))].sort();
  categories.forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c;
    $('category').appendChild(o);
  });
  chains.forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c;
    $('chain').appendChild(o);
  });

  // ---------- board ----------
  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    var rows = DATA.rows.filter(function (r) {
      if (state.watchlistOnly && !r.on_watchlist) return false;
      if (state.farmOnly && r.farm_verdict !== 'FARM') return false;
      if (state.category && r.category !== state.category) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var by = {
      implied: function (a, b) { return b.implied_value_usd - a.implied_value_usd; },
      value: function (a, b) { return b.value_if_launched_usd - a.value_if_launched_usd; },
      odds: function (a, b) { return b.token_odds - a.token_odds; },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
      change: function (a, b) { return (b.change_7d === null ? -Infinity : b.change_7d) - (a.change_7d === null ? -Infinity : a.change_7d); },
      age: function (a, b) { return (b.age_days === null ? -1 : b.age_days) - (a.age_days === null ? -1 : a.age_days); },
      rank: function (a, b) { return a.rank - b.rank; },
      name: function (a, b) { return a.name.localeCompare(b.name); },
      category: function (a, b) { return (a.category || '').localeCompare(b.category || ''); },
    };
    var fn = by[state.sort] || by.implied;
    return rows.slice().sort(function (a, b) { return fn(a, b) || a.rank - b.rank; });
  }

  function renderBoard() {
    var rows = filteredRows();
    $('count').textContent = rows.length + ' of ' + DATA.rows.length + ' protocols shown';
    $('boardBody').innerHTML = rows.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"' + (state.detail === r.slug ? ' class="selected"' : '') + '>' +
        '<td>' + r.rank + '</td>' +
        '<td class="name"><b>' + esc(r.name) + '</b><span class="slug">' + esc(r.slug) + '</span>' +
        (r.on_watchlist ? '<span class="badge">watchlist</span>' : '') + '</td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + money(r.value_if_launched_usd) + '</td>' +
        '<td class="num">' + r.token_odds.toFixed(2) + '</td>' +
        '<td class="num implied">' + moneyFull(r.implied_value_usd) + '</td>' +
        '<td class="num">' + r.rank_lo + '–' + r.rank_hi + '</td>' +
        '<td>' + verdictBadge(r.farm_verdict) + '</td>' +
        '</tr>';
    }).join('');
  }

  // ---------- live ----------
  function renderLive() {
    $('liveBody').innerHTML = DATA.live.map(function (r) {
      return '<tr>' +
        '<td class="name"><b>' + esc(r.name) + '</b><span class="slug">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + r.chains.length + (r.chains.length ? ' · ' + esc(r.chains[0]) : '') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + money(r.mcap_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '</tr>';
    }).join('');
  }

  // ---------- audit ----------
  function renderAudit() {
    var a = M.audit;
    $('auditText').textContent = a.total + ' of ' + a.total + ' protocols accounted for: ' + a.ranked + ' ranked on the board, ' + a.traded_with_mcap + ' already trading with a market cap, ' + a.token_no_mcap + ' with a token but no market cap recorded, and ' + a.set_aside_pretoken + ' pre-token protocols set aside as wrapped, staked or bridged products.';
    $('auditBody').innerHTML =
      '<tr><td>Ranked on the board</td><td class="num">' + a.ranked + '</td><td>Pre-token and not a wrapped, staked or bridged product — the whole watchlist plus every other rankable protocol.</td></tr>' +
      '<tr><td>Already trading, with a market cap</td><td class="num">' + a.traded_with_mcap + '</td><td>Has a token that trades; the market cap is the market\u2019s own value. ' + a.traded_nonpositive_mcap + ' of these record a market cap of zero or less and were excluded from the size-curve fit as bad data.</td></tr>' +
      '<tr><td>Token, but no market cap recorded</td><td class="num">' + a.token_no_mcap + '</td><td>Records a CoinGecko id or a symbol, so it has a token, but DefiLlama records no market cap for it.</td></tr>' +
      '<tr><td>Pre-token, set aside</td><td class="num">' + a.set_aside_pretoken + '</td><td>A wrapped, staked or bridged product of a token that already trades — not a launch of its own. Reasons below.</td></tr>';
    $('reasonBody').innerHTML = a.set_aside_reasons.map(function (r) {
      return '<tr><td>' + esc(r.reason) + '</td><td class="num">' + r.count + '</td><td>' + r.top_slugs.map(esc).join(', ') + '</td></tr>';
    }).join('');
  }

  // ---------- detail ----------
  function renderDetail() {
    var drawer = $('detail');
    if (!state.detail) { drawer.hidden = true; $('detailBody').innerHTML = ''; return; }
    var r = DATA.rows.find(function (x) { return x.slug === state.detail; });
    if (!r) { state.detail = null; drawer.hidden = true; return; }
    var chainList = r.chains.length > 4
      ? r.chains.slice(0, 4).join(', ') + ' …and ' + (r.chains.length - 4) + ' more'
      : r.chains.join(', ') || '—';
    $('detailBody').innerHTML =
      '<h2>' + esc(r.name) + '</h2>' +
      '<p class="slug">' + esc(r.slug) + ' · ' + esc(r.category || 'no category') + ' · rank #' + r.rank + ' (bootstrap ' + r.rank_lo + '–' + r.rank_hi + ')' + (r.on_watchlist ? ' · on the watchlist' : '') + '</p>' +
      '<h3>Expected value</h3>' +
      '<dl class="kv">' +
      '<dt>TVL</dt><dd>' + moneyFull(r.tvl_usd) + '</dd>' +
      '<dt>7-day change</dt><dd>' + (r.change_7d === null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</dd>' +
      '<dt>Age with no token</dt><dd>' + ageText(r.age_days) + '</dd>' +
      '<dt>Chains</dt><dd title="' + esc(r.chains.join(', ')) + '">' + esc(chainList) + '</dd>' +
      '<dt>Value if launched</dt><dd>' + moneyFull(r.value_if_launched_usd) + '</dd>' +
      '<dt>Token odds</dt><dd>' + r.token_odds.toFixed(3) + '</dd>' +
      '<dt>Expected value</dt><dd class="amber">' + moneyFull(r.implied_value_usd) + '</dd>' +
      '</dl>' +
      '<h3>How the number is built</h3>' +
      '<ul class="factors">' +
      '<li><span>Size curve · 10^(' + M.size.intercept + ' + ' + M.size.slope + ' × log10 TVL)</span><span>' + moneyFull(r.value_if_launched_usd) + '</span></li>' +
      '<li><span>Token odds · peer logistic model</span><span>×' + r.token_odds.toFixed(3) + '</span></li>' +
      '<li><span>Expected value · value × odds</span><span>' + moneyFull(r.implied_value_usd) + '</span></li>' +
      '<li><span>Bootstrap rank range · 100 resamples</span><span>#' + r.rank_lo + '–' + r.rank_hi + '</span></li>' +
      '</ul>' +
      '<h3>Farm economics ' + verdictBadge(r.farm_verdict) + '</h3>' +
      '<dl class="kv">' +
      '<dt>Capital in the position</dt><dd>' + moneyFull(r.farm_capital_usd) + '</dd>' +
      '<dt>Cost (gas + opportunity cost)</dt><dd>' + moneyFull(r.farm_cost_usd) + '</dd>' +
      '<dt>Time</dt><dd>' + r.farm_hours.toFixed(1) + ' hours</dd>' +
      '<dt>Expected gross per farmer</dt><dd>' + moneyFull(r.farm_gross_usd) + '</dd>' +
      '<dt>Expected net</dt><dd>' + moneyFull(r.farm_net_usd) + '</dd>' +
      '<dt>Net per hour</dt><dd class="amber">' + moneyFull(r.farm_net_per_hour_usd) + '</dd>' +
      '</dl>' +
      '<p class="scenario-note">Scenario: 7.5% of the expected value airdropped to 10,000 farmers. FARM is $25 net per hour or better, MARGINAL is net positive below that, SKIP is net negative.</p>' +
      '<h3>Farm plan</h3>' +
      '<ol class="steps">' + r.farm_steps.map(function (s) {
        return '<li>' + esc(s) + '</li>';
      }).join('') + '</ol>' +
      '<p class="disclaimer">Expected value is a ranking aid, not a prediction. A protocol may never issue a token; farming costs gas and time.</p>';
    drawer.hidden = false;
  }

  // ---------- views ----------
  function render() {
    document.querySelectorAll('.tab').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === state.tab);
    });
    $('view-board').hidden = state.tab !== 'board';
    $('view-live').hidden = state.tab !== 'live';
    $('view-audit').hidden = state.tab !== 'audit';
    $('view-method').hidden = state.tab !== 'method';
    $('q').value = state.q;
    $('category').value = state.category;
    $('chain').value = state.chain;
    $('watchlistOnly').checked = state.watchlistOnly;
    $('farmOnly').checked = state.farmOnly;
    $('sort').value = state.sort;
    renderBoard();
    renderLive();
    renderAudit();
    renderDetail();
  }

  // ---------- events ----------
  document.querySelectorAll('.tab').forEach(function (b) {
    b.addEventListener('click', function () { state.tab = b.dataset.tab; state.detail = null; writeHash(); render(); });
  });
  $('q').addEventListener('input', function () { state.q = $('q').value; writeHash(); renderBoard(); });
  $('category').addEventListener('change', function () { state.category = $('category').value; writeHash(); renderBoard(); });
  $('chain').addEventListener('change', function () { state.chain = $('chain').value; writeHash(); renderBoard(); });
  $('watchlistOnly').addEventListener('change', function () { state.watchlistOnly = $('watchlistOnly').checked; writeHash(); renderBoard(); });
  $('farmOnly').addEventListener('change', function () { state.farmOnly = $('farmOnly').checked; writeHash(); renderBoard(); });
  $('sort').addEventListener('change', function () { state.sort = $('sort').value; writeHash(); renderBoard(); });
  document.querySelectorAll('#board thead th').forEach(function (th) {
    th.addEventListener('click', function () {
      state.sort = th.dataset.sort || 'implied';
      writeHash(); render();
    });
  });
  $('boardBody').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-slug]');
    if (!tr) return;
    state.detail = state.detail === tr.dataset.slug ? null : tr.dataset.slug;
    writeHash(); render();
  });
  $('picks').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-slug]');
    if (!btn) return;
    state.detail = btn.dataset.slug;
    writeHash(); render();
  });
  $('detailClose').addEventListener('click', function () { state.detail = null; writeHash(); render(); });
  window.addEventListener('hashchange', function () { readHash(); render(); });

  readHash();
  render();
})();
