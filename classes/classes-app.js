/*
 * Phipps class calendar: the page itself.
 *
 * Reads every open class live from Jackrabbit's public openings feed and shows
 * them as a filterable list or a month calendar. Nothing is typed by hand: a
 * class appears here as soon as it is set up in Jackrabbit, and its spots left
 * are as current as Jackrabbit's.
 *
 * Classes that Jackrabbit lists more than once (a punch card and a semester
 * option, or one workshop on several dates) are shown as one card with a row
 * for each option.
 */
(function () {
  'use strict';
  var root = document.getElementById('phipps-classes');
  if (!root) return;

  var FEED = 'https://app.jackrabbitclass.com/jr3.0/Openings/OpeningsJson?OrgID=546477';
  var JR_LIST = 'https://app.jackrabbitclass.com/jr3.0/Openings/OpeningsDirect?OrgID=546477&sort=class';
  var PHONE = '715-386-2305';

  // Program areas, in brand colors (Brand/README.md). Color is used only for
  // stripes, dots and fills; text stays black, since Light Green fails contrast.
  var AREAS = [
    { id: 'dance', label: 'Dance', color: '#005DAC' },
    // Dance, Art, Music and Theatre keep their brand program colors. Pottery and
    // Movement & Wellness have none of their own, so they take brand Yellow and Teal,
    // the two colors that look least like the other four.
    { id: 'wellness', label: 'Movement & Wellness', color: '#00AAAC' },
    { id: 'art', label: 'Art', color: '#EF3E2D' },
    { id: 'pottery', label: 'Pottery', color: '#FFCF01' },
    { id: 'music', label: 'Music', color: '#92C83E' },
    { id: 'theatre', label: 'Theatre', color: '#7B0165' },
    { id: 'other', label: 'More', color: '#231F20' }
  ];
  var AREA = {};
  AREAS.forEach(function (a) { AREA[a.id] = a; });

  function areaOf(r) {
    var c1 = String(r.category1 || '').toLowerCase();
    var c2 = String(r.category2 || '').toLowerCase();
    if (c1 === 'pottery' || c2 === 'pottery') return 'pottery';
    if (c1 === 'art') return 'art';
    if (c1 === 'dance') return /^(tai chi|yoga|cardio)$/.test(c2) ? 'wellness' : 'dance';
    if (c1 === 'music') return 'music';
    if (/drama|theat/.test(c1)) return 'theatre';
    return 'other';
  }

  // Ages are in months. hi === null means no upper limit.
  var AGES = [
    { id: 'little', label: 'Little ones (under 5)', test: function (a) { return a.lo < 60; } },
    { id: 'kids', label: 'Kids (5–12)', test: function (a) { return a.lo <= 155 && (a.hi === null || a.hi >= 60); } },
    { id: 'teens', label: 'Teens (13–17)', test: function (a) { return a.lo <= 215 && (a.hi === null || a.hi >= 156); } },
    { id: 'adults', label: 'Adults', test: function (a) { return a.hi === null; } },
    { id: 'family', label: 'Grown-up & child', test: function (a, c) { return c.family; } }
  ];
  var AGE = {};
  AGES.forEach(function (a) { AGE[a.id] = a; });

  /* ---------- photos (optional) ----------
   * Turned on per page: <div id="phipps-classes" data-photos="on">. Without it the
   * page looks exactly as it did before photos were added.
   * The photos are the category pictures already on thephipps.org/classes, which
   * Squarespace hosts. Each class gets one by its Jackrabbit Category2, with a
   * fallback for its program area. To change a picture, change its address here.
   */
  var PHOTOS_ON = root.getAttribute('data-photos') === 'on';
  var SQ = 'https://images.squarespace-cdn.com/content/v1/678692d8e9ba3e01ad833141/';
  var PHOTO = {
    ballet: SQ + '08ec2151-06ac-4fe0-83da-f283220c8752/D93E0787-2AB4-4688-BA49-59A95E821159.jpeg',
    tap: SQ + 'ea335b74-3f23-4961-96d3-9ea32fc041e2/Photo+Dec+21%2C+1+58+28+AMopt.jpg',
    littles: SQ + 'cb63d828-1123-4b6e-99dc-94543bd8ddc3/Photo+Dec+21%2C+4+06+05+AMopt.jpg',
    cardio: SQ + 'f0043a36-cfd9-4e88-847d-56063289bf96/Photo+Dec+21%2C+2+09+48+AM+%281%29opt.jpg',
    adultDance: SQ + 'c4948a25-6643-4353-accb-8aa4224f5663/photo+dec+21%2C+2+05+48+am+%281%29.jpg',
    musical: SQ + 'ba0fbd0f-881d-44f8-afab-7962e02ed0cc/Photo+Dec+21%2C+2+53+31+AM+%281%29opt.jpg',
    wellness: SQ + '5b6d52b6-9997-4bea-885b-5640b1ca1dc4/0052238E-97A7-4A4A-A739-3B979AE616FA.jpeg',
    pottery: SQ + '34d661eb-f25d-4a5f-bb92-febffe538cd5/pottery+night+out+2+edit.jpg',
    painting: SQ + '8339b5ef-3443-4f27-9b3f-8e767021084b/PXL_20241205_174633028opt.jpg',
    drawing: SQ + '1319ecff-538d-4dae-b765-aef6a48dc98a/IMG_20190710_103307.jpg',
    textile: SQ + '85d2d116-5cf6-4d2d-99d8-363dc1608b89/20260303_114119.jpg',
    adultArt: SQ + 'b9f98445-7aff-4667-8281-b7033435449e/PXL_20241205_174652179opt.jpg',
    kidsArt: SQ + 'bc495bb7-07bd-488f-94bb-6cf6639f3d03/PXL_20240501_201124818opt.jpg',
    music: SQ + 'd3428873-8731-4e66-ac39-71992e1810d9/PXL_20260624_200517868.jpg',
    kidsTheatre: SQ + 'be20defc-1062-475e-b692-8ba500072e91/Theater+camp+edit.jpg',
    adultTheatre: SQ + '67e660d2-e430-4bf5-8970-9b64fa3b9fdc/actor+workshop.jpg'
  };
  // Jackrabbit Category2 -> photo. Kids' and adults' versions where both exist.
  var CAT2_PHOTO = {
    'ballet': 'ballet', 'tap': 'tap', 'preballet-tap': 'littles', 'diapers': 'littles', 'littles dance': 'littles',
    'cardio': 'cardio', 'yoga': 'wellness', 'tai chi': 'wellness', 'musical theater dance': 'musical',
    'dance special': ['littles', 'adultDance'], 'pottery': 'pottery', 'painting': 'painting', 'drawing': 'drawing',
    'multimedia': ['kidsArt', 'textile'], 'music': 'music'
  };
  var AREA_PHOTO = {
    dance: ['littles', 'adultDance'], wellness: 'wellness', art: ['kidsArt', 'adultArt'], pottery: 'pottery',
    music: 'music', theatre: ['kidsTheatre', 'adultTheatre'], other: 'adultArt'
  };
  // The big program buttons at the top.
  var TILE_PHOTO = { dance: 'ballet', wellness: 'wellness', art: 'kidsArt', pottery: 'pottery', music: 'music', theatre: 'kidsTheatre', other: 'adultArt' };

  function photoFor(c) {
    if (/nutcracker/i.test(c.title)) return PHOTO.ballet;
    var kids = c.family || (c.age.hi !== null && c.age.hi < 240);  // any upper age limit of 19 or under
    var pick = CAT2_PHOTO[c.cat2] || AREA_PHOTO[c.area] || 'adultArt';
    if (typeof pick !== 'string') pick = kids ? pick[0] : pick[1];
    return PHOTO[pick];
  }
  function img(url, width, cls) {
    // The tiles are on screen at once, so only the thumbnails further down wait to load.
    return '<img class="' + cls + '" src="' + esc(url) + '?format=' + width + 'w" alt=""' + (cls === 'pc-tile-img' ? '' : ' loading="lazy"') + ' decoding="async">';
  }

  var DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function pd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function ds(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtDay(s) { var d = pd(s); return MON[d.getMonth()] + ' ' + d.getDate(); }
  var TODAY = ds(new Date());

  function tp(t) {
    var p = String(t).split(':'), h = +p[0], m = +p[1] || 0;
    return { h: h % 12 || 12, m: m, ap: h < 12 ? 'am' : 'pm' };
  }
  function tstr(x, ap) { return x.h + (x.m ? ':' + pad(x.m) : '') + (ap ? ' ' + x.ap : ''); }
  function timeRange(a, b) {
    if (!a) return '';
    var x = tp(a);
    if (!b) return tstr(x, true);
    var y = tp(b);
    return x.ap === y.ap ? tstr(x, false) + '–' + tstr(y, true) : tstr(x, true) + '–' + tstr(y, true);
  }
  function timeShort(a) { var x = tp(a); return x.h + (x.m ? ':' + pad(x.m) : '') + x.ap; }
  function price(fee) {
    if (fee == null) return '';
    if (+fee === 0) return 'Free';
    return '$' + (fee % 1 ? (+fee).toFixed(2) : String(+fee));
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  /* ---------- turning Jackrabbit rows into class cards ---------- */

  // "Figure Drawing - 01/10 [ages 18+]" -> title "Figure Drawing", ages "18+".
  // "Cardio Dance [ages 18+] 16 week semester" -> option label "16 week semester".
  function splitName(name) {
    var n = String(name || '').replace(/\s+/g, ' ').trim();
    var br = /\[([^\]]*)\]/.exec(n);
    var before = br ? n.slice(0, br.index).trim() : n;
    var after = br ? n.slice(br.index + br[0].length).trim() : '';
    var labels = [], m;
    before = before.replace(/\s*-?\s*\b\d{1,2}\/\d{1,2}$/, '');
    after = after.replace(/^\d{1,2}\/\d{1,2}$/, '').replace(/^,\s*/, '');
    if ((m = /\s*-\s*(all \d+ sessions)$/i.exec(before))) { labels.push(m[1]); before = before.slice(0, m.index); }
    if ((m = /\s+(AM|PM) session$/i.exec(before))) { labels.push(m[1].toUpperCase() === 'AM' ? 'Morning session' : 'Afternoon session'); before = before.slice(0, m.index); }
    if ((m = /\s+(Fall|Winter|Spring|Summer)( \d{4})?$/i.exec(before))) { before = before.slice(0, m.index); }
    if (after) labels.push(after);
    var label = labels.join(', ');
    return {
      title: before.replace(/\s*[-–:]\s*$/, '').trim() || n,
      label: label ? label.charAt(0).toUpperCase() + label.slice(1) : '',
      ageText: br ? br[1].replace(/^\s*ages?\s*/i, '').trim() : ''
    };
  }

  function isoMonths(s) { var m = /P(\d+)Y(\d+)M/.exec(s || ''); return m ? +m[1] * 12 + +m[2] : null; }
  function yrs(mo) { return mo < 24 && mo % 12 ? mo + ' mos' : String(Math.floor(mo / 12)); }

  function ageInfo(r, text) {
    var lo = isoMonths(r.min_age), hi = isoMonths(r.max_age), m;
    if (hi !== null) hi = hi >= 95 * 12 ? null : hi + (hi % 12 ? 0 : 11);
    if (lo === null && hi === null && text) {
      if ((m = /(\d+)\s*(mos?|months?)?\s*[-–]\s*(\d+|adult)/i.exec(text))) {
        lo = +m[1] * (m[2] ? 1 : 12);
        hi = /adult/i.test(m[3]) ? null : +m[3] * 12 + 11;
      } else if ((m = /(\d+)\s*\+/.exec(text))) lo = +m[1] * 12;
    }
    var label;
    if (text) {
      label = 'Ages ' + text.replace(/\s*[-–]\s*/g, '–').replace(/adult/gi, 'adult').replace(/(\d)\+/, '$1+');
    } else if (lo === null && hi === null) {
      label = 'All ages';
    } else if (hi === null) {
      label = 'Ages ' + yrs(lo || 0) + '+';
    } else {
      label = 'Ages ' + yrs(lo || 0) + '–' + yrs(hi - (hi % 12 === 11 ? 11 : 0)) + (lo !== null && lo < 24 && lo % 12 ? ' yrs' : '');
    }
    return { lo: lo === null ? 0 : lo, hi: hi, known: lo !== null || hi !== null, label: label };
  }

  /* ---------- skipped dates ----------
   * Staff note a skipped week in the class description in Jackrabbit, in their own
   * words: "No class Nov 26 or Dec 24 & 31", "No class 11/25.", "NOTE: No class Dec. 22
   * and 29". This finds those dates, so the calendar leaves them off and the card can
   * list them. The phrase is taken out of the description text to avoid saying it twice.
   * A "No class" line with no date it can read is left in the description as written.
   */
  var MONTH_NUM = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  function noClass(desc, start, end) {
    var dates = [], keep = desc, cuts = [];
    var re = /(?:\bNOTE:\s*)?\bno class(?:es)?\b(?:\s+(?:on|meets?))?:?/gi, m;
    while ((m = re.exec(desc))) {
      // Read dates and the words that join them; stop at the first word that is neither.
      var tok = /\s+|,|&|\band\b|\bor\b|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?|(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?|(\d{1,2})(?:st|nd|rd|th)?\b|\./giy;
      tok.lastIndex = re.lastIndex;
      var cur = null, found = [], endAt = re.lastIndex, t;
      while ((t = tok.exec(desc))) {
        if (t[1]) cur = MONTH_NUM[t[1].slice(0, 3).toLowerCase()];
        else if (t[2]) { cur = +t[2] - 1; found.push([cur, +t[3]]); }
        else if (t[4]) { if (cur === null || +t[4] > 31) break; found.push([cur, +t[4]]); }
        endAt = tok.lastIndex;
        if (t[0] === '.') break;  // a full stop on its own ends the note
      }
      var inRange = [];
      found.forEach(function (f) {
        [+start.slice(0, 4), +end.slice(0, 4)].some(function (y) {
          var d = new Date(y, f[0], f[1]);
          if (d.getMonth() !== f[0]) return false;  // no such day, e.g. Feb 30
          var s = ds(d);
          if (s >= start && s <= end) { if (inRange.indexOf(s) < 0) inRange.push(s); return true; }
          return false;
        });
      });
      if (inRange.length) { dates = dates.concat(inRange); cuts.push(desc.slice(m.index, endAt)); }
    }
    cuts.forEach(function (c) { keep = keep.replace(c, ' '); });
    keep = keep.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').trim();
    return { dates: dates.sort(), desc: keep };
  }

  function makeOption(r, label, skip) {
    var start = r.start_date, end = r.end_date || r.start_date;
    var single = start === end;
    var days = [];
    DAY_KEYS.forEach(function (k, i) { if (r.meeting_days && r.meeting_days[k]) days.push(i); });
    // A one-day class goes on its date, whatever weekday Jackrabbit has ticked.
    if (single || !days.length) days = [pd(start).getDay()];
    var o = {
      id: r.id, label: label, start: start, end: end, single: single, days: days,
      t0: r.start_time || '', t1: r.end_time || '', room: r.room || '',
      fee: r.tuition ? r.tuition.fee : null,
      open: r.openings ? r.openings.calculated_openings : null,
      waitlist: !!r.waitlist, regStart: r.reg_start_date || '',
      link: String(r.online_reg_link || '').replace(/&amp;/g, '&')
    };
    o.dates = [];
    if (single) o.dates.push(start);
    else {
      for (var d = pd(start), e = pd(end), guard = 0; d <= e && guard < 400; d.setDate(d.getDate() + 1), guard++) {
        if (days.indexOf(d.getDay()) >= 0) o.dates.push(ds(d));
      }
    }
    o.skip = (skip || []).filter(function (s) { return o.dates.indexOf(s) >= 0; });
    o.dates = o.dates.filter(function (s) { return o.skip.indexOf(s) < 0; });
    o.skipAhead = o.skip.filter(function (s) { return s >= TODAY; });
    if (o.regStart && o.regStart > TODAY) o.status = 'soon';
    else if (o.open !== null && o.open <= 0) o.status = o.waitlist ? 'waitlist' : 'full';
    else if (o.open !== null && o.open <= 3) o.status = 'low';
    else o.status = 'ok';
    return o;
  }

  function buildCards(rows) {
    var groups = {}, list = [];
    rows.forEach(function (r) {
      if (!r || !r.start_date) return;
      if ((r.end_date || r.start_date) < TODAY) return;
      var nm = splitName(r.name);
      var age = ageInfo(r, nm.ageText);
      var area = areaOf(r);
      var key = (area + '|' + nm.title + '|' + age.label).toLowerCase().replace(/\s+/g, ' ');
      var c = groups[key];
      if (!c) {
        c = groups[key] = {
          key: key, title: nm.title, area: area, age: age, desc: '', teachers: [], options: [],
          cat2: String(r.category2 || '').toLowerCase().trim(),
          family: String(r.category3 || '').toLowerCase() === 'family'
        };
        list.push(c);
      }
      if (/with (a |an |registered )?adult/i.test(r.name || '')) c.family = true;
      // Jackrabbit's descriptions came in with en dashes inside hyphenated words ("hands–on",
      // "8–week"); show those as hyphens, and leave number ranges like "2–3" alone.
      var desc = String(r.description || '').trim().replace(/([A-Za-z])–(?=[A-Za-z0-9])|(\d)–(?=[A-Za-z])/g, '$1$2-');
      var nc = noClass(desc, r.start_date, r.end_date || r.start_date);
      if (nc.desc.length > c.desc.length) c.desc = nc.desc;
      (r.instructors || []).forEach(function (t) { if (c.teachers.indexOf(t) < 0) c.teachers.push(t); });
      c.options.push(makeOption(r, nm.label, nc.dates));
    });
    list.forEach(function (c, i) {
      c.idx = i;
      c.options.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : a.t0 < b.t0 ? -1 : 1; });
      // Jackrabbit often lists one class twice (a punch card and a semester, or two
      // sessions). When only one listing notes a skipped date, it holds for every listing
      // that meets at the same time in the same room.
      c.options.forEach(function (o) {
        c.options.forEach(function (p) {
          if (p === o || p.t0 !== o.t0 || p.t1 !== o.t1 || p.room !== o.room) return;
          p.skip.forEach(function (s) {
            var at = o.dates.indexOf(s);
            if (at >= 0) { o.dates.splice(at, 1); o.skip.push(s); if (s >= TODAY) o.skipAhead.push(s); }
          });
        });
        o.skip.sort(); o.skipAhead.sort();
      });
      if (PHOTOS_ON) c.photo = photoFor(c);
      c.search = [c.title, c.desc, c.teachers.join(' '), AREA[c.area].label, c.options.map(function (o) { return o.label + ' ' + o.room; }).join(' ')].join(' ').toLowerCase();
    });
    return list;
  }

  /* ---------- filters and the address bar ---------- */
  var S = { areas: [], age: '', days: [], open: false, q: '', view: 'list', month: '', sel: '', fav: false, shared: null };
  var CARDS = [];

  /* ---------- favorites ----------
   * Visitors heart classes as they browse. Saved in their own browser (nothing is sent
   * anywhere), as the Jackrabbit ids of the class's listings. A class that ends drops out.
   * "Share my list" makes a link (?list=ids) that shows someone else the same classes.
   */
  var FAV_KEY = 'phipps-class-favorites';
  var FAVS = {};
  function loadFavs() {
    try { (JSON.parse(localStorage.getItem(FAV_KEY) || '[]') || []).forEach(function (id) { FAVS[id] = true; }); } catch (e) { /* private window */ }
  }
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(Object.keys(FAVS))); } catch (e) { /* private window */ }
  }
  function isFav(c) { return c.options.some(function (o) { return FAVS[o.id]; }); }
  function setFav(c, on) {
    c.options.forEach(function (o) { if (on) FAVS[o.id] = true; else delete FAVS[o.id]; });
    saveFavs();
  }
  function pruneFavs() {
    var live = {};
    CARDS.forEach(function (c) { c.options.forEach(function (o) { live[o.id] = true; }); });
    Object.keys(FAVS).forEach(function (id) { if (!live[id]) delete FAVS[id]; });
    saveFavs();
  }
  function favCards() { return CARDS.filter(isFav); }
  function inShared(c) { return c.options.some(function (o) { return S.shared.indexOf(String(o.id)) >= 0; }); }
  function listIds(cards) {
    var ids = [];
    cards.forEach(function (c) { c.options.forEach(function (o) { if (ids.indexOf(String(o.id)) < 0) ids.push(String(o.id)); }); });
    return ids;
  }
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.6l-1.3-1.2C5.6 14.8 2.5 12 2.5 8.4 2.5 5.6 4.7 3.5 7.4 3.5c1.8 0 3.5.9 4.6 2.2 1.1-1.3 2.8-2.2 4.6-2.2 2.7 0 4.9 2.1 4.9 4.9 0 3.6-3.1 6.4-8.2 11L12 20.6z"/></svg>';
  function heartBtn(c, small) {
    var on = isFav(c);
    return '<button type="button" class="pc-heart' + (on ? ' on' : '') + (small ? ' small' : '') + '" data-ci="' + c.idx + '" aria-pressed="' + on + '" aria-label="' +
      esc((on ? 'Remove ' : 'Save ') + c.title + (on ? ' from' : ' to') + ' favorites') + '" title="' + (on ? 'Saved to favorites' : 'Save to favorites') + '">' + HEART + '</button>';
  }

  function readURL() {
    var p = new URLSearchParams(location.search);
    S.areas = (p.get('area') || '').split(',').filter(function (a) { return AREA[a]; });
    S.age = AGE[p.get('age')] ? p.get('age') : '';
    S.days = (p.get('day') || '').split(',').map(function (d) { return DAY_KEYS.indexOf(d); }).filter(function (i) { return i >= 0; });
    S.open = p.get('open') === '1';
    S.q = p.get('q') || '';
    // Squarespace reserves some link settings for its own pages: "?month=" makes it show an
    // error page (found 12/01/2026), and "?view=" is used on its blogs. So these two are
    // named "layout" and "calmonth".
    S.view = p.get('layout') === 'calendar' ? 'cal' : 'list';
    S.month = /^\d{4}-\d{2}$/.test(p.get('calmonth') || '') ? p.get('calmonth') : '';
    S.fav = p.get('favs') === '1';
    var list = (p.get('list') || '').split(',').filter(function (id) { return /^\d+$/.test(id); });
    S.shared = list.length ? list : null;
  }
  function writeURL() {
    var p = new URLSearchParams(location.search);
    function set(k, v) { if (v) p.set(k, v); else p.delete(k); }
    set('area', S.areas.join(',')); set('age', S.age);
    set('day', S.days.map(function (i) { return DAY_KEYS[i]; }).join(','));
    set('open', S.open ? '1' : ''); set('q', S.q.trim());
    set('layout', S.view === 'cal' ? 'calendar' : '');
    set('calmonth', S.view === 'cal' ? S.month : '');
    set('favs', S.fav && !S.shared ? '1' : '');
    set('list', S.shared ? S.shared.join(',') : '');
    var qs = p.toString();
    try { history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash); } catch (e) { /* preview frames */ }
  }

  function optOk(o) {
    if (S.days.length && !o.days.some(function (d) { return S.days.indexOf(d) >= 0; })) return false;
    if (S.open && (o.status === 'full' || o.status === 'waitlist')) return false;
    return true;
  }
  function filtered() {
    var q = S.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var out = [];
    CARDS.forEach(function (c) {
      if (S.shared && !inShared(c)) return;
      if (!S.shared && S.fav && !isFav(c)) return;
      if (S.areas.length && S.areas.indexOf(c.area) < 0) return;
      if (S.age && c.age.known && !AGE[S.age].test(c.age, c)) return;
      if (S.age === 'family' && !c.family) return;
      if (q.length && !q.every(function (w) { return c.search.indexOf(w) >= 0; })) return;
      var shown = c.options.filter(optOk);
      if (!shown.length) return;
      out.push({ c: c, shown: shown });
    });
    return out;
  }
  function anyFilter() { return !!(S.areas.length || S.age || S.days.length || S.open || S.q.trim()); }

  /* ---------- drawing ---------- */
  function chip(group, value, label, on, color) {
    return '<button type="button" class="pc-chip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-group="' + group + '" data-value="' + esc(value) + '">' +
      (color ? '<i class="pc-dot" style="background:' + color + '"></i>' : '') + esc(label) + '</button>';
  }

  function drawShell() {
    var present = {};
    CARDS.forEach(function (c) { present[c.area] = true; });
    var areaChips = chip('area', '', 'All programs', !S.areas.length) + AREAS.filter(function (a) { return present[a.id]; })
      .map(function (a) { return chip('area', a.id, a.label, S.areas.indexOf(a.id) >= 0, a.color); }).join('');
    var ageChips = chip('age', '', 'Any age', !S.age) + AGES.map(function (a) { return chip('age', a.id, a.label, S.age === a.id); }).join('');
    var dayChips = [1, 2, 3, 4, 5, 6, 0].map(function (i) { return chip('day', String(i), DAY_SHORT[i], S.days.indexOf(i) >= 0); }).join('');
    var tiles = !PHOTOS_ON ? '' :
      '<div class="pc-tiles" role="group" aria-label="Program">' + AREAS.filter(function (a) { return present[a.id]; }).map(function (a) {
        return '<button type="button" class="pc-tile" style="--area:' + a.color + '" data-group="area" data-value="' + a.id + '" aria-pressed="false">' +
          img(PHOTO[TILE_PHOTO[a.id]], 750, 'pc-tile-img') + '<span class="pc-tile-name">' + esc(a.label) + '</span></button>';
      }).join('') + '</div>';
    root.innerHTML =
      '<div class="pc' + (PHOTOS_ON ? ' pc-photos' : '') + '">' + tiles +
      '<div class="pc-announce" role="note" hidden></div>' +
      '<div class="pc-filters">' +
      '<div class="pc-top">' +
      '<label class="pc-search"><span class="pc-sr">Search classes</span><input type="search" placeholder="Search classes or teachers" value="' + esc(S.q) + '"></label>' +
      '<button type="button" class="pc-ftoggle" aria-expanded="false" aria-controls="pc-fbody">Filters<span class="pc-fcount"></span></button>' +
      '</div>' +
      '<div class="pc-fbody" id="pc-fbody">' +
      (PHOTOS_ON ? '' : '<div class="pc-row"><span class="pc-lbl">Program</span><div class="pc-chips">' + areaChips + '</div></div>') +
      '<div class="pc-row"><span class="pc-lbl">Who it’s for</span><div class="pc-chips">' + ageChips + '</div></div>' +
      '<div class="pc-row"><span class="pc-lbl">Day</span><div class="pc-chips">' + dayChips + '</div></div>' +
      '<div class="pc-row"><span class="pc-lbl"></span>' +
      '<label class="pc-toggle"><input type="checkbox"' + (S.open ? ' checked' : '') + '><span>Only classes with openings</span></label></div>' +
      '</div></div>' +
      '<div class="pc-bar"><div class="pc-views" role="group" aria-label="View">' +
      '<button type="button" data-view="list">List</button><button type="button" data-view="cal">Calendar</button></div>' +
      '<button type="button" class="pc-favbtn" aria-pressed="false">' + HEART + '<span>Favorites</span><span class="pc-favn"></span></button>' +
      '<p class="pc-count" aria-live="polite"></p></div>' +
      '<div class="pc-favbar" hidden></div>' +
      '<div class="pc-results"></div>' +
      '<p class="pc-foot">Class details and openings come live from our registration system. Questions? Call the Phipps at ' + PHONE + '.</p>' +
      '<button type="button" class="pc-totop" aria-label="Back to top" hidden><span aria-hidden="true">↑</span> Top</button>' +
      '</div>';
  }

  function syncChips() {
    root.querySelectorAll('.pc-chip, .pc-tile').forEach(function (b) {
      var g = b.dataset.group, v = b.dataset.value, on;
      if (g === 'area') on = v === '' ? !S.areas.length : S.areas.indexOf(v) >= 0;
      else if (g === 'age') on = S.age === v;
      else on = S.days.indexOf(+v) >= 0;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
    var tilesEl = root.querySelector('.pc-tiles');
    if (tilesEl) tilesEl.classList.toggle('picked', S.areas.length > 0);
    // With photo tiles the program choice sits outside the Filters fold, so it isn't counted there.
    var n = (S.areas.length && !PHOTOS_ON ? 1 : 0) + (S.age ? 1 : 0) + (S.days.length ? 1 : 0) + (S.open ? 1 : 0);
    root.querySelector('.pc-fcount').textContent = n ? ' (' + n + ')' : '';
    root.querySelectorAll('.pc-views button').forEach(function (b) {
      var on = b.dataset.view === S.view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  }

  function badge(o) {
    if (o.status === 'soon') return '<span class="pc-badge soon">Registration opens ' + fmtDay(o.regStart) + '</span>';
    if (o.status === 'full') return '<span class="pc-badge full">Full</span>';
    if (o.status === 'waitlist') return '<span class="pc-badge full">Full · waitlist open</span>';
    if (o.status === 'low') return '<span class="pc-badge low">' + plural(o.open, 'spot', 'spots') + ' left</span>';
    return '';
  }
  function regButton(o, title) {
    if (!o.link || o.status === 'soon' || o.status === 'full') return '';
    var txt = o.status === 'waitlist' ? 'Join waitlist' : 'Register';
    return '<a class="pc-reg" href="' + esc(o.link) + '" target="_blank" rel="noopener" aria-label="' + esc(txt + ': ' + title) + '">' + txt + '</a>';
  }
  function whenLine(o) {
    if (o.single) {
      var d = pd(o.start);
      return DAY_SHORT[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate();
    }
    var names = o.days.map(function (i) { return DAY_LONG[i] + 's'; });
    return names.length > 1 ? names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1] : names[0];
  }
  function datesLine(o) {
    if (o.single) return '';
    var started = o.start < TODAY;
    return (started ? 'Began ' : '') + spanText(o);
  }
  // First to last actual meeting, since Jackrabbit's session dates often start or end on another weekday.
  function spanText(o) {
    var a = o.dates[0] || o.start, b = o.dates[o.dates.length - 1] || o.end;
    return fmtDay(a) + ' – ' + fmtDay(b);
  }

  function skipLine(o) {
    return o.skipAhead.length ? '<span class="pc-skip">No class ' + esc(o.skipAhead.map(fmtDay).join(', ')) + '</span>' : '';
  }

  function optionRow(o, title) {
    var meta = [datesLine(o), o.room].filter(Boolean).join(' · ');
    return '<li class="pc-opt">' +
      '<div class="pc-when"><b>' + esc(whenLine(o)) + (o.t0 ? ', ' + esc(timeRange(o.t0, o.t1)) : '') + '</b>' +
      (meta ? '<span>' + esc(meta) + '</span>' : '') + skipLine(o) +
      (o.label ? '<span class="pc-optlabel">' + esc(o.label) + '</span>' : '') + '</div>' +
      '<div class="pc-buy"><span class="pc-price">' + esc(price(o.fee)) + '</span>' + badge(o) + regButton(o, title) + '</div>' +
      '</li>';
  }

  function cardHTML(item) {
    var c = item.c, a = AREA[c.area];
    var desc = c.desc ? c.desc.split(/\n\s*\n|\r\n\s*\r\n/).map(function (p) { return '<p>' + esc(p.trim()) + '</p>'; }).join('') : '';
    var long = c.desc.length > 200;
    var head = '<div class="pc-tags"><span class="pc-area"><i class="pc-dot" style="background:' + a.color + '"></i>' + esc(a.label) + '</span>' +
      '<span class="pc-ages">' + esc(c.age.label) + '</span></div>' +
      '<h3 class="pc-title">' + esc(c.title) + '</h3>' +
      (c.teachers.length ? '<p class="pc-teach">with ' + esc(c.teachers.join(' & ')) + '</p>' : '');
    if (c.photo) head = '<div class="pc-head"><div class="pc-head-text">' + head + '</div>' + img(c.photo, 300, 'pc-thumb') + '</div>';
    return '<article class="pc-card' + (isFav(c) ? ' is-fav' : '') + '" style="--area:' + a.color + '">' + heartBtn(c) + head +
      (desc ? '<div class="pc-desc' + (long ? ' clamp' : '') + '">' + desc + '</div>' +
        (long ? '<button type="button" class="pc-more" aria-expanded="false">Read more</button>' : '') : '') +
      '<ul class="pc-opts">' + item.shown.map(function (o) { return optionRow(o, c.title); }).join('') + '</ul>' +
      '</article>';
  }

  function drawList(items) {
    var sections = {}, order = [];
    items.forEach(function (it) {
      var next = it.shown.filter(function (o) { return o.start >= TODAY; })[0];
      var key = next ? next.start.slice(0, 7) : 'under';
      it.sortKey = next ? next.start + (next.t0 || '') : '';
      if (!sections[key]) { sections[key] = []; order.push(key); }
      sections[key].push(it);
    });
    order.sort(function (a, b) { return a === 'under' ? 1 : b === 'under' ? -1 : a < b ? -1 : 1; });
    // The staff-written "later this season" preview goes after the last month, before "Already underway".
    if (LATER_HTML && !S.fav && !S.shared) {
      var at = order.indexOf('under');
      order.splice(at < 0 ? order.length : at, 0, 'later');
    }
    var thisYear = TODAY.slice(0, 4), thisMonth = TODAY.slice(0, 7);
    return order.map(function (k) {
      if (k === 'later') return '<section class="pc-sec pc-later">' + LATER_HTML + '</section>';
      var items2 = sections[k].sort(function (a, b) {
        return a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : a.c.title.localeCompare(b.c.title);
      });
      var h, note = '';
      if (k === 'under') {
        h = 'Already underway';
        note = '<p class="pc-sec-note">These began earlier in the season and are still meeting.</p>';
      } else {
        var y = k.slice(0, 4), m = +k.slice(5, 7) - 1;
        h = k === thisMonth ? 'Starting this month' : 'Starting in ' + MONTH[m] + (y !== thisYear ? ' ' + y : '');
      }
      return '<section class="pc-sec"><h3 class="pc-sec-h">' + h + '</h3>' + note +
        '<div class="pc-grid">' + items2.map(cardHTML).join('') + '</div></section>';
    }).join('');
  }

  function drawCal(items) {
    // One entry per class per time slot: a punch card and a semester option meeting
    // at the same hour are the same class on the calendar, with two ways to sign up.
    var ev = {}, slot = {};
    items.forEach(function (it) {
      it.shown.forEach(function (o) {
        o.dates.forEach(function (d) {
          var k = d + '|' + it.c.key + '|' + o.t0 + '|' + o.t1;
          if (slot[k]) { slot[k].opts.push(o); return; }
          slot[k] = { c: it.c, o: o, opts: [o] };
          (ev[d] = ev[d] || []).push(slot[k]);
        });
      });
    });
    Object.keys(ev).forEach(function (d) {
      ev[d].sort(function (a, b) { return a.o.t0 < b.o.t0 ? -1 : a.o.t0 > b.o.t0 ? 1 : a.c.title.localeCompare(b.c.title); });
    });
    var month = S.month || TODAY.slice(0, 7);
    var y = +month.slice(0, 4), m = +month.slice(5, 7) - 1;
    var first = new Date(y, m, 1), last = new Date(y, m + 1, 0);
    var inMonth = function (d) { return d && d.slice(0, 7) === month; };
    if (!inMonth(S.sel)) {
      var firstWith = Object.keys(ev).filter(inMonth).sort()[0];
      S.sel = inMonth(TODAY) && (ev[TODAY] || !firstWith) ? TODAY : (firstWith || ds(first));
    }
    var html = '<div class="pc-cal">' +
      '<div class="pc-cal-nav"><button type="button" class="pc-nav" data-act="prev" aria-label="Previous month">‹</button>' +
      '<h3 class="pc-cal-h">' + MONTH[m] + ' ' + y + '</h3>' +
      '<button type="button" class="pc-nav" data-act="next" aria-label="Next month">›</button>' +
      (month !== TODAY.slice(0, 7) ? '<button type="button" class="pc-today" data-act="today">This month</button>' : '') + '</div>' +
      '<div class="pc-grid7" role="grid">' +
      DAY_SHORT.map(function (d) { return '<div class="pc-dow" role="columnheader">' + d + '</div>'; }).join('');
    for (var i = 0; i < first.getDay(); i++) html += '<div class="pc-cell pc-blank"></div>';
    for (var day = 1; day <= last.getDate(); day++) {
      var key = ds(new Date(y, m, day)), list = ev[key] || [];
      var cls = 'pc-cell' + (key === TODAY ? ' today' : '') + (key === S.sel ? ' sel' : '') + (key < TODAY ? ' past' : '') + (list.length ? '' : ' empty');
      var chips = list.slice(0, 3).map(function (e) {
        return '<span class="pc-ev" style="--area:' + AREA[e.c.area].color + '"><b>' + (e.o.t0 ? timeShort(e.o.t0) : '') + '</b> ' + esc(e.c.title) + '</span>';
      }).join('');
      var dots = list.slice(0, 6).map(function (e) { return '<i class="pc-dot" style="background:' + AREA[e.c.area].color + '"></i>'; }).join('');
      html += '<button type="button" class="' + cls + '" data-date="' + key + '" aria-label="' + DAY_LONG[new Date(y, m, day).getDay()] + ', ' + MONTH[m] + ' ' + day + ': ' + plural(list.length, 'class', 'classes') + '">' +
        '<span class="pc-num">' + day + '</span>' +
        (list.length ? '<span class="pc-evs">' + chips + (list.length > 3 ? '<span class="pc-moreev">+' + (list.length - 3) + ' more</span>' : '') + '</span>' +
          '<span class="pc-dots">' + dots + '</span>' : '') +
        '</button>';
    }
    html += '</div>';
    html += '<p class="pc-cal-note">Dates follow each class’s weekly schedule. Holiday breaks may not show, so check the class details when you register.</p>';

    var sel = ev[S.sel] || [], sd = pd(S.sel);
    html += '<div class="pc-agenda" aria-live="polite"><h3 class="pc-agenda-h">' + DAY_LONG[sd.getDay()] + ', ' + MONTH[sd.getMonth()] + ' ' + sd.getDate() + '</h3>';
    if (!sel.length) html += '<p class="pc-empty-day">No classes on this day' + (anyFilter() ? ' that match your filters.' : '.') + '</p>';
    else html += '<ul class="pc-agenda-list">' + sel.map(function (e) {
      var o = e.o, c = e.c, many = e.opts.length > 1;
      var meta = [c.age.label, o.room, c.teachers.length ? 'with ' + c.teachers.join(' & ') : '', many ? '' : o.label].filter(Boolean).join(' · ');
      var buy = e.opts.map(function (x) {
        return '<div class="pc-buy">' + (many && x.label ? '<span class="pc-optlabel">' + esc(x.label) + '</span>' : '') +
          '<span class="pc-price">' + esc(price(x.fee)) + '</span>' + badge(x) + regButton(x, c.title) + '</div>';
      }).join('');
      return '<li class="pc-ag' + (c.photo ? ' has-thumb' : '') + '" style="--area:' + AREA[c.area].color + '">' +
        (c.photo ? img(c.photo, 300, 'pc-ag-thumb') : '') +
        '<div class="pc-ag-time">' + esc(timeRange(o.t0, o.t1)) + '</div>' +
        '<div class="pc-ag-main"><b>' + esc(c.title) + ' ' + heartBtn(c, true) + '</b><span>' + esc(meta) + '</span>' +
        (!o.single ? '<span>' + esc(whenLine(o) + ', ' + spanText(o)) + '</span>' + skipLine(o) : '') + '</div>' +
        '<div class="pc-ag-buys">' + buy + '</div></li>';
    }).join('') + '</ul>';
    html += '</div></div>';
    return html;
  }

  /* ---------- text staff write in Squarespace ----------
   * Two kinds, each an ordinary Squarespace text block in its own section, found by the
   * section's Anchor Link (section settings):
   *   "class-announcement"  the yellow tab above the filters
   *   "class-coming-later"  the preview of later classes, after the last month in the list
   * On the live page the calendar copies the text into place and empties the section.
   * In the Squarespace editor, scripts don't run, so the sections stay where staff edit them.
   * No such section, or an empty one, means nothing is shown.
   */
  var LATER_HTML = '';
  function takeSection(anchor) {
    var src = document.getElementById(anchor);
    if (!src) return '';
    var section = src.closest('section') || src;
    var parts = section.querySelectorAll('.sqs-html-content');
    if (!parts.length) parts = [section];
    var html = '';
    Array.prototype.forEach.call(parts, function (p) { if (p.textContent.trim()) html += p.innerHTML; });
    // Inside Squarespace's editor the page runs in a frame, and the preview keeps whatever
    // this script did when edit mode opens. Hiding the section there left staff nothing to
    // edit (found 12/02/2026), so in a frame the section is left as it is.
    if (window.self !== window.top) return html;
    // Empty the section rather than remove it. When it is the page's first section,
    // Squarespace gives it top padding to clear the fixed site header (found 12/02/2026:
    // removing it slid the "Classes" heading under the header). Keep that padding only.
    Array.prototype.forEach.call(section.children, function (ch) { ch.style.display = 'none'; });
    section.style.minHeight = '0';
    section.style.paddingBottom = '0';
    if (!section.style.paddingTop) section.style.paddingTop = '0';
    return html;
  }
  function showStaffText() {
    var html = takeSection('class-announcement');
    var box = root.querySelector('.pc-announce');
    if (html && box) { box.innerHTML = html; box.hidden = false; }
    LATER_HTML = takeSection('class-coming-later');
  }

  /* ---------- back to top ----------
   * A small button that appears once the visitor has scrolled well down the list. */
  /* ---------- registration reminder ----------
   * In the staff-written "coming later" section, finds the line that says registration
   * opens on a date ("Spring registration opens Wednesday, February 3, 2027") and adds,
   * right under it, a countdown and buttons that put a reminder in the visitor's own
   * calendar. Change the date in Squarespace and these follow. After the date, they go away.
   */
  var MONTH_FULL = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
  function addRegistrationReminder(sec) {
    if (!sec) return;
    var dateRe = /registration opens[^.]*?\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i;
    // Read one line at a time: the section's text as a whole runs the heading into the next line.
    var anchor = null, m = null;
    Array.prototype.forEach.call(sec.querySelectorAll('p, li, h1, h2, h3, h4'), function (el) {
      if (!anchor && (m = dateRe.exec(el.textContent))) anchor = el;
    });
    if (!anchor) return;
    m = dateRe.exec(anchor.textContent);
    var mon = m[1].toLowerCase();
    var mi = MONTH_FULL[Object.keys(MONTH_FULL).filter(function (k) { return k.indexOf(mon) === 0; })[0]];
    var day = new Date(+m[3], mi, +m[2]);
    if (day.getMonth() !== mi) return;
    var key = ds(day);
    if (key < TODAY) return;
    var left = Math.round((pd(key) - pd(TODAY)) / 86400000);
    var when = left === 0 ? 'Registration opens today!' : left === 1 ? 'Registration opens tomorrow!' : 'Registration opens in ' + left + ' days.';

    var season = ((/\b(spring|summer|fall|winter)\s+(class\s+)?registration opens/i.exec(anchor.textContent) || [])[1] || '').toLowerCase();
    var title = 'Phipps ' + (season ? season + ' ' : '') + 'class registration opens';
    var page = location.origin + location.pathname;
    var details = (season ? season.charAt(0).toUpperCase() + season.slice(1) + ' class' : 'Class') +
      ' registration opens today at the Phipps Center for the Arts. See classes and register: ' + page;
    var place = 'Phipps Center for the Arts, 109 Locust Street, Hudson, WI 54016';
    var next = new Date(day); next.setDate(next.getDate() + 1);
    var d0 = key.replace(/-/g, ''), d1 = ds(next).replace(/-/g, '');

    var google = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) +
      '&dates=' + d0 + '/' + d1 + '&details=' + encodeURIComponent(details) + '&location=' + encodeURIComponent(place);
    // An all-day event with a 9 a.m. alert, for Apple Calendar, Outlook and most others.
    var icsText = function (s) { return s.replace(/[\\;,]/g, '\\$&'); };
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Phipps Center for the Arts//Classes//EN', 'BEGIN:VEVENT',
      'UID:phipps-registration-' + d0 + '@thephipps.org', 'DTSTAMP:' + TODAY.replace(/-/g, '') + 'T000000Z',
      'DTSTART;VALUE=DATE:' + d0, 'DTEND;VALUE=DATE:' + d1, 'SUMMARY:' + icsText(title), 'DESCRIPTION:' + icsText(details),
      'LOCATION:' + icsText(place), 'URL:' + page,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(title), 'TRIGGER:PT9H', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var icsHref = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);

    var box = document.createElement('div');
    box.className = 'pc-remind';
    box.innerHTML = '<p class="pc-countdown">' + when + '</p>' +
      '<div class="pc-remind-btns"><span class="pc-remind-lbl">Add a reminder:</span>' +
      '<a class="pc-remind-btn" href="' + esc(google) + '" target="_blank" rel="noopener"><span class="pc-remind-add">Add to </span>Google Calendar</a>' +
      '<a class="pc-remind-btn" href="' + esc(icsHref) + '" download="phipps-registration-' + key + '.ics"><span class="pc-remind-add">Add to </span>Apple or Outlook</a></div>';
    // At the very bottom of the section (Ben, 12/02/2026).
    sec.appendChild(box);
  }

  // After a day is clicked in the calendar, bring that day's class list into view (every screen size).
  // Left alone if the list's heading already sits in the upper part of the screen. Clears the site's
  // fixed or sticky header so the heading doesn't land underneath it.
  function showAgenda() {
    var ag = root.querySelector('.pc-agenda');
    if (!ag) return;
    var head = 0;
    document.querySelectorAll('header, #header, .header').forEach(function (h) {
      var p = getComputedStyle(h).position, b = h.getBoundingClientRect().bottom;
      if ((p === 'fixed' || p === 'sticky') && b > head && b < window.innerHeight / 2) head = b;
    });
    var top = ag.getBoundingClientRect().top;
    if (top >= head && top < window.innerHeight * 0.45) return;
    window.scrollTo({ top: window.scrollY + top - head - 16, behavior: 'smooth' });
  }

  function backToTop() {
    var btn = root.querySelector('.pc-totop');
    if (!btn) return;
    var tick = false;
    function update() {
      tick = false;
      btn.hidden = window.scrollY < Math.max(1200, window.innerHeight * 1.5);
    }
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
    btn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    update();
  }

  function syncFavs() {
    var n = favCards().length;
    var btn = root.querySelector('.pc-favbtn');
    btn.classList.toggle('on', S.fav && !S.shared);
    btn.classList.toggle('has', n > 0);
    btn.setAttribute('aria-pressed', S.fav && !S.shared);
    root.querySelector('.pc-favn').textContent = n ? ' (' + n + ')' : '';
    var bar = root.querySelector('.pc-favbar');
    var html = '';
    if (S.shared) {
      var sharedN = CARDS.filter(inShared).length;
      html = '<p><b>You’re looking at a list someone shared with you</b> (' + plural(sharedN, 'class', 'classes') + ').</p>' +
        '<div class="pc-favacts">' + (sharedN ? '<button type="button" class="pc-act pc-keep">' + HEART + 'Save to my favorites</button>' +
        '<button type="button" class="pc-act pc-print">Print this list</button>' : '') +
        '<button type="button" class="pc-act pc-exitshared">Show all classes</button></div>';
    } else if (S.fav && n) {
      html = '<p>Your favorites are saved in this browser. Share them to see them on another device.</p>' +
        '<div class="pc-favacts"><button type="button" class="pc-act pc-share">Share my list</button>' +
        '<button type="button" class="pc-act pc-print">Print my list</button></div>';
    }
    bar.innerHTML = html;
    bar.hidden = !html;
  }
  function refreshHearts() {
    root.querySelectorAll('.pc-heart').forEach(function (b) {
      var c = CARDS[+b.dataset.ci], on = isFav(c);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      b.setAttribute('aria-label', (on ? 'Remove ' : 'Save ') + c.title + (on ? ' from' : ' to') + ' favorites');
      b.title = on ? 'Saved to favorites' : 'Save to favorites';
      var card = b.closest('.pc-card');
      if (card) card.classList.toggle('is-fav', on);
    });
  }

  // Share: phones get their own share sheet (text, email, ...); computers copy the link.
  function shareList(btn) {
    var url = location.origin + location.pathname + '?list=' + listIds(favCards()).join(',');
    var label = btn.textContent;
    function flash(msg) { btn.textContent = msg; setTimeout(function () { btn.textContent = label; }, 2500); }
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      navigator.share({ title: 'My Phipps class list', text: 'Check out the classes I’m considering at the Phipps Center for the Arts.', url: url }).catch(function () {});
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { flash('Link copied!'); }, function () { window.prompt('Copy this link:', url); });
    } else {
      window.prompt('Copy this link:', url);
    }
  }

  function statusText(o) {
    if (o.status === 'soon') return 'Registration opens ' + fmtDay(o.regStart);
    if (o.status === 'full') return 'Full';
    if (o.status === 'waitlist') return 'Full, waitlist open';
    if (o.status === 'low') return plural(o.open, 'spot', 'spots') + ' left';
    return '';
  }

  /* ---------- "Print my list": a designed PDF ----------
   * Built in the visitor's browser with jsPDF (letter size, Helvetica), so it prints the same
   * everywhere, with no browser headers or footers. Black header band with the white logo and
   * the website's color stripe; a block per class with its program color, photo, and a row per
   * time option (checkbox, day and time, dates and room, price, spots tag, skipped dates); a QR
   * code back to the list online; register details and page numbers on every page.
   * Computers download "My Phipps class list.pdf"; phones open it in a new tab.
   */
  var LIBS = {
    jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    qr: 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'
  };
  var ASSET_BASE = (function () {
    var s = document.querySelector('script[src*="classes-app.js"]');
    return s ? s.src.replace(/[^/]*$/, '') : '';
  })();
  function loadLib(src) {
    return new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = function () { fail(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  // An image as a JPEG or PNG data URL, cropped square when asked (photos come from Squarespace as WebP).
  function imageData(url, square, type) {
    return new Promise(function (ok) {
      var im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = function () {
        try {
          var w = im.naturalWidth, h = im.naturalHeight, cv = document.createElement('canvas'), sx = 0, sy = 0, sw = w, sh = h;
          if (square) { var s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; cv.width = cv.height = 240; }
          else { cv.width = w; cv.height = h; }
          cv.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
          ok({ data: cv.toDataURL(type || 'image/jpeg', 0.85), w: cv.width, h: cv.height });
        } catch (e) { ok(null); }
      };
      im.onerror = function () { ok(null); };
      setTimeout(function () { ok(null); }, 8000);
      im.src = url;
    });
  }
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }

  function printList(cards, shared, btn) {
    if (!cards.length) return;
    var touch = window.matchMedia('(pointer: coarse)').matches;
    // Phones: open the tab now, while the tap still counts, and fill it when the PDF is ready.
    var win = touch ? window.open('', '_blank') : null;
    if (win) win.document.write('<p style="font:16px sans-serif;padding:24px">Making your class list…</p>');
    var label = btn ? btn.textContent : '';
    if (btn) { btn.textContent = 'Making your PDF…'; btn.disabled = true; }
    function done() { if (btn) { btn.textContent = label; btn.disabled = false; } }

    var nextStart = function (c) {
      var up = c.options.filter(function (o) { return o.start >= TODAY; })[0] || c.options[0];
      return up.start + (up.t0 || '');
    };
    cards = cards.slice().sort(function (a, b) { return nextStart(a) < nextStart(b) ? -1 : nextStart(a) > nextStart(b) ? 1 : 0; });
    var listUrl = location.origin + location.pathname + '?list=' + listIds(cards).join(',');

    Promise.all([
      window.jspdf ? null : loadLib(LIBS.jspdf),
      window.qrcode ? null : loadLib(LIBS.qr),
      imageData(ASSET_BASE + 'phipps-logo-white.png', false, 'image/png'),
      Promise.all(cards.map(function (c) { return imageData(photoFor(c) + '?format=300w', true); })),
      // The title in Niveau Grotesk Bold, pre-set as images: the font itself can't be loaded into the browser.
      imageData(ASSET_BASE + (shared ? 'pdf-title-shared' : 'pdf-title-my') + '.png', false, 'image/png'),
      imageData(ASSET_BASE + (shared ? 'pdf-title-shared-cont' : 'pdf-title-my-cont') + '.png', false, 'image/png')
    ]).then(function (r) {
      var logo = r[2], photos = r[3], titleImg = r[4], titleImgCont = r[5];
      var doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter' });
      var W = 612, H = 792, M = 40, R = W - M, FOOT = H - 50;
      var INK = [35, 31, 32], MUTED = [94, 87, 85], LINE = [227, 221, 216];
      var now = new Date(), prepared = MONTH[now.getMonth()] + ' ' + now.getDate() + ', ' + now.getFullYear();
      var title = shared ? 'Class List' : 'My Class List';
      doc.setProperties({ title: title + ' · Phipps Center for the Arts' });

      function stripe(y) {
        ['#92C83E', '#005DAC', '#7B0165', '#00AAAC'].forEach(function (c, i) {
          doc.setFillColor.apply(doc, hexRgb(c)); doc.rect(i * W / 4, y, W / 4, 5, 'F');
        });
      }
      function header(first) {
        var bh = first ? 96 : 44;
        doc.setFillColor.apply(doc, INK); doc.rect(0, 0, W, bh, 'F');
        if (logo) {
          var lw = first ? 190 : 110, lh = lw * logo.h / logo.w;
          doc.addImage(logo.data, 'PNG', M, (bh - lh) / 2, lw, lh);
        }
        // Title images are drawn at 100px per em: height = 1.17 em, baseline 0.93 em from the top.
        var tImg = first ? titleImg : titleImgCont, size = first ? 27 : 12, base = first ? 50 : 27;
        if (tImg) {
          var tW = tImg.w * size / 100, tH = tImg.h * size / 100;
          doc.addImage(tImg.data, 'PNG', R - tW, base - 0.93 * size, tW, tH);
        } else {
          doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(first ? 24 : 12);
          doc.text(first ? title : title + ' (continued)', R, base, { align: 'right' });
        }
        if (first) {
          doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(189, 181, 175);
          doc.text('Prepared ' + prepared + ' · ' + plural(cards.length, 'class', 'classes'), R, 68, { align: 'right' });
        }
        stripe(bh);
        return bh + 5;
      }
      function footer() {
        doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.75); doc.line(M, FOOT, R, FOOT);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, MUTED);
        doc.text('Register at thephipps.org/classes or call ' + PHONE + '.  Spots, dates, and prices can change; check online for the latest.', M, FOOT + 14);
        doc.text('Phipps Center for the Arts · 109 Locust Street, Hudson, WI 54016', M, FOOT + 26);
      }
      function qrBlock(y) {
        if (!window.qrcode) return y;
        var qr = window.qrcode(0, 'M'); qr.addData(listUrl); qr.make();
        var n = qr.getModuleCount(), size = 62, cell = size / n, x0 = R - size;
        doc.setFillColor.apply(doc, INK);
        for (var rr = 0; rr < n; rr++) for (var cc = 0; cc < n; cc++) if (qr.isDark(rr, cc)) doc.rect(x0 + cc * cell, y + rr * cell, cell + 0.05, cell + 0.05, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, INK);
        doc.text('Your list, online', x0 - 12, y + 24, { align: 'right' });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, MUTED);
        doc.text(['Scan to see these classes with', 'current spots left and to register.'], x0 - 12, y + 37, { align: 'right' });
        doc.setFontSize(10); doc.setTextColor.apply(doc, MUTED);
        doc.text('Tick each class as you sign up.', M, y + 30);
        // A drawn check-box "emoji" (the PDF's built-in font can't show real emoji): brand Dark Green, white check.
        var bx = M + doc.getTextWidth('Tick each class as you sign up.') + 6, by = y + 30 - 9.5, bs = 12;
        doc.setFillColor(0, 154, 70); doc.roundedRect(bx, by, bs, bs, 2.5, 2.5, 'F');
        doc.setDrawColor(255, 255, 255); doc.setLineWidth(1.6); doc.setLineCap('round'); doc.setLineJoin('round');
        doc.lines([[2.4, 2.4], [4.6, -5.4]], bx + 2.8, by + 6.2, [1, 1], 'S', false);
        doc.setLineCap('butt'); doc.setLineJoin('miter');
        return y + size + 18;
      }
      function pill(text, kind, xRight, y) {
        var fills = { low: [255, 207, 1], full: [253, 231, 228], waitlist: [253, 231, 228], soon: [229, 238, 247] };
        var inks = { low: INK, full: [179, 38, 27], waitlist: [179, 38, 27], soon: [0, 93, 172] };
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
        var w = doc.getTextWidth(text) + 12;
        doc.setFillColor.apply(doc, fills[kind]); doc.roundedRect(xRight - w, y - 8, w, 12, 6, 6, 'F');
        doc.setTextColor.apply(doc, inks[kind]); doc.text(text, xRight - 6, y, { align: 'right' });
      }

      // Lay out one class; with draw=false it only measures.
      function block(c, photo, y, draw) {
        var a = AREA[c.area], pad = 12, thumb = photo ? 58 : 0;
        var tx = M + 16 + (thumb ? thumb + 14 : 0), priceW = 96, tw = R - priceW - tx;
        var yy = y + pad + 9;
        if (draw) {
          doc.setFillColor.apply(doc, hexRgb(a.color)); doc.circle(tx + 3, yy - 2.8, 3, 'F');
          doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, MUTED);
          doc.text((a.label + '   ·   ' + c.age.label).toUpperCase(), tx + 10, yy, { charSpace: 0.4 });
        }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
        var tl = doc.splitTextToSize(c.title, R - tx);
        yy += 17;
        if (draw) { doc.setTextColor.apply(doc, INK); doc.text(tl, tx, yy); }
        yy += (tl.length - 1) * 16;
        if (c.teachers.length) {
          yy += 13;
          if (draw) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, MUTED); doc.text('with ' + c.teachers.join(' & '), tx, yy); }
        }
        yy += 6;
        c.options.forEach(function (o) {
          yy += 14;
          var top = yy;
          var when = whenLine(o) + (o.t0 ? ', ' + timeRange(o.t0, o.t1) : '');
          var sub = [o.single ? '' : spanText(o), o.room].filter(Boolean).join('  ·  ');
          doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
          var wl = doc.splitTextToSize(when, tw - 16);
          if (draw) {
            doc.setDrawColor.apply(doc, INK); doc.setLineWidth(0.9); doc.roundedRect(tx, yy - 8.5, 9, 9, 1.5, 1.5, 'S');
            doc.setTextColor.apply(doc, INK); doc.text(wl, tx + 16, yy);
          }
          yy += (wl.length - 1) * 13;
          doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
          var lines = [];
          if (sub) lines = lines.concat(doc.splitTextToSize(sub, tw - 16).map(function (t) { return [t, MUTED, 'normal']; }));
          if (o.label) lines = lines.concat(doc.splitTextToSize(o.label, tw - 16).map(function (t) { return [t, MUTED, 'italic']; }));
          if (o.skipAhead.length) lines = lines.concat(doc.splitTextToSize('No class ' + o.skipAhead.map(fmtDay).join(', '), tw - 16).map(function (t) { return [t, [179, 38, 27], 'bold']; }));
          lines.forEach(function (ln) {
            yy += 11.5;
            if (draw) { doc.setFont('helvetica', ln[2]); doc.setTextColor.apply(doc, ln[1]); doc.text(ln[0], tx + 16, yy); }
          });
          if (draw) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor.apply(doc, INK);
            doc.text(price(o.fee), R, top, { align: 'right' });
            var st = statusText(o);
            if (st) pill(st, o.status, R, top + 15);
          }
          if (statusText(o)) yy = Math.max(yy, top + 24);
        });
        var bottom = Math.max(yy + pad, y + pad + thumb + pad);
        if (draw) {
          doc.setFillColor.apply(doc, hexRgb(a.color)); doc.rect(M, y, 5, bottom - y, 'F');
          if (photo) {
            // Rounded corners like the website's thumbnails; plain square if clipping isn't available.
            try {
              doc.saveGraphicsState();
              doc.roundedRect(M + 16, y + pad, thumb, thumb, 8, 8, null);
              doc.clip(); doc.discardPath();
              doc.addImage(photo.data, 'JPEG', M + 16, y + pad, thumb, thumb);
              doc.restoreGraphicsState();
            } catch (e) { doc.addImage(photo.data, 'JPEG', M + 16, y + pad, thumb, thumb); }
          }
        }
        return bottom;
      }

      var y = header(true) + 20;
      y = qrBlock(y);
      cards.forEach(function (c, i) {
        var h = block(c, photos[i], 0, false);
        if (y + h > FOOT - 12) { footer(); doc.addPage(); y = header(false) + 24; }
        var end = block(c, photos[i], y, true);
        y = end + 10;
        if (i < cards.length - 1) { doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.5); doc.line(M + 16, y - 5, R, y - 5); }
      });
      footer();
      var pages = doc.getNumberOfPages();
      for (var p = 1; p <= pages; p++) {
        doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, MUTED);
        doc.text('Page ' + p + ' of ' + pages, R, FOOT + 14, { align: 'right' });
      }
      var name = (shared ? 'Phipps class list' : 'My Phipps class list') + '.pdf';
      if (win) win.location.href = doc.output('bloburl', { filename: name });
      else doc.save(name);
      done();
    }).catch(function (err) {
      console.error('Phipps classes PDF', err);
      if (win) win.close();
      done();
      window.alert('Sorry, the PDF could not be made just now. Please try again.');
    });
  }

  function draw() {
    syncChips();
    syncFavs();
    var items = filtered();
    var res = root.querySelector('.pc-results');
    var count = root.querySelector('.pc-count');
    count.innerHTML = (items.length ? plural(items.length, 'class', 'classes') : 'No classes') + (anyFilter() ? ' match · <button type="button" class="pc-clear">Clear filters</button>' : '');
    if (S.fav && !S.shared && !favCards().length) {
      res.innerHTML = '<div class="pc-none pc-nofavs"><p><b>No favorites yet.</b> Tap the ' + HEART + ' on any class to save it here.</p>' +
        '<button type="button" class="pc-clear-big pc-favoff">Browse all classes</button></div>';
    } else if (!items.length && S.view === 'list') {
      res.innerHTML = '<div class="pc-none"><p>No classes match those filters.</p><button type="button" class="pc-clear pc-clear-big">Show all classes</button></div>';
    } else {
      res.innerHTML = S.view === 'cal' ? drawCal(items) : drawList(items);
      addRegistrationReminder(res.querySelector('.pc-later'));
    }
    writeURL();
  }

  /* ---------- interaction ---------- */
  root.addEventListener('click', function (e) {
    var t = e.target.closest('button');
    if (!t || !root.contains(t)) return;
    if (t.classList.contains('pc-heart')) {
      e.stopPropagation();
      var fc = CARDS[+t.dataset.ci];
      setFav(fc, !isFav(fc));
      // In the Favorites or shared view the list itself changes; elsewhere just flip the hearts.
      if (S.fav && !S.shared) draw(); else { refreshHearts(); syncFavs(); }
      return;
    }
    if (t.classList.contains('pc-favbtn')) {
      S.fav = !(S.fav && !S.shared);
      S.shared = null;
      draw();
      return;
    }
    if (t.classList.contains('pc-favoff') || t.classList.contains('pc-exitshared')) {
      S.fav = false; S.shared = null;
      draw();
      return;
    }
    if (t.classList.contains('pc-keep')) {
      CARDS.filter(inShared).forEach(function (c) { setFav(c, true); });
      S.shared = null; S.fav = true;
      draw();
      return;
    }
    if (t.classList.contains('pc-share')) { shareList(t); return; }
    if (t.classList.contains('pc-print')) { printList(S.shared ? CARDS.filter(inShared) : favCards(), !!S.shared, t); return; }
    if (t.classList.contains('pc-chip') || t.classList.contains('pc-tile')) {
      var g = t.dataset.group, v = t.dataset.value;
      // Programs, like days, can be combined (Music and Theatre together). Each button or
      // photo tile switches its program on or off; "All programs" clears the choice.
      if (g === 'area') {
        if (v === '') S.areas = [];
        else {
          var ai = S.areas.indexOf(v);
          if (ai >= 0) S.areas.splice(ai, 1); else S.areas.push(v);
        }
      }
      else if (g === 'age') S.age = v;
      else if (v === '') S.days = [];
      else {
        var i = +v, at = S.days.indexOf(i);
        if (at >= 0) S.days.splice(at, 1); else S.days.push(i);
      }
      draw();
    } else if (t.classList.contains('pc-ftoggle')) {
      var f = root.querySelector('.pc-filters'), isOpen = f.classList.toggle('open');
      t.setAttribute('aria-expanded', isOpen);
    } else if (t.dataset.view) {
      S.view = t.dataset.view;
      draw();
    } else if (t.classList.contains('pc-clear')) {
      S.areas = []; S.age = ''; S.days = []; S.open = false; S.q = '';
      root.querySelector('.pc-search input').value = '';
      root.querySelector('.pc-toggle input').checked = false;
      draw();
    } else if (t.classList.contains('pc-more')) {
      var d = t.previousElementSibling, open = d.classList.toggle('clamp') === false;
      t.textContent = open ? 'Show less' : 'Read more';
      t.setAttribute('aria-expanded', open);
    } else if (t.dataset.act) {
      var cur = S.month || TODAY.slice(0, 7), y = +cur.slice(0, 4), m = +cur.slice(5, 7) - 1;
      if (t.dataset.act === 'today') S.month = '';
      else {
        var nd = new Date(y, m + (t.dataset.act === 'next' ? 1 : -1), 1);
        S.month = ds(nd).slice(0, 7);
        if (S.month === TODAY.slice(0, 7)) S.month = '';
      }
      S.sel = '';
      draw();
    } else if (t.dataset.date) {
      S.sel = t.dataset.date;
      draw();
      showAgenda();
    }
  });
  var typing;
  root.addEventListener('input', function (e) {
    if (e.target.type === 'search') {
      S.q = e.target.value;
      clearTimeout(typing);
      typing = setTimeout(draw, 150);
    }
  });
  root.addEventListener('change', function (e) {
    if (e.target.type === 'checkbox') { S.open = e.target.checked; draw(); }
  });

  /* ---------- start ---------- */
  fetch(FEED, { cache: 'no-cache' }).then(function (r) {
    if (!r.ok) throw new Error('Jackrabbit ' + r.status);
    return r.json();
  }).then(function (json) {
    CARDS = buildCards((json && json.rows) || []);
    loadFavs();
    pruneFavs();
    readURL();
    drawShell();
    showStaffText();
    backToTop();
    draw();
  }).catch(function (err) {
    console.error('Phipps classes', err);
    root.innerHTML = '<div class="pc"><div class="pc-none"><p>The class list did not load just now. Please refresh the page, or see the <a href="' + JR_LIST + '" target="_blank" rel="noopener">full list of classes</a>.</p></div></div>';
  });
})();
