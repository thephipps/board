/*
 * Phipps board dashboard, website version.
 *
 * The Squarespace page holds only:
 *   <div id="phipps-board"></div>
 *   <script src="https://<github pages address>/board.js"></script>
 *
 * This file loads the layout (board.html), the styles (board.css), d3, and the
 * data files in data/, then runs the drawing code (board-app.js). The drawing
 * code was written for the Claude dashboard, so the small `dash` object below
 * offers the same calls: dash.data, dash.calc and dash.draw.
 */
(function () {
  var script = document.currentScript;
  var BASE = script ? script.src.replace(/[^/]*$/, '') : '';
  var root = document.getElementById('phipps-board');
  if (!root || root.dataset.started) return;
  root.dataset.started = '1';

  // A fallback only. The live list is window.BD_DATASETS in board-app.js, which is
  // never cached, so adding a data file never depends on browsers refreshing this one.
  var DATASETS = {
    season: { file: 'data/season_events.csv', format: 'csv' },
    income: { file: 'data/contributed_income_by_day.csv', format: 'csv' },
    income_summary: { file: 'data/income_summary.csv', format: 'csv' },
    board_giving: { file: 'data/board_giving_participation.csv', format: 'csv' },
    surveys: { file: 'data/survey_summaries.json', format: 'json' },
    meetings: { file: 'data/board_meetings.csv', format: 'csv' },
    ticket_links: { file: 'data/ticket_links.csv', format: 'csv' },
    milestones: { file: 'data/strategic_plan_milestones.csv', format: 'csv' },
  };
  var D3 = 'https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js';

  var state = {};      // dataset id -> {status, data}
  var calcs = {};      // calc id -> {inputs, fn}
  var calcCache = {};  // calc id -> result
  var draws = [];      // [name, fn]

  function get(url, as) {
    // no-cache: the browser checks with GitHub for a newer copy every time, so new numbers show at once.
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(url + ': ' + r.status);
      return as === 'json' ? r.json() : r.text();
    });
  }
  function loadScript(src, skip) {
    return new Promise(function (ok, fail) {
      if (skip) return ok();
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = function () { fail(new Error(src + ' did not load')); };
      document.head.appendChild(s);
    });
  }

  var dash = {
    data: function (id) {
      if (calcs[id]) {
        if (id in calcCache) return calcCache[id];
        var c = calcs[id], args = [], status = 'ok';
        for (var i = 0; i < c.inputs.length; i++) {
          var d = dash.data(c.inputs[i]);
          if (d.status !== 'ok') { status = d.status; break; }
          args.push(d.data);
        }
        var res;
        if (status !== 'ok') res = { status: status, data: null };
        else {
          try { res = { status: 'ok', data: c.fn.apply(null, args) }; }
          catch (e) { console.error('Phipps dashboard calc ' + id, e); res = { status: 'error', data: null }; }
        }
        if (status !== 'loading') calcCache[id] = res;
        return res;
      }
      return state[id] || { status: 'missing', data: [] };
    },
    calc: function (id, spec) { calcs[id] = spec; },
    draw: function (name, fn) {
      if (fn) { draws.push([name, fn]); return; }
      draws.forEach(function (d) { if (d[0] === name) run(d); });
    },
    colors: ['#005DAC', '#8F8681', '#EF3E2D', '#7B0165'],
  };
  function run(d) {
    root.querySelectorAll('[data-draw="' + d[0] + '"]').forEach(function (el) {
      try { d[1](el); } catch (e) { console.error('Phipps dashboard drawing ' + d[0], e); }
    });
  }
  function drawAll() { draws.forEach(run); }

  // Styles first, so nothing flashes unstyled.
  var css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = BASE + 'board.css?v=' + Date.now();
  document.head.appendChild(css);
  root.innerHTML = '<p class="bd-loading" style="text-align:center;padding:48px 0;color:#5E5755">Loading the latest figures…</p>';

  Promise.all([get(BASE + 'board.html'), loadScript(D3, !!window.d3)]).then(function (r) {
    root.innerHTML = r[0];
    window.dash = dash;
    window.BD_BASE = BASE;  // where the data files (and posted minutes) live
    // The drawing code registers its calcs and drawings when it runs.
    return loadScript(BASE + 'board-app.js?v=' + Date.now()).then(function () {
      if (window.BD_DATASETS) DATASETS = window.BD_DATASETS;
      Object.keys(DATASETS).forEach(function (id) { state[id] = { status: 'loading', data: [] }; });
      drawAll();
    });
  }).then(function () {
    return Promise.all(Object.keys(DATASETS).map(function (id) {
      var ds = DATASETS[id];
      return get(BASE + ds.file, ds.format === 'json' ? 'json' : 'text').then(function (body) {
        state[id] = { status: 'ok', data: ds.format === 'csv' ? window.d3.csvParse(body) : body };
      }, function (e) {
        console.error('Phipps dashboard', e);
        state[id] = { status: 'error', data: [] };
      });
    }));
  }).then(function () {
    calcCache = {};
    drawAll();
    var w = root.clientWidth, t;
    window.addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(function () { if (root.clientWidth !== w) { w = root.clientWidth; drawAll(); } }, 150);
    });
  }).catch(function (e) {
    console.error('Phipps dashboard', e);
    root.innerHTML = '<p style="text-align:center;padding:48px 0">This page did not load. Please refresh the page, or contact Ben Thietje.</p>';
  });
})();
