/**
 * PhysicsViz v1.0 — Offline Physics, Electronics Circuit, Oscilloscope, Vectors & Structural Beam Engine
 * 100% deterministic window.__seek(progress: 0..1) compatible — zero external deps.
 * Exposes window.PhysicsViz:
 *   - circuit(target, opts)       : IEC/IEEE orthogonal schematic loop + animated electron/current flow
 *   - oscilloscope(target, opts)  : Multi-channel phosphor oscilloscope (sin/cos/pwm/damped/custom fn)
 *   - vectorDiagram(target, opts) : Force/Velocity vectors + components + auto-computed resultant
 *   - beamStress(target, opts)    : Simply-supported structural beam + Shear (Q) & Bending Moment (M) diagrams
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function clamp01(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function resolveEl(target) {
    if (!target) return null;
    if (typeof target === 'string') return document.querySelector(target);
    return target;
  }

  function detectDark(explicit) {
    if (typeof explicit === 'boolean') return explicit;
    try {
      var cands = [document.querySelector('.h5-stage'), document.body, document.documentElement];
      for (var ci = 0; ci < cands.length; ci++) {
        var node = cands[ci];
        if (!node) continue;
        var bg = getComputedStyle(node).backgroundColor || '';
        var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/);
        if (m) {
          var alpha = m[4] !== undefined ? Number(m[4]) : 1;
          if (alpha < 0.08) continue;
          return 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]) < 132;
        }
      }
    } catch (_) {}
    return true;
  }

  var LIGHT_TEXT_COLOR_MAP = {
    '#fbbf24': '#b45309',
    '#f59e0b': '#b45309',
    '#fcd34d': '#b45309',
    '#34d399': '#047857',
    '#10b981': '#047857',
    '#6ee7b7': '#047857',
    '#38bdf8': '#0369a1',
    '#22d3ee': '#0e7490',
    '#0ea5e9': '#0369a1',
    '#0284c7': '#0369a1',
    '#f87171': '#b91c1c',
    '#fb7185': '#be123c',
    '#f43f5e': '#be123c',
    '#ef4444': '#b91c1c',
    '#a78bfa': '#6d28d9',
    '#c084fc': '#7e22ce',
    '#f8fafc': '#0f172a',
    '#e2e8f0': '#0f172a',
    '#cbd5e1': '#334155',
    '#94a3b8': '#475569',
  };

  function adaptTextFill(col, isDark) {
    if (isDark || !col) return col;
    var key = String(col).trim().toLowerCase();
    return LIGHT_TEXT_COLOR_MAP[key] || col;
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    var checkLightText = tag === 'text' && !detectDark();
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined) {
          var v = String(attrs[k]);
          if (checkLightText && k === 'fill') v = adaptTextFill(v, false);
          el.setAttribute(k, v);
        }
      }
    }
    return el;
  }

  function _isMathParenContext(str, parenPos) {
    var before = str.slice(0, parenPos).trim();
    if (!before) return false;
    if (/[\/+\-−*×=≈√^]$/.test(before)) return true;
    if (/(?:^|[\s=+\-−*×\/·(])(?:sin|cos|tan|cot|asin|acos|atan|log|log10|ln|exp|sqrt|abs|max|min|[uivxyfgpUIVXYFGP])(?:_[A-Za-z0-9]+)?$/i.test(before)) {
      return true;
    }
    return false;
  }

  function _stripDanglingTail(str) {
    var out = String(str || '').replace(/[,;:\-–—·|+]+$/, '').trim();
    out = out.replace(/\s*(?:->|→|↔)\s*$/, '').trim();
    if (/=\s*(?:sin|cos|tan|log|ln|sqrt)\s*$/i.test(out)) {
      var sepIdx = Math.max(out.lastIndexOf(' · '), out.lastIndexOf(' | '), out.lastIndexOf(';'), out.lastIndexOf(','));
      if (sepIdx >= 4) out = out.slice(0, sepIdx).trim();
      else out = out.replace(/\s*[·|,;]?\s*[A-Za-zÀ-ỹφθω_0-9]+\s*=\s*(?:sin|cos|tan|log|ln|sqrt)\s*$/i, '').trim();
    }
    if (out.indexOf('=') >= 0 && /[\/+\-−*×=≈√]\s*$/.test(out)) {
      var sep2 = Math.max(out.lastIndexOf(' · '), out.lastIndexOf(' | '), out.lastIndexOf(';'));
      if (sep2 >= 4) out = out.slice(0, sep2).trim();
      else out = out.replace(/\s*[\/+\-−*×=≈√]+\s*$/, '').trim();
    }
    return out;
  }

  function _clipLabel(raw, maxChars) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s || s.length <= maxChars) return s;

    var clauseSeps = [' | ', ' · ', '; ', ' — ', ' -> ', ' → ', ': '];
    for (var si = 0; si < clauseSeps.length; si++) {
      var sep = clauseSeps[si];
      var lastFit = -1;
      var searchFrom = 0;
      while (searchFrom < s.length) {
        var idx = s.indexOf(sep, searchFrom);
        if (idx < 0) break;
        if (idx >= 5 && idx <= maxChars) lastFit = idx;
        searchFrom = idx + sep.length;
      }
      if (lastFit >= 5) {
        var candidate = _stripDanglingTail(s.slice(0, lastFit));
        var openP = (candidate.match(/\(/g) || []).length;
        var closeP = (candidate.match(/\)/g) || []).length;
        if (candidate.length >= 4 && openP === closeP) return candidate;
      }
    }

    var parenIdx = s.lastIndexOf('(');
    if (parenIdx >= 4 && /\)\s*$/.test(s) && !_isMathParenContext(s, parenIdx)) {
      var beforeParen = _stripDanglingTail(s.slice(0, parenIdx));
      if (beforeParen.length >= 3 && beforeParen.length <= maxChars) return beforeParen;
    }

    var cut = s.slice(0, maxChars - 1);
    var op = cut.lastIndexOf('(');
    var cp = cut.lastIndexOf(')');
    if (op > cp && op >= 3) {
      if (_isMathParenContext(cut, op)) {
        var eqBefore = Math.max(cut.lastIndexOf(' · ', op), cut.lastIndexOf(' | ', op), cut.lastIndexOf(',', op));
        if (eqBefore >= 4) return _stripDanglingTail(cut.slice(0, eqBefore));
      }
      var cleanBeforeOp = _stripDanglingTail(cut.slice(0, op));
      if (cleanBeforeOp.length >= 3) return cleanBeforeOp;
    }
    var ob = cut.lastIndexOf('[');
    var cb = cut.lastIndexOf(']');
    if (ob > cb && ob >= 3) {
      return _stripDanglingTail(cut.slice(0, ob));
    }
    var sp = cut.lastIndexOf(' ');
    if (sp > Math.floor(maxChars * 0.52)) cut = cut.slice(0, sp);
    var cleaned = _stripDanglingTail(cut);
    return cleaned ? (cleaned + '…') : s.slice(0, maxChars);
  }

  function _titleFontSize(txt, baseSize) {
    var len = String(txt || '').length;
    if (len > 60) return Math.max(11.2, baseSize - 1.8);
    if (len > 48) return Math.max(11.8, baseSize - 1.0);
    return baseSize;
  }

  /**
   * 1. PhysicsViz.circuit(target, opts)
   * Orthogonal RLC / DC / AC closed loop circuit with theme-clean wire gaps,
   * universal component aliases ("V"/"R"/"L"/"C"/"D"/"LED"/"SW"/"AC"), and animated electrons.
   */
  function circuit(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    function invalidCircuit(message) {
      host.textContent = message;
      var error = new RangeError('PhysicsViz.circuit: ' + message);
      (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(error.message);
      throw error;
    }
    var comps = Array.isArray(opts.components) && opts.components.length ? opts.components : opts.elements;
    if (!Array.isArray(comps) || !comps.length || comps.length > 6) {
      invalidCircuit('Sơ đồ một vòng cần từ 1 đến 6 linh kiện được nêu trong học liệu.');
    }

    var W = 640;
    var H = 340;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var wireCol = dark ? '#38BDF8' : '#0284C7';
    var electronCol = '#FBBF24';
    var bgBox = dark ? '#0F172A' : '#FFFFFF';
    var pillBg = dark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';

    host.innerHTML = '';
    if (host.clientHeight < 120) host.style.minHeight = '230px';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    if (opts.title) {
      var cleanCirTitle = _clipLabel(opts.title, 70);
      var t = svgEl('text', {
        x: W / 2, y: 24, 'text-anchor': 'middle', fill: ink,
        'font-size': _titleFontSize(cleanCirTitle, 13.4), 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      t.textContent = cleanCirTitle;
      svg.appendChild(t);
    }

    // Generous left/right margins (162px each side) so Vietnamese labels never clip viewBox!
    var L = 162, R = 478, T = 92, B = 256;
    var n = comps.length;

    // Distribute 2..6 components cleanly around the 4 sides of the orthogonal loop
    var slots = [];
    if (n <= 2) {
      slots = [
        { x: L, y: (T + B) / 2, orient: 'v', side: 'left' },
        { x: R, y: (T + B) / 2, orient: 'v', side: 'right' },
      ];
    } else if (n === 3) {
      slots = [
        { x: L, y: (T + B) / 2, orient: 'v', side: 'left' },
        { x: (L + R) / 2, y: T, orient: 'h', side: 'top' },
        { x: R, y: (T + B) / 2, orient: 'v', side: 'right' },
      ];
    } else if (n === 4) {
      slots = [
        { x: L, y: (T + B) / 2, orient: 'v', side: 'left' },
        { x: (L + R) / 2, y: T, orient: 'h', side: 'top' },
        { x: R, y: (T + B) / 2, orient: 'v', side: 'right' },
        { x: (L + R) / 2, y: B, orient: 'h', side: 'bottom' },
      ];
    } else if (n === 5) {
      slots = [
        { x: L, y: (T + B) / 2, orient: 'v', side: 'left' },
        { x: L + (R - L) * 0.28, y: T, orient: 'h', side: 'top' },
        { x: L + (R - L) * 0.72, y: T, orient: 'h', side: 'top' },
        { x: R, y: (T + B) / 2, orient: 'v', side: 'right' },
        { x: (L + R) / 2, y: B, orient: 'h', side: 'bottom' },
      ];
    } else {
      slots = [
        { x: L, y: (T + B) / 2, orient: 'v', side: 'left' },
        { x: L + (R - L) * 0.28, y: T, orient: 'h', side: 'top' },
        { x: L + (R - L) * 0.72, y: T, orient: 'h', side: 'top' },
        { x: R, y: (T + B) / 2, orient: 'v', side: 'right' },
        { x: L + (R - L) * 0.72, y: B, orient: 'h', side: 'bottom' },
        { x: L + (R - L) * 0.28, y: B, orient: 'h', side: 'bottom' },
      ];
    }

    function normalizeCompType(c) {
      var raw = String((c && (c.type || c.kind || c.symbol)) || '').trim().toLowerCase();
      var lbl = String((c && (c.label || c.name || c.value)) || '').trim().toLowerCase();
      if (raw === 'ac' || raw === 'vac' || raw === '~' || raw === 'ac-source' || /xoay chiều|~|hz\b/.test(raw)) return 'ac';
      if (raw === 'v' || raw === 'dc' || raw === 'e' || raw === 'u' || raw === 'source' || raw === 'battery' || raw === 'voltage' || raw === 'power') {
        return /~|hz\b|ac\b|u\(t\)/.test(lbl) ? 'ac' : 'source';
      }
      if (raw === 'r' || raw === 'res' || raw === 'resistor' || raw.indexOf('resistor') >= 0 || /^r\d*$/i.test(raw)) return 'resistor';
      if (raw === 'l' || raw === 'ind' || raw === 'coil' || raw === 'inductor') return 'inductor';
      if (raw === 'c' || raw === 'cap' || raw === 'capacitor') return 'capacitor';
      if (raw === 'led' || /led\b/.test(lbl)) return 'led';
      if (raw === 'd' || raw === 'diode') return 'diode';
      if (raw === 'sw' || raw === 'switch' || raw === 'k') return 'switch';
      if (raw === 'a' || raw === 'ammeter') return 'ammeter';
      if (raw === 'vm' || raw === 'voltmeter') return 'voltmeter';
      if (raw === 'lamp' || raw === 'bulb' || raw === 'load') return 'lamp';
      if (/^e\s*=|^u\s*=|nguồn/.test(lbl)) return /~|hz\b/.test(lbl) ? 'ac' : 'source';
      if (/Ω|ohm|^r[_0-9\s=]/i.test(lbl)) return 'resistor';
      if (/mh\b|μh\b|^l[_0-9\s=]/i.test(lbl)) return 'inductor';
      if (/μf\b|uf\b|nf\b|^c[_0-9\s=]/i.test(lbl)) return 'capacitor';
      invalidCircuit('Kiểu linh kiện chưa có ký hiệu trong sơ đồ một vòng.');
    }

    function compHalfSpan(typ) {
      if (typ === 'source' || typ === 'ac' || typ === 'ammeter' || typ === 'voltmeter' || typ === 'lamp') return 22;
      if (typ === 'capacitor') return 7;
      if (typ === 'diode' || typ === 'led') return 14;
      if (typ === 'switch') return 20;
      return 32; // resistor / inductor
    }

    var resolved = comps.map(function (c, i) {
      var typ = normalizeCompType(c);
      return { c: c, typ: typ, slot: slots[i], half: compHalfSpan(typ) };
    });

    // Draw each bus side cleanly around component terminal gaps (0 opaque mask patches!)
    function drawSegmentedSide(fixedCoord, startC, endC, isHoriz, sideName) {
      var sideItems = resolved
        .filter(function (it) { return it.slot.side === sideName; })
        .map(function (it) {
          var center = isHoriz ? it.slot.x : it.slot.y;
          return { a: center - it.half, b: center + it.half };
        })
        .sort(function (u, v) { return u.a - v.a; });

      var cur = startC;
      sideItems.forEach(function (gap) {
        if (gap.a > cur + 1) {
          svg.appendChild(svgEl('line', isHoriz
            ? { x1: cur, y1: fixedCoord, x2: gap.a, y2: fixedCoord, stroke: wireCol, 'stroke-width': 3, 'stroke-linecap': 'round' }
            : { x1: fixedCoord, y1: cur, x2: fixedCoord, y2: gap.a, stroke: wireCol, 'stroke-width': 3, 'stroke-linecap': 'round' }));
        }
        cur = Math.max(cur, gap.b);
      });
      if (endC > cur + 1) {
        svg.appendChild(svgEl('line', isHoriz
          ? { x1: cur, y1: fixedCoord, x2: endC, y2: fixedCoord, stroke: wireCol, 'stroke-width': 3, 'stroke-linecap': 'round' }
          : { x1: fixedCoord, y1: cur, x2: fixedCoord, y2: endC, stroke: wireCol, 'stroke-width': 3, 'stroke-linecap': 'round' }));
      }
    }

    drawSegmentedSide(L, T, B, false, 'left');
    drawSegmentedSide(T, L, R, true, 'top');
    drawSegmentedSide(R, T, B, false, 'right');
    drawSegmentedSide(B, L, R, true, 'bottom');
    // Corner solder joints
    [[L, T], [R, T], [R, B], [L, B]].forEach(function (pt) {
      svg.appendChild(svgEl('circle', { cx: pt[0], cy: pt[1], r: 3, fill: wireCol }));
    });

    var topCount = resolved.filter(function (it) { return it.slot.side === 'top'; }).length;
    var botCount = resolved.filter(function (it) { return it.slot.side === 'bottom'; }).length;
    var switchBlades = [];

    function drawSymbol(item) {
      var c = item.c, typ = item.typ, slot = item.slot;
      var g = svgEl('g');

      if (typ === 'source' || typ === 'ac' || typ === 'ammeter' || typ === 'voltmeter' || typ === 'lamp') {
        var ringCol = (typ === 'source' || typ === 'ac') ? '#34D399' : (typ === 'lamp' ? '#FBBF24' : '#38BDF8');
        g.appendChild(svgEl('circle', {
          cx: slot.x, cy: slot.y, r: 22, fill: bgBox, stroke: ringCol, 'stroke-width': 2.6,
        }));
        var symTxt = typ === 'ac' ? '~' : typ === 'ammeter' ? 'A' : typ === 'voltmeter' ? 'V' : typ === 'lamp' ? '⊗' : '±';
        var sym = svgEl('text', {
          x: slot.x, y: slot.y + 5.5, 'text-anchor': 'middle', fill: ringCol,
          'font-size': 16, 'font-weight': 900, 'font-family': 'system-ui,sans-serif',
        });
        sym.textContent = symTxt;
        g.appendChild(sym);
      } else if (typ === 'resistor') {
        var d = slot.orient === 'h'
          ? 'M ' + (slot.x - 32) + ' ' + slot.y + ' l 6 0 l 4 -10 l 9 20 l 9 -20 l 9 20 l 9 -20 l 9 20 l 4 -10 l 5 0'
          : 'M ' + slot.x + ' ' + (slot.y - 32) + ' l 0 6 l -10 4 l 20 9 l -20 9 l 20 9 l -20 9 l 20 9 l -10 4 l 0 5';
        g.appendChild(svgEl('path', { d: d, fill: 'none', stroke: '#F59E0B', 'stroke-width': 2.8, 'stroke-linejoin': 'round' }));
      } else if (typ === 'inductor') {
        var di = slot.orient === 'h'
          ? 'M ' + (slot.x - 32) + ' ' + slot.y + ' q 8 -18 16 0 q 8 -18 16 0 q 8 -18 16 0 q 8 -18 16 0'
          : 'M ' + slot.x + ' ' + (slot.y - 32) + ' q 18 8 0 16 q 18 8 0 16 q 18 8 0 16 q 18 8 0 16';
        g.appendChild(svgEl('path', { d: di, fill: 'none', stroke: '#A78BFA', 'stroke-width': 2.8 }));
      } else if (typ === 'capacitor') {
        if (slot.orient === 'h') {
          g.appendChild(svgEl('line', { x1: slot.x - 7, y1: slot.y - 17, x2: slot.x - 7, y2: slot.y + 17, stroke: '#38BDF8', 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
          g.appendChild(svgEl('line', { x1: slot.x + 7, y1: slot.y - 17, x2: slot.x + 7, y2: slot.y + 17, stroke: '#38BDF8', 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
        } else {
          g.appendChild(svgEl('line', { x1: slot.x - 17, y1: slot.y - 7, x2: slot.x + 17, y2: slot.y - 7, stroke: '#38BDF8', 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
          g.appendChild(svgEl('line', { x1: slot.x - 17, y1: slot.y + 7, x2: slot.x + 17, y2: slot.y + 7, stroke: '#38BDF8', 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
        }
      } else if (typ === 'diode' || typ === 'led') {
        var dCol = typ === 'led' ? '#34D399' : '#FB7185';
        if (slot.orient === 'h') {
          var dirH = slot.side === 'bottom' ? -1 : 1; // clockwise conduction around loop!
          var ax = slot.x - 11 * dirH, kx = slot.x + 11 * dirH;
          g.appendChild(svgEl('line', { x1: slot.x - 14, y1: slot.y, x2: slot.x + 14, y2: slot.y, stroke: wireCol, 'stroke-width': 2.2 }));
          g.appendChild(svgEl('polygon', {
            points: ax + ',' + (slot.y - 11) + ' ' + ax + ',' + (slot.y + 11) + ' ' + kx + ',' + slot.y,
            fill: dCol, 'fill-opacity': 0.35, stroke: dCol, 'stroke-width': 2.4,
          }));
          g.appendChild(svgEl('line', { x1: kx, y1: slot.y - 11, x2: kx, y2: slot.y + 11, stroke: dCol, 'stroke-width': 3, 'stroke-linecap': 'round' }));
        } else {
          var dirV = slot.side === 'left' ? -1 : 1; // left goes up (-1), right goes down (+1)
          var ay = slot.y - 11 * dirV, ky = slot.y + 11 * dirV;
          g.appendChild(svgEl('line', { x1: slot.x, y1: slot.y - 14, x2: slot.x, y2: slot.y + 14, stroke: wireCol, 'stroke-width': 2.2 }));
          g.appendChild(svgEl('polygon', {
            points: (slot.x - 11) + ',' + ay + ' ' + (slot.x + 11) + ',' + ay + ' ' + slot.x + ',' + ky,
            fill: dCol, 'fill-opacity': 0.35, stroke: dCol, 'stroke-width': 2.4,
          }));
          g.appendChild(svgEl('line', { x1: slot.x - 11, y1: ky, x2: slot.x + 11, y2: ky, stroke: dCol, 'stroke-width': 3, 'stroke-linecap': 'round' }));
        }
      } else if (typ === 'switch') {
        var p1 = slot.orient === 'h' ? { x: slot.x - 20, y: slot.y } : { x: slot.x, y: slot.y - 20 };
        var p2 = slot.orient === 'h' ? { x: slot.x + 20, y: slot.y } : { x: slot.x, y: slot.y + 20 };
        g.appendChild(svgEl('circle', { cx: p1.x, cy: p1.y, r: 3.6, fill: bgBox, stroke: '#FBBF24', 'stroke-width': 2.2 }));
        g.appendChild(svgEl('circle', { cx: p2.x, cy: p2.y, r: 3.6, fill: bgBox, stroke: '#FBBF24', 'stroke-width': 2.2 }));
        var blade = svgEl('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: '#FBBF24', 'stroke-width': 3, 'stroke-linecap': 'round' });
        g.appendChild(blade);
        switchBlades.push({ blade: blade, p1: p1, p2: p2, orient: slot.orient });
      }

      // Label placement outside the bus loop with strict margin clamping
      var lx = slot.x, ly = slot.y, anchor = 'middle', maxChars = 22;
      if (slot.side === 'left') { lx = slot.x - 30; ly = slot.y + 4; anchor = 'end'; maxChars = 19; }
      else if (slot.side === 'right') { lx = slot.x + 30; ly = slot.y + 4; anchor = 'start'; maxChars = 19; }
      else if (slot.side === 'top') { ly = slot.y - 26; maxChars = topCount >= 2 ? 17 : 28; }
      else { ly = slot.y + 34; maxChars = botCount >= 2 ? 17 : 28; }

      var rawText = c.label || c.name || c.value || typ.toUpperCase();
      var txt = _clipLabel(rawText, maxChars);
      var lb = svgEl('text', {
        x: lx, y: ly, 'text-anchor': anchor, fill: ink,
        'font-size': 12, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      lb.textContent = txt;
      g.appendChild(lb);
      svg.appendChild(g);
    }

    resolved.forEach(drawSymbol);

    // Center equation / current pill inside loop (supports up to 44 chars cleanly!)
    var centerText = _clipLabel(opts.currentLabel || opts.equation || opts.formula || 'I(t) → Dòng điện kín mạch', 44);
    var centerFs = centerText.length > 34 ? 10.2 : 11.3;
    var pillW = Math.min(286, Math.max(150, Math.round(centerText.length * (centerFs * 0.62) + 22)));
    var cxMid = (L + R) / 2, cyMid = (T + B) / 2;
    svg.appendChild(svgEl('rect', {
      x: cxMid - pillW / 2, y: cyMid - 14, width: pillW, height: 26, rx: 7,
      fill: pillBg, stroke: dark ? 'rgba(56,189,248,0.28)' : '#CBD5E1', 'stroke-width': 1.1,
    }));
    var badge = svgEl('text', {
      x: cxMid, y: cyMid + 3.5, 'text-anchor': 'middle', fill: muted,
      'font-size': centerFs, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
    });
    badge.textContent = centerText;
    svg.appendChild(badge);

    // Animated electrons along perimeter
    var perim = 2 * ((R - L) + (B - T));
    var numDots = 10;
    var dots = [];
    for (var dIdx = 0; dIdx < numDots; dIdx++) {
      var dot = svgEl('circle', { r: 4.4, fill: electronCol, stroke: dark ? '#0F172A' : '#FFFFFF', 'stroke-width': 1.5 });
      svg.appendChild(dot);
      dots.push(dot);
    }

    function pointAtDist(dist) {
      var s = ((dist % perim) + perim) % perim;
      var h1 = B - T;
      var w1 = R - L;
      if (s <= h1) return { x: L, y: B - s };
      s -= h1;
      if (s <= w1) return { x: L + s, y: T };
      s -= w1;
      if (s <= h1) return { x: R, y: T + s };
      s -= h1;
      return { x: R - s, y: B };
    }

    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      var closed = switchBlades.length === 0 || prog >= 0.16;
      switchBlades.forEach(function (sw) {
        var openAmt = closed ? 0 : 12;
        if (sw.orient === 'h') {
          sw.blade.setAttribute('x2', sw.p2.x);
          sw.blade.setAttribute('y2', sw.p2.y - openAmt);
        } else {
          sw.blade.setAttribute('x2', sw.p2.x + openAmt);
          sw.blade.setAttribute('y2', sw.p2.y);
        }
      });
      for (var i = 0; i < dots.length; i++) {
        dots[i].setAttribute('opacity', closed ? '1' : '0.25');
        var frac = (i / numDots + prog * 1.45) % 1;
        var pt = pointAtDist(frac * perim);
        dots[i].setAttribute('cx', pt.x.toFixed(1));
        dots[i].setAttribute('cy', pt.y.toFixed(1));
      }
    }

    setProgress(0.6);
    return { setProgress: setProgress, update: setProgress };
  }

  /**
   * 2. PhysicsViz.oscilloscope(target, opts)
   * Multi-channel oscilloscope waveform monitor with progressive trace sweep,
   * automatic 0..100% PWM duty-cycle normalization, damped envelope, & rectifier waves.
   */
  function oscilloscope(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var colors = dark ? ['#38BDF8','#FBBF24','#34D399','#C4B5FD'] : ['#0369A1','#A34407','#047857','#6D28D9'];
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var axis = dark ? '#94A3B8' : '#475569';
    var paper = dark ? '#07131F' : '#F8FAFC';
    var grid = dark ? '#203447' : '#D5DFEA';
    var TAU = 2 * Math.PI;
    var aliases = {sine:'sin',cosine:'cos',pulse:'pwm',sawtooth:'saw',decay:'damped',rlc:'damped','full-wave':'rectified',bridge:'rectified','rc-charge':'charge'};
    var supported = ['sin','cos','pwm','square','triangle','saw','damped','rectified','half-wave','charge'];
    function number(value, label) {
      if((typeof value!=='number' && typeof value!=='string') || String(value).trim()==='' || !Number.isFinite(Number(value)))
        throw new RangeError('PhysicsViz.oscilloscope: '+label+' phải là số hữu hạn.');
      return Number(value);
    }
    var seconds = opts.windowSeconds === undefined ? null : number(opts.windowSeconds,'windowSeconds');
    if(seconds!==null && seconds<=0) throw new RangeError('PhysicsViz.oscilloscope: windowSeconds phải dương.');
    function model(raw,index) {
      if(!raw || typeof raw!=='object') throw new TypeError('PhysicsViz.oscilloscope: kênh không hợp lệ.');
      var shape=String(raw.type || raw.waveform || raw.wave || 'sin').toLowerCase();
      shape=aliases[shape] || shape;
      if(typeof raw.fn!=='function' && supported.indexOf(shape)<0) throw new RangeError('PhysicsViz.oscilloscope: dạng tín hiệu chưa hỗ trợ: '+shape);
      if(raw.freqHz!==undefined && seconds===null) throw new RangeError('PhysicsViz.oscilloscope: freqHz cần windowSeconds.');
      var cycles=raw.freqHz===undefined?number(raw.freq===undefined?1:raw.freq,'freq'):number(raw.freqHz,'freqHz')*seconds;
      // Report an unsupported resolution instead of silently substituting another frequency.
      if(cycles<0 || cycles>1024) throw new RangeError('PhysicsViz.oscilloscope: cần từ 0 đến 1024 chu kỳ trong khung.');
      var amplitude=number(raw.amp ?? raw.amplitude ?? 1,'amp');
      var decay=number(raw.decay ?? 2.8,'decay');
      if(amplitude<0 || decay<0) throw new RangeError('PhysicsViz.oscilloscope: biên độ và hệ số suy giảm phải không âm.');
      var offset=number(raw.offset ?? 0,'offset');
      var tau=1/4.5;
      if(shape==='charge'){
        if(raw.tauSeconds!==undefined && seconds===null)throw new RangeError('PhysicsViz.oscilloscope: tauSeconds cần windowSeconds.');
        tau=raw.tauSeconds===undefined?number(raw.tau ?? tau,'tau'):number(raw.tauSeconds,'tauSeconds')/seconds;
        if(tau<=0)throw new RangeError('PhysicsViz.oscilloscope: hằng số thời gian phải dương.');
      }
      var phase=number(raw.phaseDeg ?? raw.phaseRad ?? raw.phase ?? 0,'phase');
      if(raw.phaseDeg!==undefined || (raw.phaseRad===undefined && Math.abs(phase)>TAU+.15)) phase=phase*Math.PI/180;
      var duty=number(raw.dutyPct ?? raw.duty ?? raw.dutyCycle ?? .5,'duty');
      if(raw.dutyPct!==undefined || duty>1) duty/=100;
      if(duty<0 || duty>1) throw new RangeError('PhysicsViz.oscilloscope: hệ số lấp đầy nằm ngoài 0–100%.');
      return {shape:shape,cycles:cycles,amp:amplitude,offset:offset,phase:phase,decay:decay,duty:duty,tau:tau,
        bipolar:raw.bipolar===true,fn:raw.fn,envelope:raw.showEnvelope!==false,
        label:String(raw.label || raw.name || ('CH'+(index+1))),color:raw.color || colors[index%colors.length],
        illustrative:typeof raw.fn!=='function' && (raw.amp===undefined && raw.amplitude===undefined || (shape!=='charge' && raw.freq===undefined && raw.freqHz===undefined) || shape==='pwm' && raw.dutyPct===undefined && raw.duty===undefined && raw.dutyCycle===undefined || shape==='damped' && raw.decay===undefined || shape==='charge' && raw.tau===undefined && raw.tauSeconds===undefined)};
    }
    function value(ch,u) {
      if(typeof ch.fn==='function') return number(ch.fn(u),'fn(t)');
      var angle=TAU*u*ch.cycles+ch.phase,cycle=u*ch.cycles+ch.phase/TAU;
      var part=cycle-Math.floor(cycle),s=Math.sin(angle);
      switch(ch.shape) {
        case 'cos': s=Math.cos(angle);break;
        case 'pwm': s=part<ch.duty?1:(ch.bipolar?-1:0);break;
        case 'square': s=part<.5?1:-1;break;
        case 'triangle': s=2*Math.asin(s)/Math.PI;break;
        case 'saw': s=2*part-1;break;
        case 'damped': s*=Math.exp(-u*ch.decay);break;
        case 'rectified': s=Math.abs(s);break;
        case 'half-wave': s=Math.max(0,s);break;
        case 'charge': s=-Math.expm1(-u/ch.tau);break;
      }
      return ch.offset+ch.amp*s;
    }
    function sweepPoints(ch) {
      if((ch.shape==='pwm' || ch.shape==='square') && !ch.fn && ch.cycles>0){
        var duty=ch.shape==='square'?.5:ch.duty,phase=ch.phase/TAU;
        var low=ch.offset+(ch.shape==='square'||ch.bipolar?-ch.amp:0), high=ch.offset+ch.amp;
        var points=[[0,value(ch,0)]];
        if(duty>0 && duty<1){
          for(var i=Math.floor(phase);i<=Math.ceil(phase+ch.cycles);i++){
            var rising=(i-phase)/ch.cycles,falling=(i+duty-phase)/ch.cycles;
            if(rising>0 && rising<=1)points.push([rising,low],[rising,high]);
            if(falling>0 && falling<=1)points.push([falling,high],[falling,low]);
          }
        }
        if(points[points.length-1][0]<1)points.push([1,points[points.length-1][1]]);
        return points;
      }
      var count=Math.max(220,Math.ceil(ch.cycles)*32);
      return Array.from({length:count+1},function(_,i){var u=i/count;return [u,value(ch,u)];});
    }
    function format(n){return String(Number(n.toPrecision(7)));}
    function prepare(list){
      if(!Array.isArray(list))throw new TypeError('PhysicsViz.oscilloscope: channels phải là một danh sách.');
      return list.map(function(raw,index){var ch=model(raw,index);ch.points=sweepPoints(ch);return ch;});
    }
    if(host.matches('.h5-stage[data-shell="frameless-canvas"] .h5-body > .st-canvas:first-child')) {
      host.classList.add('physics-scope-stage');
      var doc=host.ownerDocument;
      if(!doc.getElementById('physics-scope-layout')) {
        var style=doc.createElement('style');
        style.id='physics-scope-layout';
        style.textContent='@media (orientation:portrait){.h5-stage[data-shell="frameless-canvas"] .h5-body > .physics-scope-stage,.physics-scope-stage > svg{height:62vh;min-height:62vh!important}}';
        doc.head.appendChild(style);
      }
    }
    var rawChannels=opts.channels ?? opts.waves ?? opts.signals ?? [];
    var channels=prepare(rawChannels);
    var progress=.85, svg, layer, layout, lastWidth=0, lastHeight=0;
    function label(x,y,text,size,color,anchor){
      var t=svgEl('text',{x:x,y:y,fill:color,'font-size':size,'text-anchor':anchor || 'start','font-family':'system-ui,sans-serif','font-weight':600});
      t.textContent=text;svg.appendChild(t);
    }
    function render() {
      var box=host.getBoundingClientRect();
      lastWidth=box.width;lastHeight=box.height;
      var portrait=box.height>box.width && box.width>0;
      var w=portrait?360:640,left=50,right=w-16;
      var y=18, font=portrait?13:14;
      var context=document.createElement('canvas').getContext('2d');
      context.font='600 '+font+'px system-ui';
      function lines(text,color){
        var line='';
        for(var word of String(text).split(/\s+/)){
          if(line && context.measureText(line+' '+word).width>w-26){label(12,y,line,font,color);y+=19;line='';}
          for(var ch of ((line?' ':'')+word)){
            if(line && context.measureText(line+ch).width>w-26){label(12,y,line,font,color);y+=19;line='';}
            line+=ch;
          }
        }
        if(line){label(12,y,line,font,color);y+=19;}
      }
      svg=svgEl('svg',{width:'100%',height:'100%',role:'img','aria-label':'Máy hiện sóng',style:'display:block;background:'+paper});
      if(opts.title)lines(opts.title,ink);
      channels.forEach(function(ch){
        var description=ch.label;
        if(ch.shape==='pwm')description+=' · D = '+format(100*ch.duty)+'%';
        if(ch.illustrative)description+=' · minh họa';
        lines('● '+description,ch.color);
      });
      if(!channels.length){
        lines('Chưa có dữ liệu tín hiệu',ink);
        svg.setAttribute('viewBox','0 0 '+w+' '+(y+8));
        layer=null;host.replaceChildren(svg);return;
      }
      var top=y+5,h=portrait?Math.max(215,Math.min(380,box.height*.49)):182,bottom=top+h;
      var peak=0;
      channels.forEach(function(ch){
        if(!ch.fn)peak=Math.max(peak,Math.abs(ch.offset)+ch.amp);
        ch.points.forEach(function(pt){peak=Math.max(peak,Math.abs(pt[1]));});
      });
      peak=peak||1;
      layout={left:left,right:right,top:top,bottom:bottom,peak:peak};
      svg.setAttribute('data-scope-scale',String(peak));
      if(seconds!==null)svg.setAttribute('data-window-seconds',String(seconds));
      if(opts.unit){svg.setAttribute('data-scope-unit',String(opts.unit));label(5,top+10,String(opts.unit),11,axis);}
      svg.appendChild(svgEl('rect',{'data-scope-grid':'',x:left,y:top,width:right-left,height:h,stroke:axis,fill:paper}));
      [0,.25,.5,.75,1].forEach(function(u){
        var x=left+(right-left)*u;
        svg.appendChild(svgEl('line',{x1:x,x2:x,y1:top,y2:bottom,stroke:grid}));
        label(x,bottom+16,format(seconds===null?u:seconds*u),11,axis,'middle');
      });
      [-1,0,1].forEach(function(v){
        var yy=top+h*(1-v*.88)/2;
        svg.appendChild(svgEl('line',{x1:left,x2:right,y1:yy,y2:yy,stroke:v?grid:axis}));
        label(left-4,yy+4,format(v*peak),11,axis,'end');
      });
      y=bottom+36;
      var axisLabel=seconds===null?'Phần thời gian đã quét':'Thời gian t (s)';
      if(opts.xLabel && seconds===null && !/(?:\b(?:ms|ns|us|s)\b|µs|μs|giây|div)/i.test(opts.xLabel))axisLabel=opts.xLabel;
      lines(axisLabel,axis);
      if(opts.readout || opts.measurement)lines(opts.readout || opts.measurement,ink);
      svg.setAttribute('viewBox','0 0 '+w+' '+(y+3));
      layer=svgEl('g');svg.appendChild(layer);host.replaceChildren(svg);setProgress(progress);
    }
    function setProgress(p) {
      progress=clamp01(p);if(!layer)return;layer.replaceChildren();
      var l=layout, mid=(l.top+l.bottom)/2,scale=(l.bottom-l.top)*.44/l.peak;
      function xy(u,v){return [(l.left+u*(l.right-l.left)).toFixed(3),(mid-v*scale).toFixed(3)];}
      function draw(points,color,width,dash,channel){
        var attrs={d:points.map(function(pt,i){return (i?'L ':'M ')+xy(pt[0],pt[1]).join(' ');}).join(' '),fill:'none',stroke:color,'stroke-width':width};
        if(dash)attrs['stroke-dasharray']=dash;
        if(channel)attrs['data-scope-channel']=channel.label;
        layer.appendChild(svgEl('path',attrs));
      }
      channels.forEach(function(ch){
        var points=[];
        for(var pt of ch.points){if(pt[0]>progress)break;points.push(pt);}
        if(points[points.length-1][0]<progress)points.push([progress,value(ch,progress)]);
        if(ch.shape==='damped' && ch.envelope && !ch.fn){
          [-1,1].forEach(function(sign){
            draw(points.map(function(pt){return [pt[0],ch.offset+sign*ch.amp*Math.exp(-pt[0]*ch.decay)];}),'#BE4662',1.4,'4 3');
          });
        }
        draw(points,ch.color,2.6,null,ch);
        var end=points[points.length-1], at=xy(end[0],end[1]);
        layer.appendChild(svgEl('circle',{cx:at[0],cy:at[1],r:3.5,fill:ch.color}));
      });
      var x=xy(progress,0)[0];layer.appendChild(svgEl('line',{x1:x,x2:x,y1:l.top,y2:l.bottom,stroke:axis,'stroke-dasharray':'3 4',opacity:.65}));
    }
    function setChannels(list) {
      var next=prepare(list);
      rawChannels=list.map(function(ch){return Object.assign({},ch);});channels=next;render();
    }
    function updateChannel(index,patch){
      if(!Number.isInteger(Number(index)) || !rawChannels[index] || !patch || typeof patch!=='object')return;
      var next=rawChannels.slice(), merged=Object.assign({},next[index],patch);
      [['amp','amplitude'],['dutyPct','duty','dutyCycle'],['phaseDeg','phaseRad','phase'],['freqHz','freq'],['tauSeconds','tau'],['type','wave','waveform']].forEach(function(keys){
        if(keys.some(function(k){return k in patch;}))keys.forEach(function(k){if(!(k in patch))delete merged[k];});
      });
      next[index]=merged;setChannels(next);
    }
    render();
    if(typeof ResizeObserver!=='undefined'){
      var observer=new ResizeObserver(function(){
        if(!host.isConnected || !host.contains(svg)){observer.disconnect();return;}
        var rect=host.getBoundingClientRect();if(Math.abs(rect.width-lastWidth)>1 || Math.abs(rect.height-lastHeight)>1)render();
      });observer.observe(host);
    }
    return {setProgress:setProgress,update:setProgress,updateChannel:updateChannel,setChannel:updateChannel,setChannels:setChannels};
  }

  /**
   * 3. PhysicsViz.vectorDiagram(target, opts)
   * Universal Force / Velocity Free-Body Diagram:
   *  - Supports BOTH Polar ({ angleDeg, mag }) AND Cartesian ({ fx, fy }) coordinates (0 NaN!)
   *  - Auto-scales magnitudes into safe visual radius & auto-centers 4-quadrant / equilibrium forces
   *  - Supports Inclined Plane mechanics (opts.inclineDeg / opts.slopeDeg / mode: 'incline')
   *  - Halo-pill collision-resolved tip labels + non-premature arrowheads
   */
  function vectorDiagram(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var rawVectors = Array.isArray(opts.vectors) && opts.vectors.length
      ? opts.vectors
      : (Array.isArray(opts.forces) && opts.forces.length
        ? opts.forces
        : [
            { fx: 160, fy: 30, label: 'F₁ = 16 N', color: '#38BDF8' },
            { fx: 60, fy: 130, label: 'F₂ = 14 N', color: '#34D399' },
          ]);

    var palette = ['#38BDF8', '#34D399', '#F43F5E', '#A78BFA', '#F59E0B', '#22D3EE'];
    var parsed = rawVectors.slice(0, 6).map(function (v, idx) {
      v = v || {};
      var vx = NaN, vy = NaN;
      if (v.fx !== undefined || v.fy !== undefined) {
        vx = Number(v.fx) || 0;
        vy = Number(v.fy) || 0;
      } else if (v.x !== undefined || v.y !== undefined) {
        vx = Number(v.x) || 0;
        vy = Number(v.y) || 0;
      } else if (v.dx !== undefined || v.dy !== undefined) {
        vx = Number(v.dx) || 0;
        vy = Number(v.dy) || 0;
      } else {
        var deg = v.angleDeg !== undefined ? Number(v.angleDeg)
          : (v.angle !== undefined ? Number(v.angle)
            : (v.deg !== undefined ? Number(v.deg)
              : (v.theta !== undefined ? Number(v.theta) : idx * 60)));
        var rad = v.angleRad !== undefined && Number.isFinite(Number(v.angleRad))
          ? Number(v.angleRad)
          : ((Number.isFinite(deg) ? deg : 0) * Math.PI) / 180;
        var mag = Number(v.mag !== undefined ? v.mag : (v.magnitude !== undefined ? v.magnitude : (v.value !== undefined ? v.value : (v.length !== undefined ? v.length : 1))));
        if (!Number.isFinite(mag) || mag <= 0) mag = 1;
        vx = mag * Math.cos(rad);
        vy = mag * Math.sin(rad);
      }
      if (!Number.isFinite(vx)) vx = 1;
      if (!Number.isFinite(vy)) vy = 0;
      return {
        vx: vx,
        vy: vy,
        label: _clipLabel(v.label || v.name || ('F' + (idx + 1)), 22),
        color: v.color || palette[idx % palette.length],
        isResultant: Boolean(v.isResultant),
      };
    });

    // Detect inclined-plane angle (if provided via inclineDeg / slopeDeg / planeAngle / mode='incline')
    var inclineRaw = opts.inclineDeg !== undefined ? opts.inclineDeg
      : (opts.slopeDeg !== undefined ? opts.slopeDeg
        : (opts.slopeAngle !== undefined ? opts.slopeAngle
          : (opts.planeAngle !== undefined ? opts.planeAngle
            : (opts.incline && typeof opts.incline === 'object' ? opts.incline.angle : (typeof opts.incline === 'number' ? opts.incline : 0)))));
    var inclineDeg = Number(inclineRaw) || 0;
    if (!inclineDeg && (String(opts.mode || '').toLowerCase() === 'incline' || /mặt phẳng nghiêng/i.test(String(opts.title || '')))) {
      inclineDeg = 30;
    }
    inclineDeg = Math.max(0, Math.min(60, inclineDeg));

    var sumRawX = 0, sumRawY = 0, maxSingleLen = 0.001;
    var hasNegative = false;
    parsed.forEach(function (v) {
      sumRawX += v.vx;
      sumRawY += v.vy;
      var len = Math.hypot(v.vx, v.vy);
      if (len > maxSingleLen) maxSingleLen = len;
      if (v.vx < -0.06 * maxSingleLen || v.vy < -0.06 * maxSingleLen) hasNegative = true;
    });
    var sumLen = Math.hypot(sumRawX, sumRawY);
    // A shared origin hides parallel arrows. For a closed vertical sum,
    // carry each endpoint across to the next column, on a single scale.
    // The columns are terms of the sum, not points of application.
    if (!inclineDeg && parsed.length >= 3 && parsed.length <= 4 &&
        sumLen <= maxSingleLen * 1e-9 &&
        parsed.every(function(v){ return Math.abs(v.vx) <= maxSingleLen * 1e-9; })) {
      var levels = [0];
      parsed.forEach(function(v){levels.push(levels[levels.length - 1] + v.vy);});
      var topLevel = Math.max.apply(null, levels);
      var range = topLevel - Math.min.apply(null, levels);
      if (range > 0) {
        var panel = svgEl('svg', {viewBox:'0 0 600 450',role:'img',
          'aria-label':opts.title || 'Tổng các vectơ thẳng đứng',style:'width:100%;height:100%;display:block'});
        host.replaceChildren(panel);
        var col = 600 / parsed.length;
        var ys = levels.map(function(y){return 78 + 246 * ((topLevel-y) / range);});
        var textColor = dark ? '#F8FAFC' : '#0F172A';
        function caption(parent,x,y,str,size,limit) {
          var label = svgEl('text',{x:x,y:y,'font-size':size,'font-weight':700,
            'font-family':'system-ui,sans-serif',fill:textColor,'text-anchor':'middle'});
          label.textContent = str;
          parent.appendChild(label);
          if (label.getComputedTextLength() > limit) {
            label.setAttribute('textLength',limit);
            label.setAttribute('lengthAdjust','spacingAndGlyphs');
          }
        }
        caption(panel,300,40,opts.title || 'Cộng vectơ theo phương đứng',24,560);
        var steps = parsed.map(function(v,i){
          var g=svgEl('g',{'data-vector-term':i});
          panel.appendChild(g);
          var x=col*(i+.5), y=ys[i], end=ys[i+1];
          if (i) g.appendChild(svgEl('line',{x1:x-col,y1:y,x2:x,y2:y,
            stroke:textColor,'stroke-width':2,'stroke-dasharray':'5 5',opacity:.45}));
          var head=Math.sign(end-y)*Math.min(16,Math.abs(end-y)*.45);
          if (head) g.appendChild(svgEl('path',{d:'M'+x+' '+y+'V'+end+'m'+(-head*.6)+' '+(-head)+'l'+(head*.6)+' '+head+'l'+(head*.6)+' '+(-head),
            fill:'none',stroke:v.color,'stroke-width':5,'stroke-linejoin':'round'}));
          else g.appendChild(svgEl('circle',{cx:x,cy:y,r:4,fill:v.color}));
          caption(g,x,372,v.label,22,col-12);
          return g;
        });
        var result=svgEl('g',{'data-vector-sum':''});
        panel.appendChild(result);
        caption(result,300,423,opts.equilibriumLabel || 'Σy = 0',25,550);
        function seekSum(p){
          steps.forEach(function(g,i){g.style.opacity=String(Math.max(0,Math.min(1,(p*parsed.length/.75-i)*2)));});
          result.style.opacity=String(Math.max(0,Math.min(1,(p-.75)*10)));
        }
        seekSum(.85);
        return {setProgress:seekSum,update:seekSum};
      }
    }
    // Show resultant parallelogram by default ONLY for 2-vector composition (unless explicitly requested),
    // and suppress near-zero equilibrium resultant (∑F ≈ 0) or >=3-force free-body diagrams unless showResultant === true!
    var showResultant = opts.showResultant === true
      ? (sumLen > 0.08 * maxSingleLen)
      : (opts.showResultant !== false && parsed.length === 2 && inclineDeg === 0 && sumLen > 0.14 * maxSingleLen);

    var W = 600, H = 350;
    var centered = hasNegative || inclineDeg > 0 || parsed.length >= 3;
    var ox = centered ? Math.round(W * 0.5) : 138;
    var oy = inclineDeg > 0 ? 184 : (centered ? 186 : H - 68);
    var targetRadius = centered ? 106 : 154;

    var maxRef = maxSingleLen;
    if (showResultant && sumLen > maxRef) maxRef = sumLen;
    var scale = targetRadius / Math.max(1e-6, maxRef);

    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var axisCol = dark ? 'rgba(148,163,184,0.42)' : '#64748B';
    var pillBg = dark ? 'rgba(15,23,42,0.90)' : 'rgba(255,255,255,0.93)';

    host.innerHTML = '';
    if (host.clientHeight < 120) host.style.minHeight = '230px';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    var uid = 'pv-' + Math.random().toString(36).slice(2, 7);
    var defs = svgEl('defs');
    parsed.forEach(function (v, idx) {
      var m = svgEl('marker', {
        id: uid + '-v-' + idx, viewBox: '0 0 10 10', refX: 7.5, refY: 5,
        markerWidth: 6.5, markerHeight: 6.5, orient: 'auto',
      });
      m.appendChild(svgEl('path', { d: 'M 0 1 L 9 5 L 0 9 z', fill: v.color }));
      defs.appendChild(m);
    });
    var mRes = svgEl('marker', {
      id: uid + '-res', viewBox: '0 0 10 10', refX: 7.5, refY: 5,
      markerWidth: 6.5, markerHeight: 6.5, orient: 'auto',
    });
    mRes.appendChild(svgEl('path', { d: 'M 0 1 L 9 5 L 0 9 z', fill: '#F59E0B' }));
    defs.appendChild(mRes);
    svg.appendChild(defs);

    if (opts.title) {
      var cleanVecTtl = _clipLabel(opts.title, 68);
      var ttl = svgEl('text', {
        x: W / 2, y: 23, 'text-anchor': 'middle', fill: ink,
        'font-size': _titleFontSize(cleanVecTtl, 13.0), 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      ttl.textContent = cleanVecTtl;
      svg.appendChild(ttl);
    }

    // Background reference: Inclined Plane Ramp + Mass Block OR Cartesian Axes
    if (inclineDeg > 0) {
      var aRad = (inclineDeg * Math.PI) / 180;
      var cosA = Math.cos(aRad), sinA = Math.sin(aRad);
      // Block half-height = 16 -> ramp surface sits 16px along downward normal (sinA, cosA in screen coords!)
      var surfX = ox + 16 * sinA;
      var surfY = oy + 16 * cosA;
      // Ramp goes down-right along (+cosA, +sinA) to baseY = H - 36, and up-left along (-cosA, -sinA)
      var baseY = H - 38;
      var tDown = Math.max(60, (baseY - surfY) / Math.max(0.2, sinA));
      var tUp = Math.min(130, (surfY - 76) / Math.max(0.2, sinA));
      var toeX = Math.min(W - 44, surfX + tDown * cosA);
      var toeY = surfY + (toeX - surfX) * Math.tan(aRad);
      var topX = Math.max(54, surfX - tUp * cosA);
      var topY = surfY - (surfX - topX) * Math.tan(aRad);

      // Right-triangle inclined wedge
      svg.appendChild(svgEl('polygon', {
        points: topX.toFixed(1) + ',' + topY.toFixed(1) + ' ' + toeX.toFixed(1) + ',' + toeY.toFixed(1) + ' ' + topX.toFixed(1) + ',' + toeY.toFixed(1),
        fill: dark ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.22)',
        stroke: axisCol, 'stroke-width': 1.8, 'stroke-linejoin': 'round',
      }));
      // Angle α badge placed cleanly right beneath the acute corner so shallow slopes (5°–12°) never intersect the text
      var angTxt = svgEl('text', {
        x: (toeX - 28).toFixed(1), y: (toeY + 14).toFixed(1), 'text-anchor': 'end', fill: muted,
        'font-size': 11, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
      });
      angTxt.textContent = 'α = ' + inclineDeg + '°';
      svg.appendChild(angTxt);

      // Mass block m sitting flush on the inclined surface, centered at (ox, oy)
      var blkG = svgEl('g', { transform: 'translate(' + ox + ',' + oy + ') rotate(' + inclineDeg + ')' });
      blkG.appendChild(svgEl('rect', {
        x: -24, y: -16, width: 48, height: 32, rx: 6,
        fill: dark ? '#1E293B' : '#E2E8F0', stroke: dark ? '#94A3B8' : '#475569', 'stroke-width': 2,
      }));
      blkG.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 4, fill: ink }));
      svg.appendChild(blkG);
    } else {
      var xMin = centered ? 64 : 52;
      var xMax = W - 52;
      var yMax = H - 30;
      var yMin = 42;
      svg.appendChild(svgEl('line', { x1: xMin, y1: oy, x2: xMax, y2: oy, stroke: axisCol, 'stroke-width': 1.4, 'stroke-dasharray': centered ? '4 4' : '' }));
      svg.appendChild(svgEl('line', { x1: ox, y1: yMax, x2: ox, y2: yMin, stroke: axisCol, 'stroke-width': 1.4, 'stroke-dasharray': centered ? '4 4' : '' }));
      // Center mass / junction node
      svg.appendChild(svgEl('circle', { cx: ox, cy: oy, r: 7, fill: dark ? '#1E293B' : '#FFFFFF', stroke: ink, 'stroke-width': 2.2 }));
      svg.appendChild(svgEl('circle', { cx: ox, cy: oy, r: 2.8, fill: ink }));
    }

    // A nearly closed polygon does not establish static equilibrium.
    if (opts.equilibriumLabel || (!showResultant && inclineDeg === 0 && parsed.length >= 3 && sumLen <= 1e-9 * maxSingleLen)) {
      var eqPill = svgEl('text', {
        x: W - 18, y: H - 14, 'text-anchor': 'end', fill: dark ? '#34D399' : '#047857',
        'font-size': 11, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
      });
      eqPill.textContent = _clipLabel(opts.equilibriumLabel || 'Tổng vectơ bằng 0', 30);
      svg.appendChild(eqPill);
    }

    var dynLayer = svgEl('g');
    svg.appendChild(dynLayer);
    host.appendChild(svg);

    // Pre-compute full vector geometry & final non-overlapping label positions ONCE
    // so labels fade in cleanly at their resting positions instead of sliding/jittering while arrows grow!
    var geom = parsed.map(function (v, idx) {
      var fullDx = v.vx * scale;
      var fullDy = -v.vy * scale;
      var fullLen = Math.hypot(fullDx, fullDy);
      var ux = fullLen > 0.01 ? fullDx / fullLen : 1;
      var uy = fullLen > 0.01 ? fullDy / fullLen : 0;
      var wEst = Math.max(48, Math.round(v.label.length * 7.2 + 18));
      var hEst = 22;
      return {
        idx: idx,
        v: v,
        fullDx: fullDx,
        fullDy: fullDy,
        fullLen: fullLen,
        ux: ux,
        uy: uy,
        labelBox: {
          cx: ox + fullDx + ux * (18 + wEst * 0.38),
          cy: oy + fullDy + uy * 20,
          w: wEst,
          h: hEst,
          text: v.label,
          color: v.color,
          bold: false,
          ownerIdx: idx,
        },
      };
    });

    var resFullDx = sumRawX * scale;
    var resFullDy = -sumRawY * scale;
    var resFullLen = Math.hypot(resFullDx, resFullDy);
    var resLabelBox = null;
    if (showResultant && resFullLen > 0.01) {
      var rTxt0 = _clipLabel(opts.resultantLabel || 'F_hl (Hợp lực)', 22);
      var rux0 = resFullDx / resFullLen, ruy0 = resFullDy / resFullLen;
      var rw0 = Math.max(54, Math.round(rTxt0.length * 7.4 + 18));
      resLabelBox = {
        cx: ox + resFullDx + rux0 * (18 + rw0 * 0.38),
        cy: oy + resFullDy + ruy0 * 20,
        w: rw0,
        h: 22,
        text: rTxt0,
        color: '#F59E0B',
        bold: true,
        ownerIdx: -1,
      };
    }

    var allFinalBoxes = geom.map(function (g) { return g.labelBox; });
    if (resLabelBox) allFinalBoxes.push(resLabelBox);
    var obstacleBox = {
      cx: ox,
      cy: oy,
      w: inclineDeg > 0 ? 72 : 28,
      h: inclineDeg > 0 ? 54 : 28,
    };
    for (var pass = 0; pass < 12; pass++) {
      for (var i = 0; i < allFinalBoxes.length; i++) {
        var a = allFinalBoxes[i];
        var mOvX = (a.w + obstacleBox.w) / 2 + 10 - Math.abs(a.cx - obstacleBox.cx);
        var mOvY = (a.h + obstacleBox.h) / 2 + 10 - Math.abs(a.cy - obstacleBox.cy);
        if (mOvX > 0 && mOvY > 0) {
          if (mOvY <= mOvX) a.cy += (a.cy < obstacleBox.cy ? -1 : 1) * (mOvY + 2);
          else a.cx += (a.cx < obstacleBox.cx ? -1 : 1) * (mOvX + 2);
        }
        for (var j = i + 1; j < allFinalBoxes.length; j++) {
          var b = allFinalBoxes[j];
          var ovX = (a.w + b.w) / 2 + 10 - Math.abs(a.cx - b.cx);
          var ovY = (a.h + b.h) / 2 + 8 - Math.abs(a.cy - b.cy);
          if (ovX > 0 && ovY > 0) {
            if (ovY <= ovX) {
              var dirY = a.cy <= b.cy ? -1 : 1;
              a.cy += dirY * (ovY * 0.55);
              b.cy -= dirY * (ovY * 0.55);
            } else {
              var dirX = a.cx <= b.cx ? -1 : 1;
              a.cx += dirX * (ovX * 0.55);
              b.cx -= dirX * (ovX * 0.55);
            }
          }
        }
        a.cx = Math.max(12 + a.w / 2, Math.min(W - 12 - a.w / 2, a.cx));
        a.cy = Math.max(40 + a.h / 2, Math.min(H - 16 - a.h / 2, a.cy));
      }
    }

    function easeOutCubic(u) {
      var c = Math.max(0, Math.min(1, u));
      return 1 - Math.pow(1 - c, 3);
    }

    function setProgress(p) {
      var prog = clamp01(p);
      dynLayer.innerHTML = '';
      var nVec = geom.length;
      var rProg = easeOutCubic((prog - 0.44) / 0.36);

      // 1. Parallelogram dashed guides (behind vector arrows)
      if (showResultant && nVec >= 2 && rProg > 0.05) {
        var p0x = geom[0].fullDx, p0y = geom[0].fullDy;
        var p1x = geom[1].fullDx, p1y = geom[1].fullDy;
        dynLayer.appendChild(svgEl('line', {
          x1: (ox + p0x).toFixed(1), y1: (oy + p0y).toFixed(1), x2: (ox + resFullDx).toFixed(1), y2: (oy + resFullDy).toFixed(1),
          stroke: axisCol, 'stroke-width': 1.4, 'stroke-dasharray': '5 5', opacity: rProg.toFixed(2),
        }));
        dynLayer.appendChild(svgEl('line', {
          x1: (ox + p1x).toFixed(1), y1: (oy + p1y).toFixed(1), x2: (ox + resFullDx).toFixed(1), y2: (oy + resFullDy).toFixed(1),
          stroke: axisCol, 'stroke-width': 1.4, 'stroke-dasharray': '5 5', opacity: rProg.toFixed(2),
        }));
      }

      // 2. Individual force/velocity vectors: smooth staggered reveal from origin (no snapping arrowheads or sliding pills!)
      var spanTotal = showResultant ? 0.48 : 0.72;
      var durEach = nVec <= 2 ? 0.28 : Math.max(0.18, Math.min(0.26, spanTotal / (nVec * 0.72)));
      var stepStart = nVec > 1 ? (spanTotal - durEach) / (nVec - 1) : 0;

      geom.forEach(function (g, idx) {
        var t0 = 0.04 + idx * stepStart;
        var rawU = Math.max(0, Math.min(1, (prog - t0) / Math.max(0.08, durEach)));
        if (rawU <= 0.01) return;
        var u = easeOutCubic(rawU);
        var alpha = Math.min(1, rawU / 0.18);
        var dx = g.fullDx * u;
        var dy = g.fullDy * u;
        var lenPx = Math.hypot(dx, dy);
        var tx = ox + dx;
        var ty = oy + dy;

        var lineAttrs = {
          x1: ox, y1: oy, x2: tx.toFixed(1), y2: ty.toFixed(1),
          stroke: g.v.color, 'stroke-width': 3.2, 'stroke-linecap': 'butt',
          opacity: alpha.toFixed(2),
        };
        if (lenPx >= 10) lineAttrs['marker-end'] = 'url(#' + uid + '-v-' + idx + ')';
        dynLayer.appendChild(svgEl('line', lineAttrs));

        // Smooth opacity fade-in at FINAL resting label position once arrow passes 55%
        var lblAlpha = Math.max(0, Math.min(1, (rawU - 0.50) / 0.35));
        if (lblAlpha > 0.02) {
          var lb = g.labelBox;
          var lg = svgEl('g', { opacity: lblAlpha.toFixed(2) });
          lg.appendChild(svgEl('rect', {
            x: (lb.cx - lb.w / 2).toFixed(1), y: (lb.cy - lb.h / 2).toFixed(1),
            width: lb.w, height: lb.h, rx: 6,
            fill: pillBg, stroke: lb.color, 'stroke-width': 1.2,
          }));
          var tEl = svgEl('text', {
            x: lb.cx.toFixed(1), y: (lb.cy + 4.2).toFixed(1), 'text-anchor': 'middle',
            fill: lb.color, 'font-size': 11.5, 'font-weight': 800,
            'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
          });
          tEl.textContent = lb.text;
          lg.appendChild(tEl);
          dynLayer.appendChild(lg);
        }
      });

      // 3. Resultant vector F_hl
      if (showResultant && rProg > 0.03) {
        var rdx = resFullDx * rProg;
        var rdy = resFullDy * rProg;
        var rLen = Math.hypot(rdx, rdy);
        var rx = ox + rdx, ry = oy + rdy;
        var rAlpha = Math.min(1, rProg / 0.18);
        var rAttrs = {
          x1: ox, y1: oy, x2: rx.toFixed(1), y2: ry.toFixed(1),
          stroke: '#F59E0B', 'stroke-width': 3.8, 'stroke-linecap': 'butt',
          opacity: rAlpha.toFixed(2),
        };
        if (rLen >= 10) rAttrs['marker-end'] = 'url(#' + uid + '-res)';
        dynLayer.appendChild(svgEl('line', rAttrs));

        if (resLabelBox) {
          var rlAlpha = Math.max(0, Math.min(1, (rProg - 0.50) / 0.35));
          if (rlAlpha > 0.02) {
            var rlg = svgEl('g', { opacity: rlAlpha.toFixed(2) });
            rlg.appendChild(svgEl('rect', {
              x: (resLabelBox.cx - resLabelBox.w / 2).toFixed(1), y: (resLabelBox.cy - resLabelBox.h / 2).toFixed(1),
              width: resLabelBox.w, height: resLabelBox.h, rx: 6,
              fill: pillBg, stroke: '#F59E0B', 'stroke-width': 1.5,
            }));
            var rtEl = svgEl('text', {
              x: resLabelBox.cx.toFixed(1), y: (resLabelBox.cy + 4.2).toFixed(1), 'text-anchor': 'middle',
              fill: '#F59E0B', 'font-size': 12, 'font-weight': 900,
              'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
            });
            rtEl.textContent = resLabelBox.text;
            rlg.appendChild(rtEl);
            dynLayer.appendChild(rlg);
          }
        }
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress };
  }

  /**
   * 4. PhysicsViz.beamStress(target, opts)
   * Structural / Civil Engineering simply-supported beam with dynamic Euler-Bernoulli elastic deflection f_max + Bending Moment M(x).
   */
  function beamStress(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var spanInput = opts.span == null ? '12' : String(opts.span).trim();
    var spanLiteral = spanInput.match(/^(\d+(?:[.,]\d+)?)\s*(?:m)?$/i);
    var spanNum = spanLiteral ? Number(spanLiteral[1].replace(',', '.')) : null;
    if (spanNum === null ? !/^[\p{L}][\p{L}–-]*$/u.test(spanInput) : !Number.isFinite(spanNum) || spanNum <= 0) {
      throw new RangeError('Nhịp dầm phải là số dương theo mét hoặc ký hiệu như L.');
    }
    var loadKn = opts.loadKn == null ? 120 : Number(opts.loadKn);
    if (!Number.isFinite(loadKn) || loadKn < 0 || typeof opts.loadKn === 'boolean' || opts.loadKn === '') {
      throw new RangeError('Tải tập trung phải là số không âm theo kN.');
    }
    var unit = opts.unit || 'kN·m';
    var momentUnit = String(unit).replace(/[\s.*·×]/g, '').toLowerCase();
    if (momentUnit !== 'knm' && momentUnit !== 'nm') throw new RangeError('Đơn vị mômen phải là kN·m hoặc N·m.');
    var fullMoment = spanNum === null ? null : (loadKn * spanNum / 4) * (momentUnit === 'nm' ? 1000 : 1);
    if (fullMoment !== null && !Number.isFinite(fullMoment)) throw new RangeError('Mômen vượt phạm vi biểu diễn.');
    if (opts.maxMoment != null && (fullMoment === null || !Number.isFinite(Number(opts.maxMoment)) || Math.abs(Number(opts.maxMoment) - fullMoment) > 1e-8 * Math.max(1, fullMoment))) {
      throw new RangeError('Mômen nguồn chưa khớp với P × L / 4 của dầm đơn giản chịu tải tại giữa nhịp.');
    }
    unit = momentUnit === 'nm' ? 'N·m' : 'kN·m';
    var spanText = spanNum === null ? 'Nhịp dầm ' + spanInput : 'Nhịp dầm L = ' + spanNum + ' m';
    function displayValue(n) { return String(Number(n.toPrecision(7))); }

    var W = 640, H = 340;
    var bx1 = 90, bx2 = 550;
    var beamY = 122;
    var mBaseY = 216;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, 'data-vendor-viz': 'physics-beam', style: 'width:100%;height:100%;display:block;' });

    if (opts.title) {
      var ttl = svgEl('text', {
        x: W / 2, y: 24, 'text-anchor': 'middle', fill: ink,
        'font-size': 13.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      ttl.textContent = opts.title;
      svg.appendChild(ttl);
    }

    // Dashed undeformed reference neutral axis
    svg.appendChild(svgEl('line', {
      x1: bx1, y1: beamY, x2: bx2, y2: beamY,
      stroke: muted, 'stroke-width': 1.4, 'stroke-dasharray': '6 4', opacity: 0.65,
    }));

    // Pin & roller supports anchored at (bx1, beamY + 9) and (bx2, beamY + 9)
    svg.appendChild(svgEl('polygon', {
      points: bx1 + ',' + (beamY + 9) + ' ' + (bx1 - 14) + ',' + (beamY + 32) + ' ' + (bx1 + 14) + ',' + (beamY + 32),
      fill: '#0284C7',
    }));
    svg.appendChild(svgEl('polygon', {
      points: bx2 + ',' + (beamY + 9) + ' ' + (bx2 - 14) + ',' + (beamY + 30) + ' ' + (bx2 + 14) + ',' + (beamY + 30),
      fill: '#0284C7',
    }));
    svg.appendChild(svgEl('circle', { cx: bx2 - 6, cy: beamY + 34, r: 3, fill: '#0284C7' }));
    svg.appendChild(svgEl('circle', { cx: bx2 + 6, cy: beamY + 34, r: 3, fill: '#0284C7' }));

    var spanTxt = svgEl('text', {
      x: (bx1 + bx2) / 2, y: beamY + 56, 'text-anchor': 'middle', fill: muted,
      'font-size': 11, 'font-weight': 700, 'font-family': 'ui-monospace, monospace',
    });
    spanTxt.textContent = spanText;
    svg.appendChild(spanTxt);

    var dynLayer = svgEl('g');
    svg.appendChild(dynLayer);
    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      dynLayer.innerHTML = '';

      // All drawings follow the same applied load. The normalized elastic
      // shape is drawn in pixels because no E or I is supplied to this visual.
      var loadP = Math.min(1, prog / 0.72);
      var appliedLoad = loadKn * loadP;
      var sag = loadKn > 0 ? 24 * loadP : 0;
      var cx = (bx1 + bx2) / 2;
      var hHalf = 8.5;
      // Left half: w/w_mid = (3u - u³)/2 for u = 2x/L. Mirror on the right.
      function elasticPath(y, start, end) {
        var third = (end - start) / 6;
        var midY = y + sag;
        return 'C ' + (start + third) + ' ' + (y + sag / 2) + ' ' + (cx - third) + ' ' + midY + ' ' + cx + ' ' + midY +
          ' C ' + (cx + third) + ' ' + midY + ' ' + (end - third) + ' ' + (y + sag / 2) + ' ' + end + ' ' + y;
      }

      var beamRibbonD = [
        'M', bx1, (beamY - hHalf),
        elasticPath(beamY - hHalf, bx1, bx2),
        'L', bx2, (beamY + hHalf),
        elasticPath(beamY + hHalf, bx2, bx1),
        'Z',
      ].join(' ');
      dynLayer.appendChild(svgEl('path', {
        d: beamRibbonD,
        fill: dark ? 'rgba(56,189,248,0.18)' : 'rgba(148,163,184,0.36)',
        stroke: dark ? '#64748B' : '#475569',
        'stroke-width': 1.5,
      }));
      // Top fiber in compression (blue) & bottom fiber in tension (coral-red)
      dynLayer.appendChild(svgEl('path', {
        d: 'M ' + bx1 + ' ' + (beamY - hHalf) + ' ' + elasticPath(beamY - hHalf, bx1, bx2),
        fill: 'none', stroke: '#0284C7', 'stroke-width': 2.6,
      }));
      dynLayer.appendChild(svgEl('path', {
        d: 'M ' + bx1 + ' ' + (beamY + hHalf) + ' ' + elasticPath(beamY + hHalf, bx1, bx2),
        fill: 'none', stroke: '#EF4444', 'stroke-width': 2.6,
      }));
      // Elastic neutral curve
      dynLayer.appendChild(svgEl('path', {
        d: 'M ' + bx1 + ' ' + beamY + ' ' + elasticPath(beamY, bx1, bx2),
        fill: 'none', stroke: dark ? '#38BDF8' : '#1D4ED8', 'stroke-width': 1.6, 'stroke-dasharray': '4 3', 'data-beam-axis': '1',
      }));

      // Deflection indicator f_max at midspan
      if (sag >= 5) {
        dynLayer.appendChild(svgEl('line', {
          x1: cx, y1: beamY, x2: cx, y2: (beamY + sag).toFixed(1),
          stroke: '#10B981', 'stroke-width': 2,
        }));
        var fBadgeBg = svgEl('rect', {
          x: cx + 10, y: beamY + sag * 0.5 - 8, width: 86, height: 17, rx: 4,
          fill: dark ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.92)', stroke: '#10B981', 'stroke-width': 1,
        });
        dynLayer.appendChild(fBadgeBg);
        var fLbl = svgEl('text', {
          x: cx + 53, y: beamY + sag * 0.5 + 4, 'text-anchor': 'middle', fill: dark ? '#34D399' : '#047857',
          'font-size': 10.2, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        });
        fLbl.textContent = 'Võng minh họa';
        dynLayer.appendChild(fLbl);
      }

      // Center downward load arrow P tracking deflected top surface!
      var arrTop = 46;
      var arrBot = beamY - hHalf + sag - 4;
      var curBot = arrTop + (arrBot - arrTop) * loadP;
      if (appliedLoad > 0) {
        dynLayer.appendChild(svgEl('line', { x1: cx, y1: arrTop, x2: cx, y2: curBot.toFixed(1), stroke: '#EF4444', 'stroke-width': 3.8 }));
        dynLayer.appendChild(svgEl('polygon', {
          points: cx + ',' + (curBot + 4).toFixed(1) + ' ' + (cx - 8) + ',' + (curBot - 10).toFixed(1) + ' ' + (cx + 8) + ',' + (curBot - 10).toFixed(1),
          fill: '#EF4444',
        }));
      }
      var pLbl = svgEl('text', {
          x: cx + 14, y: 68, fill: '#EF4444', 'font-size': 12.5, 'font-weight': 900,
          'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        });
      pLbl.textContent = 'P = ' + displayValue(appliedLoad) + ' kN';
      dynLayer.appendChild(pLbl);

      // Moment diagram M(x) below beam
      var depth = loadKn > 0 ? 82 * loadP : 0;
      dynLayer.appendChild(svgEl('line', {
        x1: bx1, y1: mBaseY, x2: bx2, y2: mBaseY, stroke: muted, 'stroke-width': 1.4, 'stroke-dasharray': '4 4',
      }));
      if (depth > 0) {
        dynLayer.appendChild(svgEl('polygon', {
          points: bx1 + ',' + mBaseY + ' ' + cx + ',' + (mBaseY + depth).toFixed(1) + ' ' + bx2 + ',' + mBaseY,
          fill: 'rgba(245,158,11,0.25)', stroke: '#D97706', 'stroke-width': 2.6,
        }));
      }
      var mLbl = svgEl('text', {
          x: cx, y: (mBaseY + depth + 19).toFixed(1), 'text-anchor': 'middle', fill: dark ? '#FBBF24' : '#B45309',
          'font-size': 12.5, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        });
      mLbl.textContent = appliedLoad === 0 ? 'M_max = 0 ' + unit : fullMoment === null
        ? 'M_max = P × ' + spanInput + ' / 4'
        : 'M_max = ' + displayValue(fullMoment * loadP) + ' ' + unit;
      dynLayer.appendChild(mLbl);
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /* ============================================================================
   * PhysicsViz v2.0 — Pin-Anchored IEEE/IEC Electrical Schematic Engine
   * Mathematically guarantees 0 floating wires, 0 misplaced G/D/S pins, proper
   * +VCC rails, IEC 3-bar GND symbols, Flyback Diodes & 60fps current particles.
   * ============================================================================ */

  function drawText(svg, x, y, text, opts) {
    var o = opts || {};
    var el = svgEl('text', {
      x: x,
      y: y,
      'text-anchor': o.anchor || 'middle',
      fill: o.fill || '#F8FAFC',
      'font-size': o.size || 12,
      'font-weight': o.weight || 800,
      'font-family': o.mono ? 'ui-monospace, monospace' : 'Be Vietnam Pro, system-ui, sans-serif',
    });
    el.textContent = String(text == null ? '' : text);
    svg.appendChild(el);
    return el;
  }

  function drawSolderDot(svg, x, y, color) {
    return svg.appendChild(svgEl('circle', { cx: x, cy: y, r: 4, fill: color || '#38BDF8' }));
  }

  function drawGndSymbol(svg, x, y, color, label) {
    var col = color || '#38BDF8';
    var g = svgEl('g');
    g.appendChild(svgEl('line', { x1: x, y1: y, x2: x, y2: y + 12, stroke: col, 'stroke-width': 2.6 }));
    g.appendChild(svgEl('line', { x1: x - 14, y1: y + 12, x2: x + 14, y2: y + 12, stroke: col, 'stroke-width': 2.8, 'stroke-linecap': 'round' }));
    g.appendChild(svgEl('line', { x1: x - 9, y1: y + 18, x2: x + 9, y2: y + 18, stroke: col, 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
    g.appendChild(svgEl('line', { x1: x - 4, y1: y + 24, x2: x + 4, y2: y + 24, stroke: col, 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
    if (label !== false) {
      drawText(g, x, y + 38, label || 'GND', { fill: col, size: 11, weight: 800, mono: true });
    }
    svg.appendChild(g);
    return { top: { x: x, y: y } };
  }

  function drawVccNode(svg, x, y, label, color) {
    var col = color || '#F87171';
    var g = svgEl('g');
    g.appendChild(svgEl('line', { x1: x - 16, y1: y, x2: x + 16, y2: y, stroke: col, 'stroke-width': 3.2, 'stroke-linecap': 'round' }));
    g.appendChild(svgEl('circle', { cx: x, cy: y, r: 3.5, fill: col }));
    drawText(g, x, y - 9, label || '+12V (VCC)', { fill: col, size: 11.5, weight: 900, mono: true });
    svg.appendChild(g);
    return { bottom: { x: x, y: y } };
  }

  // Exact IEEE N-Channel Enhancement MOSFET centered at (cx, cy)
  // Returns exact pin coordinates: G (left), D (top), S (bottom)
  function drawNmosSymbol(svg, cx, cy, opts) {
    opts = opts || {};
    var dark = opts.dark !== false;
    var active = opts.active !== false;
    var col = active ? (opts.activeColor || '#34D399') : (opts.idleColor || '#64748B');
    var gateCol = opts.gateColor || '#FBBF24';
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var bg = dark ? '#0B1324' : '#FFFFFF';
    var flipX = opts.flipX ? -1 : 1; // flipX=-1 puts Gate on the right side (handy for right leg of H-Bridge!)

    var g = svgEl('g');
    // Outer protective ring
    g.appendChild(svgEl('circle', {
      cx: cx, cy: cy, r: 27,
      fill: bg, stroke: col, 'stroke-width': active ? 2.6 : 1.8,
      'fill-opacity': 0.96,
    }));

    // Gate lead & insulated gate bar
    var gxPin = cx - 34 * flipX;
    var gxBar = cx - 10 * flipX;
    var chX = cx - 3 * flipX;
    var dsX = cx + 12 * flipX;
    var dPinY = cy - 32;
    var sPinY = cy + 32;

    g.appendChild(svgEl('line', { x1: gxPin, y1: cy + 8, x2: gxBar, y2: cy + 8, stroke: gateCol, 'stroke-width': 2.6 }));
    g.appendChild(svgEl('line', { x1: gxBar, y1: cy - 13, x2: gxBar, y2: cy + 13, stroke: gateCol, 'stroke-width': 2.8, 'stroke-linecap': 'round' }));

    // 3 broken channel bars (enhancement-mode N-MOSFET standard!)
    [-12, -2, 8].forEach(function (dy) {
      g.appendChild(svgEl('line', { x1: chX, y1: cy + dy, x2: chX, y2: cy + dy + 6, stroke: col, 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
    });

    // Drain lead (top -> down -> left to top channel segment)
    g.appendChild(svgEl('path', {
      d: 'M ' + dsX + ' ' + dPinY + ' L ' + dsX + ' ' + (cy - 9) + ' L ' + chX + ' ' + (cy - 9),
      fill: 'none', stroke: col, 'stroke-width': 2.6, 'stroke-linejoin': 'round',
    }));

    // Source lead (bottom -> up -> left to bottom channel segment)
    g.appendChild(svgEl('path', {
      d: 'M ' + dsX + ' ' + sPinY + ' L ' + dsX + ' ' + (cy + 11) + ' L ' + chX + ' ' + (cy + 11),
      fill: 'none', stroke: col, 'stroke-width': 2.6, 'stroke-linejoin': 'round',
    }));

    // Center substrate connection + inward N-channel arrow pointing to channel
    g.appendChild(svgEl('line', { x1: chX, y1: cy + 1, x2: dsX, y2: cy + 1, stroke: col, 'stroke-width': 2.2 }));
    g.appendChild(svgEl('line', { x1: dsX, y1: cy + 1, x2: dsX, y2: cy + 11, stroke: col, 'stroke-width': 2.2 }));
    var tipX = chX + 2 * flipX;
    var baseX = chX + 9 * flipX;
    g.appendChild(svgEl('polygon', {
      points: tipX + ',' + (cy + 1) + ' ' + baseX + ',' + (cy - 3.5) + ' ' + baseX + ',' + (cy + 5.5),
      fill: col,
    }));

    // Non-overlapping pin labels (G, D, S) tucked cleanly outside the circle!
    if (opts.showPinLabels !== false) {
      drawText(g, cx - 29 * flipX, cy - 4, 'G', { fill: gateCol, size: 11, weight: 900, mono: true });
      drawText(g, dsX + 12 * flipX, cy - 22, 'D', { fill: col, size: 11, weight: 900, mono: true });
      drawText(g, dsX + 12 * flipX, cy + 28, 'S', { fill: col, size: 11, weight: 900, mono: true });
    }

    // Component designator & ON/OFF status pill outside
    if (opts.name) {
      var lblX = opts.labelSide === 'right' ? cx + 40 : opts.labelSide === 'left' ? cx - 40 : cx + 38 * flipX;
      var anchor = opts.labelSide === 'left' ? 'end' : 'start';
      drawText(g, lblX, cy - 4, opts.name, { fill: ink, size: 12, weight: 900, anchor: anchor });
      if (opts.statusText) {
        drawText(g, lblX, cy + 12, opts.statusText, {
          fill: active ? '#34D399' : '#F87171', size: 10.5, weight: 800, anchor: anchor, mono: true,
        });
      }
    }

    svg.appendChild(g);
    return {
      group: g,
      pins: {
        G: { x: gxPin, y: cy + 8 },
        D: { x: dsX, y: dPinY },
        S: { x: dsX, y: sPinY },
      },
    };
  }

  function drawResistorSymbol(svg, cx, cy, orient, label, opts) {
    opts = opts || {};
    var col = opts.color || '#F59E0B';
    var ink = opts.dark === false ? '#0F172A' : '#E2E8F0';
    var g = svgEl('g');
    if (orient === 'v') {
      g.appendChild(svgEl('path', {
        d: 'M ' + cx + ' ' + (cy - 28) + ' l 0 6 l -9 4 l 18 8 l -18 8 l 18 8 l -18 8 l 9 4 l 0 6',
        fill: 'none', stroke: col, 'stroke-width': 2.5, 'stroke-linejoin': 'round',
      }));
      if (label) drawText(g, cx + 16, cy + 4, label, { fill: ink, size: 11, weight: 800, anchor: 'start', mono: true });
      svg.appendChild(g);
      return { top: { x: cx, y: cy - 28 }, bottom: { x: cx, y: cy + 28 } };
    }
    g.appendChild(svgEl('path', {
      d: 'M ' + (cx - 28) + ' ' + cy + ' l 6 0 l 4 -9 l 8 18 l 8 -18 l 8 18 l 8 -18 l 4 9 l 6 0',
      fill: 'none', stroke: col, 'stroke-width': 2.5, 'stroke-linejoin': 'round',
    }));
    if (label) drawText(g, cx, cy - 16, label, { fill: ink, size: 11, weight: 800, mono: true });
    svg.appendChild(g);
    return { left: { x: cx - 28, y: cy }, right: { x: cx + 28, y: cy } };
  }

  function drawDiodeSymbol(svg, cx, cy, dir, label, opts) {
    opts = opts || {};
    var col = opts.color || '#A78BFA';
    var ink = opts.dark === false ? '#0F172A' : '#CBD5E1';
    var g = svgEl('g');
    if (dir === 'up') {
      // Cathode at top (y-22), Anode at bottom (y+22) — standard Flyback orientation!
      g.appendChild(svgEl('line', { x1: cx, y1: cy + 22, x2: cx, y2: cy + 9, stroke: col, 'stroke-width': 2.5 }));
      g.appendChild(svgEl('polygon', { points: (cx - 11) + ',' + (cy + 9) + ' ' + (cx + 11) + ',' + (cy + 9) + ' ' + cx + ',' + (cy - 9), fill: col, 'fill-opacity': 0.28, stroke: col, 'stroke-width': 2.3 }));
      g.appendChild(svgEl('line', { x1: cx - 11, y1: cy - 9, x2: cx + 11, y2: cy - 9, stroke: col, 'stroke-width': 3, 'stroke-linecap': 'round' }));
      g.appendChild(svgEl('line', { x1: cx, y1: cy - 9, x2: cx, y2: cy - 22, stroke: col, 'stroke-width': 2.5 }));
      if (label) {
        var isLeft = opts.labelSide === 'left';
        drawText(g, isLeft ? (cx - 18) : (cx + 18), cy + 4, label, { fill: ink, size: 10.5, weight: 800, anchor: isLeft ? 'end' : 'start' });
      }
      svg.appendChild(g);
      return { cathode: { x: cx, y: cy - 22 }, anode: { x: cx, y: cy + 22 } };
    }
    // Right-pointing diode (Anode left -> Cathode right)
    g.appendChild(svgEl('line', { x1: cx - 22, y1: cy, x2: cx - 9, y2: cy, stroke: col, 'stroke-width': 2.5 }));
    g.appendChild(svgEl('polygon', { points: (cx - 9) + ',' + (cy - 11) + ' ' + (cx - 9) + ',' + (cy + 11) + ' ' + (cx + 9) + ',' + cy, fill: col, 'fill-opacity': 0.28, stroke: col, 'stroke-width': 2.3 }));
    g.appendChild(svgEl('line', { x1: cx + 9, y1: cy - 11, x2: cx + 9, y2: cy + 11, stroke: col, 'stroke-width': 3, 'stroke-linecap': 'round' }));
    g.appendChild(svgEl('line', { x1: cx + 9, y1: cy, x2: cx + 22, y2: cy, stroke: col, 'stroke-width': 2.5 }));
    if (label) drawText(g, cx, cy - 16, label, { fill: ink, size: 10.5, weight: 800 });
    svg.appendChild(g);
    return { anode: { x: cx - 22, y: cy }, cathode: { x: cx + 22, y: cy } };
  }

  function drawMotorSymbol(svg, cx, cy, label, opts) {
    opts = opts || {};
    var col = opts.color || '#F59E0B';
    var dark = opts.dark !== false;
    var g = svgEl('g');
    g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: 24, fill: dark ? '#0F172A' : '#FFFFFF', stroke: col, 'stroke-width': 2.8 }));
    var rotorRing = svgEl('circle', {
      cx: cx, cy: cy, r: 18, fill: 'none', stroke: col, 'stroke-width': 1.6, 'stroke-dasharray': '5 5', opacity: 0.75,
    });
    g.appendChild(rotorRing);
    drawText(g, cx, cy + 6, 'M', { fill: col, size: 18, weight: 900 });
    if (label) {
      var ly = opts.labelPos === 'bottom' ? cy + 40 : opts.labelPos === 'left' ? cy + 4 : cy - 32;
      var lx = opts.labelPos === 'left' ? cx - 32 : cx;
      drawText(g, lx, ly, label, { fill: dark ? '#E2E8F0' : '#0F172A', size: 11.5, weight: 800, anchor: opts.labelPos === 'left' ? 'end' : 'middle' });
    }
    svg.appendChild(g);
    return {
      rotorRing: rotorRing,
      pins: {
        top: { x: cx, y: cy - 24 },
        bottom: { x: cx, y: cy + 24 },
        left: { x: cx - 24, y: cy },
        right: { x: cx + 24, y: cy },
      },
    };
  }

  // Helper to animate N particles along a polyline [{x,y}, ...] purely from progress p (0..1)
  function createPolylineParticles(svg, points, count, color, radius) {
    var segs = [];
    var total = 0;
    for (var i = 0; i < points.length - 1; i++) {
      var a = points[i], b = points[i + 1];
      var len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len > 0.1) {
        segs.push({ a: a, b: b, len: len, start: total });
        total += len;
      }
    }
    var dots = [];
    for (var k = 0; k < count; k++) {
      var d = svgEl('circle', { r: radius || 4, fill: color || '#34D399', stroke: '#0B1324', 'stroke-width': 1.2 });
      svg.appendChild(d);
      dots.push(d);
    }
    return {
      setProgress: function (p, visible) {
        for (var j = 0; j < dots.length; j++) {
          if (visible === false || total <= 0) {
            dots[j].setAttribute('opacity', '0');
            continue;
          }
          dots[j].setAttribute('opacity', '0.96');
          var dist = (((j / dots.length) + p * 1.6) % 1) * total;
          for (var s = 0; s < segs.length; s++) {
            var seg = segs[s];
            if (dist <= seg.start + seg.len || s === segs.length - 1) {
              var u = Math.max(0, Math.min(1, (dist - seg.start) / seg.len));
              dots[j].setAttribute('cx', (seg.a.x + (seg.b.x - seg.a.x) * u).toFixed(1));
              dots[j].setAttribute('cy', (seg.a.y + (seg.b.y - seg.a.y) * u).toFixed(1));
              break;
            }
          }
        }
      },
    };
  }

  /**
   * 5. PhysicsViz.mosfetSwitch(target, opts)
   * Textbook IEEE/IEC Low-Side N-MOSFET DC Motor Switch:
   *   +VCC (+12V) -> DC Motor M (with parallel Flyback Diode D1) -> MOSFET Q1 (D -> S) -> GND
   *   PWM -> R_gate -> Gate G (with R_pull-down to GND), with live Gate threshold switching!
   */
  function mosfetSwitch(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var rawVcc = opts.vcc !== undefined ? String(opts.vcc).trim() : '+12V (VCC)';
    if (/^\d+(?:[.,]\d+)?$/.test(rawVcc)) rawVcc = '+' + rawVcc + 'V (VCC)';
    else if (/^\d+(?:[.,]\d+)?\s*v$/i.test(rawVcc)) rawVcc = '+' + rawVcc.toUpperCase() + ' (VCC)';
    var vccLabel = _clipLabel(rawVcc, 22);

    var rawRg = opts.rGate !== undefined ? String(opts.rGate).trim() : 'R_G 100Ω';
    if (/^\d+(?:[.,]\d+)?$/.test(rawRg)) rawRg = 'R_G = ' + rawRg + 'Ω';
    else if (!/^r/i.test(rawRg)) rawRg = 'R_G ' + rawRg;
    var rGateLabel = _clipLabel(rawRg, 16);

    var loadLabel = _clipLabel(opts.loadLabel || opts.load || 'Tải Động Cơ', 19);
    var diodeLabel = _clipLabel(opts.diodeLabel || opts.diode || 'D1 (Flyback)', 16);

    var W = 640, H = 365;
    var wireCol = dark ? '#38BDF8' : '#0284C7';
    var powerCol = '#F87171';
    var activeCol = '#34D399';
    var idleCol = dark ? '#64748B' : '#94A3B8';
    var gateCol = '#FBBF24';
    var ink = dark ? '#F8FAFC' : '#0F172A';

    host.innerHTML = '';
    if (host.clientHeight < 120) host.style.minHeight = '260px';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    if (opts.title) {
      var cleanSwTtl = _clipLabel(opts.title, 70);
      drawText(svg, W / 2, 22, cleanSwTtl, { fill: ink, size: _titleFontSize(cleanSwTtl, 13.3), weight: 800 });
    }

    // Main vertical power column at X = 384 (MOSFET D/S aligned at X = 384 => MOSFET center cx = 372!)
    var powerX = 384;
    var mosCx = powerX - 12;
    var mosCy = 228;
    var gateY = mosCy + 8;   // exact Gate pin Y = 236!
    var vccY = 60;
    var topJuncY = 78;
    var motorY = 128;
    var drainJuncY = 178;
    var gndBusY = 304;
    var diodeX = 478;

    // 1. +VCC Power Node & top rail to Motor + Flyback Diode cathode
    drawVccNode(svg, powerX, vccY, vccLabel, powerCol);
    svg.appendChild(svgEl('line', { x1: powerX, y1: vccY, x2: powerX, y2: motorY - 24, stroke: powerCol, 'stroke-width': 2.8 }));
    drawSolderDot(svg, powerX, topJuncY, powerCol);

    // 2. DC Motor M centered directly on powerX
    var motor = drawMotorSymbol(svg, powerX, motorY, loadLabel, { dark: dark, color: '#F59E0B', labelPos: 'left' });

    // 3. Parallel Flyback Diode D1 protecting against inductive back-EMF
    var diode = drawDiodeSymbol(svg, diodeX, motorY, 'up', diodeLabel, { dark: dark, color: '#A78BFA' });
    svg.appendChild(svgEl('path', {
      d: 'M ' + powerX + ' ' + topJuncY + ' L ' + diodeX + ' ' + topJuncY + ' L ' + diodeX + ' ' + diode.cathode.y,
      fill: 'none', stroke: '#A78BFA', 'stroke-width': 2.2,
    }));
    svg.appendChild(svgEl('path', {
      d: 'M ' + powerX + ' ' + drainJuncY + ' L ' + diodeX + ' ' + drainJuncY + ' L ' + diodeX + ' ' + diode.anode.y,
      fill: 'none', stroke: '#A78BFA', 'stroke-width': 2.2,
    }));
    drawSolderDot(svg, powerX, drainJuncY, activeCol);

    // 4. N-MOSFET Q1 with exact D & S aligned to powerX = 384
    var q1 = drawNmosSymbol(svg, mosCx, mosCy, {
      dark: dark, active: true, name: 'Q1 (N-MOSFET)', statusText: 'Kênh D–S: DẪN', labelSide: 'right',
    });
    var dsWire = svgEl('line', { x1: powerX, y1: motor.pins.bottom.y, x2: q1.pins.D.x, y2: q1.pins.D.y, stroke: activeCol, 'stroke-width': 2.8 });
    svg.appendChild(dsWire);

    // Connect Q1.S -> GND bus -> 3-bar IEC GND symbol!
    svg.appendChild(svgEl('line', { x1: q1.pins.S.x, y1: q1.pins.S.y, x2: powerX, y2: gndBusY, stroke: wireCol, 'stroke-width': 2.8 }));
    drawGndSymbol(svg, powerX, gndBusY, wireCol, 'GND (0V)');

    // 5. Left PWM Driver -> R_gate -> Gate junction (with Pull-Down R_pd to GND) -> Q1.G!
    var pwmX = 82;
    var rGateX = 188;
    var pdX = 272;
    svg.appendChild(svgEl('circle', { cx: pwmX, cy: gateY, r: 22, fill: dark ? '#0F172A' : '#FFFFFF', stroke: wireCol, 'stroke-width': 2.6 }));
    svg.appendChild(svgEl('path', {
      d: 'M ' + (pwmX - 11) + ' ' + (gateY + 5) + ' l 5 0 l 0 -10 l 7 0 l 0 10 l 5 0 l 0 -10 l 4 0',
      fill: 'none', stroke: gateCol, 'stroke-width': 2.2, 'stroke-linejoin': 'round',
    }));
    drawText(svg, pwmX, gateY + 38, 'PWM (Gate)', { fill: wireCol, size: 11.5, weight: 800 });

    var rGate = drawResistorSymbol(svg, rGateX, gateY, 'h', rGateLabel, { dark: dark, color: gateCol });
    svg.appendChild(svgEl('line', { x1: pwmX + 22, y1: gateY, x2: rGate.left.x, y2: gateY, stroke: gateCol, 'stroke-width': 2.6 }));
    svg.appendChild(svgEl('line', { x1: rGate.right.x, y1: gateY, x2: q1.pins.G.x, y2: q1.pins.G.y, stroke: gateCol, 'stroke-width': 2.6 }));

    // Pull-down resistor R_pd = 10kΩ from Gate wire down to common GND bus!
    drawSolderDot(svg, pdX, gateY, gateCol);
    svg.appendChild(svgEl('line', { x1: pdX, y1: gateY, x2: pdX, y2: 266, stroke: wireCol, 'stroke-width': 2 }));
    svg.appendChild(svgEl('line', { x1: pdX, y1: 266, x2: pdX, y2: gndBusY, stroke: wireCol, 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
    svg.appendChild(svgEl('line', { x1: pdX, y1: gndBusY, x2: powerX, y2: gndBusY, stroke: wireCol, 'stroke-width': 2.4 }));
    drawSolderDot(svg, powerX, gndBusY, wireCol);
    drawText(svg, pdX - 8, 282, 'R_pd 10kΩ', { fill: dark ? '#94A3B8' : '#475569', size: 10, weight: 700, anchor: 'end', mono: true });

    // Status text element inside q1.group (last text element)
    var q1Texts = q1.group.querySelectorAll('text');
    var q1StatusEl = q1Texts.length ? q1Texts[q1Texts.length - 1] : null;
    var q1CircleEl = q1.group.querySelector('circle');

    // 6. Animated current particles along exact closed power loop (+VCC -> M -> D -> S -> GND) & PWM gate signal!
    var powerFlow = createPolylineParticles(svg, [
      { x: powerX, y: vccY },
      { x: powerX, y: motorY - 24 },
      { x: powerX, y: motorY + 24 },
      { x: powerX, y: mosCy - 26 },
      { x: powerX, y: mosCy + 26 },
      { x: powerX, y: gndBusY },
    ], 7, '#34D399', 4.2);

    var gateFlow = createPolylineParticles(svg, [
      { x: pwmX + 22, y: gateY },
      { x: rGate.left.x, y: gateY },
      { x: rGate.right.x, y: gateY },
      { x: q1.pins.G.x, y: q1.pins.G.y },
    ], 3, '#FBBF24', 3.6);

    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      // At p < 0.28, show Gate charging (OFF -> ON transition) unless alwaysOn === true!
      var isOn = opts.alwaysOn === true || prog >= 0.28;
      powerFlow.setProgress(prog, isOn);
      gateFlow.setProgress(prog * 1.4, prog >= 0.08);
      dsWire.setAttribute('stroke', isOn ? activeCol : idleCol);
      if (q1CircleEl) q1CircleEl.setAttribute('stroke', isOn ? activeCol : idleCol);
      if (q1StatusEl) {
        q1StatusEl.textContent = isOn ? 'V_GS > V_th: DẪN' : 'V_GS = 0V: NGẮT';
        q1StatusEl.setAttribute('fill', adaptTextFill(isOn ? '#34D399' : '#F87171', dark));
      }
      var spinDeg = isOn ? ((prog - 0.28) * 360 * 2.4) : 0;
      motor.rotorRing.setAttribute('transform', 'rotate(' + spinDeg.toFixed(1) + ' ' + powerX + ' ' + motorY + ')');
    }

    setProgress(0.75);
    return { setProgress: setProgress, update: setProgress };
  }

  /**
   * 6. PhysicsViz.hBridge(target, opts)
   * Textbook 4-MOSFET H-Bridge (Q1, Q2 High-Side; Q3, Q4 Low-Side) driving DC Motor M.
   * mode:
   *   - 'forward'     : Q1+Q4 ON -> CW ↻
   *   - 'reverse'     : Q2+Q3 ON -> CCW ↺
   *   - 'alternating' : Phase 1 (p < 0.44) Forward CW -> Dead-Time (0.44..0.56) ALL OFF -> Phase 2 (p >= 0.56) Reverse CCW!
   *   - 'structure'   : Static overview
   */
  function hBridge(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var rawMode = String(opts.mode || opts.direction || 'forward').toLowerCase();
    var isAlt = /alt|bi|switch|dead|both|đảo\s*chiều|luân\s*phiên/.test(rawMode);
    if (!opts.mode && /luân\s*phiên|trùng\s*dẫn|shoot-?through|dead-?time/i.test(String(opts.title || ''))) {
      isAlt = true;
    }
    var fixedRev = !isAlt && /rev|ccw|nghịch|ngược/.test(rawMode);
    var fixedStruct = !isAlt && !fixedRev && /struct|overview/.test(rawMode);
    var rawVcc = opts.vcc !== undefined ? String(opts.vcc).trim() : '+12V (VCC)';
    if (/^\d+(?:[.,]\d+)?$/.test(rawVcc)) rawVcc = '+' + rawVcc + 'V (VCC)';
    var vccLabel = _clipLabel(rawVcc, 22);

    var W = 640, H = 360;
    var powerCol = '#F87171';
    var gndCol = '#38BDF8';
    var fwdCol = '#34D399';
    var revCol = '#F43F5E';
    var idleWire = dark ? 'rgba(148,163,184,0.38)' : '#94A3B8';
    var ink = dark ? '#F8FAFC' : '#0F172A';

    host.innerHTML = '';
    if (host.clientHeight < 120) host.style.minHeight = '260px';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    if (opts.title) {
      var cleanSwTtl = _clipLabel(opts.title, 70);
      drawText(svg, W / 2, 22, cleanSwTtl, { fill: ink, size: _titleFontSize(cleanSwTtl, 13.3), weight: 800 });
    }

    var leftX = 186;
    var rightX = 454;
    var topY = 60;
    var hiY = 110;
    var midY = 180;
    var loY = 248;
    var botY = 298;

    // Top +VCC Rail
    svg.appendChild(svgEl('line', { x1: leftX - 18, y1: topY, x2: rightX + 18, y2: topY, stroke: powerCol, 'stroke-width': 3.2, 'stroke-linecap': 'round' }));
    drawText(svg, W / 2, topY - 10, vccLabel, { fill: powerCol, size: 11.5, weight: 900, mono: true });
    drawSolderDot(svg, leftX, topY, powerCol);
    drawSolderDot(svg, rightX, topY, powerCol);

    // Bottom GND Rail + 3-bar IEC GND symbol
    svg.appendChild(svgEl('line', { x1: leftX - 18, y1: botY, x2: rightX + 18, y2: botY, stroke: gndCol, 'stroke-width': 3, 'stroke-linecap': 'round' }));
    drawSolderDot(svg, leftX, botY, gndCol);
    drawSolderDot(svg, rightX, botY, gndCol);
    drawSolderDot(svg, W / 2, botY, gndCol);
    drawGndSymbol(svg, W / 2, botY, gndCol, 'GND');

    var q1 = drawNmosSymbol(svg, leftX - 12, hiY, {
      dark: dark, active: true, activeColor: fwdCol, name: 'Q1', statusText: 'ON', labelSide: 'left', showPinLabels: false,
    });
    var q3 = drawNmosSymbol(svg, leftX - 12, loY, {
      dark: dark, active: false, activeColor: revCol, name: 'Q3', statusText: 'OFF', labelSide: 'left', showPinLabels: false,
    });
    var q2 = drawNmosSymbol(svg, rightX + 12, hiY, {
      dark: dark, flipX: true, active: false, activeColor: revCol, name: 'Q2', statusText: 'OFF', labelSide: 'right', showPinLabels: false,
    });
    var q4 = drawNmosSymbol(svg, rightX + 12, loY, {
      dark: dark, flipX: true, active: true, activeColor: fwdCol, name: 'Q4', statusText: 'ON', labelSide: 'right', showPinLabels: false,
    });

    var wTopL = svgEl('line', { x1: leftX, y1: topY, x2: q1.pins.D.x, y2: q1.pins.D.y, stroke: idleWire, 'stroke-width': 2.6 });
    var wTopR = svgEl('line', { x1: rightX, y1: topY, x2: q2.pins.D.x, y2: q2.pins.D.y, stroke: idleWire, 'stroke-width': 2.6 });
    var wMidL = svgEl('line', { x1: q1.pins.S.x, y1: q1.pins.S.y, x2: q3.pins.D.x, y2: q3.pins.D.y, stroke: idleWire, 'stroke-width': 2.8 });
    var wMidR = svgEl('line', { x1: q2.pins.S.x, y1: q2.pins.S.y, x2: q4.pins.D.x, y2: q4.pins.D.y, stroke: idleWire, 'stroke-width': 2.8 });
    var wBotL = svgEl('line', { x1: q3.pins.S.x, y1: q3.pins.S.y, x2: leftX, y2: botY, stroke: idleWire, 'stroke-width': 2.6 });
    var wBotR = svgEl('line', { x1: q4.pins.S.x, y1: q4.pins.S.y, x2: rightX, y2: botY, stroke: idleWire, 'stroke-width': 2.6 });
    [wTopL, wTopR, wMidL, wMidR, wBotL, wBotR].forEach(function (w) { svg.appendChild(w); });

    // Center DC Motor Bridge Arm
    var motor = drawMotorSymbol(svg, W / 2, midY, 'QUAY THUẬN (CW ↻)', {
      dark: dark, color: '#F59E0B', labelPos: 'bottom',
    });
    var motorTexts = svg.querySelectorAll('text');
    var motorLblEl = motorTexts[motorTexts.length - 1];

    var wArmL = svgEl('line', { x1: leftX, y1: midY, x2: motor.pins.left.x, y2: motor.pins.left.y, stroke: fwdCol, 'stroke-width': 3 });
    var wArmR = svgEl('line', { x1: motor.pins.right.x, y1: motor.pins.right.y, x2: rightX, y2: midY, stroke: fwdCol, 'stroke-width': 3 });
    svg.appendChild(wArmL);
    svg.appendChild(wArmR);
    var dotL = svgEl('circle', { cx: leftX, cy: midY, r: 4, fill: fwdCol });
    var dotR = svgEl('circle', { cx: rightX, cy: midY, r: 4, fill: fwdCol });
    svg.appendChild(dotL);
    svg.appendChild(dotR);

    var fwdPath = [
      { x: W / 2, y: topY }, { x: leftX, y: topY }, { x: leftX, y: midY },
      { x: rightX, y: midY }, { x: rightX, y: botY }, { x: W / 2, y: botY },
    ];
    var revPath = [
      { x: W / 2, y: topY }, { x: rightX, y: topY }, { x: rightX, y: midY },
      { x: leftX, y: midY }, { x: leftX, y: botY }, { x: W / 2, y: botY },
    ];
    var flowFwd = createPolylineParticles(svg, fwdPath, 9, fwdCol, 4.3);
    var flowRev = createPolylineParticles(svg, revPath, 9, revCol, 4.3);
    host.appendChild(svg);

    function styleSwitch(mos, isOn, onCol, structTag) {
      var c = mos.group.querySelector('circle');
      if (c) {
        c.setAttribute('stroke', isOn ? onCol : (dark ? '#64748B' : '#94A3B8'));
        c.setAttribute('stroke-width', isOn ? '2.6' : '1.8');
      }
      var txts = mos.group.querySelectorAll('text');
      var st = txts.length ? txts[txts.length - 1] : null;
      if (st) {
        st.textContent = fixedStruct ? structTag : (isOn ? 'ON' : 'OFF');
        st.setAttribute('fill', adaptTextFill(isOn ? '#34D399' : '#F87171', dark));
      }
    }

    function setProgress(p) {
      var prog = clamp01(p);
      var state = fixedStruct ? 'structure' : (fixedRev ? 'reverse' : 'forward');
      if (isAlt) {
        state = prog < 0.44 ? 'forward' : (prog < 0.56 ? 'deadtime' : 'reverse');
      }
      var isF = state === 'forward';
      var isR = state === 'reverse';
      var isS = state === 'structure';
      var actCol = isR ? revCol : (isF ? fwdCol : '#38BDF8');

      styleSwitch(q1, isF || isS, fwdCol, 'HIGH-L');
      styleSwitch(q4, isF || isS, fwdCol, 'LOW-R');
      styleSwitch(q2, isR || isS, revCol, 'HIGH-R');
      styleSwitch(q3, isR || isS, revCol, 'LOW-L');

      wTopL.setAttribute('stroke', (isF || isS) ? powerCol : idleWire);
      wTopR.setAttribute('stroke', (isR || isS) ? powerCol : idleWire);
      wMidL.setAttribute('stroke', (isF || isR) ? actCol : idleWire);
      wMidR.setAttribute('stroke', (isF || isR) ? actCol : idleWire);
      wBotL.setAttribute('stroke', (isR || isS) ? gndCol : idleWire);
      wBotR.setAttribute('stroke', (isF || isS) ? gndCol : idleWire);
      wArmL.setAttribute('stroke', (isF || isR) ? actCol : idleWire);
      wArmR.setAttribute('stroke', (isF || isR) ? actCol : idleWire);
      dotL.setAttribute('fill', (isF || isR) ? actCol : idleWire);
      dotR.setAttribute('fill', (isF || isR) ? actCol : idleWire);

      if (motorLblEl) {
        motorLblEl.textContent = isF ? 'QUAY THUẬN (CW ↻)' : isR ? 'QUAY NGHỊCH (CCW ↺)' : (state === 'deadtime' ? 'DEAD-TIME (NGẮT CẢ 4)' : 'ĐỘNG CƠ DC (M)');
      }

      flowFwd.setProgress(prog, isF || isS);
      flowRev.setProgress(prog, isR);
      var rot = isF ? (prog * 360 * 2) : (isR ? -(prog * 360 * 2) : 158);
      motor.rotorRing.setAttribute('transform', 'rotate(' + rot.toFixed(1) + ' ' + (W / 2) + ' ' + midY + ')');
    }

    setProgress(0.75);
    return { setProgress: setProgress, update: setProgress };
  }

  /**
   * 7. PhysicsViz.buckConverter(target, opts)
   * Textbook DC-DC Step-Down Buck Converter: Vin -> MOSFET Q1 -> Freewheel Diode D1 + Inductor L -> Cap C + Load R -> GND
   */
  function buckConverter(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var W = 640, H = 340;
    var wireCol = '#38BDF8';
    var ink = dark ? '#F8FAFC' : '#0F172A';

    var vinStr = opts.vin !== undefined ? String(opts.vin).trim() : 'Vin = 24V';
    if (/^\d+(?:[.,]\d+)?$/.test(vinStr)) vinStr = 'Vin = ' + vinStr + 'V';
    vinStr = _clipLabel(vinStr, 18);

    var dutyRaw = opts.dutyPct !== undefined ? Number(opts.dutyPct) : (opts.duty !== undefined ? Number(opts.duty) : NaN);
    var dutySuffix = Number.isFinite(dutyRaw) ? (' (D=' + Math.round(dutyRaw <= 1 ? dutyRaw * 100 : dutyRaw) + '%)') : '';
    var voutStr = (opts.vout !== undefined ? String(opts.vout).trim() : (opts.vOut !== undefined ? String(opts.vOut).trim() : ''));
    if (!voutStr) voutStr = 'Vout = D·Vin' + dutySuffix;
    else if (/^\d+(?:[.,]\d+)?$/.test(voutStr)) voutStr = 'Vout = ' + voutStr + 'V' + dutySuffix;
    voutStr = _clipLabel(voutStr, 22);

    host.innerHTML = '';
    if (host.clientHeight < 120) host.style.minHeight = '240px';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });
    var cleanBuckTtl = _clipLabel(opts.title || 'Mạch Giảm áp DC–DC Buck Converter', 70);
    drawText(svg, W / 2, 22, cleanBuckTtl, { fill: ink, size: _titleFontSize(cleanBuckTtl, 13.3), weight: 800 });

    var topY = 106, botY = 256, loadX = 524;
    drawVccNode(svg, 86, topY, vinStr, '#F87171');
    svg.appendChild(svgEl('line', { x1: 86, y1: topY, x2: 158, y2: topY, stroke: '#F87171', 'stroke-width': 2.8 }));
    // Chopper switch Q1 symbol (label placed ABOVE at y = topY - 21 so current particles on y = topY NEVER overlap "Q1 PWM" text!)
    svg.appendChild(svgEl('rect', { x: 156, y: topY - 14, width: 58, height: 28, rx: 6, fill: dark ? '#0F172A' : '#FFFFFF', stroke: '#34D399', 'stroke-width': 2.3 }));
    svg.appendChild(svgEl('circle', { cx: 168, cy: topY, r: 3.2, fill: '#34D399' }));
    svg.appendChild(svgEl('circle', { cx: 202, cy: topY, r: 3.2, fill: '#34D399' }));
    svg.appendChild(svgEl('line', { x1: 168, y1: topY, x2: 200, y2: topY - 6, stroke: '#34D399', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
    drawText(svg, 185, topY - 21, 'Q1 (PWM)', { fill: '#34D399', size: 10.8, weight: 900, mono: true });
    svg.appendChild(svgEl('line', { x1: 214, y1: topY, x2: 312, y2: topY, stroke: wireCol, 'stroke-width': 2.8 }));

    // Inductor L
    svg.appendChild(svgEl('path', {
      d: 'M 312 ' + topY + ' q 9 -20 18 0 q 9 -20 18 0 q 9 -20 18 0 q 9 -20 18 0',
      fill: 'none', stroke: '#A78BFA', 'stroke-width': 2.8,
    }));
    drawText(svg, 348, topY - 20, _clipLabel(opts.inductor || opts.lLabel || opts.L || 'L = 100μH', 16), { fill: '#A78BFA', size: 11, weight: 800, mono: true });
    svg.appendChild(svgEl('line', { x1: 384, y1: topY, x2: loadX, y2: topY, stroke: '#34D399', 'stroke-width': 2.8 }));

    // Freewheeling Diode D1 at x=266
    drawSolderDot(svg, 266, topY, wireCol);
    var d1 = drawDiodeSymbol(svg, 266, 180, 'up', _clipLabel(opts.diode || 'D1 (Schottky)', 16), { dark: dark, color: '#F59E0B', labelSide: 'left' });
    svg.appendChild(svgEl('line', { x1: 266, y1: topY, x2: 266, y2: d1.cathode.y, stroke: wireCol, 'stroke-width': 2.4 }));
    svg.appendChild(svgEl('line', { x1: 266, y1: d1.anode.y, x2: 266, y2: botY, stroke: wireCol, 'stroke-width': 2.4 }));

    // Filter Capacitor C at x=436
    drawSolderDot(svg, 436, topY, '#34D399');
    svg.appendChild(svgEl('line', { x1: 436, y1: topY, x2: 436, y2: 172, stroke: wireCol, 'stroke-width': 2.4 }));
    svg.appendChild(svgEl('line', { x1: 420, y1: 172, x2: 452, y2: 172, stroke: '#38BDF8', 'stroke-width': 3.2 }));
    svg.appendChild(svgEl('line', { x1: 420, y1: 186, x2: 452, y2: 186, stroke: '#38BDF8', 'stroke-width': 3.2 }));
    svg.appendChild(svgEl('line', { x1: 436, y1: 186, x2: 436, y2: botY, stroke: wireCol, 'stroke-width': 2.4 }));
    drawText(svg, 414, 183, _clipLabel(opts.cap || opts.capacitor || opts.cLabel || opts.C || 'C = 220μF', 15), { fill: '#38BDF8', size: 10.5, weight: 800, anchor: 'end', mono: true });

    // Load Resistor R_load at x=524 (leaves 100px+ corridor to W=640!)
    var rLoad = drawResistorSymbol(svg, loadX, 180, 'v', _clipLabel(opts.load || opts.rLoad || 'R_tải', 13), { dark: dark, color: '#34D399' });
    svg.appendChild(svgEl('line', { x1: loadX, y1: topY, x2: loadX, y2: rLoad.top.y, stroke: '#34D399', 'stroke-width': 2.6 }));
    svg.appendChild(svgEl('line', { x1: loadX, y1: rLoad.bottom.y, x2: loadX, y2: botY, stroke: wireCol, 'stroke-width': 2.6 }));
    drawText(svg, Math.min(loadX, W - 18 - Math.round(voutStr.length * 3.8)), topY - 12, voutStr, { fill: '#34D399', size: 11, weight: 900, mono: true });

    // Bottom common GND bus
    svg.appendChild(svgEl('line', { x1: 86, y1: botY, x2: loadX, y2: botY, stroke: wireCol, 'stroke-width': 2.8 }));
    drawSolderDot(svg, 266, botY, wireCol);
    drawSolderDot(svg, 436, botY, wireCol);
    drawGndSymbol(svg, 316, botY, wireCol, 'GND');

    var flow = createPolylineParticles(svg, [
      { x: 86, y: topY }, { x: loadX, y: topY }, { x: loadX, y: botY }, { x: 86, y: botY },
    ], 9, '#34D399', 4);

    host.appendChild(svg);
    function setProgress(p) { flow.setProgress(clamp01(p), true); }
    setProgress(0.75);
    return { setProgress: setProgress, update: setProgress };
  }

  /**
   * 8. PhysicsViz.opAmp(target, opts)
   * Textbook Dual-Topology Operational Amplifier:
   *  - 'inverting'     : Vin -> R_in -> (-), feedback R_f -> V_out, (+) -> GND, Av = -Rf/Rin
   *  - 'non-inverting' : Vin -> (+), (-) -> R1 -> GND + feedback R_f -> V_out, Av = 1 + Rf/R1
   *  - 'buffer'        : Vin -> (+), (-) direct feedback to V_out, Av = 1
   */
  function opAmp(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var W = 640, H = 340;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var wireCol = '#38BDF8';
    var pillBg = dark ? 'rgba(15,23,42,0.90)' : 'rgba(255,255,255,0.94)';

    var rawCfg = String(opts.config || opts.mode || opts.topology || opts.type || '').toLowerCase();
    var titleHint = String(opts.title || '').toLowerCase();
    var isBuffer = /buffer|follower|lặp|đệm/.test(rawCfg) || (!rawCfg && /mạch đệm|lặp điện áp|follower/.test(titleHint));
    var isNonInv = !isBuffer && (/non[-_\s]?inv|không\s*đảo|thuận/.test(rawCfg) || (!rawCfg && /không\s*đảo|khuếch đại thuận/.test(titleHint)));

    var defaultTitle = isBuffer
      ? 'Mạch Đệm Lặp Điện Áp Op-Amp (Voltage Follower)'
      : (isNonInv ? 'Mạch Khuếch Đại Thuật Toán Op-Amp Không Đảo' : 'Mạch Khuếch Đại Thuật Toán Op-Amp Đảo');

    var vinLbl = _clipLabel(opts.vin || opts.vIn || 'V_in', 16);
    var voutLbl = _clipLabel(opts.vout || opts.vOut || 'V_out', 18);
    var rInLbl = _clipLabel(opts.rIn || opts.r1 || opts.R1 || (isNonInv ? 'R₁ = 10kΩ' : 'R_in = 10kΩ'), 15);
    var rFLbl = _clipLabel(opts.rF || opts.rf || opts.Rf || 'R_f = 30kΩ', 15);
    var gainTxt = _clipLabel(
      opts.gainLabel || opts.formula || (isBuffer ? 'Hệ số khuếch đại: Av = 1 (Zt_vào → ∞)' : (isNonInv ? 'Hệ số khuếch đại: Av = 1 + Rf / R₁' : 'Hệ số khuếch đại: Av = −Rf / R_in')),
      42
    );

    host.innerHTML = '';
    if (host.clientHeight < 120) host.style.minHeight = '235px';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });
    var cleanOpTtl = _clipLabel(opts.title || defaultTitle, 70);
    drawText(svg, W / 2, 22, cleanOpTtl, { fill: ink, size: _titleFontSize(cleanOpTtl, 13.3), weight: 800 });

    var flows = [];

    if (isNonInv || isBuffer) {
      // Triangle: (+) on TOP at y=132, (-) on BOTTOM at y=184, tip at (398, 158)
      svg.appendChild(svgEl('polygon', {
        points: '286,104 286,212 398,158',
        fill: dark ? '#0F172A' : '#FFFFFF', stroke: '#38BDF8', 'stroke-width': 2.8, 'stroke-linejoin': 'round',
      }));
      drawText(svg, 303, 138, '+', { fill: '#34D399', size: 18, weight: 900 });
      drawText(svg, 303, 190, '−', { fill: '#F87171', size: 18, weight: 900 });

      // Vin straight into (+) at y=132
      drawText(svg, 26, 136, vinLbl, { fill: '#FBBF24', size: 12.2, weight: 900, anchor: 'start', mono: true });
      var vinStartX = Math.max(88, 30 + Math.round(vinLbl.length * 7.6) + 8);
      svg.appendChild(svgEl('circle', { cx: vinStartX, cy: 132, r: 3.5, fill: '#FBBF24' }));
      svg.appendChild(svgEl('line', { x1: vinStartX, y1: 132, x2: 286, y2: 132, stroke: '#FBBF24', 'stroke-width': 2.6 }));

      // Output lead (398, 158) -> (496, 158) + right-safe Vout badge
      svg.appendChild(svgEl('line', { x1: 398, y1: 158, x2: 496, y2: 158, stroke: '#34D399', 'stroke-width': 2.8 }));
      drawSolderDot(svg, 450, 158, '#34D399');
      svg.appendChild(svgEl('circle', { cx: 496, cy: 158, r: 3.5, fill: '#34D399' }));
      drawText(svg, 508, 162, voutLbl, { fill: '#34D399', size: 12.2, weight: 900, anchor: 'start', mono: true });

      // Inverting (-) feedback node at (238, 184)
      svg.appendChild(svgEl('line', { x1: 238, y1: 184, x2: 286, y2: 184, stroke: wireCol, 'stroke-width': 2.5 }));

      if (isBuffer) {
        // Direct unit-gain feedback loop from (450, 158) -> (450, 244) -> (238, 244) -> (238, 184)
        svg.appendChild(svgEl('path', {
          d: 'M 238 184 L 238 244 L 450 244 L 450 158',
          fill: 'none', stroke: '#A78BFA', 'stroke-width': 2.6, 'stroke-linejoin': 'round',
        }));
      } else {
        drawSolderDot(svg, 238, 184, wireCol);
        // R1 from (238, 184) left through horizontal resistor (cx=170, y=184) to GND at (104, 198)
        var r1 = drawResistorSymbol(svg, 170, 184, 'h', rInLbl, { dark: dark, color: '#F59E0B' });
        svg.appendChild(svgEl('line', { x1: r1.right.x, y1: 184, x2: 238, y2: 184, stroke: wireCol, 'stroke-width': 2.5 }));
        svg.appendChild(svgEl('path', {
          d: 'M ' + r1.left.x + ' 184 L 104 184 L 104 198',
          fill: 'none', stroke: wireCol, 'stroke-width': 2.5, 'stroke-linejoin': 'round',
        }));
        drawGndSymbol(svg, 104, 198, wireCol, 'GND');

        // Bottom feedback R_f loop at y=254
        var rF2 = drawResistorSymbol(svg, 344, 254, 'h', rFLbl, { dark: dark, color: '#A78BFA' });
        svg.appendChild(svgEl('path', { d: 'M 238 184 L 238 254 L ' + rF2.left.x + ' 254', fill: 'none', stroke: '#A78BFA', 'stroke-width': 2.5 }));
        svg.appendChild(svgEl('path', { d: 'M ' + rF2.right.x + ' 254 L 450 254 L 450 158', fill: 'none', stroke: '#A78BFA', 'stroke-width': 2.5 }));
      }

      flows.push(createPolylineParticles(svg, [
        { x: vinStartX, y: 132 }, { x: 286, y: 132 }, { x: 398, y: 158 }, { x: 496, y: 158 },
      ], 5, '#34D399', 4));
      flows.push(createPolylineParticles(svg, [
        { x: 450, y: 158 }, { x: 450, y: isBuffer ? 244 : 254 }, { x: 238, y: isBuffer ? 244 : 254 }, { x: 238, y: 184 },
      ], 4, '#A78BFA', 3.5));
    } else {
      // Inverting topology: (-) on TOP at y=150, (+) on BOTTOM at y=200, tip at (398, 175)
      svg.appendChild(svgEl('polygon', {
        points: '286,120 286,230 398,175',
        fill: dark ? '#0F172A' : '#FFFFFF', stroke: '#38BDF8', 'stroke-width': 2.8, 'stroke-linejoin': 'round',
      }));
      drawText(svg, 303, 156, '−', { fill: '#F87171', size: 18, weight: 900 });
      drawText(svg, 303, 206, '+', { fill: '#34D399', size: 18, weight: 900 });

      drawText(svg, 24, 154, vinLbl, { fill: '#FBBF24', size: 12.2, weight: 900, anchor: 'start', mono: true });
      var invStartX = Math.max(84, 28 + Math.round(vinLbl.length * 7.6) + 6);
      svg.appendChild(svgEl('circle', { cx: invStartX, cy: 150, r: 3.5, fill: '#FBBF24' }));
      var rIn = drawResistorSymbol(svg, 166, 150, 'h', rInLbl, { dark: dark, color: '#F59E0B' });
      svg.appendChild(svgEl('line', { x1: invStartX, y1: 150, x2: rIn.left.x, y2: 150, stroke: wireCol, 'stroke-width': 2.6 }));
      svg.appendChild(svgEl('line', { x1: rIn.right.x, y1: 150, x2: 286, y2: 150, stroke: wireCol, 'stroke-width': 2.6 }));

      // Top feedback R_f loop at y=78
      drawSolderDot(svg, 236, 150, wireCol);
      var rF = drawResistorSymbol(svg, 344, 78, 'h', rFLbl, { dark: dark, color: '#A78BFA' });
      svg.appendChild(svgEl('path', { d: 'M 236 150 L 236 78 L ' + rF.left.x + ' 78', fill: 'none', stroke: '#A78BFA', 'stroke-width': 2.5 }));
      svg.appendChild(svgEl('path', { d: 'M ' + rF.right.x + ' 78 L 450 78 L 450 175', fill: 'none', stroke: '#A78BFA', 'stroke-width': 2.5 }));

      // Output lead
      svg.appendChild(svgEl('line', { x1: 398, y1: 175, x2: 496, y2: 175, stroke: '#34D399', 'stroke-width': 2.8 }));
      drawSolderDot(svg, 450, 175, '#34D399');
      svg.appendChild(svgEl('circle', { cx: 496, cy: 175, r: 3.5, fill: '#34D399' }));
      drawText(svg, 508, 179, voutLbl, { fill: '#34D399', size: 12.2, weight: 900, anchor: 'start', mono: true });

      // Non-inverting (+) tied cleanly to GND at (244, 240)
      svg.appendChild(svgEl('path', { d: 'M 286 200 L 244 200 L 244 240', fill: 'none', stroke: wireCol, 'stroke-width': 2.5 }));
      drawGndSymbol(svg, 244, 240, wireCol, 'GND');

      flows.push(createPolylineParticles(svg, [
        { x: invStartX, y: 150 }, { x: 236, y: 150 }, { x: 236, y: 78 }, { x: 450, y: 78 }, { x: 450, y: 175 }, { x: 496, y: 175 },
      ], 6, '#34D399', 4));
    }

    // Bottom gain formula pill (safe at y=298..324 across both topologies!)
    var pillW = Math.min(390, Math.max(190, Math.round(gainTxt.length * 7.2 + 28)));
    svg.appendChild(svgEl('rect', {
      x: W / 2 - pillW / 2, y: 298, width: pillW, height: 26, rx: 7,
      fill: pillBg, stroke: dark ? 'rgba(167,139,250,0.4)' : '#CBD5E1', 'stroke-width': 1.2,
    }));
    drawText(svg, W / 2, 315, gainTxt, { fill: muted, size: 11.2, weight: 800, mono: true });

    host.appendChild(svg);
    function setProgress(p) {
      var cl = clamp01(p);
      flows.forEach(function (f) { f.setProgress(cl, true); });
    }
    setProgress(0.75);
    return { setProgress: setProgress, update: setProgress };
  }

  /**
   * 9. PhysicsViz.schematic(target, opts)
   * Generic Pin-Anchored Netlist Schematic Renderer:
   *   components: [{ id, type: 'nmos'|'motor'|'resistor'|'diode'|'vcc'|'gnd', x, y, label, orient }]
   *   wires: [{ from: 'M1.bottom', to: 'Q1.D', color, animated }]
   */
  function schematic(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var W = opts.width || 640, H = opts.height || 360;
    host.innerHTML = '';
    if (host.clientHeight < 120) host.style.minHeight = '240px';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });
    if (opts.title) drawText(svg, W / 2, 22, opts.title, { fill: dark ? '#F8FAFC' : '#0F172A', size: 13.5, weight: 800 });

    var pinMap = {};
    (opts.components || []).forEach(function (c) {
      var t = (c.type || 'resistor').toLowerCase();
      var res;
      if (t === 'nmos' || t === 'mosfet') {
        res = drawNmosSymbol(svg, c.x, c.y, { dark: dark, name: c.label, active: c.active !== false, flipX: c.flipX });
        pinMap[c.id] = res.pins;
      } else if (t === 'motor') {
        res = drawMotorSymbol(svg, c.x, c.y, c.label, { dark: dark });
        pinMap[c.id] = res.pins;
      } else if (t === 'diode') {
        pinMap[c.id] = drawDiodeSymbol(svg, c.x, c.y, c.orient || 'up', c.label, { dark: dark });
      } else if (t === 'vcc') {
        pinMap[c.id] = drawVccNode(svg, c.x, c.y, c.label);
      } else if (t === 'gnd') {
        pinMap[c.id] = drawGndSymbol(svg, c.x, c.y, '#38BDF8', c.label);
      } else {
        pinMap[c.id] = drawResistorSymbol(svg, c.x, c.y, c.orient || 'h', c.label, { dark: dark });
      }
    });

    function lookupPin(ref) {
      var parts = String(ref || '').split('.');
      var comp = pinMap[parts[0]];
      if (!comp) return null;
      return comp[parts[1]] || comp.top || comp.left || comp.D || comp.anode || null;
    }

    var flows = [];
    (opts.wires || []).forEach(function (w) {
      var a = lookupPin(w.from), b = lookupPin(w.to);
      if (!a || !b) return;
      var col = w.color || '#38BDF8';
      var pts = (Math.abs(a.x - b.x) < 2 || Math.abs(a.y - b.y) < 2)
        ? [a, b]
        : [a, { x: b.x, y: a.y }, b];
      var d = pts.map(function (pt, idx) { return (idx === 0 ? 'M ' : 'L ') + pt.x + ' ' + pt.y; }).join(' ');
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: col, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }));
      if (w.animated) {
        flows.push(createPolylineParticles(svg, pts, 3, col, 3.8));
      }
    });

    host.appendChild(svg);
    function setProgress(p) {
      var prog = clamp01(p);
      flows.forEach(function (f) { f.setProgress(prog, true); });
    }
    setProgress(0.75);
    return { setProgress: setProgress, update: setProgress };
  }

  // ---- Helper for Dark/Light detection inside Wave C Physics extensions ----
  function _pDark(opts) {
    if (opts && typeof opts.isDark === 'boolean') return opts.isDark;
    try {
      var m = (getComputedStyle(document.body).backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
      if (m) return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
    } catch (_) {}
    return false;
  }
  function _pEl(tag, attrs, txt) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, String(attrs[k])); });
    if (txt !== undefined && txt !== null) e.textContent = String(txt);
    return e;
  }
  function _pTrunc(raw, maxLen) {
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

  // ---- 10. Unit-step response for the PID loop or canonical second-order system ----
  var pidClipSerial = 0;
  var stepObservers = new WeakMap();
  function pidStepResponse(target, opts) {
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = _pDark(opts);
    opts = opts || {};
    var defaults = [];
    function parameter(key, fallback) {
      if (opts[key] === undefined) { defaults.push(key); return fallback; }
      var raw = opts[key];
      if ((typeof raw !== 'number' && typeof raw !== 'string') || String(raw).trim() === '' || !Number.isFinite(Number(raw))) {
        throw new RangeError('Tham số không hợp lệ: ' + key);
      }
      return Number(raw);
    }
    var useSecondOrder = opts.zeta !== undefined || opts.wn !== undefined;
    if (useSecondOrder && [opts.kp, opts.ki, opts.kd].some(function (v) { return v !== undefined; })) {
      throw new RangeError('Chọn một mô hình: hệ bậc hai chuẩn hoặc bộ điều khiển PID.');
    }
    var tMax = parameter('tMax', 10);
    var kp, ki, kd, zeta, wn, rate, ess;
    if (useSecondOrder) {
      zeta = parameter('zeta', 0.35);
      wn = parameter('wn', 2.5);
      if (wn <= 0 || zeta < 0) throw new RangeError('Cần ωn > 0 và ζ ≥ 0.');
      rate = wn * (zeta > 1 ? zeta + Math.sqrt(zeta*zeta-1) : 1);
      ess = zeta > 0 ? 0 : null;
    } else {
      kp = parameter('kp', 4.2);
      ki = parameter('ki', 2);
      kd = parameter('kd', 0.8);
      var damping = 1.6 + kd, stiffness = 1 + kp;
      // Cubic closed-loop denominator s³ + damping*s² + stiffness*s + Ki.
      // For Ki = 0 the unused integrator cancels.
      var stable = damping > 0 && stiffness > 0 && (ki === 0 || (ki > 0 && damping * stiffness > ki));
      ess = stable ? (ki === 0 ? 100 / stiffness : 0) : null;
      rate = Math.max(1, Math.abs(damping), Math.sqrt(Math.abs(stiffness)), Math.cbrt(Math.abs(ki)));
    }
    var steps = Math.max(200, Math.ceil(tMax * rate * 12));
    if (!(tMax > 0) || !Number.isFinite(steps) || steps > 12000) {
      throw new RangeError('Khoảng quan sát phải dương và đủ ngắn để phân giải đường đáp ứng.');
    }
    var title = opts.title || (useSecondOrder ? 'Đáp ứng bước của hệ bậc hai' : 'Đáp ứng bước của vòng điều khiển PID');
    var model = useSecondOrder ? 'ζ = ' + zeta + ' · ωn = ' + wn + ' rad/s' :
      'P(s) = 1/(s² + 1,6s + 1) · D trên đầu ra · Kp = ' + kp + ' · Ki = ' + ki + ' · Kd = ' + kd;
    var modelDefaults = defaults.filter(function(key) { return key !== 'tMax'; });
    if (modelDefaults.length) model += ' · Minh họa: ' + modelDefaults.join(', ');
    var pts = [], peak = 0, trough = 0;
    var dt = tMax / steps;
    var yv = 0, velocity = 0, integral = 0;
    function accel(y, v, eInt) { return kp - stiffness*y - damping*v + ki*eInt; }
    for (var i = 0; i <= steps; i++) {
      var t = i * dt;
      if (useSecondOrder) {
        var x = wn*t;
        if (zeta < 1) {
          var q = Math.sqrt((1-zeta)*(1+zeta));
          yv = 1 - Math.exp(-zeta*x) * (Math.cos(q*x) + zeta*Math.sin(q*x)/q);
        } else if (zeta === 1) {
          yv = 1 - Math.exp(-x)*(1+x);
        } else {
          var gap = Math.sqrt((zeta-1)*(zeta+1));
          var slow = 1/(zeta+gap);
          yv = 1 - Math.exp(-slow*x)*(1 - slow*Math.expm1(-2*gap*x)/(2*gap));
        }
      }
      if (!Number.isFinite(yv) || Math.abs(yv) > 1e100) throw new RangeError('Đáp ứng vượt miền biểu diễn.');
      peak = Math.max(peak, yv);
      trough = Math.min(trough, yv);
      pts.push({t:t,y:yv});
      if (!useSecondOrder && i < steps) {
        // RK4 for y, its velocity and the integral of the unit-step error.
        var a1 = accel(yv,velocity,integral), e1 = 1-yv;
        var v2 = velocity + dt*a1/2, y2 = yv + dt*velocity/2;
        var a2 = accel(y2,v2,integral+dt*e1/2), e2 = 1-y2;
        var v3 = velocity + dt*a2/2, y3 = yv + dt*v2/2;
        var a3 = accel(y3,v3,integral+dt*e2/2), e3 = 1-y3;
        var v4 = velocity + dt*a3, y4 = yv + dt*v3;
        var a4 = accel(y4,v4,integral+dt*e3);
        yv += dt*(velocity+2*v2+2*v3+v4)/6;
        velocity += dt*(a1+2*a2+2*a3+a4)/6;
        integral += dt*(e1+2*e2+2*e3+1-y4)/6;
      }
    }
    var overshootPct = Math.max(0, Math.round((peak-1)*1000)/10);
    var settlingT = null;
    if (ess !== null && ess <= 2 && Math.abs(pts[steps].y-1) <= 0.02) {
      for (var j = steps-1; j >= 0; j--) {
        if (Math.abs(pts[j].y-1) > 0.02) { settlingT = pts[j+1].t; break; }
      }
    }

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var panel = isDark ? '#111C33' : '#F8FAFC';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var grid = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';

    function isPortrait() { return window.innerHeight > window.innerWidth; }
    function render(portrait) {
      var vbW = portrait ? 360 : 540, vbH = portrait ? 446 : 310;
      var padL = 46, padR = 20, padT = portrait ? 100 : 46, padB = portrait ? 142 : 64;
      var plotW = vbW - padL - padR, plotH = vbH - padT - padB;
      var maxY = Math.max(1.45, peak * 1.12), minY = Math.min(0, trough * 1.12);
      function px(t) { return padL + t / tMax * plotW; }
      function py(y) { return padT + plotH * (maxY-y) / (maxY-minY); }

      host.innerHTML = '';
      var svg = _pEl('svg', {
        viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
        style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
      });

      svg.setAttribute('data-step-response','1');
      if (portrait) svg.setAttribute('data-studio-portrait-layout','1');
      host.appendChild(svg);
      var nextY = 18;
      function header(value, size, fill, weight) {
        var words = String(value).split(/\s+/);
        function newLine(text) {
          var element = _pEl('text', {x:16,y:nextY,fill:fill,'font-size':size,'font-weight':weight},text);
          svg.appendChild(element);
          return element;
        }
        var line = newLine('');
        for (var word of words) {
          var previous = line.textContent;
          line.textContent = previous ? previous + ' ' + word : word;
          if (line.getComputedTextLength() <= vbW-32) continue;
          line.textContent = previous;
          if (previous) { nextY += size+3; line = newLine(''); }
          for (var ch of word) {
            var prefix = line.textContent;
            line.textContent = prefix+ch;
            if (prefix && line.getComputedTextLength() > vbW-32) {
              line.textContent = prefix;
              nextY += size+3;
              line = newLine(ch);
            }
          }
        }
        nextY += size+5;
      }
      header(title, portrait ? 15 : 13, ink, '800');
      header(model, portrait ? 12 : 10, muted, '600');
      padT = nextY+8;
      vbH = Math.max(vbH,padT+padB+(portrait ? 238 : 160));
      plotH = vbH-padT-padB;
      svg.setAttribute('viewBox','0 0 '+vbW+' '+vbH);
      // ±2% settling tolerance band around y = 1.0
      var bandTop = py(1.02), bandBot = py(0.98);
      svg.appendChild(_pEl('rect', { x: padL, y: bandTop.toFixed(1), width: plotW, height: (bandBot - bandTop).toFixed(2), fill: 'rgba(5,150,105,0.14)' }));

      // Grid & axes
      var ticks = [0, 0.5, 1.0, 1.4];
      if (trough < -0.1) ticks.push(trough);
      if (peak > 1.6) ticks.push(peak);
      ticks.forEach(function (v) {
        if (v > maxY) return;
        var gy = py(v);
        svg.appendChild(_pEl('line', { x1: padL, y1: gy.toFixed(1), x2: vbW - padR, y2: gy.toFixed(1), stroke: v === 1 ? '#059669' : grid, 'stroke-width': v === 1 ? '1.5' : '1', 'stroke-dasharray': v === 1 ? '6 4' : '' }));
        svg.appendChild(_pEl('text', { 'data-step-axis':'y', x: padL - 6, y: (gy + 3).toFixed(1), 'text-anchor': 'end', fill: v === 1 ? '#059669' : muted, 'font-size': '8.8', 'font-weight': '700' }, v.toFixed(1)));
      });
      for (var tk = 0; tk <= 5; tk++) {
        var tv = (tMax / 5) * tk;
        svg.appendChild(_pEl('text', { 'data-step-axis':'x', x: px(tv).toFixed(1), y: padT + plotH + 15, 'text-anchor': 'middle', fill: muted, 'font-size': '8.8', 'font-weight': '700' }, Number(tv.toPrecision(4)) + 's'));
      }

      var dStr = pts.map(function (pt, idx) {
        return (idx === 0 ? 'M ' : ' L ') + px(pt.t).toFixed(1) + ' ' + py(pt.y).toFixed(1);
      }).join('');
      var curve = _pEl('path', { 'data-step-curve':'', d: dStr, fill: 'none', stroke: '#38BDF8', 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      svg.appendChild(curve);

      // Live sweep vertical guide + glowing tracking dot + dynamic y(t) readout pill
      var sweepLine = _pEl('line', {
        x1: px(0).toFixed(1), y1: padT, x2: px(0).toFixed(1), y2: padT + plotH,
        stroke: isDark ? 'rgba(56,189,248,0.38)' : 'rgba(37,99,235,0.32)', 'stroke-width': '1.2', 'stroke-dasharray': '3 3',
      });
      var sweepHalo = _pEl('circle', { cx: px(0).toFixed(1), cy: py(0).toFixed(1), r: '8', fill: 'rgba(56,189,248,0.24)' });
      var sweepDot = _pEl('circle', { cx: px(0).toFixed(1), cy: py(0).toFixed(1), r: '4.5', fill: '#38BDF8', stroke: bg, 'stroke-width': '1.6' });
      var readoutG = _pEl('g');
      var readoutRect = _pEl('rect', { x: -75, y: -30, width: 150, height: 24, rx: 5, fill: panel, stroke: '#38BDF8', 'stroke-width': '1.1' });
      var readoutTxt = _pEl('text', { 'data-step-readout':'', x: 0, y: -11, 'text-anchor': 'middle', fill: ink, 'font-size': portrait ? '18' : '16', 'font-weight': '800' }, 'y(0s) = 0.00');
      readoutG.appendChild(readoutRect);
      readoutG.appendChild(readoutTxt);
      svg.appendChild(sweepLine);
      svg.appendChild(sweepHalo);
      svg.appendChild(sweepDot);
      svg.appendChild(readoutG);

      // Bottom 3 KPI chips
      var chips = [
        ['Vượt mức đặt trong khoảng vẽ', overshootPct.toFixed(1) + '%', overshootPct <= 25 ? '#10B981' : '#EF4444'],
        ['Vào dải ±2% đến cuối đồ thị', settlingT === null ? 'Chưa ghi nhận' : '≈ ' + settlingT.toFixed(2) + ' giây', '#38BDF8'],
        ['Sai số xác lập (e_ss)', ess === null ? 'Không xác định' : ess.toFixed(1) + '%', ess !== null && ess <= 2 ? '#10B981' : '#F59E0B'],
      ];
      chips.forEach(function (ch, idx) {
        var cx = portrait ? 12 : 16 + idx*172;
        var top = portrait ? vbH-115+idx*36 : vbH-44;
        svg.appendChild(_pEl('rect', { x: cx, y: top, width: portrait ? vbW-24 : 162, height: 34, rx: 7, fill: panel, stroke: border, 'stroke-width': '1' }));
        svg.appendChild(_pEl('text', { x: cx + 10, y: top+(portrait ? 21 : 13), fill: muted, 'font-size': portrait ? '12' : '8.5', 'font-weight': '700' }, ch[0]));
        svg.appendChild(_pEl('text', { x: portrait ? vbW-24 : cx+10, y: top+(portrait ? 21 : 28), 'text-anchor':portrait ? 'end' : 'start', fill: adaptTextFill(ch[2],isDark), 'font-size': '11', 'font-weight': '900' }, ch[1]));
      });

      // Clip by time so the revealed trace ends exactly at the tracking dot.
      var clipId = 'pid-trace-' + (++pidClipSerial);
      var clip = _pEl('clipPath', {id:clipId});
      var reveal = _pEl('rect', {x:padL-2,y:padT-2,width:0,height:plotH+4});
      clip.appendChild(reveal);
      svg.appendChild(clip);
      curve.setAttribute('clip-path', 'url(#' + clipId + ')');

      function setProgressP(p) {
        var g = clamp01(p);
        var index = g*steps, lo = Math.floor(index), hi = Math.min(steps,lo+1);
        var curPt = {t:g*tMax, y:pts[lo].y+(pts[hi].y-pts[lo].y)*(index-lo)};
        reveal.setAttribute('width', String(px(curPt.t)-padL+2));
        var cx = px(curPt.t);
        var cy = py(curPt.y);
        sweepLine.setAttribute('x1', cx.toFixed(1));
        sweepLine.setAttribute('x2', cx.toFixed(1));
        sweepHalo.setAttribute('cx', cx.toFixed(1));
        sweepHalo.setAttribute('cy', cy.toFixed(1));
        sweepDot.setAttribute('cx', cx.toFixed(1));
        sweepDot.setAttribute('cy', cy.toFixed(1));
        var rx = Math.max(padL + 75, Math.min(vbW - padR - 75, cx));
        var ry = cy < padT + 34 ? cy + 38 : cy;
        readoutG.setAttribute('transform', 'translate(' + rx.toFixed(1) + ',' + ry.toFixed(1) + ')');
        readoutTxt.textContent = 't=' + Number(curPt.t.toPrecision(4)) + 's · y=' + curPt.y.toFixed(2);
      }
      return setProgressP;
    }
    var portrait = isPortrait(), progress = 0.92, draw = render(portrait);
    function update(value) {
      progress = clamp01(value);
      if (isPortrait() !== portrait) { portrait = !portrait; draw = render(portrait); }
      draw(progress);
    }
    var previous = stepObservers.get(host);
    if (previous) previous.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      var observer = new ResizeObserver(function() { if (isPortrait() !== portrait) update(progress); });
      stepObservers.set(host,observer);
      observer.observe(host);
    }
    update(progress);
    return { setProgress: update, update: update, metrics: { overshootPct: overshootPct, settlingT: settlingT, essPct: ess } };
  }

  // ---- 11. Control / DSP: True Logarithmic Bode Plot (Magnitude dB + Phase deg) ----
  var bodeObservers = new WeakMap();
  function bodePlot(target, opts) {
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var defaults = [];
    function parameter(key, fallback, label) {
      if (opts[key] === undefined) {
        defaults.push(label);
        return fallback;
      }
      var raw = opts[key];
      if ((typeof raw !== 'number' && typeof raw !== 'string') ||
          String(raw).trim() === '' || !Number.isFinite(Number(raw))) {
        throw new Error('PhysicsViz.bodePlot: ' + label + ' phải là số hữu hạn.');
      }
      return Number(raw);
    }
    var wn = parameter('wn',10,'ωn'), zeta = parameter('zeta',0.35,'ζ'), k = parameter('k',1,'K');
    if (wn <= 0 || !Number.isFinite(wn*10) || wn/10 === 0 || zeta < 0) {
      throw new Error('PhysicsViz.bodePlot: cần ωn > 0 với hai đầu dải tần hữu hạn và ζ ≥ 0.');
    }
    var samples = [];
    for (var i = 0; i <= 120; i++) {
      var ratio = Math.pow(10,(i-60)/60);
      var re = 1-ratio*ratio, im = 2*ratio*zeta;
      if (!Number.isFinite(im)) throw new Error('PhysicsViz.bodePlot: ζ vượt phạm vi tính số.');
      var pole = re === 0 && im === 0;
      var db = k === 0 ? -Infinity : pole ? Infinity :
        20*(Math.log10(Math.abs(k))-Math.log10(Math.hypot(re,im)));
      var phase = !k || pole ? null : (k < 0 ? 180 : 0)-Math.atan2(im,re)*180/Math.PI;
      samples.push({w:wn*ratio,db:db,phase:phase});
    }

    var dark = _pDark(opts);
    var ink = dark ? '#f1f5f9' : '#162337', muted = dark ? '#cbd5e1' : '#40546a';
    var bg = dark ? '#101c2e' : '#ffffff', grid = dark ? '#34465b' : '#d9e2ea';
    var blue = dark ? '#7dd3fc' : '#0369a1', purple = dark ? '#d8b4fe' : '#753797';
    function layout(width) {
      var svg = _pEl('svg', {width:'100%',height:'100%',role:'img','data-bode-plot':'',
        'aria-label':opts.title || 'Giản đồ Bode', style:'display:block;background:'+bg+';font-family:system-ui,sans-serif'});
      function add(tag,attrs,value) {
        var node = _pEl(tag,attrs,value);
        svg.appendChild(node);
        return node;
      }
      function textAt(x,y,value,size,color,attrs) {
        return add('text',Object.assign({x:x,y:y,fill:color,'font-size':size,'font-weight':600},attrs),value);
      }
      function fmt(v) { return String(Number(v.toPrecision(5))); }
      var left = 52, right = width-15;
      var measure = document.createElement('canvas').getContext('2d');
      measure.font = '600 16px system-ui';
      var lines = [''];
      // Wrap by character only when a single word is wider than the diagram.
      String(opts.title || 'Đáp ứng tần số của hệ bậc hai').split(/\s+/).forEach(function(word) {
        var last = lines.length-1;
        var joined = lines[last] ? lines[last]+' '+word : word;
        if (measure.measureText(joined).width <= width-24) { lines[last]=joined; return; }
        if (lines[last]) lines.push('');
        Array.from(word).forEach(function(ch) {
          var at=lines.length-1;
          if (measure.measureText(lines[at]+ch).width>width-24) lines.push(ch);
          else lines[at]+=ch;
        });
      });
      var y = 21;
      lines.forEach(function(line) { textAt(12,y,line,16,ink); y+=21; });
      textAt(12,y,'K = '+fmt(k)+'   ·   ωn = '+fmt(wn)+' rad/s   ·   ζ = '+fmt(zeta),13,muted);
      if (defaults.length) { y+=18; textAt(12,y,'Giá trị minh họa: '+defaults.join(', '),12,muted); }
      var magTop = y+36, plotH = width===360 ? 138 : 80, phaseTop = magTop+plotH+46;
      var end = phaseTop+plotH;
      if(width===360) svg.setAttribute('data-studio-portrait-layout','1');
      svg.setAttribute('viewBox','0 0 '+width+' '+(end+55));
      function px(i) { return left+(right-left)*i/120; }
      var finite = samples.map(function(s){return s.db;}).filter(Number.isFinite);
      var bottom = finite.length ? 10*Math.floor(Math.min.apply(null,finite)/10) : -20;
      var top = finite.length ? 10*Math.ceil(Math.max.apply(null,finite)/10) : 0;
      if (top === bottom) top+=10;
      var phaseMin=k<0 ? 0 : -180;
      function pyDb(v) { return magTop + (top-v)/(top-bottom)*plotH; }
      function pyPhase(v) { return phaseTop + (phaseMin+180-v)/180*plotH; }
      function axis(value,axisY,unit,kind) {
        add('line',{x1:left,x2:right,y1:axisY,y2:axisY,stroke:grid});
        textAt(left-5,axisY,String(value)+unit,14,muted,{'text-anchor':'end','dominant-baseline':'middle','data-bode-tick':kind});
      }
      axis(bottom,pyDb(bottom),'','db');axis((bottom+top)/2,pyDb((bottom+top)/2),'','db');axis(top,pyDb(top),'','db');
      [phaseMin,phaseMin+90,phaseMin+180].forEach(function(v){axis(v,pyPhase(v),'°','phase');});
      textAt(12,magTop-11,'Biên độ (dB)',13,blue);textAt(12,phaseTop-11,'Pha (độ)',13,purple);
      [0,60,120].forEach(function(i) {
        var x=px(i);
        [magTop,phaseTop].forEach(function(y) { add('line',{x1:x,x2:x,y1:y,y2:y+plotH,stroke:grid,'stroke-dasharray':'4 3'}); });
        textAt(x,end+17,fmt(samples[i].w),14,muted,{'text-anchor':i===120?'end':i===0?'start':'middle','data-bode-frequency':i});
      });
      function curve(key,scale,color) {
        var parts=[], move=true;
        samples.forEach(function(s,i) {
          if (!Number.isFinite(s[key])) {move=true;return;}
          parts.push((move?'M':'L')+px(i).toFixed(3)+' '+scale(s[key]).toFixed(3));
          move=false;
        });
        if(parts.length) add('path',{'data-bode-curve':key,d:parts.join(' '),fill:'none',stroke:color,'stroke-width':2.3});
      }
      curve('db',pyDb,blue);curve('phase',pyPhase,purple);
      if (!k) {
        textAt(left+8,magTop+plotH/2-9,'−∞ dB',14,blue);
        textAt(left+8,phaseTop+plotH/2-9,'Pha không xác định',14,purple);
      } else if (!zeta) {
        textAt(px(60),magTop-11,'ωn: cực, +∞ dB',12,ink,{'text-anchor':'middle'});
      }
      function cursor(y,color) {
        return {line:add('line',{'data-bode-cursor':'',y1:y,y2:y+plotH,stroke:color,'stroke-dasharray':'3 3'}),
          dot:add('circle',{r:3.5,fill:color})};
      }
      var mag=cursor(magTop,blue), ph=cursor(phaseTop,purple);
      function reading(s) {
        var db=Number.isFinite(s.db)?s.db.toFixed(1):s.db>0?'+∞':'−∞';
        return ['ω='+fmt(s.w)+' rad/s', db+' dB · '+(s.phase===null?'pha không xác định':s.phase.toFixed(1)+'°')];
      }
      measure.font='600 17px system-ui';
      var wrapReading=samples.some(function(s){return measure.measureText(reading(s).join(' · ')).width>width-24;});
      if(wrapReading) svg.setAttribute('viewBox','0 0 '+width+' '+(end+78));
      var readout=textAt(12,end+42,'',17,ink,{'data-bode-readout':''});
      var frequencyLabel=_pEl('tspan',{}), responseLabel=_pEl('tspan',wrapReading?{x:12,dy:20}:{});
      readout.appendChild(frequencyLabel);readout.appendChild(responseLabel);
      function position(cursor,x,y) {
        cursor.line.setAttribute('x1',x);cursor.line.setAttribute('x2',x);
        cursor.dot.setAttribute('visibility',y===null?'hidden':'visible');
        cursor.dot.setAttribute('cx',x);
        if (y===null) cursor.dot.removeAttribute('cy');
        else cursor.dot.setAttribute('cy',y);
      }
      function seek(p) {
        var i=Math.round(Math.max(0,Math.min(1,Number(p)||0))*120), s=samples[i];
        var parts=reading(s);
        position(mag,px(i),Number.isFinite(s.db)?pyDb(s.db):null);
        position(ph,px(i),s.phase===null?null:pyPhase(s.phase));
        frequencyLabel.textContent=parts[0]+' · ';
        responseLabel.textContent=parts[1];
      }
      host.replaceChildren(svg);
      return {svg:svg,seek:seek};
    }
    function logicalWidth() { return window.innerHeight > window.innerWidth ? 360 : 540; }
    var width=logicalWidth(), progress=0, view=layout(width);
    var previous=bodeObservers.get(host);
    if(previous) previous.disconnect();
    function update(p) {
      if(!host.contains(view.svg)) return;
      progress=p;
      if(width!==logicalWidth()) { width=logicalWidth();view=layout(width); }
      view.seek(p);
    }
    if(typeof ResizeObserver!=='undefined'){
      var observer=new ResizeObserver(function(){ if(width!==logicalWidth())update(progress); });
      observer.observe(host);
      bodeObservers.set(host,observer);
    }
    update(0);
    return {setProgress:update,update:update};
  }

  // ---- 12. Electrical Power Systems: Single-Line Diagram & Power Flow ----
  function powerGrid(target, opts) {
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = _pDark(opts);
    var title = (opts && opts.title) || 'Sơ đồ Đơn tuyến Hệ thống Điện & Trào lưu Công suất';
    var customFeeders = (opts && Array.isArray(opts.feeders) && opts.feeders.length ? opts.feeders : (opts && Array.isArray(opts.loads) && opts.loads.length ? opts.loads : null));
    var sumFeederMw = 0;
    if (customFeeders) {
      customFeeders.forEach(function (fd) { sumFeederMw += Number(fd && (fd.mw || fd.powerMw || fd.p || fd.value)) || 0; });
    }
    var loadMw = Number(opts && opts.loadMw) || (sumFeederMw > 0 ? sumFeederMw : 45);
    var ratedMva = Number(opts && (opts.ratedMva || opts.mva)) || 0;
    var lossMw = opts && opts.lossMw !== undefined ? Number(opts.lossMw) : (ratedMva > 0 ? 0 : 2.4);
    var genMw = Math.round((loadMw + lossMw) * 10) / 10;

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var panel = isDark ? '#111C33' : '#F8FAFC';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = _pEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(_pEl('text', { x: 16, y: 22, fill: ink, 'font-size': '11.2', 'font-weight': '800' }, _pTrunc(title, 36)));
    svg.appendChild(_pEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: '#059669', 'font-size': '10', 'font-weight': '800' },
      ratedMva > 0
        ? ('Tổng tải = ' + loadMw + ' MW / ' + ratedMva + ' MVA (' + Math.round((loadMw / ratedMva) * 100) + '%)')
        : ('P_phát = ' + genMw + ' MW · ΔP = ' + lossMw + ' MW')));

    var y = 148;
    // Main power bus lines
    svg.appendChild(_pEl('line', { x1: 72, y1: y, x2: 378, y2: y, stroke: '#0284C7', 'stroke-width': '3' }));

    // Generator (G) at x=54
    svg.appendChild(_pEl('circle', { cx: 54, cy: y, r: 22, fill: panel, stroke: '#059669', 'stroke-width': '2.6' }));
    svg.appendChild(_pEl('text', { x: 54, y: y + 5, 'text-anchor': 'middle', fill: '#059669', 'font-size': '14', 'font-weight': '900' }, 'G'));
    svg.appendChild(_pEl('text', { x: 54, y: y - 30, 'text-anchor': 'middle', fill: ink, 'font-size': '9', 'font-weight': '800' }, 'Nhà máy điện'));
    svg.appendChild(_pEl('text', { x: 54, y: y + 38, 'text-anchor': 'middle', fill: '#059669', 'font-size': '8.8', 'font-weight': '800' }, '22 kV · 1.02 p.u.'));

    // Step-up Transformer T1 at x=148 (2 interlocking circles per IEC standard)
    svg.appendChild(_pEl('circle', { cx: 140, cy: y, r: 15, fill: bg, stroke: '#D97706', 'stroke-width': '2.2' }));
    svg.appendChild(_pEl('circle', { cx: 158, cy: y, r: 15, fill: 'none', stroke: '#D97706', 'stroke-width': '2.2' }));
    svg.appendChild(_pEl('text', { x: 149, y: y - 24, 'text-anchor': 'middle', fill: ink, 'font-size': '9', 'font-weight': '800' }, 'MBA T1 (Tăng áp)'));
    svg.appendChild(_pEl('text', { x: 149, y: y + 32, 'text-anchor': 'middle', fill: '#D97706', 'font-size': '8.6', 'font-weight': '800' }, '22 / 110 kV'));

    // 110kV Transmission line badge
    svg.appendChild(_pEl('rect', { x: 194, y: y - 28, width: 102, height: 20, rx: 5, fill: 'rgba(2,132,199,0.14)', stroke: '#0284C7', 'stroke-width': '1' }));
    svg.appendChild(_pEl('text', { x: 245, y: y - 15, 'text-anchor': 'middle', fill: '#0284C7', 'font-size': '8.8', 'font-weight': '800' }, 'Đường dây 110 kV'));
    svg.appendChild(_pEl('text', { x: 245, y: y + 18, 'text-anchor': 'middle', fill: '#DC2626', 'font-size': '8.6', 'font-weight': '700' }, 'Tổn thất ΔP = ' + lossMw + ' MW'));

    // Step-down Transformer T2 at x=340
    svg.appendChild(_pEl('circle', { cx: 332, cy: y, r: 15, fill: bg, stroke: '#7C3AED', 'stroke-width': '2.2' }));
    svg.appendChild(_pEl('circle', { cx: 350, cy: y, r: 15, fill: 'none', stroke: '#7C3AED', 'stroke-width': '2.2' }));
    svg.appendChild(_pEl('text', { x: 341, y: y - 24, 'text-anchor': 'middle', fill: ink, 'font-size': '9', 'font-weight': '800' }, 'MBA T2 (Hạ áp)'));
    svg.appendChild(_pEl('text', { x: 341, y: y + 32, 'text-anchor': 'middle', fill: '#7C3AED', 'font-size': '8.6', 'font-weight': '800' }, '110 / 22 kV'));

    // Busbar & 2..3 Load Feeders (x=378 leaves 120px+ corridor to vbW=540)
    var busX = 378;
    svg.appendChild(_pEl('line', { x1: busX, y1: y - 56, x2: busX, y2: y + 56, stroke: ink, 'stroke-width': '5', 'stroke-linecap': 'round' }));
    svg.appendChild(_pEl('text', { x: busX, y: y - 64, 'text-anchor': 'middle', fill: '#0284C7', 'font-size': '8.6', 'font-weight': '800' }, (opts && opts.busLabel) || 'Bus 22 kV'));

    var feederColors = ['#DC2626', '#2563EB', '#059669', '#D97706'];
    var loads = customFeeders
      ? customFeeders.slice(0, 3).map(function (fd, fi, arr) {
          var fy = arr.length === 1 ? y : (arr.length === 2 ? (fi === 0 ? y - 34 : y + 34) : (y - 42 + fi * 42));
          var fName = String((fd && (fd.name || fd.label || fd.title)) || ('F' + (fi + 1)));
          var fMw = Number(fd && (fd.mw || fd.powerMw || fd.p || fd.value)) || 0;
          var disp = /\bMW\b/i.test(fName) || !fMw ? _pTrunc(fName, 18) : (_pTrunc(fName, 12) + ' (' + fMw + ' MW)');
          return { ly: fy, name: disp, col: (fd && fd.color) || feederColors[fi % feederColors.length] };
        })
      : [
          { ly: y - 34, name: 'KCN (' + Math.round(loadMw * 0.65) + ' MW)', col: '#DC2626' },
          { ly: y + 34, name: 'Đô thị (' + Math.round(loadMw * 0.35) + ' MW)', col: '#2563EB' },
        ];
    loads.forEach(function (ld) {
      svg.appendChild(_pEl('line', { x1: busX, y1: ld.ly, x2: busX + 26, y2: ld.ly, stroke: ld.col, 'stroke-width': '2.2' }));
      svg.appendChild(_pEl('polygon', { points: (busX + 26) + ',' + (ld.ly - 5) + ' ' + (busX + 36) + ',' + ld.ly + ' ' + (busX + 26) + ',' + (ld.ly + 5), fill: ld.col }));
      svg.appendChild(_pEl('text', { x: busX + 41, y: ld.ly + 3.5, fill: ink, 'font-size': '8.6', 'font-weight': '800' }, ld.name));
    });

    // Animated power-flow electron pulses along 110kV line
    var pulses = [];
    for (var pi = 0; pi < 4; pi++) {
      var dot = _pEl('circle', { cx: 175, cy: y, r: '4.2', fill: '#F59E0B' });
      svg.appendChild(dot);
      pulses.push({ el: dot, offset: pi * 0.25 });
    }

    // Bottom Efficiency Bar
    var eff = ((loadMw / Math.max(0.1, genMw)) * 100).toFixed(1);
    svg.appendChild(_pEl('rect', { x: 16, y: 256, width: vbW - 32, height: 36, rx: 8, fill: panel, stroke: border, 'stroke-width': '1' }));
    svg.appendChild(_pEl('text', { x: vbW / 2, y: 278, 'text-anchor': 'middle', fill: ink, 'font-size': '9.2', 'font-weight': '800' },
      'Hiệu suất truyền tải η = ' + eff + '% · cosφ = 0.92 · Điện áp nút cuối 0.98 p.u. (Đạt ±5%)'));

    host.appendChild(svg);

    function setProgressG(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      pulses.forEach(function (pl) {
        var t = (cl * 2.2 + pl.offset) % 1;
        pl.el.setAttribute('cx', (174 + t * 142).toFixed(1));
      });
    }
    setProgressG(0.85);
    return { setProgress: setProgressG, update: setProgressG };
  }


  // Two parallel ideal resistors across a DC supply. Conventional current.
  function parallelCircuit(target, opts) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    const {volts, r1, r2, show} = opts;
    if (!el || ![volts,r1,r2].every(n => Number.isFinite(n) && n > 0))
      throw new Error('parallelCircuit requires positive volts, r1 and r2');
    const i1 = volts/r1, i2 = volts/r2, total = i1+i2, equivalent = volts/total;
    const fmt = n => Number(n.toPrecision(4)).toLocaleString('vi-VN',{maximumSignificantDigits:4});
    const branch = (x, i, r, amps) => `
      <path d="M${x} 52V124M${x} 186V252"/>
      <circle cx="${x}" cy="52" r="5" fill="currentColor"/>
      <circle cx="${x}" cy="252" r="5" fill="currentColor"/>
      <rect x="${x-12}" y="124" width="24" height="62" fill="#fef3c7"/>
      <text x="${x+23}" y="162">R${i} = ${fmt(r)} Ω</text>
      <g data-current><path d="M${x+18} 72v31l-6 -9m6 9l6 -9" stroke="#0d9488"/>
      <text x="${x+32}" y="93">${fmt(amps)} A</text></g>
      <circle data-charge cx="${x}" cy="52" r="6" stroke="none" fill="#f97316"/>`;
    el.innerHTML = `<svg role="img" aria-label="Hai nhánh điện trở song song" viewBox="0 0 600 310"
      style="width:100%;height:100%;display:block" stroke="currentColor" stroke-width="3" fill="none">
      <style>svg[data-parallel] text{font:600 18px system-ui;stroke:none;fill:currentColor}</style>
      <path d="M76 142V52H430M76 168V252H430M48 142H104M62 168H90"/>
      <text x="100" y="133">+</text><text x="100" y="181">−</text>
      <text x="10" y="110">${fmt(volts)} V</text>
      ${branch(207,1,r1,i1)}${branch(430,2,r2,i2)}
      <text x="300" y="29" text-anchor="middle" data-result></text></svg>`;
    el.firstElementChild.setAttribute('data-parallel','');
    const charges = el.querySelectorAll('[data-charge]');
    function setProgress(p) {
      const t = Math.max(0, Math.min(1,p));
      charges.forEach((e,i) => {
        const phase = (t * 3 * (i ? i2 : i1)/Math.max(i1,i2)) % 1;
        e.setAttribute('cy',52 + 200*phase);
        e.style.opacity = t && t<1 ? 1 : 0;
      });
      el.querySelectorAll('[data-current]').forEach((g,i)=>g.style.opacity = show!=='resistance' && t >= .24+i*.18 ? 1 : 0);
      // Reserve the final equation's bounds before the first fit/seek.
      const result = el.querySelector('[data-result]');
      result.style.opacity = t < .65 ? '0' : '1';
      result.textContent = show==='resistance'
        ? 'Rₜđ ≈ '+fmt(equivalent)+' Ω' : 'I = I₁ + I₂ ≈ '+fmt(total)+' A';
    }
    setProgress(0);
    return {setProgress, i1, i2, total, equivalent};
  }


  // Two uniform motions, signed velocities, shared origin and time unit.
  function linearMotion(target, {x1,x2,v1,v2,duration,distanceUnit,timeUnit}) {
    const el=typeof target==='string'?document.querySelector(target):target;
    if(!el || ![x1,x2,v1,v2,duration].every(Number.isFinite) || duration<=0 || !distanceUnit || !timeUnit)
      throw new Error('linearMotion requires initial positions, velocities, duration and consistent units');
    const ends=[x1,x2,x1+v1*duration,x2+v2*duration],lo=Math.min(...ends),hi=Math.max(...ends);
    const tracks=['A','B'].map((name,i)=>{
      const row=document.createElement('div'),dot=document.createElement('span'),label=document.createElement('div');
      row.style.cssText='height:8px;position:relative;background:#94a3b84d;border-radius:10px;margin:24px 20px';
      dot.style.cssText='position:absolute;top:-9px;transform:translateX(-50%);text-align:center;border-radius:50%;width:26px;color:white;font:700 16px/26px system-ui;background:'+(i?'#b45309':'#0369a1');
      dot.textContent=name;row.append(dot);return {row,label,dot};
    });
    const clock=document.createElement('strong');
    const panel=document.createElement('div');
    panel.style.cssText='width:100%;min-width:0;text-align:center;font:600 17px/1.25 system-ui';
    panel.append(clock,...tracks.flatMap(t=>[t.row,t.label]));
    el.replaceChildren(panel);
    const fmt=v=>v.toLocaleString('vi-VN',{maximumFractionDigits:3});
    function setProgress(p){
      const t=duration*Math.min(1,Math.max(0,p*1.2));
      clock.textContent='t ≈ '+fmt(t)+' '+timeUnit;
      tracks.forEach(({dot,label},i)=>{
        const x=i?x2+v2*t:x1+v1*t;
        dot.style.left=(hi===lo?50:100*(x-lo)/(hi-lo))+'%';
        label.textContent=dot.textContent+' ≈ '+fmt(x)+' '+distanceUnit;
      });
    }
    setProgress(0);return {setProgress,meetingTime:v1===v2?null:(x2-x1)/(v1-v2)};
  }

  global.PhysicsViz = {
    linearMotion: linearMotion,
    parallelCircuit: parallelCircuit,
    circuit: circuit,
    oscilloscope: oscilloscope,
    vectorDiagram: vectorDiagram,
    beamStress: beamStress,
    mosfetSwitch: mosfetSwitch,
    hBridge: hBridge,
    buckConverter: buckConverter,
    opAmp: opAmp,
    schematic: schematic,
    pidStepResponse: pidStepResponse,
    bodePlot: bodePlot,
    powerGrid: powerGrid,
  };
})(typeof window !== 'undefined' ? window : globalThis);
