/* AI Lecture Video Studio — Offline Tourism, Hotel & F&B Management Engine (HospitalityViz)
 * Browser models and diagrams for:
 *   1. HospitalityViz.tableSetting — 5-Star European Fine-Dining / Asian Banquet cm blueprint
 *   2. HospitalityViz.tourCosting  — Tour Operator Net/Gross/FOC/Break-Even Pricing Calculator
 *   3. HospitalityViz.revparKpi    — Hotel Revenue Management (Occupancy%, ADR, RevPAR = ADR × Occ)
 * Locally bundled. Scene controllers support window.__seek(p).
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
    function readNumber(record, names) {
      var result = null;
      names.forEach(function (key) {
        var raw = record[key];
        if (raw === undefined || raw === null) return;
        if ((typeof raw !== 'number' && typeof raw !== 'string') || !String(raw).trim() ||
            !Number.isFinite(Number(raw)) || Number(raw) < 0) {
          throw new Error('Giá tour: giá trị không hợp lệ (' + key + ').');
        }
        var value = Number(raw);
        if (result !== null && result !== value) throw new Error('Giá tour: dữ liệu mâu thuẫn (' + key + ').');
        result = value;
      });
      return result;
    }
    var pax = readNumber(opts, ['pax', 'guests']);
    var foc = readNumber(opts, ['foc', 'freePax']);
    var markup = readNumber(opts, ['markupPct', 'marginPct', 'profitPct']);
    if ((pax !== null && !Number.isSafeInteger(pax)) || (foc !== null && !Number.isSafeInteger(foc))) {
      throw new Error('Giá tour: số khách phải là số nguyên.');
    }
    var rawItems = opts.items === undefined ? opts.costs : opts.items;
    if (rawItems != null && !Array.isArray(rawItems)) throw new Error('Giá tour: danh sách chi phí không hợp lệ.');
    var items = (rawItems || []).map(function (row) {
      if (!row || typeof row !== 'object') throw new Error('Giá tour: dòng chi phí không hợp lệ.');
      var name = String(row.name || row.label || row.item || row.title || '').trim();
      var cost = readNumber(row, ['cost','amount','price','value']);
      var mode = String(row.mode || row.type || row.category || '').toLowerCase().trim();
      if (/^(fixed|cố định|theo đoàn|đoàn|total)$/.test(mode)) mode = 'fixed';
      else if (/^(per[- ]pax|per[- ]person|variable|biến đổi|theo khách|mỗi khách)$/.test(mode)) mode = 'per-pax';
      else if (mode) throw new Error('Giá tour: loại chi phí không rõ ở dòng ' + name + '.');
      if (typeof row.isFixed === 'boolean') {
        var explicit = row.isFixed ? 'fixed' : 'per-pax';
        if (mode && mode !== explicit) throw new Error('Giá tour: loại chi phí mâu thuẫn ở dòng ' + name + '.');
        mode = explicit;
      }
      return {name:name, mode:mode || null, cost:cost};
    });
    var complete = items.length > 0 && items.every(function (it) { return it.mode && it.cost !== null; });
    var fixed = null, variable = null;
    if (complete) {
      fixed = 0;
      variable = 0;
      items.forEach(function (it) {
        if (it.mode === 'fixed') fixed += it.cost;
        else variable += it.cost;
      });
    }
    var unit = String(opts.unit || opts.currency || '').trim();
    var total = complete && pax !== null && (variable === 0 || foc !== null)
      ? fixed + variable * (pax + (foc || 0)) : null;
    var net = pax > 0 && total !== null ? total / pax : null;
    var price = net !== null && markup !== null ? net * (100 + markup) / 100 : null;
    // Quote in the currency's smallest unit. Generic classroom units keep the unrounded price.
    var decimals = null;
    if (/^(?:đ|đồng|vnd|₫)$/i.test(unit)) decimals = 0;
    else if (/^(?:nghìn đ(?:ồng)?|ngàn đ(?:ồng)?|k ?đ)$/i.test(unit)) decimals = 3;
    else if (/^[a-z]{3}$/i.test(unit)) decimals = new Intl.NumberFormat('vi', {style:'currency', currency:unit.toUpperCase()}).resolvedOptions().maximumFractionDigits;
    if (price !== null && decimals !== null) {
      // Shift the decimal exponent to avoid rounding 1.005 USD down to 1.00.
      var shifts = price.toString().split('e');
      price = Math.round(Number(shifts[0] + 'e' + ((Number(shifts[1]) || 0) + decimals))) / Math.pow(10, decimals);
    }
    var profit = price !== null ? price * pax - total : null;
    var breakEven = null;
    if (price !== null) {
      var overhead = fixed + variable * (foc || 0);
      var contribution = price - variable;
      if (contribution > 0) {
        var threshold = overhead / contribution;
        var nearest = Math.round(threshold);
        // Handle adjacent decimal representations at an integer crossing.
        if (Math.abs(threshold-nearest) <= Number.EPSILON * Math.max(1,threshold) * 4) threshold = nearest;
        breakEven = Math.max(1, Math.ceil(threshold));
      } else if (contribution === 0 && overhead === 0) breakEven = 1;
    }
    if ([fixed,variable,total,net,price,profit,breakEven].some(function (v) {return v !== null && !Number.isFinite(v);}) ||
        (breakEven !== null && !Number.isSafeInteger(breakEven))) throw new Error('Giá tour: kết quả vượt phạm vi số.');
    return {pax:pax, foc:foc, marginPct:markup, unit:unit ? ' ' + unit : ' đv tiền',
      totalFixed:fixed, varPerPerson:variable, totalNetCost:total, netPerPax:net, grossPerPax:price,
      profitPerPax:profit !== null ? profit / pax : null, totalProfit:profit, breakEvenPax:breakEven, items:items};
  }

  function tourCosting(target, opts) {
    var host = elOf(target);
    if (!host) return {setProgress:function () {}, update:function () {}};
    var c = themeColors(detectDark(host, opts));
    var m;
    try {
      m = computeTourCosting(opts);
    } catch (error) {
      host.textContent = error.message;
      (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(error.message);
      throw error;
    }
    var format = new Intl.NumberFormat('vi-VN', {maximumFractionDigits:6});
    var money = function (v) { return v === null ? 'Chưa xác định' : format.format(v) + m.unit; };
    // The phone player scales a 540px stage into the space left by player controls.
    if (!document.getElementById('hospitality-tour-layout')) {
      var style = document.createElement('style');
      style.id = 'hospitality-tour-layout';
      style.textContent = '@media(max-aspect-ratio:1/1){[data-vendor-viz="hospitality-tour"]{--tour-font:clamp(16px,4.2vw,32px);--tour-card:43%}}';
      document.head.appendChild(style);
    }
    var box = document.createElement('section');
    box.setAttribute('data-vendor-viz','hospitality-tour');
    box.style.cssText = 'box-sizing:border-box;width:100%;max-height:100%;overflow:auto;min-width:0;padding:clamp(8px,2vmin,18px);font:var(--tour-font,clamp(16px,2.6vmin,19px))/1.32 system-ui;color:' + c.ink + ';background:' + c.bg;
    function add(tag, parent, text, style) {
      var el = document.createElement(tag);
      el.textContent = text;
      el.style.cssText = style || '';
      parent.appendChild(el);
      return el;
    }
    add('strong', box, opts && opts.title || 'Chiết tính giá tour');
    var facts = [];
    if (m.pax !== null) facts.push(m.pax + ' khách trả tiền');
    if (m.foc !== null) facts.push(m.foc + ' khách miễn phí');
    if (m.marginPct !== null) facts.push('Cộng ' + format.format(m.marginPct) + '% trên giá vốn');
    if (facts.length) add('p', box, facts.join(' · '), 'margin:.3em 0;color:' + c.muted).setAttribute('data-tour-facts','');
    var rows = m.items.map(function (it) {
      var row = add('div', box, '', 'display:flex;align-items:baseline;gap:1em;padding:.28em 0;border-bottom:1px solid ' + c.border);
      row.setAttribute('data-tour-item','');
      add('span',row,it.name || 'Khoản chưa có tên','flex:1;overflow-wrap:anywhere');
      var basis = it.mode === 'fixed' ? '/đoàn' : it.mode === 'per-pax' ? '/người đi' : ' · chưa rõ cách tính';
      add('span',row,money(it.cost) + basis,'text-align:right');
      return row;
    });
    var missing = [];
    if (!m.items.length) missing.push('các khoản chi phí');
    if (m.items.some(function (it) {return it.cost === null || !it.mode;})) missing.push('số tiền và cách tính theo đoàn hoặc theo người');
    if (m.pax === null) missing.push('số khách trả tiền');
    if (m.foc === null && m.varPerPerson !== 0) missing.push('số khách miễn phí');
    if (m.marginPct === null) missing.push('tỷ lệ cộng trên giá vốn');
    if (missing.length) add('p',box,'Còn thiếu ' + missing.join(', ') + '.', 'color:' + c.accent);
    if (m.pax === 0) add('p',box,'Đoàn chưa có khách trả tiền để phân bổ giá vốn.');
    var totals = add('div', box, '', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--tour-card,155px)),1fr));gap:.45em;margin-top:.5em');
    function result(label, value) {
      var item = add('div',totals,'','padding:.35em .55em;border-radius:5px;background:' + c.panel);
      item.setAttribute('data-tour-result','');
      add('div',item,label,'font-size:1em;color:' + c.muted);
      add('strong',item,value);
    }
    if (m.totalNetCost !== null) result('Chi phí đoàn', money(m.totalNetCost));
    if (m.netPerPax !== null) result('Giá vốn / khách trả tiền', money(m.netPerPax));
    if (m.grossPerPax !== null) {
      result('Giá bán / khách trả tiền', money(m.grossPerPax));
      result('Lãi đoàn', money(m.totalProfit));
      result('Hòa vốn tại giá bán này', m.breakEvenPax === null ? 'Không đạt' : m.breakEvenPax + ' khách trả tiền');
    }
    host.replaceChildren(box);
    // Keep every cost in the document. During playback pan the overflow on the scene clock.
    function setProgress(value) {
      var p = clamp(Number(value) || 0,0,1);
      var overflow = box.scrollHeight - box.clientHeight;
      if (overflow > 0) box.scrollTop = overflow * p;
      rows.forEach(function (row,i) {
        row.style.fontWeight = Math.min(rows.length - 1,Math.floor(p * rows.length)) === i ? '650' : '400';
      });
    }
    setProgress(0);
    return {setProgress:setProgress, update:setProgress, metrics:m};
  }

  // ---- 3. Hotel Revenue Management KPI (Occupancy%, ADR, RevPAR = ADR × Occ%) ----
  function computeRevPar(opts) {
    opts = opts || {};
    function inputNumber(key, count) {
      if (opts[key] === undefined) return null;
      var raw = opts[key];
      var value = Number(raw);
      if ((typeof raw !== 'number' && typeof raw !== 'string') || String(raw).trim() === '' ||
          !Number.isFinite(value) || value < 0 || (count && !Number.isSafeInteger(value))) {
        throw new Error('RevPAR: dữ liệu không hợp lệ (' + key + ').');
      }
      return value;
    }
    function agrees(a, b) {
      return Math.abs(a - b) <= 8 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b), 1);
    }
    function agreesAtSourcePrecision(observed, supplied) {
      if (agrees(observed, supplied)) return true;
      var parts = String(supplied).toLowerCase().split('e');
      var decimals = Math.max(0, (parts[0].split('.')[1] || '').length - Number(parts[1] || 0));
      return agrees(Number(observed.toFixed(Math.min(15, decimals))), supplied);
    }
    var total = inputNumber('totalRooms', true);
    var sold = inputNumber('soldRooms', true);
    var revenue = inputNumber('roomRevenue');
    var adr = inputNumber('adr');
    var occupancy = null;
    ['occPct', 'occupancyPct', 'occupancy', 'occ'].forEach(function (key) {
      var value = inputNumber(key);
      if (value === null) return;
      if ((key === 'occupancy' || key === 'occ') && value <= 1) value *= 100;
      if (value > 100 || (occupancy !== null && !agrees(value, occupancy))) {
        throw new Error('RevPAR: tỷ lệ công suất phòng mâu thuẫn hoặc ngoài khoảng 0–100%.');
      }
      occupancy = value;
    });
    if (total !== null && sold !== null && sold > total) {
      throw new Error('RevPAR: số đêm phòng bán vượt số đêm phòng khả dụng.');
    }
    if (total === 0 && occupancy !== null) throw new Error('RevPAR: công suất không xác định khi quỹ phòng bằng 0.');
    if (total === 0) sold = 0;
    if (total !== null && total > 0 && sold !== null) {
      var observed = 100 * sold / total;
      if (occupancy !== null && !agreesAtSourcePrecision(observed, occupancy)) {
        throw new Error('RevPAR: công suất cung cấp không khớp số đêm phòng bán và khả dụng.');
      }
      occupancy = observed;
    } else if (total > 0 && occupancy !== null) {
      if (revenue !== null && adr !== null && occupancy > 0) {
        // Both reported rates may be rounded. Increasing sold raises occupancy
        // and lowers ADR, so the compatible integer counts form one interval.
        function compareCount(n) {
          var pct = n / total * 100;
          var price = revenue / n;
          var pctFits = agreesAtSourcePrecision(pct, occupancy);
          var priceFits = agreesAtSourcePrecision(price, adr);
          if ((!pctFits && pct < occupancy) || (!priceFits && price > adr)) return -1;
          return pctFits && priceFits ? 0 : 1;
        }
        var lo = 1, hi = total;
        while (lo < hi) {
          var mid = lo + Math.floor((hi - lo) / 2);
          if (compareCount(mid) < 0) lo = mid + 1;
          else hi = mid;
        }
        if (compareCount(lo) !== 0) throw new Error('RevPAR: công suất, ADR và doanh thu không tương thích với quỹ phòng.');
        if (lo === total || compareCount(lo + 1) !== 0) sold = lo;
        if (sold !== null) occupancy = sold / total * 100;
      } else {
        var implied = total * (occupancy / 100);
        if (agrees(implied, Math.round(implied))) sold = Math.round(implied);
      }
    }
    if ((sold === 0 && occupancy > 0) || (sold > 0 && occupancy === 0)) {
      throw new Error('RevPAR: công suất không khớp số đêm phòng bán.');
    }
    if (occupancy === 0) sold = 0;
    if (sold === 0) {
      if (revenue > 0) throw new Error('RevPAR: có doanh thu bán phòng khi số đêm phòng bán bằng 0.');
      revenue = 0;
      adr = null;
    } else if (sold !== null && revenue !== null) {
      var observedAdr = revenue / sold;
      if (adr !== null && !agreesAtSourcePrecision(observedAdr, adr)) {
        throw new Error('RevPAR: ADR không khớp doanh thu và số đêm phòng bán.');
      }
      adr = observedAdr;
    } else if (sold !== null && adr !== null) {
      revenue = sold * adr;
    } else if (adr === 0 && occupancy > 0 && revenue === null) {
      revenue = 0;
    }
    var revpar = null;
    if (total !== null && total > 0 && revenue !== null) revpar = revenue / total;
    else if (occupancy !== null && adr !== null) revpar = adr * (occupancy / 100);
    else if (occupancy === 0) revpar = 0;
    if ((revenue !== null && !Number.isFinite(revenue)) || (revpar !== null && !Number.isFinite(revpar))) {
      throw new Error('RevPAR: kết quả vượt phạm vi số hữu hạn.');
    }
    var currency = String(opts.unit || opts.currency || '').trim();
    return {totalRooms:total, soldRooms:sold, roomRevenue:revenue, occupancyPct:occupancy,
      adr:adr, revpar:revpar, unit:currency ? ' ' + currency : ' đv tiền'};
  }

  function revparKpi(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(host, opts);
    var c = themeColors(isDark);
    var m;
    try {
      m = computeRevPar(opts);
    } catch (error) {
      host.textContent = error.message;
      (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(error.message);
      throw error;
    }
    var title = (opts && opts.title) || 'Quản trị Doanh thu Khách sạn · Occupancy · ADR · RevPAR';

    var format = new Intl.NumberFormat('vi-VN', {maximumSignificantDigits: 8});
    function money(value) {
      return value === null ? 'Chưa đủ dữ liệu' : format.format(value) + m.unit;
    }
    var roomsKnown = m.soldRooms !== null && m.totalRooms !== null;
    var noSales = m.soldRooms === 0;
    var percent = m.occupancyPct === null ? '—' : format.format(m.occupancyPct) + '%';
    var cards = [
      {label:'Giá bình quân (ADR)', value:noSales ? 'Không xác định' : money(m.adr),
        detail:noSales ? 'Số đêm phòng bán bằng 0' : 'Doanh thu phòng ÷ đêm phòng bán', color:c.blue},
      {label:'Doanh thu mỗi đêm phòng khả dụng (RevPAR)', value:m.totalRooms === 0 ? 'Không xác định' : money(m.revpar),
        detail:m.totalRooms === 0 ? 'Quỹ phòng bằng 0' : 'Doanh thu phòng ÷ đêm phòng khả dụng', color:c.ok},
      {label:'Tổng doanh thu phòng trong kỳ', value:money(m.roomRevenue),
        detail:roomsKnown ? format.format(m.soldRooms) + ' đêm phòng bán / ' + format.format(m.totalRooms) + ' khả dụng' :
          (m.totalRooms === null ? 'Chưa có số đêm phòng khả dụng' : 'Quỹ phòng: ' + format.format(m.totalRooms) + ' đêm phòng'), color:c.accent}
    ];
    var svg = makeEl('svg', {
      'data-vendor-viz':'hospitality-revpar', role:'img', 'aria-label':title,
      width:'100%', height:'100%', preserveAspectRatio:'xMidYMid meet',
      style:'display:block;border-radius:12px;background:' + c.bg + ';font-family:system-ui,sans-serif;'
    });
    host.replaceChildren(svg);
    var heading = makeEl('text', {x:16, y:24, fill:c.ink, 'font-size':13, 'font-weight':750}, title);
    svg.appendChild(heading);
    var gauge = makeEl('g');
    var radius = 58, circumference = 2 * Math.PI * radius;
    gauge.appendChild(makeEl('circle', {r:radius, fill:'none', stroke:c.border, 'stroke-width':10}));
    var arc = makeEl('circle', {r:radius, fill:'none', stroke:c.teal, 'stroke-width':10,
      'stroke-dasharray':circumference, transform:'rotate(-90)', visibility:m.occupancyPct > 0 ? 'visible' : 'hidden'});
    gauge.appendChild(arc);
    var percentage = makeEl('text', {y:1, 'text-anchor':'middle', fill:c.ink, 'font-size':18, 'font-weight':800}, percent);
    gauge.appendChild(percentage);
    var occupancyLabel = makeEl('text', {y:87, 'text-anchor':'middle', fill:c.muted, 'font-size':15}, 'Công suất phòng');
    gauge.appendChild(occupancyLabel);
    svg.appendChild(gauge);
    var panels = cards.map(function (card) {
      var group = makeEl('g');
      var box = makeEl('rect', {height:69, rx:8, fill:c.panel, stroke:c.border});
      group.appendChild(box);
      var label = makeEl('text', {x:12, y:17, fill:c.muted, 'font-size':15, 'font-weight':600}, card.label);
      var value = makeEl('text', {x:12, y:42, fill:card.color, 'font-size':19, 'font-weight':800}, card.value);
      var detail = makeEl('text', {x:12, y:60, fill:c.muted, 'font-size':14}, card.detail);
      [label,value,detail].forEach(function (text) { group.appendChild(text); });
      svg.appendChild(group);
      return {group:group,box:box,text:[label,value,detail]};
    });
    // Scale a long numeric label to its panel while keeping every digit and its unit.
    function fit(label, width) {
      label.removeAttribute('textLength');
      if (label.getComputedTextLength() > width) {
        label.setAttribute('textLength', width);
        label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    }
    var singleCanvas = host.matches('.h5-body > .st-canvas') &&
      Array.from(host.parentElement.children).every(function (el) {
        return el === host || el.matches('.st-caption');
      });
    var lastLayout;
    function layout() {
      var bounds = host.getBoundingClientRect();
      // A single full-width model may use the free vertical space in a portrait
      // lecture. Keep embedded half-height panels constrained by their parent.
      var phoneStage = singleCanvas && global.innerHeight > global.innerWidth &&
        bounds.width > 0.8 * global.innerWidth;
      var portrait = phoneStage || bounds.height > bounds.width * 1.08;
      var mode = phoneStage ? 'phone' : portrait ? 'stacked' : 'wide';
      if (lastLayout === mode) return;
      lastLayout = mode;
      svg.style.height = phoneStage ? 'min(57vh, 142vw)' : '100%';
      var width = portrait ? 310 : 540;
      var panelWidth = portrait ? 282 : 316;
      svg.setAttribute('viewBox', portrait ? '0 0 310 440' : '0 0 540 278');
      gauge.setAttribute('transform', portrait ? 'translate(155 102)' : 'translate(102 151)');
      occupancyLabel.setAttribute('y', portrait ? 82 : 87);
      fit(percentage, 98);
      fit(heading, width - 32);
      panels.forEach(function (item,index) {
        item.group.setAttribute('transform', 'translate(' + (portrait ? 14 : 208) + ' ' +
          ((portrait ? 191 : 40) + index * (portrait ? 81 : 77)) + ')');
        item.box.setAttribute('width', panelWidth);
        item.text.forEach(function (label) {
          label.setAttribute('data-fit-width', panelWidth - 24);
          fit(label, panelWidth - 24);
        });
      });
    }
    function setProgress(p) {
      layout();
      // The gauge encodes the source percentage at every frame. Reveal the cards in sequence.
      arc.setAttribute('stroke-dashoffset', circumference * (1 - (m.occupancyPct || 0) / 100));
      var progress = clamp(Number(p) || 0, 0, 1);
      panels.forEach(function (item,i) {
        item.group.setAttribute('opacity', clamp((progress + 0.2 - i * 0.16) / 0.28, 0.4, 1));
      });
    }
    setProgress(0.92);
    return {setProgress:setProgress, update:setProgress, metrics:m};
  }

  global.HospitalityViz = {
    tableSetting: tableSetting,
    tourCosting: tourCosting,
    revparKpi: revparKpi,
    computeTourCosting: computeTourCosting,
    computeRevPar: computeRevPar,
  };
})(typeof window !== 'undefined' ? window : globalThis);
