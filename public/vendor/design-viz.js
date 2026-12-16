/* AI Lecture Video Studio — Offline Mathematical Graphic Design Engine (DesignViz)
 * 100% deterministic W3C WCAG 2.1 luminance contrast, HSL/RGB/CMYK color math,
 * 60-30-10 golden area palette, Cubic Bezier De Casteljau curves & Swiss 12-Col Type Grid.
 * Zero external CDN. 60fps window.__seek(p) compatible.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function elOf(t) {
    return typeof t === 'string' ? document.querySelector(t) : t;
  }

  function makeEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function safeTrunc(raw, maxLen) {
    var s = String(raw || '').trim();
    if (s.length <= maxLen) return s;
    var cut = s.slice(0, maxLen - 1);
    var op = cut.lastIndexOf('(');
    var cp = cut.lastIndexOf(')');
    if (op > cp && op > 4) {
      cut = cut.slice(0, op).trim();
    } else {
      var sp = cut.lastIndexOf(' ');
      if (sp > Math.floor(maxLen * 0.58)) cut = cut.slice(0, sp);
    }
    cut = cut.replace(/[\s·:—–\-+/×*=≈,;(→↔←]+$/, '').trim();
    return cut + '…';
  }

  function escHtml(raw) {
    return String(raw === undefined || raw === null ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function detectDark(opts, host) {
    if (opts && typeof opts.isDark === 'boolean') return opts.isDark;
    try {
      var probes = [
        host && host.closest ? host.closest('.h5-stage') : null,
        document.querySelector('.h5-stage'),
        document.body,
        document.documentElement,
      ];
      for (var i = 0; i < probes.length; i++) {
        var el = probes[i];
        if (!el) continue;
        var cs = getComputedStyle(el);
        var m = (cs.backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
        if (m && (m[4] === undefined || Number(m[4]) > 0.2)) {
          return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
        }
      }
    } catch (_) {}
    return false;
  }

  function hexToHue(hexStr, fallbackHue) {
    var rgb = hexToRgb(hexStr);
    var r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var d = max - min;
    if (d < 0.001) return fallbackHue;
    var h = 0;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return Math.round(((h * 60) % 360 + 360) % 360);
  }

  // ---- Pure Color Math (W3C WCAG 2.1 + HSL + CMYK) ----
  function opaqueHex(hex) {
    var s = typeof hex === 'string' ? hex.trim().replace(/^#/, '') : '';
    if (/^[0-9a-f]{3}$/i.test(s)) s = s.replace(/./g, function (digit) { return digit + digit; });
    if (!/^[0-9a-f]{6}$/i.test(s)) throw new TypeError('Cần màu sRGB dạng HEX 3 hoặc 6 chữ số.');
    return '#' + s.toUpperCase();
  }

  function hexToRgb(hex) {
    var n = parseInt(opaqueHex(hex).slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    function h(v) {
      var c = Math.max(0, Math.min(255, Math.round(v)));
      return (c < 16 ? '0' : '') + c.toString(16).toUpperCase();
    }
    return '#' + h(r) + h(g) + h(b);
  }

  function hslToRgb(h, s, l) {
    var hh = ((h % 360) + 360) % 360;
    var ss = Math.max(0, Math.min(100, s)) / 100;
    var ll = Math.max(0, Math.min(100, l)) / 100;
    var c = (1 - Math.abs(2 * ll - 1)) * ss;
    var x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
    var m = ll - c / 2;
    var r1 = 0, g1 = 0, b1 = 0;
    if (hh < 60) { r1 = c; g1 = x; }
    else if (hh < 120) { r1 = x; g1 = c; }
    else if (hh < 180) { g1 = c; b1 = x; }
    else if (hh < 240) { g1 = x; b1 = c; }
    else if (hh < 300) { r1 = x; b1 = c; }
    else { r1 = c; b1 = x; }
    return {
      r: Math.round((r1 + m) * 255),
      g: Math.round((g1 + m) * 255),
      b: Math.round((b1 + m) * 255),
    };
  }

  function rgbToCmyk(r, g, b) {
    var rp = r / 255, gp = g / 255, bp = b / 255;
    var k = 1 - Math.max(rp, gp, bp);
    if (k >= 0.9999) return { c: 0, m: 0, y: 0, k: 100 };
    return {
      c: Math.round(((1 - rp - k) / (1 - k)) * 100),
      m: Math.round(((1 - gp - k) / (1 - k)) * 100),
      y: Math.round(((1 - bp - k) / (1 - k)) * 100),
      k: Math.round(k * 100),
    };
  }

  function relLuminance(hex) {
    var rgb = hexToRgb(hex);
    function lin(v) {
      var c = v / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
  }

  function wcagRatio(fgHex, bgHex) {
    var l1 = relLuminance(fgHex);
    var l2 = relLuminance(bgHex);
    var hi = Math.max(l1, l2);
    var lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function wcagGrade(ratio) {
    if (ratio >= 7.0) return { grade: 'AAA', label: 'ĐẠT AAA', color: '#059669', pass: true };
    if (ratio >= 4.5) return { grade: 'AA', label: 'ĐẠT AA', color: '#2563EB', pass: true };
    if (ratio >= 3.0) return { grade: 'AA Large', label: 'CHỮ LỚN', color: '#D97706', pass: true };
    return { grade: 'FAIL', label: 'KHÔNG ĐẠT', color: '#DC2626', pass: false };
  }

  function ratioText(ratio) {
    var displayed = ratio.toFixed(2);
    var belowThreshold = [3, 4.5, 7].some(function (threshold) {
      return ratio < threshold && Number(displayed) === threshold;
    });
    return (belowThreshold ? '< ' : '') + displayed + ':1';
  }

  // ---- 1. W3C WCAG 2.1 Deterministic Contrast Auditor ----
  function fitColorPanel(host) {
    host.style.minWidth = '0';
    if (!host.parentElement || !host.parentElement.matches('.h5-stage')) return;
    host.style.alignSelf = 'stretch';
    if (!host.style.height) host.style.flexGrow = '1';
    host.style.display = 'flex';
    host.style.flexDirection = 'column';
  }

  function wcagContrast(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var demo = !opts || opts.pairs === undefined;
    if (!demo && (!Array.isArray(opts.pairs) || !opts.pairs.length || opts.pairs.length > 4)) {
      throw new RangeError('Mỗi cảnh cần 1–4 cặp màu. Hãy chia cảnh nếu có nhiều hơn.');
    }
    var rawPairs = !demo
      ? opts.pairs
      : [
          { fg: '#0F172A', bg: '#FAF8F3', label: 'Chữ chính trên Giấy kem', sample: 'Tiêu đề sắc nét' },
          { fg: '#FFFFFF', bg: '#1D4ED8', label: 'Nút hành động (CTA)', sample: 'Bắt đầu ngay' },
          { fg: '#94A3B8', bg: '#F1F5F9', label: 'Chữ xám nhạt (Lỗi)', sample: 'Khó đọc ngoài trời' },
        ];
    var titleTxt = [opts && opts.title, demo && 'Ví dụ minh họa'].filter(Boolean).join(' · ');

    host.innerHTML = '';
    var outer = document.createElement('div');
    outer.style.cssText =
      'display:flex;flex:1 1 auto;flex-direction:column;justify-content:center;gap:8px;width:100%;height:100%;padding:8px 10px;box-sizing:border-box;border-radius:12px;border:1px solid ' +
      (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';background:' + (isDark ? '#0B1324' : '#FFFDF9') +
      ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

    if (titleTxt) {
      var hdr = document.createElement('div');
      hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 2px;';
      hdr.innerHTML =
        '<span style="font-size:12px;font-weight:800;color:' + (isDark ? '#F8FAFC' : '#0F172A') + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(titleTxt) + '</span>' +
        '<span style="font-size:10px;font-weight:800;color:' + (isDark ? '#38BDF8' : '#0369A1') + ';white-space:nowrap;">W3C WCAG 2.1</span>';
      outer.appendChild(hdr);
    }

    fitColorPanel(host);
    var colsCss = rawPairs.length >= 4
      ? 'repeat(2,minmax(0,1fr))'
      : 'repeat(auto-fit,minmax(min(136px,100%),1fr))';
    var wrap = document.createElement('div');
    wrap.style.cssText = 'display:grid;grid-template-columns:' + colsCss + ';gap:9px;width:100%;flex:1;min-height:0;align-items:stretch;';

    var cards = [];
    rawPairs.forEach(function (pair, idx) {
      var fg = opaqueHex(pair.fg || pair.textColor || pair.foreground || pair.color);
      var bg = opaqueHex(pair.bg || pair.bgColor || pair.background);
      var ratio = wcagRatio(fg, bg);
      var info = wcagGrade(ratio);
      var fillPct = Math.min(100, Math.round((ratio / 21) * 100));
      var lblTxt = String(pair.label || pair.title || pair.name || ('Cặp màu ' + (idx + 1)));
      var sampleTxt = String(pair.sample || pair.text || lblTxt);

      var card = document.createElement('div');
      card.style.cssText =
        'display:flex;flex-direction:column;min-width:0;border-radius:10px;overflow:hidden;border:1.4px solid ' +
        (isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1') +
        ';background:' + (isDark ? '#0F172A' : '#FFFFFF') + ';';

      var preview = document.createElement('div');
      preview.setAttribute('data-design-pair', '1');
      preview.setAttribute('data-wcag-specimen', '1');
      preview.style.cssText =
        'flex:1;min-height:44px;padding:10px 8px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;background:' + bg + ';color:' + fg + ';';
      var big = document.createElement('div');
      big.textContent = info.grade;
      big.style.cssText = 'font-size:22px;font-weight:900;line-height:1.05;letter-spacing:0.01em;';
      var sub = document.createElement('div');
      sub.textContent = sampleTxt;
      sub.style.cssText = 'font-size:11.2px;font-weight:700;margin-top:3px;max-width:100%;overflow-wrap:anywhere;';
      preview.appendChild(big);
      preview.appendChild(sub);

      var meta = document.createElement('div');
      meta.style.cssText = 'padding:8px 9px;display:flex;flex-direction:column;gap:4px;min-width:0;background:' + (isDark ? '#111C33' : '#F8FAFC') + ';';

      var roleRow = document.createElement('div');
      roleRow.style.cssText = 'font-size:10.5px;font-weight:800;color:' + (isDark ? '#F8FAFC' : '#0F172A') + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      roleRow.textContent = lblTxt;

      var topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:4px;min-width:0;';
      var ratioEl = document.createElement('span');
      ratioEl.setAttribute('data-wcag-ratio', '1');
      ratioEl.style.cssText = 'font-size:14.5px;font-weight:900;color:' + (isDark && info.grade === 'AA' ? '#60A5FA' : info.color) + ';font-variant-numeric:tabular-nums;white-space:nowrap;';
      ratioEl.textContent = ratioText(ratio);
      var pill = document.createElement('span');
      pill.style.cssText = 'font-size:9.5px;font-weight:800;padding:2px 6px;border-radius:999px;background:' + info.color + ';color:#FFFFFF;white-space:nowrap;flex-shrink:0;';
      pill.textContent = info.label;
      topRow.appendChild(ratioEl);
      topRow.appendChild(pill);

      var hexRow = document.createElement('div');
      hexRow.style.cssText = 'font-size:9.6px;font-weight:700;color:' + (isDark ? '#94A3B8' : '#475569') + ';font-family:ui-monospace,SFMono-Regular,Menlo,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      hexRow.textContent = fg.toUpperCase() + ' / ' + bg.toUpperCase();

      var barBg = document.createElement('div');
      barBg.style.cssText = 'height:5px;border-radius:999px;background:' + (isDark ? '#1E293B' : '#E2E8F0') + ';overflow:hidden;';
      var barFill = document.createElement('div');
      barFill.style.cssText = 'height:100%;width:0%;border-radius:999px;background:' + info.color + ';';
      barBg.appendChild(barFill);

      meta.appendChild(roleRow);
      meta.appendChild(topRow);
      meta.appendChild(hexRow);
      meta.appendChild(barBg);

      card.appendChild(preview);
      card.appendChild(meta);
      wrap.appendChild(card);
      cards.push({ card: card, barFill: barFill, fillPct: fillPct });
    });

    outer.appendChild(wrap);
    host.appendChild(outer);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      cards.forEach(function (c, i) {
        var local = Math.max(0.2, Math.min(1, (cl + 0.1 - i * 0.1) / 0.48));
        c.card.style.transform = 'translateY(' + ((1 - local) * 12).toFixed(1) + 'px)';
        c.barFill.style.width = (c.fillPct * local).toFixed(1) + '%';
      });
    }
    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, computeRatio: wcagRatio };
  }

  // ---- 2. Mathematical 12-Segment Color Wheel + RGB/CMYK Inspector ----
  function colorWheel(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var o = opts || {};
    var baseHue = o.baseHue !== undefined
      ? Number(o.baseHue)
      : (o.hue !== undefined ? Number(o.hue) : ((o.baseColor || o.hex || o.color) ? hexToHue(o.baseColor || o.hex || o.color, 210) : 210));
    if (!Number.isFinite(baseHue)) baseHue = 210;
    baseHue = ((Math.round(baseHue) % 360) + 360) % 360;

    var explicitHarm = String(o.harmony || o.scheme || o.mode || '').toLowerCase().trim();
    var titleHarm = String(o.title || '').toLowerCase().trim();
    function parseHarmonyText(src) {
      if (!src) return '';
      if (/warm[\s-]*cool|nóng[\s–-]*lạnh|nhiệt\s*độ\s*màu/.test(src)) return 'warm-cool';
      if (/split|xen\s*kẽ|bổ\s*túc\s*tách/.test(src)) return 'split-comp';
      if (/square|bộ\s*bốn\s*vuông|vuông\s*góc|90°\s*đều/.test(src)) return 'square';
      if (/tetra|rect|chữ\s*nhật\s*đôi|bộ\s*bốn/.test(src)) return 'tetradic';
      if (/mono|đơn\s*sắc/.test(src)) return 'monochromatic';
      if (/tương\s*đồng.*bổ\s*túc|bổ\s*túc.*tương\s*đồng/.test(src)) return 'split-comp';
      if (/analog|tương\s*đồng/.test(src)) return 'analogous';
      if (/comp|bổ\s*túc/.test(src)) return 'complementary';
      if (/triad|bộ\s*ba|tam\s*giác/.test(src)) return 'triadic';
      return '';
    }
    // Always respect explicit opts.harmony BEFORE inferring from title!
    var harmony = parseHarmonyText(explicitHarm) || parseHarmonyText(titleHarm) || 'triadic';
    var showCmyk = !(o.showCmyk === false);
    var hasTitle = Boolean(o.title && String(o.title).trim());

    var HARMONY_DEFS = {
      analogous: { offsets: [0, 30, -30], badge1: 'Tương đồng', badge2: '±30° liền kề' },
      complementary: { offsets: [0, 180], badge1: 'Bổ túc', badge2: 'Đối xứng 180°' },
      triadic: { offsets: [0, 120, 240], badge1: 'Bộ ba', badge2: 'Tam giác 120°' },
      'split-comp': { offsets: [0, 150, 210], badge1: 'Bổ túc tách', badge2: '150° · 210°' },
      tetradic: { offsets: [0, 60, 180, 240], badge1: 'Bộ bốn', badge2: 'Chữ nhật đôi' },
      square: { offsets: [0, 90, 180, 270], badge1: 'Bộ bốn vuông', badge2: 'Góc 90° đều' },
      monochromatic: { offsets: [-10, 0, 10], lightnesses: [34, 54, 76], badge1: 'Đơn sắc', badge2: '3 Sắc độ L%' },
      'warm-cool': { offsets: [0, 30, 180, 210], fixedBaseHue: 15, badge1: 'Nóng – Lạnh', badge2: 'Đối cực Itten' },
    };
    var hDef = HARMONY_DEFS[harmony] || HARMONY_DEFS.triadic;
    if (typeof hDef.fixedBaseHue === 'number' && o.baseHue === undefined && o.hue === undefined && !o.baseColor) {
      baseHue = hDef.fixedBaseHue;
    }
    var offsets = hDef.offsets;

    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var cardBg = isDark ? '#111C33' : '#FFFFFF';
    var stageBg = isDark ? '#0B1324' : '#FFFDF9';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';

    var vbW = 512, vbH = 316;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      'data-vendor-viz': 'design-colorwheel',
      style: 'display:block;border-radius:12px;background:' + stageBg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    if (hasTitle) {
      svg.appendChild(makeEl('text', { x: 16, y: 21, fill: ink, 'font-size': '11.2', 'font-weight': '800' }, safeTrunc(o.title, 44)));
      svg.appendChild(makeEl('text', { x: vbW - 16, y: 21, 'text-anchor': 'end', fill: isDark ? '#38BDF8' : '#0369A1', 'font-size': '9.8', 'font-weight': '800' }, 'HSL · RGB · CMYK'));
    }

    var cx = 144, cy = hasTitle ? 172 : 158, rOut = 108, rIn = 56;

    // Draw 12 exact 30-degree sectors
    for (var i = 0; i < 12; i++) {
      var a1 = (i * 30 - 105) * Math.PI / 180;
      var a2 = ((i + 1) * 30 - 105) * Math.PI / 180;
      var x1o = cx + rOut * Math.cos(a1), y1o = cy + rOut * Math.sin(a1);
      var x2o = cx + rOut * Math.cos(a2), y2o = cy + rOut * Math.sin(a2);
      var x2i = cx + rIn * Math.cos(a2), y2i = cy + rIn * Math.sin(a2);
      var x1i = cx + rIn * Math.cos(a1), y1i = cy + rIn * Math.sin(a1);
      var d = [
        'M', x1o.toFixed(1), y1o.toFixed(1),
        'A', rOut, rOut, 0, 0, 1, x2o.toFixed(1), y2o.toFixed(1),
        'L', x2i.toFixed(1), y2i.toFixed(1),
        'A', rIn, rIn, 0, 0, 0, x1i.toFixed(1), y1i.toFixed(1), 'Z'
      ].join(' ');
      var rgb = hslToRgb(i * 30, 82, 52);
      svg.appendChild(makeEl('path', {
        d: d,
        fill: rgbToHex(rgb.r, rgb.g, rgb.b),
        stroke: stageBg,
        'stroke-width': '2',
      }));
    }

    // Geometry polygon + anchor dots (drawn BEFORE center badge so center text is 100% unobstructed!)
    var polyG = makeEl('g', { opacity: '0' });
    var pts = offsets.map(function (off, pIdx) {
      var h = harmony === 'monochromatic' ? baseHue : (((baseHue + off) % 360 + 360) % 360);
      var plotH = ((baseHue + off) % 360 + 360) % 360;
      var ang = (plotH - 90) * Math.PI / 180;
      var lStop = hDef.lightnesses ? hDef.lightnesses[pIdx] : 52;
      var rm = hDef.lightnesses ? (rIn + 11 + pIdx * 15.5) : ((rOut + rIn) / 2);
      var rgb = hslToRgb(h, 82, lStop);
      return {
        h: h,
        l: lStop,
        x: cx + rm * Math.cos(ang),
        y: cy + rm * Math.sin(ang),
        rgb: rgb,
        hex: rgbToHex(rgb.r, rgb.g, rgb.b),
        cmyk: rgbToCmyk(rgb.r, rgb.g, rgb.b),
      };
    });

    if (harmony === 'warm-cool') {
      // Draw Itten's Warm/Cool dividing axis across outer wheel
      var divA = (120 - 90) * Math.PI / 180;
      polyG.appendChild(makeEl('line', {
        x1: (cx - (rOut + 12) * Math.cos(divA)).toFixed(1),
        y1: (cy - (rOut + 12) * Math.sin(divA)).toFixed(1),
        x2: (cx + (rOut + 12) * Math.cos(divA)).toFixed(1),
        y2: (cy + (rOut + 12) * Math.sin(divA)).toFixed(1),
        stroke: ink,
        'stroke-width': '2',
        'stroke-dasharray': '5 4',
      }));
    } else if (pts.length >= 2 && harmony !== 'monochromatic') {
      var pStr = pts.map(function (pt) { return pt.x.toFixed(1) + ',' + pt.y.toFixed(1); }).join(' ');
      polyG.appendChild(makeEl(pts.length === 2 ? 'line' : 'polygon',
        pts.length === 2
          ? { x1: pts[0].x.toFixed(1), y1: pts[0].y.toFixed(1), x2: pts[1].x.toFixed(1), y2: pts[1].y.toFixed(1), stroke: ink, 'stroke-width': '2.4', 'stroke-dasharray': '5 3' }
          : { points: pStr, fill: 'none', stroke: ink, 'stroke-width': '2.4', 'stroke-linejoin': 'round' }
      ));
    }
    svg.appendChild(polyG);

    // Center badge (compact 2-line label guaranteed inside rIn = 52px!)
    svg.appendChild(makeEl('circle', { cx: cx, cy: cy, r: rIn - 4, fill: cardBg, stroke: border, 'stroke-width': '1.5' }));
    svg.appendChild(makeEl('text', { x: cx, y: cy - 3, 'text-anchor': 'middle', fill: ink, 'font-size': '10.6', 'font-weight': '800' }, hDef.badge1));
    svg.appendChild(makeEl('text', { x: cx, y: cy + 11, 'text-anchor': 'middle', fill: muted, 'font-size': '9.2', 'font-weight': '700' }, hDef.badge2));

    // Anchor dots on top of wheel rim
    var dotsG = makeEl('g', { opacity: '0' });
    pts.forEach(function (pt, idx) {
      var dotR = harmony === 'monochromatic' ? '5.8' : (idx === 0 ? '8.5' : '7');
      var ringR = harmony === 'monochromatic' ? '7.6' : (idx === 0 ? '11' : '9');
      dotsG.appendChild(makeEl('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: dotR, fill: pt.hex, stroke: '#FFFFFF', 'stroke-width': '2.2' }));
      dotsG.appendChild(makeEl('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: ringR, fill: 'none', stroke: ink, 'stroke-width': '1.2' }));
    });
    svg.appendChild(dotsG);

    // Right panel: exact HEX / RGB / CMYK technical cards (auto-compacts for 4-color tetradic/square!)
    var swatchNodes = [];
    var isFour = pts.length >= 4;
    var hCard = isFour ? 58 : (showCmyk ? 74 : 58);
    var gapY = isFour ? 7 : 10;
    var totalStackH = pts.length * hCard + (pts.length - 1) * gapY;
    var topZone = hasTitle ? 34 : 18;
    var cardY = Math.max(topZone, Math.round(topZone + (vbH - topZone - 12 - totalStackH) / 2));

    pts.forEach(function (pt, idx) {
      var cg = makeEl('g', { opacity: '0' });
      cg.appendChild(makeEl('rect', { x: 278, y: cardY, width: 218, height: hCard, rx: 9, fill: cardBg, stroke: border, 'stroke-width': '1.2' }));
      cg.appendChild(makeEl('rect', { x: 288, y: cardY + 9, width: 28, height: hCard - 18, rx: 6, fill: pt.hex }));
      var roleLbl = harmony === 'monochromatic'
        ? ('L=' + pt.l + '% · ' + pt.hex)
        : (harmony === 'warm-cool'
          ? ((idx < 2 ? 'Cực Nóng ' + (idx + 1) : 'Cực Lạnh ' + (idx - 1)) + ' · ' + pt.hex)
          : ((idx === 0 ? 'Màu Gốc · ' : 'Phối ' + idx + ' · ') + pt.hex));
      cg.appendChild(makeEl('text', { x: 325, y: cardY + (isFour ? 19 : 23), fill: ink, 'font-size': isFour ? '10.6' : '11.4', 'font-weight': '800' }, roleLbl));
      cg.appendChild(makeEl('text', { x: 325, y: cardY + (isFour ? 34 : 39), fill: muted, 'font-size': isFour ? '9.1' : '9.5', 'font-weight': '600' }, 'RGB(' + pt.rgb.r + ', ' + pt.rgb.g + ', ' + pt.rgb.b + ') · ' + pt.h + '°'));
      if (showCmyk) {
        cg.appendChild(makeEl('text', { x: 325, y: cardY + (isFour ? 48 : 56), fill: isDark ? '#38BDF8' : '#0369A1', 'font-size': isFour ? '9.0' : '9.5', 'font-weight': '700' }, 'CMYK ' + pt.cmyk.c + '/' + pt.cmyk.m + '/' + pt.cmyk.y + '/' + pt.cmyk.k + '%'));
      }
      svg.appendChild(cg);
      swatchNodes.push(cg);
      cardY += hCard + gapY;
    });

    host.appendChild(svg);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var polyOp = String(Math.max(0.2, Math.min(1, (cl + 0.1) / 0.38)).toFixed(2));
      polyG.setAttribute('opacity', polyOp);
      dotsG.setAttribute('opacity', polyOp);
      swatchNodes.forEach(function (n, idx) {
        var v = Math.max(0.18, Math.min(1, (cl + 0.08 - idx * 0.1) / 0.32));
        n.setAttribute('opacity', v.toFixed(2));
      });
    }
    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, swatches: pts };
  }

  // ---- 3. Exact Area-Locked 60-30-10 Palette & Live UI Preview ----
  function normalizePaletteRole(raw, fallbackHex, fallbackLabel, fallbackPct) {
    var role = typeof raw === 'string' ? { hex: raw } : raw;
    var hex = role == null ? fallbackHex : opaqueHex(role.hex || role.color || role.bg);
    var value = role && (role.pct ?? role.ratio ?? role.share);
    var pct = value == null ? fallbackPct : Number(String(value).trim().replace(/%$/, ''));
    if ((typeof value === 'string' && !/^\s*(?:\d+(?:\.\d+)?|\.\d+)\s*%?\s*$/.test(value)) || (value != null && typeof value !== 'string' && typeof value !== 'number') || !Number.isFinite(pct) || pct < 0 || pct > 100) {
      throw new RangeError('Tỷ lệ diện tích phải nằm trong khoảng 0–100%.');
    }
    return { hex: hex, label: String(role && (role.label || role.name || role.title || role.role) || fallbackLabel), pct: pct };
  }

  function readableInk(bg) {
    return wcagRatio('#000000', bg) >= wcagRatio('#FFFFFF', bg) ? '#000000' : '#FFFFFF';
  }

  function palette603010(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var o = opts || {};
    fitColorPanel(host);
    var arr = Array.isArray(o.colors) ? o.colors : (Array.isArray(o.palette) ? o.palette : (Array.isArray(o.items) ? o.items : null));
    if (arr && arr.length !== 3) throw new RangeError('Bảng phối màu cần đủ ba vai trò màu.');
    var labels = Array.isArray(o.labels) ? o.labels : [];

    var rDom = normalizePaletteRole(o.dominant !== undefined ? o.dominant : (arr && arr[0]), '#FAF8F3', labels[0] || 'Nền chủ đạo', 60);
    var rSec = normalizePaletteRole(o.secondary !== undefined ? o.secondary : (arr && arr[1]), '#1E293B', labels[1] || 'Cấu trúc phụ', 30);
    var rAcc = normalizePaletteRole(o.accent !== undefined ? o.accent : (arr && arr[2]), '#EA580C', labels[2] || 'Điểm nhấn CTA', 10);

    if (Math.abs(rDom.pct + rSec.pct + rAcc.pct - 100) > 1e-8) {
      throw new RangeError('Tổng ba tỷ lệ diện tích phải bằng 100%.');
    }
    var dom = rDom.hex;
    var sec = rSec.hex;
    var acc = rAcc.hex;
    var titleTxt = o.title || '';

    var ctaFg = readableInk(acc);
    var ctaRatio = wcagRatio(ctaFg, acc);
    var secVsDomRatio = wcagRatio(sec, dom);
    var readableBodyFg = secVsDomRatio >= 4.5 ? sec : readableInk(dom);
    var actualBodyRatio = wcagRatio(readableBodyFg, dom);
    var badgeOnSecFg = readableInk(sec);

    host.innerHTML = '';
    var root = document.createElement('div');
    root.style.cssText =
      'display:flex;flex:1 1 auto;flex-direction:column;justify-content:center;gap:9px;width:100%;height:100%;padding:8px 10px;box-sizing:border-box;border-radius:12px;border:1px solid ' +
      (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';background:' + (isDark ? '#0B1324' : '#FFFDF9') +
      ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

    if (titleTxt) {
      var hdr = document.createElement('div');
      hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 2px;';
      hdr.innerHTML =
        '<span style="font-size:12px;font-weight:800;color:' + (isDark ? '#F8FAFC' : '#0F172A') + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(titleTxt) + '</span>' +
        '<span style="font-size:10px;font-weight:800;color:' + (isDark ? '#38BDF8' : '#0369A1') + ';white-space:nowrap;">' + [rDom.pct, rSec.pct, rAcc.pct].join(' – ') + '</span>';
      root.appendChild(hdr);
    }

    // Proportional 60 / 30 / 10 bar (locked mathematically!)
    var bar = document.createElement('div');
    bar.setAttribute('data-wcag-specimen', '1');
    bar.style.cssText = 'display:flex;width:100%;height:68px;flex-shrink:0;border-radius:10px;overflow:hidden;border:1.4px solid ' + (isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.16)') + ';';
    var specs = [rDom, rSec, rAcc];
    specs.forEach(function (sp) {
      var normPct = sp.pct;
      var fg = readableInk(sp.hex);
      var seg = document.createElement('div');
      seg.style.cssText =
        'flex:0 0 ' + sp.pct + '%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;align-items:center;background:' +
        sp.hex + ';color:' + fg + ';text-align:center;overflow:hidden;white-space:nowrap;min-width:0;';
      var subTxt = normPct >= 24
        ? safeTrunc(sp.label.replace(/^\d+%\s*[·\-–:]?\s*/, ''), 22)
        : (normPct <= 15 ? 'CTA' : sp.hex.toUpperCase());
      seg.innerHTML =
        '<div style="font-size:' + (normPct <= 15 ? '14px' : '17px') + ';font-weight:900;line-height:1.05;">' + normPct + '%</div>' +
        '<div style="font-size:' + (normPct <= 15 ? '8.2px' : '9.8px') + ';font-weight:800;margin-top:2px;max-width:100%;overflow:hidden;text-overflow:ellipsis;">' + escHtml(subTxt) + '</div>';
      bar.appendChild(seg);
    });

    // Live UI Specimen card demonstrating 60-30-10 in action + WCAG verification
    var mock = document.createElement('div');
    mock.setAttribute('data-design-palette', 'preview');
    mock.setAttribute('data-wcag-specimen', '1');
    mock.style.cssText =
      'flex:1;min-height:0;border-radius:10px;padding:12px 14px;background:' + dom + ';border:1.4px solid ' + (isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.14)') + ';display:flex;flex-direction:column;justify-content:space-between;gap:8px;overflow:hidden;';
    var sampleHeading = o.sampleTitle || o.previewTitle || 'Phân cấp thị giác hài hòa & có trọng tâm';
    mock.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
        '<span style="font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:' + readableBodyFg + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(safeTrunc(rDom.label, 28)) + '</span>' +
        '<span style="font-size:9.8px;font-weight:800;padding:2.5px 8px;border-radius:999px;background:' + sec + ';color:' + badgeOnSecFg + ';white-space:nowrap;flex-shrink:0;">Chữ/Nền ' + ratioText(actualBodyRatio) + ' (' + wcagGrade(actualBodyRatio).grade + ')</span>' +
      '</div>' +
      '<div style="min-width:0;">' +
        '<div style="font-size:16.5px;font-weight:900;color:' + readableBodyFg + ';line-height:1.22;overflow-wrap:anywhere;">' + escHtml(sampleHeading) + '</div>' +
        '<div style="font-size:11px;font-weight:600;color:' + readableBodyFg + ';margin-top:3px;line-height:1.35;">' + rDom.pct + '% (' + escHtml(dom.toUpperCase()) + ') tạo không gian nghỉ · ' + rSec.pct + '% (' + escHtml(sec.toUpperCase()) + ') giữ khung cấu trúc.</div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap;">' +
        '<span style="display:inline-block;padding:6px 13px;border-radius:8px;background:' + acc + ';color:' + ctaFg + ';font-size:11px;font-weight:800;white-space:nowrap;">' + escHtml(safeTrunc(rAcc.label, 22)) + '</span>' +
        '<span style="font-size:10px;font-weight:700;color:' + readableBodyFg + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">CTA ' + escHtml(acc.toUpperCase()) + ' · ' + ratioText(ctaRatio) + ' (' + wcagGrade(ctaRatio).grade + ')</span>' +
      '</div>';

    root.appendChild(bar);
    root.appendChild(mock);
    host.appendChild(root);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      mock.style.transform = 'translateY(' + ((1 - cl) * 2).toFixed(1) + 'px)';
    }
    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress };
  }

  // ---- 4. Quadratic & Cubic Bezier Curve & De Casteljau Tangent Handles ----
  function bezierLab(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var o = opts || {};

    var supplied = o.points;
    var example = supplied === undefined && !['p0','p1','p2','p3'].some(function (key) { return key in o; });
    if (example) supplied = [[54, 222], [118, 56], [322, 56], [386, 222]];
    if (supplied === undefined) supplied = 'p3' in o ? [o.p0,o.p1,o.p2,o.p3] : [o.p0,o.p1,o.p2];
    if (!Array.isArray(supplied) || (supplied.length !== 3 && supplied.length !== 4)) {
      throw new RangeError('Bézier bậc hai cần 3 điểm, bậc ba cần 4 điểm.');
    }
    var rawPts = Array.from(supplied, function (pt) {
      var pair = Array.isArray(pt) ? pt : pt && [pt.x ?? pt[0], pt.y ?? pt[1]];
      if (!pair || pair.length !== 2 || !pair.every(function (n) {
        return (typeof n === 'number' || typeof n === 'string' && n.trim() !== '') && Number.isFinite(Number(n));
      }) || !(0 in pair && 1 in pair)) throw new TypeError('Mỗi điểm điều khiển cần hai tọa độ hữu hạn.');
      return pair.map(Number);
    });

    var hasTitle = Boolean(o.title && String(o.title).trim()) || example;
    var safeL = 56, safeR = 384, safeT = hasTitle ? 64 : 50, safeB = 199;
    var xs = rawPts.map(function (pt) { return pt[0]; });
    var ys = rawPts.map(function (pt) { return pt[1]; });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    var system = o.coordinateSystem;
    if (system === undefined) {
      // Existing normalized and canvas examples have a downward y-axis.
      var normalized = minX >= -0.2 && minY >= -0.2 && maxX <= 1.5 && maxY <= 1.5;
      system = normalized || Math.max(-minX, -minY, maxX, maxY) > 20 ? 'screen' : 'cartesian';
    }
    if (system !== 'cartesian' && system !== 'screen') throw new TypeError('Hệ tọa độ cần là cartesian hoặc screen.');
    var dx = maxX - minX, dy = maxY - minY;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) throw new RangeError('Khoảng tọa độ vượt giới hạn biểu diễn.');
    var extent = Math.max(dx, dy);
    var width = extent ? dx / extent : 0, height = extent ? dy / extent : 0;
    var scale = extent ? Math.min(width ? (safeR-safeL)/width : Infinity, height ? (safeB-safeT)/height : Infinity) : 0;
    var normPts = rawPts.map(function (pt) {
      var x = extent ? (pt[0]-minX)/extent - width/2 : 0;
      var y = extent ? (pt[1]-minY)/extent - height/2 : 0;
      return [(safeL+safeR)/2 + x*scale, (safeT+safeB)/2 + (system === 'cartesian' ? -y : y)*scale];
    });

    var isQuadratic = normPts.length === 3;
    var p0 = normPts[0];
    var p1 = normPts[1];
    var p2 = normPts[2];
    var p3 = isQuadratic ? null : normPts[3];

    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#64748B';
    var grid = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
    var bg = isDark ? '#0F172A' : '#FFFFFF';
    var curveCol = isDark ? '#38BDF8' : '#2563EB';
    var handleCol = isDark ? '#FB923C' : '#EA580C';

    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 440 280',
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      'data-vendor-viz': 'design-bezier',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + (isDark ? 'rgba(148,163,184,0.22)' : '#CBD5E1') + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    // Subtle CAD grid
    for (var gx = 40; gx < 440; gx += 40) svg.appendChild(makeEl('line', { x1: gx, y1: hasTitle ? 32 : 0, x2: gx, y2: 246, stroke: grid, 'stroke-width': '1' }));
    for (var gy = 40; gy < 248; gy += 40) svg.appendChild(makeEl('line', { x1: 0, y1: gy, x2: 440, y2: gy, stroke: grid, 'stroke-width': '1' }));

    var panel = document.createElement('div');
    panel.style.cssText = 'width:100%;height:100%;box-sizing:border-box;min-height:0;display:flex;flex-direction:column;gap:5px;padding:8px;border-radius:12px;background:'+bg+';color:'+ink+';font:600 14px/1.3 system-ui,sans-serif';
    if (hasTitle) {
      var heading = document.createElement('strong');
      heading.textContent = [example && 'Ví dụ minh họa',o.title].filter(Boolean).join(' · ');
      panel.appendChild(heading);
    }
    var graphWidth = Math.max(180, width*scale + 80);
    var viewLeft = 220 - graphWidth/2;
    svg.setAttribute('viewBox',[viewLeft,20,graphWidth,219].join(' '));
    svg.style.flex = '1 1 0';
    svg.style.minHeight = '0';
    svg.setAttribute('data-bezier-system', system);
    svg.appendChild(makeEl('text', { x: viewLeft+graphWidth-9, y: 235, 'text-anchor': 'end', fill: muted, 'font-size': '10' }, system === 'cartesian' ? 'y ↑' : 'y ↓'));
    panel.appendChild(svg);

    // Control polygon (handles)
    if (isQuadratic) {
      svg.appendChild(makeEl('line', { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: handleCol, 'stroke-width': '1.8', 'stroke-dasharray': '5 4' }));
      svg.appendChild(makeEl('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: handleCol, 'stroke-width': '1.8', 'stroke-dasharray': '5 4' }));
    } else {
      svg.appendChild(makeEl('line', { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: handleCol, 'stroke-width': '1.8', 'stroke-dasharray': '5 4' }));
      svg.appendChild(makeEl('line', { x1: p3[0], y1: p3[1], x2: p2[0], y2: p2[1], stroke: handleCol, 'stroke-width': '1.8', 'stroke-dasharray': '5 4' }));
      svg.appendChild(makeEl('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: muted, 'stroke-width': '1.2', 'stroke-dasharray': '3 4', opacity: '0.6' }));
    }

    // Full ghost curve + animated drawn curve
    var dFull = isQuadratic
      ? ('M ' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + ' Q ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + ', ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1))
      : ('M ' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + ' C ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + ', ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1) + ', ' + p3[0].toFixed(1) + ' ' + p3[1].toFixed(1));
    svg.appendChild(makeEl('path', { d: dFull, fill: 'none', stroke: muted, 'stroke-width': '2', opacity: '0.28' }));
    var curve = makeEl('path', { 'data-bezier-trace': '1', d: dFull, fill: 'none', stroke: curveCol, 'stroke-width': '4.2', 'stroke-linecap': 'round' });
    svg.appendChild(curve);

    // De Casteljau live construction lines + moving Q dots + moving B(t) pen point
    var qLine1 = makeEl('line', { stroke: '#10B981', 'stroke-width': '1.8', opacity: '0.9' });
    var qLine2 = makeEl('line', { stroke: '#10B981', 'stroke-width': '1.8', opacity: isQuadratic ? '0' : '0.9' });
    var rLine = makeEl('line', { stroke: '#F59E0B', 'stroke-width': '2.3', opacity: isQuadratic ? '0' : '1' });
    var qDot0 = makeEl('circle', { r: '4.2', fill: '#10B981' });
    var qDot1 = makeEl('circle', { r: '4.2', fill: '#10B981' });
    var bDot = makeEl('circle', { 'data-bezier-pen': '1', r: '6.5', fill: curveCol, stroke: '#FFFFFF', 'stroke-width': '2.2' });
    var formula = document.createElement('div');
    formula.style.cssText = 'text-align:center;font-size:clamp(13px,1.7vw,18px);overflow-wrap:anywhere';
    formula.textContent = isQuadratic ? 'B(t) = (1−t)²P₀ + 2(1−t)tP₁ + t²P₂' : 'B(t) = (1−t)³P₀ + 3(1−t)²tP₁ + 3(1−t)t²P₂ + t³P₃';
    var tLabel = document.createElement('output');
    tLabel.style.cssText = 'text-align:center;font-weight:750;font-size:clamp(15px,2vw,21px);font-variant-numeric:tabular-nums';
    tLabel.setAttribute('data-bezier-result','1');
    panel.appendChild(formula);
    panel.appendChild(tLabel);
    svg.appendChild(qLine1);
    svg.appendChild(qLine2);
    svg.appendChild(rLine);
    svg.appendChild(qDot0);
    svg.appendChild(qDot1);
    svg.appendChild(bDot);
    var midStageY = (safeT + safeB) / 2;
    function drawNode(pt, index) {
      var isHandle = index > 0 && index < normPts.length - 1;
      var marker = isHandle
        ? makeEl('circle', { cx: pt[0], cy: pt[1], r: '6', fill: bg, stroke: handleCol, 'stroke-width': '2.5' })
        : makeEl('rect', { x: pt[0]-6, y: pt[1]-6, width: 12, height: 12, rx: 2.5, fill: ink, stroke: '#FFFFFF', 'stroke-width': '2' });
      marker.setAttribute('data-bezier-control', JSON.stringify(rawPts[index]));
      svg.appendChild(marker);
    }
    normPts.forEach(drawNode);
    var labels = [];
    normPts.forEach(function (pt, index) {
      var group = labels.find(function (item) { return item.pt[0] === pt[0] && item.pt[1] === pt[1]; });
      var label = ['P₀','P₁','P₂','P₃'][index];
      if (group) group.label += ' = ' + label;
      else labels.push({pt:pt,label:label});
    });
    var placed = [];
    labels.forEach(function (item) {
      var pt = item.pt, label = item.label;
      var placeAbove = pt[1] <= midStageY;
      var ly = placeAbove ? (pt[1] - 16) : (pt[1] + 24);
      var lx = Math.max(48, Math.min(392, pt[0]));
      var pillW = Math.round(label.length * 6.9 + 14);
      while (placed.some(function (box) { return Math.abs(lx-box.x) < (box.w+pillW)/2+2 && Math.abs(ly-box.y) < 17; })) {
        ly += placeAbove ? 17 : -17;
      }
      placed.push({x:lx,y:ly,w:pillW});
      svg.appendChild(makeEl('rect', {
        x: (lx - pillW / 2).toFixed(1),
        y: (ly - 11.5).toFixed(1),
        width: pillW,
        height: 16,
        rx: 4,
        fill: isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)',
      }));
      svg.appendChild(makeEl('text', {
        x: lx.toFixed(1),
        y: ly.toFixed(1),
        'text-anchor': 'middle',
        fill: ink,
        'font-size': '10.4',
        'font-weight': '800',
      }, label));
    });
    // Keep the construction point visible when it coincides with an anchor.
    svg.appendChild(bDot);
    fitColorPanel(host);
    host.appendChild(panel);

    function lerp(a, b, t) {
      return [(1-t)*a[0] + t*b[0], (1-t)*a[1] + t*b[1]];
    }
    function pathPart(kind, pts) {
      return 'M ' + pts[0].join(' ') + ' ' + kind + ' ' + pts.slice(1).map(function (pt) { return pt.join(' '); }).join(' ');
    }

    function render(p) {
      var t = Math.max(0, Math.min(1, Number(p) || 0));
      var row = rawPts;
      while (row.length > 1) {
        row = row.slice(1).map(function (next, k) { return lerp(row[k], next, t); });
      }
      var point = row[0];
      var shown = point.map(function (v) { return String(Number(v.toPrecision(7))); });
      var exact = shown.every(function (v, k) { return Number(v) === point[k]; });
      tLabel.textContent = 't = ' + Number(t.toPrecision(7)) + '  |  B(t) ' + (exact ? '=' : '≈') + ' (' + shown.join(', ') + ')';
      if (isQuadratic) {
        var qq0 = lerp(p0, p1, t);
        var qq1 = lerp(p1, p2, t);
        var bq = lerp(qq0, qq1, t);
        qLine1.setAttribute('x1', qq0[0].toFixed(1)); qLine1.setAttribute('y1', qq0[1].toFixed(1));
        qLine1.setAttribute('x2', qq1[0].toFixed(1)); qLine1.setAttribute('y2', qq1[1].toFixed(1));
        qDot0.setAttribute('cx', qq0[0].toFixed(1)); qDot0.setAttribute('cy', qq0[1].toFixed(1));
        qDot1.setAttribute('cx', qq1[0].toFixed(1)); qDot1.setAttribute('cy', qq1[1].toFixed(1));
        bDot.setAttribute('cx', bq[0].toFixed(1));
        bDot.setAttribute('cy', bq[1].toFixed(1));
        curve.setAttribute('d', pathPart('Q', [p0, qq0, bq]));
      } else {
        var q0 = lerp(p0, p1, t);
        var q1 = lerp(p1, p2, t);
        var q2 = lerp(p2, p3, t);
        var r0 = lerp(q0, q1, t);
        var r1 = lerp(q1, q2, t);
        var bt = lerp(r0, r1, t);
        qLine1.setAttribute('x1', q0[0].toFixed(1)); qLine1.setAttribute('y1', q0[1].toFixed(1));
        qLine1.setAttribute('x2', q1[0].toFixed(1)); qLine1.setAttribute('y2', q1[1].toFixed(1));
        qLine2.setAttribute('x1', q1[0].toFixed(1)); qLine2.setAttribute('y1', q1[1].toFixed(1));
        qLine2.setAttribute('x2', q2[0].toFixed(1)); qLine2.setAttribute('y2', q2[1].toFixed(1));
        rLine.setAttribute('x1', r0[0].toFixed(1)); rLine.setAttribute('y1', r0[1].toFixed(1));
        rLine.setAttribute('x2', r1[0].toFixed(1)); rLine.setAttribute('y2', r1[1].toFixed(1));
        qDot0.setAttribute('cx', r0[0].toFixed(1)); qDot0.setAttribute('cy', r0[1].toFixed(1));
        qDot1.setAttribute('cx', r1[0].toFixed(1)); qDot1.setAttribute('cy', r1[1].toFixed(1));
        bDot.setAttribute('cx', bt[0].toFixed(1));
        bDot.setAttribute('cy', bt[1].toFixed(1));
        curve.setAttribute('d', pathPart('C', [p0, q0, r0, bt]));
      }
    }
    var manual = false;
    var timelineT = 0;
    var slider, resume;
    if (o.interactive === true) {
      var controls = document.createElement('div');
      controls.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px';
      var label = document.createElement('label');
      label.textContent = 'Tham số t ';
      slider = document.createElement('input');
      slider.type = 'range'; slider.min = '0'; slider.max = '1'; slider.step = '0.001';
      slider.style.verticalAlign = 'middle';
      var reset = document.createElement('button');
      reset.type = 'button';
      reset.textContent = 'Đặt lại';
      reset.style.cssText = 'font:inherit;padding:5px 9px;border:1px solid currentColor;border-radius:6px;color:inherit;background:transparent';
      tLabel.setAttribute('data-learning-state','bezier');
      resume = document.createElement('button');
      resume.type = 'button';
      resume.textContent = 'Theo bài giảng';
      resume.style.cssText = reset.style.cssText;
      resume.disabled = true;
      resume.addEventListener('click',function () { manual = false; resume.disabled = true; setProgress(timelineT); });
      slider.addEventListener('input',function () { manual = true; resume.disabled = false; render(Number(slider.value)); });
      reset.addEventListener('click',function () { manual = true; resume.disabled = false; slider.value = '0'; render(0); });
      label.appendChild(slider);
      controls.appendChild(label);
      controls.appendChild(reset);
      controls.appendChild(resume);
      panel.appendChild(controls);
    }
    function setProgress(progress) {
      timelineT = progress;
      if (manual) return;
      if (slider) slider.value = String(progress);
      render(progress);
    }
    setProgress(0);
    return { setProgress: setProgress, update: setProgress };
  }

  // ---- 5. Swiss 12-Column Grid & Golden Ratio Typography Anatomy ----
  function typeGrid(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = detectDark(opts, host);
    var o = opts || {};
    var cols = Math.max(4, Math.min(12, Number(o.columns || o.cols || 12)));
    var basePx = Math.max(12, Math.min(24, Number(o.baseSizePx || o.basePx || 16)));
    var ratio = Math.max(1.125, Math.min(1.8, Number(o.ratio || o.scaleRatio || 1.618)));
    var rawSpecimen = String(o.specimen || 'Aa').trim();
    var specimen = rawSpecimen.length <= 3 ? (rawSpecimen || 'Aa') : 'Aa';
    var hasTitle = Boolean(o.title && String(o.title).trim());

    var h2Px = Math.round(basePx * ratio);
    var h1Px = Math.round(basePx * ratio * ratio);
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var bg = isDark ? '#0B1324' : '#FFFDF9';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';

    var vbW = 480, vbH = 310;
    host.innerHTML = '';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      'data-vendor-viz': 'design-typegrid',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    if (hasTitle) {
      svg.appendChild(makeEl('text', { x: 20, y: 21, fill: ink, 'font-size': '11.2', 'font-weight': '800' }, safeTrunc(o.title, 42)));
      svg.appendChild(makeEl('text', { x: vbW - 20, y: 21, 'text-anchor': 'end', fill: isDark ? '#F87171' : '#DC2626', 'font-size': '9.8', 'font-weight': '800' }, 'SWISS GRID ' + cols + ' CỘT'));
    }

    // Swiss Grid vertical column bars
    var padX = 22, gutter = Number(o.gutter || 6);
    var availW = vbW - padX * 2;
    var colW = (availW - gutter * (cols - 1)) / cols;
    var topGridY = hasTitle ? 32 : 18;
    var botGridH = vbH - topGridY - 18;
    var colRects = [];
    for (var c = 0; c < cols; c++) {
      var x = padX + c * (colW + gutter);
      var r = makeEl('rect', { x: x.toFixed(1), y: topGridY, width: colW.toFixed(1), height: botGridH, fill: '#EF4444', opacity: '0.09', rx: '2' });
      svg.appendChild(r);
      colRects.push(r);
      if (c === 0 || c === Math.floor(cols / 2) - 1 || c === cols - 1) {
        svg.appendChild(makeEl('text', { x: (x + colW / 2).toFixed(1), y: vbH - 6, 'text-anchor': 'middle', fill: isDark ? '#F87171' : '#DC2626', 'font-size': '8.4', 'font-weight': '800' }, 'C' + (c + 1)));
      }
    }

    // Typography Anatomy lines: subtle guide across glyph + opaque callout on right (zero SVG_CONNECTOR_COLLISION!)
    var capY = hasTitle ? 66 : 54;
    var xY = capY + 26;
    var baseY = capY + 70;
    var capCol = isDark ? '#FB923C' : '#EA580C';
    var xCol = isDark ? '#38BDF8' : '#0284C7';
    svg.appendChild(makeEl('line', { x1: 24, y1: capY, x2: vbW - 24, y2: capY, stroke: capCol, 'stroke-width': '1.1', 'stroke-dasharray': '4 3', 'stroke-opacity': '0.42' }));
    svg.appendChild(makeEl('line', { x1: 24, y1: xY, x2: vbW - 24, y2: xY, stroke: xCol, 'stroke-width': '1.1', 'stroke-dasharray': '4 3', 'stroke-opacity': '0.42' }));
    svg.appendChild(makeEl('line', { x1: 24, y1: baseY, x2: vbW - 24, y2: baseY, stroke: ink, 'stroke-width': '1.2', 'stroke-opacity': '0.42' }));

    svg.appendChild(makeEl('text', { x: vbW - 26, y: capY - 5, 'text-anchor': 'end', fill: capCol, 'font-size': '9.2', 'font-weight': '800' }, 'CAP HEIGHT'));
    svg.appendChild(makeEl('text', { x: vbW - 26, y: xY - 5, 'text-anchor': 'end', fill: xCol, 'font-size': '9.2', 'font-weight': '800' }, 'X-HEIGHT'));
    svg.appendChild(makeEl('text', { x: vbW - 26, y: baseY + 13, 'text-anchor': 'end', fill: ink, 'font-size': '9.2', 'font-weight': '800' }, 'BASELINE'));

    svg.appendChild(makeEl('text', { x: 30, y: baseY, fill: ink, 'font-size': '88', 'font-weight': '900', 'letter-spacing': '-2' }, specimen));

    // Modular Scale Preview (computed mathematically from basePx * ratio^n)
    var scaleG = makeEl('g', { opacity: '0' });
    var sY0 = baseY + 46;
    scaleG.appendChild(makeEl('text', { x: 30, y: sY0, fill: ink, 'font-size': '23', 'font-weight': '900' }, 'Display H1 · ' + h1Px + 'px  (×' + (ratio * ratio).toFixed(2) + ')'));
    scaleG.appendChild(makeEl('text', { x: 30, y: sY0 + 30, fill: ink, 'font-size': '16.5', 'font-weight': '800' }, 'Heading H2 · ' + h2Px + 'px  (Tỷ lệ ×' + ratio.toFixed(3) + ')'));
    scaleG.appendChild(makeEl('text', { x: 30, y: sY0 + 55, fill: muted, 'font-size': '12.2', 'font-weight': '700' }, 'Body · ' + basePx + 'px  ·  Line-height 1.5  ·  Lưới ' + cols + ' cột (Gutter ' + gutter + 'px)'));
    svg.appendChild(scaleG);

    host.appendChild(svg);

    function setProgress(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      colRects.forEach(function (r, idx) {
        var on = cl >= (idx / cols) * 0.42;
        r.setAttribute('opacity', on ? (isDark ? '0.14' : '0.09') : '0.02');
      });
      scaleG.setAttribute('opacity', String(Math.max(0.2, Math.min(1, (cl - 0.12) / 0.38)).toFixed(2)));
    }
    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, scale: { h1Px: h1Px, h2Px: h2Px, basePx: basePx } };
  }

  global.DesignViz = {
    wcagContrast: wcagContrast,
    colorWheel: colorWheel,
    palette603010: palette603010,
    bezierLab: bezierLab,
    typeGrid: typeGrid,
    // Expose pure math utilities for inline scripts & testing
    wcagRatio: wcagRatio,
    rgbToCmyk: rgbToCmyk,
    hexToRgb: hexToRgb,
  };
})(typeof window !== 'undefined' ? window : globalThis);
