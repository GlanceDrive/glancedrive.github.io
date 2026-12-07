/* GlanceDrive project page: video playlist, charts, result tabs, BibTeX copy.
   Plain JavaScript, no dependencies. Every number below comes from the paper's tables. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function debounce(fn, ms) {
    var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); };
  }
  function onResize(node, fn) {
    if ('ResizeObserver' in window) { new ResizeObserver(debounce(fn, 60)).observe(node); }
    else { window.addEventListener('resize', debounce(fn, 100)); }
  }
  var MINUS = '−';
  function signed(v, digits) {
    var s = Math.abs(v).toFixed(digits);
    if (Number(s) === 0) return (0).toFixed(digits);
    return (v > 0 ? '+' : MINUS) + s;
  }
  function ms(v) { return v.toLocaleString('en-US'); }

  /* ------------------------------------------------------------------ */
  /* Colors (validated with the dataviz palette checks)                  */
  /* ------------------------------------------------------------------ */

  var C = {
    original: '#a3a9b2', flash: '#cd632d', flash16: '#e8a06e', 'static': '#84b9f3', dynamic: '#2f6fd0',
    offline: '#84b9f3', realtime: '#1b64be',
    engine: '#b4bac3', accent: '#2f6fd0'
  };

  /* ------------------------------------------------------------------ */
  /* Tooltip (enhances; every value is also in a label or a data table)  */
  /* ------------------------------------------------------------------ */

  var tip = el('div', 'viz-tip');
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.appendChild(tip);

  function renderTip(content) {
    tip.replaceChildren();
    tip.appendChild(el('div', 'viz-tip-title', content.title));
    content.rows.forEach(function (r) {
      var row = el('div', 'viz-tip-row');
      if (r.key) { var k = el('span', 'viz-tip-key'); k.style.background = r.key; row.appendChild(k); }
      row.appendChild(el('strong', null, r.value));
      if (r.label) row.appendChild(el('span', null, r.label));
      tip.appendChild(row);
    });
  }
  function moveTip(x, y) {
    var pad = 10, r = tip.getBoundingClientRect();
    var left = x + 14, top = y + 16;
    if (left + r.width > window.innerWidth - pad) left = x - r.width - 14;
    if (top + r.height > window.innerHeight - pad) top = y - r.height - 14;
    tip.style.left = Math.max(pad, left) + 'px';
    tip.style.top = Math.max(pad, top) + 'px';
  }
  function hideTip() { tip.hidden = true; }
  function bindTip(node, getContent) {
    node.setAttribute('data-tip', '');
    node.addEventListener('pointerenter', function (e) { renderTip(getContent()); tip.hidden = false; moveTip(e.clientX, e.clientY); });
    node.addEventListener('pointermove', function (e) { if (!tip.hidden) moveTip(e.clientX, e.clientY); });
    node.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') hideTip(); });
    node.addEventListener('focus', function () {
      renderTip(getContent()); tip.hidden = false;
      var b = node.getBoundingClientRect(); moveTip(b.left + b.width / 2, b.top + b.height / 2);
    });
    node.addEventListener('blur', hideTip);
  }
  window.addEventListener('scroll', hideTip, { passive: true });
  document.addEventListener('pointerdown', function (e) { if (!e.target.closest('[data-tip]')) hideTip(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip(); });

  /* ------------------------------------------------------------------ */
  /* 1. Real time vs offline (dumbbell with a metric switch)             */
  /*    Table 4 (real time) and Table S7 (offline), RTX PRO 6000.        */
  /* ------------------------------------------------------------------ */

  var RT_METHODS = [
    { name: 'Alpamayo 1.5' },
    { name: 'FlashDrive' },
    { name: 'FlashDrive (16-bit)' },
    { name: 'GlanceDrive-static', ours: true },
    { name: 'GlanceDrive-dynamic', ours: true }
  ];

  var RT_METRICS = [
    { id: 'scoreFault', button: 'km per at-fault incident', axis: 'AlpaSim score: km driven per at-fault incident',
      better: 'higher', unit: ' km', digits: 2, domain: [0, 1.8], ticks: [0, 0.5, 1, 1.5],
      offline: [1.40, 1.27, 1.27, 1.45, 1.59], realtime: [0.18, 0.63, 0.45, 1.68, 1.55] },
    { id: 'offroad', button: 'Off-road', axis: 'Share of drives that leave the road',
      better: 'lower', pct: true, domain: [0, 0.4], ticks: [0, 0.1, 0.2, 0.3, 0.4],
      offline: [0.085, 0.080, 0.077, 0.091, 0.088], realtime: [0.350, 0.165, 0.192, 0.078, 0.088] },
    { id: 'collFault', button: 'At-fault collisions', axis: 'Share of drives with an at-fault collision',
      better: 'lower', pct: true, domain: [0, 0.2], ticks: [0, 0.05, 0.1, 0.15, 0.2],
      offline: [0.027, 0.053, 0.056, 0.024, 0.018], realtime: [0.158, 0.066, 0.100, 0.023, 0.021] },
    { id: 'scoreAll', button: 'km per incident', axis: 'AlpaSim score: km driven per incident of any kind',
      better: 'higher', unit: ' km', digits: 2, domain: [0, 1.2], ticks: [0, 0.25, 0.5, 0.75, 1],
      offline: [0.81, 0.94, 0.99, 0.86, 0.92], realtime: [0.17, 0.54, 0.41, 1.06, 1.00] }
  ];

  function fmtVal(m, v, withUnit) {
    if (m.pct) return (v * 100).toFixed(1) + '%';
    return v.toFixed(m.digits) + (withUnit ? m.unit : '');
  }
  function fmtTick(m, v) {
    if (m.pct) return Math.round(v * 100) + '%';
    return String(Number(v.toFixed(2)));
  }
  function fmtDelta(m, d) {
    if (m.pct) return signed(d * 100, 1) + ' pts';
    return signed(d, m.digits) + m.unit;
  }
  function verdict(m, d) {
    var eps = m.pct ? 0.0005 : 0.005;
    if (Math.abs(d) < eps) return 'no change';
    var worse = m.better === 'higher' ? d < 0 : d > 0;
    return worse ? 'worse in real time' : 'better in real time';
  }

  function drawDumbbell(plot, m) {
    plot.replaceChildren();
    var d0 = m.domain[0], d1 = m.domain[1];
    function pos(v) { return ((v - d0) / (d1 - d0)) * 100; }

    RT_METHODS.forEach(function (meth, i) {
      var off = m.offline[i], rt = m.realtime[i];
      var row = el('div', 'db-row' + (meth.ours ? ' is-ours' : ''));
      var lab = el('div', 'db-label');
      lab.appendChild(document.createTextNode(meth.name));
      if (meth.ours) lab.appendChild(el('span', 'tag-ours', 'Ours'));

      var track = el('div', 'db-track');
      track.tabIndex = 0;
      track.setAttribute('aria-label', meth.name + ': offline ' + fmtVal(m, off, true) + ', real time ' + fmtVal(m, rt, true) + ', ' + verdict(m, rt - off));
      m.ticks.forEach(function (t) {
        var g = el('span', 'db-gridline'); g.style.left = pos(t) + '%'; track.appendChild(g);
      });
      var xa = pos(off), xb = pos(rt);
      var line = el('span', 'db-line');
      line.style.left = Math.min(xa, xb) + '%';
      line.style.width = Math.abs(xb - xa) + '%';
      var dA = el('span', 'db-dot off'); dA.style.left = xa + '%';
      var dB = el('span', 'db-dot rt'); dB.style.left = xb + '%';
      var val = el('span', 'db-val', fmtVal(m, rt, false));
      val.setAttribute('aria-hidden', 'true');
      val.dataset.a = xa; val.dataset.b = xb;
      track.append(line, dA, dB, val);

      bindTip(track, function () {
        return { title: meth.name, rows: [
          { key: C.offline, value: fmtVal(m, off, true), label: 'offline' },
          { key: C.realtime, value: fmtVal(m, rt, true), label: 'real time' },
          { value: fmtDelta(m, rt - off), label: verdict(m, rt - off) }
        ] };
      });

      row.append(lab, track);
      plot.appendChild(row);
    });

    var axis = el('div', 'db-axis');
    axis.setAttribute('aria-hidden', 'true');
    m.ticks.forEach(function (t) {
      var s = el('span', 'db-tick', fmtTick(m, t)); s.style.left = pos(t) + '%'; axis.appendChild(s);
    });
    var title = el('div', 'db-axis-title',
      m.better === 'higher' ? m.axis + ' · higher is better →' : '← lower is better · ' + m.axis);
    plot.append(axis, title);
    placeDumbbellLabels(plot);
  }

  // Put each value label just past its real-time dot, away from the offline dot. If there is no room
  // there, put it on the other side of the same dot (on a white backing over the line), so a label
  // always sits next to the dot whose value it gives.
  function placeDumbbellLabels(plot) {
    $$('.db-track', plot).forEach(function (track) {
      var val = $('.db-val', track);
      if (!val) return;
      var w = track.clientWidth;
      var a = Number(val.dataset.a) / 100 * w, b = Number(val.dataset.b) / 100 * w;
      var lw = val.offsetWidth, gap = 12, room = 46; // the track keeps free space on its right
      var outward = b >= a - 0.5 ? 1 : -1;        // direction away from the offline dot
      var fits = function (dir) { return dir > 0 ? b + gap + lw <= w + room : b - gap - lw >= 0; };
      var dir = fits(outward) ? outward : -outward;
      val.classList.toggle('inner', dir !== outward && Math.abs(b - a) > 1);
      if (dir > 0) {
        val.style.left = (b + gap) + 'px';
        val.style.transform = 'translateY(-50%)';
      } else {
        val.style.left = (b - gap) + 'px';
        val.style.transform = 'translate(-100%, -50%)';
      }
    });
  }

  function drawRtTable(table, m) {
    table.replaceChildren();
    var thead = el('thead'), tr = el('tr');
    ['Method', 'Offline', 'Real time', 'Change'].forEach(function (h) { tr.appendChild(el('th', null, h)); });
    thead.appendChild(tr);
    var tbody = el('tbody');
    RT_METHODS.forEach(function (meth, i) {
      var off = m.offline[i], rt = m.realtime[i];
      var row = el('tr', meth.ours ? 'ours' : null);
      row.appendChild(el('td', null, meth.name));
      row.appendChild(el('td', null, fmtVal(m, off, true)));
      row.appendChild(el('td', null, fmtVal(m, rt, true)));
      row.appendChild(el('td', null, fmtDelta(m, rt - off) + ' (' + verdict(m, rt - off) + ')'));
      tbody.appendChild(row);
    });
    var cap = el('caption', null, m.axis + ' (' + (m.better === 'higher' ? 'higher' : 'lower') + ' is better). Released Alpamayo 1.5 on an RTX PRO 6000, 913 AlpaSim scenes.');
    table.append(thead, tbody, cap);
  }

  function initRealtime() {
    var plot = $('#rt-plot'), seg = $('#rt-metrics'), table = $('#rt-table');
    if (!plot || !seg) return;
    var current = RT_METRICS[0];
    var buttons = RT_METRICS.map(function (m, i) {
      var b = el('button', null, m.button);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', i === 0 ? 'true' : 'false');
      b.tabIndex = i === 0 ? 0 : -1;
      b.addEventListener('click', function () { select(i, false); });
      seg.appendChild(b);
      return b;
    });
    seg.addEventListener('keydown', function (e) {
      var i = RT_METRICS.indexOf(current), j = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % RT_METRICS.length;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + RT_METRICS.length) % RT_METRICS.length;
      if (j !== null) { e.preventDefault(); select(j, true); }
    });
    function select(i, focus) {
      current = RT_METRICS[i];
      buttons.forEach(function (b, k) {
        b.setAttribute('aria-checked', k === i ? 'true' : 'false');
        b.tabIndex = k === i ? 0 : -1;
      });
      if (focus) buttons[i].focus();
      hideTip();
      drawDumbbell(plot, current);
      if (table) drawRtTable(table, current);
    }
    drawDumbbell(plot, current);
    if (table) drawRtTable(table, current);
    onResize(plot, function () { placeDumbbellLabels(plot); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placeDumbbellLabels(plot); });
  }

  /* ------------------------------------------------------------------ */
  /* Videos: each plays (muted) while it is on screen and pauses when it  */
  /* scrolls away. A video the reader paused stays paused. Readers who    */
  /* prefer reduced motion start every video themselves.                  */
  /* ------------------------------------------------------------------ */

  function initVideos() {
    var vids = $$('video[data-autoplay]');
    if (!vids.length) return;
    vids.forEach(function (v) {
      v.addEventListener('pause', function () {
        if (v._autoPause) v._autoPause = false; else v._userPaused = true;
      });
      v.addEventListener('play', function () { v._userPaused = false; });
    });
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var v = entry.target;
        if (entry.isIntersecting) {
          if (!v._userPaused && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        } else if (!v.paused) {
          v._autoPause = true; v.pause();
        }
      });
    }, { threshold: 0.35 });
    vids.forEach(function (v) { io.observe(v); });
  }

  /* ------------------------------------------------------------------ */
  /* Copy BibTeX                                                          */
  /* ------------------------------------------------------------------ */

  function initCopy() {
    $$('[data-copy]').forEach(function (btn) {
      var label = $('span', btn);
      btn.addEventListener('click', function () {
        var src = $(btn.getAttribute('data-copy'));
        var text = src.textContent.trim();
        function done(ok) {
          label.textContent = ok ? 'Copied' : 'Selected';
          setTimeout(function () { label.textContent = 'Copy'; }, 1800);
        }
        function fallback() {
          var range = document.createRange();
          range.selectNodeContents(src);
          var sel = window.getSelection();
          sel.removeAllRanges(); sel.addRange(range);
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          if (ok) sel.removeAllRanges();
          done(ok);
        }
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
        } else {
          fallback();
        }
      });
    });
  }

  /* ------------------------------------------------------------------ */

  initVideos();
  initRealtime();
  initCopy();
})();
