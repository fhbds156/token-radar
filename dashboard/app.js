// Token Radar dashboard: renders window.RADAR with no network.
//
// The page recomputes every row's implied value from the snapshot figures (TVL, seven-day
// change, age, chain count) through the same model main.ts ran, so the page and board.json
// always agree. Farm plans are generated here from each row's own record — category,
// chains, TVL, age — by the same derivation main.ts used. Nothing about a name is
// special-cased anywhere.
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

  // ---------- the model, recomputed in the page ----------
  function impliedOf(r) {
    var growthPct = Math.min(M.growth_cap, Math.max(M.growth_floor, r.change_7d === null ? 0 : r.change_7d));
    var growthMult = 1 + (growthPct / 100) * M.growth_weight;
    var age = r.age_days === null ? M.unknown_age_days : r.age_days;
    var maturityMult = M.maturity_floor + (Math.min(Math.max(age, 0), M.maturity_days) / M.maturity_days) * M.maturity_range;
    var breadthMult = 1 + M.breadth_per_chain * Math.min(r.chains.length, M.breadth_max_chains);
    var implied = Math.max(1, Math.round(r.tvl_usd * M.base_multiple * growthMult * maturityMult * breadthMult));
    return { implied: implied, growthPct: growthPct, growthMult: growthMult, maturityMult: maturityMult, breadthMult: breadthMult };
  }

  // ---------- farm plans, derived from the row ----------
  function capitalFor(r) {
    if (r.tvl_usd >= 5000000000) return 250;
    if (r.tvl_usd >= 1000000000) return 150;
    if (r.tvl_usd >= 100000000) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(r, capital, chain) {
    var c = (r.category || '').toLowerCase();
    var name = r.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0 || c.indexOf('uncollateralized') >= 0)
      return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0 || c.indexOf('liquidity manager') >= 0 || c.indexOf('farm') >= 0)
      return 'Provide $' + capital + ' of liquidity to ' + name + '\u2019s main pool on ' + chain + ' and keep the position open.';
    if (c.indexOf('bridge') >= 0 || c.indexOf('cross chain') >= 0)
      return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0 || c.indexOf('staking pool') >= 0)
      return 'Stake $' + capital + ' of the chain\u2019s staking asset through ' + name + ' and keep the receipt.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('basis trading') >= 0)
      return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
    if (c.indexOf('prediction') >= 0)
      return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0)
      return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('stable') >= 0)
      return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0)
      return 'Mint $' + capital + ' of the protocol\u2019s yield asset on ' + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    if (c.indexOf('chain') >= 0 && c.indexOf('cross') < 0)
      return 'Bridge $' + capital + ' of USDC to ' + name + '\u2019s chain and use it in one of its apps.';
    if (c.indexOf('payment') >= 0 || c.indexOf('card') >= 0)
      return 'Deposit $' + capital + ' into ' + name + ' on ' + chain + ' and make one payment with it.';
    if (c.indexOf('index') >= 0)
      return 'Buy $' + capital + ' of the ' + name + ' index on ' + chain + ' and hold the position.';
    if (c.indexOf('governance') >= 0)
      return 'Deposit $' + capital + ' into ' + name + ' on ' + chain + ' and vote once on its governance.';
    if (c.indexOf('otc') >= 0) return 'Place one $' + capital + ' order on ' + name + ' and complete the trade.';
    if (c.indexOf('btc') >= 0) return 'Deposit $' + capital + ' of BTC into ' + name + ' on ' + chain + ' and keep the position open.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function farmSteps(r) {
    var chain = r.chains.length ? r.chains[0] : 'its main chain';
    var capital = capitalFor(r);
    var hold = holdDaysFor(r.age_days);
    var gas = capital >= 150 ? 8 : 4;
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(r, capital, chain), cost: '$' + capital + ' of capital and about $' + gas + ' of gas', time: '15 minutes to set up' },
      { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Before you withdraw, open the protocol\u2019s own points or rewards page and claim only from the link it publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' },
    ];
  }

  // ---------- state ----------
  var state = {
    tab: 'board',
    q: '',
    category: '',
    chain: '',
    watchlistOnly: false,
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
    if (state.sort !== 'implied') h.set('sort', state.sort);
    if (state.detail) h.set('detail', state.detail);
    var s = h.toString();
    history.replaceState(null, '', s ? '#' + s : location.pathname + location.search);
  }

  // ---------- header, stats, filters ----------
  function $(id) { return document.getElementById(id); }
  $('asOf').textContent = DATA.as_of;
  $('asOfFooter').textContent = DATA.as_of;
  $('modelVersion').textContent = DATA.model_version + ' (TVL × ' + M.base_multiple + ')';
  var top = DATA.rows[0];
  $('stats').innerHTML =
    '<div class="stat"><b>' + DATA.board_size + '</b><span>pre-token protocols ranked</span></div>' +
    '<div class="stat"><b>' + DATA.watchlist_size + '</b><span>on the watchlist</span></div>' +
    '<div class="stat"><b>' + DATA.early_size + '</b><span>rankable beyond the watchlist</span></div>' +
    '<div class="stat"><b>' + moneyFull(top ? top.implied_value_usd : 0) + '</b><span>top implied launch value</span></div>';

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
      if (state.category && r.category !== state.category) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var by = {
      implied: function (a, b) { return b.implied_value_usd - a.implied_value_usd; },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
      change: function (a, b) { return (b.change_7d === null ? -Infinity : b.change_7d) - (a.change_7d === null ? -Infinity : a.change_7d); },
      age: function (a, b) { return (b.age_days === null ? -1 : b.age_days) - (a.age_days === null ? -1 : a.age_days); },
      rank: function (a, b) { return a.rank - b.rank; },
      name: function (a, b) { return a.name.localeCompare(b.name); },
      category: function (a, b) { return (a.category || '').localeCompare(b.category || ''); },
      chains: function (a, b) { return b.chains.length - a.chains.length; },
    };
    var fn = by[state.sort] || by.implied;
    return rows.slice().sort(function (a, b) { return fn(a, b) || a.rank - b.rank; });
  }

  function renderBoard() {
    var rows = filteredRows();
    $('count').textContent = rows.length + ' of ' + DATA.rows.length + ' protocols shown';
    $('boardBody').innerHTML = rows.map(function (r) {
      var calc = impliedOf(r);
      return '<tr data-slug="' + esc(r.slug) + '"' + (state.detail === r.slug ? ' class="selected"' : '') + '>' +
        '<td>' + r.rank + '</td>' +
        '<td class="name"><b>' + esc(r.name) + '</b><span class="slug">' + esc(r.slug) + '</span>' +
        (r.on_watchlist ? '<span class="badge">watchlist</span>' : '') + '</td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + r.chains.length + (r.chains.length ? ' · ' + esc(r.chains[0]) : '') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + ageText(r.age_days) + '</td>' +
        '<td class="num implied">' + moneyFull(calc.implied) + '</td>' +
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

  // ---------- detail ----------
  function renderDetail() {
    var drawer = $('detail');
    if (!state.detail) { drawer.hidden = true; $('detailBody').innerHTML = ''; return; }
    var r = DATA.rows.find(function (x) { return x.slug === state.detail; });
    if (!r) { state.detail = null; drawer.hidden = true; return; }
    var calc = impliedOf(r);
    var steps = farmSteps(r);
    var base = Math.round(r.tvl_usd * M.base_multiple);
    var chainList = r.chains.length > 4
      ? r.chains.slice(0, 4).join(', ') + ' …and ' + (r.chains.length - 4) + ' more'
      : r.chains.join(', ') || '—';
    $('detailBody').innerHTML =
      '<h2>' + esc(r.name) + '</h2>' +
      '<p class="slug">' + esc(r.slug) + ' · ' + esc(r.category || 'no category') + ' · rank #' + r.rank + (r.on_watchlist ? ' · on the watchlist' : '') + '</p>' +
      '<h3>Implied launch value</h3>' +
      '<dl class="kv">' +
      '<dt>TVL</dt><dd>' + moneyFull(r.tvl_usd) + '</dd>' +
      '<dt>7-day change</dt><dd>' + (r.change_7d === null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</dd>' +
      '<dt>Age with no token</dt><dd>' + ageText(r.age_days) + '</dd>' +
      '<dt>Chains</dt><dd title="' + esc(r.chains.join(', ')) + '">' + esc(chainList) + '</dd>' +
      '<dt>Implied launch value</dt><dd class="amber">' + moneyFull(calc.implied) + '</dd>' +
      '</dl>' +
      '<h3>How the number is built</h3>' +
      '<ul class="factors">' +
      '<li><span>Base · TVL × ' + M.base_multiple + '</span><span>' + moneyFull(base) + '</span></li>' +
      '<li><span>Growth × ' + calc.growthMult.toFixed(3) + ' (' + (calc.growthPct > 0 ? '+' : '') + calc.growthPct.toFixed(1) + '% over 7 days)</span><span>×' + calc.growthMult.toFixed(3) + '</span></li>' +
      '<li><span>Maturity × ' + calc.maturityMult.toFixed(3) + ' (' + ageText(r.age_days) + ' old)</span><span>×' + calc.maturityMult.toFixed(3) + '</span></li>' +
      '<li><span>Breadth × ' + calc.breadthMult.toFixed(3) + ' (' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ')</span><span>×' + calc.breadthMult.toFixed(3) + '</span></li>' +
      '</ul>' +
      '<h3>Farm plan</h3>' +
      '<ol class="steps">' + steps.map(function (s) {
        return '<li>' + esc(s.text) + '<span class="meta">Cost: ' + esc(s.cost) + ' · Time: ' + esc(s.time) + '</span></li>';
      }).join('') + '</ol>' +
      '<p class="disclaimer">Implied value is a ranking aid, not a prediction. A protocol may never issue a token; farming costs gas and time.</p>';
    drawer.hidden = false;
  }

  // ---------- views ----------
  function render() {
    document.querySelectorAll('.tab').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === state.tab);
    });
    $('view-board').hidden = state.tab !== 'board';
    $('view-live').hidden = state.tab !== 'live';
    $('view-method').hidden = state.tab !== 'method';
    $('q').value = state.q;
    $('category').value = state.category;
    $('chain').value = state.chain;
    $('watchlistOnly').checked = state.watchlistOnly;
    $('sort').value = state.sort;
    renderBoard();
    renderLive();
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
  $('detailClose').addEventListener('click', function () { state.detail = null; writeHash(); render(); });
  window.addEventListener('hashchange', function () { readHash(); render(); });

  readHash();
  render();
})();
