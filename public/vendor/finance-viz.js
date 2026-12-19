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
    if (opts && typeof opts.dark === 'boolean') return opts.dark;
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
    if (!Array.isArray(cashflows) || !cashflows.length) {
      throw new RangeError('Cần cung cấp dòng tiền cho từng kỳ, kể cả kỳ 0.');
    }
    var cfs = Array.from(cashflows).map(function (x) {
      if ((typeof x !== 'number' && (typeof x !== 'string' || !x.trim())) || !Number.isFinite(Number(x))) {
        throw new RangeError('Dòng tiền từng kỳ phải là số hữu hạn.');
      }
      return Number(x);
    });
    var r = (ratePct === undefined || ratePct === null ? 10 : Number(ratePct)) / 100;
    if (!Number.isFinite(r) || r <= -1 || (ratePct != null && typeof ratePct !== 'number' && typeof ratePct !== 'string') || (typeof ratePct === 'string' && !ratePct.trim())) {
      throw new RangeError('Tỷ lệ chiết khấu phải là số hữu hạn lớn hơn -100%.');
    }
    var pvs = cfs.map(function (cf, t) { return cf === 0 ? 0 : cf / Math.pow(1 + r, t); });
    var npv = pvs.reduce(function (sum, pv) { return sum + pv; }, 0);
    if (!Number.isFinite(npv)) throw new RangeError('Giá trị chiết khấu vượt phạm vi biểu diễn.');

    // One sign change gives one root on r > -1. Alternating cash flows
    // require a separate analysis and must not be shown as a single IRR.
    var irrPct = null;
    var nonzero = cfs.filter(function (cf) { return cf !== 0; });
    var signChanges = nonzero.slice(1).filter(function (cf, i) { return Math.sign(cf) !== Math.sign(nonzero[i]); }).length;
    var irrStatus = signChanges > 1 ? 'non-conventional' : signChanges === 0 ? 'no-unique-root' : 'out-of-range';
    if (signChanges === 1) {
      var first = cfs.findIndex(function (cf) { return cf !== 0; });
      var last = cfs.length - 1;
      while (cfs[last] === 0) last--;
      var magnitude = cfs.reduce(function (max, cf) { return Math.max(max, Math.abs(cf)); }, 0);
      var scaled = cfs.slice(first, last + 1).map(function (cf) { return cf / magnitude; });
      function valueForSign(logFactor) {
        var factor = Math.exp(-Math.abs(logFactor));
        var value = 0;
        // Evaluate a polynomial with a factor <= 1 so negative rates near
        // -100% cannot overflow while determining the sign of NPV.
        if (logFactor < 0) {
          for (var t = 0; t < scaled.length; t++) value = value * factor + scaled[t];
        } else {
          for (var i = scaled.length - 1; i >= 0; i--) value = value * factor + scaled[i];
        }
        return value;
      }
      var lo = -36, hi = 36;
      var signAtLow = Math.sign(valueForSign(lo)), signAtHigh = Math.sign(valueForSign(hi));
      if (!signAtLow) hi = lo;
      else if (!signAtHigh) lo = hi;
      if (lo === hi || signAtLow !== signAtHigh) {
        for (var iter = 0; iter < 90; iter++) {
          var mid = (lo + hi) / 2;
          var signAtMid = Math.sign(valueForSign(mid));
          if (!signAtMid) { lo = hi = mid; break; }
          if (signAtLow === signAtMid) lo = mid;
          else hi = mid;
        }
        irrPct = Number((Math.expm1((lo + hi) / 2) * 100).toFixed(2));
        irrStatus = 'unique';
      }
    }

    // Retain the interpolated value for callers that assume uniform cash flow.
    // The chart uses the first observed period with nonnegative cumulative cash flow.
    var cum = 0, payback = null, paybackPeriod = null;
    for (var i = 0; i < cfs.length; i++) {
      var prev = cum;
      cum += cfs[i];
      if (cfs[0] < 0 && i > 0 && prev < 0 && cum >= 0 && cfs[i] > 0) {
        paybackPeriod = i;
        payback = Math.round(((i - 1) + Math.abs(prev) / cfs[i]) * 100) / 100;
        break;
      }
    }
    return {
      npv: Number(npv.toFixed(2)) || 0,
      irrPct: irrPct,
      irrStatus: irrStatus,
      paybackYears: payback,
      paybackPeriod: paybackPeriod,
      pvs: pvs.map(function (v) { return Number(v.toFixed(2)); }),
      cashflows: cfs,
      ratePct: r * 100,
    };
  }

  // ---- 1. OHLC Japanese Candlestick + Moving Average (MA) ----
  function candlestick(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isCinemaNpv = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var SMnpv = typeof window !== 'undefined' && window.SimMotion ? window.SimMotion : null;
    var isHeadlessNpv = SMnpv ? SMnpv.isHeadlessCapture() : true;
    var isDark = detectDark(opts);
    var c = themeColors(isDark);
    opts = opts || {};
    var title = opts.title || ('Biểu đồ nến OHLC' + (opts.symbol ? ' · ' + opts.symbol : ''));
    function invalid(detail) {
      var message = 'FinanceViz.candlestick: ' + detail;
      host.textContent = message;
      (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(message);
      throw new RangeError(message);
    }
    if (!Array.isArray(opts.candles) || !opts.candles.length) invalid('Cần ít nhất một phiên OHLC từ học liệu.');
    function sourceNumber(value, name) {
      if ((typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) || !Number.isFinite(Number(value))) {
        invalid(name + ' phải là số hữu hạn.');
      }
      return Number(value);
    }
    var maPeriod = opts.maPeriod == null ? null : sourceNumber(opts.maPeriod, 'Chu kỳ MA');
    if (maPeriod !== null && (!Number.isSafeInteger(maPeriod) || maPeriod < 1)) invalid('Chu kỳ MA phải là số nguyên dương.');
    var candles = Array.from(opts.candles, function (row, i) {
      var session = 'Phiên ' + (i + 1);
      if (!row || typeof row !== 'object') invalid(session + ' thiếu dữ liệu OHLC.');
      function price(key, alias) {
        return sourceNumber(row[key] === undefined ? row[alias] : row[key], session + ' (' + key + ')');
      }
      var o = price('o','open'), h = price('h','high'), l = price('l','low'), cl = price('c','close');
      if (h < Math.max(o,cl) || l > Math.min(o,cl)) invalid(session + ' có giá cao/thấp mâu thuẫn với giá mở/đóng.');
      return {t:String(row.t ?? row.label ?? row.date ?? session), o:o, h:h, l:l, c:cl};
    });
    var minP = Infinity, maxP = -Infinity;
    candles.forEach(function (d) { minP = Math.min(minP, d.l); maxP = Math.max(maxP, d.h); });
    var pad = (maxP - minP) * 0.14 || Math.abs(maxP) * 0.05 || 1;
    minP -= pad; maxP += pad;
    if (!(maxP > minP) || !Number.isFinite(maxP - minP)) invalid('Khoảng giá vượt phạm vi vẽ.');
    function draw(portrait) {
      var vbW = portrait ? 400 : 540, vbH = portrait ? 480 : 310;
      var headingSize = portrait ? 16 : 12;
      var measure = document.createElement('canvas').getContext('2d');
      measure.font = '800 ' + headingSize + 'px sans-serif';
      var lines = [''];
      String(title).split(/\s+/).forEach(function (word) {
        var pos = lines.length - 1;
        var next = lines[pos] ? lines[pos] + ' ' + word : word;
        if (lines[pos] && measure.measureText(next).width > vbW - 40) lines.push(word);
        else lines[pos] = next;
      });
      var headingBottom = 20 + (lines.length - 1) * (headingSize + 4);
      vbH += headingBottom - 20;
      var padL = portrait ? 57 : 50, padR = 20, padT = headingBottom + (portrait ? 52 : 36), padB = portrait ? 98 : 46;
      var plotW = vbW - padL - padR, plotH = vbH - padT - padB;
      function py(val) { return padT + plotH - ((val - minP) / (maxP - minP)) * plotH; }
      function px(i) { return padL + ((i + 0.5) / candles.length) * plotW; }

      host.innerHTML = '';
      var svg = makeEl('svg', {
        viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
        style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
      });

      if (maPeriod !== null) svg.setAttribute('data-ma-period', String(maPeriod));
      if (portrait) {
        svg.setAttribute('data-studio-portrait-layout', '1');
        svg.style.height = 'auto';
      }
      var last = candles[candles.length - 1];
      var first = candles[0];
      var pctChg = first.o > 0 ? ((last.c - first.o) / first.o) * 100 : null;
      var changeLabel = Number.isFinite(pctChg) ? ' (' + (pctChg >= 0 ? '+' : '') + pctChg.toFixed(1) + '%)' : '';
      lines.forEach(function (line,i) {
        var label = makeEl('text', {x:16, y:20+i*(headingSize+4), fill:c.ink, 'font-size':headingSize, 'font-weight':800}, line);
        if (measure.measureText(line).width > vbW - 36) {
          label.setAttribute('textLength', String(vbW-36));
          label.setAttribute('lengthAdjust','spacingAndGlyphs');
        }
        svg.appendChild(label);
      });
      svg.appendChild(makeEl('text', { x: vbW - 16, y: headingBottom + (portrait ? 24 : 16), 'text-anchor': 'end', fill: !Number.isFinite(pctChg) ? c.ink : pctChg >= 0 ? c.up : c.down, 'font-size': portrait ? 14 : 11, 'font-weight': '800' },
        'Đóng cửa: ' + last.c + changeLabel));

      for (var g = 0; g <= 4; g++) {
        var pv = minP + ((maxP - minP) / 4) * g;
        var gy = py(pv);
        svg.appendChild(makeEl('line', { x1: padL, y1: gy.toFixed(1), x2: vbW - padR, y2: gy.toFixed(1), stroke: c.grid, 'stroke-width': '1' }));
        svg.appendChild(makeEl('text', { x: padL - 6, y: (gy + 3).toFixed(1), 'text-anchor': 'end', fill: c.muted, 'font-size': portrait ? 13 : 9, 'font-weight': '700' }, String(Number(pv.toPrecision(12)))));
      }

      var bodyW = Math.min((plotW / candles.length) * 0.54, 28);
      var candleEls = [];
      candles.forEach(function (d, i) {
        var x = px(i);
        var up = d.c >= d.o;
        var col = up ? c.up : c.down;
        var grp = makeEl('g', { opacity: '1', 'data-ohlc-session':d.t, 'data-ohlc-prices':JSON.stringify([d.o,d.h,d.l,d.c]) });
        grp.appendChild(makeEl('title', null, d.t + ' · O ' + d.o + ' · H ' + d.h + ' · L ' + d.l + ' · C ' + d.c));
        grp.appendChild(makeEl('line', { x1: x.toFixed(1), y1: py(d.h).toFixed(1), x2: x.toFixed(1), y2: py(d.l).toFixed(1), stroke: col, 'stroke-width': '2' }));
        var topY = py(Math.max(d.o, d.c));
        var botY = py(Math.min(d.o, d.c));
        if (d.o === d.c) {
          grp.appendChild(makeEl('line', {x1:x-bodyW/2, x2:x+bodyW/2, y1:topY, y2:topY, stroke:col, 'stroke-width':1.5}));
        } else grp.appendChild(makeEl('rect', {
          x: (x - bodyW / 2).toFixed(1), y: topY.toFixed(1),
          width: bodyW.toFixed(1), height: botY - topY,
          rx: 2, fill: col,
        }));
        svg.appendChild(grp);
        candleEls.push({ el: grp, idx: i });
        if (i % Math.ceil(candles.length / 12) === 0) {
          svg.appendChild(makeEl('text', { x: x.toFixed(1), y: vbH - padB + (portrait ? 20 : 15), 'text-anchor': 'middle', fill: c.muted, 'font-size': portrait ? 13 : 8.8, 'font-weight': '700' }, d.t));
        }
      });

      var maPath = null, maLen = 0;
      if (maPeriod !== null && maPeriod <= candles.length) {
        var points = [];
        var sum = 0;
        // Work in scaled units so a window of large prices cannot overflow.
        var scale = Math.max(Math.abs(minP), Math.abs(maxP));
        for (var m = 0; m < candles.length; m++) {
          if (m >= maPeriod) sum -= candles[m - maPeriod].c / scale;
          sum += candles[m].c / scale;
          if (m + 1 >= maPeriod) points.push([px(m), py((sum / maPeriod) * scale)]);
        }
        if (points.length === 1) {
          svg.appendChild(makeEl('circle', {cx:points[0][0], cy:points[0][1], r:2.5, fill:c.gold}));
        } else {
          var line = points.map(function (pt, i) { return (i ? 'L' : 'M') + pt[0].toFixed(2) + ' ' + pt[1].toFixed(2); });
          maPath = makeEl('path', {d:line.join(' '), fill:'none', stroke:c.gold, 'stroke-width':2.4, 'stroke-linecap':'round', 'stroke-linejoin':'round'});
          svg.appendChild(maPath);
        }
      }

      // Legend
      svg.appendChild(makeEl('rect', { x: 16, y: vbH - (portrait ? 48 : 16), width: 10, height: 10, rx: 2, fill: c.up }));
      svg.appendChild(makeEl('text', { x: 30, y: vbH - (portrait ? 39 : 7.5), fill: c.muted, 'font-size': portrait ? 13 : 9.2, 'font-weight': '700' }, 'Nến tăng (C ≥ O)'));
      svg.appendChild(makeEl('rect', { x: portrait ? 200 : 138, y: vbH - (portrait ? 48 : 16), width: 10, height: 10, rx: 2, fill: c.down }));
      svg.appendChild(makeEl('text', { x: portrait ? 214 : 152, y: vbH - (portrait ? 39 : 7.5), fill: c.muted, 'font-size': portrait ? 13 : 9.2, 'font-weight': '700' }, 'Nến giảm (C < O)'));
      if (maPeriod !== null) {
        var maText = 'MA(' + maPeriod + ')' + (candles.length < maPeriod ? ' · chưa đủ phiên' : ' · giá đóng cửa');
        svg.appendChild(makeEl('text', {x:portrait ? 16 : 264, y:vbH-(portrait ? 14 : 7.5), fill:c.gold, 'font-size':portrait ? 13 : 9.2, 'font-weight':700}, maText));
      }
      host.appendChild(svg);
      if (maPath) {
        maLen = maPath.getTotalLength();
        maPath.setAttribute('stroke-dasharray', String(maLen));
      }

      return function paint(p) {
        var cl = clamp(Number(p) || 0, 0, 1);
        var n = Math.max(1, candleEls.length);
        candleEls.forEach(function (it) {
          var st = (it.idx / n) * 0.58;
          var loc = clamp((cl + 0.12 - st) / 0.18, 0.15, 1);
          it.el.setAttribute('opacity', loc.toFixed(2));
        });
        var mLoc = clamp((cl - 0.12) / 0.65, 0.05, 1);
        if (maPath) maPath.setAttribute('stroke-dashoffset', (maLen * (1 - mLoc)).toFixed(1));
      };
    }
    var mode, paint;
    function setProgress(p) {
      var bounds = host.getBoundingClientRect();
      var portrait = global.innerHeight > global.innerWidth &&
        (bounds.width > 0.64 * global.innerWidth || bounds.height > bounds.width * 1.08);
      if (!paint || mode !== portrait) {
        mode = portrait;
        paint = draw(mode);
      }
      paint(p);
    }
    setProgress(0.9);
    return { setProgress: setProgress, update: setProgress };
  }

  // Two-column Sankey. Each row is a transfer; totals sum the observed transfers.
  function sankey(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var isCinemaSk = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var SMsk = typeof window !== 'undefined' && window.SimMotion ? window.SimMotion : null;
    var isHeadlessSk = SMsk ? SMsk.isHeadlessCapture() : true;
    var lastSkP = 0.9;
    var curDarkSk = detectDark(opts);
    var c = themeColors(curDarkSk);
    function invalid(detail) {
      var message = 'FinanceViz.sankey: ' + detail;
      host.textContent = message;
      (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(message);
      throw new RangeError(message);
    }
    var rows = opts.flows ?? opts.links ?? opts.edges ?? opts.items ?? opts.data;
    if (!Array.isArray(rows) || !rows.length) invalid('Cần các luồng từ học liệu.');
    var unit = String(opts.unit ?? '').trim();
    var hasNamedSource = rows.some(function (r) { return r && (r.from != null || r.source != null); });
    var flows = Array.from(rows, function (row, index) {
      if (!row || typeof row !== 'object') invalid('Thiếu dữ liệu ở luồng ' + (index + 1) + '.');
      var from = row.from ?? row.source ?? opts.sourceName ?? (hasNamedSource ? '' : 'Tổng nguồn');
      var to = row.to ?? row.target ?? row.label ?? row.name;
      if (typeof from !== 'string' || !from.trim() || typeof to !== 'string' || !to.trim()) invalid('Luồng ' + (index + 1) + ' thiếu tên nguồn hoặc đích.');
      var raw = row.value;
      if (typeof raw === 'string' && /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(raw.trim())) raw = Number(raw.trim().replace(',','.'));
      if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) invalid('Giá trị luồng ' + (index + 1) + ' phải là số hữu hạn không âm.');
      return {from:from.trim(), to:to.trim(), value:raw, color:row.color};
    });
    var rowUnits = new Set(rows.map(function (r) {return r.unit == null ? '' : String(r.unit).trim();}));
    var missingRowUnit = rowUnits.delete('');
    if (!unit && rowUnits.size && missingRowUnit) invalid('Cần xác định đơn vị của tất cả các luồng trước khi cộng.');
    if (rowUnits.size > 1 || (rowUnits.size && unit && !rowUnits.has(unit))) invalid('Các luồng phải cùng đơn vị trước khi cộng.');
    if (!unit && rowUnits.size) unit = rowUnits.values().next().value;
    var total = flows.reduce(function (sum, f) {return sum + f.value;}, 0);
    if (!Number.isFinite(total)) invalid('Tổng giá trị vượt phạm vi biểu diễn.');
    function display(value) {
      return String(Number(value.toPrecision(15))).replace('.',',');
    }
    function amount(value) { return display(value) + (unit ? ' ' + unit : ''); }
    function amountAndShare(value) {
      if (total === 0) return amount(value);
      return amount(value) + ' (' + display(Number((value / total * 100).toPrecision(5))) + '%)';
    }
    var palette = ['#0284C7','#059669','#D97706','#7C3AED','#DC2626','#64748B'];
    var brush = document.createElement('canvas').getContext('2d');
    function wrap(text, width, size) {
      brush.font = '700 ' + size + 'px system-ui';
      var lines = [''];
      String(text).split(/\s+/).forEach(function (word) {
        var i = lines.length - 1, next = lines[i] ? lines[i] + ' ' + word : word;
        if (lines[i] && brush.measureText(next).width > width) lines.push(word);
        else lines[i] = next;
      });
      return lines;
    }
    function draw(portrait) {
      var w = portrait ? 400 : 560, font = portrait ? 14 : 12, step = font + 4;
      var x0 = w * .28, x1 = w * .61, nodeW = 9, pad = 12;
      var svg = makeEl('svg', {width:'100%',height:'100%',role:'img','data-sankey-unit':unit,
        'aria-label':opts.title || 'Sơ đồ phân bổ', style:'display:block;border-radius:12px;background:'+(isCinemaSk?'transparent':c.bg)+';font-family:system-ui,sans-serif'});
      function label(parent,x,y,lines,width,size,color,right) {
        brush.font = '700 ' + size + 'px system-ui';
        lines.forEach(function (line,i) {
          var text = makeEl('text', {x:x,y:y+i*(size+4),'text-anchor':right?'end':'start',fill:color,'font-size':size,'font-weight':700},line);
          if (brush.measureText(line).width > width) {
            text.setAttribute('textLength',width); text.setAttribute('lengthAdjust','spacingAndGlyphs');
          }
          parent.appendChild(text);
        });
      }
      var heading = wrap(opts.title || 'Sơ đồ phân bổ',w-2*pad,font+3);
      label(svg,pad,24,heading,w-2*pad,font+3,c.ink,false);
      var totalLabel = 'Tổng các luồng: ' + amount(total) + (total===0 ? ' · chưa xác định tỷ trọng' : '');
      var totalLines = wrap(totalLabel,w-2*pad,font);
      var summaryY = 24 + heading.length*(font+7);
      label(svg,pad,summaryY,totalLines,w-2*pad,font,c.accent,false);
      var top = summaryY + totalLines.length*step + 12;
      var throughput = portrait ? 208 : 135, gap = portrait ? 20 : 14;
      function side(key, labelWidth) {
        var nodes = new Map();
        flows.forEach(function (f) {
          var node = nodes.get(f[key]);
          if (!node) {
            node = {name:f[key], value:0, lines:wrap(f[key],labelWidth,font)};
            nodes.set(f[key],node);
          }
          node.value += f.value;
        });
        var height = 0;
        nodes.forEach(function (node) {
          node.amountLines = wrap(amountAndShare(node.value),labelWidth,font);
          node.textHeight = (node.lines.length + node.amountLines.length)*step;
          node.band = total ? (node.value / total)*throughput : 0;
          node.slot = Math.max(node.textHeight,node.band);
          height += node.slot + gap;
        });
        return {nodes:nodes,height:height-gap};
      }
      var leftWidth=x0-nodeW-2*pad, rightWidth=w-x1-nodeW-2*pad;
      var left = side('from',leftWidth), right = side('to',rightWidth);
      var height = Math.max(portrait ? 420 : 275, top + Math.max(left.height,right.height) + pad);
      var zeroLinks = left.nodes.size > 1 ? flows.filter(function(f) {return f.value === 0;}) : [];
      var footer = [];
      zeroLinks.forEach(function(f) {
        footer = footer.concat(wrap(f.from + ' → ' + f.to + ' · ' + amount(0),w-2*pad,font));
      });
      var fullHeight = height + (footer.length ? footer.length*step+pad : 0);
      svg.setAttribute('viewBox','0 0 '+w+' '+fullHeight);
      if (footer.length) label(svg,pad,height+font,footer,w-2*pad,font,c.muted,false);
      if (portrait) {svg.setAttribute('data-studio-portrait-layout','1');svg.style.height='auto';}
      var edges = makeEl('g'); svg.appendChild(edges);
      function place(side,x,width,isLeft) {
        var cursor = top + (height - top - pad - side.height)/2;
        side.nodes.forEach(function (node) {
          var center = cursor + node.slot/2;
          node.cursor = center - node.band/2;
          svg.appendChild(makeEl('rect',{x:isLeft?x-nodeW:x,y:node.cursor,width:nodeW,height:node.band,fill:c.accent}));
          var tx = isLeft ? x-nodeW-pad : x+nodeW+pad, ty = center-node.textHeight/2+font;
          label(svg,tx,ty,node.lines,width,font,c.ink,isLeft);
          label(svg,tx,ty+node.lines.length*step,node.amountLines,width,font,c.muted,isLeft);
          cursor += node.slot + gap;
        });
      }
      place(left,x0,leftWidth,true); place(right,x1,rightWidth,false);
      var mid = (x0+x1)/2;
      var ribbons = flows.map(function (f,i) {
        var src = left.nodes.get(f.from), dst = right.nodes.get(f.to);
        var sy = src.cursor, dy = dst.cursor, h = total ? (f.value/total)*throughput : 0;
        src.cursor += h; dst.cursor += h;
        var group = makeEl('g',{'data-flow-from':f.from,'data-flow-to':f.to,'data-flow-value':f.value});
        group.appendChild(makeEl('title',null,f.from+' → '+f.to+' · '+amountAndShare(f.value)));
        edges.appendChild(group);
        var dot = null;
        if (h > 0) {
          var col = f.color || palette[i%palette.length];
          var path = 'M '+x0+' '+sy+' C '+mid+' '+sy+' '+mid+' '+dy+' '+x1+' '+dy+
            ' L '+x1+' '+(dy+h)+' C '+mid+' '+(dy+h)+' '+mid+' '+(sy+h)+' '+x0+' '+(sy+h)+' Z';
          group.appendChild(makeEl('path',{d:path,fill:col,opacity:0.6}));
          dot = makeEl('circle',{r:Math.min(3,h/2),fill:col,'aria-hidden':'true'});
          group.appendChild(dot);
        }
        return {group:group,dot:dot,sy:sy+h/2,dy:dy+h/2};
      });
      var motionLayer = makeEl('g');
      svg.appendChild(motionLayer);
      host.replaceChildren(svg);
      return function paint(progress, clockSec) {
        var effClk = isHeadlessSk ? progress * 5.0 : (Number(clockSec) || 0);
        var actIdx = SMsk ? SMsk.resolveActiveStep(progress, Math.max(3, ribbons.length)).index : -1;
        while (motionLayer.firstChild) motionLayer.removeChild(motionLayer.firstChild);
        ribbons.forEach(function (rib,i) {
          var t = clamp(progress*1.6-i/ribbons.length*.6,0,1), u = 1-t;
          var isAct = actIdx < 0 || actIdx >= ribbons.length || i === actIdx || progress > 0.86;
          rib.group.setAttribute('opacity', (isAct ? (.45 + .55 * t) : 0.36).toFixed(2));
          if (rib.dot) {
            rib.dot.setAttribute('cx',u*u*u*x0+3*u*t*mid+t*t*t*x1);
            rib.dot.setAttribute('cy',rib.sy+(rib.dy-rib.sy)*t*t*(3-2*t));
            rib.dot.setAttribute('opacity',Math.min(1,6*t,6*u));
          }
          if (SMsk && t > 0.12 && rib.dot) {
            var col = rib.dot.getAttribute('fill') || c.accent;
            var pts = [];
            for (var si = 0; si <= 12; si++) {
              var s = si / 12, su = 1 - s;
              pts.push([su*su*su*x0 + 3*su*s*mid + s*s*s*x1, rib.sy + (rib.dy - rib.sy)*s*s*(3 - 2*s)]);
            }
            SMsk.renderStreamParticles(motionLayer, pts, effClk + i * 0.35, {
              count: isAct ? 4 : 2,
              speed: isAct ? 0.34 : 0.22,
              radius: isAct ? 3.2 : 2.1,
              color: col,
              trailSteps: 2,
              opacity: isAct ? 0.92 : 0.45,
            });
          }
        });
      };
    }
    var mode, paint;
    var skRaf = SMsk ? SMsk.createRafLoop(function (_dt, clk) { if (paint) paint(lastSkP, clk); }) : { stop: function(){}, getClock: function(){ return 0; } };
    function setProgress(p) {
      lastSkP = clamp(Number(p)||0,0,1);
      var bounds = host.getBoundingClientRect();
      var portrait = global.innerHeight > global.innerWidth && (bounds.width > .64*global.innerWidth || bounds.height > 1.08*bounds.width);
      if (!paint || mode !== portrait) {mode=portrait; paint=draw(mode);}
      paint(lastSkP, skRaf.getClock());
    }
    var skApi = {setProgress:setProgress,update:setProgress,total:total,destroy:function(){skRaf.stop();}};

    if (typeof window !== 'undefined' && !(opts && opts.__rebind) && isCinemaSk) {
      var activeSk = skApi;
      var shiftPct = 0;
      var baseFlows = flows.map(function (f) { return { from: f.from, to: f.to, value: f.value, color: f.color }; });
      function rebuildSk() {
        if (activeSk && typeof activeSk.destroy === 'function') activeSk.destroy();
        var nextFlows = baseFlows.map(function (f) { return { from: f.from, to: f.to, value: f.value, color: f.color }; });
        if (shiftPct !== 0 && nextFlows.length >= 2) {
          var delta = Math.round(nextFlows[0].value * (shiftPct / 100) * 10) / 10;
          var lastIdx = nextFlows.length - 1;
          var clampedDelta = Math.max(-(nextFlows[0].value * 0.6), Math.min(nextFlows[lastIdx].value * 0.85, delta));
          nextFlows[0].value = Math.max(0.1, Math.round((nextFlows[0].value + clampedDelta) * 10) / 10);
          nextFlows[lastIdx].value = Math.max(0.1, Math.round((nextFlows[lastIdx].value - clampedDelta) * 10) / 10);
        }
        var rebuilt = sankey(host, Object.assign({}, opts || {}, { flows: nextFlows, dark: curDarkSk, __rebind: true }));
        rebuilt.setProgress(lastSkP);
        activeSk = rebuilt;
        skApi.setProgress = rebuilt.setProgress;
        skApi.update = rebuilt.setProgress;
      }
      var skCtrl = {
        setTheme: function (surface) { curDarkSk = surface === 'dark' || surface === 'navy'; rebuildSk(); },
        setVariant: function (v) { shiftPct = v === 'stress' ? 20 : 0; rebuildSk(); },
        setParam: function (id, val) { if (id === 'shiftPct') { shiftPct = clamp(Number(val) || 0, -25, 25); rebuildSk(); } },
        resetCamera: function () { shiftPct = 0; rebuildSk(); },
        getMeta: function () {
          return {
            is3d: false,
            title: opts.title || 'Sơ đồ phân bổ dòng tiền',
            theme: curDarkSk ? 'dark' : 'light',
            activeVariant: shiftPct >= 15 ? 'stress' : 'base',
            variants: [
              { name: 'base', label: 'Kịch bản Gốc' },
              { name: 'stress', label: 'Chi phí tăng +20%' },
            ],
            controls: [
              { id: 'shiftPct', label: 'Biến động khoản mục đầu', min: -25, max: 25, step: 5, value: shiftPct, unit: '%' },
            ],
          };
        },
      };
      window.__SIM_CTRL__ = skCtrl;
      if (SMsk) SMsk.emitMeta(skCtrl);
      window.addEventListener('message', function (ev) {
        var m = ev && ev.data;
        if (!m) return;
        if (m.type === 'sim:requestMeta' && SMsk) SMsk.emitMeta(skCtrl);
        if (m.type === 'sim:setTheme' && m.theme) skCtrl.setTheme(m.theme);
        if (m.type === 'sim:setVariant' && m.variant) { skCtrl.setVariant(m.variant); if (SMsk) SMsk.emitMeta(skCtrl); }
        if (m.type === 'sim:setParam' && m.id) { skCtrl.setParam(m.id, m.value); if (SMsk) SMsk.emitMeta(skCtrl); }
      });
    }
    setProgress(.9);
    return skApi;
  }

  // ---- 3. Vietnamese Thông tư 200 T-Account Ledger with Exact ∑ Nợ === ∑ Có Lock ----
  function tAccountLedger(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isCinemaNpv = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var SMnpv = typeof window !== 'undefined' && window.SimMotion ? window.SimMotion : null;
    var isHeadlessNpv = SMnpv ? SMnpv.isHeadlessCapture() : true;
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

    var n = Math.min(4, accounts.length);
    var vbW = n >= 4 ? 640 : 580, vbH = 314;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.2', 'font-weight': '800' }, wordSafeTrunc(title, n >= 4 ? 62 : 54, false)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: balanced ? c.up : c.down, 'font-size': '10.2', 'font-weight': '800' },
      balanced ? '✓ CÂN BẰNG NỢ = CÓ' : '⚠ LỆCH ' + fmtNum(Math.abs(diff)) + unit));

    var gap = n >= 4 ? 9 : 12;
    var cardW = (vbW - 32 - gap * (n - 1)) / n;
    var cardY = 40, cardH = 208;
    var cardEls = [];
    var labelCap = n <= 2 ? 22 : n === 3 ? 17 : 15;
    var nameCap = n >= 4 ? 19 : 24;
    var descFont = n >= 4 ? '7.9' : '8.5';

    accounts.slice(0, 4).forEach(function (acc, idx) {
      var x = 16 + idx * (cardW + gap);
      var g = makeEl('g', { opacity: '1' });
      g.appendChild(makeEl('rect', { x: x.toFixed(1), y: cardY, width: cardW.toFixed(1), height: cardH, rx: 9, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));
      g.appendChild(makeEl('text', { x: (x + cardW / 2).toFixed(1), y: cardY + 20, 'text-anchor': 'middle', fill: c.accent, 'font-size': n >= 4 ? '10.5' : '11', 'font-weight': '900' }, acc.code || 'TK'));
      g.appendChild(makeEl('text', { x: (x + cardW / 2).toFixed(1), y: cardY + 34, 'text-anchor': 'middle', fill: c.muted, 'font-size': n >= 4 ? '8.4' : '9.2', 'font-weight': '700' }, wordSafeTrunc(acc.name, nameCap, false)));

      // T-Account lines
      var tTop = cardY + 44, tBot = cardY + cardH - 30, midX = x + cardW / 2;
      g.appendChild(makeEl('line', { x1: (x + 8).toFixed(1), y1: tTop, x2: (x + cardW - 8).toFixed(1), y2: tTop, stroke: c.ink, 'stroke-width': '2' }));
      g.appendChild(makeEl('line', { x1: midX.toFixed(1), y1: tTop, x2: midX.toFixed(1), y2: tBot, stroke: c.ink, 'stroke-width': '1.8' }));
      g.appendChild(makeEl('text', { x: (x + cardW * 0.25).toFixed(1), y: tTop + 14, 'text-anchor': 'middle', fill: c.up, 'font-size': '9.6', 'font-weight': '800' }, 'NỢ'));
      g.appendChild(makeEl('text', { x: (x + cardW * 0.75).toFixed(1), y: tTop + 14, 'text-anchor': 'middle', fill: c.down, 'font-size': '9.6', 'font-weight': '800' }, 'CÓ'));

      var sumD = 0, sumC = 0;
      (acc.debits || []).slice(0, 3).forEach(function (d, j) {
        sumD += Number(d.amount) || 0;
        g.appendChild(makeEl('text', { x: (midX - 5).toFixed(1), y: (tTop + 33 + j * 30).toFixed(1), 'text-anchor': 'end', fill: c.ink, 'font-size': '10', 'font-weight': '800' }, fmtNum(d.amount)));
        g.appendChild(makeEl('text', { x: (midX - 5).toFixed(1), y: (tTop + 45 + j * 30).toFixed(1), 'text-anchor': 'end', fill: c.muted, 'font-size': descFont, 'font-weight': '600' }, wordSafeTrunc(d.label || '', labelCap, false)));
      });
      (acc.credits || []).slice(0, 3).forEach(function (cr, j) {
        sumC += Number(cr.amount) || 0;
        g.appendChild(makeEl('text', { x: (midX + 5).toFixed(1), y: (tTop + 33 + j * 30).toFixed(1), 'text-anchor': 'start', fill: c.ink, 'font-size': '10', 'font-weight': '800' }, fmtNum(cr.amount)));
        g.appendChild(makeEl('text', { x: (midX + 5).toFixed(1), y: (tTop + 45 + j * 30).toFixed(1), 'text-anchor': 'start', fill: c.muted, 'font-size': descFont, 'font-weight': '600' }, wordSafeTrunc(cr.label || '', labelCap, false)));
      });

      g.appendChild(makeEl('line', { x1: (x + 8).toFixed(1), y1: tBot, x2: (x + cardW - 8).toFixed(1), y2: tBot, stroke: c.border, 'stroke-width': '1' }));
      g.appendChild(makeEl('text', { x: (midX - 5).toFixed(1), y: tBot + 18, 'text-anchor': 'end', fill: c.up, 'font-size': '9.4', 'font-weight': '800' }, '∑ ' + fmtNum(sumD)));
      g.appendChild(makeEl('text', { x: (midX + 5).toFixed(1), y: tBot + 18, 'text-anchor': 'start', fill: c.down, 'font-size': '9.4', 'font-weight': '800' }, '∑ ' + fmtNum(sumC)));

      svg.appendChild(g);
      cardEls.push({ el: g, idx: idx });
    });

    // Global Double-Entry Verification Bar
    var barY = 262;
    var barG = makeEl('g', { opacity: '1' });
    barG.appendChild(makeEl('rect', {
      x: 16, y: barY, width: vbW - 32, height: 36, rx: 8,
      fill: balanced ? (isDark ? 'rgba(5,150,105,0.2)' : '#ECFDF5') : (isDark ? 'rgba(220,38,38,0.2)' : '#FEF2F2'),
      stroke: balanced ? c.up : c.down, 'stroke-width': '1.3',
    }));
    barG.appendChild(makeEl('text', { x: 28, y: barY + 22, fill: c.ink, 'font-size': '10.2', 'font-weight': '800' },
      'Tổng phát sinh NỢ: ' + fmtNum(totalDebit) + unit + (balanced ? '   =   ' : '   ≠   ') + 'Tổng phát sinh CÓ: ' + fmtNum(totalCredit) + unit));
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
    var isCinemaNpv = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var SMnpv = typeof window !== 'undefined' && window.SimMotion ? window.SimMotion : null;
    var isHeadlessNpv = SMnpv ? SMnpv.isHeadlessCapture() : true;
    var isDark = detectDark(opts);
    var c = themeColors(isDark);
    var rate = opts && (opts.ratePct !== undefined ? opts.ratePct : opts.rate);
    if (!opts || !Array.isArray(opts.cashflows) || opts.cashflows.length<2)
      return financeChartError(host,'Cần dòng tiền từ nguồn cho kỳ 0 và ít nhất một kỳ tiếp theo.');
    if (rate==null) return financeChartError(host,'Cần tỷ lệ chiết khấu của bài, kể cả khi tỷ lệ bằng 0%.');
    var unit = opts.unit ? ' '+String(opts.unit).trim() : '';
    var m;
    try {m=computeNpvIrr(opts.cashflows,rate);} catch(error){return financeChartError(host,error.message);}

    var title = (opts && opts.title) || 'Thẩm định Dự án · NPV & IRR';

    var bounds=host.getBoundingClientRect();
    var portrait=bounds.height>bounds.width || (!bounds.height && global.innerHeight>global.innerWidth);
    var vbW=portrait?360:540, vbH=portrait?490:310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      'data-cashflow-plot':'',viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + (isCinemaNpv ? 'transparent' : c.bg) + ';' + (isCinemaNpv ? 'border:0;' : ('border:1px solid ' + c.border + ';')) + 'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Keep the full heading on its own lines, including qualifiers at the end.
    var measure=document.createElement('canvas').getContext('2d');
    measure.font='800 12px system-ui';
    var titleWidth=vbW-32, lines=[''];
    for (var token of String(title).trim().split(/\s+/u)) {
      var last=lines.length-1,candidate=lines[last]?lines[last]+' '+token:token;
      if(measure.measureText(candidate).width<=titleWidth){lines[last]=candidate;continue;}
      if(lines[last])lines.push('');
      for(var char of token) {
        var idx=lines.length-1;
        if(lines[idx] && measure.measureText(lines[idx]+char).width>titleWidth)lines.push(char);
        else lines[idx]+=char;
      }
    }
    var extra=16*(lines.length-1)+(portrait?0:17);
    svg.setAttribute('viewBox','0 0 '+vbW+' '+(vbH+extra));
    lines.forEach((line,i)=>svg.appendChild(makeEl('text',{x:16,y:20+i*16,fill:c.ink,'font-size':12,'font-weight':800},line)));
    var plot=makeEl('g',{transform:'translate(0 '+extra+')'});
    svg.appendChild(plot);

    var criterion = m.npv > 0 ? 'NPV dương' : m.npv < 0 ? 'NPV âm' : 'NPV xấp xỉ 0';
    plot.appendChild(makeEl('text', { x: vbW - 16, y: portrait?42:22, 'data-cashflow-rate':'', 'text-anchor': 'end', fill: m.npv > 0 ? c.up : m.npv < 0 ? c.down : c.ink, 'font-size': '10.4', 'font-weight': '800' },
      criterion + ' · r = ' + Number(m.ratePct.toPrecision(8)) + '%'));

    // Top 3 KPI cards
    var kpis = [
      { label: 'Giá trị hiện tại ròng (NPV)', val: (m.npv > 0 ? '+' : '') + m.npv.toFixed(2) + unit, col: m.npv > 0 ? c.up : m.npv < 0 ? c.down : c.ink },
      { label: m.irrStatus === 'non-conventional' ? 'IRR · dòng tiền đổi dấu nhiều lần' : 'Suất sinh lời nội bộ (IRR)', val: m.irrPct !== null ? (m.irrPct.toFixed(2) + '%') : 'Chưa xác định', col: c.ink },
      { label: 'Kỳ thu hồi vốn', val: m.paybackPeriod !== null ? ('Kỳ ' + m.paybackPeriod) : m.cashflows[0] < 0 ? 'Chưa hoàn vốn' : '—', col: c.gold },
    ];
    kpis.forEach(function (k, idx) {
      var kx=portrait?16:16+idx*172, ky=portrait?52+idx*35:36;
      plot.appendChild(makeEl('rect', { x: kx, y: ky, width: portrait?vbW-32:162, height: portrait?31:50, rx: 8, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));
      plot.appendChild(makeEl('text', { x: kx + 10, y: ky+18, fill: c.muted, 'font-size': '8.8', 'font-weight': '700' }, k.label));
      plot.appendChild(makeEl('text', { x: portrait?vbW-25:kx+10, y: portrait?ky+20:ky+40, 'text-anchor':portrait?'end':'start', 'data-cashflow-result':['npv','irr','payback'][idx], fill: k.col, 'font-size': '14', 'font-weight': '900' }, k.val));
    });

    // Cashflow bar chart (x: 48..520, y: 104..268)
    var maxAbs = m.cashflows.reduce((n,v,i)=>Math.max(n,Math.abs(v),Math.abs(m.pvs[i])),0) || 1;
    var plotX = portrait?30:52, plotW = vbW-plotX-22, plotTop = portrait?180:108, plotBot = vbH-(portrait?74:46);
    var zeroY = plotTop + (plotBot - plotTop) * 0.52;
    var extent=Math.min(zeroY-plotTop,plotBot-zeroY)*.84;

    plot.appendChild(makeEl('line', { 'data-cashflow-axis':'zero', x1: plotX, y1: zeroY.toFixed(1), x2: plotX + plotW, y2: zeroY.toFixed(1), stroke: c.ink, 'stroke-width': '1.4' }));
    plot.appendChild(makeEl('text', { x: plotX - 6, y: (zeroY + 3).toFixed(1), 'text-anchor': 'end', fill: c.muted, 'font-size': '9', 'font-weight': '700' }, '0'));

    var slotW = plotW / m.cashflows.length;
    var barW = Math.min(slotW * .32,34);
    var gap = Math.min(2,slotW*.03);
    var bars = [];
    m.cashflows.forEach(function (cf, idx) {
      var cx = plotX + (idx + 0.5) * slotW;
      var pv = m.pvs[idx];
      var hCf = (Math.abs(cf)/maxAbs)*extent;
      var hPv = (Math.abs(pv)/maxAbs)*extent;
      var yCf = cf >= 0 ? zeroY - hCf : zeroY;
      var yPv = pv >= 0 ? zeroY - hPv : zeroY;

      var rCf = makeEl('rect', { x: (cx - barW - gap).toFixed(1), y: yCf.toFixed(1), width: barW.toFixed(1), height: hCf.toFixed(3), 'data-cashflow-bar': 'cf', rx: 3, fill: cf >= 0 ? '#93C5FD' : '#FCA5A5' });
      var rPv = makeEl('rect', { x: (cx + gap).toFixed(1), y: yPv.toFixed(1), width: barW.toFixed(1), height: hPv.toFixed(3), 'data-cashflow-bar': 'pv', rx: 3, fill: pv >= 0 ? c.up : c.down });
      var valLbl = makeEl('text', {
        x: cx.toFixed(1),
        y: (cf >= 0 ? (zeroY - Math.max(hCf, hPv) - 6) : (zeroY + Math.max(hCf, hPv) + 12)).toFixed(1),
        'text-anchor': 'middle', fill: c.ink, 'font-size': '8.8', 'font-weight': '800',
      }, (cf > 0 ? '+' : '') + String(cf));

      var g = makeEl('g', { opacity: '1', 'data-cashflow-period':idx });
      g.appendChild(rCf); g.appendChild(rPv); g.appendChild(valLbl);
      plot.appendChild(g);
      bars.push({ el: g, idx: idx, cx: cx, topY: cf >= 0 ? (zeroY - hPv) : (zeroY + hPv), pv: pv, cf: cf });

      plot.appendChild(makeEl('text', { x: cx.toFixed(1), y: plotBot+18, 'data-cashflow-tick':idx, 'text-anchor': 'middle', fill: c.muted, 'font-size': '9.4', 'font-weight': '800' }, 'Kỳ ' + idx));
    });

    // Live 60fps Discounting Motion Layer (glowing cashflow arcs flowing backward from future periods t=1..N -> t=0!)
    var npvMotionLayer = makeEl('g');
    plot.appendChild(npvMotionLayer);

    // Legend
    plot.appendChild(makeEl('rect', { x: 16, y: vbH - (portrait?35:15), width: 10, height: 8, rx: 2, fill: '#93C5FD' }));
    plot.appendChild(makeEl('text', { x: 30, y: vbH - (portrait?28:8), fill: c.muted, 'font-size': '8.8', 'font-weight': '700' }, 'Dòng tiền danh nghĩa (CF_t)'));
    plot.appendChild(makeEl('rect', { x: portrait?16:192, y: vbH - 15, width: 10, height: 8, rx: 2, fill: c.up }));
    plot.appendChild(makeEl('text', { x: portrait?30:206, y: vbH - 8, fill: c.muted, 'font-size': '8.8', 'font-weight': '700' }, 'Dòng tiền chiết khấu PV_t = CF_t / (1+r)^t'));

    host.appendChild(svg);

    var lastNpvP = 0.92;
    function syncNpvMotion(cl, clockSec) {
      if (!SMnpv || !bars.length) return;
      var effClk = isHeadlessNpv ? cl * 5.0 : (Number(clockSec) || 0);
      while (npvMotionLayer.firstChild) npvMotionLayer.removeChild(npvMotionLayer.firstChild);
      if (cl < 0.16) return;
      var t0X = bars[0].cx;
      var arcCol = m.npv >= 0 ? c.up : c.down;
      for (var bi = 1; bi < bars.length; bi++) {
        var b = bars[bi];
        if (b.cf <= 0) continue;
        var arcH = Math.min(34, 14 + bi * 5);
        var midX = (b.cx + t0X) / 2;
        var midY = Math.max(plotTop + 4, Math.min(zeroY - 12, b.topY - arcH));
        var pts = [];
        for (var k = 0; k <= 10; k++) {
          var s = k / 10, u = 1 - s;
          var px = u * u * b.cx + 2 * u * s * midX + s * s * t0X;
          var py = u * u * b.topY + 2 * u * s * midY + s * s * (zeroY - 4);
          pts.push([px, py]);
        }
        var dStr = 'M ' + b.cx.toFixed(1) + ' ' + b.topY.toFixed(1) + ' Q ' + midX.toFixed(1) + ' ' + midY.toFixed(1) + ' ' + t0X.toFixed(1) + ' ' + (zeroY - 4).toFixed(1);
        npvMotionLayer.appendChild(makeEl('path', { d: dStr, fill: 'none', stroke: arcCol, 'stroke-width': '1.1', 'stroke-dasharray': '3 3', opacity: '0.32' }));
        SMnpv.renderStreamParticles(npvMotionLayer, pts, effClk + bi * 0.28, {
          count: 2, speed: 0.34, radius: 2.6, color: arcCol, trailSteps: 2, opacity: 0.88,
        });
      }
      SMnpv.renderImpactSpark(npvMotionLayer, t0X, zeroY - 4, effClk, arcCol, { maxR: 10, period: 1.6 });
    }

    var npvRaf = SMnpv ? SMnpv.createRafLoop(function (_dt, clk) { syncNpvMotion(lastNpvP, clk); }) : { stop: function(){}, getClock: function(){ return 0; } };

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      lastNpvP = cl;
      var n = Math.max(1, bars.length);
      bars.forEach(function (b) {
        var loc = clamp((cl + 0.16 - (b.idx / n) * 0.55) / 0.24, 0.2, 1);
        b.el.setAttribute('opacity', loc.toFixed(2));
      });
      syncNpvMotion(cl, npvRaf.getClock());
    }

    var npvApi = { setProgress: setProgress, update: setProgress, metrics: m, destroy: function () { npvRaf.stop(); } };
    if (typeof window !== 'undefined' && !(opts && opts.__rebind) && isCinemaNpv) {
      var activeNpv = npvApi;
      var curDarkNpv = isDark;
      var baseRatePct = Number(m.ratePct) || 10;
      var curRatePct = baseRatePct;
      var highRatePct = m.irrPct !== null ? Math.min(35, Math.max(baseRatePct + 8, Math.round(m.irrPct + 4))) : Math.min(30, baseRatePct + 12);
      function rebuildNpv() {
        if (activeNpv && typeof activeNpv.destroy === 'function') activeNpv.destroy();
        var rebuilt = npvCashflow(host, Object.assign({}, opts || {}, { ratePct: curRatePct, dark: curDarkNpv, __rebind: true }));
        rebuilt.setProgress(lastNpvP);
        activeNpv = rebuilt;
        npvApi.setProgress = rebuilt.setProgress;
        npvApi.update = rebuilt.setProgress;
      }
      var npvCtrl = {
        setTheme: function (surface) { curDarkNpv = surface === 'dark' || surface === 'navy'; rebuildNpv(); },
        setVariant: function (v) { curRatePct = v === 'high' ? highRatePct : baseRatePct; rebuildNpv(); },
        setParam: function (id, val) { if (id === 'ratePct') { curRatePct = clamp(Number(val) || 0, 2, 35); rebuildNpv(); } },
        resetCamera: function () { curRatePct = baseRatePct; rebuildNpv(); },
        getMeta: function () {
          return {
            is3d: false,
            title: title,
            theme: curDarkNpv ? 'dark' : 'light',
            activeVariant: curRatePct >= highRatePct - 1 ? 'high' : 'base',
            variants: [
              { name: 'base', label: 'WACC Chuẩn (' + baseRatePct + '%)' },
              { name: 'high', label: 'Lãi suất Cao (' + highRatePct + '%)' },
            ],
            controls: [
              { id: 'ratePct', label: 'Lãi suất chiết khấu r (WACC)', min: 2, max: 35, step: 1, value: curRatePct, unit: '%' },
            ],
          };
        },
      };
      window.__SIM_CTRL__ = npvCtrl;
      if (SMnpv) SMnpv.emitMeta(npvCtrl);
      window.addEventListener('message', function (ev) {
        var mEv = ev && ev.data;
        if (!mEv) return;
        if (mEv.type === 'sim:requestMeta' && SMnpv) SMnpv.emitMeta(npvCtrl);
        if (mEv.type === 'sim:setTheme' && mEv.theme) npvCtrl.setTheme(mEv.theme);
        if (mEv.type === 'sim:setVariant' && mEv.variant) { npvCtrl.setVariant(mEv.variant); if (SMnpv) SMnpv.emitMeta(npvCtrl); }
        if (mEv.type === 'sim:setParam' && mEv.id) { npvCtrl.setParam(mEv.id, mEv.value); if (SMnpv) SMnpv.emitMeta(npvCtrl); }
      });
    }
    setProgress(0.92);
    return npvApi;
  }

  // ---- 5. ICC Incoterms 2020 Logistics Cost & Risk Transfer Chain ----
  function incoterms(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isCinemaNpv = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var SMnpv = typeof window !== 'undefined' && window.SimMotion ? window.SimMotion : null;
    var isHeadlessNpv = SMnpv ? SMnpv.isHeadlessCapture() : true;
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

  function financeChartError(host, message) {
    host.textContent = message;
    (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(message);
    var noop = function () {};
    return {setProgress:noop, update:noop};
  }

  // Quantities are piecewise linear between supplied price rows; never extrapolate.
  function scheduledMarket(host, opts, ceiling, floor) {
    var rows = opts.schedule;
    function number(x) { return typeof x === 'number' && Number.isFinite(x) && x >= 0; }
    if (!Array.isArray(rows) || rows.length < 2 || rows.some(row=>!row || ![row.price,row.demand,row.supply].every(number))) {
      return financeChartError(host,'Bảng cung cầu cần ít nhất hai dòng giá, lượng cầu và lượng cung không âm.');
    }
    rows = rows.slice().sort((a,b)=>a.price-b.price);
    if (rows.slice(1).some((b,i)=>b.price===rows[i].price || b.demand>rows[i].demand || b.supply<rows[i].supply)) {
      return financeChartError(host,'Giá phải phân biệt, cầu không tăng và cung không giảm theo giá trong mô hình này.');
    }
    var crossings=[];
    rows.forEach(function(row,i){
      var gap=row.demand-row.supply;
      if(gap===0) crossings.push({price:row.price,quantity:row.supply});
      if(i && gap<0){
        var a=rows[i-1], before=a.demand-a.supply;
        if(before>0){
          var f=before/(before-gap);
          crossings.push({price:a.price+f*(row.price-a.price),quantity:a.supply+f*(row.supply-a.supply)});
        }
      }
    });
    if(crossings.length!==1) return financeChartError(host,'Chưa xác định được một điểm cân bằng duy nhất trong phạm vi bảng.');
    var eq=crossings[0],policy=null;
    if(ceiling || floor){
      var raw=ceiling ? opts.priceCeiling ?? opts.ceiling : opts.priceFloor ?? opts.floor;
      var price=raw && typeof raw==='object' ? raw.value : raw;
      if(!number(price) || price<rows[0].price || price>rows[rows.length-1].price)
        return financeChartError(host,'Mức giá chính sách phải là số trong phạm vi bảng cung cầu.');
      var hi=rows.findIndex(row=>row.price>=price), b=rows[hi], a=rows[Math.max(0,hi-1)];
      var t=b.price===a.price?0:(price-a.price)/(b.price-a.price);
      var demand=a.demand+t*(b.demand-a.demand), supply=a.supply+t*(b.supply-a.supply);
      var delta=(ceiling ? 1 : -1)*(demand-supply);
      var atEq=Math.abs(price-eq.price)<=Number.EPSILON*8*Math.max(Math.abs(eq.price),Math.abs(price),Number.MIN_VALUE);
      policy={price:price,demand:demand,supply:supply,binding:!atEq && delta>0, gap:delta,atEq:atEq};
    }
    var c=themeColors(detectDark(opts)), panel=document.createElement('div');
    var format=n=>n.toLocaleString('vi-VN',{maximumSignificantDigits:10});
    panel.dataset.market='schedule';
    panel.dataset.vendorViz='finance-market';
    panel.style.cssText='box-sizing:border-box;width:100%;height:100%!important;display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:.3em;padding:1%;color:'+c.ink+';background:'+c.bg+';font:600 clamp(12px,2.4vmin,20px)/1.3 system-ui;text-align:center';
    function label(role,text){
      var el=document.createElement('div');el.dataset.marketLabel=role;el.textContent=text;panel.appendChild(el);return el;
    }
    if(opts.title)label('title',opts.title);
    label('axes',(opts.xLabel || 'Lượng (Q)')+' · '+(opts.yLabel || 'Giá (P)'));
    var svg=makeEl('svg',{'data-market-plot':'',viewBox:'0 0 420 266',style:'display:block;min-height:0;width:100%;height:0!important;max-height:none!important;flex:1 1 0%!important'});
    panel.appendChild(svg);
    var maxP=rows[rows.length-1].price,maxQ=Math.max(rows[0].demand,rows[rows.length-1].supply);
    if(!maxP || !maxQ)return financeChartError(host,'Không đủ miền để vẽ trục giá và lượng.');
    var x=q=>54+q/maxQ*318,y=p=>218-p/maxP*178;
    function line(x1,y1,x2,y2,col,dash){return makeEl('line',{x1:x1,y1:y1,x2:x2,y2:y2,stroke:col,'stroke-width':1.6,'stroke-dasharray':dash||'none'});}
    function tick(tx,ty,text,anchor){svg.appendChild(makeEl('text',{x:tx,y:ty,'text-anchor':anchor,fill:c.ink,'font-size':13},text));}
    svg.appendChild(line(x(0),y(0),x(maxQ)+8,y(0),c.ink));svg.appendChild(line(x(0),y(0),x(0),y(maxP)-6,c.ink));
    tick(x(0)-5,y(0)+15,'0','end');tick(x(maxQ),y(0)+18,format(maxQ),'middle');tick(x(0)-5,y(maxP)+3,format(maxP),'end');
    tick(x(maxQ)+18,y(0)+5,'Q','middle');tick(x(0),y(maxP)-13,'P','middle');
    var curves=['demand','supply'].map(function(key){
      var el=makeEl('polyline',{'data-market-curve':key,points:rows.map(r=>x(r[key])+','+y(r.price)).join(' '),fill:'none',stroke:key==='demand'?c.accent:c.up,'stroke-width':3});
      svg.appendChild(el);return el;
    });
    label('legend',(opts.demandLabel || 'Cầu')+' (xanh lam) · '+(opts.supplyLabel || 'Cung')+' (xanh lục)');
    var dot=makeEl('circle',{'data-market-point':'equilibrium',cx:x(eq.quantity),cy:y(eq.price),r:5,fill:c.ink,stroke:c.bg,'stroke-width':2});
    svg.appendChild(dot);
    var eqText=label('equilibrium','Cân bằng · P* = '+format(eq.price)+' · Q* = '+format(eq.quantity));
    var group=null,policyText=null;
    if(policy){
      group=makeEl('g',{'data-market-policy':ceiling?'ceiling':'floor'});
      group.appendChild(line(x(0),y(policy.price),x(maxQ),y(policy.price),c.gold,'5 4'));
      if(policy.binding){
        for(var key of ['supply','demand'])group.appendChild(makeEl('circle',{'data-market-point':key,cx:x(policy[key]),cy:y(policy.price),r:4,fill:c.gold}));
      }
      svg.appendChild(group);
      var outcome=policy.atEq?'Tại cân bằng':policy.binding?(ceiling?'Thiếu hụt: ':'Dư thừa: ')+format(policy.gap):'Không ràng buộc';
      policyText=label('policy',(ceiling?'Giá trần':'Giá sàn')+' = '+format(policy.price)+' · '+outcome);
    }
    host.replaceChildren(panel);
    // Reflow the plotted Y coordinates into the actual available height, keeping text undistorted.
    var geometry=Array.from(svg.querySelectorAll('line,circle,text')).flatMap(el=>
      ['y1','y2','cy','y'].filter(key=>el.hasAttribute(key)).map(key=>({el:el,key:key,y:Number(el.getAttribute(key))})));
    var lengths=[],lastHeight=0,progress=.92;
    var measuredHost=false;
    function layout(){
      // A flex item can have a used height while percentage heights of its children resolve to auto.
      var style=getComputedStyle(host);
      var available=host.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
      if(available>0 && (measuredHost || available-panel.offsetHeight>2)){
        measuredHost=true;
        if(panel.style.height!==available+'px')panel.style.setProperty('height',available+'px','important');
      }
      var h=Math.round(clamp(420*svg.clientHeight/Math.max(1,svg.clientWidth),234,650));
      if(h===lastHeight)return;
      lastHeight=h;
      svg.setAttribute('viewBox','0 0 420 '+h);
      function mapped(v){
        if(v<=40)return v;
        if(v>=218)return v+h-266;
        return 40+(v-40)*(h-88)/178;
      }
      geometry.forEach(point=>point.el.setAttribute(point.key,mapped(point.y)));
      curves.forEach((el,i)=>{
        var key=i?'supply':'demand';
        el.setAttribute('points',rows.map(r=>x(r[key])+','+mapped(y(r.price))).join(' '));
      });
      lengths=curves.map(el=>el.getTotalLength());
    }
    function setProgress(p){
      progress=clamp(Number(p)||0,0,1);
      layout();
      curves.forEach((el,i)=>{el.setAttribute('stroke-dasharray',lengths[i]);el.setAttribute('stroke-dashoffset',lengths[i]*(1-clamp((progress-i*.10)/.46,0,1)));});
      dot.style.opacity=eqText.style.opacity=String(clamp((progress-.34)/.25,0,1));
      if(group)group.style.opacity=policyText.style.opacity=String(clamp((progress-.55)/.25,0,1));
    }
    setProgress(progress);
    if(global.ResizeObserver){
      var observer=new ResizeObserver(function(){
        if(!svg.isConnected){observer.disconnect();return;}
        setProgress(progress);
      });
      observer.observe(svg);observer.observe(host);
    }
    return {setProgress:setProgress,update:setProgress};
  }

  // ---- 6. Microeconomics Supply & Demand Equilibrium (with Price Ceiling / Price Floor) ----
  function supplyDemand(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var isCinemaNpv = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var SMnpv = typeof window !== 'undefined' && window.SimMotion ? window.SimMotion : null;
    var isHeadlessNpv = SMnpv ? SMnpv.isHeadlessCapture() : true;
    var isDark = detectDark(opts);
    var c = themeColors(isDark);
    var title = opts.title || 'Đồ Thị Cung – Cầu & Điểm Cân Bằng Thị Trường';
    var demandLbl = opts.demandLabel || 'D (Cầu)';
    var supplyLbl = opts.supplyLabel || 'S (Cung)';
    var eqLbl = opts.eqLabel || opts.equilibriumLabel || 'E (Q*, P*)';
    var pStarLbl = opts.pStarLabel || 'P*';
    var qStarLbl = opts.qStarLabel || 'Q*';

    var hasCeiling = opts.priceCeiling != null && opts.priceCeiling !== false || opts.ceiling != null && opts.ceiling !== false || opts.mode === 'ceiling' || Boolean(opts.pMaxLabel);
    var hasFloor = opts.priceFloor != null && opts.priceFloor !== false || opts.floor != null && opts.floor !== false || opts.mode === 'floor' || Boolean(opts.pMinLabel);
    if(hasCeiling && hasFloor)return financeChartError(host,'Hãy xét một chính sách giá trong mỗi đồ thị.');
    if(opts.schedule !== undefined)return scheduledMarket(host,opts,hasCeiling,hasFloor);
    var policyOption=opts.priceCeiling ?? opts.ceiling ?? opts.priceFloor ?? opts.floor;
    if(typeof policyOption==='number' || policyOption && typeof policyOption==='object' && 'value' in policyOption)
      return financeChartError(host,'Cần bảng cung cầu để tính tác động của mức giá cụ thể.');

    var isCinemaSd = Boolean(typeof window !== 'undefined' && window.__CINEMA_SHELL__);
    var SMsd = typeof window !== 'undefined' && window.SimMotion ? window.SimMotion : null;
    var isHeadlessSd = SMsd ? SMsd.isHeadlessCapture() : true;
    var vbW = 560, vbH = 320;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + (isCinemaSd ? 'transparent' : c.bg) + ';' + (isCinemaSd ? 'border:0;' : ('border:1px solid ' + c.border + ';')) + 'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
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

    svg.appendChild(makeEl('text',{x:18,y:312,fill:c.muted,'font-size':11},'Minh họa định tính'+(hasCeiling || hasFloor?' · giả định chính sách có ràng buộc':'')));

    var demandShift = Number(opts.demandShift) || 0; // -44..+44 px horizontal demand shift
    var policyShiftY = Number(opts.policyShiftY) || 0; // -26..+26 px price policy vertical shift
    var x0 = 124, x1 = 436, yHi = 66, yLo = 246;
    var dx0 = x0 + demandShift, dx1 = x1 + demandShift;
    var eqX = 280 + demandShift * 0.5;
    var eqY = 156 - demandShift * 0.5 * ((yLo - yHi) / (x1 - x0));
    var dCol = isDark ? '#38BDF8' : '#0284C7';
    var sCol = isDark ? '#34D399' : '#059669';

    // Subtle shaded Consumer Surplus (top triangle) & Producer Surplus (bottom triangle) in free-market view
    var surplusLayer = makeEl('g', { opacity: '0.11' });
    surplusLayer.appendChild(makeEl('polygon', { points: ox + ',' + yHi + ' ' + eqX.toFixed(1) + ',' + eqY.toFixed(1) + ' ' + ox + ',' + eqY.toFixed(1), fill: dCol }));
    surplusLayer.appendChild(makeEl('polygon', { points: ox + ',' + yLo + ' ' + eqX.toFixed(1) + ',' + eqY.toFixed(1) + ' ' + ox + ',' + eqY.toFixed(1), fill: sCol }));
    svg.appendChild(surplusLayer);

    var dLine = makeEl('line', { x1: dx0.toFixed(1), y1: yHi, x2: dx1.toFixed(1), y2: yLo, stroke: dCol, 'stroke-width': '3.2', 'stroke-linecap': 'round' });
    var sLine = makeEl('line', { x1: x0, y1: yLo, x2: x1, y2: yHi, stroke: sCol, 'stroke-width': '3.2', 'stroke-linecap': 'round' });
    var curveLen = Math.hypot(x1 - x0, yLo - yHi);
    dLine.setAttribute('stroke-dasharray', curveLen.toFixed(1));
    sLine.setAttribute('stroke-dasharray', curveLen.toFixed(1));
    svg.appendChild(dLine);
    svg.appendChild(sLine);

    var dLblEl = makeEl('text', { x: Math.min(vbW - 58, dx1 + 8).toFixed(1), y: yLo + 4, fill: dCol, 'font-size': '11.5', 'font-weight': '800' }, demandLbl);
    var sLblEl = makeEl('text', { x: x1 + 8, y: yHi + 4, fill: sCol, 'font-size': '11.5', 'font-weight': '800' }, supplyLbl);
    svg.appendChild(dLblEl);
    svg.appendChild(sLblEl);

    // Equilibrium dashed projections + E pill
    var eqGroup = makeEl('g', { opacity: '1' });
    eqGroup.appendChild(makeEl('line', { x1: ox, y1: eqY.toFixed(1), x2: eqX.toFixed(1), y2: eqY.toFixed(1), stroke: c.muted, 'stroke-width': '1.4', 'stroke-dasharray': '5 4' }));
    eqGroup.appendChild(makeEl('line', { x1: eqX.toFixed(1), y1: eqY.toFixed(1), x2: eqX.toFixed(1), y2: oy, stroke: c.muted, 'stroke-width': '1.4', 'stroke-dasharray': '5 4' }));
    eqGroup.appendChild(makeEl('text', { x: ox - 10, y: (eqY + 4).toFixed(1), 'text-anchor': 'end', fill: c.ink, 'font-size': '11.2', 'font-weight': '800' }, pStarLbl));
    eqGroup.appendChild(makeEl('text', { x: eqX.toFixed(1), y: oy + 18, 'text-anchor': 'middle', fill: c.ink, 'font-size': '11.2', 'font-weight': '800' }, qStarLbl));
    eqGroup.appendChild(makeEl('circle', { cx: eqX.toFixed(1), cy: eqY.toFixed(1), r: '5.5', fill: c.ink, stroke: c.bg, 'stroke-width': '2' }));
    var eqBoxW = Math.max(74, eqLbl.length * 6.8 + 16);
    eqGroup.appendChild(makeEl('rect', { x: (eqX + 12).toFixed(1), y: (eqY - 22).toFixed(1), width: eqBoxW.toFixed(1), height: 22, rx: 6, fill: c.panel, stroke: c.border, 'stroke-width': '1.2' }));
    eqGroup.appendChild(makeEl('text', { x: (eqX + 12 + eqBoxW / 2).toFixed(1), y: (eqY - 7).toFixed(1), 'text-anchor': 'middle', fill: c.ink, 'font-size': '10.4', 'font-weight': '800' }, eqLbl));
    svg.appendChild(eqGroup);

    // Optional Price Ceiling (P_max < P*) or Price Floor (P_min > P*) + Deadweight Loss triangle!
    var policyGroup = null;
    var polMeta = null;
    if (hasCeiling || hasFloor) {
      policyGroup = makeEl('g', { opacity: '1' });
      var polObj = (typeof opts.priceCeiling === 'object' && opts.priceCeiling) || (typeof opts.priceFloor === 'object' && opts.priceFloor) || {};
      var polY = hasCeiling ? clamp(212 + policyShiftY, eqY + 22, oy - 24) : clamp(100 + policyShiftY, topY + 22, eqY - 22);
      var slopeInv = (x1 - x0) / (yLo - yHi);
      var qSupX = x0 + (yLo - polY) * slopeInv;
      var qDemX = dx0 + (polY - yHi) * slopeInv;
      var qLeftX = Math.min(qSupX, qDemX);
      var qRightX = Math.max(qSupX, qDemX);
      var polCol = hasCeiling ? '#D97706' : '#DC2626';
      var polPriceLbl = polObj.label || opts.pMaxLabel || opts.pMinLabel || (hasCeiling ? 'P_max' : 'P_min');
      var gapBadgeLbl = polObj.shortageLabel || polObj.surplusLabel || polObj.gapLabel || (hasCeiling ? 'THIẾU HỤT (Qd > Qs)' : 'DƯ THỪA (Qs > Qd)');
      polMeta = { polY: polY, qLeftX: qLeftX, qRightX: qRightX, polCol: polCol };

      // Shaded shortage/surplus zone + Deadweight Loss (DWL) triangle!
      policyGroup.appendChild(makeEl('path', {
        d: 'M ' + qLeftX.toFixed(1) + ' ' + polY.toFixed(1) + ' H ' + qRightX.toFixed(1) + ' V ' + (hasCeiling ? oy : eqY).toFixed(1) + ' H ' + qLeftX.toFixed(1) + ' Z',
        fill: polCol,
        opacity: isDark ? '0.16' : '0.12',
      }));
      var dwlYOther = hasCeiling ? (yHi + (qLeftX - dx0) / slopeInv) : (yLo - (qLeftX - x0) / slopeInv);
      policyGroup.appendChild(makeEl('polygon', {
        points: eqX.toFixed(1) + ',' + eqY.toFixed(1) + ' ' + qLeftX.toFixed(1) + ',' + polY.toFixed(1) + ' ' + qLeftX.toFixed(1) + ',' + dwlYOther.toFixed(1),
        fill: '#EF4444',
        'fill-opacity': '0.24',
        stroke: '#EF4444',
        'stroke-width': '1',
        'stroke-dasharray': '2 2',
      }));
      policyGroup.appendChild(makeEl('line', { x1: ox, y1: polY.toFixed(1), x2: x1 + 14, y2: polY.toFixed(1), stroke: polCol, 'stroke-width': '2.4', 'stroke-dasharray': '7 5' }));
      policyGroup.appendChild(makeEl('text', { x: ox - 10, y: (polY + 4).toFixed(1), 'text-anchor': 'end', fill: polCol, 'font-size': '10.8', 'font-weight': '800' }, polPriceLbl));

      policyGroup.appendChild(makeEl('line', { x1: qLeftX.toFixed(1), y1: polY.toFixed(1), x2: qLeftX.toFixed(1), y2: oy, stroke: polCol, 'stroke-width': '1.4', 'stroke-dasharray': '4 3' }));
      policyGroup.appendChild(makeEl('line', { x1: qRightX.toFixed(1), y1: polY.toFixed(1), x2: qRightX.toFixed(1), y2: oy, stroke: polCol, 'stroke-width': '1.4', 'stroke-dasharray': '4 3' }));
      policyGroup.appendChild(makeEl('circle', { cx: qLeftX.toFixed(1), cy: polY.toFixed(1), r: '4.5', fill: polCol }));
      policyGroup.appendChild(makeEl('circle', { cx: qRightX.toFixed(1), cy: polY.toFixed(1), r: '4.5', fill: polCol }));

      policyGroup.appendChild(makeEl('text', { x: qLeftX.toFixed(1), y: oy + 18, 'text-anchor': 'middle', fill: polCol, 'font-size': '10.5', 'font-weight': '800' }, hasCeiling ? 'Qs' : 'Qd'));
      policyGroup.appendChild(makeEl('text', { x: qRightX.toFixed(1), y: oy + 18, 'text-anchor': 'middle', fill: polCol, 'font-size': '10.5', 'font-weight': '800' }, hasCeiling ? 'Qd' : 'Qs'));

      var badgeW = Math.min(Math.max(118, qRightX - qLeftX - 8), Math.max(122, gapBadgeLbl.length * 6.4 + 18));
      var badgeY = hasCeiling ? polY + 17 : polY - 26;
      var midGapX = (qLeftX + qRightX) / 2;
      policyGroup.appendChild(makeEl('rect', { x: (midGapX - badgeW / 2).toFixed(1), y: badgeY.toFixed(1), width: badgeW.toFixed(1), height: 22, rx: 5, fill: polCol }));
      policyGroup.appendChild(makeEl('text', { x: midGapX.toFixed(1), y: (badgeY + 14.5).toFixed(1), 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '9.8', 'font-weight': '900' }, gapBadgeLbl));
      svg.appendChild(policyGroup);
    }

    // 60fps Live Economics Motion Layer (particles gliding along D & S -> Equilibrium E + shortage/surplus tension!)
    var sdMotionLayer = makeEl('g');
    svg.appendChild(sdMotionLayer);

    host.appendChild(svg);

    var lastSdP = 0.92;
    function syncSdMotion(cl, clockSec) {
      if (!SMsd) return;
      var effClk = isHeadlessSd ? cl * 5.0 : (Number(clockSec) || 0);
      while (sdMotionLayer.firstChild) sdMotionLayer.removeChild(sdMotionLayer.firstChild);
      if (cl > 0.22) {
        SMsd.renderStreamParticles(sdMotionLayer, [[dx0, yHi], [eqX, eqY]], effClk, { count: 3, speed: 0.34, radius: 2.8, color: dCol, trailSteps: 2, opacity: 0.88 });
        SMsd.renderStreamParticles(sdMotionLayer, [[x0, yLo], [eqX, eqY]], effClk + 0.4, { count: 3, speed: 0.34, radius: 2.8, color: sCol, trailSteps: 2, opacity: 0.88 });
      }
      if (cl > 0.44) {
        SMsd.renderImpactSpark(sdMotionLayer, eqX, eqY, effClk, isDark ? '#F8FAFC' : '#0F172A', { maxR: 13, period: 1.65 });
      }
      if (polMeta && cl > 0.62) {
        var pmx = (polMeta.qLeftX + polMeta.qRightX) / 2;
        SMsd.renderStreamParticles(sdMotionLayer, [[pmx, polMeta.polY], [polMeta.qLeftX, polMeta.polY]], effClk, { count: 2, speed: 0.45, radius: 2.6, color: polMeta.polCol, trailSteps: 2, opacity: 0.9 });
        SMsd.renderStreamParticles(sdMotionLayer, [[pmx, polMeta.polY], [polMeta.qRightX, polMeta.polY]], effClk, { count: 2, speed: 0.45, radius: 2.6, color: polMeta.polCol, trailSteps: 2, opacity: 0.9 });
      }
    }

    var sdRaf = SMsd ? SMsd.createRafLoop(function (_dt, clk) { syncSdMotion(lastSdP, clk); }) : { stop: function(){}, getClock: function(){ return 0; } };

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      lastSdP = cl;
      var drawD = clamp(cl / 0.32, 0, 1);
      var drawS = clamp((cl - 0.14) / 0.32, 0, 1);
      dLine.setAttribute('stroke-dashoffset', (curveLen * (1 - drawD)).toFixed(1));
      sLine.setAttribute('stroke-dashoffset', (curveLen * (1 - drawS)).toFixed(1));
      dLblEl.setAttribute('opacity', clamp((cl - 0.24) / 0.16, 0, 1).toFixed(2));
      sLblEl.setAttribute('opacity', clamp((cl - 0.36) / 0.16, 0, 1).toFixed(2));
      eqGroup.setAttribute('opacity', clamp((cl - 0.42) / 0.2, 0, 1).toFixed(2));
      surplusLayer.setAttribute('opacity', (clamp((cl - 0.46) / 0.2, 0, 1) * 0.11).toFixed(3));
      if (policyGroup) {
        policyGroup.setAttribute('opacity', clamp((cl - 0.58) / 0.22, 0, 1).toFixed(2));
      }
      syncSdMotion(cl, sdRaf.getClock());
    }

    var sdApi = { setProgress: setProgress, update: setProgress, destroy: function () { sdRaf.stop(); } };
    if (typeof window !== 'undefined' && !(opts && opts.__rebind) && isCinemaSd) {
      var activeSd = sdApi;
      var curDarkSd = isDark;
      var curModeSd = hasCeiling ? 'ceiling' : hasFloor ? 'floor' : 'free';
      var curDemShift = demandShift;
      var curPolShift = policyShiftY;
      function rebuildSd() {
        if (activeSd && typeof activeSd.destroy === 'function') activeSd.destroy();
        var nextOpts = Object.assign({}, opts || {}, {
          dark: curDarkSd,
          demandShift: curDemShift,
          policyShiftY: curPolShift,
          mode: curModeSd,
          priceCeiling: curModeSd === 'ceiling' ? true : false,
          priceFloor: curModeSd === 'floor' ? true : false,
          ceiling: undefined,
          floor: undefined,
          pMaxLabel: curModeSd === 'ceiling' ? (opts.pMaxLabel || 'P_max') : undefined,
          pMinLabel: curModeSd === 'floor' ? (opts.pMinLabel || 'P_min') : undefined,
          __rebind: true,
        });
        var rebuilt = supplyDemand(host, nextOpts);
        rebuilt.setProgress(lastSdP);
        activeSd = rebuilt;
        sdApi.setProgress = rebuilt.setProgress;
        sdApi.update = rebuilt.setProgress;
      }
      var sdCtrl = {
        setTheme: function (surface) { curDarkSd = surface === 'dark' || surface === 'navy'; rebuildSd(); },
        setVariant: function (v) { curModeSd = (v === 'ceiling' || v === 'floor' || v === 'free') ? v : 'free'; curPolShift = 0; rebuildSd(); },
        setParam: function (id, val) {
          if (id === 'demandShift') { curDemShift = clamp(Number(val) || 0, -40, 40); rebuildSd(); }
          if (id === 'policyShiftY') { curPolShift = clamp(Number(val) || 0, -24, 24); rebuildSd(); }
        },
        resetCamera: function () { curModeSd = hasCeiling ? 'ceiling' : hasFloor ? 'floor' : 'free'; curDemShift = 0; curPolShift = 0; rebuildSd(); },
        getMeta: function () {
          var ctrls = [{ id: 'demandShift', label: 'Dịch chuyển Cầu (ΔD)', min: -40, max: 40, step: 5, value: curDemShift, unit: '' }];
          if (curModeSd !== 'free') ctrls.push({ id: 'policyShiftY', label: 'Mức giá trần / sàn', min: -24, max: 24, step: 4, value: curPolShift, unit: '' });
          return {
            is3d: false,
            title: title,
            theme: curDarkSd ? 'dark' : 'light',
            activeVariant: curModeSd,
            variants: [
              { name: 'ceiling', label: 'Áp Giá trần (Thiếu hụt)' },
              { name: 'free', label: 'Thị trường Tự do' },
              { name: 'floor', label: 'Áp Giá sàn (Dư thừa)' },
            ],
            controls: ctrls,
          };
        },
      };
      window.__SIM_CTRL__ = sdCtrl;
      if (SMsd) SMsd.emitMeta(sdCtrl);
      window.addEventListener('message', function (ev) {
        var mEv = ev && ev.data;
        if (!mEv) return;
        if (mEv.type === 'sim:requestMeta' && SMsd) SMsd.emitMeta(sdCtrl);
        if (mEv.type === 'sim:setTheme' && mEv.theme) sdCtrl.setTheme(mEv.theme);
        if (mEv.type === 'sim:setVariant' && mEv.variant) { sdCtrl.setVariant(mEv.variant); if (SMsd) SMsd.emitMeta(sdCtrl); }
        if (mEv.type === 'sim:setParam' && mEv.id) { sdCtrl.setParam(mEv.id, mEv.value); if (SMsd) SMsd.emitMeta(sdCtrl); }
      });
    }
    setProgress(0.92);
    return sdApi;
  }

  function withFinCtrlAliases(fn) {
    return function () {
      var res = fn.apply(this, arguments);
      if (res && typeof res.setProgress === 'function') {
        var sp = res.setProgress;
        if (!res.update) res.update = sp;
        if (!res.animate) {
          res.animate = function (arg) {
            if (arg && typeof arg === 'object' && typeof arg.to === 'function') {
              var proxy = { p: 0 };
              arg.to(proxy, { p: 1, duration: 0.78, ease: 'none', onUpdate: function () { sp(proxy.p); } }, 0);
              return arg;
            }
            return sp(arg);
          };
        }
      }
      return res;
    };
  }


  // One product, constant selling price and unit variable cost, all output sold.
  function breakEven(target, {price, variable, fixed, quantity, unit}) {
    const el=typeof target==='string'?document.querySelector(target):target;
    if(!el || ![price,variable,fixed,quantity].every(n=>Number.isFinite(n)&&n>=0) || price<=variable)
      throw new Error('breakEven requires nonnegative values and a positive unit contribution');
    const margin=price-variable, threshold=fixed/margin, profit=margin*quantity-fixed;
    const fmt = v => v.toLocaleString('vi-VN',{maximumFractionDigits:3});
    const chart=document.createElement('div'), result=document.createElement('div');
    const max=Math.max(threshold,quantity,1);
    const x=q=>34+360*q/max;
    chart.style.cssText='width:100%;max-width:610px;margin:auto;flex:1;min-height:0';
    chart.innerHTML=`<svg role="img" aria-label="So sánh tổng số dư đảm phí và định phí"
        viewBox="0 0 430 196" style="width:100%;height:100%;display:block;font:600 18px system-ui" fill="currentColor">
      <text x="34" y="30">Định phí</text>
      <text x="394" y="30" text-anchor="end">${fmt(fixed)}</text>
      <path d="M34 59H${x(threshold)}" stroke="#ea580c" stroke-width="24"/>
      <path d="M34 110H${x(quantity)}" pathLength="1" stroke="#0d9488" stroke-width="24"/>
      <path d="M${x(threshold)} 44V134" stroke="currentColor" stroke-dasharray="4 4" stroke-width="2"/>
      <text x="34" y="156">Tổng số dư đảm phí</text>
      <text x="394" y="156" text-anchor="end">${fmt(quantity*margin)}</text>
      <text x="214" y="187" text-anchor="middle" data-currency></text>
    </svg>`;
    chart.querySelector('[data-currency]').textContent=unit||'đồng';
    const amount=chart.querySelector('[pathLength]');
    const label=document.createElement('div');
    label.style.cssText=result.style.cssText='font:600 17px/1.4 system-ui;text-align:center';
    label.textContent='Sản lượng hòa vốn ≈ '+fmt(threshold)+' sản phẩm';
    const panel=document.createElement('div');
    panel.style.cssText='display:flex;flex-direction:column;width:100%;height:100%;min-height:180px;max-height:365px;gap:4px';
    panel.append(chart,label,result);
    el.replaceChildren(panel);
    function setProgress(p){
      const t=Math.min(1,Math.max(0,p*1.4));
      amount.setAttribute('stroke-dasharray',t+' 1');
      result.textContent=t<1?'Số dư đảm phí mỗi sản phẩm · '+fmt(margin)+' '+(unit||'đồng')
        :fmt(quantity)+' sản phẩm · '+(profit<0?'Lỗ ':profit>0?'Lãi ':'Hòa vốn ')+fmt(Math.abs(profit))+' '+(unit||'đồng');
    }
    setProgress(0);
    return {setProgress,threshold,profit,margin};
  }

  global.FinanceViz = {
    breakEven: breakEven,
    candlestick: withFinCtrlAliases(candlestick),
    sankey: withFinCtrlAliases(sankey),
    tAccountLedger: withFinCtrlAliases(tAccountLedger),
    npvCashflow: withFinCtrlAliases(npvCashflow),
    incoterms: withFinCtrlAliases(incoterms),
    supplyDemand: withFinCtrlAliases(supplyDemand),
    marketEquilibrium: withFinCtrlAliases(supplyDemand),
    computeNpvIrr: computeNpvIrr,
  };
})(typeof window !== 'undefined' ? window : globalThis);
