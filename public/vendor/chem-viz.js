/**
 * ChemViz v1.0 — Offline Chemistry, Molecular Structure & DNA Simulation Engine
 * 100% deterministic window.__seek(progress: 0..1) compatible — zero external deps.
 * Exposes window.ChemViz:
 *   - bohrAtom(target, opts)  : Bohr atomic model with concentric electron shells orbiting smoothly
 *   - molecule(target, opts)  : Exact-angle molecular structures (benzene, water, methane, ethanol, co2, or custom)
 *   - dnaHelix(target, opts)  : 2.5D rotating DNA double helix with A-T / G-C base pairs
 *   - reaction(target, opts)  : Chemical reaction equation + lab flask pH color transition & bubbles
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
      var bg = getComputedStyle(document.body).backgroundColor || '';
      var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) return 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]) < 128;
    } catch (_) {}
    return true;
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    return el;
  }

  var CPK_COLORS = {
    C: '#475569',
    H: '#38BDF8',
    O: '#EF4444',
    N: '#3B82F6',
    S: '#EAB308',
    P: '#F97316',
    Cl: '#10B981',
    Na: '#8B5CF6',
  };

  /**
   * 1. ChemViz.bohrAtom(target, opts)
   */
  function bohrAtom(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var symbol = opts.symbol || 'C';
    var name = opts.name || 'Carbon (Z = 6)';
    var shells = Array.isArray(opts.shells) && opts.shells.length ? opts.shells : [2, 4];

    var W = 520, H = 340;
    var cx = W / 2, cy = H / 2 + 8;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var orbitCol = dark ? 'rgba(56,189,248,0.34)' : 'rgba(2,132,199,0.35)';

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    var ttl = svgEl('text', {
      x: W / 2, y: 24, 'text-anchor': 'middle', fill: ink,
      'font-size': 14, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    ttl.textContent = name;
    svg.appendChild(ttl);

    // Nucleus
    svg.appendChild(svgEl('circle', {
      cx: cx, cy: cy, r: 28, fill: '#EF4444', 'fill-opacity': 0.22, stroke: '#EF4444', 'stroke-width': 2.6,
    }));
    var symTxt = svgEl('text', {
      x: cx, y: cy + 7, 'text-anchor': 'middle', fill: ink,
      'font-size': 20, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    symTxt.textContent = symbol;
    svg.appendChild(symTxt);

    var maxR = 128;
    var minR = 56;
    var stepR = shells.length > 1 ? (maxR - minR) / (shells.length - 1) : 0;
    var electrons = [];

    shells.forEach(function (cnt, sIdx) {
      var r = minR + sIdx * stepR;
      svg.appendChild(svgEl('circle', {
        cx: cx, cy: cy, r: r, fill: 'none', stroke: orbitCol, 'stroke-width': 1.6, 'stroke-dasharray': '5 4',
      }));
      var n = Math.max(1, Number(cnt) || 1);
      for (var i = 0; i < n; i++) {
        var dot = svgEl('circle', {
          r: 6.5, fill: '#38BDF8', stroke: dark ? '#0F172A' : '#FFFFFF', 'stroke-width': 1.8,
        });
        svg.appendChild(dot);
        electrons.push({
          r: r,
          baseAngle: (Math.PI * 2 * i) / n,
          speed: (sIdx % 2 === 0 ? 1 : -1) * (1.2 - sIdx * 0.2),
          el: dot,
        });
      }
    });

    var cfgTxt = svgEl('text', {
      x: W / 2, y: H - 14, 'text-anchor': 'middle', fill: muted,
      'font-size': 12, 'font-weight': 700, 'font-family': 'ui-monospace, monospace',
    });
    cfgTxt.textContent = 'Cấu hình lớp e⁻: [' + shells.join(', ') + ']';
    svg.appendChild(cfgTxt);

    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      electrons.forEach(function (e) {
        var a = e.baseAngle + prog * Math.PI * 2 * e.speed;
        e.el.setAttribute('cx', (cx + Math.cos(a) * e.r).toFixed(1));
        e.el.setAttribute('cy', (cy + Math.sin(a) * e.r).toFixed(1));
      });
    }

    setProgress(0.4);
    return { setProgress: setProgress };
  }

  /**
   * 2. ChemViz.molecule(target, opts)
   * Presets: 'benzene', 'water', 'methane', 'co2', 'ethanol' or custom atoms/bonds.
   */
  function molecule(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var preset = (opts.preset || 'benzene').toLowerCase();

    var W = 560, H = 340;
    var cx = W / 2, cy = H / 2 + 6;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var bondCol = dark ? '#94A3B8' : '#334155';

    var atoms = opts.atoms;
    var bonds = opts.bonds;
    var label = opts.name || opts.formula || '';

    if (!Array.isArray(atoms) || !atoms.length) {
      if (preset === 'water') {
        label = label || 'Phân tử Nước (H₂O · góc 104.5°)';
        atoms = [
          { id: 'O', el: 'O', x: cx, y: cy - 24 },
          { id: 'H1', el: 'H', x: cx - 86, y: cy + 44 },
          { id: 'H2', el: 'H', x: cx + 86, y: cy + 44 },
        ];
        bonds = [{ from: 'O', to: 'H1', order: 1 }, { from: 'O', to: 'H2', order: 1 }];
      } else if (preset === 'co2') {
        label = label || 'Carbon Dioxide (O=C=O · 180°)';
        atoms = [
          { id: 'O1', el: 'O', x: cx - 130, y: cy },
          { id: 'C', el: 'C', x: cx, y: cy },
          { id: 'O2', el: 'O', x: cx + 130, y: cy },
        ];
        bonds = [{ from: 'O1', to: 'C', order: 2 }, { from: 'C', to: 'O2', order: 2 }];
      } else if (preset === 'methane') {
        label = label || 'Methane (CH₄ · Tứ diện 109.5°)';
        atoms = [
          { id: 'C', el: 'C', x: cx, y: cy },
          { id: 'H1', el: 'H', x: cx, y: cy - 92 },
          { id: 'H2', el: 'H', x: cx + 92, y: cy + 36 },
          { id: 'H3', el: 'H', x: cx - 92, y: cy + 36 },
          { id: 'H4', el: 'H', x: cx, y: cy + 88 },
        ];
        bonds = [
          { from: 'C', to: 'H1', order: 1 },
          { from: 'C', to: 'H2', order: 1 },
          { from: 'C', to: 'H3', order: 1 },
          { from: 'C', to: 'H4', order: 1 },
        ];
      } else if (preset === 'ethanol') {
        label = label || 'Ethanol (CH₃–CH₂–OH · C₂H₅OH)';
        atoms = [
          { id: 'C1', el: 'C', x: cx - 102, y: cy + 6 },
          { id: 'C2', el: 'C', x: cx - 10, y: cy + 6 },
          { id: 'O', el: 'O', x: cx + 82, y: cy + 6 },
          { id: 'HO', el: 'H', x: cx + 150, y: cy - 32 },
          { id: 'H1', el: 'H', x: cx - 174, y: cy + 6 },
          { id: 'H2', el: 'H', x: cx - 102, y: cy - 66 },
          { id: 'H3', el: 'H', x: cx - 102, y: cy + 78 },
          { id: 'H4', el: 'H', x: cx - 10, y: cy - 66 },
          { id: 'H5', el: 'H', x: cx - 10, y: cy + 78 },
        ];
        bonds = [
          { from: 'C1', to: 'C2', order: 1 },
          { from: 'C2', to: 'O', order: 1 },
          { from: 'O', to: 'HO', order: 1 },
          { from: 'C1', to: 'H1', order: 1 },
          { from: 'C1', to: 'H2', order: 1 },
          { from: 'C1', to: 'H3', order: 1 },
          { from: 'C2', to: 'H4', order: 1 },
          { from: 'C2', to: 'H5', order: 1 },
        ];
      } else {
        // Default: exact 120° Benzene ring C6H6
        label = label || 'Vòng Benzen (C₆H₆ · Liên kết π liên hợp 120°)';
        atoms = [];
        bonds = [];
        var R = 74;
        var RH = 122;
        for (var i = 0; i < 6; i++) {
          var ang = (Math.PI / 3) * i - Math.PI / 2;
          atoms.push({ id: 'C' + i, el: 'C', x: cx + R * Math.cos(ang), y: cy + R * Math.sin(ang) });
          atoms.push({ id: 'H' + i, el: 'H', x: cx + RH * Math.cos(ang), y: cy + RH * Math.sin(ang) });
          bonds.push({ from: 'C' + i, to: 'C' + ((i + 1) % 6), order: i % 2 === 0 ? 2 : 1 });
          bonds.push({ from: 'C' + i, to: 'H' + i, order: 1 });
        }
      }
    }

    var atomById = {};
    atoms.forEach(function (a) { atomById[a.id] = a; });

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    var ttl = svgEl('text', {
      x: W / 2, y: 24, 'text-anchor': 'middle', fill: ink,
      'font-size': 13.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    ttl.textContent = label;
    svg.appendChild(ttl);

    var bondEls = [];
    (bonds || []).forEach(function (b) {
      var a1 = atomById[b.from], a2 = atomById[b.to];
      if (!a1 || !a2) return;
      var g = svgEl('g');
      var order = b.order || 1;
      var dx = a2.x - a1.x, dy = a2.y - a1.y;
      var len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len, ny = dx / len;
      if (order === 2) {
        g.appendChild(svgEl('line', { x1: a1.x + nx * 4, y1: a1.y + ny * 4, x2: a2.x + nx * 4, y2: a2.y + ny * 4, stroke: '#F59E0B', 'stroke-width': 2.6 }));
        g.appendChild(svgEl('line', { x1: a1.x - nx * 4, y1: a1.y - ny * 4, x2: a2.x - nx * 4, y2: a2.y - ny * 4, stroke: bondCol, 'stroke-width': 2.6 }));
      } else if (order === 3) {
        [-5, 0, 5].forEach(function (off) {
          g.appendChild(svgEl('line', { x1: a1.x + nx * off, y1: a1.y + ny * off, x2: a2.x + nx * off, y2: a2.y + ny * off, stroke: bondCol, 'stroke-width': 2.2 }));
        });
      } else {
        g.appendChild(svgEl('line', { x1: a1.x, y1: a1.y, x2: a2.x, y2: a2.y, stroke: bondCol, 'stroke-width': 2.8 }));
      }
      svg.appendChild(g);
      bondEls.push(g);
    });

    var atomEls = atoms.map(function (a) {
      var col = CPK_COLORS[a.el] || '#38BDF8';
      var r = a.el === 'H' ? 13 : 18;
      var g = svgEl('g');
      g.appendChild(svgEl('circle', {
        cx: a.x, cy: a.y, r: r, fill: dark ? '#0F172A' : '#FFFFFF', stroke: col, 'stroke-width': 2.8,
      }));
      var tx = svgEl('text', {
        x: a.x, y: a.y + 4.5, 'text-anchor': 'middle', fill: col === '#475569' && dark ? '#E2E8F0' : col,
        'font-size': a.el === 'H' ? 11 : 13, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      tx.textContent = a.el;
      g.appendChild(tx);
      svg.appendChild(g);
      return g;
    });

    if (opts.note) {
      var nt = svgEl('text', {
        x: W / 2, y: H - 14, 'text-anchor': 'middle', fill: muted,
        'font-size': 11.5, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      nt.textContent = opts.note;
      svg.appendChild(nt);
    }

    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      bondEls.forEach(function (g, i) {
        var thr = (i / Math.max(1, bondEls.length)) * 0.65;
        g.setAttribute('opacity', String(prog >= thr ? 1 : 0.15));
      });
      atomEls.forEach(function (g, i) {
        var thr = (i / Math.max(1, atomEls.length)) * 0.5;
        g.setAttribute('opacity', String(prog >= thr ? 1 : 0.25));
      });
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 3. ChemViz.dnaHelix(target, opts)
   * Rotating 2.5D DNA double helix with A-T & G-C complementary base pairs.
   */
  function dnaHelix(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var pairs = Array.isArray(opts.pairs) && opts.pairs.length
      ? opts.pairs
      : [['A', 'T'], ['G', 'C'], ['C', 'G'], ['T', 'A'], ['A', 'T'], ['G', 'C'], ['T', 'A'], ['C', 'G'], ['A', 'T'], ['G', 'C']];

    var W = 620, H = 310;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var baseColors = { A: '#10B981', T: '#F59E0B', G: '#38BDF8', C: '#F43F5E' };

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    var ttl = svgEl('text', {
      x: W / 2, y: 24, 'text-anchor': 'middle', fill: ink,
      'font-size': 14, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    ttl.textContent = opts.title || 'Cấu trúc Xoắn kép DNA (A–T · G–C)';
    svg.appendChild(ttl);

    var dynLayer = svgEl('g');
    svg.appendChild(dynLayer);

    // Legend
    var leg = svgEl('text', {
      x: W / 2, y: H - 14, 'text-anchor': 'middle', fill: dark ? '#CBD5E1' : '#334155',
      'font-size': 11.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    leg.textContent = '● A (Adenine) – ● T (Thymine)   |   ● G (Guanine) – ● C (Cytosine)';
    svg.appendChild(leg);

    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      dynLayer.innerHTML = '';
      var phase = prog * Math.PI * 2;
      var padX = 72;
      var spanX = W - padX * 2;
      var midY = H / 2 + 4;
      var ampY = 72;
      var n = pairs.length;

      var path1 = [], path2 = [];
      for (var s = 0; s <= 60; s++) {
        var u = s / 60;
        var x = padX + u * spanX;
        var ang = u * Math.PI * 2.2 + phase;
        var y1 = midY + Math.sin(ang) * ampY;
        var y2 = midY - Math.sin(ang) * ampY;
        path1.push((s === 0 ? 'M ' : 'L ') + x.toFixed(1) + ' ' + y1.toFixed(1));
        path2.push((s === 0 ? 'M ' : 'L ') + x.toFixed(1) + ' ' + y2.toFixed(1));
      }

      // Draw rungs first
      for (var i = 0; i < n; i++) {
        var u2 = (i + 0.5) / n;
        var rx = padX + u2 * spanX;
        var ang2 = u2 * Math.PI * 2.2 + phase;
        var ry1 = midY + Math.sin(ang2) * ampY;
        var ry2 = midY - Math.sin(ang2) * ampY;
        var zDepth = Math.cos(ang2);
        var b1 = pairs[i][0] || 'A', b2 = pairs[i][1] || 'T';
        var op = 0.45 + 0.55 * Math.abs(Math.sin(ang2));

        dynLayer.appendChild(svgEl('line', {
          x1: rx, y1: ry1, x2: rx, y2: midY,
          stroke: baseColors[b1] || '#10B981', 'stroke-width': 4, opacity: op.toFixed(2),
        }));
        dynLayer.appendChild(svgEl('line', {
          x1: rx, y1: midY, x2: rx, y2: ry2,
          stroke: baseColors[b2] || '#F59E0B', 'stroke-width': 4, opacity: op.toFixed(2),
        }));
        if (Math.abs(ry1 - ry2) > 42) {
          var lb1 = svgEl('text', {
            x: rx, y: ry1 + (ry1 < midY ? -10 : 18), 'text-anchor': 'middle',
            fill: baseColors[b1] || ink, 'font-size': 11, 'font-weight': 900,
            'font-family': 'ui-monospace, monospace', opacity: (zDepth > -0.6 ? 0.95 : 0.45),
          });
          lb1.textContent = b1;
          dynLayer.appendChild(lb1);
        }
      }

      // Backbones on top
      dynLayer.appendChild(svgEl('path', { d: path1.join(' '), fill: 'none', stroke: '#38BDF8', 'stroke-width': 5, 'stroke-linecap': 'round' }));
      dynLayer.appendChild(svgEl('path', { d: path2.join(' '), fill: 'none', stroke: '#A78BFA', 'stroke-width': 5, 'stroke-linecap': 'round' }));
    }

    setProgress(0.35);
    return { setProgress: setProgress };
  }

  /**
   * 4. ChemViz.reaction(target, opts)
   * Balanced chemical reaction + animated lab flask changing color with bubbles.
   */
  function reaction(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var eq = opts.equation || (opts.reactants && opts.products ? (String(opts.reactants) + '  →  ' + String(opts.products)) : 'HCl + NaOH  →  NaCl + H₂O');
    var startCol = opts.startColor || '#EF4444';
    var endCol = opts.endColor || '#10B981';

    var W = 560, H = 320;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    var eqEl = svgEl('text', {
      x: W / 2, y: 40, 'text-anchor': 'middle', fill: ink,
      'font-size': 18, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    eqEl.textContent = eq;
    svg.appendChild(eqEl);

    // Erlenmeyer flask outline
    var fx = W / 2;
    var liquid = svgEl('polygon', {
      points: (fx - 54) + ',185 ' + (fx + 54) + ',185 ' + (fx + 82) + ',264 ' + (fx - 82) + ',264',
      fill: startCol, 'fill-opacity': 0.55,
    });
    svg.appendChild(liquid);

    svg.appendChild(svgEl('path', {
      d: 'M ' + (fx - 26) + ' 88 L ' + (fx - 26) + ' 136 L ' + (fx - 86) + ' 266 Q ' + (fx - 90) + ' 274 ' + (fx - 78) + ' 274 L ' + (fx + 78) + ' 274 Q ' + (fx + 90) + ' 274 ' + (fx + 86) + ' 266 L ' + (fx + 26) + ' 136 L ' + (fx + 26) + ' 88',
      fill: 'none', stroke: dark ? '#CBD5E1' : '#334155', 'stroke-width': 3.5, 'stroke-linejoin': 'round',
    }));

    var bubbles = [];
    for (var i = 0; i < 6; i++) {
      var b = svgEl('circle', {
        cx: fx - 40 + i * 16, cy: 245, r: 4 + (i % 3),
        fill: '#FFFFFF', opacity: 0.65,
      });
      svg.appendChild(b);
      bubbles.push(b);
    }

    var stTxt = svgEl('text', {
      x: W / 2, y: H - 16, 'text-anchor': 'middle', fill: muted,
      'font-size': 12.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    svg.appendChild(stTxt);
    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      liquid.setAttribute('fill', prog > 0.52 ? endCol : startCol);
      liquid.setAttribute('fill-opacity', (0.45 + 0.35 * prog).toFixed(2));
      bubbles.forEach(function (b, idx) {
        var frac = (prog * 1.8 + idx * 0.17) % 1;
        b.setAttribute('cy', (258 - frac * 80).toFixed(1));
        b.setAttribute('opacity', (Math.sin(frac * Math.PI) * 0.75).toFixed(2));
      });
      stTxt.textContent = prog > 0.52
        ? (opts.afterLabel || 'Phản ứng hoàn tất — Dung dịch đạt trạng thái cân bằng')
        : (opts.beforeLabel || 'Đang xảy ra phản ứng hóa học...');
    }

    setProgress(0.75);
    return { setProgress: setProgress };
  }

  global.ChemViz = {
    bohrAtom: bohrAtom,
    molecule: molecule,
    dnaHelix: dnaHelix,
    reaction: reaction,
  };
})(typeof window !== 'undefined' ? window : globalThis);
