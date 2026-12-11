/* AI Lecture Video Studio — Offline Tourism, Hotel & F&B Management Engine (HospitalityViz)
 * Deterministic 60fps SVG simulations for:
 *   1. HospitalityViz.tableSetting — 5-Star European Fine-Dining / Asian Banquet cm blueprint
 *   2. HospitalityViz.tourCosting  — Tour Operator Net/Gross/FOC/Break-Even Pricing Calculator
 *   3. HospitalityViz.revparKpi    — Hotel Revenue Management (Occupancy%, ADR, RevPAR = ADR × Occ)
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
  function parseRgbLum(str) {
    if (!str) return null;
    var m = String(str).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
    if (!m) return null;
    if (m[4] !== undefined && Number(m[4]) <= 0.18) return null;
    return 0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3];
  }
  function detectDark(host, opts) {
    if (opts && typeof opts.isDark === 'boolean') return opts.isDark;
    if (opts && typeof opts.dark === 'boolean') return opts.dark;
    try {
      var probes = [];
      if (host && host.closest) {
        var st = host.closest('.h5-stage');
        if (st) probes.push(st);
      }
      var qSt = document.querySelector('.h5-stage');
      if (qSt && probes.indexOf(qSt) === -1) probes.push(qSt);
      if (document.body) probes.push(document.body);
      for (var i = 0; i < probes.length; i++) {
        var lum = parseRgbLum(getComputedStyle(probes[i]).backgroundColor);
        if (lum !== null) return lum < 126;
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
      accent: isDark ? '#FBBF24' : '#B45309',
      teal: isDark ? '#2DD4BF' : '#0F766E',
      ok: isDark ? '#34D399' : '#047857',
      blue: isDark ? '#60A5FA' : '#1D4ED8',
      crimson: isDark ? '#F87171' : '#DC2626',
    };
  }
  function fmtNum(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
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

  // ---- 1. 5-Star F&B Table Setting Blueprint (cm ergonomic standard) ----
  function tableSetting(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var isDark = detectDark(host, opts);
    var c = themeColors(isDark);
    var rawStyle = String(opts.style || opts.mode || opts.type || opts.preset || '');
    var titleHint = String(opts.title || '');
    var isAsian =
      /asian|banquet[-_\s]*a|tiec[-_\s]*a|tiệc\s*á|bàn\s*á|á\s*đông|trung\s*hoa|đũa/i.test(rawStyle + ' ' + titleHint) &&
      !/^(?:european|european-fine|fine-dining|western)$/i.test(rawStyle.trim());
    var style = isAsian ? 'asian-banquet' : 'european-fine';
    var title = opts.title || (style === 'asian-banquet'
      ? 'Sơ đồ Set-up Bàn tiệc Á Đông 5 Sao (Chuẩn cm)'
      : 'Sơ đồ Set-up Bàn tiệc Âu Fine-Dining 5 Sao (Chuẩn cm)');

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      'data-vendor-viz': 'hospitality-table',
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.4', 'font-weight': '800' }, safeTrunc(title, 42)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: c.accent, 'font-size': '10', 'font-weight': '800' }, 'Mép bàn chuẩn: 2,0 cm'));

    // Tablecloth area (x: 24..374, y: 38..270)
    var tblX = 24, tblY = 38, tblW = 350, tblH = 232;
    var tblFill = isDark ? '#182235' : '#FAF6EE';
    var edgeY = tblY + tblH - 20; // y = 250
    svg.appendChild(makeEl('rect', { x: tblX, y: tblY, width: tblW, height: tblH, rx: 10, fill: tblFill, stroke: c.border, 'stroke-width': '1.4' }));
    svg.appendChild(makeEl('line', { x1: tblX + 10, y1: edgeY, x2: tblX + tblW - 10, y2: edgeY, stroke: c.crimson, 'stroke-width': '1.2', 'stroke-dasharray': '5 3' }));
    svg.appendChild(makeEl('text', { x: tblX + tblW / 2, y: tblY + tblH - 6, 'text-anchor': 'middle', fill: c.crimson, 'font-size': '8.4', 'font-weight': '800' }, 'Mép bàn (Khoảng cách chuẩn = 2,0 cm)'));

    // Center show plate placed at (200, 162), r = 45 -> spans y: 117..207, leaving y: 208..248 strictly above edgeY=250!
    var cx = tblX + 176, cy = tblY + 124;
    var groups = [];

    // 1. Center Show Plate + Napkin + 2cm Dimension Pill
    var gCenter = makeEl('g', { opacity: '1' });
    gCenter.appendChild(makeEl('circle', { cx: cx, cy: cy, r: '45', fill: isDark ? '#334155' : '#FFFFFF', stroke: '#B45309', 'stroke-width': '2.4' }));
    gCenter.appendChild(makeEl('circle', { cx: cx, cy: cy, r: '31', fill: 'none', stroke: c.border, 'stroke-width': '1.2' }));
    gCenter.appendChild(makeEl('rect', { x: cx - 15, y: cy - 20, width: 30, height: 40, rx: 3, fill: isDark ? '#1E3A5F' : '#FEF3C7', stroke: '#D97706', 'stroke-width': '1.2' }));
    gCenter.appendChild(makeEl('text', { x: cx, y: cy + 3, 'text-anchor': 'middle', fill: c.ink, 'font-size': '8.2', 'font-weight': '800' }, 'Đĩa chính'));
    // 2cm vertical dimension line (y: 208..249) with opaque pill badge at y=228
    gCenter.appendChild(makeEl('line', { x1: cx, y1: cy + 46, x2: cx, y2: edgeY - 1, stroke: c.crimson, 'stroke-width': '1.5' }));
    gCenter.appendChild(makeEl('rect', { x: cx - 17, y: cy + 58, width: 34, height: 14, rx: 4, fill: tblFill, stroke: c.crimson, 'stroke-width': '0.9' }));
    gCenter.appendChild(makeEl('text', { x: cx, y: cy + 68, 'text-anchor': 'middle', fill: c.crimson, 'font-size': '8.0', 'font-weight': '800' }, '2 cm'));
    svg.appendChild(gCenter);
    groups.push(gCenter);

    if (style === 'asian-banquet') {
      // Asian banquet: Rice bowl left, dipping saucer top-left, soup bowl top, chopsticks on rest + porcelain spoon right
      // Place labels cleanly outside small r<=24 bowl circles so circle-icon collision guard passes 100%!
      var gAsianL = makeEl('g', { opacity: '1' });
      // Rice bowl (left of show plate)
      gAsianL.appendChild(makeEl('circle', { cx: cx - 90, cy: cy + 2, r: '22', fill: isDark ? '#334155' : '#FFFFFF', stroke: '#0D9488', 'stroke-width': '1.9' }));
      gAsianL.appendChild(makeEl('circle', { cx: cx - 90, cy: cy + 2, r: '13', fill: 'none', stroke: c.border, 'stroke-width': '1.0' }));
      gAsianL.appendChild(makeEl('text', { x: cx - 90, y: cy + 36, 'text-anchor': 'middle', fill: c.ink, 'font-size': '8', 'font-weight': '800' }, 'Chén cơm'));
      // Dipping sauce dish (top-left)
      gAsianL.appendChild(makeEl('circle', { cx: cx - 90, cy: cy - 64, r: '14', fill: isDark ? '#334155' : '#FFFFFF', stroke: '#64748B', 'stroke-width': '1.5' }));
      gAsianL.appendChild(makeEl('circle', { cx: cx - 90, cy: cy - 64, r: '7', fill: 'rgba(217,119,6,0.22)', stroke: '#D97706', 'stroke-width': '0.9' }));
      gAsianL.appendChild(makeEl('text', { x: cx - 90, y: cy - 84, 'text-anchor': 'middle', fill: c.muted, 'font-size': '7.6', 'font-weight': '800' }, 'Chén chấm'));
      // Top soup bowl (above show plate, label strictly above circle at cy - 92)
      gAsianL.appendChild(makeEl('circle', { cx: cx, cy: cy - 68, r: '16', fill: isDark ? '#334155' : '#FFFFFF', stroke: '#D97706', 'stroke-width': '1.6' }));
      gAsianL.appendChild(makeEl('circle', { cx: cx, cy: cy - 68, r: '9.5', fill: 'none', stroke: c.border, 'stroke-width': '0.9' }));
      gAsianL.appendChild(makeEl('text', { x: cx, y: cy - 90, 'text-anchor': 'middle', fill: c.muted, 'font-size': '7.6', 'font-weight': '800' }, 'Chén súp'));
      svg.appendChild(gAsianL);
      groups.push(gAsianL);

      var gAsianR = makeEl('g', { opacity: '1' });
      // Chopsticks on porcelain rest + soup spoon
      gAsianR.appendChild(makeEl('rect', { x: cx + 62, y: cy + 20, width: 22, height: 6, rx: 2, fill: '#0D9488' }));
      gAsianR.appendChild(makeEl('line', { x1: cx + 68, y1: cy - 34, x2: cx + 68, y2: cy + 42, stroke: isDark ? '#FBBF24' : '#92400E', 'stroke-width': '2.8', 'stroke-linecap': 'round' }));
      gAsianR.appendChild(makeEl('line', { x1: cx + 77, y1: cy - 34, x2: cx + 77, y2: cy + 42, stroke: isDark ? '#FBBF24' : '#92400E', 'stroke-width': '2.8', 'stroke-linecap': 'round' }));
      gAsianR.appendChild(makeEl('ellipse', { cx: cx + 100, cy: cy - 20, rx: 6.5, ry: 11, fill: isDark ? '#CBD5E1' : '#FFFFFF', stroke: '#64748B', 'stroke-width': '1.4' }));
      gAsianR.appendChild(makeEl('line', { x1: cx + 100, y1: cy - 9, x2: cx + 100, y2: cy + 40, stroke: '#64748B', 'stroke-width': '2.8', 'stroke-linecap': 'round' }));
      gAsianR.appendChild(makeEl('text', { x: cx + 84, y: cy + 62, 'text-anchor': 'middle', fill: c.ink, 'font-size': '8', 'font-weight': '800' }, 'Đũa · Muỗng'));
      svg.appendChild(gAsianR);
      groups.push(gAsianR);
    } else {
      // European Fine-Dining: Left forks (outside-in), Right knives + soup spoon, Top dessert cutlery, Top-left B&B plate
      var gForks = makeEl('g', { opacity: '1' });
      [cx - 66, cx - 88].forEach(function (fx, fi) {
        gForks.appendChild(makeEl('line', { x1: fx, y1: cy - 28 + fi * 6, x2: fx, y2: cy + 44, stroke: isDark ? '#94A3B8' : '#64748B', 'stroke-width': '3.2', 'stroke-linecap': 'round' }));
        gForks.appendChild(makeEl('line', { x1: fx - 4, y1: cy - 30 + fi * 6, x2: fx + 4, y2: cy - 30 + fi * 6, stroke: isDark ? '#94A3B8' : '#64748B', 'stroke-width': '2.2' }));
      });
      gForks.appendChild(makeEl('text', { x: cx - 77, y: cy + 62, 'text-anchor': 'middle', fill: c.ink, 'font-size': '8', 'font-weight': '800' }, 'Nĩa (Trái)'));
      // Bread & Butter plate (top-left, clearly above forks)
      gForks.appendChild(makeEl('circle', { cx: cx - 110, cy: cy - 68, r: '19', fill: isDark ? '#334155' : '#FFFFFF', stroke: '#64748B', 'stroke-width': '1.6' }));
      gForks.appendChild(makeEl('line', { x1: cx - 101, y1: cy - 82, x2: cx - 101, y2: cy - 53, stroke: '#94A3B8', 'stroke-width': '2.2' }));
      gForks.appendChild(makeEl('text', { x: cx - 110, y: cy - 92, 'text-anchor': 'middle', fill: c.muted, 'font-size': '7.8', 'font-weight': '800' }, 'Đĩa B&B'));
      svg.appendChild(gForks);
      groups.push(gForks);

      var gKnives = makeEl('g', { opacity: '1' });
      [cx + 66, cx + 86].forEach(function (kx, ki) {
        gKnives.appendChild(makeEl('line', { x1: kx, y1: cy - 30 + ki * 6, x2: kx, y2: cy + 44, stroke: isDark ? '#CBD5E1' : '#475569', 'stroke-width': '3.4', 'stroke-linecap': 'round' }));
      });
      gKnives.appendChild(makeEl('ellipse', { cx: cx + 108, cy: cy - 18, rx: 6.5, ry: 10.5, fill: '#94A3B8' }));
      gKnives.appendChild(makeEl('line', { x1: cx + 108, y1: cy - 7, x2: cx + 108, y2: cy + 42, stroke: isDark ? '#94A3B8' : '#64748B', 'stroke-width': '2.8', 'stroke-linecap': 'round' }));
      gKnives.appendChild(makeEl('text', { x: cx + 88, y: cy + 62, 'text-anchor': 'middle', fill: c.ink, 'font-size': '8', 'font-weight': '800' }, 'Dao · Thìa (Phải)'));
      // Top dessert spoon & fork (strictly above show plate y=117)
      gKnives.appendChild(makeEl('line', { x1: cx - 30, y1: cy - 68, x2: cx + 30, y2: cy - 68, stroke: isDark ? '#94A3B8' : '#64748B', 'stroke-width': '2.4', 'stroke-linecap': 'round' }));
      gKnives.appendChild(makeEl('line', { x1: cx - 30, y1: cy - 78, x2: cx + 30, y2: cy - 78, stroke: isDark ? '#94A3B8' : '#64748B', 'stroke-width': '2.4', 'stroke-linecap': 'round' }));
      gKnives.appendChild(makeEl('text', { x: cx, y: cy - 88, 'text-anchor': 'middle', fill: c.muted, 'font-size': '7.8', 'font-weight': '800' }, 'Bộ Tráng miệng'));
      svg.appendChild(gKnives);
      groups.push(gKnives);
    }

    // 3-Glass Cluster (Top-Right): Water Goblet, Red Wine, White Wine / Tea (45° diagonal)
    var gGlass = makeEl('g', { opacity: '1' });
    var glasses = style === 'asian-banquet'
      ? [
          { x: cx + 68, y: cy - 82, r: 14.5, col: isDark ? '#38BDF8' : '#0284C7', lbl: 'Nước' },
          { x: cx + 98, y: cy - 66, r: 14, col: isDark ? '#F87171' : '#BE123C', lbl: 'Rượu' },
          { x: cx + 126, y: cy - 48, r: 13.5, col: isDark ? '#34D399' : '#047857', lbl: 'Trà' },
        ]
      : [
          { x: cx + 68, y: cy - 82, r: 14.5, col: isDark ? '#38BDF8' : '#0284C7', lbl: 'Nước' },
          { x: cx + 98, y: cy - 66, r: 14, col: isDark ? '#F87171' : '#BE123C', lbl: 'V.Đỏ' },
          { x: cx + 126, y: cy - 48, r: 13.5, col: isDark ? '#FBBF24' : '#B45309', lbl: 'V.Trắng' },
        ];
    glasses.forEach(function (gl) {
      gGlass.appendChild(makeEl('circle', { cx: gl.x, cy: gl.y, r: gl.r, fill: isDark ? 'rgba(56,189,248,0.12)' : 'rgba(56,189,248,0.14)', stroke: gl.col, 'stroke-width': '1.9' }));
      gGlass.appendChild(makeEl('text', { x: gl.x, y: gl.y + 2.8, 'text-anchor': 'middle', fill: gl.col, 'font-size': '6.8', 'font-weight': '800' }, gl.lbl));
    });
    svg.appendChild(gGlass);
    groups.push(gGlass);

    // Right Standard Rules Panel (x: 386..524)
    svg.appendChild(makeEl('rect', { x: 386, y: 38, width: 138, height: 232, rx: 10, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));
    svg.appendChild(makeEl('text', { x: 396, y: 58, fill: c.accent, 'font-size': '9.6', 'font-weight': '800' }, style === 'asian-banquet' ? 'QUY CHUẨN TIỆC Á 5★' : 'QUY CHUẨN TIỆC ÂU 5★'));
    var rules = style === 'asian-banquet'
      ? ['1. Đĩa cách mép bàn 2 cm', '2. Chén cơm đặt bên trái', '3. Đũa + muỗng bên phải', '4. Đũa đặt trên gác đũa', '5. Nước · Rượu · Trà 45°']
      : ['1. Cách mép bàn chuẩn 2 cm', '2. Nĩa trái · Dao & thìa phải', '3. Lưỡi dao quay vào đĩa', '4. Dùng từ ngoài vào trong', '5. Cụm 3 ly xếp chéo 45°'];
    rules.forEach(function (rTxt, idx) {
      svg.appendChild(makeEl('text', { x: 396, y: 84 + idx * 34, fill: c.ink, 'font-size': '8.7', 'font-weight': '700' }, rTxt));
    });
    svg.appendChild(makeEl('text', { x: 16, y: vbH - 12, fill: c.muted, 'font-size': '9.2', 'font-weight': '700' },
      'Khoảng cách tiêu chuẩn giữa 2 tâm ghế: 60–75 cm · Thứ tự phục vụ chuẩn quốc tế'));

    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      groups.forEach(function (g, i) {
        var loc = clamp((cl + 0.18 - i * 0.15) / 0.28, 0.25, 1);
        g.setAttribute('opacity', loc.toFixed(2));
      });
    }
    setProgress(0.92);
    return { setProgress: setProgress, update: setProgress };
  }

  // ---- 2. Tour Operator Pricing & Break-Even Calculator ----
  function computeTourCosting(opts) {
    opts = opts || {};
    var pax = Math.max(1, Math.round(Number(opts.pax !== undefined ? opts.pax : opts.guests !== undefined ? opts.guests : 20) || 20));
    var foc = Math.max(0, Math.round(Number(opts.foc !== undefined ? opts.foc : opts.freePax !== undefined ? opts.freePax : 1) || 0));
    var marginPct = Number(
      opts.marginPct !== undefined ? opts.marginPct :
      opts.markupPct !== undefined ? opts.markupPct :
      opts.profitPct !== undefined ? opts.profitPct : 15
    );
    if (!Number.isFinite(marginPct) || marginPct < 0) marginPct = 15;

    var rawList = (Array.isArray(opts.items) && opts.items.length)
      ? opts.items
      : (Array.isArray(opts.costs) && opts.costs.length)
        ? opts.costs
        : [
            { name: 'Xe du lịch + Xăng dầu (3N2Đ)', mode: 'fixed', cost: 14000000 },
            { name: 'Hướng dẫn viên suốt tuyến', mode: 'fixed', cost: 4500000 },
            { name: 'Khách sạn 4★ (2 đêm/khách)', mode: 'per-pax', cost: 1600000 },
            { name: 'Ăn uống + Vé tham quan', mode: 'per-pax', cost: 1250000 },
          ];

    var hasAnyExplicitMode = rawList.some(function (it) {
      return it && (it.mode !== undefined || it.type !== undefined || it.category !== undefined || typeof it.isFixed === 'boolean');
    });

    var normItems = rawList.map(function (it) {
      var nm = String((it && (it.name || it.label || it.item || it.title)) || 'Hạng mục');
      var rawC = Number(it && (it.cost !== undefined ? it.cost : it.amount !== undefined ? it.amount : it.price !== undefined ? it.price : it.value)) || 0;
      var mRaw = String((it && (it.mode || it.type || it.category)) || '').toLowerCase();
      var isFixed = Boolean(it && it.isFixed === true) || /fixed|cố\s*định|đoàn|total/.test(mRaw);
      if (!hasAnyExplicitMode) {
        isFixed = /thuê\s*xe|\bxe\s*\d+|vận\s*chuyển|hướng\s*dẫn\s*viên|\bhdv\b|tàu\s*riêng|cano|điều\s*hành|gala|âm\s*thanh/i.test(nm);
      }
      return { name: nm, mode: isFixed ? 'fixed' : 'per-pax', cost: rawC };
    });

    var maxCost = 0;
    normItems.forEach(function (it) { if (it.cost > maxCost) maxCost = it.cost; });
    var unit = String(opts.unit || opts.currency || '');
    if (!unit) {
      if (maxCost > 0 && maxCost < 1500 && /usd|\$/i.test(String(opts.title || ''))) unit = ' USD';
      else if (maxCost > 0 && maxCost < 50000) unit = 'k đ';
      else unit = ' đ';
    } else if (unit.charAt(0) !== ' ') {
      unit = ' ' + unit;
    }

    var totalFixed = 0, varPerPerson = 0;
    normItems.forEach(function (it) {
      if (it.mode === 'fixed') totalFixed += it.cost;
      else varPerPerson += it.cost;
    });
    var totalTravelers = pax + foc;
    var totalNetCost = totalFixed + varPerPerson * totalTravelers;
    var netPerPax = Math.round(totalNetCost / pax);
    var grossPerPax = Math.round(netPerPax * (1 + marginPct / 100));
    var profitPerPax = grossPerPax - netPerPax;
    var totalProfit = profitPerPax * pax;
    var contribPerPax = Math.max(1, grossPerPax - varPerPerson);
    var breakEvenPax = totalFixed > 0
      ? Math.ceil((totalFixed + varPerPerson * foc) / contribPerPax)
      : Math.max(1, Math.ceil((varPerPerson * foc) / contribPerPax));

    return {
      pax: pax, foc: foc, marginPct: marginPct, unit: unit,
      totalFixed: totalFixed, varPerPerson: varPerPerson,
      netPerPax: netPerPax, grossPerPax: grossPerPax,
      profitPerPax: profitPerPax, totalProfit: totalProfit,
      breakEvenPax: breakEvenPax, items: normItems,
    };
  }

  function tourCosting(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(host, opts);
    var c = themeColors(isDark);
    var m = computeTourCosting(opts);
    var title = (opts && opts.title) || ('Chiết tính Giá Tour (' + m.pax + ' khách + ' + m.foc + ' FOC)');

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      'data-vendor-viz': 'hospitality-tour',
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.4', 'font-weight': '800' }, safeTrunc(title, 38)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: c.ok, 'font-size': '10', 'font-weight': '800' },
      'Hòa vốn: ' + m.breakEvenPax + ' khách · Lãi: +' + m.marginPct + '%'));

    // Cost breakdown rows (up to 5 items)
    var visibleItems = m.items.slice(0, 5);
    var rowStep = visibleItems.length >= 5 ? 32 : 34;
    var y0 = 40;
    var rowEls = [];
    visibleItems.forEach(function (it, idx) {
      var y = y0 + idx * rowStep;
      var perPaxShare = it.mode === 'fixed' ? Math.round(it.cost / m.pax) : Math.round((it.cost * (m.pax + m.foc)) / m.pax);
      var g = makeEl('g', { opacity: '1' });
      g.appendChild(makeEl('rect', { x: 16, y: y, width: vbW - 32, height: 28, rx: 6, fill: c.panel, stroke: c.border, 'stroke-width': '0.9' }));
      g.appendChild(makeEl('rect', { x: 23, y: y + 6, width: 54, height: 16, rx: 4, fill: it.mode === 'fixed' ? 'rgba(37,99,235,0.16)' : 'rgba(13,148,136,0.16)' }));
      g.appendChild(makeEl('text', { x: 50, y: y + 17, 'text-anchor': 'middle', fill: it.mode === 'fixed' ? c.blue : c.teal, 'font-size': '8.0', 'font-weight': '800' }, it.mode === 'fixed' ? 'CỐ ĐỊNH' : 'BIẾN ĐỔI'));
      g.appendChild(makeEl('text', { x: 85, y: y + 17.5, fill: c.ink, 'font-size': '9.4', 'font-weight': '700' }, safeTrunc(it.name, 26)));
      g.appendChild(makeEl('text', { x: 388, y: y + 17.5, 'text-anchor': 'end', fill: c.muted, 'font-size': '9.0', 'font-weight': '700' }, fmtNum(it.cost) + m.unit));
      g.appendChild(makeEl('text', { x: 514, y: y + 17.5, 'text-anchor': 'end', fill: c.ink, 'font-size': '9.6', 'font-weight': '800' }, fmtNum(perPaxShare) + m.unit + '/k'));
      svg.appendChild(g);
      rowEls.push({ el: g, idx: idx });
    });

    // Bottom 3 Pricing Summary Cards
    var sumY = 216;
    var cards = [
      { lbl: 'GIÁ NET / KHÁCH (' + m.pax + '+' + m.foc + ' FOC)', val: fmtNum(m.netPerPax) + m.unit, col: c.blue },
      { lbl: 'GIÁ BÁN GROSS (+' + m.marginPct + '%)', val: fmtNum(m.grossPerPax) + m.unit, col: c.ok },
      { lbl: 'TỔNG LÃI ĐOÀN (' + m.pax + ' KHÁCH)', val: fmtNum(m.totalProfit) + m.unit, col: c.accent },
    ];
    var sumG = makeEl('g', { opacity: '1' });
    cards.forEach(function (cd, i) {
      var cx = 16 + i * 172;
      sumG.appendChild(makeEl('rect', { x: cx, y: sumY, width: 164, height: 76, rx: 9, fill: c.panel, stroke: cd.col, 'stroke-width': '1.4' }));
      sumG.appendChild(makeEl('text', { x: cx + 10, y: sumY + 22, fill: c.muted, 'font-size': '8.0', 'font-weight': '800' }, safeTrunc(cd.lbl, 26)));
      sumG.appendChild(makeEl('text', { x: cx + 10, y: sumY + 52, fill: cd.col, 'font-size': cd.val.length > 13 ? '12.2' : '13.5', 'font-weight': '900' }, cd.val));
    });
    svg.appendChild(sumG);
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      rowEls.forEach(function (r) {
        r.el.setAttribute('opacity', clamp((cl + 0.16 - r.idx * 0.1) / 0.24, 0.25, 1).toFixed(2));
      });
      sumG.setAttribute('opacity', clamp((cl - 0.32) / 0.28, 0.3, 1).toFixed(2));
    }
    setProgress(0.92);
    return { setProgress: setProgress, update: setProgress, metrics: m };
  }

  // ---- 3. Hotel Revenue Management KPI (Occupancy%, ADR, RevPAR = ADR × Occ%) ----
  function computeRevPar(opts) {
    opts = opts || {};
    var rawOcc = opts.occPct !== undefined ? opts.occPct : opts.occupancyPct !== undefined ? opts.occupancyPct : opts.occupancy !== undefined ? opts.occupancy : opts.occ;
    var hasExplicitOcc = rawOcc !== undefined && rawOcc !== null && Number.isFinite(Number(rawOcc));
    var rawAdr = opts.adr !== undefined ? Number(opts.adr) : NaN;
    var hasExplicitAdr = Number.isFinite(rawAdr) && rawAdr > 0;
    var hasExplicitTotal = Boolean(opts.totalRooms !== undefined && Number(opts.totalRooms) > 0);
    var hasExplicitSold = Boolean(opts.soldRooms !== undefined && Number.isFinite(Number(opts.soldRooms)));
    var hasExplicitRev = Boolean(opts.roomRevenue !== undefined && Number.isFinite(Number(opts.roomRevenue)));

    var totalRooms = Math.max(1, Math.round(hasExplicitTotal ? Number(opts.totalRooms) : (hasExplicitOcc && !hasExplicitSold ? 100 : 120)));
    var occNum = hasExplicitOcc ? (Number(rawOcc) > 0 && Number(rawOcc) <= 1 ? Number(rawOcc) * 100 : Number(rawOcc)) : NaN;
    var soldRooms = hasExplicitSold
      ? clamp(Math.round(Number(opts.soldRooms)), 0, totalRooms)
      : hasExplicitOcc
        ? clamp(Math.round(totalRooms * (occNum / 100)), 0, totalRooms)
        : clamp(96, 0, totalRooms);
    var occupancyPct = hasExplicitOcc && !hasExplicitSold
      ? Math.round(clamp(occNum, 0, 100) * 100) / 100
      : Math.round((soldRooms / totalRooms) * 10000) / 100;

    var adr = hasExplicitAdr && !hasExplicitRev
      ? Math.round(rawAdr)
      : hasExplicitRev
        ? (soldRooms > 0 ? Math.round(Number(opts.roomRevenue) / soldRooms) : 0)
        : Math.round(240000000 / Math.max(1, soldRooms));
    var revpar = hasExplicitAdr && hasExplicitOcc && !hasExplicitRev
      ? Math.round(adr * (occupancyPct / 100))
      : hasExplicitRev
        ? Math.round(Number(opts.roomRevenue) / totalRooms)
        : Math.round((adr * soldRooms) / totalRooms);
    var roomRevenue = hasExplicitRev
      ? Math.max(0, Math.round(Number(opts.roomRevenue)))
      : hasExplicitAdr && hasExplicitOcc && !hasExplicitSold
        ? Math.round(revpar * totalRooms)
        : Math.round(adr * soldRooms);
    if (!hasExplicitAdr && soldRooms > 0) {
      adr = Math.round(roomRevenue / soldRooms);
    }

    var unit = String(opts.unit || opts.currency || '');
    if (!unit) {
      if (adr > 0 && adr <= 2500 && /usd|\$/i.test(String(opts.title || ''))) unit = ' USD';
      else if (adr > 0 && adr < 20000) unit = 'k đ';
      else unit = ' đ';
    } else if (unit.charAt(0) !== ' ') {
      unit = ' ' + unit;
    }

    return { totalRooms: totalRooms, soldRooms: soldRooms, roomRevenue: roomRevenue, occupancyPct: occupancyPct, adr: adr, revpar: revpar, unit: unit };
  }

  function revparKpi(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(host, opts);
    var c = themeColors(isDark);
    var m = computeRevPar(opts);
    var title = (opts && opts.title) || 'Quản trị Doanh thu Khách sạn · Occupancy · ADR · RevPAR';

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      'data-vendor-viz': 'hospitality-revpar',
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + c.bg + ';border:1px solid ' + c.border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(makeEl('text', { x: 16, y: 22, fill: c.ink, 'font-size': '11.4', 'font-weight': '800' }, safeTrunc(title, 40)));
    svg.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: c.ok, 'font-size': '10', 'font-weight': '800' },
      m.soldRooms + '/' + m.totalRooms + ' phòng khai thác'));

    // Left Circular Occupancy Gauge (cx=115, cy=148)
    var gcx = 115, gcy = 148, gr = 64, circ = 2 * Math.PI * gr;
    svg.appendChild(makeEl('circle', { cx: gcx, cy: gcy, r: gr, fill: 'none', stroke: isDark ? '#1E293B' : '#E2E8F0', 'stroke-width': '14' }));
    var occArc = makeEl('circle', {
      cx: gcx, cy: gcy, r: gr, fill: 'none', stroke: c.teal, 'stroke-width': '14', 'stroke-linecap': 'round',
      'stroke-dasharray': circ.toFixed(1), 'stroke-dashoffset': circ.toFixed(1),
      transform: 'rotate(-90 ' + gcx + ' ' + gcy + ')',
    });
    svg.appendChild(occArc);
    svg.appendChild(makeEl('text', { x: gcx, y: gcy - 2, 'text-anchor': 'middle', fill: c.ink, 'font-size': '21', 'font-weight': '900' }, m.occupancyPct.toFixed(1) + '%'));
    svg.appendChild(makeEl('text', { x: gcx, y: gcy + 17, 'text-anchor': 'middle', fill: c.muted, 'font-size': '9.2', 'font-weight': '800' }, 'CÔNG SUẤT PHÒNG'));
    svg.appendChild(makeEl('text', { x: gcx, y: gcy + 32, 'text-anchor': 'middle', fill: c.teal, 'font-size': '8.6', 'font-weight': '700' }, '(Occupancy Rate)'));

    // Right KPI Cards (ADR, RevPAR, Total Room Revenue)
    var cards = [
      { y: 48, lbl: 'GIÁ PHÒNG BÌNH QUÂN (ADR = Doanh thu ÷ Phòng bán)', val: fmtNum(m.adr) + m.unit, sub: fmtNum(m.roomRevenue) + m.unit + ' ÷ ' + m.soldRooms + ' phòng bán', col: c.blue },
      { y: 126, lbl: 'DOANH THU / PHÒNG KHẢ DỤNG (RevPAR = ADR × Occ%)', val: fmtNum(m.revpar) + m.unit, sub: fmtNum(m.adr) + m.unit + ' × ' + m.occupancyPct.toFixed(1) + '% = ' + fmtNum(m.revpar) + m.unit, col: c.ok },
      { y: 204, lbl: 'TỔNG DOANH THU BUỒNG PHÒNG TRONG KỲ', val: fmtNum(m.roomRevenue) + m.unit, sub: 'Quỹ phòng: ' + m.totalRooms + ' phòng · Trống: ' + (m.totalRooms - m.soldRooms) + ' phòng', col: c.accent },
    ];
    var cardEls = [];
    cards.forEach(function (cd, i) {
      var g = makeEl('g', { opacity: '1' });
      g.appendChild(makeEl('rect', { x: 214, y: cd.y, width: 310, height: 66, rx: 9, fill: c.panel, stroke: c.border, 'stroke-width': '1' }));
      g.appendChild(makeEl('rect', { x: 214, y: cd.y, width: 5, height: 66, rx: 2, fill: cd.col }));
      g.appendChild(makeEl('text', { x: 228, y: cd.y + 18, fill: c.muted, 'font-size': '8.2', 'font-weight': '800' }, safeTrunc(cd.lbl, 48)));
      g.appendChild(makeEl('text', { x: 228, y: cd.y + 42, fill: cd.col, 'font-size': '15.5', 'font-weight': '900' }, cd.val));
      g.appendChild(makeEl('text', { x: 228, y: cd.y + 57, fill: c.muted, 'font-size': '8.4', 'font-weight': '600' }, safeTrunc(cd.sub, 48)));
      svg.appendChild(g);
      cardEls.push({ el: g, idx: i });
    });

    svg.appendChild(makeEl('text', { x: 16, y: vbH - 12, fill: c.muted, 'font-size': '9.1', 'font-weight': '700' },
      'Công thức chuẩn Quản trị Doanh thu: RevPAR = ADR × Occupancy% ≡ Doanh thu phòng ÷ Tổng quỹ phòng'));
    host.appendChild(svg);

    function setProgress(p) {
      var cl = clamp(Number(p) || 0, 0, 1);
      var frac = (m.occupancyPct / 100) * clamp((cl + 0.15) / 0.65, 0.15, 1);
      occArc.setAttribute('stroke-dashoffset', (circ * (1 - frac)).toFixed(1));
      cardEls.forEach(function (it) {
        it.el.setAttribute('opacity', clamp((cl + 0.15 - it.idx * 0.16) / 0.26, 0.25, 1).toFixed(2));
      });
    }
    setProgress(0.92);
    return { setProgress: setProgress, update: setProgress, metrics: m };
  }

  global.HospitalityViz = {
    tableSetting: tableSetting,
    tourCosting: tourCosting,
    revparKpi: revparKpi,
    computeTourCosting: computeTourCosting,
    computeRevPar: computeRevPar,
  };
})(typeof window !== 'undefined' ? window : globalThis);
