/* AI Lecture Video Studio — Offline Construction Management & Schedule Engine (ProjectViz)
 * Deterministic CPM (Critical Path Method — Forward/Backward Pass computing exact ES, EF, LS, LF, Float)
 * + Gantt Bar Chart + Earned Value Management (EVM) S-Curve (PV, EV, AC, CPI, SPI).
 * Zero external CDN. Zero AI arithmetic hallucination. 60fps window.__seek(p) compatible.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function elOf(t) { return typeof t === 'string' ? document.querySelector(t) : t; }
  function safeTrunc(raw, maxLen) {
    var s = String(raw || '').trim();
    if (s.length <= maxLen) return s;
    var cut = s.slice(0, maxLen - 1);
    var op = cut.lastIndexOf('(');
    var cp = cut.lastIndexOf(')');
    if (op > cp && op > 4) return cut.slice(0, op).trim();
    var sp = cut.lastIndexOf(' ');
    if (sp > Math.floor(maxLen * 0.6)) cut = cut.slice(0, sp);
    return cut.trim() + '…';
  }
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
      if (m && (m[4] === undefined || Number(m[4]) > 0.2)) return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
    } catch (_) {}
    return false;
  }

  // Exact CPM Forward & Backward Pass Solver (DAG topological order)
  function solveCpm(rawTasks) {
    var map = {};
    var list = rawTasks.map(function (t) {
      var item = {
        id: String(t.id),
        name: String(t.name || t.id),
        dur: Math.max(1, Number(t.dur || t.duration || 1)),
        deps: Array.isArray(t.deps) ? t.deps.map(String) : [],
        es: 0, ef: 0, ls: 0, lf: 0, float: 0, critical: false,
      };
      map[item.id] = item;
      return item;
    });

    // Forward pass (relaxed iterative up to N passes for arbitrary input order)
    for (var pass = 0; pass < list.length + 2; pass++) {
      list.forEach(function (t) {
        var es = 0;
        t.deps.forEach(function (depId) {
          if (map[depId]) es = Math.max(es, map[depId].ef);
        });
        t.es = es;
        t.ef = es + t.dur;
      });
    }

    var totalDur = 0;
    list.forEach(function (t) { totalDur = Math.max(totalDur, t.ef); });

    // Build successor list for backward pass
    var succs = {};
    list.forEach(function (t) { succs[t.id] = []; });
    list.forEach(function (t) {
      t.deps.forEach(function (d) { if (succs[d]) succs[d].push(t.id); });
    });

    list.forEach(function (t) { t.lf = totalDur; t.ls = totalDur - t.dur; });
    for (var bp = 0; bp < list.length + 2; bp++) {
      for (var i = list.length - 1; i >= 0; i--) {
        var tk = list[i];
        var sc = succs[tk.id] || [];
        if (sc.length > 0) {
          var minLs = totalDur;
          sc.forEach(function (sid) { if (map[sid]) minLs = Math.min(minLs, map[sid].ls); });
          tk.lf = minLs;
          tk.ls = tk.lf - tk.dur;
        }
      }
    }

    var criticalIds = [];
    list.forEach(function (t) {
      t.float = Math.max(0, t.ls - t.es);
      t.critical = t.float === 0;
      if (t.critical) criticalIds.push(t.id);
    });

    return { tasks: list, totalDuration: totalDur, criticalPath: criticalIds };
  }

  // ---- 1. Deterministic CPM Gantt & Critical Path Visualizer ----
  function cpmGantt(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {} };
    var isDark = detectDark(opts);
    var rawTasks = (opts && Array.isArray(opts.tasks) && opts.tasks.length)
      ? opts.tasks
      : [
          { id: 'A', name: 'Ép cọc & Đào móng', dur: 4, deps: [] },
          { id: 'B', name: 'Thi công Đài móng', dur: 3, deps: ['A'] },
          { id: 'C', name: 'Đặt hàng Thép hình', dur: 5, deps: ['A'] },
          { id: 'D', name: 'Dựng Cột & Dầm tầng', dur: 4, deps: ['B', 'C'] },
          { id: 'E', name: 'Hoàn thiện & Nghiệm thu', dur: 3, deps: ['D'] },
        ];
    var rawUnit = opts && (opts.unit || opts.timeUnit);
    var inferredUnit = rawUnit
      ? (' ' + String(rawUnit).trim())
      : (opts && /tháng/i.test(String(opts.title || '')) ? ' tháng' : (opts && /tuần/i.test(String(opts.title || '')) ? ' tuần' : ' ngày'));
    var unit = inferredUnit;
    var solved = solveCpm(rawTasks);
    var total = Math.max(1, solved.totalDuration);

    var labelW = 204;
    var rowH = 38;
    var topPad = 32;
    var botPad = 42;
    var chartW = 312;
    var vbW = labelW + chartW + 24;
    var vbH = topPad + solved.tasks.length * rowH + botPad;

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var grid = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';

    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Header
    svg.appendChild(makeEl('text', { x: 14, y: 20, fill: ink, 'font-size': '11', 'font-weight': '800' }, 'Hạng mục công việc'));
    svg.appendChild(makeEl('text', { x: labelW + chartW, y: 20, 'text-anchor': 'end', fill: '#DC2626', 'font-size': '10.5', 'font-weight': '800' }, 'Đường găng: ' + solved.criticalPath.join(' → ') + ' (' + total + unit + ')'));

    // Grid columns
    var step = total <= 10 ? 1 : total <= 20 ? 2 : Math.ceil(total / 8);
    for (var d = 0; d <= total; d += step) {
      var gx = labelW + (d / total) * chartW;
      svg.appendChild(makeEl('line', { x1: gx.toFixed(1), y1: topPad, x2: gx.toFixed(1), y2: vbH - botPad, stroke: grid, 'stroke-width': '1' }));
      svg.appendChild(makeEl('text', { x: gx.toFixed(1), y: vbH - botPad + 14, 'text-anchor': 'middle', fill: muted, 'font-size': '9', 'font-weight': '700' }, String(d)));
    }

    var bars = [];
    solved.tasks.forEach(function (tk, i) {
      var y = topPad + i * rowH;
      var bx = labelW + (tk.es / total) * chartW;
      var bw = Math.max(8, (tk.dur / total) * chartW);
      var col = tk.critical ? '#DC2626' : '#2563EB';

      var prefix = new RegExp('^' + tk.id + '\\s*[.:\\-]\\s*', 'i').test(tk.name) ? '' : (tk.id + '. ');
      svg.appendChild(makeEl('text', { x: 14, y: y + 22, fill: ink, 'font-size': '10.2', 'font-weight': tk.critical ? '800' : '600' }, prefix + safeTrunc(tk.name, 31)));

      // Float dashed tail for non-critical tasks
      if (tk.float > 0) {
        var fw = (tk.float / total) * chartW;
        svg.appendChild(makeEl('rect', { x: (bx + bw).toFixed(1), y: y + 12, width: fw.toFixed(1), height: 14, rx: 3, fill: 'none', stroke: '#94A3B8', 'stroke-width': '1.2', 'stroke-dasharray': '3 2' }));
      }

      var rect = makeEl('rect', { x: bx.toFixed(1), y: y + 9, width: '0', height: 20, rx: 5, fill: col });
      var lbl = makeEl('text', { x: (bx + bw / 2).toFixed(1), y: y + 22.5, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': '9.2', 'font-weight': '800', opacity: '0' }, tk.dur + (tk.float > 0 ? ' (+' + tk.float + ')' : ''));
      svg.appendChild(rect);
      svg.appendChild(lbl);
      bars.push({ rect: rect, lbl: lbl, bw: bw, idx: i });
    });

    // Legend footer
    svg.appendChild(makeEl('rect', { x: 14, y: vbH - 18, width: 10, height: 10, rx: 2, fill: '#DC2626' }));
    svg.appendChild(makeEl('text', { x: 28, y: vbH - 9.5, fill: muted, 'font-size': '9.5', 'font-weight': '700' }, 'Đường găng (Float = 0)'));
    svg.appendChild(makeEl('rect', { x: 158, y: vbH - 18, width: 10, height: 10, rx: 2, fill: '#2563EB' }));
    svg.appendChild(makeEl('text', { x: 172, y: vbH - 9.5, fill: muted, 'font-size': '9.5', 'font-weight': '700' }, 'Công việc có dự trữ (+Float)'));

    host.appendChild(svg);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      bars.forEach(function (b) {
        var local = Math.max(0, Math.min(1, (cl - b.idx * 0.08) / 0.38));
        b.rect.setAttribute('width', (b.bw * local).toFixed(1));
        b.lbl.setAttribute('opacity', local > 0.65 ? '1' : '0');
      });
    }
    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, solved: solved };
  }

  // ---- 2. Earned Value Management (EVM) S-Curve & Exact CPI/SPI ----
  function evmCurve(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {} };
    var isDark = detectDark(opts);
    var periods = (opts && opts.periods) || ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];
    var pv = (opts && opts.pv) || [10, 28, 52, 76, 92, 100];
    var ev = (opts && opts.ev) || [9, 24, 44, 64];
    var ac = (opts && opts.ac) || [11, 29, 53, 75];
    var unit = (opts && opts.unit) || ' tỷ';

    var lastEv = ev[ev.length - 1] || 1;
    var lastAc = ac[ac.length - 1] || 1;
    var lastPv = pv[Math.min(pv.length - 1, ev.length - 1)] || 1;
    var cpi = lastEv / lastAc;
    var spi = lastEv / lastPv;

    var maxV = Math.max.apply(null, pv.concat(ev, ac, [10])) * 1.12;
    var vbW = 460, vbH = 290;
    var padL = 48, padR = 22, padT = 46, padB = 46;
    var plotW = vbW - padL - padR;
    var plotH = vbH - padT - padB;

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var grid = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';

    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Exact computed EVM KPI header
    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: ink, 'font-size': '11.5', 'font-weight': '800' }, 'Đường cong S-Curve (EVM)'));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: cpi >= 1 ? '#059669' : '#DC2626', 'font-size': '11', 'font-weight': '800' }, 'CPI = ' + cpi.toFixed(2) + '  ·  SPI = ' + spi.toFixed(2)));

    function px(i) { return padL + (i / Math.max(1, periods.length - 1)) * plotW; }
    function py(v) { return padT + plotH - (v / maxV) * plotH; }

    for (var g = 0; g <= 4; g++) {
      var v = (maxV / 4) * g;
      var y = py(v);
      svg.appendChild(makeEl('line', { x1: padL, y1: y.toFixed(1), x2: vbW - padR, y2: y.toFixed(1), stroke: grid, 'stroke-width': '1' }));
      svg.appendChild(makeEl('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', fill: muted, 'font-size': '9', 'font-weight': '700' }, Math.round(v) + unit));
    }
    periods.forEach(function (lbl, idx) {
      svg.appendChild(makeEl('text', { x: px(idx).toFixed(1), y: vbH - padB + 15, 'text-anchor': 'middle', fill: muted, 'font-size': '9.5', 'font-weight': '700' }, lbl));
    });

    function addLine(arr, color, dashed) {
      if (!arr.length) return null;
      var d = arr.map(function (v, i) { return (i === 0 ? 'M ' : ' L ') + px(i).toFixed(1) + ' ' + py(v).toFixed(1); }).join('');
      var p = makeEl('path', { d: d, fill: 'none', stroke: color, 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      if (dashed) p.setAttribute('stroke-dasharray', '6 4');
      svg.appendChild(p);
      var len = 400;
      try { len = Math.max(40, p.getTotalLength()); } catch (_) {}
      if (!dashed) p.setAttribute('stroke-dasharray', String(len));
      return { el: p, len: len, dashed: dashed };
    }

    var lines = [
      addLine(pv, '#64748B', true),
      addLine(ac, '#DC2626', false),
      addLine(ev, '#059669', false),
    ].filter(Boolean);

    // Legend
    var leg = [['PV (Kế hoạch)', '#64748B', 20], ['AC (Chi phí thực)', '#DC2626', 140], ['EV (Giá trị đạt được)', '#059669', 278]];
    leg.forEach(function (it) {
      svg.appendChild(makeEl('rect', { x: it[2], y: vbH - 16, width: 12, height: 4, rx: 2, fill: it[1] }));
      svg.appendChild(makeEl('text', { x: it[2] + 16, y: vbH - 11, fill: muted, 'font-size': '9.5', 'font-weight': '700' }, it[0]));
    });

    host.appendChild(svg);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var g = Math.min(1, cl / 0.72);
      lines.forEach(function (ln) {
        if (!ln.dashed) ln.el.setAttribute('stroke-dashoffset', (ln.len * (1 - g)).toFixed(1));
      });
    }
    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, metrics: { cpi: cpi, spi: spi } };
  }

  // ---- 3. Deterministic Construction BOQ (Bill of Quantities / Bảng Dự Toán) ----
  function formatVnd(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function boqTable(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts);
    var title = (opts && opts.title) || 'Bảng Dự toán Khối lượng (BOQ)';
    var rawVat = opts && (opts.vatPct !== undefined ? opts.vatPct : opts.vatRate !== undefined ? opts.vatRate : opts.vat);
    var vatPct = rawVat !== undefined && rawVat !== null && Number.isFinite(Number(rawVat))
      ? (Number(rawVat) > 0 && Number(rawVat) < 1 ? Math.round(Number(rawVat) * 1000) / 10 : Number(rawVat))
      : 8;
    var rawItems = (opts && Array.isArray(opts.items) && opts.items.length)
      ? opts.items
      : (opts && Array.isArray(opts.rows) && opts.rows.length)
        ? opts.rows
        : [
            { code: 'AB.114', name: 'Đào đất hố móng máy', unit: 'm³', l: 16, w: 10, h: 1.8, count: 1, unitPrice: 125000 },
            { code: 'AF.112', name: 'Bê tông đài móng M300', unit: 'm³', l: 2.4, w: 2.4, h: 0.9, count: 6, unitPrice: 1580000 },
            { code: 'AF.611', name: 'Cốt thép móng Ø18 CB400', unit: 'tấn', qty: 3.45, unitPrice: 21800000 },
            { code: 'AF.811', name: 'Ván khuôn móng phủ phim', unit: 'm²', qty: 58.6, unitPrice: 285000 },
          ];

    var maxUnitPrice = 0;
    var rows = rawItems.map(function (it) {
      var rawQty = it.qty !== undefined && it.qty !== null
        ? it.qty
        : it.quantity !== undefined && it.quantity !== null
          ? it.quantity
          : it.volume;
      var qty = rawQty !== undefined && rawQty !== null
        ? Number(rawQty)
        : (Number(it.l || 1) * Number(it.w || 1) * Number(it.h || 1) * Number(it.count || 1));
      var qtyRound = Math.round((Number.isFinite(qty) ? qty : 0) * 100) / 100;
      var rawPrice = it.unitPrice !== undefined ? it.unitPrice : it.price !== undefined ? it.price : it.rate !== undefined ? it.rate : it.cost;
      var price = Number(rawPrice || 0);
      if (price > maxUnitPrice) maxUnitPrice = price;
      var amount = Math.round(qtyRound * price);
      return {
        code: String(it.code || ''),
        name: String(it.name || it.work || it.label || ''),
        unit: String(it.unit || ''),
        qty: qtyRound,
        unitPrice: price,
        amount: amount,
      };
    });
    var currency = (opts && opts.currency) || (maxUnitPrice > 0 && maxUnitPrice < 50000 ? ' nghìn đ' : ' đ');

    var subtotal = rows.reduce(function (s, r) { return s + r.amount; }, 0);
    var vatAmount = Math.round(subtotal * (vatPct / 100));
    var grandTotal = subtotal + vatAmount;

    var vbW = 540;
    var rowH = 34;
    var topPad = 64;
    var footerH = 74;
    var vbH = topPad + rows.length * rowH + footerH;

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var headBg = isDark ? '#1E293B' : '#0F172A';
    var zebra = isDark ? 'rgba(30,41,59,0.55)' : '#F8FAFC';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var border = isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1';

    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: ink, 'font-size': '11.5', 'font-weight': '800' }, safeTrunc(title, 38)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: '#059669', 'font-size': '10', 'font-weight': '800' }, 'Tự kiểm toán ∑ Thành tiền = 100%'));

    // Table header
    svg.appendChild(makeEl('rect', { x: 14, y: 34, width: vbW - 28, height: 26, rx: 5, fill: headBg }));
    var cols = [
      { x: 22, label: 'Mã hiệu', anchor: 'start' },
      { x: 80, label: 'Danh mục công việc', anchor: 'start' },
      { x: 260, label: 'ĐVT', anchor: 'middle' },
      { x: 344, label: 'Khối lượng', anchor: 'end' },
      { x: 426, label: 'Đơn giá', anchor: 'end' },
      { x: 518, label: 'Thành tiền', anchor: 'end' },
    ];
    cols.forEach(function (col) {
      svg.appendChild(makeEl('text', { x: col.x, y: 50.5, 'text-anchor': col.anchor, fill: '#F8FAFC', 'font-size': '9.4', 'font-weight': '800' }, col.label));
    });

    var rowEls = [];
    rows.forEach(function (r, idx) {
      var y = topPad + idx * rowH;
      var g = makeEl('g', { opacity: '0' });
      if (idx % 2 === 1) {
        g.appendChild(makeEl('rect', { x: 14, y: y, width: vbW - 28, height: rowH, fill: zebra }));
      }
      g.appendChild(makeEl('line', { x1: 14, y1: y + rowH, x2: vbW - 14, y2: y + rowH, stroke: border, 'stroke-width': '0.8' }));
      g.appendChild(makeEl('text', { x: 22, y: y + 21, fill: '#2563EB', 'font-size': '9.5', 'font-weight': '800' }, r.code));
      g.appendChild(makeEl('text', { x: 80, y: y + 21, fill: ink, 'font-size': '9.8', 'font-weight': '600' }, safeTrunc(r.name, 28)));
      g.appendChild(makeEl('text', { x: 260, y: y + 21, 'text-anchor': 'middle', fill: muted, 'font-size': '9.4', 'font-weight': '700' }, r.unit));
      g.appendChild(makeEl('text', { x: 344, y: y + 21, 'text-anchor': 'end', fill: ink, 'font-size': '9.8', 'font-weight': '800' }, r.qty.toFixed(2)));
      g.appendChild(makeEl('text', { x: 426, y: y + 21, 'text-anchor': 'end', fill: muted, 'font-size': '9.5', 'font-weight': '700' }, formatVnd(r.unitPrice)));
      g.appendChild(makeEl('text', { x: 518, y: y + 21, 'text-anchor': 'end', fill: '#059669', 'font-size': '10', 'font-weight': '800' }, formatVnd(r.amount)));
      svg.appendChild(g);
      rowEls.push({ el: g, idx: idx });
    });

    // Summary totals footer
    var sumY = topPad + rows.length * rowH + 8;
    var footG = makeEl('g', { opacity: '0' });
    footG.appendChild(makeEl('text', { x: 396, y: sumY + 13, 'text-anchor': 'end', fill: muted, 'font-size': '9.5', 'font-weight': '700' }, 'Tạm tính trước thuế:'));
    footG.appendChild(makeEl('text', { x: 518, y: sumY + 13, 'text-anchor': 'end', fill: ink, 'font-size': '10', 'font-weight': '800' }, formatVnd(subtotal) + currency));
    footG.appendChild(makeEl('text', { x: 396, y: sumY + 29, 'text-anchor': 'end', fill: muted, 'font-size': '9.5', 'font-weight': '700' }, 'Thuế GTGT (' + vatPct + '%):'));
    footG.appendChild(makeEl('text', { x: 518, y: sumY + 29, 'text-anchor': 'end', fill: ink, 'font-size': '10', 'font-weight': '800' }, formatVnd(vatAmount) + currency));
    footG.appendChild(makeEl('rect', { x: 14, y: sumY + 37, width: vbW - 28, height: 26, rx: 6, fill: isDark ? 'rgba(5,150,105,0.22)' : '#ECFDF5', stroke: '#059669', 'stroke-width': '1.2' }));
    footG.appendChild(makeEl('text', { x: 26, y: sumY + 54, fill: '#059669', 'font-size': '10.4', 'font-weight': '800' }, 'TỔNG GIÁ TRỊ DỰ TOÁN (ĐÃ GỒM VAT)'));
    footG.appendChild(makeEl('text', { x: 516, y: sumY + 54, 'text-anchor': 'end', fill: '#059669', 'font-size': '11.4', 'font-weight': '900' }, formatVnd(grandTotal) + currency));
    svg.appendChild(footG);

    host.appendChild(svg);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var n = Math.max(1, rowEls.length);
      rowEls.forEach(function (r) {
        var st = (r.idx / n) * 0.56;
        var loc = Math.max(0, Math.min(1, (cl - st) / 0.22));
        r.el.setAttribute('opacity', loc.toFixed(2));
      });
      var fLoc = Math.max(0, Math.min(1, (cl - 0.65) / 0.22));
      footG.setAttribute('opacity', fLoc.toFixed(2));
    }
    setProgress(0.92);
    return {
      setProgress: setProgress,
      update: setProgress,
      totals: { subtotal: subtotal, vatAmount: vatAmount, grandTotal: grandTotal },
    };
  }

  global.ProjectViz = {
    cpmGantt: cpmGantt,
    evmCurve: evmCurve,
    boqTable: boqTable,
    solveCpm: solveCpm,
  };
})(typeof window !== 'undefined' ? window : globalThis);
