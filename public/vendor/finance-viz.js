/* AI Lecture Video Studio — Offline Economics, Finance, Accounting & Logistics Engine (FinanceViz)
 * Deterministic 60fps SVG simulations for:
 *   1. FinanceViz.candlestick    — OHLC Japanese Candlesticks + Moving Average (MA)
 *   2. FinanceViz.sankey         — Smooth Bézier P&L / Cashflow Sankey Diagram with exact % shares
 *   3. FinanceViz.tAccountLedger — Thông tư 200 T-Accounts with exact ∑ Nợ === ∑ Có lock
 *   4. FinanceViz.npvCashflow    — Exact NPV, IRR (bisection) & Payback solver + discounted CF bars
 *   5. FinanceViz.incoterms      — ICC Incoterms 2020 Cost vs. Risk transfer freight chain
 * Zero external CDN. Zero AI arithmetic hallucination. 60fps window.__seek(p) compatible.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function elOf(t) { return typeof t === 'string' ? document.querySelector(t) : t; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function makeEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }
  function detectDark(opts) {
    if (opts && typeof opts.isDark === 'boolean') return opts.isDark;
    try {
      var cs = getComputedStyle(document.body);
      var m = (cs.backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
      if (m && (m[4] === undefined || Number(m[4]) > 0.2)) {
        return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
      }
    } catch (_) {}
    return false;
  }
  function themeColors(isDark) {
    return {
      bg: isDark ? '#0B1324' : '#FFFFFF',
      panel: isDark ? '#111C33' : '#F8FAFC',
      border: isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1',
      ink: isDark ? '#F8FAFC' : '#0F172A',
      muted: isDark ? '#94A3B8' : '#475569',
      grid: isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)',
      up: '#059669',
      down: '#DC2626',
      accent: isDark ? '#38BDF8' : '#1D4ED8',
      gold: '#D97706',
    };
  }
  function fmtNum(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function wordSafeTrunc(raw, maxLen, stripTrailingPct) {
    var s = String(raw || '').trim();
    if (stripTrailingPct) {
      s = s.replace(/\s*\(\s*[+-]?\d+(?:[.,]\d+)?\s*%\s*\)\s*$/, '').trim();
    }
    if (s.length <= maxLen) return s;
    var cut = s.slice(0, maxLen - 1);
    var openParen = cut.lastIndexOf('(');
    var closeParen = cut.lastIndexOf(')');
    if (openParen > closeParen && openParen > 4) {
      return cut.slice(0, openParen).trim();
    }
    var lastSp = cut.lastIndexOf(' ');
    if (lastSp > Math.floor(maxLen * 0.6)) {
      cut = cut.slice(0, lastSp);
    }
    return cut.trim() + '…';
  }

  // ---- Pure Deterministic NPV / IRR / Payback Solver ----
  function computeNpvIrr(cashflows, ratePct) {
    var cfs = (Array.isArray(cashflows) && cashflows.length ? cashflows : [-1000, 320, 380, 420, 460]).map(function (x) { return Number(x) || 0; });
    var r = (Number(ratePct) || 10) / 100;
    function npvAt(rate) {
      var s = 0;
      for (var t = 0; t < cfs.length; t++) {
        s += cfs[t] / Math.pow(1 + rate, t);
      }
      return s;
    }
    var npv = npvAt(r);
    var pvs = cfs.map(function (cf, t) { return cf / Math.pow(1 + r, t); });

    // Bisection IRR solver on [-0.85, 3.0]
    var irrPct = null;
    var hasSignChange = cfs.some(function (x) { return x < 0; }) && cfs.some(function (x) { return x > 0; });
    if (hasSignChange) {
      var lo = -0.85, hi = 3.0;
      var fLo = npvAt(lo), fHi = npvAt(hi);
      if (fLo * fHi <= 0) {
        for (var iter = 0; iter < 60; iter++) {
          var mid = (lo + hi) / 2;
          var fMid = npvAt(mid);
          if (Math.abs(fMid) < 1e-6) { lo = hi = mid; break; }
          if (fLo * fMid <= 0) { hi = mid; fHi = fMid; } else { lo = mid; fLo = fMid; }
        }
        irrPct = Math.round(((lo + hi) / 2) * 10000) / 100;
      }
    }

    // Simple Payback Period (years)
    var cum = 0, payback = null;
    for (var i = 0; i < cfs.length; i++) {
      var prev = cum;
      cum += cfs[i];
      if (i > 0 && prev < 0 && cum >= 0 && cfs[i] > 0) {
        payback = Math.round(((i - 1) + Math.abs(prev) / cfs[i]) * 100) / 100;
        break;
      }
    }
    return {
      npv: Math.round(npv * 100) / 100,
      irrPct: irrPct,
      paybackYears: payback,
      pvs: pvs.map(function (v) { return Math.round(v * 100) / 100; }),
      cashflows: cfs,
      ratePct: r * 100,
    };
  }

  // ---- 1. OHLC Japanese Candlestick + Moving Average (MA) ----
  function candlestick(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts);
    var c = themeColors(isDark);
    var symbol = (opts && opts.symbol) || 'VN30 / FPT';
    var title = (opts && opts.title) || ('Biểu đồ Nến Nhật OHLC · ' + symbol);
    var maPeriod = Math.max(2, Math.min(10, Number(opts && opts.maPeriod) || 3));
    var raw = (opts && Array.isArray(opts.candles) && opts.candles.length >= 3)
      ? opts.candles
      : [
          { t: 'T1', o: 92, h: 97, l: 90, c: 96 },
          { t: 'T2', o: 96, h: 101, l: 94, c: 95 },
          { t: 'T3', o: 95, h: 103, l: 94, c: 102 },
          { t: 'T4', o: 102, h: 108, l: 100, c: 106 },
          { t: 'T5', o: 106, h: 109, l: 101, c: 102 },
          { t: 'T6', o: 102, h: 111, l: 101, c: 110 },
          { t: 'T7', o: 110, h: 116, l: 108, c: 114 },
          { t: 'T8', o: 114, h: 118, l: 111, c: 112 },
          { t: 'T9', o: 112, h: 121, l: 111, c: 120 },
          { t: 'T10', o: 120, h: 126, l: 118, c: 124 },
        ];
    var candles = raw.map(function (d, i) {
      var o = Number(d.o !== undefined ? d.o : (d.open !== undefined ? d.open : 100));
      var cl = Number(d.c !== undefined ? d.c : (d.close !== undefined ? d.close : o));
      var h = Math.max(o, cl, Number(d.h !== undefined ? d.h : (d.high !== undefined ? d.high : Math.max(o, cl) + 2)));
      var l = Math.min(o, cl, Number(d.l !== undefined ? d.l : (d.low !== undefined ? d.low : Math.min(o, cl) - 2)));
      return { t: String(d.t || d.label || d.date || ('P' + (i + 1))), o: o, h: h, l: l, c: cl };
    });

    var minP = Infinity, maxP = -Infinity;
    candles.forEach(function (d) { minP = Math.min(minP, d.l); maxP = Math.max(maxP, d.h); });
    var pad = Math.max(1, (maxP - minP) * 0.14);
    minP -= pad; maxP += pad;

    var vbW = 540, vbH = 310;
    var padL = 50, padR = 20, padT = 44, padB = 46;
    var plotW = vbW - padL - padR, plotH = vbH - padT - padB;
    function py(val) { return padT + plotH - ((val - minP) / Math.max(0.001, maxP - minP)) * plotH; }
    function px(i) { return padL + ((i + 0.5) / candles.length) * plotW; }

    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    var last = candles[candles.length - 1];
    var first = candles[0];
    var pctChg = ((last.c - first.o) / Math.max(0.001, first.o)) * 100;
    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.4', 'font-weight': '800' }, wordSafeTrunc(title, 38, false)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: pctChg >= 0 ? c.up : c.down, 'font-size': '10.4', 'font-weight': '800' },
      'Đóng cửa: ' + last.c.toFixed(1) + ' (' + (pctChg >= 0 ? '+' : '') + pctChg.toFixed(1) + '%)'));

    for (var g = 0; g <= 4; g++) {
      var pv = minP + ((maxP - minP) / 4) * g;
      var gy = py(pv);
      svg.appendChild(makeEl('line', { x1: padL, y1: gy.toFixed(1), x2: vbW - padR, y2: gy.toFixed(1), stroke: c.grid, 'stroke-width': '1' }));
      svg.appendChild(makeEl('text', { x: padL - 6, y: (gy + 3).toFixed(1), 'text-anchor': 'end', fill: c.muted, 'font-size': '9', 'font-weight': '700' }, pv.toFixed(0)));
    }

    var bodyW = clamp((plotW / candles.length) * 0.54, 8, 28);
    var candleEls = [];
    candles.forEach(function (d, i) {
      var x = px(i);
      var up = d.c >= d.o;
      var col = up ? c.up : c.down;
      var grp = makeEl('g', { opacity: '1' });
      grp.appendChild(makeEl('line', { x1: x.toFixed(1), y1: py(d.h).toFixed(1), x2: x.toFixed(1), y2: py(d.l).toFixed(1), stroke: col, 'stroke-width': '2' }));
      var topY = py(Math.max(d.o, d.c));
      var botY = py(Math.min(d.o, d.c));
      grp.appendChild(makeEl('rect', {
        x: (x - bodyW / 2).toFixed(1), y: topY.toFixed(1),
        width: bodyW.toFixed(1), height: Math.max(3, botY - topY).toFixed(1),
        rx: 2, fill: col,
      }));
      svg.appendChild(grp);
      candleEls.push({ el: grp, idx: i });
      if (candles.length <= 12 || i % 2 === 0) {
        svg.appendChild(makeEl('text', { x: x.toFixed(1), y: vbH - padB + 15, 'text-anchor': 'middle', fill: c.muted, 'font-size': '8.8', 'font-weight': '700' }, d.t));
      }
    });

    // Deterministic Simple Moving Average (MA) line
    var maPts = [];
    for (var m = 0; m < candles.length; m++) {
      var winStart = Math.max(0, m - maPeriod + 1);
      var sum = 0;
      for (var k = winStart; k <= m; k++) sum += candles[k].c;
      var ma = sum / (m - winStart + 1);
      maPts.push((m === 0 ? 'M ' : ' L ') + px(m).toFixed(1) + ' ' + py(ma).toFixed(1));
    }
    var maPath = makeEl('path', { d: maPts.join(''), fill: 'none', stroke: c.gold, 'stroke-width': '2.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    svg.appendChild(maPath);
    var maLen = 500;
    try { maLen = Math.max(60, maPath.getTotalLength()); } catch (_) {}
    maPath.setAttribute('stroke-dasharray', String(maLen));

    // Legend
    svg.appendChild(makeEl('rect', { x: 16, y: vbH - 16, width: 10, height: 10, rx: 2, fill: c.up }));
    svg.appendChild(makeEl('text', { x: 30, y: vbH - 7.5, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' }, 'Nến tăng (C ≥ O)'));
    svg.appendChild(makeEl('rect', { x: 138, y: vbH - 16, width: 10, height: 10, rx: 2, fill: c.down }));
    svg.appendChild(makeEl('text', { x: 152, y: vbH - 7.5, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' }, 'Nến giảm (C < O)'));
    svg.appendChild(makeEl('rect', { x: 264, y: vbH - 13, width: 14, height: 3, rx: 1.5, fill: c.gold }));
    svg.appendChild(makeEl('text', { x: 282, y: vbH - 7.5, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' }, 'Đường trung bình động MA(' + maPeriod + ')'));

    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var n = Math.max(1, candleEls.length);
      candleEls.forEach(function (it) {
        var st = (it.idx / n) * 0.58;
        var loc = clamp((cl + 0.12 - st) / 0.18, 0.15, 1);
        it.el.setAttribute('opacity', loc.toFixed(2));
      });
      var mLoc = clamp((cl - 0.12) / 0.65, 0.05, 1);
      maPath.setAttribute('stroke-dashoffset', (maLen * (1 - mLoc)).toFixed(1));
    }
    setProgress(0.9);
    return { setProgress: setProgress, update: setProgress };
  }

  // ---- 2. Smooth Bézier Sankey Cashflow / P&L Diagram ----
  function sankey(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts);
    var c = themeColors(isDark);
    var title = (opts && opts.title) || 'Biểu đồ Dòng tiền Sankey (Cơ cấu Doanh thu)';
    var unit = (opts && opts.unit) || ' tỷ';
    var flows = (opts && Array.isArray(opts.flows) && opts.flows.length)
      ? opts.flows
      : [
          { from: 'Doanh thu thuần', to: 'Giá vốn hàng bán', value: 580, color: '#64748B' },
          { from: 'Doanh thu thuần', to: 'Chi phí Bán hàng & QLDN', value: 190, color: '#D97706' },
          { from: 'Doanh thu thuần', to: 'Thuế TNDN (20%)', value: 46, color: '#DC2626' },
          { from: 'Doanh thu thuần', to: 'Lợi nhuận sau thuế', value: 184, color: '#059669' },
        ];

    var totalVal = flows.reduce(function (s, f) { return s + Math.max(0.1, Number(f.value) || 0); }, 0);
    var srcName = String((flows[0] && flows[0].from) || 'Tổng nguồn');

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.4', 'font-weight': '800' }, wordSafeTrunc(title, 38, false)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: c.accent, 'font-size': '10.2', 'font-weight': '800' },
      'Tổng dòng tiền: ' + totalVal.toFixed(0) + unit + ' (100%)'));

    var srcX = 114, srcW = 18, topY = 52, usableH = 224;
    var dstX = 330, dstW = 16;
    // Left source node bar
    svg.appendChild(makeEl('rect', { x: srcX, y: topY, width: srcW, height: usableH, rx: 4, fill: c.accent }));
    svg.appendChild(makeEl('text', { x: srcX - 8, y: topY + usableH / 2 - 4, 'text-anchor': 'end', fill: c.ink, 'font-size': '10.2', 'font-weight': '800' }, wordSafeTrunc(srcName, 19, true)));
    svg.appendChild(makeEl('text', { x: srcX - 8, y: topY + usableH / 2 + 12, 'text-anchor': 'end', fill: c.accent, 'font-size': '10', 'font-weight': '800' }, totalVal.toFixed(0) + unit));

    var gap = 10;
    var dstUsable = usableH - gap * Math.max(0, flows.length - 1);
    var srcCursor = topY;
    var dstCursor = topY;
    var palette = ['#64748B', '#D97706', '#DC2626', '#059669', '#2563EB', '#7C3AED'];
    var ribbons = [];

    flows.forEach(function (fl, idx) {
      var val = Math.max(0.1, Number(fl.value) || 0);
      var frac = val / totalVal;
      var sH = frac * usableH;
      var dH = Math.max(14, frac * dstUsable);
      var col = fl.color || palette[idx % palette.length];

      var sy0 = srcCursor, sy1 = srcCursor + sH;
      var dy0 = dstCursor, dy1 = dstCursor + dH;
      srcCursor = sy1;
      dstCursor = dy1 + gap;

      var x0 = srcX + srcW, x1 = dstX;
      var mx = (x0 + x1) / 2;
      var dPath = [
        'M', x0, sy0.toFixed(1),
        'C', mx.toFixed(1), sy0.toFixed(1), mx.toFixed(1), dy0.toFixed(1), x1, dy0.toFixed(1),
        'L', x1, dy1.toFixed(1),
        'C', mx.toFixed(1), dy1.toFixed(1), mx.toFixed(1), sy1.toFixed(1), x0, sy1.toFixed(1),
        'Z',
      ].join(' ');

      var g = makeEl('g', { opacity: '1' });
      g.appendChild(makeEl('path', { d: dPath, fill: col, opacity: isDark ? '0.52' : '0.38' }));
      g.appendChild(makeEl('rect', { x: dstX, y: dy0.toFixed(1), width: dstW, height: dH.toFixed(1), rx: 3, fill: col }));
      var midY = (dy0 + dy1) / 2;
      g.appendChild(makeEl('text', { x: dstX + dstW + 10, y: (midY - 1).toFixed(1), fill: c.ink, 'font-size': '9.8', 'font-weight': '800' }, wordSafeTrunc(fl.to, 32, true)));
      g.appendChild(makeEl('text', { x: dstX + dstW + 10, y: (midY + 12).toFixed(1), fill: col, 'font-size': '9.2', 'font-weight': '800' },
        val.toFixed(0) + unit + ' (' + (frac * 100).toFixed(1) + '%)'));
      svg.appendChild(g);
      ribbons.push({ el: g, idx: idx });
    });

    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var n = Math.max(1, ribbons.length);
      ribbons.forEach(function (r) {
        var st = (r.idx / n) * 0.55;
        var loc = clamp((cl + 0.14 - st) / 0.25, 0.2, 1);
        r.el.setAttribute('opacity', loc.toFixed(2));
      });
    }
    setProgress(0.9);
    return { setProgress: setProgress, update: setProgress, total: totalVal };
  }

  // ---- 3. Vietnamese Thông tư 200 T-Account Ledger with Exact ∑ Nợ === ∑ Có Lock ----
  function tAccountLedger(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts);
    var c = themeColors(isDark);
    var title = (opts && opts.title) || 'Sổ Chữ T Kế toán · Thông tư 200 (Khóa Cân Bằng)';
    var unit = (opts && opts.unit) || ' tr';
    var accounts = (opts && Array.isArray(opts.accounts) && opts.accounts.length)
      ? opts.accounts
      : (opts && (Array.isArray(opts.debits) || Array.isArray(opts.credits)))
        ? [{ code: opts.accountCode || 'TK', name: opts.accountName || title.slice(0, 22), debits: opts.debits || [], credits: opts.credits || [] }]
        : [
            { code: 'TK 112', name: 'Tiền gửi NH', debits: [{ label: 'Thu bán hàng', amount: 800 }], credits: [{ label: 'Mua hàng hóa', amount: 480 }] },
            { code: 'TK 511', name: 'Doanh thu', debits: [], credits: [{ label: 'Xuất hóa đơn', amount: 800 }] },
            { code: 'TK 156', name: 'Hàng hóa', debits: [{ label: 'Nhập kho', amount: 480 }], credits: [] },
          ];

    var totalDebit = 0, totalCredit = 0;
    accounts.forEach(function (acc) {
      (acc.debits || []).forEach(function (e) { totalDebit += Number(e.amount) || 0; });
      (acc.credits || []).forEach(function (e) { totalCredit += Number(e.amount) || 0; });
    });
    var diff = Math.round((totalDebit - totalCredit) * 100) / 100;
    var balanced = Math.abs(diff) < 0.01;

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.4', 'font-weight': '800' }, wordSafeTrunc(title, 38, false)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: balanced ? c.up : c.down, 'font-size': '10.2', 'font-weight': '800' },
      balanced ? '✓ CÂN BẰNG NỢ = CÓ' : '⚠ LỆCH ' + fmtNum(Math.abs(diff)) + unit));

    var n = Math.min(3, accounts.length);
    var gap = 12;
    var cardW = (vbW - 32 - gap * (n - 1)) / n;
    var cardY = 40, cardH = 204;
    var cardEls = [];

    accounts.slice(0, 3).forEach(function (acc, idx) {
      var x = 16 + idx * (cardW + gap);
      var g = makeEl('g', { opacity: '1' });
      g.appendChild(makeEl('rect', { x: x.toFixed(1), y: cardY, width: cardW.toFixed(1), height: cardH, rx: 9, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));
      g.appendChild(makeEl('text', { x: (x + cardW / 2).toFixed(1), y: cardY + 20, 'text-anchor': 'middle', fill: c.accent, 'font-size': '11', 'font-weight': '900' }, acc.code || 'TK'));
      g.appendChild(makeEl('text', { x: (x + cardW / 2).toFixed(1), y: cardY + 34, 'text-anchor': 'middle', fill: c.muted, 'font-size': '9.2', 'font-weight': '700' }, wordSafeTrunc(acc.name, 22, false)));

      // T-Account lines
      var tTop = cardY + 44, tBot = cardY + cardH - 30, midX = x + cardW / 2;
      g.appendChild(makeEl('line', { x1: (x + 8).toFixed(1), y1: tTop, x2: (x + cardW - 8).toFixed(1), y2: tTop, stroke: c.ink, 'stroke-width': '2' }));
      g.appendChild(makeEl('line', { x1: midX.toFixed(1), y1: tTop, x2: midX.toFixed(1), y2: tBot, stroke: c.ink, 'stroke-width': '1.8' }));
      g.appendChild(makeEl('text', { x: (x + cardW * 0.25).toFixed(1), y: tTop + 14, 'text-anchor': 'middle', fill: c.up, 'font-size': '9.2', 'font-weight': '800' }, 'NỢ'));
      g.appendChild(makeEl('text', { x: (x + cardW * 0.75).toFixed(1), y: tTop + 14, 'text-anchor': 'middle', fill: c.down, 'font-size': '9.2', 'font-weight': '800' }, 'CÓ'));

      var sumD = 0, sumC = 0;
      (acc.debits || []).slice(0, 3).forEach(function (d, j) {
        sumD += Number(d.amount) || 0;
        g.appendChild(makeEl('text', { x: (midX - 6).toFixed(1), y: (tTop + 34 + j * 28).toFixed(1), 'text-anchor': 'end', fill: c.ink, 'font-size': '10', 'font-weight': '800' }, fmtNum(d.amount)));
        g.appendChild(makeEl('text', { x: (midX - 6).toFixed(1), y: (tTop + 45 + j * 28).toFixed(1), 'text-anchor': 'end', fill: c.muted, 'font-size': '7.8', 'font-weight': '600' }, String(d.label || '').slice(0, 12)));
      });
      (acc.credits || []).slice(0, 3).forEach(function (cr, j) {
        sumC += Number(cr.amount) || 0;
        g.appendChild(makeEl('text', { x: (midX + 6).toFixed(1), y: (tTop + 34 + j * 28).toFixed(1), 'text-anchor': 'start', fill: c.ink, 'font-size': '10', 'font-weight': '800' }, fmtNum(cr.amount)));
        g.appendChild(makeEl('text', { x: (midX + 6).toFixed(1), y: (tTop + 45 + j * 28).toFixed(1), 'text-anchor': 'start', fill: c.muted, 'font-size': '7.8', 'font-weight': '600' }, String(cr.label || '').slice(0, 12)));
      });

      g.appendChild(makeEl('line', { x1: (x + 8).toFixed(1), y1: tBot, x2: (x + cardW - 8).toFixed(1), y2: tBot, stroke: c.border, 'stroke-width': '1' }));
      g.appendChild(makeEl('text', { x: (midX - 6).toFixed(1), y: tBot + 18, 'text-anchor': 'end', fill: c.up, 'font-size': '9.6', 'font-weight': '800' }, '∑ ' + fmtNum(sumD)));
      g.appendChild(makeEl('text', { x: (midX + 6).toFixed(1), y: tBot + 18, 'text-anchor': 'start', fill: c.down, 'font-size': '9.6', 'font-weight': '800' }, '∑ ' + fmtNum(sumC)));

      svg.appendChild(g);
      cardEls.push({ el: g, idx: idx });
    });

    // Global Double-Entry Verification Bar
    var barY = 258;
    var barG = makeEl('g', { opacity: '1' });
    barG.appendChild(makeEl('rect', {
      x: 16, y: barY, width: vbW - 32, height: 36, rx: 8,
      fill: balanced ? (isDark ? 'rgba(5,150,105,0.2)' : '#ECFDF5') : (isDark ? 'rgba(220,38,38,0.2)' : '#FEF2F2'),
      stroke: balanced ? c.up : c.down, 'stroke-width': '1.3',
    }));
    barG.appendChild(makeEl('text', { x: 28, y: barY + 22, fill: c.ink, 'font-size': '10.2', 'font-weight': '800' },
      'Tổng phát sinh NỢ: ' + fmtNum(totalDebit) + unit + '   ===   Tổng phát sinh CÓ: ' + fmtNum(totalCredit) + unit));
    barG.appendChild(makeEl('text', { x: vbW - 28, y: barY + 22, 'text-anchor': 'end', fill: balanced ? c.up : c.down, 'font-size': '10.4', 'font-weight': '900' },
      balanced ? '✓ KHỚP CÂN ĐỐI' : '✕ KHÔNG CÂN ĐỐI'));
    svg.appendChild(barG);
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      cardEls.forEach(function (it) {
        var loc = clamp((cl + 0.16 - it.idx * 0.16) / 0.25, 0.2, 1);
        it.el.setAttribute('opacity', loc.toFixed(2));
      });
      barG.setAttribute('opacity', clamp((cl - 0.35) / 0.25, 0.25, 1).toFixed(2));
    }
    setProgress(0.92);
    return { setProgress: setProgress, update: setProgress, balance: { totalDebit: totalDebit, totalCredit: totalCredit, balanced: balanced } };
  }

  // ---- 4. Exact NPV, IRR & Discounted Cashflow Analyzer ----
  function npvCashflow(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts);
    var c = themeColors(isDark);
    var ratePct = Number(opts && (opts.ratePct !== undefined ? opts.ratePct : opts.rate)) || 10;
    var unit = (opts && opts.unit) || ' tỷ';
    var title = (opts && opts.title) || ('Thẩm định Dự án · NPV & IRR (WACC = ' + ratePct + '%)');
    var m = computeNpvIrr(opts && opts.cashflows, ratePct);

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.4', 'font-weight': '800' }, wordSafeTrunc(title, 38, false)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: m.npv >= 0 ? c.up : c.down, 'font-size': '10.4', 'font-weight': '800' },
      m.npv >= 0 ? '✓ CHẤP NHẬN (NPV > 0)' : '✕ LOẠI BỎ (NPV < 0)'));

    // Top 3 KPI cards
    var kpis = [
      { label: 'Giá trị hiện tại ròng (NPV)', val: (m.npv >= 0 ? '+' : '') + m.npv.toFixed(1) + unit, col: m.npv >= 0 ? c.up : c.down },
      { label: 'Suất sinh lời nội bộ (IRR)', val: m.irrPct !== null ? (m.irrPct.toFixed(2) + '%') : 'N/A', col: (m.irrPct || 0) >= ratePct ? c.accent : c.down },
      { label: 'Hoàn vốn (Payback)', val: m.paybackYears !== null ? (m.paybackYears.toFixed(2) + ' năm') : '> ' + (m.cashflows.length - 1) + ' năm', col: c.gold },
    ];
    kpis.forEach(function (k, idx) {
      var kx = 16 + idx * 172;
      svg.appendChild(makeEl('rect', { x: kx, y: 36, width: 162, height: 50, rx: 8, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));
      svg.appendChild(makeEl('text', { x: kx + 10, y: 54, fill: c.muted, 'font-size': '8.8', 'font-weight': '700' }, k.label));
      svg.appendChild(makeEl('text', { x: kx + 10, y: 76, fill: k.col, 'font-size': '14', 'font-weight': '900' }, k.val));
    });

    // Cashflow bar chart (x: 48..520, y: 104..268)
    var maxAbs = Math.max.apply(null, m.cashflows.map(function (v) { return Math.abs(v); }).concat([100])) * 1.18;
    var plotX = 52, plotW = 466, plotTop = 108, plotBot = 264;
    var zeroY = plotTop + (plotBot - plotTop) * 0.52;
    var scaleUp = (zeroY - plotTop) / maxAbs;
    var scaleDn = (plotBot - zeroY) / maxAbs;
    var sc = Math.min(scaleUp, scaleDn);

    svg.appendChild(makeEl('line', { x1: plotX, y1: zeroY.toFixed(1), x2: plotX + plotW, y2: zeroY.toFixed(1), stroke: c.ink, 'stroke-width': '1.4' }));
    svg.appendChild(makeEl('text', { x: plotX - 6, y: (zeroY + 3).toFixed(1), 'text-anchor': 'end', fill: c.muted, 'font-size': '9', 'font-weight': '700' }, '0'));

    var slotW = plotW / m.cashflows.length;
    var barW = clamp(slotW * 0.34, 14, 34);
    var bars = [];
    m.cashflows.forEach(function (cf, idx) {
      var cx = plotX + (idx + 0.5) * slotW;
      var pv = m.pvs[idx];
      var hCf = Math.abs(cf) * sc;
      var hPv = Math.abs(pv) * sc;
      var yCf = cf >= 0 ? zeroY - hCf : zeroY;
      var yPv = pv >= 0 ? zeroY - hPv : zeroY;

      var rCf = makeEl('rect', { x: (cx - barW - 2).toFixed(1), y: yCf.toFixed(1), width: barW.toFixed(1), height: Math.max(2, hCf).toFixed(1), rx: 3, fill: cf >= 0 ? '#93C5FD' : '#FCA5A5' });
      var rPv = makeEl('rect', { x: (cx + 2).toFixed(1), y: yPv.toFixed(1), width: barW.toFixed(1), height: Math.max(2, hPv).toFixed(1), rx: 3, fill: pv >= 0 ? c.up : c.down });
      var valLbl = makeEl('text', {
        x: cx.toFixed(1),
        y: (cf >= 0 ? (zeroY - Math.max(hCf, hPv) - 6) : (zeroY + Math.max(hCf, hPv) + 12)).toFixed(1),
        'text-anchor': 'middle', fill: c.ink, 'font-size': '8.8', 'font-weight': '800',
      }, (cf >= 0 ? '+' : '') + cf.toFixed(0));

      var g = makeEl('g', { opacity: '1' });
      g.appendChild(rCf); g.appendChild(rPv); g.appendChild(valLbl);
      svg.appendChild(g);
      bars.push({ el: g, idx: idx });

      svg.appendChild(makeEl('text', { x: cx.toFixed(1), y: 282, 'text-anchor': 'middle', fill: c.muted, 'font-size': '9.4', 'font-weight': '800' }, 'Năm ' + idx));
    });

    // Legend
    svg.appendChild(makeEl('rect', { x: 16, y: vbH - 15, width: 10, height: 8, rx: 2, fill: '#93C5FD' }));
    svg.appendChild(makeEl('text', { x: 30, y: vbH - 8, fill: c.muted, 'font-size': '8.8', 'font-weight': '700' }, 'Dòng tiền danh nghĩa (CF_t)'));
    svg.appendChild(makeEl('rect', { x: 192, y: vbH - 15, width: 10, height: 8, rx: 2, fill: c.up }));
    svg.appendChild(makeEl('text', { x: 206, y: vbH - 8, fill: c.muted, 'font-size': '8.8', 'font-weight': '700' }, 'Dòng tiền chiết khấu PV_t = CF_t / (1+r)^t'));

    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var n = Math.max(1, bars.length);
      bars.forEach(function (b) {
        var loc = clamp((cl + 0.16 - (b.idx / n) * 0.55) / 0.24, 0.2, 1);
        b.el.setAttribute('opacity', loc.toFixed(2));
      });
    }
    setProgress(0.92);
    return { setProgress: setProgress, update: setProgress, metrics: m };
  }

  // ---- 5. ICC Incoterms 2020 Logistics Cost & Risk Transfer Chain ----
  function incoterms(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts);
    var c = themeColors(isDark);
    var rawTerm = String((opts && (opts.term || opts.incoterm)) || 'CIF').toUpperCase();
    var RULES = {
      EXW: { risk: 0, cost: 0, mode: 'Mọi phương thức', desc: 'Người mua chịu mọi chi phí & rủi ro ngay tại kho người bán.' },
      FCA: { risk: 1, cost: 1, mode: 'Mọi phương thức', desc: 'Người bán giao hàng cho người chuyên chở & làm thủ tục xuất khẩu.' },
      FOB: { risk: 3, cost: 3, mode: 'Đường biển', desc: 'Rủi ro & chi phí chuyển giao ngay khi hàng xếp lên boong tàu tại cảng đi.' },
      CIF: { risk: 3, cost: 5, mode: 'Đường biển', desc: 'Rủi ro chuyển tại cảng đi (như FOB), nhưng người bán trả cước tàu & bảo hiểm tới cảng đến!' },
      DAP: { risk: 6, cost: 6, mode: 'Mọi phương thức', desc: 'Người bán giao tại điểm đến (chưa dỡ hàng & chưa đóng thuế nhập khẩu).' },
      DDP: { risk: 7, cost: 7, mode: 'Mọi phương thức', desc: 'Người bán chịu toàn bộ chi phí, rủi ro & thuế nhập khẩu giao tận kho mua.' },
    };
    var term = RULES[rawTerm] ? rawTerm : 'CIF';
    var rule = RULES[term];
    var title = (opts && opts.title) || ('Chuỗi Giao nhận Quốc tế · Incoterms 2020 (' + term + ')');

    var stages = ['Kho Bán', 'Nội địa Xuất', 'HQ Xuất', 'Cảng Đi', 'Tàu/Bay QT', 'Cảng Đến', 'HQ Nhập', 'Kho Mua'];
    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.4', 'font-weight': '800' }, wordSafeTrunc(title, 38, false)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: c.accent, 'font-size': '10', 'font-weight': '800' }, rule.mode));

    var startX = 24, totalW = 492, stepW = totalW / stages.length;
    var nodeY = 74;
    svg.appendChild(makeEl('line', { x1: startX + stepW / 2, y1: nodeY, x2: startX + totalW - stepW / 2, y2: nodeY, stroke: c.border, 'stroke-width': '3' }));

    stages.forEach(function (st, i) {
      var cx = startX + (i + 0.5) * stepW;
      var sellerOwned = i <= rule.cost;
      svg.appendChild(makeEl('circle', { cx: cx.toFixed(1), cy: nodeY, r: '10', fill: sellerOwned ? '#2563EB' : '#059669', stroke: c.bg, 'stroke-width': '2' }));
      svg.appendChild(makeEl('text', { x: cx.toFixed(1), y: nodeY + 3.5, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '8.5', 'font-weight': '800' }, String(i + 1)));
      svg.appendChild(makeEl('text', { x: cx.toFixed(1), y: nodeY + 25, 'text-anchor': 'middle', fill: c.ink, 'font-size': '8.4', 'font-weight': '700' }, st));
    });

    // Cost bar (Chi phí) & Risk bar (Rủi ro)
    var costSplitX = startX + (rule.cost + 0.5) * stepW;
    var riskSplitX = startX + (rule.risk + 0.5) * stepW;

    function drawSplitBar(y, label, splitX, sellerCol, buyerCol) {
      svg.appendChild(makeEl('text', { x: startX, y: y - 6, fill: c.ink, 'font-size': '9.6', 'font-weight': '800' }, label));
      var wS = Math.max(6, splitX - startX);
      var wB = Math.max(6, startX + totalW - splitX);
      var rS = makeEl('rect', { x: startX, y: y, width: '0', height: 22, rx: 5, fill: sellerCol });
      var rB = makeEl('rect', { x: splitX.toFixed(1), y: y, width: '0', height: 22, rx: 5, fill: buyerCol });
      svg.appendChild(rS); svg.appendChild(rB);
      if (wS > 68) svg.appendChild(makeEl('text', { x: (startX + wS / 2).toFixed(1), y: y + 14.5, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '9', 'font-weight': '800' }, 'NGƯỜI BÁN'));
      if (wB > 68) svg.appendChild(makeEl('text', { x: (splitX + wB / 2).toFixed(1), y: y + 14.5, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '9', 'font-weight': '800' }, 'NGƯỜI MUA'));
      // Transfer marker line
      svg.appendChild(makeEl('line', { x1: splitX.toFixed(1), y1: y - 4, x2: splitX.toFixed(1), y2: y + 26, stroke: '#EF4444', 'stroke-width': '2.2' }));
      return { rS: rS, rB: rB, wS: wS, wB: wB };
    }

    var costBar = drawSplitBar(136, 'TRÁCH NHIỆM CHI PHÍ (COST)', costSplitX, '#2563EB', '#059669');
    var riskBar = drawSplitBar(194, 'CHUYỂN GIAO RỦI RO (RISK)', riskSplitX, '#D97706', '#0D9488');

    // Callout summary box
    svg.appendChild(makeEl('rect', { x: 16, y: 244, width: vbW - 32, height: 50, rx: 8, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));
    svg.appendChild(makeEl('text', { x: 28, y: 263, fill: c.accent, 'font-size': '10.2', 'font-weight': '900' },
      'Điều kiện ' + term + ' · Rủi ro: ' + stages[rule.risk] + '  |  Chi phí: ' + stages[rule.cost]));
    svg.appendChild(makeEl('text', { x: 28, y: 281, fill: c.muted, 'font-size': '9.4', 'font-weight': '600' }, rule.desc));

    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var g1 = clamp((cl + 0.15) / 0.55, 0.2, 1);
      var g2 = clamp((cl - 0.05) / 0.65, 0.2, 1);
      costBar.rS.setAttribute('width', (costBar.wS * g1).toFixed(1));
      costBar.rB.setAttribute('width', (costBar.wB * g1).toFixed(1));
      riskBar.rS.setAttribute('width', (riskBar.wS * g2).toFixed(1));
      riskBar.rB.setAttribute('width', (riskBar.wB * g2).toFixed(1));
    }
    setProgress(0.92);
    return { setProgress: setProgress, update: setProgress, rule: rule };
  }

  // ---- 6. Microeconomics Supply & Demand Equilibrium (with Price Ceiling / Price Floor) ----
  function supplyDemand(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var isDark = detectDark(opts);
    var c = themeColors(isDark);
    var title = opts.title || 'Đồ Thị Cung – Cầu & Điểm Cân Bằng Thị Trường';
    var demandLbl = opts.demandLabel || 'D (Cầu)';
    var supplyLbl = opts.supplyLabel || 'S (Cung)';
    var eqLbl = opts.eqLabel || opts.equilibriumLabel || 'E (Q*, P*)';
    var pStarLbl = opts.pStarLabel || 'P*';
    var qStarLbl = opts.qStarLabel || 'Q*';

    var hasCeiling = Boolean(opts.priceCeiling || opts.ceiling || opts.mode === 'ceiling' || opts.pMaxLabel);
    var hasFloor = !hasCeiling && Boolean(opts.priceFloor || opts.floor || opts.mode === 'floor' || opts.pMinLabel);

    var vbW = 560, vbH = 320;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 18, y: 24, fill: c.ink, 'font-size': '11.6', 'font-weight': '800' }, wordSafeTrunc(title, 58, false)));

    var ox = 86, oy = 268, topY = 48, rightX = 486;
    // Axes P (vertical) and Q (horizontal)
    svg.appendChild(makeEl('line', { x1: ox, y1: oy, x2: ox, y2: topY, stroke: c.ink, 'stroke-width': '2' }));
    svg.appendChild(makeEl('polygon', { points: ox + ',' + (topY - 7) + ' ' + (ox - 4.5) + ',' + (topY + 3) + ' ' + (ox + 4.5) + ',' + (topY + 3), fill: c.ink }));
    svg.appendChild(makeEl('text', { x: ox - 14, y: topY + 6, 'text-anchor': 'end', fill: c.ink, 'font-size': '12', 'font-weight': '800' }, opts.yLabel || 'P'));

    svg.appendChild(makeEl('line', { x1: ox, y1: oy, x2: rightX, y2: oy, stroke: c.ink, 'stroke-width': '2' }));
    svg.appendChild(makeEl('polygon', { points: (rightX + 7) + ',' + oy + ' ' + (rightX - 3) + ',' + (oy - 4.5) + ' ' + (rightX - 3) + ',' + (oy + 4.5), fill: c.ink }));
    svg.appendChild(makeEl('text', { x: rightX + 12, y: oy + 4, fill: c.ink, 'font-size': '12', 'font-weight': '800' }, opts.xLabel || 'Q'));

    // Linear curves: Demand (x1=124,y1=66) -> (x2=436,y2=246); Supply (x1=124,y1=246) -> (x2=436,y2=66)
    // Exact intersection E: eqX = 280, eqY = 156
    var x0 = 124, x1 = 436, yHi = 66, yLo = 246;
    var eqX = 280, eqY = 156;
    var dCol = isDark ? '#38BDF8' : '#0284C7';
    var sCol = isDark ? '#34D399' : '#059669';

    var dLine = makeEl('line', { x1: x0, y1: yHi, x2: x1, y2: yLo, stroke: dCol, 'stroke-width': '3.2', 'stroke-linecap': 'round' });
    var sLine = makeEl('line', { x1: x0, y1: yLo, x2: x1, y2: yHi, stroke: sCol, 'stroke-width': '3.2', 'stroke-linecap': 'round' });
    var curveLen = Math.hypot(x1 - x0, yLo - yHi);
    dLine.setAttribute('stroke-dasharray', curveLen.toFixed(1));
    sLine.setAttribute('stroke-dasharray', curveLen.toFixed(1));
    svg.appendChild(dLine);
    svg.appendChild(sLine);

    var dLblEl = makeEl('text', { x: x1 + 8, y: yLo + 4, fill: dCol, 'font-size': '11.5', 'font-weight': '800' }, demandLbl);
    var sLblEl = makeEl('text', { x: x1 + 8, y: yHi + 4, fill: sCol, 'font-size': '11.5', 'font-weight': '800' }, supplyLbl);
    svg.appendChild(dLblEl);
    svg.appendChild(sLblEl);

    // Equilibrium dashed projections + E pill
    var eqGroup = makeEl('g', { opacity: '1' });
    eqGroup.appendChild(makeEl('line', { x1: ox, y1: eqY, x2: eqX, y2: eqY, stroke: c.muted, 'stroke-width': '1.4', 'stroke-dasharray': '5 4' }));
    eqGroup.appendChild(makeEl('line', { x1: eqX, y1: eqY, x2: eqX, y2: oy, stroke: c.muted, 'stroke-width': '1.4', 'stroke-dasharray': '5 4' }));
    eqGroup.appendChild(makeEl('text', { x: ox - 10, y: eqY + 4, 'text-anchor': 'end', fill: c.ink, 'font-size': '11.2', 'font-weight': '800' }, pStarLbl));
    eqGroup.appendChild(makeEl('text', { x: eqX, y: oy + 18, 'text-anchor': 'middle', fill: c.ink, 'font-size': '11.2', 'font-weight': '800' }, qStarLbl));
    eqGroup.appendChild(makeEl('circle', { cx: eqX, cy: eqY, r: '5.5', fill: c.ink, stroke: c.bg, 'stroke-width': '2' }));
    var eqBoxW = Math.max(74, eqLbl.length * 6.8 + 16);
    eqGroup.appendChild(makeEl('rect', { x: eqX + 12, y: eqY - 22, width: eqBoxW.toFixed(1), height: 22, rx: 6, fill: c.panel, stroke: c.border, 'stroke-width': '1.2' }));
    eqGroup.appendChild(makeEl('text', { x: (eqX + 12 + eqBoxW / 2).toFixed(1), y: eqY - 7, 'text-anchor': 'middle', fill: c.ink, 'font-size': '10.4', 'font-weight': '800' }, eqLbl));
    svg.appendChild(eqGroup);

    // Optional Price Ceiling (P_max < P*) or Price Floor (P_min > P*)
    var policyGroup = null;
    if (hasCeiling || hasFloor) {
      policyGroup = makeEl('g', { opacity: '1' });
      var polObj = (typeof opts.priceCeiling === 'object' && opts.priceCeiling) || (typeof opts.priceFloor === 'object' && opts.priceFloor) || {};
      var polY = hasCeiling ? 212 : 100;
      var fracFromMid = Math.abs(polY - eqY) / (eqY - yHi); // 56 / 90
      var dx = fracFromMid * (eqX - x0);
      var qLeftX = eqX - dx;
      var qRightX = eqX + dx;
      var polCol = hasCeiling ? '#D97706' : '#DC2626';
      var polPriceLbl = polObj.label || opts.pMaxLabel || opts.pMinLabel || (hasCeiling ? 'P_max' : 'P_min');
      var gapBadgeLbl = polObj.shortageLabel || polObj.surplusLabel || polObj.gapLabel || (hasCeiling ? 'THIẾU HỤT (Qd > Qs)' : 'DƯ THỪA (Qs > Qd)');

      // Shaded shortage/surplus zone
      policyGroup.appendChild(makeEl('rect', {
        x: qLeftX.toFixed(1),
        y: (hasCeiling ? polY : eqY).toFixed(1),
        width: (qRightX - qLeftX).toFixed(1),
        height: (hasCeiling ? (oy - polY) : (eqY - polY)).toFixed(1),
        fill: polCol,
        opacity: isDark ? '0.18' : '0.13',
      }));
      policyGroup.appendChild(makeEl('line', { x1: ox, y1: polY, x2: x1 + 14, y2: polY, stroke: polCol, 'stroke-width': '2.4', 'stroke-dasharray': '7 5' }));
      policyGroup.appendChild(makeEl('text', { x: ox - 10, y: polY + 4, 'text-anchor': 'end', fill: polCol, 'font-size': '10.8', 'font-weight': '800' }, polPriceLbl));

      policyGroup.appendChild(makeEl('line', { x1: qLeftX.toFixed(1), y1: polY, x2: qLeftX.toFixed(1), y2: oy, stroke: polCol, 'stroke-width': '1.4', 'stroke-dasharray': '4 3' }));
      policyGroup.appendChild(makeEl('line', { x1: qRightX.toFixed(1), y1: polY, x2: qRightX.toFixed(1), y2: oy, stroke: polCol, 'stroke-width': '1.4', 'stroke-dasharray': '4 3' }));
      policyGroup.appendChild(makeEl('circle', { cx: qLeftX.toFixed(1), cy: polY, r: '4.5', fill: polCol }));
      policyGroup.appendChild(makeEl('circle', { cx: qRightX.toFixed(1), cy: polY, r: '4.5', fill: polCol }));

      policyGroup.appendChild(makeEl('text', { x: qLeftX.toFixed(1), y: oy + 18, 'text-anchor': 'middle', fill: polCol, 'font-size': '10.5', 'font-weight': '800' }, hasCeiling ? 'Qs' : 'Qd'));
      policyGroup.appendChild(makeEl('text', { x: qRightX.toFixed(1), y: oy + 18, 'text-anchor': 'middle', fill: polCol, 'font-size': '10.5', 'font-weight': '800' }, hasCeiling ? 'Qd' : 'Qs'));

      var badgeW = Math.min(qRightX - qLeftX - 10, Math.max(118, gapBadgeLbl.length * 6.4 + 18));
      var badgeY = hasCeiling ? polY + 17 : polY - 26;
      policyGroup.appendChild(makeEl('rect', { x: (eqX - badgeW / 2).toFixed(1), y: badgeY, width: badgeW.toFixed(1), height: 22, rx: 5, fill: polCol }));
      policyGroup.appendChild(makeEl('text', { x: eqX, y: badgeY + 14.5, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '9.8', 'font-weight': '900' }, gapBadgeLbl));
      svg.appendChild(policyGroup);
    }

    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var drawD = clamp(cl / 0.32, 0, 1);
      var drawS = clamp((cl - 0.14) / 0.32, 0, 1);
      dLine.setAttribute('stroke-dashoffset', (curveLen * (1 - drawD)).toFixed(1));
      sLine.setAttribute('stroke-dashoffset', (curveLen * (1 - drawS)).toFixed(1));
      dLblEl.setAttribute('opacity', clamp((cl - 0.24) / 0.16, 0, 1).toFixed(2));
      sLblEl.setAttribute('opacity', clamp((cl - 0.36) / 0.16, 0, 1).toFixed(2));
      eqGroup.setAttribute('opacity', clamp((cl - 0.42) / 0.2, 0, 1).toFixed(2));
      if (policyGroup) {
        policyGroup.setAttribute('opacity', clamp((cl - 0.58) / 0.22, 0, 1).toFixed(2));
      }
    }
    setProgress(0.92);
    return { setProgress: setProgress, update: setProgress };
  }

  global.FinanceViz = {
    candlestick: candlestick,
    sankey: sankey,
    tAccountLedger: tAccountLedger,
    npvCashflow: npvCashflow,
    incoterms: incoterms,
    supplyDemand: supplyDemand,
    marketEquilibrium: supplyDemand,
    computeNpvIrr: computeNpvIrr,
  };
})(typeof window !== 'undefined' ? window : globalThis);
