/* Phipps board dashboard: the page's drawing code. Runs after board.js has loaded the layout. */

// The data files board.js loads. Listed here, not in board.js, because this file is
// fetched fresh on every visit while browsers may keep board.js for 10 minutes.
// Add a new data file here (and to publish_board_site.py).
window.BD_DATASETS = {
  season: { file: 'data/season_events.csv', format: 'csv' },
  income: { file: 'data/contributed_income_by_day.csv', format: 'csv' },
  income_summary: { file: 'data/income_summary.csv', format: 'csv' },
  board_giving: { file: 'data/board_giving_participation.csv', format: 'csv' },
  surveys: { file: 'data/survey_summaries.json', format: 'json' },
  meetings: { file: 'data/board_meetings.csv', format: 'csv' },
  ticket_links: { file: 'data/ticket_links.csv', format: 'csv' },
  milestones: { file: 'data/strategic_plan_milestones.csv', format: 'csv' },
};

(function () {
  // Fixed reference chosen by the board: the FY2027 contributed-income goal.
  window.BD_GOAL = 652000;

  dash.calc('income_kpi', {
    inputs: ['income_summary'],
    title: 'Progress against goal and last year',
    description: 'FY2027 to date as a share of the $652,000 goal, and the change from the same date in FY2026.',
    fn: (summary) => {
      const r = summary[0];
      if (!r) return [];
      const now = Number(r.fy2027_to_date), prior = Number(r.fy2026_same_window);
      return [{
        pct_of_goal: Math.round(now / 652000 * 1000) / 10,
        change_pct: Math.round((now - prior) / prior * 1000) / 10,
      }];
    },
  });

  dash.calc('season_kpi', {
    inputs: ['season'],
    title: 'Season totals',
    description: 'Seats filled at events already hosted; the audience score across every survey response this season, (average rating minus 4) times 100; and where this season\'s ticket buyers live, by order zip code.',
    fn: (season) => {
      const played = season.filter((r) => r.status === 'Closed');
      const tickets = d3.sum(played, (r) => Number(r.tickets));
      const capacity = d3.sum(played, (r) => Number(r.capacity));
      const rated = season.filter((r) => r.stars_total && Number(r.survey_responses) > 0);
      const responses = d3.sum(rated, (r) => Number(r.survey_responses));
      const stars = d3.sum(rated, (r) => Number(r.stars_total));
      return [{
        played_events: played.length,
        played_tickets: tickets,
        played_capacity: capacity,
        played_pct: Math.round(tickets / capacity * 1000) / 10,
        survey_responses: responses,
        avg_rating: Math.round(stars / responses * 100) / 100,
        audience_score: Math.round((stars / responses - 4) * 100),
        outside_hudson_pct: Math.round(100 - 100 * d3.sum(season, (r) => Number(r.zip_hudson)) / d3.sum(season, (r) => Number(r.zip_tickets))),
        minnesota_pct: Math.round(100 * d3.sum(season, (r) => Number(r.zip_mn)) / d3.sum(season, (r) => Number(r.zip_tickets))),
        rest_of_wisconsin_pct: Math.round(100 * d3.sum(season, (r) => Number(r.zip_wi)) / d3.sum(season, (r) => Number(r.zip_tickets))),
      }];
    },
  });
})();

(function () {
  // Shared by the later scripts, which each run in their own scope.
  // Phipps brand colors, as on thephipps.org. Reach: Hudson, rest of Wisconsin, Minnesota, elsewhere.
  window.BD_C = { violet: '#7B0165', blue: '#005DAC', orange: '#EF3E2D', slate: '#8F8681' };
  window.BD_REACH = ['#7B0165', '#005DAC', '#EF3E2D', '#8F8681'];
  window.fmtUSD = d3.format('$,.0f');
  window.fmtInt = d3.format(',');
  window.parseDay = d3.utcParse('%Y-%m-%d');
  window.fmtDay = d3.utcFormat('%b %-d');
  window.fmtDayYr = d3.utcFormat('%b %-d, %Y');
  window.short$ = (v) => v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : '$' + Math.round(v / 1000) + 'K';

  function settle(el, st) { if (st !== 'loading') el.classList.remove('dash-skeleton'); }

  // A single value drawn from one row of a dataset or calc.
  function value(name, src, pick, rowPick) {
    dash.draw(name, (el) => {
      const d = dash.data(src);
      settle(el, d.status);
      const rows = d.status === 'ok' && Array.isArray(d.data) ? d.data : [];
      const row = rowPick ? rows.find(rowPick) : rows[0];
      if (!row) { el.textContent = '—'; return; }
      el.textContent = pick(row);
    });
  }
  const fy = (y) => (r) => r.fiscal_year === y;

  value('asof', 'income_summary', (r) => fmtDayYr(parseDay(r.as_of)));
  value('t_income', 'income_summary', (r) => fmtUSD(Number(r.fy2027_to_date)));
  value('v_income', 'income_summary', (r) => short$(Number(r.fy2027_to_date)));
  value('t_goalpct', 'income_kpi', (r) => r.pct_of_goal + '%');
  value('v_goalpct', 'income_kpi', (r) => r.pct_of_goal + '%');
  value('t_played', 'season_kpi', (r) => Math.round(r.played_pct) + '%');
  value('v_played', 'season_kpi', (r) => Math.round(r.played_pct) + '%');
  value('v_played_t', 'season_kpi', (r) => fmtInt(r.played_tickets));
  value('v_played_c', 'season_kpi', (r) => fmtInt(r.played_capacity));
  value('v_played_n', 'season_kpi', (r) => r.played_events);
  value('t_rating', 'season_kpi', (r) => String(r.audience_score));
  value('v_rating', 'season_kpi', (r) => String(r.audience_score));
  value('v_resp', 'season_kpi', (r) => fmtInt(r.survey_responses));
  dash.calc('reach', {
    inputs: ['season'],
    title: 'Where ticket buyers live',
    description: 'Tickets for every event this season, grouped by the zip code on the order.',
    fn: (season) => {
      const total = d3.sum(season, (r) => Number(r.zip_tickets));
      return [['Hudson', 'zip_hudson'], ['Rest of Wisconsin', 'zip_wi'], ['Minnesota', 'zip_mn'], ['Elsewhere', 'zip_other']].map(([area, col]) => {
        const tickets = d3.sum(season, (r) => Number(r[col]));
        return { area, tickets, pct: Math.round(100 * tickets / total) };
      });
    },
  });

  dash.calc('reach_program', {
    inputs: ['season'],
    title: 'Where ticket buyers live, by program area',
    description: 'Tickets for every event this season, grouped by program area and by the zip code on the order.',
    fn: (season) => {
      const groups = d3.rollups(season.filter((r) => r.program), (rows) => {
        const s = (c) => d3.sum(rows, (r) => Number(r[c]));
        const total = s('zip_tickets');
        return { tickets: total, hudson_pct: Math.round(100 * s('zip_hudson') / total), wisconsin_pct: Math.round(100 * s('zip_wi') / total),
                 minnesota_pct: Math.round(100 * s('zip_mn') / total), elsewhere_pct: Math.round(100 * s('zip_other') / total) };
      }, (r) => r.program);
      return groups.map(([program, v]) => ({ program, ...v })).sort((a, b) => b.tickets - a.tickets);
    },
  });

  document.querySelectorAll('.bd-reach-key .bd-sw[data-key]').forEach((s) => { s.style.background = window.BD_REACH[Number(s.dataset.key)]; });

  dash.draw('reach_program', (box) => {
    const d = dash.data('reach_program');
    box.replaceChildren();
    if (d.status === 'error') { const p = document.createElement('p'); p.className = 'bd-err'; p.textContent = 'The program area breakdown did not load.'; box.append(p); return; }
    if (d.status !== 'ok' || !Array.isArray(d.data)) return;
    const parts = [['hudson_pct', 'Hudson'], ['wisconsin_pct', 'Rest of Wisconsin'], ['minnesota_pct', 'Minnesota'], ['elsewhere_pct', 'Elsewhere']];
    for (const r of d.data) {
      const row = document.createElement('div'); row.className = 'bd-stack-row';
      const name = document.createElement('div'); name.className = 'bd-stack-name';
      const b = document.createElement('b'); b.textContent = r.program;
      const small = document.createElement('span'); small.textContent = fmtInt(r.tickets) + ' tickets';
      name.append(b, small);
      const bar = document.createElement('div'); bar.className = 'bd-stack-bar';
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', r.program + ': ' + parts.map(([k, l]) => l + ' ' + r[k] + '%').join(', '));
      parts.forEach(([k], i) => {
        if (!r[k]) return;
        const seg = document.createElement('i'); seg.style.width = r[k] + '%'; seg.style.background = window.BD_REACH[i];
        seg.title = parts[i][1] + ': ' + r[k] + '%';
        if (r[k] >= 9) { const lab = document.createElement('span'); lab.textContent = r[k] + '%'; seg.append(lab); }
        bar.append(seg);
      });
      row.append(name, bar);
      box.append(row);
    }
  });

  dash.draw('reach_bars', (box) => {
    const d = dash.data('reach');
    box.replaceChildren();
    if (d.status === 'error') { const p = document.createElement('p'); p.className = 'bd-err'; p.textContent = 'Did not load.'; box.append(p); return; }
    if (d.status !== 'ok' || !Array.isArray(d.data)) return;
    for (const r of d.data) {
      const row = document.createElement('div'); row.className = 'bd-hb';
      const label = document.createElement('span'); label.textContent = r.area;
      const track = document.createElement('i'); const fill = document.createElement('b');
      fill.style.width = Math.min(100, r.pct) + '%'; fill.style.background = window.BD_C.blue; track.append(fill);
      const val = document.createElement('em'); val.textContent = r.pct + '%';
      val.dataset.source = 'reach'; val.dataset.field = 'pct'; val.dataset.where = 'area=' + encodeURIComponent(r.area);
      row.append(label, track, val); box.append(row);
    }
  });
  value('v_bgave', 'board_giving', (r) => r.members_who_gave, fy('FY2027'));
  value('v_bmembers', 'board_giving', (r) => r.board_members, fy('FY2027'));
  value('v_bprior', 'board_giving', (r) => r.members_who_gave, fy('FY2026'));
  value('v_bprior_m', 'board_giving', (r) => r.board_members, fy('FY2026'));
  // Combined board total. The data leaves it blank until a few members have
  // given (so it can't reveal one person's gift); then the phrase is omitted.
  function boardTotal(name, year, lead) {
    dash.draw(name, (el) => {
      const d = dash.data('board_giving');
      settle(el, d.status);
      el.textContent = '';
      const rows = d.status === 'ok' && Array.isArray(d.data) ? d.data : [];
      const row = rows.find(fy(year));
      const raw = row ? row.total_given : null;
      if (raw === null || raw === undefined || raw === '' || isNaN(Number(raw))) return;
      const b = document.createElement('b'); b.textContent = fmtUSD(Number(raw));
      el.append(lead, b);
    });
  }
  boardTotal('v_btotal', 'FY2027', ' totaling ');
  boardTotal('v_bprior_total', 'FY2026', ' for ');

  dash.draw('v_change', (el) => {
    const d = dash.data('income_kpi');
    const r = d.status === 'ok' && d.data && d.data[0];
    if (!r) { el.textContent = '—'; el.className = ''; return; }
    el.textContent = (r.change_pct >= 0 ? '▲ ' : '▼ ') + Math.abs(r.change_pct) + '%';
    el.className = r.change_pct >= 0 ? 'bd-up' : 'bd-down';
  });
  dash.draw('t_change', (el) => {
    const d = dash.data('income_kpi');
    const r = d.status === 'ok' && d.data && d.data[0];
    if (!r) { el.textContent = '—'; return; }
    el.textContent = Math.abs(r.change_pct) + '% ' + (r.change_pct >= 0 ? 'ahead of' : 'behind');
  });

  function meter(name, src, share, rowPick) {
    dash.draw(name, (el) => {
      const d = dash.data(src);
      const rows = d.status === 'ok' && Array.isArray(d.data) ? d.data : [];
      const row = rowPick ? rows.find(rowPick) : rows[0];
      el.replaceChildren();
      if (!row) return;
      const s = document.createElement('span');
      const v = Math.max(0, Math.min(1, share(row)));
      s.style.width = (v * 100).toFixed(1) + '%';
      s.style.background = window.BD_C.blue;
      el.append(s);
    });
  }
  meter('m_income', 'income_kpi', (r) => r.pct_of_goal / 100);
  meter('m_played', 'season_kpi', (r) => r.played_pct / 100);
  meter('m_board', 'board_giving', (r) => r.members_who_gave / r.board_members, fy('FY2027'));
})();

(function () {
  // Running-total line chart, day by day: each point compares the same date in both years.
  window.BD_LINE = { fy27: '#005DAC', fy26: '#8F8681', goal: '#EF3E2D' };
  document.querySelectorAll('.bd-sw[data-series]').forEach((s) => {
    const c = [window.BD_LINE.fy27, window.BD_LINE.fy26, window.BD_LINE.goal][Number(s.dataset.series)];
    if (s.classList.contains('bd-sw-dash')) s.style.borderTopColor = c; else s.style.background = c;
  });
  dash.draw('income_chart', (el) => {
    const d = dash.data('income');
    el.replaceChildren();
    if (d.status === 'error') { const p = document.createElement('p'); p.className = 'bd-err'; p.textContent = 'The income figures did not load.'; el.append(p); return; }
    if (d.status !== 'ok' || !d.data.length) return;
    const goal = window.BD_GOAL;
    const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
    const rows = d.data.map((r) => ({ i: Number(r.day), label: r.date_label, month: r.month_start || '', a: num(r.fy2026_cumulative), b: num(r.fy2027_cumulative) }));

    const W = Math.max(280, el.clientWidth), H = W < 480 ? 230 : 280;
    const m = { t: 18, r: 16, b: 26, l: 50 };
    const x = d3.scaleLinear().domain([0, rows.length - 1]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, Math.max(goal, d3.max(rows, (r) => Math.max(r.a || 0, r.b || 0))) * 1.05]).nice().range([H - m.b, m.t]);

    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H)
      .attr('role', 'img').attr('aria-label', 'Running total of contributed income by day for fiscal 2027 and fiscal 2026, against the 652,000 dollar goal');

    svg.append('g').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat((v) => (v === 0 ? '$0' : '$' + v / 1000 + 'K')))
      .call((g) => g.select('.domain').remove())
      .call((g) => g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'));
    const months = rows.filter((r) => r.month);
    const shown = W < 480 ? months.filter((r, k) => k % 2 === 0) : months;
    const names = new Map(months.map((r) => [r.i, r.month]));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).tickValues(shown.map((r) => r.i)).tickFormat((v) => names.get(v)).tickSize(4).tickPadding(6))
      .call((g) => g.select('.domain').style('stroke', 'var(--cds-chart-axis)'))
      .call((g) => g.selectAll('line').style('stroke', 'var(--cds-chart-axis)'))
      .call((g) => g.selectAll('text').attr('text-anchor', 'start'));

    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(goal)).attr('y2', y(goal))
      .style('stroke', window.BD_LINE.goal).attr('stroke-width', 2).attr('stroke-dasharray', '6 4');
    svg.append('text').attr('class', 'bd-lab').style('fill', window.BD_LINE.goal).attr('x', m.l + 4).attr('y', y(goal) - 6).text('Goal ' + fmtUSD(goal));

    const line = (k) => d3.line().defined((r) => r[k] !== null).x((r) => x(r.i)).y((r) => y(r[k]));
    svg.append('path').datum(rows).attr('d', line('a')).style('fill', 'none').style('stroke', window.BD_LINE.fy26).attr('stroke-width', 2);
    svg.append('path').datum(rows).attr('d', line('b')).style('fill', 'none').style('stroke', window.BD_LINE.fy27).attr('stroke-width', 2.5);

    const cur = rows.filter((r) => r.b !== null);
    const last = cur[cur.length - 1];
    if (last) {
      svg.append('circle').attr('cx', x(last.i)).attr('cy', y(last.a)).attr('r', 3.5).style('fill', window.BD_LINE.fy26);
      svg.append('circle').attr('cx', x(last.i)).attr('cy', y(last.b)).attr('r', 4.5).style('fill', window.BD_LINE.fy27);
      const lab = svg.append('text').attr('class', 'bd-lab').style('fill', window.BD_LINE.fy27)
        .attr('x', x(last.i) + 8).attr('y', y(last.b) - 6).text(short$(last.b) + ' on ' + last.label);
      const len = lab.node().getComputedTextLength();
      if (x(last.i) + 8 + len > W - m.r) lab.attr('x', x(last.i) - 8).attr('text-anchor', 'end');
    }

    const tip = document.createElement('div'); tip.className = 'bd-tip'; tip.hidden = true; el.append(tip);
    const guide = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-axis)').attr('stroke-width', 1).attr('visibility', 'hidden');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px] = d3.pointer(ev);
        const r = rows[Math.max(0, Math.min(rows.length - 1, Math.round(x.invert(px))))];
        guide.attr('x1', x(r.i)).attr('x2', x(r.i)).attr('visibility', 'visible');
        tip.replaceChildren();
        const h = document.createElement('div'); h.textContent = 'Through ' + r.label; tip.append(h);
        if (r.b !== null) { const l = document.createElement('div'); l.textContent = 'FY2027: ' + fmtUSD(r.b); tip.append(l); }
        if (r.a !== null) { const l = document.createElement('div'); const sp = document.createElement('span'); sp.textContent = 'FY2026: ' + fmtUSD(r.a); l.append(sp); tip.append(l); }
        tip.hidden = false;
        const bx = el.getBoundingClientRect();
        const left = Math.min(Math.max(8, x(r.i) * (bx.width / W) - tip.offsetWidth / 2), bx.width - tip.offsetWidth - 8);
        tip.style.left = left + 'px';
        tip.style.top = '4px';
      })
      .on('pointerleave', () => { tip.hidden = true; guide.attr('visibility', 'hidden'); });
  });
})();

(function () {
  // Status follows the reader's date, so it stays right between data refreshes.
  const todayISO = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  window.BD_STATUS = (r) => {
    const today = todayISO(), last = r.closes || r.opens;
    if (r.opens && r.opens <= today && last >= today) return 'Onstage Now';
    if (last && last < today) return 'Closed';
    return r.status === 'Running' ? 'Onstage Now' : r.status;
  };
  const statusChip = (s) => {
    const c = document.createElement('span');
    c.className = 'bd-chip' + (s === 'Closed' ? ' st-closed' : s === 'On sale' ? ' st-sale' : s === 'Onstage Now' ? ' st-running' : '');
    c.textContent = s || '—';
    return c;
  };
  const dateRange = (o, c) => {
    if (!o) return '—';
    const a = parseDay(o), b = parseDay(c || o);
    return +a === +b ? fmtDayYr(a) : fmtDay(a) + ' – ' + fmtDayYr(b);
  };

  dash.draw('season_rows', (tb) => {
    const d = dash.data('season');
    tb.replaceChildren();
    if (d.status === 'error') {
      const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 8; td.className = 'bd-err'; td.textContent = 'The season figures did not load.'; return;
    }
    if (d.status !== 'ok') return;
    for (const r of d.data) {
      const tr = tb.insertRow();
      tr.dataset.key = encodeURIComponent(r.event);
      const ev = tr.insertCell(); ev.className = 'bd-ev';
      if (Number(r.survey_responses) > 0) {
        const a = document.createElement('a'); a.href = '#survey'; a.textContent = r.event;
        a.addEventListener('click', (e) => {
          e.preventDefault();
          window.BD_SURVEY = r.event;
          dash.draw('survey_pick'); dash.draw('survey_detail');
          const s = document.getElementById('survey'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        ev.append(a);
      } else { ev.textContent = r.event; }
      const pg = tr.insertCell(); pg.className = 'bd-prog'; pg.textContent = r.program || '—';
      tr.insertCell().textContent = dateRange(r.opens, r.closes);
      tr.insertCell().append(statusChip(window.BD_STATUS(r)));
      const t = tr.insertCell(); t.className = 'r'; t.textContent = fmtInt(Number(r.tickets));
      const c = tr.insertCell(); c.className = 'r'; c.textContent = fmtInt(Number(r.capacity));
      const p = tr.insertCell(); p.className = 'r';
      const wrap = document.createElement('span'); wrap.className = 'bd-bar';
      const tr_ = document.createElement('i'); const fill = document.createElement('b');
      const pct = Number(r.pct_of_capacity);
      fill.style.width = Math.min(100, pct) + '%';
      fill.style.background = r.status === 'Closed' ? '#005DAC' : 'var(--cds-chart-muted)';
      tr_.append(fill);
      const lbl = document.createElement('span'); lbl.textContent = Math.round(pct) + '%';
      wrap.append(tr_, lbl); p.append(wrap);
      const rt = tr.insertCell(); rt.className = 'r';
      const hasScore = !(r.audience_score === null || r.audience_score === undefined || r.audience_score === '');
      // Fewer than 10 survey responses is too few for a score to mean much.
      rt.textContent = !hasScore ? '' : Number(r.survey_responses) < 10 ? '—' : String(Number(r.audience_score));
    }
  });

  dash.draw('upcoming', (ul) => {
    const d = dash.data('season');
    const s = dash.data('income_summary');
    ul.replaceChildren();
    if (d.status === 'error') { const li = document.createElement('li'); li.className = 'bd-err'; li.textContent = 'The season list did not load.'; ul.append(li); return; }
    if (d.status !== 'ok' || s.status !== 'ok' || !s.data[0]) return;
    const start = parseDay(todayISO());
    const end = d3.utcDay.offset(start, 60);
    const soon = d.data.filter((r) => r.opens && parseDay(r.closes || r.opens) >= start && parseDay(r.opens) <= end);
    if (!soon.length) { const li = document.createElement('li'); li.textContent = 'Nothing on the calendar in the next 60 days.'; ul.append(li); return; }
    // Events playing now get "Onstage Now"; the first one still to open gets "Up next".
    const next = soon.find((r) => window.BD_STATUS(r) !== 'Onstage Now');
    const lk = dash.data('ticket_links');
    const links = new Map((lk.status === 'ok' ? lk.data : []).map((x) => [x.event, x.url]));
    soon.forEach((r) => {
      const li = document.createElement('li');
      const dt = document.createElement('span'); dt.className = 'bd-date'; dt.textContent = fmtDay(parseDay(r.opens));
      const w = document.createElement('span'); w.className = 'bd-what'; w.textContent = r.event;
      const sm = document.createElement('small');
      sm.textContent = (r.opens !== r.closes ? dateRange(r.opens, r.closes) + ' · ' : '') + Math.round(Number(r.pct_of_capacity)) + '% sold';
      w.append(sm);
      const side = document.createElement('span'); side.className = 'ph-side';
      if (window.BD_STATUS(r) === 'Onstage Now') { const tag = document.createElement('span'); tag.className = 'ph-upnext ph-onstage'; tag.textContent = 'Onstage Now'; side.append(tag); }
      else if (r === next) { const tag = document.createElement('span'); tag.className = 'ph-upnext'; tag.textContent = 'Up next'; side.append(tag); }
      // Tickets: the event's page on thephipps.org, or its Ludus page. Only Phipps addresses are linked.
      const url = links.get(r.event);
      if (url && /^https:\/\/(thephipps\.org|www\.thephipps\.org|thephipps\.ludus\.com)\//.test(url)) {
        const a = document.createElement('a'); a.className = 'ph-tix'; a.href = url; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = 'Tickets'; a.setAttribute('aria-label', 'Tickets for ' + r.event);
        side.append(a);
      }
      li.append(dt, w, side);
      ul.append(li);
    });
  });

  dash.draw('milestones', (ul) => {
    const d = dash.data('milestones');
    ul.replaceChildren();
    if (d.status === 'error') { const li = document.createElement('li'); li.className = 'bd-err'; li.textContent = 'The milestones did not load.'; ul.append(li); return; }
    if (d.status !== 'ok') return;
    const rows = d.data.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    for (const r of rows) {
      const li = document.createElement('li');
      const dt = document.createElement('span'); dt.className = 'bd-date'; dt.textContent = r.date ? fmtDayYr(parseDay(r.date)) : '';
      const w = document.createElement('span'); w.className = 'bd-what'; w.textContent = r.item || '';
      if (r.detail) { const sm = document.createElement('small'); sm.textContent = r.detail; w.append(sm); }
      const chip = document.createElement('span'); chip.className = 'bd-chip' + (r.status === 'Done' ? ' done' : ''); chip.textContent = r.status || '';
      li.append(dt, w, chip);
      ul.append(li);
    }
  });

  const share = (y, n) => (n === null || n === undefined || !n ? null : n >= 10 ? Math.round(100 * y / n) + '%' : y + ' of ' + n);

  dash.draw('survey_pick', (sel) => {
    const d = dash.data('surveys');
    const rows = d.status === 'ok' && Array.isArray(d.data) ? d.data : [];
    if (!window.BD_SURVEY && rows.length) window.BD_SURVEY = rows[rows.length - 1].event;
    sel.replaceChildren(...rows.map((r) => new Option(r.event, r.event)));
    sel.value = window.BD_SURVEY || '';
    sel.onchange = () => { window.BD_SURVEY = sel.value; dash.draw('survey_detail'); };
  });

  dash.draw('survey_detail', (box) => {
    const d = dash.data('surveys');
    box.replaceChildren();
    if (d.status === 'error') { const p = document.createElement('p'); p.className = 'bd-err'; p.textContent = 'The survey summaries did not load.'; box.append(p); return; }
    if (d.status !== 'ok' || !Array.isArray(d.data) || !d.data.length) return;
    const r = d.data.find((x) => x.event === window.BD_SURVEY) || d.data[d.data.length - 1];
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const n = Number(r.responses);
    // Lists in the file arrive as JSON text.
    const list = (v) => { if (Array.isArray(v)) return v; try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch (e) { return []; } };
    const starsIn = list(r.stars), channels = list(r.channels), likedQuotes = list(r.liked_quotes), issueQuotes = list(r.issue_quotes);

    const head = el('div');
    head.append(el('h3', '', r.event), el('p', 'bd-sv-meta', n + ' survey responses'));
    box.append(head);

    const stats = el('div', 'bd-sv-stats');
    const stat = (value, label, note) => { const s = el('div', 'bd-sv-stat'); s.append(el('b', '', value), el('span', '', label)); if (note) s.append(el('span', '', note)); stats.append(s); };
    stat(n >= 10 ? String(r.audience_score) : '—', 'Audience score', 'average: ' + Number(r.average).toFixed(2) + ' of 5');
    if (r.nps !== null && r.nps !== undefined) stat(r.nps_answers >= 10 ? (r.nps > 0 ? '+' : '') + r.nps : '—', 'Recommend score', 'answered 9 or 10: ' + r.promoters + '/' + r.nps_answers);
    const v = share(r.value_good, r.value_answers); if (v) stat(v, 'Called the ticket a good or excellent value');
    const f = share(r.first_time, r.first_answers); if (f) stat(f, 'First time at a Phipps event');
    const b = share(r.return_yes, r.return_answers); if (b) stat(b, 'Plan to attend another Phipps event');
    box.append(stats);

    const bars = (title, items, total) => {
      const wrap = el('div'); wrap.append(el('h4', '', title));
      for (const [label, count] of items) {
        const row = el('div', 'bd-hb');
        const track = el('i'); const fill = el('b'); fill.style.width = (total ? Math.min(100, 100 * count / total) : 0) + '%'; fill.style.background = window.BD_C.blue; track.append(fill);
        row.append(el('span', '', label), track, el('em', '', total >= 10 ? Math.round(100 * count / total) + '%' : String(count)));
        wrap.append(row);
      }
      return wrap;
    };
    const cols = el('div', 'bd-sv-cols');
    const stars = starsIn.map((c, i) => [(5 - i) + (5 - i === 1 ? ' star' : ' stars'), c]);
    cols.append(bars('Star ratings', stars, n));
    if (channels.length) cols.append(bars('How they heard about it', channels, Number(r.channel_base) || n));
    const sd = dash.data('season');
    const ev = sd.status === 'ok' ? sd.data.find((x) => x.event === r.event) : null;
    if (ev && Number(ev.zip_tickets) > 0) {
      const g = [['Hudson', Number(ev.zip_hudson)], ['Rest of Wisconsin', Number(ev.zip_wi)], ['Minnesota', Number(ev.zip_mn)], ['Elsewhere', Number(ev.zip_other)]].filter((x) => x[1] > 0);
      cols.append(bars('Where ticket buyers live', g, Number(ev.zip_tickets)));
    }
    box.append(cols);

    const words = el('div', 'bd-sv-cols');
    const block = (title, text, said) => {
      const w = el('div'); w.append(el('h4', '', title), el('p', 'bd-sv-text', text || ''));
      if (said.length) { const q = el('div', 'bd-sv-quotes'); q.append(el('h4', '', 'In their words')); for (const line of said) q.append(el('blockquote', '', line)); w.append(q); }
      return w;
    };
    words.append(block('What they liked', r.liked, likedQuotes), block('Concerns raised', r.issues, issueQuotes));
    box.append(words);
  });

  const safeLink = (u) => typeof u === 'string' && (/^https?:\/\//.test(u) || /^\/_blob\/[0-9a-f]{32}$/.test(u)) ? u : null;

  // The fiscal year's board meetings, in order. Past ones are greyed; the next one gets a badge.
  dash.draw('meetings', (ul) => {
    const d = dash.data('meetings');
    ul.replaceChildren();
    if (d.status === 'error') { const li = document.createElement('li'); li.className = 'bd-err'; li.textContent = 'The meeting schedule did not load.'; ul.append(li); return; }
    if (d.status !== 'ok') return;
    const today = todayISO();
    // Same-day meetings keep the file's order (the board meeting before the members' meeting).
    const rows = d.data.filter((r) => r.date).map((r, i) => ({ ...r, i })).sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.i - b.i);
    const next = rows.find((r) => r.date >= today);
    for (const r of rows) {
      const li = document.createElement('li');
      if (r.date < today) li.className = 'ph-past';
      const dt = document.createElement('span'); dt.className = 'bd-date'; dt.textContent = fmtDay(parseDay(r.date));
      const w = document.createElement('span'); w.className = 'bd-what'; w.textContent = r.title || 'Board meeting';
      const sm = document.createElement('small'); sm.textContent = r.time || '4:00 PM';
      // Blank location = the Blakeman Room, per the note above the list; only exceptions are shown.
      if (r.location) sm.append(' · ' + r.location);
      // Approved minutes, once posted beside the data files, link from the meeting.
      if (r.minutes && /^[\w .,()-]+\.pdf$/i.test(r.minutes)) {
        const a = document.createElement('a'); a.href = BD_BASE + 'minutes/' + encodeURIComponent(r.minutes); a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Minutes';
        sm.append(' · ', a);
      }
      w.append(sm);
      const tag = document.createElement('span');
      if (r === next) { tag.className = 'ph-upnext'; tag.textContent = r.date === today ? 'Today' : 'Next meeting'; }
      li.append(dt, w, tag);
      ul.append(li);
    }
  });
})();

(function () {
  // Month-end figure, so the card lines up with the monthly financial statement in the board packet:
  // the running total on the last day of the last full month before the data's date, and what has come in since.
  dash.calc('income_monthend', {
    inputs: ['income', 'income_summary'],
    fn: (income, summary) => {
      const s = summary[0];
      if (!s) return [];
      const asOf = parseDay(s.as_of);
      const fyStart = d3.utcDay(new Date(Date.UTC(asOf.getUTCMonth() >= 6 ? asOf.getUTCFullYear() : asOf.getUTCFullYear() - 1, 6, 1)));
      const monthEnd = d3.utcDay.offset(d3.utcMonth(asOf), -1);
      if (monthEnd < fyStart) return [];  // in July there is no full month yet
      const day = d3.utcDay.count(fyStart, monthEnd);
      const row = income.find((r) => Number(r.day) === day);
      if (!row || row.fy2027_cumulative === '' || row.fy2027_cumulative == null) return [];
      const at = Number(row.fy2027_cumulative), now = Number(s.fy2027_to_date);
      return [{ label: d3.utcFormat('%b %-d')(monthEnd), at_month_end: at, since: now - at }];
    },
  });

  dash.draw('monthend', (p) => {
    const d = dash.data('income_monthend');
    p.replaceChildren();
    const r = d.status === 'ok' && d.data && d.data[0];
    p.hidden = !r;
    if (!r) return;
    const b1 = document.createElement('b'); b1.textContent = fmtUSD(r.at_month_end);
    const b2 = document.createElement('b'); b2.textContent = (r.since >= 0 ? '+' : '−') + fmtUSD(Math.abs(r.since));
    p.append('Through ' + r.label + ', to compare with the monthly financial statement: ', b1, '. Since then: ', b2, '.');
  });
})();
