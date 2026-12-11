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
    var rawComps = Array.isArray(opts.components) && opts.components.length
      ? opts.components
      : (Array.isArray(opts.elements) && opts.elements.length
        ? opts.elements
        : [
            { type: 'source', label: 'E = 12V' },
            { type: 'resistor', label: 'R = 100Ω' },
            { type: 'inductor', label: 'L = 10mH' },
            { type: 'capacitor', label: 'C = 47μF' },
          ]);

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
    var comps = rawComps.slice(0, 6);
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
      return 'resistor';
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
    var rawChannels = Array.isArray(opts.channels) && opts.channels.length
      ? opts.channels
      : (Array.isArray(opts.waves) && opts.waves.length
        ? opts.waves
        : (Array.isArray(opts.signals) && opts.signals.length
          ? opts.signals
          : [
              { type: 'sin', freq: 2, amp: 0.78, phase: 0, color: '#38BDF8', label: 'Điện áp u(t)' },
              { type: 'sin', freq: 2, amp: 0.55, phase: -0.65, color: '#34D399', label: 'Dòng điện i(t)' },
            ]));
    var defaultColors = ['#38BDF8', '#F59E0B', '#34D399', '#A78BFA'];
    var channels = rawChannels.slice(0, 3).map(function (c, i) {
      return Object.assign({ color: defaultColors[i % defaultColors.length] }, c || {});
    });

    var W = 640, H = 342;
    var hasOscTitle = Boolean(opts.title && String(opts.title).trim());
    var padL = 48, padR = 24, padT = hasOscTitle ? 54 : 42, padB = 44;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var midY = padT + plotH / 2;

    var screenBg = dark ? '#07131F' : '#F8FAFC';
    var gridCol = dark ? 'rgba(56,189,248,0.14)' : 'rgba(15,23,42,0.10)';
    var axisCol = dark ? 'rgba(148,163,184,0.48)' : '#64748B';
    var ink = dark ? '#F8FAFC' : '#0F172A';

    host.innerHTML = '';
    if (host.clientHeight < 110) host.style.minHeight = '210px';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    // Screen frame
    svg.appendChild(svgEl('rect', {
      x: padL, y: padT, width: plotW, height: plotH, rx: 10,
      fill: screenBg, stroke: axisCol, 'stroke-width': 1.5,
    }));

    // Graticule grid
    for (var gx = 1; gx < 8; gx++) {
      var x = padL + (plotW * gx) / 8;
      svg.appendChild(svgEl('line', { x1: x, y1: padT, x2: x, y2: padT + plotH, stroke: gridCol, 'stroke-width': 1 }));
    }
    for (var gy = 1; gy < 4; gy++) {
      var y = padT + (plotH * gy) / 4;
      svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: padL + plotW, y2: y, stroke: gridCol, 'stroke-width': 1 }));
    }
    svg.appendChild(svgEl('line', { x1: padL, y1: midY, x2: padL + plotW, y2: midY, stroke: axisCol, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }));

    // Dedicated row 1 for Title (y=19) and row 2 for Channel Legends (y=40) so neither ever squeezes or truncates!
    if (hasOscTitle) {
      var cleanTtl = _clipLabel(opts.title, 68);
      var ttl = svgEl('text', {
        x: padL, y: 19, fill: ink, 'font-size': _titleFontSize(cleanTtl, 12.6), 'font-weight': 800,
        'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      ttl.textContent = cleanTtl;
      svg.appendChild(ttl);
    }

    var legendY = hasOscTitle ? 40 : 24;
    var curLegendX = W - padR;
    channels.forEach(function (ch, idx) {
      var rawChLbl = String(ch.label || ch.name || ('CH' + (idx + 1))).trim();
      var shortChLbl = _clipLabel(rawChLbl, channels.length >= 3 ? 22 : 30);
      var fullBadge = '● ' + shortChLbl;
      var lb = svgEl('text', {
        x: curLegendX, y: legendY, 'text-anchor': 'end', fill: ch.color || '#38BDF8',
        'font-size': 10.8, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      lb.textContent = fullBadge;
      svg.appendChild(lb);
      curLegendX -= Math.round(fullBadge.length * 6.7 + 18);
    });

    function resolveDuty(ch) {
      var raw = ch.duty !== undefined ? Number(ch.duty)
        : (ch.dutyCycle !== undefined ? Number(ch.dutyCycle)
          : (ch.dutyPct !== undefined ? Number(ch.dutyPct) : 0.5));
      if (!Number.isFinite(raw)) return 0.5;
      if (raw > 1) raw = raw / 100;
      return Math.max(0.05, Math.min(0.95, raw));
    }

    function resolvePhaseRad(ch) {
      if (ch.phaseDeg !== undefined && Number.isFinite(Number(ch.phaseDeg))) {
        return (Number(ch.phaseDeg) * Math.PI) / 180;
      }
      var ph = Number(ch.phase) || 0;
      if (Math.abs(ph) > Math.PI * 2 + 0.15) return (ph * Math.PI) / 180;
      return ph;
    }

    function evalWave(ch, u) {
      if (typeof ch.fn === 'function') return ch.fn(u);
      var freq = Math.max(0.5, Math.min(10, Number(ch.freq) || 2.5));
      var amp = ch.amp !== undefined ? Number(ch.amp) : (ch.amplitude !== undefined ? Number(ch.amplitude) : 0.72);
      if (!Number.isFinite(amp) || amp <= 0) amp = 0.72;
      if (amp > 1.2) amp = Math.min(0.88, amp / (amp > 10 ? 240 : 12));
      var offset = Number(ch.offset) || 0;
      var ph = resolvePhaseRad(ch);
      var typ = String(ch.type || ch.waveform || ch.wave || 'sin').toLowerCase();
      var arg = u * Math.PI * 2 * freq + ph;
      var v;
      if (typ === 'cos' || typ === 'cosine') {
        v = amp * Math.cos(arg);
      } else if (typ === 'pwm' || typ === 'pulse') {
        var duty = resolveDuty(ch);
        var cyc = ((u * freq + ph / (Math.PI * 2)) % 1 + 1) % 1;
        var baseLo = ch.bipolar ? -amp : -amp * 0.12;
        v = cyc < duty ? amp : baseLo;
      } else if (typ === 'square') {
        v = Math.sin(arg) >= 0 ? amp : -amp;
      } else if (typ === 'triangle') {
        v = ((2 * amp) / Math.PI) * Math.asin(Math.sin(arg));
      } else if (typ === 'sawtooth' || typ === 'saw') {
        var sc = ((u * freq + ph / (Math.PI * 2)) % 1 + 1) % 1;
        v = amp * (2 * sc - 1);
      } else if (typ === 'damped' || typ === 'decay' || typ === 'rlc') {
        var decay = Number(ch.decay) > 0 ? Number(ch.decay) : 2.8;
        v = amp * Math.exp(-u * decay) * Math.sin(arg);
      } else if (typ === 'rectified' || typ === 'full-wave' || typ === 'bridge') {
        v = Math.abs(amp * Math.sin(arg));
      } else if (typ === 'half-wave') {
        v = Math.max(0, amp * Math.sin(arg));
      } else if (typ === 'rc-charge' || typ === 'charge') {
        v = amp * (1 - 2 * Math.exp(-u * 4.5));
      } else {
        v = amp * Math.sin(arg);
      }
      return v + offset;
    }

    var waveLayer = svgEl('g');
    svg.appendChild(waveLayer);

    // Optional measurement summary on bottom-right & time axis on bottom-left/center
    var autoReadout = opts.readout || opts.measurement || '';
    if (!autoReadout) {
      var pwmChs = channels.filter(function (c) { return /pwm|pulse/i.test(String(c.type || c.waveform || '')); });
      if (pwmChs.length > 0) {
        autoReadout = pwmChs.map(function (c, idx) {
          return 'D' + (pwmChs.length > 1 ? (idx + 1) : '') + ' = ' + Math.round(resolveDuty(c) * 100) + '%';
        }).join(' · ');
      }
    }

    var xLblText = autoReadout ? _clipLabel(opts.xLabel || 't (ms/div)', 22) : _clipLabel(opts.xLabel || 'Trục thời gian t (ms/div)', 36);
    var xLbl = svgEl('text', {
      x: autoReadout ? padL : (padL + plotW / 2), y: H - 14,
      'text-anchor': autoReadout ? 'start' : 'middle', fill: axisCol,
      'font-size': 10.8, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    xLbl.textContent = xLblText;
    svg.appendChild(xLbl);

    var readoutEl = null;
    if (autoReadout) {
      var maxRoChars = Math.max(28, Math.floor((plotW - xLblText.length * 6.8 - 20) / 6.6));
      readoutEl = svgEl('text', {
        x: W - padR, y: H - 14, 'text-anchor': 'end', fill: dark ? '#34D399' : '#047857',
        'font-size': 10.6, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
      });
      readoutEl.textContent = _clipLabel(autoReadout, Math.min(54, maxRoChars));
      svg.appendChild(readoutEl);
    }

    host.appendChild(svg);

    var lastProg = 0.85;
    function setProgress(p) {
      lastProg = Math.max(0.08, clamp01(p));
      var prog = lastProg;
      waveLayer.innerHTML = '';
      var steps = 220; // high resolution for crisp vertical PWM edges!
      var maxIdx = Math.max(3, Math.floor(steps * prog));

      // Vertical sweep trigger cursor
      var curSweepX = padL + (maxIdx / steps) * plotW;
      waveLayer.appendChild(svgEl('line', {
        x1: curSweepX.toFixed(1), y1: padT + 2, x2: curSweepX.toFixed(1), y2: padT + plotH - 2,
        stroke: dark ? 'rgba(56,189,248,0.28)' : 'rgba(2,132,199,0.24)', 'stroke-width': 1.2, 'stroke-dasharray': '3 3',
      }));

      // Auto vertical separation when multiple PWM channels would completely overlap at +amp/-amp
      var multiPwm = channels.length >= 2 && channels.every(function (c) {
        return /pwm|pulse|square/i.test(String(c.type || c.waveform || ''));
      });

      channels.forEach(function (ch, chIdx) {
        var laneMidY = multiPwm
          ? (padT + plotH * (chIdx === 0 ? 0.30 : chIdx === 1 ? 0.72 : 0.5))
          : midY;
        var laneScale = multiPwm ? (plotH * 0.17) : (plotH * 0.43);

        // Optional dashed exponential envelope for damped RLC oscillation
        var typ = String(ch.type || ch.waveform || '').toLowerCase();
        if ((typ === 'damped' || typ === 'decay' || typ === 'rlc') && ch.showEnvelope !== false) {
          var decay = Number(ch.decay) > 0 ? Number(ch.decay) : 2.8;
          var ampEnv = Math.min(0.92, Number(ch.amp) || 0.78);
          var envTop = [], envBot = [];
          for (var ei = 0; ei <= maxIdx; ei += 2) {
            var eu = ei / steps;
            var ex = padL + eu * plotW;
            var ev = ampEnv * Math.exp(-eu * decay);
            envTop.push((ei === 0 ? 'M ' : 'L ') + ex.toFixed(1) + ' ' + (laneMidY - ev * laneScale).toFixed(1));
            envBot.push((ei === 0 ? 'M ' : 'L ') + ex.toFixed(1) + ' ' + (laneMidY + ev * laneScale).toFixed(1));
          }
          waveLayer.appendChild(svgEl('path', { d: envTop.join(' '), fill: 'none', stroke: '#F43F5E', 'stroke-width': 1.4, 'stroke-dasharray': '4 3', opacity: 0.72 }));
          waveLayer.appendChild(svgEl('path', { d: envBot.join(' '), fill: 'none', stroke: '#F43F5E', 'stroke-width': 1.4, 'stroke-dasharray': '4 3', opacity: 0.72 }));
        }

        var pts = [];
        for (var i = 0; i <= maxIdx; i++) {
          var u = i / steps;
          var x = padL + u * plotW;
          var val = evalWave(ch, u);
          var y = laneMidY - Math.max(-0.96, Math.min(0.96, val)) * laneScale;
          pts.push((i === 0 ? 'M ' : 'L ') + x.toFixed(1) + ' ' + y.toFixed(1));
        }
        waveLayer.appendChild(svgEl('path', {
          d: pts.join(' '), fill: 'none', stroke: ch.color || '#38BDF8',
          'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        }));
        var lastU = maxIdx / steps;
        var lastX = padL + lastU * plotW;
        var lastY = laneMidY - Math.max(-0.96, Math.min(0.96, evalWave(ch, lastU))) * laneScale;
        waveLayer.appendChild(svgEl('circle', {
          cx: lastX.toFixed(1), cy: lastY.toFixed(1), r: 4.5,
          fill: ch.color || '#38BDF8', stroke: dark ? '#0F172A' : '#FFFFFF', 'stroke-width': 1.5,
        }));
      });
    }

    function updateChannel(idx, patch) {
      var i = Number(idx);
      if (Number.isFinite(i) && i >= 0 && i < channels.length && patch && typeof patch === 'object') {
        channels[i] = Object.assign({}, channels[i], patch);
        setProgress(lastProg);
      }
    }

    function setChannels(nextChannels) {
      if (Array.isArray(nextChannels) && nextChannels.length) {
        channels = nextChannels.slice(0, 3);
        setProgress(lastProg);
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, updateChannel: updateChannel, setChannel: updateChannel, setChannels: setChannels };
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

    var defs = svgEl('defs');
    var allCols = palette.concat(['#F59E0B']);
    allCols.forEach(function (col, idx) {
      var m = svgEl('marker', {
        id: 'pv-arr-' + idx, viewBox: '0 0 10 10', refX: 8.5, refY: 5,
        markerWidth: 6.5, markerHeight: 6.5, orient: 'auto-start-reverse',
      });
      m.appendChild(svgEl('path', { d: 'M 0 1 L 10 5 L 0 9 z', fill: col }));
      defs.appendChild(m);
    });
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
      // Angle α badge tucked safely inside bottom-right acute wedge corner
      var angTxt = svgEl('text', {
        x: (toeX - 54).toFixed(1), y: (toeY - 8).toFixed(1), 'text-anchor': 'end', fill: muted,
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

    // Equilibrium badge ONLY when explicitly provided OR genuine static equilibrium on flat/free space
    if (opts.equilibriumLabel || (!showResultant && inclineDeg === 0 && parsed.length >= 3 && sumLen <= 0.08 * maxSingleLen)) {
      var eqPill = svgEl('text', {
        x: W - 18, y: H - 14, 'text-anchor': 'end', fill: dark ? '#34D399' : '#047857',
        'font-size': 11, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
      });
      eqPill.textContent = _clipLabel(opts.equilibriumLabel || 'Cân bằng tĩnh: ∑F = 0', 30);
      svg.appendChild(eqPill);
    }

    var dynLayer = svgEl('g');
    svg.appendChild(dynLayer);
    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      dynLayer.innerHTML = '';
      var vProg = Math.min(1, Math.max(0.08, prog / 0.56));
      var rProg = Math.max(0, Math.min(1, (prog - 0.42) / 0.44));

      var labelBoxes = [];
      var obstacleBox = {
        cx: ox,
        cy: oy,
        w: inclineDeg > 0 ? 64 : 24,
        h: inclineDeg > 0 ? 48 : 24,
      };
      var segments = [];

      // 1. Parallelogram dashed guides (behind vector arrows)
      if (showResultant && parsed.length >= 2 && rProg > 0.08) {
        var p0x = parsed[0].vx * scale, p0y = parsed[0].vy * scale;
        var p1x = parsed[1].vx * scale, p1y = parsed[1].vy * scale;
        var psx = sumRawX * scale, psy = sumRawY * scale;
        dynLayer.appendChild(svgEl('line', {
          x1: (ox + p0x).toFixed(1), y1: (oy - p0y).toFixed(1), x2: (ox + psx).toFixed(1), y2: (oy - psy).toFixed(1),
          stroke: axisCol, 'stroke-width': 1.4, 'stroke-dasharray': '5 5', opacity: rProg.toFixed(2),
        }));
        dynLayer.appendChild(svgEl('line', {
          x1: (ox + p1x).toFixed(1), y1: (oy - p1y).toFixed(1), x2: (ox + psx).toFixed(1), y2: (oy - psy).toFixed(1),
          stroke: axisCol, 'stroke-width': 1.4, 'stroke-dasharray': '5 5', opacity: rProg.toFixed(2),
        }));
      }

      // 2. Individual force/velocity vector shafts (enforce min full-grown shaft >= 48px so small friction vectors clear the mass block!)
      parsed.forEach(function (v, idx) {
        var colIdx = palette.indexOf(v.color);
        var mIdx = colIdx >= 0 ? colIdx : (idx % palette.length);
        var fullDx = v.vx * scale;
        var fullDy = -v.vy * scale;
        var fullLen = Math.hypot(fullDx, fullDy);
        if (fullLen > 0.01 && fullLen < 48 && !showResultant) {
          var boost = 48 / fullLen;
          fullDx *= boost;
          fullDy *= boost;
        }
        var dx = fullDx * vProg;
        var dy = fullDy * vProg;
        var lenPx = Math.hypot(dx, dy);
        var tx = ox + dx;
        var ty = oy + dy;

        var lineAttrs = {
          x1: ox, y1: oy, x2: tx.toFixed(1), y2: ty.toFixed(1),
          stroke: v.color, 'stroke-width': 3.2, 'stroke-linecap': 'round',
        };
        if (lenPx >= 14) lineAttrs['marker-end'] = 'url(#pv-arr-' + mIdx + ')';
        dynLayer.appendChild(svgEl('line', lineAttrs));
        segments.push({ x1: ox, y1: oy, x2: tx, y2: ty });

        if (vProg > 0.36 && lenPx >= 12) {
          var ux = dx / lenPx, uy = dy / lenPx;
          var wEst = Math.max(44, Math.round(v.label.length * 7.2 + 16));
          var hEst = 21;
          var cxL = tx + ux * (18 + wEst * 0.36);
          var cyL = ty + uy * 20;
          labelBoxes.push({ cx: cxL, cy: cyL, w: wEst, h: hEst, text: v.label, color: v.color });
        }
      });

      // 3. Resultant vector F_hl
      if (showResultant && rProg > 0.08) {
        var rdx = sumRawX * scale * rProg;
        var rdy = -sumRawY * scale * rProg;
        var rLen = Math.hypot(rdx, rdy);
        var rx = ox + rdx, ry = oy + rdy;
        var rAttrs = {
          x1: ox, y1: oy, x2: rx.toFixed(1), y2: ry.toFixed(1),
          stroke: '#F59E0B', 'stroke-width': 3.8, 'stroke-linecap': 'round',
        };
        if (rLen >= 14) rAttrs['marker-end'] = 'url(#pv-arr-' + palette.length + ')';
        dynLayer.appendChild(svgEl('line', rAttrs));
        segments.push({ x1: ox, y1: oy, x2: rx, y2: ry });

        if (rProg > 0.32 && rLen >= 14) {
          var rTxt = _clipLabel(opts.resultantLabel || 'F_hl (Hợp lực)', 22);
          var rux = rdx / rLen, ruy = rdy / rLen;
          var rw = Math.max(54, Math.round(rTxt.length * 7.4 + 18));
          labelBoxes.push({
            cx: rx + rux * (18 + rw * 0.36),
            cy: ry + ruy * 19,
            w: rw, h: 22, text: rTxt, color: '#F59E0B', bold: true,
          });
        }
      }

      // 4. Multi-pass AABB repulsion (against each other AND center mass block!) + viewBox clamping!
      for (var pass = 0; pass < 10; pass++) {
        for (var i = 0; i < labelBoxes.length; i++) {
          var a = labelBoxes[i];
          var mOvX = (a.w + obstacleBox.w) / 2 + 8 - Math.abs(a.cx - obstacleBox.cx);
          var mOvY = (a.h + obstacleBox.h) / 2 + 8 - Math.abs(a.cy - obstacleBox.cy);
          if (mOvX > 0 && mOvY > 0) {
            if (mOvY <= mOvX) a.cy += (a.cy < obstacleBox.cy ? -1 : 1) * (mOvY + 2);
            else a.cx += (a.cx < obstacleBox.cx ? -1 : 1) * (mOvX + 2);
          }
          for (var j = i + 1; j < labelBoxes.length; j++) {
            var b = labelBoxes[j];
            var ovX = (a.w + b.w) / 2 + 8 - Math.abs(a.cx - b.cx);
            var ovY = (a.h + b.h) / 2 + 6 - Math.abs(a.cy - b.cy);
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
          a.cy = Math.max(38 + a.h / 2, Math.min(H - 14 - a.h / 2, a.cy));
        }
      }

      // 5. Render haloed label pills on top
      labelBoxes.forEach(function (b) {
        dynLayer.appendChild(svgEl('rect', {
          x: (b.cx - b.w / 2).toFixed(1), y: (b.cy - b.h / 2).toFixed(1),
          width: b.w, height: b.h, rx: 6,
          fill: pillBg, stroke: b.color, 'stroke-width': b.bold ? 1.5 : 1.1,
        }));
        var tEl = svgEl('text', {
          x: b.cx.toFixed(1), y: (b.cy + 4.2).toFixed(1), 'text-anchor': 'middle',
          fill: b.color, 'font-size': b.bold ? 12 : 11.5, 'font-weight': b.bold ? 900 : 800,
          'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        });
        tEl.textContent = b.text;
        dynLayer.appendChild(tEl);
      });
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
    var spanNum = Number(opts.span) > 0 ? Number(opts.span) : 12;
    var spanText = typeof opts.span === 'string' && /[a-zA-Z]/.test(opts.span) && !/\d/.test(opts.span)
      ? ('Nhịp dầm ' + opts.span.trim() + ' (L = ' + spanNum + ' m)')
      : ('Nhịp dầm L = ' + spanNum + ' m');
    var loadKn = Number(opts.loadKn) || 120;
    var unit = opts.unit || 'kN·m';
    var maxM = Number(opts.maxMoment) || Math.round((loadKn * spanNum) / 4);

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

      // True elastic beam deflection sag (f_max grows smoothly across p = 0.08 -> 0.72)
      var loadP = Math.min(1, Math.max(0.08, prog / 0.72));
      var sag = 24 * loadP;
      var cx = (bx1 + bx2) / 2;
      var hHalf = 8.5;
      // Quadratic Bezier control point at midspan has y_ctrl = beamY + 2 * sag so midpoint sag = sag!
      var ctrlYTop = beamY - hHalf + 2 * sag;
      var ctrlYBot = beamY + hHalf + 2 * sag;
      var ctrlYMid = beamY + 2 * sag;

      var beamRibbonD = [
        'M', bx1, (beamY - hHalf),
        'Q', cx, ctrlYTop.toFixed(1), bx2, (beamY - hHalf),
        'L', bx2, (beamY + hHalf),
        'Q', cx, ctrlYBot.toFixed(1), bx1, (beamY + hHalf),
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
        d: 'M ' + bx1 + ' ' + (beamY - hHalf) + ' Q ' + cx + ' ' + ctrlYTop.toFixed(1) + ' ' + bx2 + ' ' + (beamY - hHalf),
        fill: 'none', stroke: '#0284C7', 'stroke-width': 2.6,
      }));
      dynLayer.appendChild(svgEl('path', {
        d: 'M ' + bx1 + ' ' + (beamY + hHalf) + ' Q ' + cx + ' ' + ctrlYBot.toFixed(1) + ' ' + bx2 + ' ' + (beamY + hHalf),
        fill: 'none', stroke: '#EF4444', 'stroke-width': 2.6,
      }));
      // Elastic neutral curve
      dynLayer.appendChild(svgEl('path', {
        d: 'M ' + bx1 + ' ' + beamY + ' Q ' + cx + ' ' + ctrlYMid.toFixed(1) + ' ' + bx2 + ' ' + beamY,
        fill: 'none', stroke: dark ? '#38BDF8' : '#1D4ED8', 'stroke-width': 1.6, 'stroke-dasharray': '4 3',
      }));

      // Deflection indicator f_max at midspan
      if (sag >= 5) {
        dynLayer.appendChild(svgEl('line', {
          x1: cx, y1: beamY, x2: cx, y2: (beamY + sag).toFixed(1),
          stroke: '#10B981', 'stroke-width': 2,
        }));
        var fBadgeBg = svgEl('rect', {
          x: cx + 10, y: beamY + sag * 0.5 - 8, width: 64, height: 17, rx: 4,
          fill: dark ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.92)', stroke: '#10B981', 'stroke-width': 1,
        });
        dynLayer.appendChild(fBadgeBg);
        var fLbl = svgEl('text', {
          x: cx + 42, y: beamY + sag * 0.5 + 4, 'text-anchor': 'middle', fill: dark ? '#34D399' : '#047857',
          'font-size': 10.2, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        });
        fLbl.textContent = 'f_max ↓';
        dynLayer.appendChild(fLbl);
      }

      // Center downward load arrow P tracking deflected top surface!
      var arrTop = 46;
      var arrBot = beamY - hHalf + sag - 4;
      var curBot = arrTop + (arrBot - arrTop) * Math.min(1, prog / 0.42);
      dynLayer.appendChild(svgEl('line', { x1: cx, y1: arrTop, x2: cx, y2: curBot.toFixed(1), stroke: '#EF4444', 'stroke-width': 3.8 }));
      if (prog > 0.14) {
        dynLayer.appendChild(svgEl('polygon', {
          points: cx + ',' + (curBot + 4).toFixed(1) + ' ' + (cx - 8) + ',' + (curBot - 10).toFixed(1) + ' ' + (cx + 8) + ',' + (curBot - 10).toFixed(1),
          fill: '#EF4444',
        }));
        var pLbl = svgEl('text', {
          x: cx + 14, y: 68, fill: '#EF4444', 'font-size': 12.5, 'font-weight': 900,
          'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        });
        pLbl.textContent = 'P = ' + loadKn + ' kN';
        dynLayer.appendChild(pLbl);
      }

      // Moment diagram M(x) below beam
      var mProg = Math.max(0, Math.min(1, (prog - 0.22) / 0.56));
      var depth = 82 * mProg;
      dynLayer.appendChild(svgEl('line', {
        x1: bx1, y1: mBaseY, x2: bx2, y2: mBaseY, stroke: muted, 'stroke-width': 1.4, 'stroke-dasharray': '4 4',
      }));
      if (mProg > 0.04) {
        dynLayer.appendChild(svgEl('polygon', {
          points: bx1 + ',' + mBaseY + ' ' + cx + ',' + (mBaseY + depth).toFixed(1) + ' ' + bx2 + ',' + mBaseY,
          fill: 'rgba(245,158,11,0.25)', stroke: '#D97706', 'stroke-width': 2.6,
        }));
        var mLbl = svgEl('text', {
          x: cx, y: (mBaseY + depth + 19).toFixed(1), 'text-anchor': 'middle', fill: dark ? '#FBBF24' : '#B45309',
          'font-size': 12.5, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        });
        mLbl.textContent = 'M_max = ' + Math.round(maxM * mProg) + ' ' + unit;
        dynLayer.appendChild(mLbl);
      }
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

  // ---- 10. Automatic Control: Exact PID / 2nd-Order Step Response Solver ----
  function pidStepResponse(target, opts) {
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = _pDark(opts);
    var kp = opts && opts.kp !== undefined ? Number(opts.kp) : 4.2;
    var ki = opts && opts.ki !== undefined ? Number(opts.ki) : 2.0;
    var kd = opts && opts.kd !== undefined ? Number(opts.kd) : 0.8;
    var useSecondOrder = Boolean(opts && (opts.zeta !== undefined || opts.wn !== undefined) && opts.kp === undefined);
    var zeta = Math.max(0.05, Number(opts && opts.zeta) || 0.35);
    var wn = Math.max(0.4, Number(opts && opts.wn) || 2.5);
    var tMax = Math.max(4, Number(opts && opts.tMax) || 10);
    var title = (opts && opts.title) || (useSecondOrder
      ? ('Đáp ứng Bước Hệ bậc 2 (ζ = ' + zeta.toFixed(2) + ', ωn = ' + wn.toFixed(1) + ' rad/s)')
      : ('Đáp ứng Quá độ Bộ điều khiển PID (Kp=' + kp + ', Ki=' + ki + ', Kd=' + kd + ')'));

    // Deterministic numerical simulation (200 points)
    var pts = [];
    var peak = 0;
    var steps = 200;
    var dt = tMax / steps;
    if (useSecondOrder) {
      for (var i = 0; i <= steps; i++) {
        var t = i * dt;
        var y = 1;
        if (zeta < 0.999) {
          var wd = wn * Math.sqrt(1 - zeta * zeta);
          var phi = Math.acos(zeta);
          y = 1 - (Math.exp(-zeta * wn * t) / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t + phi);
        } else {
          y = 1 - Math.exp(-wn * t) * (1 + wn * t);
        }
        if (y > peak) peak = y;
        pts.push({ t: t, y: y });
      }
    } else {
      // Closed-loop PID controlling 2nd-order plant: y'' + 1.6 y' + 1.0 y = u(t)
      var yv = 0, dyv = 0, integ = 0, prevErr = 1;
      var subSteps = 4;
      var h = dt / subSteps;
      for (var s = 0; s <= steps; s++) {
        var tm = s * dt;
        if (yv > peak) peak = yv;
        pts.push({ t: tm, y: yv });
        for (var k = 0; k < subSteps; k++) {
          var err = 1 - yv;
          integ += err * h;
          var deriv = (err - prevErr) / h;
          prevErr = err;
          var u = kp * err + ki * integ + kd * deriv;
          var ddy = u - 1.6 * dyv - 1.0 * yv;
          dyv += ddy * h;
          yv += dyv * h;
        }
      }
    }

    var finalY = pts[pts.length - 1].y;
    var overshootPct = Math.max(0, Math.round(((peak - 1) / 1) * 1000) / 10);
    var settlingT = tMax;
    for (var j = pts.length - 1; j >= 0; j--) {
      if (Math.abs(pts[j].y - 1) > 0.02) {
        settlingT = pts[Math.min(pts.length - 1, j + 1)].t;
        break;
      }
    }
    var ess = Math.round(Math.abs(1 - finalY) * 1000) / 10;

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var panel = isDark ? '#111C33' : '#F8FAFC';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var grid = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';

    var vbW = 540, vbH = 310;
    var padL = 46, padR = 20, padT = 46, padB = 64;
    var plotW = vbW - padL - padR, plotH = vbH - padT - padB;
    var maxY = Math.max(1.45, peak * 1.12);
    function px(t) { return padL + (t / tMax) * plotW; }
    function py(y) { return padT + plotH - (Math.max(-0.1, y) / maxY) * plotH; }

    host.innerHTML = '';
    var svg = _pEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(_pEl('text', { x: 16, y: 22, fill: ink, 'font-size': '11.2', 'font-weight': '800' }, _pTrunc(title, 38)));
    svg.appendChild(_pEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: overshootPct <= 25 ? '#059669' : '#DC2626', 'font-size': '10', 'font-weight': '800' },
      'Vọt lố Mp = ' + overshootPct.toFixed(1) + '% · Ts = ' + settlingT.toFixed(2) + 's'));

    // ±2% settling tolerance band around y = 1.0
    var bandTop = py(1.02), bandBot = py(0.98);
    svg.appendChild(_pEl('rect', { x: padL, y: bandTop.toFixed(1), width: plotW, height: Math.max(3, bandBot - bandTop).toFixed(1), fill: 'rgba(5,150,105,0.14)' }));

    // Grid & axes
    [0, 0.5, 1.0, 1.4].forEach(function (v) {
      if (v > maxY) return;
      var gy = py(v);
      svg.appendChild(_pEl('line', { x1: padL, y1: gy.toFixed(1), x2: vbW - padR, y2: gy.toFixed(1), stroke: v === 1 ? '#059669' : grid, 'stroke-width': v === 1 ? '1.5' : '1', 'stroke-dasharray': v === 1 ? '6 4' : '' }));
      svg.appendChild(_pEl('text', { x: padL - 6, y: (gy + 3).toFixed(1), 'text-anchor': 'end', fill: v === 1 ? '#059669' : muted, 'font-size': '8.8', 'font-weight': '700' }, v.toFixed(1)));
    });
    for (var tk = 0; tk <= 5; tk++) {
      var tv = (tMax / 5) * tk;
      svg.appendChild(_pEl('text', { x: px(tv).toFixed(1), y: padT + plotH + 15, 'text-anchor': 'middle', fill: muted, 'font-size': '8.8', 'font-weight': '700' }, tv.toFixed(0) + 's'));
    }

    var dStr = pts.map(function (pt, idx) {
      return (idx === 0 ? 'M ' : ' L ') + px(pt.t).toFixed(1) + ' ' + py(pt.y).toFixed(1);
    }).join('');
    var curve = _pEl('path', { d: dStr, fill: 'none', stroke: '#38BDF8', 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    svg.appendChild(curve);

    // Live sweep vertical guide + glowing tracking dot + dynamic y(t) readout pill
    var sweepLine = _pEl('line', {
      x1: px(0).toFixed(1), y1: padT, x2: px(0).toFixed(1), y2: padT + plotH,
      stroke: isDark ? 'rgba(56,189,248,0.38)' : 'rgba(37,99,235,0.32)', 'stroke-width': '1.2', 'stroke-dasharray': '3 3',
    });
    var sweepHalo = _pEl('circle', { cx: px(0).toFixed(1), cy: py(0).toFixed(1), r: '8', fill: 'rgba(56,189,248,0.24)' });
    var sweepDot = _pEl('circle', { cx: px(0).toFixed(1), cy: py(0).toFixed(1), r: '4.5', fill: '#38BDF8', stroke: bg, 'stroke-width': '1.6' });
    var readoutG = _pEl('g');
    var readoutRect = _pEl('rect', { x: -46, y: -26, width: 92, height: 19, rx: 5, fill: panel, stroke: '#38BDF8', 'stroke-width': '1.1' });
    var readoutTxt = _pEl('text', { x: 0, y: -13, 'text-anchor': 'middle', fill: ink, 'font-size': '9.2', 'font-weight': '800' }, 'y(0s) = 0.00');
    readoutG.appendChild(readoutRect);
    readoutG.appendChild(readoutTxt);
    svg.appendChild(sweepLine);
    svg.appendChild(sweepHalo);
    svg.appendChild(sweepDot);
    svg.appendChild(readoutG);

    // Bottom 3 KPI chips
    var chips = [
      ['Độ vọt lố (Overshoot Mp)', overshootPct.toFixed(1) + '%', overshootPct <= 25 ? '#10B981' : '#EF4444'],
      ['Thời gian xác lập (±2% Ts)', settlingT.toFixed(2) + ' giây', '#38BDF8'],
      ['Sai số xác lập (e_ss)', ess.toFixed(1) + '%', ess <= 2 ? '#10B981' : '#F59E0B'],
    ];
    chips.forEach(function (ch, idx) {
      var cx = 16 + idx * 172;
      svg.appendChild(_pEl('rect', { x: cx, y: 266, width: 162, height: 34, rx: 7, fill: panel, stroke: border, 'stroke-width': '1' }));
      svg.appendChild(_pEl('text', { x: cx + 10, y: 279, fill: muted, 'font-size': '8.5', 'font-weight': '700' }, ch[0]));
      svg.appendChild(_pEl('text', { x: cx + 10, y: 294, fill: ch[2], 'font-size': '11', 'font-weight': '900' }, ch[1]));
    });

    // CRITICAL: Append <svg> into DOM BEFORE calling getTotalLength() so Blink computes true path length (~540px, never 0)!
    host.appendChild(svg);
    var cLen = 700;
    try { cLen = Math.max(220, curve.getTotalLength() || 620); } catch (_) {}
    curve.setAttribute('stroke-dasharray', String(cLen));

    function setProgressP(p) {
      var cl = Math.max(0.06, Math.min(1, Number(p) || 0));
      var g = Math.min(1, cl / 0.82);
      curve.setAttribute('stroke-dashoffset', (cLen * (1 - g)).toFixed(1));
      var ptIdx = Math.min(pts.length - 1, Math.max(0, Math.round(g * (pts.length - 1))));
      var curPt = pts[ptIdx] || { t: 0, y: 0 };
      var cx = px(curPt.t);
      var cy = py(curPt.y);
      sweepLine.setAttribute('x1', cx.toFixed(1));
      sweepLine.setAttribute('x2', cx.toFixed(1));
      sweepHalo.setAttribute('cx', cx.toFixed(1));
      sweepHalo.setAttribute('cy', cy.toFixed(1));
      sweepDot.setAttribute('cx', cx.toFixed(1));
      sweepDot.setAttribute('cy', cy.toFixed(1));
      var rx = Math.max(padL + 48, Math.min(vbW - padR - 48, cx));
      var ry = cy < padT + 34 ? cy + 38 : cy;
      readoutG.setAttribute('transform', 'translate(' + rx.toFixed(1) + ',' + ry.toFixed(1) + ')');
      readoutTxt.textContent = 't=' + curPt.t.toFixed(1) + 's · y=' + curPt.y.toFixed(2);
    }
    setProgressP(0.92);
    return { setProgress: setProgressP, update: setProgressP, metrics: { overshootPct: overshootPct, settlingT: settlingT, essPct: ess } };
  }

  // ---- 11. Control / DSP: True Logarithmic Bode Plot (Magnitude dB + Phase deg) ----
  function bodePlot(target, opts) {
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) return { setProgress: function () {}, update: function () {} };
    var isDark = _pDark(opts);
    var wn = Math.max(0.5, Number(opts && opts.wn) || 10);
    var zeta = Math.max(0.08, Number(opts && opts.zeta) || 0.35);
    var kGain = Number(opts && opts.k) || 1;
    var title = (opts && opts.title) || ('Biểu đồ Bode Biên độ & Pha · ωn = ' + wn + ' rad/s, ζ = ' + zeta.toFixed(2));

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';
    var grid = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';

    var vbW = 540, vbH = 310;
    var padL = 50, padR = 20;
    var plotW = vbW - padL - padR;
    var logMin = Math.log10(wn / 10), logMax = Math.log10(wn * 10);
    function pxLog(w) { return padL + ((Math.log10(w) - logMin) / (logMax - logMin)) * plotW; }

    var magTop = 42, magH = 104;
    var phTop = 172, phH = 104;
    function pyMag(db) { return magTop + magH - ((Math.max(-45, Math.min(18, db)) + 45) / 63) * magH; }
    function pyPh(deg) { return phTop + phH - ((Math.max(-185, Math.min(5, deg)) + 185) / 190) * phH; }

    host.innerHTML = '';
    var svg = _pEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });

    svg.appendChild(_pEl('text', { x: 16, y: 22, fill: ink, 'font-size': '11.2', 'font-weight': '800' }, _pTrunc(title, 38)));

    // Decade gridlines & corner frequency wn line
    [wn / 10, wn, wn * 10].forEach(function (w, i) {
      var x = pxLog(w);
      svg.appendChild(_pEl('line', { x1: x.toFixed(1), y1: magTop, x2: x.toFixed(1), y2: magTop + magH, stroke: i === 1 ? '#D97706' : grid, 'stroke-width': i === 1 ? '1.3' : '1', 'stroke-dasharray': i === 1 ? '4 3' : '' }));
      svg.appendChild(_pEl('line', { x1: x.toFixed(1), y1: phTop, x2: x.toFixed(1), y2: phTop + phH, stroke: i === 1 ? '#D97706' : grid, 'stroke-width': i === 1 ? '1.3' : '1', 'stroke-dasharray': i === 1 ? '4 3' : '' }));
      svg.appendChild(_pEl('text', { x: i === 2 ? (vbW - padR) : x.toFixed(1), y: phTop + phH + 16, 'text-anchor': i === 2 ? 'end' : 'middle', fill: i === 1 ? '#D97706' : muted, 'font-size': '8.8', 'font-weight': '800' },
        i === 1 ? ('ωn=' + wn) : (w + ' rad/s')));
    });

    // Magnitude grid
    [10, 0, -20, -40].forEach(function (db) {
      var y = pyMag(db);
      svg.appendChild(_pEl('line', { x1: padL, y1: y.toFixed(1), x2: vbW - padR, y2: y.toFixed(1), stroke: db === 0 ? muted : grid, 'stroke-width': db === 0 ? '1.2' : '0.9' }));
      svg.appendChild(_pEl('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', fill: muted, 'font-size': '8.4', 'font-weight': '700' }, db + 'dB'));
    });
    svg.appendChild(_pEl('text', { x: padL + 6, y: magTop + 12, fill: '#2563EB', 'font-size': '9', 'font-weight': '800' }, 'Biên độ 20·log₁₀|G(jω)| (dB)'));

    // Phase grid
    [0, -90, -180].forEach(function (dg) {
      var y = pyPh(dg);
      svg.appendChild(_pEl('line', { x1: padL, y1: y.toFixed(1), x2: vbW - padR, y2: y.toFixed(1), stroke: dg === -180 ? '#DC2626' : grid, 'stroke-width': dg === -180 ? '1.2' : '0.9', 'stroke-dasharray': dg === -180 ? '4 3' : '' }));
      svg.appendChild(_pEl('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', fill: dg === -180 ? '#DC2626' : muted, 'font-size': '8.4', 'font-weight': '700' }, dg + '°'));
    });
    svg.appendChild(_pEl('text', { x: padL + 4, y: phTop - 6, fill: '#7C3AED', 'font-size': '9', 'font-weight': '800' }, 'Góc pha ∠G(jω) (độ) · Giới hạn ổn định -180°'));

    var magPts = [], phPts = [], samples = [];
    for (var i = 0; i <= 120; i++) {
      var frac = i / 120;
      var w = Math.pow(10, logMin + frac * (logMax - logMin));
      var u = w / wn;
      var re = 1 - u * u;
      var im = 2 * zeta * u;
      var mag = kGain / Math.hypot(re, im);
      var db = 20 * Math.log10(Math.max(1e-5, mag));
      var ph = -(Math.atan2(im, re) * 180) / Math.PI;
      if (ph > 0) ph -= 360;
      var sx = pxLog(w);
      var syM = pyMag(db);
      var syP = pyPh(ph);
      samples.push({ w: w, db: db, ph: ph, x: sx, yMag: syM, yPh: syP });
      magPts.push((i === 0 ? 'M ' : ' L ') + sx.toFixed(1) + ' ' + syM.toFixed(1));
      phPts.push((i === 0 ? 'M ' : ' L ') + sx.toFixed(1) + ' ' + syP.toFixed(1));
    }

    var magCol = isDark ? '#38BDF8' : '#2563EB';
    var phCol = isDark ? '#A78BFA' : '#7C3AED';
    var magCurve = _pEl('path', { d: magPts.join(''), fill: 'none', stroke: magCol, 'stroke-width': '2.8', 'stroke-linecap': 'round' });
    var phCurve = _pEl('path', { d: phPts.join(''), fill: 'none', stroke: phCol, 'stroke-width': '2.8', 'stroke-linecap': 'round' });
    svg.appendChild(magCurve);
    svg.appendChild(phCurve);

    // Synchronized dual-plot frequency sweep cursor + live ω / dB / phase readout
    var sweepMagLine = _pEl('line', { x1: padL, y1: magTop, x2: padL, y2: magTop + magH, stroke: 'rgba(56,189,248,0.38)', 'stroke-width': '1.2', 'stroke-dasharray': '3 3' });
    var sweepPhLine = _pEl('line', { x1: padL, y1: phTop, x2: padL, y2: phTop + phH, stroke: 'rgba(167,139,250,0.38)', 'stroke-width': '1.2', 'stroke-dasharray': '3 3' });
    var magDot = _pEl('circle', { cx: padL, cy: pyMag(0), r: '4.5', fill: magCol, stroke: bg, 'stroke-width': '1.6' });
    var phDot = _pEl('circle', { cx: padL, cy: pyPh(0), r: '4.5', fill: phCol, stroke: bg, 'stroke-width': '1.6' });
    var readoutTxt = _pEl('text', { x: vbW - padR, y: 22, 'text-anchor': 'end', fill: isDark ? '#34D399' : '#047857', 'font-size': '9.6', 'font-weight': '800' }, '');
    svg.appendChild(sweepMagLine);
    svg.appendChild(sweepPhLine);
    svg.appendChild(magDot);
    svg.appendChild(phDot);
    svg.appendChild(readoutTxt);

    host.appendChild(svg);
    var mLen = 600, pLen = 600;
    try { mLen = Math.max(220, magCurve.getTotalLength() || 540); pLen = Math.max(220, phCurve.getTotalLength() || 540); } catch (_) {}
    magCurve.setAttribute('stroke-dasharray', String(mLen));
    phCurve.setAttribute('stroke-dasharray', String(pLen));

    function setProgressB(p) {
      var cl = Math.max(0.12, Math.min(1, Number(p) || 0));
      var g = Math.min(1, cl / 0.82);
      magCurve.setAttribute('stroke-dashoffset', (mLen * (1 - g)).toFixed(1));
      phCurve.setAttribute('stroke-dashoffset', (pLen * (1 - g)).toFixed(1));
      var idx = Math.min(samples.length - 1, Math.max(0, Math.round(g * (samples.length - 1))));
      var sp = samples[idx] || samples[0];
      sweepMagLine.setAttribute('x1', sp.x.toFixed(1));
      sweepMagLine.setAttribute('x2', sp.x.toFixed(1));
      sweepPhLine.setAttribute('x1', sp.x.toFixed(1));
      sweepPhLine.setAttribute('x2', sp.x.toFixed(1));
      magDot.setAttribute('cx', sp.x.toFixed(1));
      magDot.setAttribute('cy', sp.yMag.toFixed(1));
      phDot.setAttribute('cx', sp.x.toFixed(1));
      phDot.setAttribute('cy', sp.yPh.toFixed(1));
      readoutTxt.textContent = 'ω=' + (sp.w >= 10 ? sp.w.toFixed(0) : sp.w.toFixed(1)) + ' · ' + sp.db.toFixed(1) + 'dB · ' + sp.ph.toFixed(0) + '°';
    }
    setProgressB(0.92);
    return { setProgress: setProgressB, update: setProgressB };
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

  global.PhysicsViz = {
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
