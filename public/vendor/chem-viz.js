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

  var CPK_LIGHT_TEXT = {
    C: '#1E293B',
    H: '#0369A1',
    O: '#B91C1C',
    N: '#1D4ED8',
    S: '#A16207',
    P: '#C2410C',
    Cl: '#047857',
    Na: '#6D28D9',
  };

  // The SVG must be attached for the browser to measure the font used in the lesson.
  function fitCaption(text, width) {
    if (!text || text.getComputedTextLength() <= width - 20) return 0;
    var words = text.textContent.trim().split(/\s+/);
    var lines = [];
    var current = '';
    words.forEach(function (word) {
      var candidate = current ? current + ' ' + word : word;
      text.textContent = candidate;
      if (current && text.getComputedTextLength() > width - 20) {
        lines.push(current);
        current = word;
      } else current = candidate;
    });
    lines.push(current);
    text.textContent = '';
    lines.forEach(function (line, i) {
      var span = svgEl('tspan', {x: width / 2, dy: i ? 18 : 0});
      span.textContent = line;
      text.appendChild(span);
      if (span.getComputedTextLength() > width - 20) {
        span.setAttribute('textLength', width - 20);
        span.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    });
    return (lines.length - 1) * 18;
  }

  function fitChemLabels(svg, title, note, width, height) {
    var titleExtra = fitCaption(title, width);
    var noteExtra = fitCaption(note, width);
    if (titleExtra) {
      var drawing = svgEl('g', {transform: 'translate(0 ' + titleExtra + ')'});
      Array.from(svg.children).forEach(function (el) { if (el !== title) drawing.appendChild(el); });
      svg.appendChild(drawing);
    }
    if (titleExtra || noteExtra) svg.setAttribute('viewBox', '0 0 ' + width + ' ' + (height + titleExtra + noteExtra));
  }

  // Ground-state shell populations (neutral and first cation), Z = 1…92.
  // Derived from https://math.nist.gov/DFTdata/atomdata/configuration.html
  var groundStates = [
    ['H', [1], []],
    ['He', [2], [1]],
    ['Li', [2, 1], [2]],
    ['Be', [2, 2], [2, 1]],
    ['B', [2, 3], [2, 2]],
    ['C', [2, 4], [2, 3]],
    ['N', [2, 5], [2, 4]],
    ['O', [2, 6], [2, 5]],
    ['F', [2, 7], [2, 6]],
    ['Ne', [2, 8], [2, 7]],
    ['Na', [2, 8, 1], [2, 8]],
    ['Mg', [2, 8, 2], [2, 8, 1]],
    ['Al', [2, 8, 3], [2, 8, 2]],
    ['Si', [2, 8, 4], [2, 8, 3]],
    ['P', [2, 8, 5], [2, 8, 4]],
    ['S', [2, 8, 6], [2, 8, 5]],
    ['Cl', [2, 8, 7], [2, 8, 6]],
    ['Ar', [2, 8, 8], [2, 8, 7]],
    ['K', [2, 8, 8, 1], [2, 8, 8]],
    ['Ca', [2, 8, 8, 2], [2, 8, 8, 1]],
    ['Sc', [2, 8, 9, 2], [2, 8, 9, 1]],
    ['Ti', [2, 8, 10, 2], [2, 8, 10, 1]],
    ['V', [2, 8, 11, 2], [2, 8, 12]],
    ['Cr', [2, 8, 13, 1], [2, 8, 13]],
    ['Mn', [2, 8, 13, 2], [2, 8, 13, 1]],
    ['Fe', [2, 8, 14, 2], [2, 8, 14, 1]],
    ['Co', [2, 8, 15, 2], [2, 8, 16]],
    ['Ni', [2, 8, 16, 2], [2, 8, 17]],
    ['Cu', [2, 8, 18, 1], [2, 8, 18]],
    ['Zn', [2, 8, 18, 2], [2, 8, 18, 1]],
    ['Ga', [2, 8, 18, 3], [2, 8, 18, 2]],
    ['Ge', [2, 8, 18, 4], [2, 8, 18, 3]],
    ['As', [2, 8, 18, 5], [2, 8, 18, 4]],
    ['Se', [2, 8, 18, 6], [2, 8, 18, 5]],
    ['Br', [2, 8, 18, 7], [2, 8, 18, 6]],
    ['Kr', [2, 8, 18, 8], [2, 8, 18, 7]],
    ['Rb', [2, 8, 18, 8, 1], [2, 8, 18, 8]],
    ['Sr', [2, 8, 18, 8, 2], [2, 8, 18, 8, 1]],
    ['Y', [2, 8, 18, 9, 2], [2, 8, 18, 8, 2]],
    ['Zr', [2, 8, 18, 10, 2], [2, 8, 18, 10, 1]],
    ['Nb', [2, 8, 18, 12, 1], [2, 8, 18, 12]],
    ['Mo', [2, 8, 18, 13, 1], [2, 8, 18, 13]],
    ['Tc', [2, 8, 18, 13, 2], [2, 8, 18, 13, 1]],
    ['Ru', [2, 8, 18, 15, 1], [2, 8, 18, 15]],
    ['Rh', [2, 8, 18, 16, 1], [2, 8, 18, 16]],
    ['Pd', [2, 8, 18, 18], [2, 8, 18, 17]],
    ['Ag', [2, 8, 18, 18, 1], [2, 8, 18, 18]],
    ['Cd', [2, 8, 18, 18, 2], [2, 8, 18, 18, 1]],
    ['In', [2, 8, 18, 18, 3], [2, 8, 18, 18, 2]],
    ['Sn', [2, 8, 18, 18, 4], [2, 8, 18, 18, 3]],
    ['Sb', [2, 8, 18, 18, 5], [2, 8, 18, 18, 4]],
    ['Te', [2, 8, 18, 18, 6], [2, 8, 18, 18, 5]],
    ['I', [2, 8, 18, 18, 7], [2, 8, 18, 18, 6]],
    ['Xe', [2, 8, 18, 18, 8], [2, 8, 18, 18, 7]],
    ['Cs', [2, 8, 18, 18, 8, 1], [2, 8, 18, 18, 8]],
    ['Ba', [2, 8, 18, 18, 8, 2], [2, 8, 18, 18, 8, 1]],
    ['La', [2, 8, 18, 18, 9, 2], [2, 8, 18, 18, 10]],
    ['Ce', [2, 8, 18, 19, 9, 2], [2, 8, 18, 19, 10]],
    ['Pr', [2, 8, 18, 21, 8, 2], [2, 8, 18, 21, 8, 1]],
    ['Nd', [2, 8, 18, 22, 8, 2], [2, 8, 18, 22, 8, 1]],
    ['Pm', [2, 8, 18, 23, 8, 2], [2, 8, 18, 23, 8, 1]],
    ['Sm', [2, 8, 18, 24, 8, 2], [2, 8, 18, 24, 8, 1]],
    ['Eu', [2, 8, 18, 25, 8, 2], [2, 8, 18, 25, 8, 1]],
    ['Gd', [2, 8, 18, 25, 9, 2], [2, 8, 18, 25, 9, 1]],
    ['Tb', [2, 8, 18, 27, 8, 2], [2, 8, 18, 27, 8, 1]],
    ['Dy', [2, 8, 18, 28, 8, 2], [2, 8, 18, 28, 8, 1]],
    ['Ho', [2, 8, 18, 29, 8, 2], [2, 8, 18, 29, 8, 1]],
    ['Er', [2, 8, 18, 30, 8, 2], [2, 8, 18, 30, 8, 1]],
    ['Tm', [2, 8, 18, 31, 8, 2], [2, 8, 18, 31, 8, 1]],
    ['Yb', [2, 8, 18, 32, 8, 2], [2, 8, 18, 32, 8, 1]],
    ['Lu', [2, 8, 18, 32, 9, 2], [2, 8, 18, 32, 8, 2]],
    ['Hf', [2, 8, 18, 32, 10, 2], [2, 8, 18, 32, 9, 2]],
    ['Ta', [2, 8, 18, 32, 11, 2], [2, 8, 18, 32, 11, 1]],
    ['W', [2, 8, 18, 32, 12, 2], [2, 8, 18, 32, 12, 1]],
    ['Re', [2, 8, 18, 32, 13, 2], [2, 8, 18, 32, 13, 1]],
    ['Os', [2, 8, 18, 32, 14, 2], [2, 8, 18, 32, 14, 1]],
    ['Ir', [2, 8, 18, 32, 15, 2], [2, 8, 18, 32, 15, 1]],
    ['Pt', [2, 8, 18, 32, 17, 1], [2, 8, 18, 32, 17]],
    ['Au', [2, 8, 18, 32, 18, 1], [2, 8, 18, 32, 18]],
    ['Hg', [2, 8, 18, 32, 18, 2], [2, 8, 18, 32, 18, 1]],
    ['Tl', [2, 8, 18, 32, 18, 3], [2, 8, 18, 32, 18, 2]],
    ['Pb', [2, 8, 18, 32, 18, 4], [2, 8, 18, 32, 18, 3]],
    ['Bi', [2, 8, 18, 32, 18, 5], [2, 8, 18, 32, 18, 4]],
    ['Po', [2, 8, 18, 32, 18, 6], [2, 8, 18, 32, 18, 5]],
    ['At', [2, 8, 18, 32, 18, 7], [2, 8, 18, 32, 18, 6]],
    ['Rn', [2, 8, 18, 32, 18, 8], [2, 8, 18, 32, 18, 7]],
    ['Fr', [2, 8, 18, 32, 18, 8, 1], [2, 8, 18, 32, 18, 8]],
    ['Ra', [2, 8, 18, 32, 18, 8, 2], [2, 8, 18, 32, 18, 8, 1]],
    ['Ac', [2, 8, 18, 32, 18, 9, 2], [2, 8, 18, 32, 18, 8, 2]],
    ['Th', [2, 8, 18, 32, 18, 10, 2], [2, 8, 18, 32, 18, 10, 1]],
    ['Pa', [2, 8, 18, 32, 20, 9, 2], [2, 8, 18, 32, 20, 8, 2]],
    ['U', [2, 8, 18, 32, 21, 9, 2], [2, 8, 18, 32, 21, 8, 2]]
  ];
  var elementSymbols = groundStates.map(function (row) { return row[0]; }).concat(
    'Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' '),
  );

  function readAtom(opts) {
    var label = String(opts.name || opts.title || '').trim();
    var taggedZ = /\bZ\s*=\s*(\d+)\b/i.exec(label);
    var zOption = opts.atomicNumber === undefined ? opts.Z : opts.atomicNumber;
    var z = zOption === undefined ? (taggedZ ? Number(taggedZ[1]) : undefined) : zOption;
    var raw = String(opts.symbol === undefined ? (elementSymbols[z - 1] || '') : opts.symbol).trim();
    var superscripts = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻';
    var normalized = raw.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, function (c) {
      return '0123456789+-'[superscripts.indexOf(c)];
    });
    var id = /^([A-Z][a-z]?)(?:(\d*)([+-]))?$/.exec(normalized);
    var atomicNumber = id ? elementSymbols.indexOf(id[1]) + 1 : 0;
    if (!atomicNumber || (z !== undefined && z !== atomicNumber) || (taggedZ && Number(taggedZ[1]) !== atomicNumber)) {
      throw new RangeError('ChemViz.bohrAtom: cần ký hiệu nguyên tố và số Z nhất quán.');
    }
    var symbolCharge = id[3] ? Number(id[2] || 1) * (id[3] === '+' ? 1 : -1) : undefined;
    var charge = opts.charge === undefined ? (symbolCharge || 0) : opts.charge;
    if (!Number.isSafeInteger(charge) || charge > atomicNumber || (symbolCharge !== undefined && symbolCharge !== charge)) {
      throw new RangeError('ChemViz.bohrAtom: điện tích không phù hợp với ký hiệu ion.');
    }
    var ref = groundStates[atomicNumber - 1];
    var known = ref && (charge === 0 || charge === 1) ? ref[charge + 1] : undefined;
    var excited = opts.state === 'excited';
    var shells = opts.shells === undefined && !excited ? known : opts.shells;
    if (!Array.isArray(shells) || shells.length > 7) {
      throw new RangeError('ChemViz.bohrAtom: cần số electron từng lớp từ học liệu (tối đa 7 lớp).');
    }
    var count = 0;
    for (var i = 0; i < shells.length; i++) {
      var n = i + 1;
      if (!Number.isSafeInteger(shells[i]) || shells[i] < 0 || shells[i] > 2 * n * n) {
        throw new RangeError('ChemViz.bohrAtom: số electron không hợp lệ ở lớp ' + n + '.');
      }
      count += shells[i];
      if (known && !excited && shells[i] !== (known[i] || 0)) {
        throw new RangeError('ChemViz.bohrAtom: số electron từng lớp khác cấu hình cơ bản NIST. Kiểm tra học liệu hoặc khai báo trạng thái kích thích.');
      }
    }
    if (count !== atomicNumber - charge) throw new RangeError('ChemViz.bohrAtom: tổng electron phải bằng Z trừ điện tích.');
    var chargeText = charge === 0 ? '' : (Math.abs(charge) === 1 ? '' : Math.abs(charge)) + (charge > 0 ? '+' : '−');
    return {symbol: id[1], chargeText: chargeText, name: label || id[1] + chargeText,
      z: atomicNumber, shells: shells, count: count, state: excited ? 'Kích thích' : known ? 'Cơ bản' : 'Theo học liệu'};
  }

  /**
   * 1. ChemViz.bohrAtom(target, opts)
   */
  function bohrAtom(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var atom = readAtom(opts);
    var shells = atom.shells;
    var bounds = host.getBoundingClientRect();
    var portrait = bounds.height > bounds.width * 1.2 && bounds.width > 0;
    var W = portrait ? 360 : 520, H = portrait ? 540 : 380;
    var cx = W / 2, cy = H / 2;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var orbitCol = dark ? 'rgba(56,189,248,0.34)' : 'rgba(2,132,199,0.35)';

    host.innerHTML = '';
    var svg = svgEl('svg', { 'data-chem-model':'bohr', viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    var ttl = svgEl('text', {
      x: W / 2, y: 24, 'text-anchor': 'middle', fill: ink,
      'font-size': 14, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    ttl.textContent = atom.name;
    svg.appendChild(ttl);

    // Nucleus
    svg.appendChild(svgEl('circle', {
      cx: cx, cy: cy, r: 28, fill: '#EF4444', 'fill-opacity': 0.22, stroke: '#EF4444', 'stroke-width': 2.6,
    }));
    var symTxt = svgEl('text', {
      'data-nucleus-label': '',
      x: cx, y: cy + 7, 'text-anchor': 'middle', fill: ink,
      'font-size': 20, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    symTxt.textContent = atom.symbol + atom.chargeText;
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
      var n = cnt;
      for (var i = 0; i < n; i++) {
        var dot = svgEl('circle', {
          r: Math.min(6.5, shells.length > 1 ? stepR * 0.4 : 6.5), fill: '#38BDF8', stroke: dark ? '#0F172A' : '#FFFFFF', 'stroke-width': 1.8,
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
      x: W / 2, y: H - 32, 'text-anchor': 'middle', fill: muted,
      'font-size': 12, 'font-weight': 700, 'font-family': 'ui-monospace, monospace',
    });
    cfgTxt.textContent = atom.state + ' · Số e⁻ từng lớp [' + shells.join(', ') + ']';
    svg.appendChild(cfgTxt);
    var legend = cfgTxt.cloneNode(false);
    legend.setAttribute('y', H - 12);
    legend.textContent = 'Z = ' + atom.z + ' · ' + atom.count + ' e⁻ · Quỹ đạo minh họa';
    svg.appendChild(legend);

    host.appendChild(svg);
    fitChemLabels(svg, ttl, null, W, H);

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
    var formulas = {water:'H2O', methane:'CH4', co2:'CO2', ethanol:'C2H6O', benzene:'C6H6'};
    var aliases = {h2o:'water', ch4:'methane', c6h6:'benzene', c2h6o:'ethanol', c2h5oh:'ethanol'};
    function presetKey(value) {
      var key = String(value || '').trim().toLowerCase().replace(/[₀-₉]/g, function (n) {
        return '₀₁₂₃₄₅₆₇₈₉'.indexOf(n);
      });
      return Object.prototype.hasOwnProperty.call(aliases, key) ? aliases[key] : key;
    }
    var preset = presetKey(opts.preset || opts.formula || opts.name);
    if (opts.preset && opts.formula && Object.prototype.hasOwnProperty.call(formulas, presetKey(opts.formula)) &&
        presetKey(opts.formula) !== preset) throw new RangeError('ChemViz.molecule: công thức khác với mẫu phân tử.');

    var sceneBounds = host.getBoundingClientRect();
    var portrait = sceneBounds.width > 0 && sceneBounds.height > sceneBounds.width * 1.2;
    var W = portrait && opts.atoms === undefined ? 400 : 560, H = portrait && opts.atoms === undefined ? 480 : 340;
    var cx = W / 2, cy = H / 2 + 6;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var bondCol = dark ? '#94A3B8' : '#334155';

    var atoms = opts.atoms;
    var bonds = opts.bonds;
    var label = opts.title || opts.name || opts.formula || '';

    if (atoms === undefined) {
      if (!Object.prototype.hasOwnProperty.call(formulas, preset) || opts.bonds !== undefined) {
        throw new RangeError('ChemViz.molecule: cần một mẫu phân tử đã biết hoặc danh sách nguyên tử và liên kết.');
      }
      if (preset === 'water') {
        label = label || 'Phân tử Nước (H₂O · góc 104.5°)';
        var halfAngle = 104.5 * Math.PI / 360;
        var waterDx = 110 * Math.sin(halfAngle), waterDy = 110 * Math.cos(halfAngle);
        atoms = [
          { id: 'O', el: 'O', x: cx, y: cy - 24 },
          { id: 'H1', el: 'H', x: cx - waterDx, y: cy - 24 + waterDy },
          { id: 'H2', el: 'H', x: cx + waterDx, y: cy - 24 + waterDy },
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
        label = label || 'Methane (CH₄ · tứ diện 109,5°)';
        // Four directions of a regular tetrahedron, rotated before orthographic projection.
        var tilt = Math.PI / 9, yaw = Math.PI / 8;
        atoms = [{id:'C', el:'C', x:cx, y:cy}];
        bonds = [];
        [[1,1,1], [1,-1,-1], [-1,1,-1], [-1,-1,1]].forEach(function (v,i) {
          var px = v[0] * Math.cos(yaw) + v[2] * Math.sin(yaw);
          var pz = v[2] * Math.cos(yaw) - v[0] * Math.sin(yaw);
          var py = v[1] * Math.cos(tilt) - pz * Math.sin(tilt);
          var depth = v[1] * Math.sin(tilt) + pz * Math.cos(tilt);
          var id = 'H' + (i + 1);
          atoms.push({id:id, el:'H', x:cx + 79*px, y:cy - 79*py});
          bonds.push({from:'C', to:id, order:1, depth:depth});
        });
        var byDepth = bonds.slice().sort(function (a,b) { return a.depth - b.depth; });
        byDepth[0].stereo = 'away';
        byDepth[3].stereo = 'toward';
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

    if (!Array.isArray(atoms) || !atoms.length || (bonds !== undefined && !Array.isArray(bonds))) {
      throw new RangeError('ChemViz.molecule: danh sách nguyên tử hoặc liên kết không hợp lệ.');
    }
    var atomById = new Map();
    var composition = new Map();
    atoms.forEach(function (a) {
      if (!a || a.id == null || String(a.id).trim() === '' || atomById.has(String(a.id)) ||
          !elementSymbols.includes(a.el) || !Number.isFinite(a.x) || !Number.isFinite(a.y)) {
        throw new RangeError('ChemViz.molecule: kiểm tra mã, ký hiệu và tọa độ của nguyên tử.');
      }
      atomById.set(String(a.id), a);
      composition.set(a.el, (composition.get(a.el) || 0) + 1);
    });
    if (opts.formula) {
      var formula = String(opts.formula).replace(/[₀-₉]/g, function (digit) { return '₀₁₂₃₄₅₆₇₈₉'.indexOf(digit); });
      if (/^(?:[A-Z][a-z]?\d*)+$/.test(formula)) {
        var counts = new Map();
        for (var match of formula.matchAll(/([A-Z][a-z]?)(\d*)/g)) {
          counts.set(match[1], (counts.get(match[1]) || 0) + Number(match[2] || 1));
        }
        if (counts.size !== composition.size || Array.from(counts).some(function (entry) { return composition.get(entry[0]) !== entry[1]; })) {
          throw new RangeError('ChemViz.molecule: số nguyên tử trong hình khác công thức.');
        }
      }
    }
    (bonds || []).forEach(function (b) {
      if (!b || !atomById.has(String(b.from)) || !atomById.has(String(b.to)) ||
          String(b.from) === String(b.to) || ![1,2,3].includes(b.order === undefined ? 1 : b.order)) {
        throw new RangeError('ChemViz.molecule: đầu mút hoặc bậc liên kết không hợp lệ.');
      }
    });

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
      var a1 = atomById.get(String(b.from)), a2 = atomById.get(String(b.to));
      var g = svgEl('g');
      var order = b.order || 1;
      var dx = a2.x - a1.x, dy = a2.y - a1.y;
      var len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len, ny = dx / len;
      if (b.stereo === 'toward') {
        g.appendChild(svgEl('polygon', {points: a1.x+','+a1.y+' '+(a2.x+nx*7)+','+(a2.y+ny*7)+' '+(a2.x-nx*7)+','+(a2.y-ny*7), fill:bondCol}));
      } else if (b.stereo === 'away') {
        for (var k = 1; k <= 12; k++) {
          var t = k / 13, mx = a1.x + dx*t, my = a1.y + dy*t;
          g.appendChild(svgEl('line', {x1:mx-nx*7*t, y1:my-ny*7*t, x2:mx+nx*7*t, y2:my+ny*7*t, stroke:bondCol, 'stroke-width':2}));
        }
      } else if (order === 2) {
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
      var txFill = dark
        ? (col === '#475569' ? '#E2E8F0' : col)
        : (CPK_LIGHT_TEXT[a.el] || '#0369A1');
      var tx = svgEl('text', {
        x: a.x, y: a.y + 4.5, 'text-anchor': 'middle', fill: txFill,
        'font-size': a.el === 'H' ? 11 : 13, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      tx.textContent = a.el;
      g.appendChild(tx);
      svg.appendChild(g);
      return g;
    });

    var note = opts.note || '';
    if (preset === 'methane' && opts.atoms === undefined) {
      note = 'Hình chiếu 2D · Góc H–C–H trong không gian ≈ 109,5°' + (note ? ' · ' + note : '');
    }
    if (note) {
      var nt = svgEl('text', {
        x: W / 2, y: H - 14, 'text-anchor': 'middle', fill: muted,
        'font-size': 11.5, 'font-weight': 700, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      nt.textContent = note;
      svg.appendChild(nt);
    }

    host.appendChild(svg);
    fitChemLabels(svg, ttl, nt, W, H);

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
    var defaultPairs = [['A', 'T'], ['G', 'C'], ['C', 'G'], ['T', 'A'], ['A', 'T'], ['G', 'C'], ['T', 'A'], ['C', 'G'], ['A', 'T'], ['G', 'C']];
    var COMP_MAP = { A: 'T', T: 'A', U: 'A', G: 'C', C: 'G', X: 'G' };
    function normBase(ch, fb) {
      var u = String(ch || '').trim().toUpperCase();
      if (u === 'X') u = 'C';
      return (u === 'A' || u === 'T' || u === 'G' || u === 'C' || u === 'U') ? u : fb;
    }
    var pairs;
    if (Array.isArray(opts.pairs) && opts.pairs.length) {
      pairs = opts.pairs.map(function (item) {
        if (Array.isArray(item)) {
          var bLeft = normBase(item[0], 'A');
          return [bLeft, normBase(item[1], COMP_MAP[bLeft] || 'T')];
        }
        if (typeof item === 'string') {
          var letters = item.toUpperCase().replace(/X/g, 'C').match(/[ATGCU]/g) || [];
          var s1 = letters[0] || 'A';
          return [s1, letters[1] || COMP_MAP[s1] || 'T'];
        }
        if (item && typeof item === 'object') {
          var o1 = normBase(item.left || item.a || item.b1 || item.from || item.base1, 'A');
          var o2 = normBase(item.right || item.b || item.b2 || item.to || item.base2, COMP_MAP[o1] || 'T');
          return [o1, o2];
        }
        return ['A', 'T'];
      });
    } else if (typeof opts.sequence === 'string' && /[ATGCU]/i.test(opts.sequence)) {
      var seq = opts.sequence.toUpperCase().replace(/X/g, 'C').match(/[ATGCU]/g) || [];
      pairs = seq.slice(0, 14).map(function (b) { return [b, COMP_MAP[b] || 'T']; });
    } else if (typeof opts.pairs === 'number' && Number.isFinite(opts.pairs) && opts.pairs >= 2) {
      var cnt = Math.min(14, Math.max(4, Math.round(opts.pairs)));
      pairs = [];
      for (var pi = 0; pi < cnt; pi++) pairs.push(defaultPairs[pi % defaultPairs.length]);
    } else {
      pairs = defaultPairs;
    }

    var W = 620, H = 310;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var baseColors = { A: '#10B981', T: '#F59E0B', U: '#F59E0B', G: '#38BDF8', C: '#F43F5E' };
    var baseTextColors = dark
      ? baseColors
      : { A: '#047857', T: '#B45309', U: '#B45309', G: '#0369A1', C: '#BE123C' };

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
            fill: baseTextColors[b1] || ink, 'font-size': 11, 'font-weight': 900,
            'font-family': 'ui-monospace, monospace', opacity: (zDepth > -0.6 ? 0.95 : 0.72),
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

  function withChemCtrlAliases(fn) {
    return function () {
      var res = fn.apply(this, arguments);
      if (res && typeof res.setProgress === 'function') {
        var sp = res.setProgress;
        res.update = sp;
        res.animate = function (arg) {
          if (arg && typeof arg === 'object' && typeof arg.to === 'function') {
            var proxy = { p: 0 };
            arg.to(proxy, { p: 1, duration: 0.78, ease: 'none', onUpdate: function () { sp(proxy.p); } }, 0);
            return arg;
          }
          return sp(arg);
        };
      }
      return res;
    };
  }

  global.ChemViz = {
    bohrAtom: withChemCtrlAliases(bohrAtom),
    molecule: withChemCtrlAliases(molecule),
    dnaHelix: withChemCtrlAliases(dnaHelix),
    reaction: withChemCtrlAliases(reaction),
  };
})(typeof window !== 'undefined' ? window : globalThis);
