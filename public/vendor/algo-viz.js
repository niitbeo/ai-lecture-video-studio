/**
 * AlgoViz v1.0 — Offline Computer Science, Algorithm & AI Simulation Engine
 * 100% deterministic window.__seek(progress: 0..1) compatible — zero external deps.
 * Exposes window.AlgoViz:
 *   - codeStepper(target, opts)  : macOS IDE code window + live highlighted line + Watch Variables
 *   - neuralNet(target, opts)    : Multi-layer neural network with forward/backprop glowing signal pulses
 *   - arraySort(target, opts)    : Animated sorting bar/cell array (auto-generates steps if omitted)
 *   - treeGraph(target, opts)    : Auto-laid-out binary tree / DAG with BFS/DFS/Dijkstra traversal highlight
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

  // The player scales its portrait iframe down to the physical phone viewport.
  function applyReplayTypography(panel) {
    panel.classList.add('av-replay-panel');
    if (document.querySelector('style[data-av-replay-type]')) return;
    var sheet = document.createElement('style');
    sheet.setAttribute('data-av-replay-type','');
    sheet.textContent = '@media(max-aspect-ratio:1/1){.av-replay-panel{' +
      '--av-replay-font:clamp(15px,4.7vw,48px);--av-replay-label:clamp(13px,4vw,41px)}}';
    document.head.appendChild(sheet);
  }

  function detectDark(explicit) {
    if (typeof explicit === 'boolean') return explicit;
    try {
      var bg = getComputedStyle(document.body).backgroundColor || '';
      var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) {
        var lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
        return lum < 128;
      }
    } catch (_) {}
    return true;
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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

  function highlightCodeLine(line, dark, python) {
    // Tokenize the source before escaping it. A comment marker in a quoted
    // string is literal, and Python's // is integer division.
    var tokens = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|COMMENT|\b(?:def|class|for|in|while|if|elif|else|return|import|from|as|and|or|not|const|let|var|function|async|await|fn|mut|pub|match|true|false|True|False|None|null|range|len|set|dict|list)\b|\b[a-zA-Z_][\w]*(?=\s*\()|\b\d+(?:\.\d+)?\b/g;
    var re = new RegExp(tokens.source.replace('COMMENT', python ? '#.*' : '//.*'), 'g');
    var result = '', end = 0, match;
    while ((match = re.exec(line))) {
      var token = match[0];
      var comment = python ? token[0] === '#' : token.startsWith('//');
      var color = comment ? (dark ? '#94A3B8' : '#475569')
        : /^["'`]/.test(token) ? (dark ? '#34D399' : '#047857')
        : /^\d/.test(token) ? (dark ? '#FBBF24' : '#92400E')
        : /^\s*\(/.test(line.slice(re.lastIndex)) ? (dark ? '#38BDF8' : '#0369A1')
        : (dark ? '#C084FC' : '#7C3AED');
      result += escHtml(line.slice(end, match.index)) + '<span style="color:' + color +
        (comment ? ';font-style:italic' : '') + '">' + escHtml(token) + '</span>';
      end = re.lastIndex;
    }
    return result + escHtml(line.slice(end));
  }

  function traceValue(value, python) {
    if (value === null) return python ? 'None' : 'null';
    if (python && typeof value === 'boolean') return value ? 'True' : 'False';
    if (Array.isArray(value)) return '[' + value.map(function (x) { return traceValue(x, python); }).join(', ') + ']';
    if (value && typeof value === 'object') return '{' + Object.keys(value).map(function (k) {
      return JSON.stringify(k) + ': ' + traceValue(value[k], python);
    }).join(', ') + '}';
    return typeof value === 'string' ? JSON.stringify(value) : String(value);
  }

  /**
   * 1. AlgoViz.codeStepper(target, opts)
   * Renders a macOS IDE window with syntax highlighting, active execution pointer, and live watch variables.
   */
  function codeStepper(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, highlight: function () {}, setStep: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var title = opts.title || 'algorithm.py';
    var prevSib = host.previousElementSibling;
    var hasOuterChrome = Boolean(
      opts.frameless ||
        (prevSib &&
          ((prevSib.className && /header|bar|top|chrome|mac|title/i.test(String(prevSib.className))) ||
            (prevSib.innerHTML && /#EF4444|#FF5F56|dot-red|mac-dot|window-dot/i.test(prevSib.innerHTML)))),
    );
    var lines = opts.lines == null ? [] : opts.lines;
    if (!Array.isArray(lines) || !lines.every(function (line) { return typeof line === 'string'; })) {
      throw new Error('AlgoViz.codeStepper: mỗi dòng mã phải là văn bản.');
    }
    var python = opts.language ? /^(py|python)$/i.test(opts.language) : /\.py(?:$|\s)/i.test(title);
    var steps = opts.steps == null ? [] : opts.steps;
    if (!Array.isArray(steps) || !steps.every(function (st) {
      return st && Number.isInteger(st.line) && st.line >= 0 && st.line < lines.length;
    })) throw new Error('AlgoViz.codeStepper: bước tham chiếu dòng mã ngoài phạm vi.');
    if (!steps.length) steps = lines.map(function (_, i) { return {line:i, vars:{}}; });
    if (!lines.length) {
      host.textContent = 'Chưa có mã nguồn.';
      return {setProgress:function () {}, highlight:function () {}, setLine:function () {}, setStep:function () {}};
    }

    var bg = dark ? '#0F172A' : '#FFFFFF';
    var barBg = dark ? '#1E293B' : '#F1F5F9';
    var border = dark ? 'rgba(148,163,184,0.22)' : '#CBD5E1';
    var ink = dark ? '#E2E8F0' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var activeBg = dark ? 'rgba(56,189,248,0.18)' : 'rgba(2,132,199,0.12)';
    var activeBorder = dark ? '#38BDF8' : '#0284C7';
    var watchBg = dark ? 'rgba(30,41,59,0.75)' : '#F8FAFC';

    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.style.cssText =
      'width:100%;height:100%;display:flex;flex-direction:column;border-radius:' + (hasOuterChrome ? '8px' : '14px') + ';overflow:hidden;' +
      'background:' + (hasOuterChrome ? 'transparent' : bg) + ';border:' + (hasOuterChrome ? 'none' : '1px solid ' + border) + ';font-family:"JetBrains Mono","Fira Code",ui-monospace,monospace;' +
      'box-shadow:' + (hasOuterChrome ? 'none' : (dark ? '0 10px 28px rgba(0,0,0,0.35)' : '0 8px 22px rgba(15,23,42,0.08)')) + ';';

    applyReplayTypography(wrap);
    var header = document.createElement('div');
    header.style.cssText =
      'display:' + (hasOuterChrome ? 'none' : 'flex') + ';align-items:center;gap:8px;padding:9px 14px;background:' + barBg + ';border-bottom:1px solid ' + border + ';flex-shrink:0;';
    header.innerHTML =
      '<span style="width:10px;height:10px;border-radius:50%;background:#EF4444;display:inline-block"></span>' +
      '<span style="width:10px;height:10px;border-radius:50%;background:#F59E0B;display:inline-block"></span>' +
      '<span style="width:10px;height:10px;border-radius:50%;background:#10B981;display:inline-block"></span>' +
      '<span style="margin-left:8px;font-size:var(--av-replay-label,11.5px);font-weight:700;color:' + (dark ? '#CBD5E1' : '#334155') + ';font-family:system-ui,sans-serif">' + escHtml(title) + '</span>' +
      '<span class="av-step-badge" style="margin-left:auto;font-size:var(--av-replay-label,10.5px);font-weight:700;padding:2px 8px;border-radius:999px;background:' + activeBg + ';color:' + activeBorder + ';font-family:system-ui,sans-serif">Step 1/' + steps.length + '</span>';
    wrap.appendChild(header);

    var isDenseCode = lines.length >= 10;
    var codeBody = document.createElement('div');
    codeBody.setAttribute('data-av-code','');
    codeBody.style.cssText = 'flex:1 1 auto;min-height:0;overflow:auto;padding:' + (isDenseCode ? '5px 0;' : '8px 0;');
    var lineEls = lines.map(function (ln, idx) {
      var row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;gap:' + (isDenseCode ? '8px' : '10px') + ';padding:' + (isDenseCode ? '2.5px 12px' : '4px 14px') + ';font-size:var(--av-replay-font,' + (isDenseCode ? '11.5px' : '12.5px') + ');line-height:' + (isDenseCode ? '1.32' : '1.45') + ';color:' + ink + ';' +
        'border-left:3px solid transparent;';
      row.innerHTML =
        '<span class="av-gutter" style="width:18px;text-align:right;font-size:var(--av-replay-label,11px);color:' + muted + ';user-select:none;flex-shrink:0">' + (idx + 1) + '</span>' +
        '<span data-av-line style="white-space:pre-wrap;text-wrap:pretty;overflow-wrap:anywhere;min-width:0">' + highlightCodeLine(ln, dark, python) + '</span>';
      codeBody.appendChild(row);
      return row;
    });
    wrap.appendChild(codeBody);

    var watchBar = document.createElement('div');
    watchBar.style.cssText =
      'display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:9px 14px;background:' + watchBg + ';' +
      'border-top:1px solid ' + border + ';font-family:system-ui,sans-serif;flex-shrink:0;min-height:42px;';
    watchBar.style.maxHeight = '40%';
    watchBar.style.overflow = 'auto';
    wrap.appendChild(watchBar);
    host.appendChild(wrap);

    var badgeEl = header.querySelector('.av-step-badge');

    function applyState(activeLine, vars, note, stepIndex) {
      codeBody.dataset.avStep = String(stepIndex);
      if (badgeEl) {
        badgeEl.textContent = note ? note : 'Bước ' + (stepIndex + 1) + '/' + steps.length;
      }

      for (var i = 0; i < lineEls.length; i++) {
        var isAct = i === activeLine;
        if (isAct) lineEls[i].setAttribute('aria-current','step');
        else lineEls[i].removeAttribute('aria-current');
        lineEls[i].style.background = isAct ? activeBg : 'transparent';
        lineEls[i].style.borderLeftColor = isAct ? activeBorder : 'transparent';
        var gut = lineEls[i].querySelector('.av-gutter');
        if (gut) {
          gut.textContent = isAct ? '▸' : String(i + 1);
          gut.style.color = isAct ? activeBorder : muted;
          gut.style.fontWeight = isAct ? '900' : '400';
        }
      }

      var vObj = vars || {};
      var keys = Object.keys(vObj);
      if (!keys.length) {
        watchBar.style.display = 'none';
      } else {
        watchBar.style.display = 'flex';
        watchBar.innerHTML = keys.map(function (k) {
          return (
            '<div data-av-variable="' + escHtml(k) + '" style="max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:8px;background:' +
            (dark ? 'rgba(15,23,42,0.85)' : '#FFFFFF') + ';border:1px solid ' + border + ';font-size:var(--av-replay-label,11.5px);">' +
            '<span style="color:' + muted + ';font-weight:700">' + escHtml(k) + '</span>' +
            '<span style="color:' + activeBorder + ';font-weight:800;font-family:ui-monospace,monospace">' + escHtml(traceValue(vObj[k], python)) + '</span>' +
            '</div>'
          );
        }).join('');
      }
      var active = lineEls[activeLine];
      if (active) {
        var area = codeBody.getBoundingClientRect(), row = active.getBoundingClientRect();
        if (row.top < area.top || row.bottom > area.bottom) {
          codeBody.scrollTop += row.height > area.height || row.top < area.top ? row.top - area.top : row.bottom - area.bottom;
        }
      }
    }

    function setProgress(p) {
      var prog = clamp01(p);
      var idx = Math.min(steps.length - 1, Math.floor(prog * steps.length));
      var st = steps[idx] || { line: 0, vars: {} };
      applyState(typeof st.line === 'number' ? st.line : 0, st.vars, st.note, idx);
    }

    function highlight(lineIdx, vars, note) {
      var ln = Math.max(0, Math.min(lines.length - 1, Math.trunc(Number(lineIdx)) || 0));
      applyState(ln, vars, note, Math.min(steps.length - 1, ln));
    }

    function setStep(stepIdx) {
      var idx = Math.max(0, Math.min(steps.length - 1, Math.trunc(Number(stepIdx)) || 0));
      var st = steps[idx] || { line: 0, vars: {} };
      applyState(typeof st.line === 'number' ? st.line : 0, st.vars, st.note, idx);
    }

    setProgress(0.8);
    return { setProgress: setProgress, highlight: highlight, setLine: highlight, setStep: setStep };
  }

  /**
   * 2. AlgoViz.neuralNet(target, opts)
   * Multi-layer Neural Network with animated forward / backprop glowing pulses.
   */
  var neuralNetSerial = 0;
  function neuralNet(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var layers = Array.isArray(opts.layers) ? Array.from(opts.layers, function (value) {
      return typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : value;
    }) : null;
    if (!Array.isArray(layers) || layers.length < 2 ||
        !layers.every(function (count) { return Number.isSafeInteger(count) && count > 0; })) {
      throw new Error('AlgoViz.neuralNet: cần số nơ-ron nguyên dương của từng tầng từ học liệu.');
    }
    var layerLabels = Array.isArray(opts.labels) ? opts.labels : [];
    var mode = opts.mode == null ? 'forward' : opts.mode;
    if (mode !== 'forward' && mode !== 'backprop') throw new Error('AlgoViz.neuralNet: hướng lan truyền không hợp lệ.');
    var maxNodes = layers.reduce(function (a, b) { return Math.max(a, b); }, 0);
    var grouped = maxNodes > 12 || layers.length > 8;
    var W = Math.max(640, layers.length * 120);
    var H = grouped ? 200 : Math.max(360, maxNodes * 44 + 110);
    var glowId = 'av-nn-glow-' + (++neuralNetSerial);

    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var edgeBase = dark ? 'rgba(148,163,184,0.22)' : 'rgba(100,116,139,0.26)';
    var nodeBg = dark ? '#0F172A' : '#FFFFFF';
    var pulseCol = mode === 'backprop' ? '#F59E0B' : '#38BDF8';
    var layerColors = ['#38BDF8', '#818CF8', '#A78BFA', '#34D399', '#F472B6'];

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });
    var defs = svgEl('defs');
    defs.innerHTML =
      '<filter id="' + glowId + '" x="-40%" y="-40%" width="180%" height="180%">' +
      '<feGaussianBlur stdDeviation="3.5" result="b"/>' +
      '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
    svg.appendChild(defs);

    var edgeLayer = svgEl('g');
    var pulseLayer = svgEl('g');
    var nodeLayer = svgEl('g');
    var labelLayer = svgEl('g');
    svg.appendChild(edgeLayer);
    svg.appendChild(pulseLayer);
    svg.appendChild(nodeLayer);
    svg.appendChild(labelLayer);

    // Compute layer positions
    var padX = 82;
    var padTop = 52;
    var padBot = 58;
    var spanX = (W - padX * 2) / Math.max(1, layers.length - 1);
    var coords = [];
    var nodeRadius = Math.max(13, Math.min(20, grouped ? 20 : 180 / maxNodes));

    for (var l = 0; l < layers.length; l++) {
      var cnt = grouped ? 1 : layers[l];
      var x = padX + l * spanX;
      var availH = H - padTop - padBot;
      var stepY = cnt > 1 ? availH / (cnt - 1) : 0;
      var col = [];
      for (var j = 0; j < cnt; j++) {
        var y = cnt > 1 ? padTop + j * stepY : padTop + availH / 2;
        col.push({ x: x, y: y, l: l, j: j });
      }
      coords.push(col);

      var lbl = svgEl('text', {
        x: x,
        y: H - 18,
        'text-anchor': 'middle',
        fill: muted,
        'font-size': 12,
        'font-weight': 700,
        'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      lbl.textContent = layerLabels[l] || (l === 0 ? 'Input' : l === layers.length - 1 ? 'Output' : 'Hidden ' + l);
      labelLayer.appendChild(lbl);
    }

    // Build edges & pulse dots
    var edges = [];
    for (var l2 = 0; l2 < coords.length - 1; l2++) {
      var fromCol = coords[l2];
      var toCol = coords[l2 + 1];
      for (var a = 0; a < fromCol.length; a++) {
        for (var b = 0; b < toCol.length; b++) {
          var p0 = mode === 'backprop' ? toCol[b] : fromCol[a];
          var p1 = mode === 'backprop' ? fromCol[a] : toCol[b];
          var line = svgEl('line', {
            x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y,
            stroke: edgeBase, 'stroke-width': 1.5,
          });
          edgeLayer.appendChild(line);
          var dot = svgEl('circle', {
            cx: p0.x, cy: p0.y, r: 3.4, fill: pulseCol, filter: 'url(#' + glowId + ')', opacity: 0,
          });
          pulseLayer.appendChild(dot);
          edges.push({
            stage: mode === 'backprop' ? (coords.length - 2 - l2) : l2,
            p0: p0, p1: p1, line: line, dot: dot, seed: (a * 7 + b * 13) % 10,
          });
        }
      }
    }

    // Build nodes
    var nodeObjs = [];
    for (var l3 = 0; l3 < coords.length; l3++) {
      var strokeCol = layerColors[l3 % layerColors.length];
      for (var n = 0; n < coords[l3].length; n++) {
        var pt = coords[l3][n];
        var ring = svgEl('circle', {
          cx: pt.x, cy: pt.y, r: nodeRadius,
          fill: nodeBg, stroke: strokeCol, 'stroke-width': 2.5,
        });
        var inner = svgEl('circle', {
          cx: pt.x, cy: pt.y, r: nodeRadius * 0.58,
          fill: strokeCol, opacity: 0.25,
        });
        var txt = svgEl('text', {
          x: pt.x, y: pt.y + 4, 'text-anchor': 'middle',
          fill: ink, 'font-size': 10, 'font-weight': 800,
          'font-family': 'ui-monospace, monospace',
        });
        txt.textContent = grouped ? String(layers[l3]) : l3 === 0 ? 'x' + (n + 1) : l3 === coords.length - 1 ? 'ŷ' + (n + 1) : 'h' + (n + 1);
        nodeLayer.appendChild(ring);
        nodeLayer.appendChild(inner);
        nodeLayer.appendChild(txt);
        nodeObjs.push({
          stage: mode === 'backprop' ? (coords.length - 1 - l3) : l3,
          ring: ring, inner: inner, strokeCol: strokeCol,
        });
      }
    }

    if (grouped) {
      var key = svgEl('text', {x: W / 2, y: H - 40, 'text-anchor': 'middle', fill: muted, 'font-size': 12});
      key.textContent = 'Số trong mỗi vòng là số nơ-ron của cả tầng';
      labelLayer.appendChild(key);
    }

    if (opts.title) {
      var titleEl = svgEl('text', {
        x: W / 2, y: 22, 'text-anchor': 'middle',
        fill: ink, 'font-size': 13.5, 'font-weight': 800,
        'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      titleEl.textContent = opts.title;
      labelLayer.appendChild(titleEl);
    }

    host.appendChild(svg);

    var numStages = Math.max(1, coords.length - 1);
    function setProgress(p) {
      var prog = clamp01(p);
      var wavePos = prog * numStages * 1.15;

      for (var i = 0; i < edges.length; i++) {
        var e = edges[i];
        var localT = wavePos - e.stage;
        if (localT >= 0 && localT <= 1) {
          var cx = e.p0.x + (e.p1.x - e.p0.x) * localT;
          var cy = e.p0.y + (e.p1.y - e.p0.y) * localT;
          e.dot.setAttribute('cx', cx.toFixed(1));
          e.dot.setAttribute('cy', cy.toFixed(1));
          e.dot.setAttribute('opacity', String(Math.sin(localT * Math.PI).toFixed(2)));
          e.line.setAttribute('stroke', pulseCol);
          e.line.setAttribute('stroke-opacity', '0.55');
        } else if (localT > 1) {
          e.dot.setAttribute('opacity', '0');
          e.line.setAttribute('stroke', pulseCol);
          e.line.setAttribute('stroke-opacity', '0.28');
        } else {
          e.dot.setAttribute('opacity', '0');
          e.line.setAttribute('stroke', edgeBase);
          e.line.setAttribute('stroke-opacity', '1');
        }
      }

      for (var k = 0; k < nodeObjs.length; k++) {
        var nd = nodeObjs[k];
        var lit = wavePos >= nd.stage - 0.15;
        nd.inner.setAttribute('opacity', lit ? '0.68' : '0.16');
        nd.ring.setAttribute('stroke-width', lit ? '3' : '2');
      }
    }

    setProgress(0.75);
    return { setProgress: setProgress };
  }

  /**
   * 3. AlgoViz.arraySort(target, opts)
   * Animated sorting bars with active comparison/swap highlight and step caption.
   */
  function buildSortTrace(values, algorithm, descending) {
    var a = values.slice(), steps = [], done = [];
    function before(x, y) { return descending ? x > y : x < y; }
    function record(note, compare, swap) {
      steps.push({ arr: a.slice(), note: note, compare: compare, swap: swap, sorted: done.slice() });
    }
    function compare(i, j) { record('So sánh ' + a[i] + ' và ' + a[j], [i, j]); }
    function swap(i, j) {
      if (i === j) return;
      var note = 'Hoán đổi ' + a[i] + ' ↔ ' + a[j];
      var temp = a[i]; a[i] = a[j]; a[j] = temp;
      record(note, [], [i, j]);
    }
    function partition(lo, hi) {
      if (lo >= hi) return;
      var pivot = a[hi], split = lo;
      record('Phân hoạch · chốt cuối ' + pivot, [hi]);
      for (var j = lo; j < hi; j++) {
        compare(j, hi);
        if (!before(pivot, a[j])) { swap(j, split); split++; }
      }
      swap(split, hi);
      done.push(split);
      partition(lo, split - 1); partition(split + 1, hi);
    }
    function merge(lo, hi) {
      if (hi - lo <= 1) return;
      var mid = Math.floor((lo + hi) / 2);
      merge(lo, mid); merge(mid, hi);
      var left = lo, right = mid, buffer = [];
      while (left < mid && right < hi) {
        compare(left, right);
        buffer.push(before(a[right], a[left]) ? a[right++] : a[left++]);
      }
      while (left < mid) buffer.push(a[left++]);
      while (right < hi) buffer.push(a[right++]);
      for (var k = 0; k < buffer.length; k++) a[lo + k] = buffer[k];
      record('Ghép hai đoạn [' + lo + '…' + (mid - 1) + '] và [' + mid + '…' + (hi - 1) + ']');
    }
    record(a.length ? 'Mảng ban đầu' : 'Mảng rỗng []');
    if (!a.length) return steps;
    var i, j;
    if (algorithm === 'quick') partition(0, a.length - 1);
    else if (algorithm === 'merge') merge(0, a.length);
    else if (algorithm === 'selection') {
      for (i = 0; i < a.length - 1; i++) {
        var best = i;
        for (j = i + 1; j < a.length; j++) { compare(best, j); if (before(a[j], a[best])) best = j; }
        swap(i, best); done.push(i);
        steps[steps.length - 1].selectionPassEnd = i;
      }
    } else if (algorithm === 'insertion') {
      for (i = 1; i < a.length; i++) {
        for (j = i; j > 0; j--) { compare(j - 1, j); if (!before(a[j], a[j - 1])) break; swap(j - 1, j); }
      }
    } else {
      for (i = a.length - 1; i > 0; i--) {
        for (j = 0; j < i; j++) { compare(j, j + 1); if (before(a[j + 1], a[j])) swap(j, j + 1); }
        done.push(i);
      }
    }
    done = a.map(function (_, index) { return index; });
    record('Đã sắp xếp ' + (descending ? 'giảm' : 'tăng') + ' dần ✓');
    return steps;
  }

  // Selection-sort explanations often narrate one pass, then summarize the rest.
  // Only infer holds for this unambiguous sequence. Custom traces keep their own clock.
  function selectionNarrationTrack(steps, initial, clock) {
    if (!clock || !clock.text) return;
    var text = clock.text;
    var input = /(?:mảng (?:ban đầu|đầu vào)|initial array|input array)\s*(?:là|is|[:=])?\s*\[([^\]]*)\]/i.exec(text);
    if (!input) return;
    var fields = input[1].split(',').map(function (n) { return n.trim().replace('−','-'); });
    if (fields.length !== initial.length || fields.some(function (n, i) { return !n || Number(n) !== initial[i]; })) return;
    var first = /(?:lượt|vòng) (?:đầu(?: tiên)?|thứ nhất|1(?!\d))|first pass/i.exec(text);
    var exchange = /(?:đổi chỗ|hoán đổi|swap)/i.exec(text);
    var result = /(?:kết quả cuối(?: cùng)?|mảng sau (?:khi )?sắp xếp|final (?:array|result))/i.exec(text);
    if (!first || !exchange || !result || first.index >= exchange.index || exchange.index >= result.index) return;
    if (/(?:lượt|vòng|pass)\s+(?:hai|ba|thứ hai|thứ ba|[2-9])|(?:second|third) pass/i.test(text.slice(first.index,result.index))) return;
    var firstWindow = clock.phraseWindow(first[0]), swapWindow = clock.phraseWindow(exchange[0]), endWindow = clock.phraseWindow(result[0]);
    if (!firstWindow || !swapWindow || !endWindow || firstWindow.start >= swapWindow.start || swapWindow.end >= endWindow.start) return;
    var swapIndex = steps.findIndex(function (step) { return step.selectionPassEnd === 0 && step.swap; });
    if (swapIndex < 0) return;
    var position = (swapIndex + 0.5) / steps.length;
    return clock.track([
      {phrase:first[0], progress:0}, {phrase:exchange[0], progress:position},
      {phrase:exchange[0], edge:'end', progress:position}, {phrase:result[0], progress:1}
    ]);
  }

  function arraySort(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    function invalid(message) {
      var reason = 'AlgoViz.arraySort: ' + message;
      host.textContent = reason;
      (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(reason);
      throw new Error(reason);
    }
    function numbers(items) {
      if (!Array.isArray(items)) invalid('cần mảng số liệu từ học liệu.');
      if (items.length > 64) invalid('mảng vượt 64 phần tử trong một sơ đồ; hãy chia cảnh hoặc dùng trình chạy mã với đủ dữ liệu.');
      return Array.from(items, function (item) {
        if (!(typeof item === 'number' || (typeof item === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(item.trim()))) || !Number.isFinite(Number(item))) invalid('phần tử mảng phải là số hữu hạn.');
        return Number(item);
      });
    }
    var custom = opts.steps;
    if (custom != null && !Array.isArray(custom)) invalid('steps phải là một mảng trạng thái.');
    var initial = numbers(opts.values === undefined && custom && custom.length && custom[0] ? custom[0].arr : opts.values);
    var algorithm = String(opts.algorithm || 'bubble').toLowerCase().replace(/[\s_-]/g, '').replace(/sort$/, '');
    var names = {bubble:'Bubble sort', selection:'Selection sort', insertion:'Insertion sort', quick:'Quicksort', merge:'Merge sort'};
    var order = opts.order === undefined ? 'asc' : opts.order;
    var steps;
    if (custom && custom.length) {
      steps = custom.map(function (step) {
        if (!step || typeof step !== 'object') invalid('thiếu trạng thái trong steps.');
        return Object.assign({}, step, {arr: step.arr === undefined ? initial : numbers(step.arr)});
      });
    } else {
      if (!Object.prototype.hasOwnProperty.call(names, algorithm)) invalid('thuật toán chưa hỗ trợ; cung cấp steps từ học liệu.');
      if (order !== 'asc' && order !== 'desc') invalid('order phải là asc hoặc desc.');
      steps = buildSortTrace(initial, algorithm, order === 'desc');
    }
    var narrationTrack = algorithm === 'selection' && !(custom && custom.length) && opts.narrationSync !== false
      ? selectionNarrationTrack(steps, initial, global.LectureTiming) : undefined;
    var positive = 0, negative = 0;
    steps.forEach(function (step) {
      step.arr.forEach(function (value) { positive = Math.max(positive, value); negative = Math.max(negative, -value); });
    });
    var scale = Math.max(positive, negative) || 1;
    var span = (positive / scale + negative / scale) || 1;
    var ink = dark ? '#F8FAFC' : '#0F172A', muted = dark ? '#94A3B8' : '#475569';
    host.innerHTML = '';
    var svg = svgEl('svg', {style:'width:100%;height:100%;display:block;', role:'img',
      'data-sort-algorithm': custom && custom.length && !opts.algorithm ? 'custom' : algorithm,
      'data-sort-trace': custom && custom.length ? 'provided' : 'computed'});
    host.appendChild(svg);
    function label(x, y, text, size, fill) {
      var el = svgEl('text', {x:x, y:y, 'text-anchor':'middle', fill:fill, 'font-size':size, 'font-weight':700, 'font-family':'system-ui,sans-serif'});
      el.textContent = text; svg.appendChild(el); return el;
    }
    var lastFrame = -1, lastWidth = -1, lastHeight = -1;
    function setProgress(p) {
      var progress = clamp01(p);
      if (narrationTrack) progress = narrationTrack(progress);
      var idx = Math.min(steps.length - 1, Math.floor(progress * steps.length));
      if (idx === lastFrame && host.clientWidth === lastWidth && host.clientHeight === lastHeight) return;
      lastFrame = idx; lastWidth = host.clientWidth; lastHeight = host.clientHeight;
      var st = steps[idx], arr = st.arr;
      var portrait = host.clientWidth > 0 && host.clientHeight > host.clientWidth;
      var W = portrait ? 360 : 620, columns = Math.min(arr.length || 1, portrait ? 6 : 12);
      var rows = Math.max(1, Math.ceil(arr.length / columns));
      var rowH = rows === 1 ? 240 : 138;
      if (portrait) rowH = Math.max(rowH, Math.min(500, (W * host.clientHeight / host.clientWidth - 70) / rows));
      var H = 70 + rowH * rows;
      svg.setAttribute('viewBox','0 0 ' + W + ' ' + H); svg.replaceChildren();
      var heading = (custom && custom.length ? '' : names[algorithm] + ' · ') + (st.note || 'Bước ' + (idx + 1));
      if (opts.label) heading = opts.label + ' — ' + heading;
      var note = label(W / 2, 28, heading, 15, ink);
      if (note.getComputedTextLength() > W - 16) { note.setAttribute('textLength',W - 16); note.setAttribute('lengthAdjust','spacingAndGlyphs'); }
      svg.setAttribute('aria-label',heading);
      var cell = Math.min(78, (W - 28) / columns), barW = cell * .70;
      for (var row = 0; row < rows && arr.length; row++) {
        var offset = 51 + row * rowH, plot = rowH - 65;
        var axisY = offset + 14 + plot * (positive / scale) / span;
        var count = Math.min(columns,arr.length - row * columns);
        var start = (W - count * cell) / 2;
        svg.appendChild(svgEl('line',{x1:start,x2:W - start,y1:axisY,y2:axisY,stroke:muted,'stroke-width':1}));
        for (var col = 0; col < count; col++) {
          var i = row * columns + col, val = arr[i], h = plot * (Math.abs(val) / scale) / span;
          var x = start + (col + .5) * cell, y = val > 0 ? axisY - h : axisY;
          var fill = dark ? '#38BDF8' : '#0284C7';
          if (Array.isArray(st.sorted) && st.sorted.includes(i)) fill = '#10B981';
          if (Array.isArray(st.compare) && st.compare.includes(i)) fill = '#F59E0B';
          if (Array.isArray(st.swap) && st.swap.includes(i)) fill = '#F43F5E';
          svg.appendChild(svgEl('rect',{x:x-barW/2,y:y,width:barW,height:h,rx:4,fill:fill,'data-index':i,'data-value':val}));
          if (val === 0) {
            svg.appendChild(svgEl('circle',{cx:x,cy:axisY,r:3,fill:fill,'data-zero-index':i}));
          }
          var valueLabel = label(x, val < 0 ? y + h + 15 : y - 7, String(val), 14, ink);
          if (valueLabel.getComputedTextLength() > cell-2) { valueLabel.setAttribute('textLength',cell-2); valueLabel.setAttribute('lengthAdjust','spacingAndGlyphs'); }
          label(x,offset+rowH-8,'['+i+']',12,muted);
        }
      }
    }
    setProgress(0);
    return {setProgress:setProgress};
  }

  // Named algorithms derive their visit order and discovery edges from the actual graph.
  function graphTrace(nodes, edges, opts) {
    var ids = nodes.map(function (node) { return node.id; });
    var outgoing = new Map(ids.map(function (id) { return [id, []]; }));
    if (outgoing.size !== ids.length || ids.some(function (id) { return !id.trim(); })) {
      throw new Error('AlgoViz.treeGraph: mã đỉnh trống hoặc trùng.');
    }
    var algorithm = opts.algorithm && String(opts.algorithm).toLowerCase();
    if (!algorithm && typeof opts.title === 'string') {
      var named = opts.title.match(/\b(?:bfs|dfs|dijkstra)\b/gi) || [];
      if (new Set(named.map(function (s) { return s.toLowerCase(); })).size === 1) algorithm = named[0].toLowerCase();
    }
    if (algorithm && !['bfs', 'dfs', 'dijkstra'].includes(algorithm)) throw new Error('AlgoViz.treeGraph: thuật toán chưa được hỗ trợ.');
    edges.forEach(function (edge, i) {
      if (!outgoing.has(edge.from) || !outgoing.has(edge.to)) throw new Error('AlgoViz.treeGraph: cạnh tham chiếu đỉnh không tồn tại.');
      if (algorithm === 'dijkstra' && (!['number','string'].includes(typeof edge.weight) || !String(edge.weight).trim() || !Number.isFinite(Number(edge.weight)) || Number(edge.weight) < 0)) {
        throw new Error('AlgoViz.treeGraph: Dijkstra cần trọng số hữu hạn, không âm cho mỗi cạnh.');
      }
      outgoing.get(edge.from).push({to: edge.to, index: i});
      if (opts.directed === false) outgoing.get(edge.to).push({to: edge.from, index: i});
    });
    var manual = opts.visitOrder;
    if (manual !== undefined && (!Array.isArray(manual) || manual.some(function (id) { return !outgoing.has(String(id)); }))) {
      throw new Error('AlgoViz.treeGraph: thứ tự duyệt chứa đỉnh không tồn tại.');
    }
    if (!algorithm) return {order: manual ? manual.map(String) : ids, parent: new Map()};
    var start = opts.start !== undefined ? String(opts.start) : manual && manual.length ? String(manual[0]) : undefined;
    if (!outgoing.has(start)) {
      if (!opts.algorithm && start === undefined) {
        return {order: ids, parent: new Map(), note: 'Chưa xác định đỉnh xuất phát'};
      }
      throw new Error('AlgoViz.treeGraph: cần đỉnh xuất phát có trong dữ liệu.');
    }
    var order = [], parent = new Map(), distances = new Map(), seen = new Set();
    if (algorithm === 'dijkstra') {
      distances.set(start, 0);
      while (true) {
        let best, cost = Infinity;
        distances.forEach(function (d, id) { if (!seen.has(id) && d < cost) { best = id; cost = d; } });
        if (best === undefined) break;
        seen.add(best);
        order.push(best);
        outgoing.get(best).forEach(function (next) {
          if (seen.has(next.to)) return;
          var candidate = cost + Number(edges[next.index].weight);
          if (!Number.isFinite(candidate)) throw new Error('AlgoViz.treeGraph: tổng trọng số vượt miền số hữu hạn.');
          if (!distances.has(next.to) || candidate < distances.get(next.to)) {
            distances.set(next.to, candidate);
            parent.set(next.to, next.index);
          }
        });
      }
    } else if (algorithm === 'bfs') {
      order.push(start);
      seen.add(start);
      for (var i = 0; i < order.length; i++) outgoing.get(order[i]).forEach(function (next) {
        if (!seen.has(next.to)) {
          seen.add(next.to); parent.set(next.to, next.index); order.push(next.to);
        }
      });
    } else {
      var stack = [{to: start}];
      while (stack.length) {
        var node = stack.pop();
        if (seen.has(node.to)) continue;
        seen.add(node.to); order.push(node.to);
        if (node.index !== undefined) parent.set(node.to, node.index);
        var neighbors = outgoing.get(node.to);
        for (var j = neighbors.length - 1; j >= 0; j--) if (!seen.has(neighbors[j].to)) stack.push(neighbors[j]);
      }
    }
    if (manual && JSON.stringify(manual.map(String)) !== JSON.stringify(order)) throw new Error('AlgoViz.treeGraph: thứ tự cung cấp mâu thuẫn với thuật toán và thứ tự cạnh.');
    return {algorithm: algorithm, order: order, parent: parent, distances: distances};
  }

  /**
   * 4. AlgoViz.treeGraph(target, opts)
   * Auto-layered Tree / Graph visualizer with traversal order highlighting (BFS/DFS/Dijkstra).
   */
  function treeGraph(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var rawNodes = opts.nodes;
    if (!Array.isArray(rawNodes) || !rawNodes.length) throw new Error('AlgoViz.treeGraph: cần danh sách đỉnh từ học liệu.');
    var nodes = rawNodes.map(function (n, idx) {
      if (n == null) throw new Error('AlgoViz.treeGraph: đỉnh bị trống.');
      if (typeof n !== 'object') return { id: String(n), label: String(n) };
      var nid = String(n.id !== undefined ? n.id : (n.key !== undefined ? n.key : idx));
      return Object.assign({}, n, { id: nid, label: String(n.label !== undefined ? n.label : (n.name !== undefined ? n.name : nid)) });
    });

    var rawEdgesInput = Array.isArray(opts.edges) && opts.edges.length
      ? opts.edges
      : (Array.isArray(opts.links) && opts.links.length ? opts.links : null);
    var edges = [];
    if (rawEdgesInput) {
      rawEdgesInput.forEach(function (e) {
        if (Array.isArray(e) && e.length >= 2) {
          edges.push({ from: String(e[0]), to: String(e[1]), weight: e[2] });
        } else if (e && typeof e === 'object') {
          var f = e.from !== undefined ? e.from : (e.source !== undefined ? e.source : (e.u !== undefined ? e.u : e.parent));
          var t = e.to !== undefined ? e.to : (e.target !== undefined ? e.target : (e.v !== undefined ? e.v : e.child));
          if (f == null || t == null) throw new Error('AlgoViz.treeGraph: cạnh thiếu đầu mút.');
          edges.push({ from: String(f), to: String(t), weight: e.weight !== undefined ? e.weight : e.label });
        } else throw new Error('AlgoViz.treeGraph: cạnh không hợp lệ.');
      });
    }
    // Also extract parent/left/right/children links declared directly on nodes
    if (!edges.length) {
      nodes.forEach(function (n) {
        if (n.parent !== undefined && n.parent !== null) edges.push({ from: String(n.parent), to: n.id });
        if (n.left !== undefined && n.left !== null) edges.push({ from: n.id, to: String(n.left) });
        if (n.right !== undefined && n.right !== null) edges.push({ from: n.id, to: String(n.right) });
        if (Array.isArray(n.children)) {
          n.children.forEach(function (ch) {
            var cid = typeof ch === 'object' && ch ? ch.id : ch;
            if (cid !== undefined && cid !== null) edges.push({ from: n.id, to: String(cid) });
          });
        }
      });
    }

    var trace = graphTrace(nodes, edges, opts);
    var visitOrder = trace.order;
    var levelMap = Object.create(null);
    var inDeg = Object.create(null);
    var adj = Object.create(null);
    nodes.forEach(function (n) { inDeg[n.id] = 0; adj[n.id] = []; });
    edges.forEach(function (e) {
      if (adj[e.from]) adj[e.from].push(e.to);
      if (inDeg[e.to] !== undefined) inDeg[e.to]++;
    });
    var q = nodes.filter(function (n) { return inDeg[n.id] === 0; }).map(function (n) { return n.id; });
    q.forEach(function (id) { levelMap[id] = 0; });
    var head = 0;
    function assignLevels() {
      while (head < q.length) {
        var cur=q[head++], lv=levelMap[cur];
        adj[cur].forEach(function (nx) {
          if (levelMap[nx] === undefined) {
            levelMap[nx] = lv + 1;
            q.push(nx);
          }
        });
      }
    }
    assignLevels();
    // A cyclic component can have no zero-indegree vertex, even if another component has roots.
    var seeds = [trace.order[0]].concat(nodes.map(function(n) { return n.id; }));
    seeds.forEach(function(id) {
      if(id!==undefined && levelMap[id]===undefined){levelMap[id]=0;q.push(id);assignLevels();}
    });

    var byLevel = {};
    var maxLv = 0;
    nodes.forEach(function (n) {
      var lv = levelMap[n.id];
      if (lv > maxLv) maxLv = lv;
      if (!byLevel[lv]) byLevel[lv] = [];
      byLevel[lv].push(n);
    });

    var compact = window.matchMedia("(orientation: portrait)").matches && host.clientWidth > 0 && host.clientWidth < 580;
    var W = compact ? Math.max(320, host.clientWidth) : 640;
    var H = compact ? Math.max(360,Math.min(560,host.clientHeight || 420)) : 340;
    var pos = Object.create(null);
    var padTop = 64;
    var padBot = 58;
    var customCoordsCount = 0;
    var maxCustomCoord = 0;
    var minCustomY = Infinity, maxCustomY = -Infinity;
    nodes.forEach(function (n) {
      if (Number.isFinite(Number(n.x)) && Number.isFinite(Number(n.y))) {
        customCoordsCount++;
        maxCustomCoord = Math.max(maxCustomCoord, Math.abs(Number(n.x)), Math.abs(Number(n.y)));
        minCustomY = Math.min(minCustomY, Number(n.y));
        maxCustomY = Math.max(maxCustomY, Number(n.y));
      }
    });
    var useCustomCoords = customCoordsCount === nodes.length && maxCustomY > minCustomY;
    if (useCustomCoords) {
      var cScale = maxCustomCoord <= 1.5 ? 'unit' : (maxCustomCoord <= 105 ? 'pct' : 'px');
      nodes.forEach(function (n) {
        var rx = Number(n.x), ry = Number(n.y);
        var px = cScale === 'unit' ? (68 + Math.max(0.06, Math.min(0.94, rx)) * (W - 136))
          : (cScale === 'pct' ? (68 + (Math.max(6, Math.min(94, rx)) / 100) * (W - 136)) : Math.max(58, Math.min(W - 58, rx)));
        var py = cScale === 'unit' ? (padTop + ((ry - minCustomY) / Math.max(0.01, maxCustomY - minCustomY)) * (H - padTop - padBot))
          : (cScale === 'pct' ? (padTop + ((ry - minCustomY) / Math.max(1, maxCustomY - minCustomY)) * (H - padTop - padBot)) : Math.max(padTop, Math.min(H - padBot, ry)));
        pos[n.id] = { x: px, y: py, label: n.label || n.id };
      });
    } else {
      var lvStep = maxLv > 0 ? (H - padTop - padBot) / maxLv : 0;
      for (var lv2 = 0; lv2 <= maxLv; lv2++) {
        var list = byLevel[lv2] || [];
        // Pyramid horizontal spread: upper levels stay tighter around center so binary trees form a true triangle!
        var spreadFrac = maxLv > 0 ? Math.min(1, 0.44 + (lv2 / maxLv) * 0.56) : 1;
        var spanX = (W - (compact ? 80 : 136)) * spreadFrac;
        var leftX = (W - spanX) / 2;
        for (var k = 0; k < list.length; k++) {
          var nx = list.length === 1 ? W / 2 : leftX + (spanX * k) / (list.length - 1);
          var ny = maxLv > 0 ? (padTop + lv2 * lvStep) : (H / 2);
          pos[list[k].id] = { x: nx, y: ny, label: list[k].label || list[k].id };
        }
      }
    }

    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#64748B';
    var nodeBg = dark ? '#0F172A' : '#FFFFFF';
    var edgeIdle = dark ? 'rgba(148,163,184,0.32)' : '#CBD5E1';
    var activeCol = '#38BDF8';
    var doneCol = '#10B981';

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });
    var titleEl = svgEl('text', {
      x: W / 2, y: 22, 'text-anchor': 'middle', fill: ink, 'font-size': 13.5, 'font-weight': 800,
      'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    svg.setAttribute('data-graph-algorithm', trace.algorithm || 'manual');
    svg.setAttribute('data-graph-directed',String(opts.directed!==false));
    titleEl.textContent = opts.title || (trace.algorithm ? trace.algorithm.toUpperCase() : 'Đồ thị');
    svg.appendChild(titleEl);

    // Separate opposing / parallel edges. Place arrows on the curve's own tangent.
    var pairs = new Map();
    edges.forEach(function(e,index) {
      var key = JSON.stringify([e.from,e.to].sort());
      var group = pairs.get(key) || [];
      group.push(index); pairs.set(key,group);
    });
    var edgeEls = edges.map(function (e,index) {
      var a = pos[e.from], b = pos[e.to];
      var group = pairs.get(JSON.stringify([e.from,e.to].sort()));
      var lane = group.indexOf(index) - (group.length-1)/2;
      var bend = lane*60*(e.from < e.to ? 1 : -1);
      var dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy);
      var mx=(a.x+b.x)/2, my=(a.y+b.y)/2;
      var cx=mx-(len?dy/len:0)*bend, cy=my+(len?dx/len:0)*bend;
      var ln;
      if(e.from===e.to){
        var radius=34+group.indexOf(index)*12;
        ln=svgEl('path',{d:'M '+a.x+' '+a.y+' c '+(-2*radius)+' '+(-1.8*radius)+' '+(2*radius)+' '+(-1.8*radius)+' 0 0',fill:'none'});
      }else if(bend){
        ln=svgEl('path',{d:'M '+a.x+' '+a.y+' Q '+cx+' '+cy+' '+b.x+' '+b.y,fill:'none'});
      }else{
        ln=svgEl('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y});
      }
      ln.setAttribute('stroke',edgeIdle); ln.setAttribute('stroke-width',2);
      svg.appendChild(ln);
      function pointAt(t) {
        var u=1-t;
        if(e.from===e.to) return {x:a.x+6*radius*u*t*(t-u),y:a.y-5.4*radius*u*t};
        return {x:u*u*a.x+2*u*t*cx+t*t*b.x,y:u*u*a.y+2*u*t*cy+t*t*b.y};
      }
      var mid=pointAt(.5);
      mx=mid.x; my=mid.y;
      var arrow;
      if(opts.directed !== false && (trace.algorithm || opts.directed===true)){
        var tip=pointAt(.7), back=pointAt(.699);
        var angle=Math.atan2(tip.y-back.y,tip.x-back.x)*180/Math.PI;
        arrow=svgEl('path',{d:'M 1 0 L -8 -4 L -8 4 Z',fill:muted,transform:'translate('+tip.x+' '+tip.y+') rotate('+angle+')'});
        svg.appendChild(arrow);
      }
      if (e.weight !== undefined) {
        var pill = svgEl('rect', {
          x: mx - 13, y: my - 9, width: 26, height: 18, rx: 9,
          fill: dark ? '#1E293B' : '#F1F5F9', stroke: edgeIdle, 'stroke-width': 1,
        });
        var wt = svgEl('text', {
          x: mx, y: my + 4, 'text-anchor': 'middle', fill: muted,
          'font-size': compact ? 13 : 11.5, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
        });
        wt.setAttribute('data-edge-weight', String(index));
        wt.textContent = String(e.weight);
        svg.appendChild(pill);
        svg.appendChild(wt);
      }
      return { from: e.from, to: e.to, el: ln, arrow:arrow };
    }).filter(Boolean);

    var nodeEls = Object.create(null);
    var expandedLabels = [];
    nodes.forEach(function (n,index) {
      var p0 = pos[n.id];
      var lblStr = String(p0.label || '').trim();
      if (lblStr.length > 14) {
        var key = n.id.length <= 10 ? n.id : '#'+(index+1);
        expandedLabels.push(key+' — '+lblStr);
        lblStr = key;
      }
      var g = svgEl('g');
      g.setAttribute('data-node-id',n.id);
      var fullLabel = svgEl('title');
      fullLabel.textContent = p0.label; g.appendChild(fullLabel);
      var shapeEl;
      if (lblStr.length <= 3) {
        shapeEl = svgEl('circle', {
          cx: p0.x, cy: p0.y, r: 22, fill: nodeBg, stroke: edgeIdle, 'stroke-width': 2.5,
        });
      } else {
        var pw = Math.max(54, Math.min(118, Math.round(lblStr.length * 7.2 + 22)));
        shapeEl = svgEl('rect', {
          x: (p0.x - pw / 2).toFixed(1), y: (p0.y - 20).toFixed(1), width: pw, height: 40, rx: 20,
          fill: nodeBg, stroke: edgeIdle, 'stroke-width': 2.5,
        });
      }
      var txt = svgEl('text', {
        x: p0.x, y: p0.y + 4, 'text-anchor': 'middle', fill: ink,
        'font-size': compact ? 14 : 12, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      txt.textContent = lblStr;
      g.appendChild(shapeEl);
      g.appendChild(txt);
      svg.appendChild(g);
      nodeEls[n.id] = { circle: shapeEl, txt: txt };
    });

    var orderText = document.createElement('div');
    var distanceText = document.createElement('div');
    var status = document.createElement('div');
    status.style.cssText = 'font:600 14px/1.4 system-ui;text-align:center;overflow-wrap:anywhere;color:'+ink+';padding:4px 8px';
    status.append(orderText, distanceText);
    if (expandedLabels.length) {
      var legend = document.createElement('div');
      legend.textContent = expandedLabels.join(' · ');
      status.appendChild(legend);
    }
    var figure = document.createElement('div');
    figure.style.cssText = 'display:grid;grid-template-rows:minmax(0,1fr) auto;height:100%;min-height:0';
    figure.setAttribute('data-vendor-viz','tree-graph');
    figure.style.aspectRatio = W+' / '+H;
    figure.style.minWidth = '0';
    figure.style.width = '100%';
    svg.style.minHeight = '0';
    svg.style.setProperty('height','100%','important');
    svg.style.setProperty('max-height','100%','important');
    figure.append(svg, status);
    host.appendChild(figure);
    function setProgress(p) {
      var prog = clamp01(p);
      var count = trace.algorithm ? 1 + Math.round(prog * (visitOrder.length - 1)) : Math.max(1, Math.ceil(prog * visitOrder.length));
      var visited = visitOrder.slice(0, count);
      var currentId = visited[visited.length - 1];
      var visitedSet = new Set(visited);
      var marked = new Set(visited.map(function (id) { return trace.parent.get(id); }));
      edgeEls.forEach(function (e,i) {
        var active = trace.algorithm ? marked.has(i) : visitedSet.has(e.from) && visitedSet.has(e.to);
        e.el.setAttribute('data-from', e.from); e.el.setAttribute('data-to', e.to);
        e.el.setAttribute('data-tree-edge', String(Boolean(trace.algorithm && active)));
        if(e.arrow) e.arrow.setAttribute('fill', active ? doneCol : muted);
        e.el.setAttribute('stroke', active ? doneCol : edgeIdle);
        e.el.setAttribute('stroke-width', active ? '3' : '2');
      });

      nodes.forEach(function (n) {
        var ne = nodeEls[n.id];
        if (!ne) return;
        if (n.id === currentId) {
          ne.circle.setAttribute('stroke', activeCol);
          ne.circle.setAttribute('fill', dark ? '#183E52' : '#E0F2FE');
          ne.circle.setAttribute('stroke-width', '3.5');
        } else if (visitedSet.has(n.id)) {
          ne.circle.setAttribute('stroke', doneCol);
          ne.circle.setAttribute('fill', dark ? '#123F35' : '#DCFCE7');
          ne.circle.setAttribute('stroke-width', '2.8');
        } else {
          ne.circle.setAttribute('stroke', edgeIdle);
          ne.circle.setAttribute('fill', nodeBg);
          ne.circle.setAttribute('stroke-width', '2.2');
        }
      });

      orderText.setAttribute('data-visit-order', JSON.stringify(visited));
      orderText.textContent = trace.note || ((trace.algorithm ? 'Thứ tự duyệt' : opts.visitOrder ? 'Thứ tự minh họa' : 'Giới thiệu đỉnh') + ': ' + visited.join(' → '));
      if (trace.algorithm === 'dijkstra') {
        var values = Object.create(null);
        distanceText.textContent = 'Khoảng cách từ ' + visitOrder[0] + ': ' + nodes.map(function(n) {
          var settled = visitedSet.has(n.id);
          var unreachable = visited.length === visitOrder.length && !settled;
          if (settled || unreachable) values[n.id] = settled ? trace.distances.get(n.id) : null;
          return n.id + ' = ' + (settled ? values[n.id] : unreachable ? '∞' : '…');
        }).join(' · ');
        distanceText.setAttribute('data-distances', JSON.stringify(values));
      }
    }

    setProgress(0);
    return { setProgress: setProgress };
  }

  /**
   * 5. AlgoViz.singleNeuron(target, opts)
   * Show the weighted sum and activation when the lesson supplies the operands.
   * Draws labeled inputs X_i, exact edge weight labels w_i, summing junction Σ with bias b,
   * activation badge (ReLU / Sigmoid / Tanh), and active output node A with glowing signal pulses.
   */
  function singleNeuron(target, opts) {
    var host = resolveEl(target);
    if (!host) throw new Error('AlgoViz.singleNeuron: thiếu vùng hiển thị.');
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var inputs = opts.inputs;
    if (!Array.isArray(inputs) || !inputs.length || !inputs.every(function (inp) { return inp && typeof inp === 'object'; })) {
      throw new Error('AlgoViz.singleNeuron: cần ít nhất một đầu vào từ học liệu.');
    }
    function numeric(value) {
      if (value == null) return null;
      if ((typeof value !== 'number' && typeof value !== 'string') ||
          (typeof value === 'string' && !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) ||
          !Number.isFinite(Number(value))) throw new Error('AlgoViz.singleNeuron: giá trị đầu vào không phải số hữu hạn.');
      return Number(value);
    }
    var bias = numeric(opts.bias);
    var actName = opts.activation == null ? 'f' : String(opts.activation).trim();
    var actKey = actName.toLowerCase();
    if (opts.activation != null && ['relu','sigmoid','tanh','linear','identity'].indexOf(actKey) < 0) {
      throw new Error('AlgoViz.singleNeuron: hàm kích hoạt chưa được hỗ trợ: ' + actName);
    }
    var zVal = bias;
    for (var i = 0; i < inputs.length; i++) {
      var val = numeric(inputs[i].val), weight = numeric(inputs[i].w);
      zVal = zVal == null || val == null || weight == null ? null : zVal + val * weight;
    }
    if (zVal != null && !Number.isFinite(zVal)) throw new Error('AlgoViz.singleNeuron: tổng vượt miền số hữu hạn.');
    var aVal = opts.activation == null ? null : zVal;
    if (aVal != null) {
      if (actKey === 'relu') aVal = Math.max(0, zVal);
      if (actKey === 'sigmoid') {
        var decay = Math.exp(-Math.abs(zVal));
        aVal = zVal < 0 ? decay / (1 + decay) : 1 / (1 + decay);
      }
      if (actKey === 'tanh') aVal = Math.tanh(zVal);
    }

    var W = 460, H = Math.max(208, inputs.length * 90 + 28);
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var bgNode = dark ? '#0F172A' : '#FFFFFF';
    var inCol = dark ? '#38BDF8' : '#0369A1';
    var sumCol = dark ? '#FBBF24' : '#92400E';
    var outCol = dark ? '#34D399' : '#047857';
    var edgeIdle = dark ? 'rgba(148,163,184,0.35)' : '#94A3B8';

    host.innerHTML = '';
    if (host.clientHeight < 80) host.style.minHeight = '145px';
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      preserveAspectRatio: 'xMidYMid meet',
      style: 'width:100%;height:100%;max-height:100%;display:block;',
    });

    var xIn = 78;
    var xSum = 242;
    var xOut = 392;
    var cyMid = H / 2;
    var rIn = 21;
    var rSum = 26;
    var rOut = 23;

    var inEdges = [];
    var inDots = [];

    // Draw edges from each input X_i to Σ + exact edge weight label!
    var nIn = inputs.length;
    var spanY = nIn === 1 ? 0 : (nIn - 1) * 90;
    var startY = cyMid - spanY / 2;

    for (var k = 0; k < nIn; k++) {
      var inp = inputs[k];
      var iy = nIn === 1 ? cyMid : startY + (k * spanY) / (nIn - 1);
      var line = svgEl('line', {
        x1: xIn + rIn, y1: iy, x2: xSum - rSum, y2: cyMid,
        stroke: inCol, 'stroke-width': 2.4, 'stroke-opacity': 0.8,
      });
      svg.appendChild(line);
      inEdges.push({ x1: xIn + rIn, y1: iy, x2: xSum - rSum, y2: cyMid, el: line });

      // Weight pill cleanly placed at 48% along edge (shifted away from center line so zero overlap!)
      var wx = xIn + rIn + (xSum - rSum - (xIn + rIn)) * 0.48;
      var wy = iy + (cyMid - iy) * 0.48 + (iy <= cyMid ? -13 : 16);
      var weightName = String(inp.wLabel || 'w' + (k + 1)).split('=')[0].trim();
      var wStr = weightName + (inp.w == null ? '' : ' = ' + inp.w);
      var wPillW = Math.max(54, wStr.length * 6.2 + 12);
      svg.appendChild(svgEl('rect', {
        x: wx - wPillW / 2, y: wy - 9.5, width: wPillW, height: 18, rx: 9,
        fill: dark ? '#0B1324' : '#F8FAFC', stroke: inCol, 'stroke-width': 1.1, 'stroke-opacity': 0.65,
      }));
      var wTxt = svgEl('text', {
        x: wx, y: wy + 3.5, 'text-anchor': 'middle', fill: inCol,
        'font-size': 10, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
      });
      wTxt.textContent = wStr;
      wTxt.setAttribute('data-av-weight', '');
      svg.lastElementChild.setAttribute('data-av-weight', '');
      svg.appendChild(wTxt);

      // Signal pulse dot along input edge
      var dot = svgEl('circle', { r: 4.2, fill: '#FFFFFF', stroke: inCol, 'stroke-width': 2, opacity: 0 });
      svg.appendChild(dot);
      inDots.push(dot);

      // Input node circle + value label
      svg.appendChild(svgEl('circle', {
        cx: xIn, cy: iy, r: rIn, fill: bgNode, stroke: inCol, 'stroke-width': 2.4,
      }));
      var iLbl = svgEl('text', {
        x: xIn, y: iy + 5, 'text-anchor': 'middle', fill: ink,
        'font-size': 13, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      iLbl.textContent = inp.label || ('X' + (k + 1));
      svg.appendChild(iLbl);

      var vLbl = svgEl('text', {
        x: xIn, y: iy <= cyMid ? (iy - rIn - 8) : (iy + rIn + 15),
        'text-anchor': 'middle', fill: inCol,
        'font-size': 11, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
      });
      vLbl.setAttribute('data-av-inval', iy <= cyMid ? 'low' : 'high');
      vLbl.textContent = inp.val == null ? '' : String(inp.val);
      svg.appendChild(vLbl);
    }

    // Edge Σ -> A with activation label
    var outLine = svgEl('line', {
      x1: xSum + rSum, y1: cyMid, x2: xOut - rOut, y2: cyMid,
      stroke: edgeIdle, 'stroke-width': 2.6,
    });
    svg.appendChild(outLine);

    var actMidX = (xSum + rSum + xOut - rOut) / 2;
    var actPillW = Math.max(58, actName.length * 7 + 18);
    var actRect = svgEl('rect', {
      x: actMidX - actPillW / 2, y: cyMid - 27, width: actPillW, height: 19, rx: 9.5,
      fill: dark ? '#0B1324' : '#F8FAFC', stroke: outCol, 'stroke-width': 1.3,
    });
    svg.appendChild(actRect);
    var actTxt = svgEl('text', {
      x: actMidX, y: cyMid - 14, 'text-anchor': 'middle', fill: outCol,
      'font-size': 10.5, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
    });
    actTxt.textContent = actName + '(Z)';
    svg.appendChild(actTxt);

    var outDot = svgEl('circle', { r: 4.5, fill: '#FFFFFF', stroke: outCol, 'stroke-width': 2, opacity: 0 });
    svg.appendChild(outDot);

    // Bias arrow entering top of Σ
    svg.appendChild(svgEl('line', {
      x1: xSum, y1: 38, x2: xSum, y2: cyMid - rSum - 2,
      stroke: sumCol, 'stroke-width': 2, 'stroke-dasharray': '4 3',
    }));
    var bTxt = svgEl('text', {
      x: xSum, y: 29, 'text-anchor': 'middle', fill: sumCol,
      'font-size': 11.5, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
    });
    bTxt.textContent = bias == null ? 'bias b' : 'bias b = ' + (bias >= 0 ? '+' + bias : String(bias));
    svg.appendChild(bTxt);

    // Summing node Σ
    var sumCircle = svgEl('circle', {
      cx: xSum, cy: cyMid, r: rSum, fill: bgNode, stroke: sumCol, 'stroke-width': 2.8,
    });
    svg.appendChild(sumCircle);
    var sumTxt = svgEl('text', {
      x: xSum, y: cyMid + 7, 'text-anchor': 'middle', fill: sumCol,
      'font-size': 21, 'font-weight': 900, 'font-family': 'system-ui, serif',
    });
    sumTxt.textContent = 'Σ';
    svg.appendChild(sumTxt);

    var zReadout = svgEl('text', {
      x: xSum, y: cyMid + rSum + 20, 'text-anchor': 'middle', fill: sumCol,
      'font-size': 11.5, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
    });
    svg.appendChild(zReadout);

    // Output node A
    var outCircle = svgEl('circle', {
      cx: xOut, cy: cyMid, r: rOut, fill: bgNode, stroke: edgeIdle, 'stroke-width': 2.6,
    });
    svg.appendChild(outCircle);
    var outLbl = svgEl('text', {
      x: xOut, y: cyMid + 5, 'text-anchor': 'middle', fill: ink,
      'font-size': 14.5, 'font-weight': 900, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    outLbl.textContent = 'A';
    svg.appendChild(outLbl);

    var aReadout = svgEl('text', {
      x: xOut, y: cyMid + rOut + 20, 'text-anchor': 'middle', fill: outCol,
      'font-size': 11.5, 'font-weight': 900, 'font-family': 'ui-monospace, monospace',
    });
    svg.appendChild(aReadout);

    var drawing = svgEl('g');
    while (svg.firstChild) drawing.appendChild(svg.firstChild);
    svg.appendChild(drawing);
    host.setAttribute('data-av-neuron', '');
    if (!document.querySelector('style[data-av-neuron-layout]')) {
      var style = document.createElement('style');
      style.setAttribute('data-av-neuron-layout', '');
      style.textContent = '@media(max-aspect-ratio:1/1){.h5-body>.st-canvas[data-av-neuron]{height:58vh;max-height:64vh;flex-shrink:0}}';
      document.head.appendChild(style);
    }
    var wasPortrait;
    function layout() {
      var portrait = window.matchMedia('(max-aspect-ratio:1/1)').matches;
      if (portrait === wasPortrait) return;
      wasPortrait = portrait;
      // Reorient the same paths and moving dots. Text and weight badges stay upright.
      svg.setAttribute('viewBox', portrait ? '-72 45 ' + (H + 144) + ' 382' : '0 0 ' + W + ' ' + H);
      drawing.setAttribute('transform', portrait ? 'matrix(0 1 -1 0 ' + H + ' 0)' : '');
      bTxt.textContent = (portrait ? 'b' : 'bias b') + (bias == null ? '' : ' = ' + bias);
      bTxt.setAttribute('x', portrait ? xSum - 40 : xSum);
      bTxt.setAttribute('y', portrait ? 69 : 29);
      bTxt.setAttribute('text-anchor', portrait ? 'start' : 'middle');
      drawing.querySelectorAll('text,rect').forEach(function (el) {
        var x = Number(el.getAttribute('x')), y = Number(el.getAttribute('y'));
        var isBadge = el.hasAttribute('data-av-weight');
        if (el.tagName.toLowerCase() === 'rect') {
          x += Number(el.getAttribute('width')) / 2;
          y += Number(el.getAttribute('height')) / 2;
        } else {
          var originalSize = Number(el.getAttribute('font-size'));
          el.style.fontSize = portrait ? (originalSize * 1.5) + 'px' : '';
          y -= originalSize * 0.32;
        }
        var rotation = 'rotate(-90 ' + x + ' ' + y + ')';
        var offset = '';
        if (portrait && isBadge) {
          offset = 'translate(0 ' + (y < cyMid ? -17 : 17) + ') ';
          if (el.tagName.toLowerCase() === 'rect') {
            rotation += ' translate(' + x + ' ' + y + ') scale(1.5 1.3) translate(' + (-x) + ' ' + (-y) + ')';
          }
        }
        var inValSide = el.getAttribute('data-av-inval');
        if (portrait && inValSide) {
          el.setAttribute('text-anchor', inValSide === 'low' ? 'start' : 'end');
          offset = 'translate(0 ' + (inValSide === 'low' ? -8 : 8) + ') ';
        } else if (inValSide) {
          el.setAttribute('text-anchor', 'middle');
        }
        if (el === zReadout || el === aReadout) el.setAttribute('text-anchor', portrait ? 'end' : 'middle');
        el.setAttribute('transform', portrait ? offset + rotation : '');
      });
    }
    host.appendChild(svg);

    var zDom = opts.zSelector ? document.querySelector(opts.zSelector) : null;
    var aDom = opts.aSelector ? document.querySelector(opts.aSelector) : null;

    function setProgress(p) {
      layout();
      var prog = clamp01(p);
      // Phase 1 (0 -> 0.45): Input weighted sum flows into Σ
      var p1 = clamp01(prog / 0.45);
      for (var j = 0; j < inEdges.length; j++) {
        var ed = inEdges[j];
        var d = inDots[j];
        if (p1 > 0.04 && p1 < 0.98) {
          d.setAttribute('cx', (ed.x1 + (ed.x2 - ed.x1) * p1).toFixed(1));
          d.setAttribute('cy', (ed.y1 + (ed.y2 - ed.y1) * p1).toFixed(1));
          d.setAttribute('opacity', '0.96');
        } else {
          d.setAttribute('opacity', '0');
        }
      }
      zReadout.textContent = zVal == null ? 'Z = Σ(wᵢxᵢ) + b' : prog < 0.45 ? 'Z = …' : readout('Z', zVal);
      if (zDom) zDom.textContent = zReadout.textContent;

      // Phase 2 (0.45 -> 0.80): Activation ReLU/Sigmoid flows from Σ -> A and reaches exact aVal by p=0.72!
      var p2 = clamp01((prog - 0.42) / 0.32);
      var activeOut = p2 > 0.08;
      outLine.setAttribute('stroke', activeOut ? outCol : edgeIdle);
      outCircle.setAttribute('stroke', p2 > 0.5 ? outCol : edgeIdle);
      outCircle.setAttribute('fill', p2 > 0.5 ? (dark ? 'rgba(16,185,129,0.22)' : 'rgba(5,150,105,0.14)') : bgNode);
      if (p2 > 0.04 && p2 < 0.98) {
        outDot.setAttribute('cx', (xSum + rSum + (xOut - rOut - (xSum + rSum)) * p2).toFixed(1));
        outDot.setAttribute('cy', String(cyMid));
        outDot.setAttribute('opacity', '0.96');
      } else {
        outDot.setAttribute('opacity', '0');
      }
      aReadout.textContent = aVal == null ? 'A = ' + actName + '(Z)' : prog < 0.74 ? 'A = …' : readout('A', aVal);
      aReadout.setAttribute('opacity', p2 > 0.05 ? '1' : '0.35');
      if (aDom) aDom.textContent = aReadout.textContent;
    }

    function readout(name, value) {
      var rounded = Number(value.toPrecision(6));
      return name + (rounded === value ? ' = ' : ' ≈ ') + rounded;
    }
    setProgress(0.8);
    return {
      setProgress: setProgress,
      update: setProgress,
      getValues: function () { return { z: zVal, a: aVal }; },
    };
  }

  // Recorded CLI output. Rendering and seeking never execute the displayed command.
  function terminal(target, opts) {
    var host = resolveEl(target);
    if (!host) return {setProgress:function () {}, update:function () {}};
    opts = opts || {};
    var source = opts.commands == null ? [] : opts.commands;
    if (!Array.isArray(source)) throw new Error('AlgoViz.terminal: danh sách lệnh không hợp lệ.');
    var commands = source.map(function (item) {
      if (!item || typeof item.cmd !== 'string' || !item.cmd.trim()) {
        throw new Error('AlgoViz.terminal: thiếu nội dung lệnh.');
      }
      var code = item.exitCode;
      if (code != null && !Number.isSafeInteger(code)) {
        if (typeof code !== 'string' || !/^-?\d+$/.test(code) || !Number.isSafeInteger(Number(code))) {
          throw new Error('AlgoViz.terminal: mã thoát không hợp lệ.');
        }
        code = Number(code);
      }
      var raw = item.output;
      var lines = raw == null || raw === '' ? [] : Array.isArray(raw) ? raw : [raw];
      return {cmd:item.cmd, code:code, lines:lines.flatMap(function (line) {
        return String(line).split(/\r?\n/);
      })};
    });
    var dark = detectDark(opts.dark);
    var ink = dark ? '#E2E8F0' : '#172033', chrome = dark ? '#1E293B' : '#E2E8F0';
    function element(parent, tag, style, text) {
      var el = document.createElement(tag);
      el.style.cssText = style;
      if (text !== undefined) el.textContent = text;
      parent.appendChild(el);
      return el;
    }
    host.replaceChildren();
    var shell = element(host, 'div', 'height:100%;max-height:62vh;min-height:min(100px,100%);box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;border:1px solid #64748B;border-radius:12px;background:' +
      (dark ? '#0B1120' : '#F8FAFC') + ';color:' + ink + ';font:var(--av-replay-font,14px)/1.5 ui-monospace,monospace;text-align:left');
    applyReplayTypography(shell);
    element(shell, 'div', 'flex:none;padding:6px 12px;background:' + chrome + ';overflow-wrap:anywhere;font:600 var(--av-replay-label,13px) system-ui', opts.title || 'Terminal');
    var screen = element(shell, 'div', 'flex:1 1 auto;min-height:0;padding:8px 12px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere');
    screen.setAttribute('data-av-transcript','');
    screen.tabIndex = 0;
    screen.setAttribute('aria-label','Bản ghi lệnh và đầu ra');
    var footer = element(shell, 'div', 'flex:none;padding:4px 12px;background:' + chrome + ';font:600 var(--av-replay-label,12px) system-ui');
    footer.setAttribute('data-av-status','');
    if (!commands.length) {
      footer.textContent = 'Chưa có bản ghi lệnh.';
      return {setProgress:function () {}, update:function () {}};
    }
    var entries = commands.map(function (command) {
      var block = element(screen, 'div', 'padding-bottom:6px');
      var commandLine = element(block, 'div', 'font-weight:700');
      element(commandLine, 'span', 'color:' + (dark ? '#38BDF8' : '#075985'), opts.prompt == null ? '$ ' : String(opts.prompt));
      var typed = element(commandLine, 'span', '');
      typed.setAttribute('data-av-command','');
      var output = command.lines.map(function (line) {
        var el = element(block, 'div', 'min-height:1.5em;padding-inline-start:10px;color:' +
          (command.code ? (dark ? '#FDA4AF' : '#9F1239') : ink), line);
        el.setAttribute('data-av-output','');
        return el;
      });
      var result = command.code == null ? null : element(block, 'div', 'font:600 var(--av-replay-label,11px) system-ui;opacity:.85', 'EXIT ' + command.code);
      if (result) result.setAttribute('data-av-result','');
      return {block:block, typed:typed, output:output, result:result, chars:Array.from(command.cmd)};
    });
    // Give every recorded output line its own reveal interval, including long transcripts.
    var lengths = entries.map(function (en) { return 3 + en.output.length; });
    var duration = lengths.reduce(function (a,b) { return a+b; },0);
    var previousTime;
    function setProgress(p) {
      var time = clamp01(p) * duration;
      var start = 0;
      var activeIndex = 0;
      var completed = false;
      entries.forEach(function (en,i) {
        var local = time - start, length = lengths[i];
        en.block.hidden = local < 0;
        var count = Math.round(en.chars.length * clamp01(local / 1.5));
        en.typed.textContent = en.chars.slice(0,count).join('');
        en.output.forEach(function (el,j) { el.hidden = local < 1.5 + j; });
        if (en.result) en.result.hidden = local < length - 0.75;
        if (local >= 0) {
          activeIndex = i;
          completed = local >= length - 0.75;
        }
        start += length;
      });
      var code = commands[activeIndex].code;
      var status = !completed ? 'Đang phát' : code == null ? 'Chưa ghi mã thoát' : 'EXIT ' + code;
      footer.textContent = 'Lệnh ' + (activeIndex+1) + '/' + entries.length + ' · ' + status;
      footer.style.color = completed && code ? (dark ? '#FDA4AF' : '#9F1239') : ink;
      if (previousTime !== time) screen.scrollTop = screen.scrollHeight;
      previousTime = time;
    }
    setProgress(1);
    return {setProgress:setProgress, update:setProgress};
  }

  /**
   * 7. AlgoViz.tactileRail(target, opts)
   * Braun/Rams 2D tactile conceptual instrument (inspired by Aaryan1524/Visualize Engine C, MIT):
   * - Recessed switchboard `strip` (index / keys / pipeline stages)
   * - Single-active-thread cubic Bézier `arcLink` connectors with gliding pulse orb
   * - Milled `track` with etched cavity numerals (01..0N), parabolic lift-arc reorder, and chamfered `evict ↘` drop-off
   * 100% deterministic window.__seek(p) compatible, Light & Dark theme aware.
   */
  function tactileRail(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);

    var ACCENTS = dark
      ? { orange: '#F2733B', cobalt: '#60A5FA', ember: '#F87171', teal: '#2DD4BF', gold: '#EAB308' }
      : { orange: '#E05A1E', cobalt: '#2563EB', ember: '#EF4444', teal: '#0D9488', gold: '#D69624' };

    var pal = dark
      ? {
          plateFill: '#121826',
          plateStroke: 'rgba(148,163,184,0.22)',
          wellFill: '#171E2E',
          wellStroke: 'rgba(148,163,184,0.16)',
          wellNum: 'rgba(203,213,225,0.40)',
          tileFill: '#1F293B',
          tileStroke: 'rgba(148,163,184,0.38)',
          tileInk: '#F8FAFC',
          tileSub: 'rgba(203,213,225,0.72)',
          emptyInk: 'rgba(148,163,184,0.45)',
          eyebrow: '#94A3B8',
          ink: '#F1F5F9',
          threadIdle: 'rgba(148,163,184,0.24)',
          evictLine: 'rgba(148,163,184,0.38)',
          badgeBg: 'rgba(15,23,42,0.92)',
        }
      : {
          plateFill: '#EFECE4',
          plateStroke: 'rgba(27,27,25,0.14)',
          wellFill: '#E6E2D8',
          wellStroke: 'rgba(27,27,25,0.13)',
          wellNum: 'rgba(27,27,25,0.36)',
          tileFill: '#FCFAF6',
          tileStroke: '#C9C5B9',
          tileInk: '#1B1B19',
          tileSub: 'rgba(27,27,25,0.54)',
          emptyInk: 'rgba(27,27,25,0.38)',
          eyebrow: '#57534E',
          ink: '#1C1917',
          threadIdle: 'rgba(27,27,25,0.16)',
          evictLine: 'rgba(27,27,25,0.26)',
          badgeBg: 'rgba(255,255,255,0.94)',
        };

    var steps = Array.isArray(opts.steps) && opts.steps.length > 0
      ? opts.steps
      : [
          {
            badge: 'PUT A · MISS',
            accent: 'cobalt',
            activeKey: 'A',
            tiles: [{ key: 'A', sub: '10' }, { key: 'B', sub: '20' }],
            note: 'Chèn phần tử mới vào đầu thanh ray',
          },
        ];

    // Derive full key list if caller omitted `keys`
    var keys = Array.isArray(opts.keys) && opts.keys.length > 0 ? opts.keys.map(String) : [];
    if (keys.length === 0) {
      var seenK = {};
      steps.forEach(function (st) {
        (st.tiles || []).forEach(function (t) {
          var k = String(t.key || t.label || '');
          if (k && !seenK[k]) { seenK[k] = true; keys.push(k); }
        });
        if (st.activeKey && !seenK[st.activeKey]) { seenK[st.activeKey] = true; keys.push(String(st.activeKey)); }
      });
    }
    keys = keys.slice(0, 8);
    var slots = Math.max(2, Math.min(6, Math.round(Number(opts.slots) || 4)));

    var W = 680;
    var H = 344;
    host.innerHTML = '';
    var hostCs = window.getComputedStyle ? window.getComputedStyle(host) : null;
    if (!hostCs || hostCs.position === 'static') host.style.position = 'relative';
    if (!host.clientHeight || host.clientHeight < 220) {
      host.style.minHeight = '280px';
    }
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      preserveAspectRatio: 'xMidYMid meet',
      'data-vendor-viz': 'tactileRail',
      style: 'position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible;',
    });
    host.appendChild(svg);

    function roundedRectPath(x, y, w, h, r) {
      var cr = Math.min(r, w * 0.5, h * 0.5);
      return 'M ' + (x + cr).toFixed(1) + ' ' + y.toFixed(1) +
        ' H ' + (x + w - cr).toFixed(1) +
        ' Q ' + (x + w).toFixed(1) + ' ' + y.toFixed(1) + ' ' + (x + w).toFixed(1) + ' ' + (y + cr).toFixed(1) +
        ' V ' + (y + h - cr).toFixed(1) +
        ' Q ' + (x + w).toFixed(1) + ' ' + (y + h).toFixed(1) + ' ' + (x + w - cr).toFixed(1) + ' ' + (y + h).toFixed(1) +
        ' H ' + (x + cr).toFixed(1) +
        ' Q ' + x.toFixed(1) + ' ' + (y + h).toFixed(1) + ' ' + x.toFixed(1) + ' ' + (y + h - cr).toFixed(1) +
        ' V ' + (y + cr).toFixed(1) +
        ' Q ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + (x + cr).toFixed(1) + ' ' + y.toFixed(1) + ' Z';
    }

    var defs = svgEl('defs', {});
    var filtId = 'tr-sh-' + Math.floor(Math.random() * 1e6);
    var filt = svgEl('filter', { id: filtId, x: '-15%', y: '-15%', width: '130%', height: '140%' });
    filt.appendChild(svgEl('feDropShadow', { dx: 0, dy: 3, stdDeviation: 3, 'flood-color': '#000000', 'flood-opacity': dark ? 0.36 : 0.11 }));
    defs.appendChild(filt);
    svg.appendChild(defs);

    // Top-right status pill & top-left eyebrow
    var stripEyebrow = svgEl('text', {
      x: 24, y: 26, fill: pal.eyebrow, 'font-size': 11, 'font-weight': 800, 'letter-spacing': '0.08em',
    });
    stripEyebrow.textContent = String(opts.stripLabel || 'SWITCHBOARD INDEX').toUpperCase();
    svg.appendChild(stripEyebrow);

    var badgeRect = svgEl('rect', {
      x: W - 226, y: 10, width: 204, height: 24, rx: 12,
      fill: pal.badgeBg, stroke: pal.plateStroke, 'stroke-width': 1.2,
    });
    svg.appendChild(badgeRect);
    var badgeTxt = svgEl('text', {
      x: W - 124, y: 26, fill: pal.ink, 'font-size': 11, 'font-weight': 800, 'text-anchor': 'middle',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    });
    svg.appendChild(badgeTxt);

    // 1. Top Strip Geometry
    var keyGap = 10;
    var keyW = Math.min(68, Math.floor((W - 88 - (keys.length - 1) * keyGap) / Math.max(1, keys.length)));
    var keyH = 40;
    var stripInnerW = keys.length * keyW + Math.max(0, keys.length - 1) * keyGap;
    var stripPadX = 14;
    var stripPadY = 9;
    var stripPlateW = stripInnerW + stripPadX * 2;
    var stripPlateX = Math.round((W - stripPlateW) * 0.5);
    var stripPlateY = 38;
    var stripPlateH = keyH + stripPadY * 2;

    svg.appendChild(svgEl('path', {
      d: roundedRectPath(stripPlateX, stripPlateY, stripPlateW, stripPlateH, 12),
      fill: pal.plateFill, stroke: pal.plateStroke, 'stroke-width': 1.2,
    }));

    var keyCenters = {};
    var keyNodes = {};
    keys.forEach(function (k, idx) {
      var kx = stripPlateX + stripPadX + idx * (keyW + keyGap);
      var ky = stripPlateY + stripPadY;
      keyCenters[k] = { x: kx + keyW * 0.5, bottomY: ky + keyH };
      var well = svgEl('path', {
        d: roundedRectPath(kx, ky, keyW, keyH, 8),
        fill: pal.wellFill, stroke: pal.wellStroke, 'stroke-width': 1,
      });
      svg.appendChild(well);

      var capG = svgEl('g', {});
      var capRect = svgEl('rect', {
        x: kx + 2, y: ky + 2, width: keyW - 4, height: keyH - 4, rx: 7,
        fill: pal.tileFill, stroke: pal.tileStroke, 'stroke-width': 1.2,
      });
      var led = svgEl('circle', { cx: kx + keyW - 10, cy: ky + 10, r: 3, fill: pal.threadIdle });
      var lbl = svgEl('text', {
        x: kx + keyW * 0.5, y: ky + keyH * 0.5 + 5,
        fill: pal.tileInk, 'font-size': 15, 'font-weight': 800, 'text-anchor': 'middle',
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      lbl.textContent = k;
      capG.appendChild(capRect);
      capG.appendChild(led);
      capG.appendChild(lbl);
      svg.appendChild(capG);
      keyNodes[k] = { g: capG, rect: capRect, led: led, lbl: lbl };
    });

    // 2. Bottom Milled Track Geometry (clean unobstructed Bézier corridor between y=96..184!)
    var hasEvict = Boolean(opts.evictLabel) || steps.some(function (s) { return Boolean(s.evicted); });
    var slotGap = 14;
    var slotW = Math.min(96, Math.floor((W - (hasEvict ? 168 : 96) - (slots - 1) * slotGap) / slots));
    var slotH = 68;
    var railInnerW = slots * slotW + Math.max(0, slots - 1) * slotGap;
    var railPadX = 16;
    var railPadY = 12;
    var railW = railInnerW + railPadX * 2;
    var railX = Math.round((W - railW) * 0.5 - (hasEvict ? 28 : 0));
    var railY = 186;
    var railH = slotH + railPadY * 2;

    if (opts.leftTick) {
      var lt = svgEl('text', {
        x: railX, y: railY + railH + 16, fill: pal.eyebrow, 'font-size': 10.5, 'font-weight': 700,
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      lt.textContent = String(opts.leftTick);
      svg.appendChild(lt);
    }
    if (opts.rightTick) {
      var rt = svgEl('text', {
        x: railX + railW, y: railY + railH + 16, fill: pal.eyebrow, 'font-size': 10.5, 'font-weight': 700,
        'text-anchor': 'end', 'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      rt.textContent = String(opts.rightTick);
      svg.appendChild(rt);
    }

    var trackEyebrow = svgEl('text', {
      x: railX + railW * 0.5, y: railY + railH + 34, fill: pal.eyebrow, 'font-size': 10, 'font-weight': 800,
      'letter-spacing': '0.08em', 'text-anchor': 'middle',
    });
    trackEyebrow.textContent = String(opts.trackLabel || 'RECENCY RAIL').toUpperCase();
    svg.appendChild(trackEyebrow);

    svg.appendChild(svgEl('path', {
      d: roundedRectPath(railX, railY, railW, railH, 14),
      fill: pal.plateFill, stroke: pal.plateStroke, 'stroke-width': 1.2,
    }));

    var slotPos = [];
    for (var si = 0; si < slots; si++) {
      var sx = railX + railPadX + si * (slotW + slotGap);
      var sy = railY + railPadY;
      slotPos.push({ x: sx, y: sy, cx: sx + slotW * 0.5, topY: sy });
      svg.appendChild(svgEl('path', {
        d: roundedRectPath(sx, sy, slotW, slotH, 10),
        fill: pal.wellFill, stroke: pal.wellStroke, 'stroke-width': 1,
      }));
      var numLbl = svgEl('text', {
        x: sx + 8, y: sy + 16, fill: pal.wellNum, 'font-size': 10, 'font-weight': 700,
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      numLbl.textContent = '0' + (si + 1);
      svg.appendChild(numLbl);
      if (si < slots - 1) {
        var arrowTxt = svgEl('text', {
          x: sx + slotW + slotGap * 0.5, y: sy + slotH * 0.5 + 4,
          fill: pal.wellNum, 'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle',
        });
        arrowTxt.textContent = '↔';
        svg.appendChild(arrowTxt);
      }
    }

    // Optional chamfered right eviction drop-off ramp
    if (hasEvict) {
      var ex = railX + railW + 10;
      svg.appendChild(svgEl('path', {
        d: 'M ' + ex + ' ' + (railY + 14) + ' L ' + (ex + 18) + ' ' + (railY + 14) + ' L ' + (ex + 40) + ' ' + (railY + railH - 8),
        fill: 'none', stroke: pal.evictLine, 'stroke-width': 1.6, 'stroke-dasharray': '4 3',
      }));
      var evLbl = svgEl('text', {
        x: ex + 10, y: railY + 8, fill: pal.eyebrow, 'font-size': 10, 'font-weight': 700,
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      evLbl.textContent = String(opts.evictLabel || 'evict ↘');
      svg.appendChild(evLbl);
    }

    // Dynamic layers: Bézier tension threads (middle) + ceramic tiles (bottom)
    var arcLayer = svgEl('g', { class: 'tr-arcs' });
    var tileLayer = svgEl('g', { class: 'tr-tiles' });
    svg.appendChild(arcLayer);
    svg.appendChild(tileLayer);

    // Concise live explanation bar at bottom
    var noteTxt = svgEl('text', {
      x: W * 0.5, y: H - 10, fill: pal.ink, 'font-size': 12.2, 'font-weight': 700, 'text-anchor': 'middle',
    });
    svg.appendChild(noteTxt);

    function bezierPoint(p0x, p0y, c1x, c1y, c2x, c2y, p3x, p3y, u) {
      var m = 1 - u;
      return {
        x: m * m * m * p0x + 3 * m * m * u * c1x + 3 * m * u * u * c2x + u * u * u * p3x,
        y: m * m * m * p0y + 3 * m * m * u * c1y + 3 * m * u * u * c2y + u * u * u * p3y,
      };
    }

    function drawCeramicTile(x, y, w, h, keyStr, subStr, accentHex, isActive, opacity, rotDeg) {
      var g = svgEl('g', {
        transform: rotDeg
          ? 'translate(' + (x + w * 0.5).toFixed(1) + ',' + (y + h * 0.5).toFixed(1) + ') rotate(' + rotDeg.toFixed(1) + ') translate(' + (-w * 0.5).toFixed(1) + ',' + (-h * 0.5).toFixed(1) + ')'
          : 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')',
        opacity: opacity.toFixed(3),
      });
      g.appendChild(svgEl('rect', {
        x: 0, y: 0, width: w, height: h, rx: 10,
        fill: pal.tileFill,
        stroke: isActive && accentHex ? accentHex : pal.tileStroke,
        'stroke-width': isActive ? 2.4 : 1.3,
        filter: 'url(#' + filtId + ')',
      }));
      if (isActive && accentHex) {
        g.appendChild(svgEl('rect', { x: 8, y: 5, width: w - 16, height: 3, rx: 1.5, fill: accentHex }));
      }
      var kTxt = svgEl('text', {
        x: w * 0.5, y: subStr ? h * 0.48 : h * 0.56,
        fill: pal.tileInk, 'font-size': 18, 'font-weight': 800, 'text-anchor': 'middle',
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      kTxt.textContent = keyStr;
      g.appendChild(kTxt);
      if (subStr) {
        var sTxt = svgEl('text', {
          x: w * 0.5, y: h * 0.77,
          fill: isActive && accentHex ? accentHex : pal.tileSub,
          'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle',
          'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
        });
        sTxt.textContent = subStr;
        g.appendChild(sTxt);
      }
      tileLayer.appendChild(g);
    }

    function setProgress(p) {
      var t = clamp01(p);
      var n = steps.length;
      var syncedStarts = (typeof window !== 'undefined' && Array.isArray(window.__SIM_PHASE_STARTS__) && window.__SIM_PHASE_STARTS__.length === n)
        ? window.__SIM_PHASE_STARTS__
        : null;
      var stepIdx = 0;
      var local = 1;
      if (syncedStarts) {
        for (var si = 0; si < n; si++) {
          if (t >= syncedStarts[si]) stepIdx = si;
        }
        var spanStart = syncedStarts[stepIdx];
        var spanEnd = stepIdx + 1 < n ? syncedStarts[stepIdx + 1] : 1;
        local = spanEnd > spanStart ? clamp01((t - spanStart) / (spanEnd - spanStart)) : 1;
      } else {
        // Map [0..0.75] smoothly across all steps so final step settles cleanly before 0.76 verifier check
        var scaled = Math.min(n - 0.0001, (t / 0.76) * n);
        stepIdx = Math.max(0, Math.min(n - 1, Math.floor(scaled)));
        local = Math.min(1, scaled - stepIdx);
      }
      // Smooth spring-like ease for tile motion (completes inside first 65% of step slot)
      var moveU = Math.min(1, local / 0.65);
      var ease = 1 - Math.pow(1 - moveU, 3);

      var cur = steps[stepIdx];
      var prev = stepIdx > 0 ? steps[stepIdx - 1] : null;
      var accentHex = ACCENTS[cur.accent] || cur.accent || ACCENTS.orange;

      // Update status badge & footer note
      badgeTxt.textContent = cur.badge ? String(cur.badge) : ('Bước ' + (stepIdx + 1) + '/' + n);
      badgeRect.setAttribute('stroke', accentHex);
      noteTxt.textContent = cur.note ? String(cur.note) : '';

      var curTiles = Array.isArray(cur.tiles) ? cur.tiles.slice(0, slots) : [];
      var prevIndexMap = {};
      if (prev && Array.isArray(prev.tiles)) {
        prev.tiles.forEach(function (pt, pi) {
          prevIndexMap[String(pt.key || pt.label || '')] = pi;
        });
      }
      var inTrackSet = {};
      curTiles.forEach(function (ct) { inTrackSet[String(ct.key || ct.label || '')] = true; });

      // Update top switchboard keycaps
      keys.forEach(function (k) {
        var kn = keyNodes[k];
        if (!kn) return;
        var isAct = String(cur.activeKey || '') === k;
        var isOcc = Boolean(inTrackSet[k]);
        kn.g.setAttribute('transform', isAct ? 'translate(0, 2.5)' : 'translate(0, 0)');
        kn.rect.setAttribute('fill', isOcc || isAct ? pal.tileFill : pal.wellFill);
        kn.rect.setAttribute('stroke', isAct ? accentHex : (isOcc ? pal.tileStroke : pal.wellStroke));
        kn.rect.setAttribute('stroke-width', isAct ? '2.2' : '1.2');
        kn.lbl.setAttribute('fill', isOcc || isAct ? pal.tileInk : pal.emptyInk);
        kn.led.setAttribute('fill', isAct ? accentHex : (isOcc ? (dark ? 'rgba(236,234,226,0.45)' : 'rgba(27,27,25,0.34)') : 'transparent'));
      });

      while (arcLayer.firstChild) arcLayer.removeChild(arcLayer.firstChild);
      while (tileLayer.firstChild) tileLayer.removeChild(tileLayer.firstChild);

      // Compute interpolated tile positions (parabolic lift-arc when promoted!) & render arcs + tiles
      curTiles.forEach(function (ct, ci) {
        var kStr = String(ct.key || ct.label || '');
        var subStr = ct.sub != null ? String(ct.sub) : (ct.value != null ? String(ct.value) : '');
        var isAct = String(cur.activeKey || '') === kStr;
        var targetSlot = slotPos[ci];
        if (!targetSlot) return;

        var drawX = targetSlot.x;
        var drawY = targetSlot.y;
        var drawOp = 1;
        if (prev && Object.prototype.hasOwnProperty.call(prevIndexMap, kStr)) {
          var fromIdx = prevIndexMap[kStr];
          if (fromIdx !== ci && slotPos[fromIdx]) {
            drawX = slotPos[fromIdx].x + (targetSlot.x - slotPos[fromIdx].x) * ease;
            // Promoted leftward tiles arc UPWARD over neighboring tiles!
            var lift = fromIdx > ci ? -28 * Math.sin(Math.PI * ease) : 0;
            drawY = targetSlot.y + lift;
          }
        } else if (prev && isAct) {
          // Newly inserted tile drops gently from above
          drawY = targetSlot.y - (1 - ease) * 24;
          drawOp = 0.25 + 0.75 * ease;
        }

        // Cubic Bézier tension thread from top switchboard keycap -> live tile top center
        var kc = keyCenters[kStr];
        if (kc) {
          var p0x = kc.x, p0y = kc.bottomY + 2;
          var p3x = drawX + slotW * 0.5, p3y = drawY - 2;
          var midY = (p0y + p3y) * 0.5;
          var dStr = 'M ' + p0x.toFixed(1) + ' ' + p0y.toFixed(1) +
            ' C ' + p0x.toFixed(1) + ' ' + midY.toFixed(1) + ', ' +
            p3x.toFixed(1) + ' ' + midY.toFixed(1) + ', ' +
            p3x.toFixed(1) + ' ' + p3y.toFixed(1);
          arcLayer.appendChild(svgEl('path', {
            d: dStr,
            fill: 'none',
            stroke: isAct ? accentHex : pal.threadIdle,
            'stroke-width': isAct ? 2.4 : 1.2,
            'stroke-linecap': 'round',
          }));
          if (isAct) {
            var pulseU = Math.min(0.96, 0.14 + local * 0.82);
            var bp = bezierPoint(p0x, p0y, p0x, midY, p3x, midY, p3x, p3y, pulseU);
            arcLayer.appendChild(svgEl('circle', {
              cx: bp.x.toFixed(1), cy: bp.y.toFixed(1), r: 5.5,
              fill: pal.tileFill, stroke: accentHex, 'stroke-width': 2.2,
            }));
          }
        }

        drawCeramicTile(drawX + 2, drawY + 2, slotW - 4, slotH - 4, kStr, subStr, accentHex, isAct, drawOp, 0);
      });

      // Evicted ceramic tile dropping off right chamfered edge
      if (cur.evicted && slotPos[slots - 1]) {
        var lastS = slotPos[slots - 1];
        var evX = lastS.x + slotW + 18 + ease * 26;
        var evY = lastS.y + ease * 26;
        var evOp = Math.max(0.32, 1 - ease * 0.55);
        var evK = String(cur.evicted.key || cur.evicted.label || '');
        var evSub = cur.evicted.sub != null ? String(cur.evicted.sub) : '';
        drawCeramicTile(evX, evY, Math.min(64, slotW - 8), slotH - 12, evK, evSub, ACCENTS.ember, true, evOp, 8 + ease * 10);
      }
    }

    setProgress(0.88);
    return { setProgress: setProgress, update: setProgress, svg: svg };
  }

  /**
   * 8. AlgoViz.tactileFlow(target, opts)
   * Braun/Rams 2D tactile protocol & system-flow instrument (inspired by Aaryan1524/Visualize Engine C flowPipe + stageNode).
   * Ideal for TCP/TLS Handshake, HTTP/gRPC, OAuth2/JWT, Multi-Agent orchestration, Microservices, Retry/Backoff, Raft.
   * Automatically reads window.__SIM_PHASE_STARTS__ when steps.length matches chapter count.
   */
  function tactileFlow(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var W = 640, H = 340;
    host.innerHTML = '';
    if (host.clientHeight < 140) host.style.minHeight = '270px';

    var ACCENTS = {
      orange: '#E05A1E',
      cobalt: '#2563EB',
      ember: '#EF4444',
      teal: '#0D9488',
      gold: '#D69624',
    };
    var pal = dark
      ? {
          plateFill: '#1B1F27',
          plateStroke: 'rgba(255,255,255,0.12)',
          wellFill: '#12151B',
          wellStroke: 'rgba(255,255,255,0.08)',
          tileFill: '#242A35',
          tileStroke: 'rgba(255,255,255,0.16)',
          tileInk: '#F8FAFC',
          subInk: '#94A3B8',
          eyebrow: '#94A3B8',
          pipeIdle: 'rgba(148,163,184,0.22)',
          ink: '#F8FAFC',
          badgeBg: '#1E2430',
        }
      : {
          plateFill: '#EBE8E0',
          plateStroke: 'rgba(24,24,27,0.12)',
          wellFill: '#DFDCD2',
          wellStroke: 'rgba(24,24,27,0.10)',
          tileFill: '#FFFFFF',
          tileStroke: 'rgba(24,24,27,0.16)',
          tileInk: '#18181B',
          subInk: '#64748B',
          eyebrow: '#64748B',
          pipeIdle: 'rgba(100,116,139,0.24)',
          ink: '#18181B',
          badgeBg: '#FFFFFF',
        };

    var rawNodes = Array.isArray(opts.nodes) && opts.nodes.length >= 2
      ? opts.nodes.slice(0, 5)
      : [
          { id: 'client', badge: 'CLIENT', title: 'Client', sub: 'Requester' },
          { id: 'gateway', badge: 'GATEWAY', title: 'Gateway', sub: 'Router' },
          { id: 'server', badge: 'SERVER', title: 'Server', sub: 'Handler' },
        ];
    var nodes = rawNodes.map(function (n, idx) {
      return {
        id: String((n && n.id) || ('n' + idx)),
        badge: String((n && n.badge) || ('NODE ' + (idx + 1))).slice(0, 16),
        title: String((n && (n.title || n.label)) || ('Trạm ' + (idx + 1))).slice(0, 24),
        sub: n && n.sub != null ? String(n.sub).slice(0, 36) : '',
      };
    });

    var rawSteps = Array.isArray(opts.steps) && opts.steps.length > 0
      ? opts.steps
      : [
          {
            badge: 'STEP 01',
            accent: 'cobalt',
            from: nodes[0].id,
            to: nodes[nodes.length - 1].id,
            packet: 'REQUEST',
            note: 'Khởi tạo luồng truyền giữa các thành phần',
          },
        ];

    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      style: 'width:100%;height:100%;display:block;font-family:Be Vietnam Pro,system-ui,sans-serif;',
    });
    host.appendChild(svg);

    var eyebrow = svgEl('text', {
      x: 24, y: 26, fill: pal.eyebrow, 'font-size': 10.5, 'font-weight': 800, 'letter-spacing': '0.08em',
    });
    eyebrow.textContent = String(opts.title || opts.stripLabel || 'SYSTEM FLOW · PROTOCOL').toUpperCase().slice(0, 44);
    svg.appendChild(eyebrow);

    var badgeRect = svgEl('rect', {
      x: W - 214, y: 10, width: 190, height: 24, rx: 12,
      fill: pal.badgeBg, stroke: pal.plateStroke, 'stroke-width': 1.2,
    });
    svg.appendChild(badgeRect);
    var badgeTxt = svgEl('text', {
      x: W - 119, y: 26, fill: pal.ink, 'font-size': 10.5, 'font-weight': 800, 'text-anchor': 'middle',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    });
    svg.appendChild(badgeTxt);

    // Compute clean horizontal station geometry
    var nCount = nodes.length;
    var sidePad = 24;
    var nodeGap = nCount <= 3 ? 28 : 16;
    var nodeW = Math.min(168, Math.floor((W - sidePad * 2 - (nCount - 1) * nodeGap) / nCount));
    var nodeH = 92;
    var totalBusW = nCount * nodeW + (nCount - 1) * nodeGap;
    var startX = Math.round((W - totalBusW) * 0.5);
    var nodeY = 52;

    // Milled chassis tray behind stations
    svg.appendChild(svgEl('rect', {
      x: startX - 10, y: nodeY - 10, width: totalBusW + 20, height: nodeH + 20, rx: 16,
      fill: pal.plateFill, stroke: pal.plateStroke, 'stroke-width': 1.2,
    }));

    // Milled flow-pipe corridor tray below stations
    var pipeTrayY = 178;
    var pipeTrayH = 108;
    svg.appendChild(svgEl('rect', {
      x: startX - 10, y: pipeTrayY, width: totalBusW + 20, height: pipeTrayH, rx: 14,
      fill: pal.wellFill, stroke: pal.wellStroke, 'stroke-width': 1.1,
    }));

    var nodeMap = {};
    var nodeViews = {};
    nodes.forEach(function (n, idx) {
      var nx = startX + idx * (nodeW + nodeGap);
      var cx = nx + nodeW * 0.5;
      nodeMap[n.id] = { x: nx, y: nodeY, w: nodeW, h: nodeH, cx: cx, bottomY: nodeY + nodeH, idx: idx };

      // Passive vertical port stub into pipe corridor
      svg.appendChild(svgEl('line', {
        x1: cx, y1: nodeY + nodeH, x2: cx, y2: pipeTrayY + pipeTrayH - 18,
        stroke: pal.pipeIdle, 'stroke-width': 2, 'stroke-dasharray': '4 4',
      }));
      svg.appendChild(svgEl('circle', { cx: cx, cy: nodeY + nodeH + 3, r: 3.5, fill: pal.pipeIdle }));

      var g = svgEl('g', {});
      var card = svgEl('rect', {
        x: nx, y: nodeY, width: nodeW, height: nodeH, rx: 12,
        fill: pal.tileFill, stroke: pal.tileStroke, 'stroke-width': 1.5,
      });
      var led = svgEl('circle', { cx: nx + nodeW - 14, cy: nodeY + 16, r: 4, fill: pal.pipeIdle });
      var bdg = svgEl('text', {
        x: nx + 12, y: nodeY + 20, fill: pal.eyebrow, 'font-size': 9.5, 'font-weight': 800,
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace', 'letter-spacing': '0.06em',
      });
      bdg.textContent = n.badge;
      var ttl = svgEl('text', {
        x: cx, y: nodeY + 52, fill: pal.tileInk, 'font-size': nCount >= 5 ? 11.5 : 13, 'font-weight': 800,
        'text-anchor': 'middle',
      });
      ttl.textContent = n.title;
      var sub = svgEl('text', {
        x: cx, y: nodeY + 72, fill: pal.subInk, 'font-size': n.sub.length > 30 ? 7.6 : (n.sub.length > 24 ? 8.5 : 9.8), 'font-weight': 600,
        'text-anchor': 'middle', 'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      sub.textContent = n.sub;
      g.appendChild(card);
      g.appendChild(led);
      g.appendChild(bdg);
      g.appendChild(ttl);
      g.appendChild(sub);
      svg.appendChild(g);
      nodeViews[n.id] = { g: g, card: card, led: led, bdg: bdg };
    });

    // Passive horizontal conduit guide rails
    if (nCount >= 2) {
      var xLeft = nodeMap[nodes[0].id].cx;
      var xRight = nodeMap[nodes[nCount - 1].id].cx;
      svg.appendChild(svgEl('line', { x1: xLeft, y1: pipeTrayY + 34, x2: xRight, y2: pipeTrayY + 34, stroke: pal.pipeIdle, 'stroke-width': 2 }));
      svg.appendChild(svgEl('line', { x1: xLeft, y1: pipeTrayY + 76, x2: xRight, y2: pipeTrayY + 76, stroke: pal.pipeIdle, 'stroke-width': 2 }));
    }

    var pipeLayer = svgEl('g', { class: 'tf-pipes' });
    svg.appendChild(pipeLayer);

    var noteEl = svgEl('text', {
      x: W * 0.5, y: H - 16, fill: pal.ink, 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle',
    });
    svg.appendChild(noteEl);

    function resolveNode(ref, fallbackIdx) {
      if (ref != null && nodeMap[String(ref)]) return nodeMap[String(ref)];
      if (typeof ref === 'number' && nodes[ref]) return nodeMap[nodes[ref].id];
      return nodeMap[nodes[Math.max(0, Math.min(nCount - 1, fallbackIdx))].id];
    }

    function buildOrthoPipe(x1, yTop, x2, laneY) {
      var dir = x2 >= x1 ? 1 : -1;
      var r = Math.min(12, Math.abs(x2 - x1) * 0.25, Math.abs(laneY - yTop) * 0.4);
      if (Math.abs(x2 - x1) < 6) {
        return 'M ' + x1 + ' ' + yTop + ' L ' + x1 + ' ' + laneY + ' L ' + x2 + ' ' + yTop;
      }
      return (
        'M ' + x1.toFixed(1) + ' ' + yTop.toFixed(1) +
        ' L ' + x1.toFixed(1) + ' ' + (laneY - r).toFixed(1) +
        ' Q ' + x1.toFixed(1) + ' ' + laneY.toFixed(1) + ' ' + (x1 + dir * r).toFixed(1) + ' ' + laneY.toFixed(1) +
        ' L ' + (x2 - dir * r).toFixed(1) + ' ' + laneY.toFixed(1) +
        ' Q ' + x2.toFixed(1) + ' ' + laneY.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + (laneY - r).toFixed(1) +
        ' L ' + x2.toFixed(1) + ' ' + (yTop + 8).toFixed(1)
      );
    }

    function setProgress(p) {
      var prog = clamp01(Number(p) || 0);
      var synced = typeof window !== 'undefined' && Array.isArray(window.__SIM_PHASE_STARTS__) && window.__SIM_PHASE_STARTS__.length === rawSteps.length
        ? window.__SIM_PHASE_STARTS__
        : null;
      var stepIdx = 0;
      var local = 0;
      if (synced) {
        for (var si = 0; si < synced.length; si++) {
          if (prog >= synced[si]) stepIdx = si;
        }
        var s0 = synced[stepIdx] || 0;
        var s1 = stepIdx + 1 < synced.length ? synced[stepIdx + 1] : 1;
        local = clamp01((prog - s0) / Math.max(0.001, s1 - s0));
      } else {
        var scaled = prog * rawSteps.length;
        stepIdx = Math.min(rawSteps.length - 1, Math.floor(scaled));
        local = clamp01(scaled - stepIdx);
      }
      var cur = rawSteps[stepIdx];
      var accentHex = ACCENTS[cur.accent] || (typeof cur.accent === 'string' && cur.accent[0] === '#' ? cur.accent : ACCENTS.cobalt);
      var fromN = resolveNode(cur.from, 0);
      var toN = resolveNode(cur.to, nCount - 1);

      badgeTxt.textContent = String(cur.badge || ('STEP 0' + (stepIdx + 1))).slice(0, 26);
      badgeRect.setAttribute('stroke', accentHex);
      noteEl.textContent = String(cur.note || '').slice(0, 78);

      var activeSet = {};
      if (Array.isArray(cur.activeNodes) && cur.activeNodes.length > 0) {
        cur.activeNodes.forEach(function (id) { activeSet[String(id)] = true; });
      } else {
        activeSet[nodes[fromN.idx].id] = true;
        activeSet[nodes[toN.idx].id] = true;
      }

      nodes.forEach(function (n) {
        var nv = nodeViews[n.id];
        var isAct = Boolean(activeSet[n.id]);
        nv.g.setAttribute('opacity', isAct ? '1' : '0.46');
        nv.card.setAttribute('stroke', isAct ? accentHex : pal.tileStroke);
        nv.card.setAttribute('stroke-width', isAct ? '2.4' : '1.4');
        nv.led.setAttribute('fill', isAct ? accentHex : pal.pipeIdle);
        nv.bdg.setAttribute('fill', isAct ? accentHex : pal.eyebrow);
      });

      while (pipeLayer.firstChild) pipeLayer.removeChild(pipeLayer.firstChild);

      var isReverse = toN.cx < fromN.cx;
      var laneY = isReverse ? pipeTrayY + 76 : pipeTrayY + 34;
      var dStr = buildOrthoPipe(fromN.cx, nodeY + nodeH + 2, toN.cx, laneY);

      // Highlighted orthogonal conduit
      pipeLayer.appendChild(svgEl('path', {
        d: dStr, fill: 'none', stroke: accentHex, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      }));

      // Target arrow head entering destination port
      var ax = toN.cx, ay = nodeY + nodeH + 4;
      pipeLayer.appendChild(svgEl('polygon', {
        points: ax + ',' + ay + ' ' + (ax - 5.5) + ',' + (ay + 10) + ' ' + (ax + 5.5) + ',' + (ay + 10),
        fill: accentHex,
      }));
      pipeLayer.appendChild(svgEl('circle', {
        cx: fromN.cx, cy: nodeY + nodeH + 3, r: 4.5, fill: accentHex,
      }));

      // Smoothly traveling packet capsule + trailing glowing pulse beads along the conduit
      var ease = local < 0.5 ? 2 * local * local : 1 - Math.pow(-2 * local + 2, 2) / 2;
      var travel = 0.14 + ease * 0.72;
      var pktX = fromN.cx + (toN.cx - fromN.cx) * travel;
      var pktLabel = String(cur.packet || cur.badge || 'DATA').slice(0, 34);
      var pktFont = pktLabel.length > 24 ? 9.5 : 10.5;
      var pktW = Math.max(82, Math.min(256, pktLabel.length * (pktFont * 0.64) + 26));
      var pktH = 27;

      // Trailing luminous pulse beads showing direction of packet flow
      for (var bi = 1; bi <= 3; bi++) {
        var bFrac = Math.max(0.04, travel - bi * 0.09);
        var bx = fromN.cx + (toN.cx - fromN.cx) * bFrac;
        pipeLayer.appendChild(svgEl('circle', {
          cx: bx.toFixed(1),
          cy: laneY.toFixed(1),
          r: (4.2 - bi * 0.8).toFixed(1),
          fill: accentHex,
          opacity: (0.75 - bi * 0.2).toFixed(2),
        }));
      }

      pipeLayer.appendChild(svgEl('rect', {
        x: (pktX - pktW * 0.5).toFixed(1),
        y: (laneY - pktH * 0.5).toFixed(1),
        width: pktW.toFixed(1),
        height: pktH,
        rx: 13.5,
        fill: pal.tileFill,
        stroke: accentHex,
        'stroke-width': 2.0,
      }));
      var pktTxt = svgEl('text', {
        x: pktX.toFixed(1),
        y: (laneY + 4).toFixed(1),
        fill: pal.tileInk,
        'font-size': 10.5,
        'font-weight': 800,
        'text-anchor': 'middle',
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      pktTxt.textContent = (isReverse ? '← ' : '') + pktLabel + (isReverse ? '' : ' →');
      pipeLayer.appendChild(pktTxt);
    }

    setProgress(0.85);
    return { setProgress: setProgress, update: setProgress, svg: svg };
  }

  /* ============================================================================
   * 9. AlgoViz.gridSearch — 2D Pathfinding Maze / Grid Visualizer (BFS · DFS · A*)
   * Runs genuine deterministic BFS / DFS / A* on the grid so every explored cell,
   * frontier wave, f=g+h score, and shortest path is 100% mathematically accurate.
   * ============================================================================ */
  function gridSearch(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var algo = String(opts.algorithm || 'astar').toLowerCase();
    if (algo === 'a*' || algo === 'a-star') algo = 'astar';
    if (algo !== 'bfs' && algo !== 'dfs' && algo !== 'astar') algo = 'astar';

    var rows = Math.max(3, Math.min(8, Number(opts.rows) || 5));
    var cols = Math.max(4, Math.min(11, Number(opts.cols) || 8));
    var start = Array.isArray(opts.start) && opts.start.length >= 2
      ? [Math.max(0, Math.min(rows - 1, Number(opts.start[0]) || 0)), Math.max(0, Math.min(cols - 1, Number(opts.start[1]) || 0))]
      : [0, 0];
    var goal = Array.isArray(opts.goal) && opts.goal.length >= 2
      ? [Math.max(0, Math.min(rows - 1, Number(opts.goal[0]) || 0)), Math.max(0, Math.min(cols - 1, Number(opts.goal[1]) || 0))]
      : [rows - 1, cols - 1];
    if (start[0] === goal[0] && start[1] === goal[1]) goal = [rows - 1, cols - 1];

    var wallSet = {};
    var rawWalls = Array.isArray(opts.walls) ? opts.walls : [[0, 3], [1, 3], [2, 3], [3, 1], [3, 5], [2, 5]];
    for (var wi = 0; wi < rawWalls.length; wi++) {
      var w = rawWalls[wi];
      if (!Array.isArray(w) || w.length < 2) continue;
      var wr = Number(w[0]), wc = Number(w[1]);
      if (wr === start[0] && wc === start[1]) continue;
      if (wr === goal[0] && wc === goal[1]) continue;
      if (wr >= 0 && wr < rows && wc >= 0 && wc < cols) wallSet[wr + ',' + wc] = true;
    }

    function keyOf(r, c) { return r + ',' + c; }
    function heuristic(r, c) {
      var dr = Math.abs(r - goal[0]), dc = Math.abs(c - goal[1]);
      if (opts.heuristic === 'euclidean') return Math.round(Math.hypot(dr, dc) * 10) / 10;
      return dr + dc;
    }

    // Run actual BFS / DFS / A* to record truthful step-by-step snapshots
    var dirs = [[-1, 0], [0, 1], [1, 0], [0, -1]];
    var steps = [];
    var visited = {};
    var parent = {};
    var gScore = {};
    var fScore = {};
    var startKey = keyOf(start[0], start[1]);
    var goalKey = keyOf(goal[0], goal[1]);
    gScore[startKey] = 0;
    fScore[startKey] = heuristic(start[0], start[1]);

    var frontier = [startKey];
    var inFrontier = {};
    inFrontier[startKey] = true;
    var found = false;

    function cloneObj(o) {
      var c = {};
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) c[k] = o[k];
      return c;
    }

    var guard = 0;
    while (frontier.length > 0 && guard < 180) {
      guard += 1;
      var curKey;
      if (algo === 'bfs') {
        curKey = frontier.shift();
      } else if (algo === 'dfs') {
        curKey = frontier.pop();
      } else {
        var bestIdx = 0;
        for (var fi = 1; fi < frontier.length; fi++) {
          var fk = frontier[fi], bk = frontier[bestIdx];
          var fv = fScore[fk], bv = fScore[bk];
          if (fv < bv || (fv === bv && (fScore[fk] - gScore[fk]) < (fScore[bk] - gScore[bk]))) {
            bestIdx = fi;
          }
        }
        curKey = frontier.splice(bestIdx, 1)[0];
      }
      delete inFrontier[curKey];
      if (visited[curKey]) continue;
      visited[curKey] = Object.keys(visited).length + 1;

      var parts = curKey.split(',');
      var cr = Number(parts[0]), cc = Number(parts[1]);

      if (curKey === goalKey) {
        found = true;
        steps.push({
          current: curKey,
          visited: cloneObj(visited),
          frontier: cloneObj(inFrontier),
          g: cloneObj(gScore),
          f: cloneObj(fScore),
          found: true,
        });
        break;
      }

      for (var di = 0; di < dirs.length; di++) {
        var nr = cr + dirs[di][0], nc = cc + dirs[di][1];
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        var nk = keyOf(nr, nc);
        if (wallSet[nk] || visited[nk]) continue;
        var tentativeG = (gScore[curKey] || 0) + 1;
        if (algo === 'astar') {
          if (gScore[nk] === undefined || tentativeG < gScore[nk]) {
            parent[nk] = curKey;
            gScore[nk] = tentativeG;
            fScore[nk] = tentativeG + heuristic(nr, nc);
            if (!inFrontier[nk]) {
              frontier.push(nk);
              inFrontier[nk] = true;
            }
          }
        } else if (!inFrontier[nk]) {
          parent[nk] = curKey;
          gScore[nk] = tentativeG;
          fScore[nk] = tentativeG + heuristic(nr, nc);
          frontier.push(nk);
          inFrontier[nk] = true;
        }
      }

      steps.push({
        current: curKey,
        visited: cloneObj(visited),
        frontier: cloneObj(inFrontier),
        g: cloneObj(gScore),
        f: cloneObj(fScore),
        found: false,
      });
    }

    var pathKeys = [];
    if (found) {
      var pk = goalKey;
      while (pk) {
        pathKeys.unshift(pk);
        pk = parent[pk];
      }
    }

    var pal = dark ? {
      bg: '#0B1220', card: '#111A2E', border: '#24324A', ink: '#F8FAFC', muted: '#94A3B8',
      cellBg: '#162238', cellStroke: '#293A57', wallBg: '#334155', wallHatch: '#475569',
      visitedBg: 'rgba(14,165,233,0.24)', visitedStroke: '#38BDF8',
      frontierBg: 'rgba(245,158,11,0.20)', frontierStroke: '#F59E0B',
      currentBg: 'rgba(139,92,246,0.34)', currentStroke: '#A78BFA',
      startBg: '#2563EB', goalBg: '#059669', pathStroke: '#34D399',
    } : {
      bg: '#F8FAFC', card: '#FFFFFF', border: '#CBD5E1', ink: '#0F172A', muted: '#475569',
      cellBg: '#FFFFFF', cellStroke: '#CBD5E1', wallBg: '#475569', wallHatch: '#64748B',
      visitedBg: '#E0F2FE', visitedStroke: '#0284C7',
      frontierBg: '#FEF3C7', frontierStroke: '#D97706',
      currentBg: '#EDE9FE', currentStroke: '#7C3AED',
      startBg: '#1D4ED8', goalBg: '#059669', pathStroke: '#059669',
    };

    var W = 760, H = 365;
    host.innerHTML = '';
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      preserveAspectRatio: 'xMidYMid meet',
      style: 'width:100%;height:auto;max-height:100%;display:block',
      'data-algo-grid-search': algo,
    });
    host.appendChild(svg);

    var defs = svgEl('defs');
    var pat = svgEl('pattern', { id: 'avWallHatch_' + Math.floor(Math.random() * 1e6), width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    var patId = pat.getAttribute('id');
    pat.appendChild(svgEl('rect', { width: 8, height: 8, fill: pal.wallBg }));
    pat.appendChild(svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: pal.wallHatch, 'stroke-width': 2.4 }));
    defs.appendChild(pat);
    svg.appendChild(defs);

    svg.appendChild(svgEl('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 14, fill: pal.bg, stroke: pal.border, 'stroke-width': 1.5 }));

    var titleStr = opts.title || (algo === 'astar' ? 'Tìm đường A* trên lưới 2D · f(n) = g(n) + h(n)' : algo === 'bfs' ? 'BFS trên lưới 2D · Sóng loang đều từng lớp' : 'DFS trên lưới 2D · Đào sâu theo nhánh');
    var titleEl = svgEl('text', { x: 22, y: 28, fill: pal.ink, 'font-size': 14, 'font-weight': 800, 'font-family': 'Inter,system-ui,sans-serif' });
    titleEl.textContent = titleStr;
    svg.appendChild(titleEl);

    var gridAreaX = 20, gridAreaY = 44, gridAreaW = 498, gridAreaH = 304;
    var gap = 6;
    var cellSize = Math.floor(Math.min((gridAreaW - gap * (cols - 1)) / cols, (gridAreaH - gap * (rows - 1)) / rows));
    var totalGW = cellSize * cols + gap * (cols - 1);
    var totalGH = cellSize * rows + gap * (rows - 1);
    var gx0 = gridAreaX + Math.floor((gridAreaW - totalGW) / 2);
    var gy0 = gridAreaY + Math.floor((gridAreaH - totalGH) / 2);

    var cellNodes = {};
    var cellCenter = {};
    var rectLayer = svgEl('g');
    var pathLayer = svgEl('g');
    var textLayer = svgEl('g');
    svg.appendChild(rectLayer);
    svg.appendChild(pathLayer);
    svg.appendChild(textLayer);

    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var k = keyOf(r, c);
        var x = gx0 + c * (cellSize + gap);
        var y = gy0 + r * (cellSize + gap);
        cellCenter[k] = [x + cellSize / 2, y + cellSize / 2];

        var rect = svgEl('rect', {
          x: x, y: y, width: cellSize, height: cellSize, rx: 8,
          fill: wallSet[k] ? 'url(#' + patId + ')' : pal.cellBg,
          stroke: wallSet[k] ? pal.wallHatch : pal.cellStroke,
          'stroke-width': 1.5,
        });
        var mainTxt = svgEl('text', {
          x: x + cellSize / 2, y: y + cellSize / 2 + (algo === 'astar' && !wallSet[k] && k !== startKey && k !== goalKey ? -3 : 5),
          'text-anchor': 'middle', fill: pal.ink, 'font-size': cellSize >= 50 ? 15 : 13.5, 'font-weight': 800,
          'font-family': 'ui-monospace,SFMono-Regular,Menlo,monospace',
        });
        var subTxt = svgEl('text', {
          x: x + cellSize / 2, y: y + cellSize - 7,
          'text-anchor': 'middle', fill: pal.muted, 'font-size': 11.5, 'font-weight': 700,
          'font-family': 'ui-monospace,SFMono-Regular,Menlo,monospace',
        });
        if (k === startKey) {
          rect.setAttribute('fill', pal.startBg);
          rect.setAttribute('stroke', '#93C5FD');
          rect.setAttribute('stroke-width', '2.2');
          mainTxt.setAttribute('fill', '#FFFFFF');
          mainTxt.textContent = 'S';
        } else if (k === goalKey) {
          rect.setAttribute('fill', pal.goalBg);
          rect.setAttribute('stroke', '#6EE7B7');
          rect.setAttribute('stroke-width', '2.2');
          mainTxt.setAttribute('fill', '#FFFFFF');
          mainTxt.textContent = 'G';
        }
        rectLayer.appendChild(rect);
        textLayer.appendChild(mainTxt);
        textLayer.appendChild(subTxt);
        cellNodes[k] = { rect: rect, mainTxt: mainTxt, subTxt: subTxt };
      }
    }

    var pathLine = svgEl('polyline', {
      fill: 'none', stroke: pal.pathStroke, 'stroke-width': 7,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0,
    });
    pathLayer.appendChild(pathLine);

    // Right HUD telemetry panel
    var hx = 534, hy = 44, hw = 206, hh = 304;
    svg.appendChild(svgEl('rect', { x: hx, y: hy, width: hw, height: hh, rx: 12, fill: pal.card, stroke: pal.border, 'stroke-width': 1.4 }));
    var algoBadge = svgEl('rect', { x: hx + 14, y: hy + 14, width: hw - 28, height: 28, rx: 7, fill: algo === 'astar' ? '#7C3AED' : algo === 'bfs' ? '#0284C7' : '#D97706' });
    svg.appendChild(algoBadge);
    var algoTxt = svgEl('text', { x: hx + hw / 2, y: hy + 32, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': 11.5, 'font-weight': 800, 'font-family': 'Inter,system-ui,sans-serif' });
    algoTxt.textContent = algo === 'astar' ? 'A* · f(n) = g(n) + h(n)' : algo === 'bfs' ? 'BFS · Hàng đợi FIFO' : 'DFS · Ngăn xếp LIFO';
    svg.appendChild(algoTxt);

    function hudRow(yOff, label) {
      var lEl = svgEl('text', { x: hx + 14, y: hy + yOff, fill: pal.muted, 'font-size': 12.5, 'font-weight': 600, 'font-family': 'Inter,system-ui,sans-serif' });
      lEl.textContent = label;
      var vEl = svgEl('text', { x: hx + hw - 14, y: hy + yOff, 'text-anchor': 'end', fill: pal.ink, 'font-size': 13.5, 'font-weight': 800, 'font-family': 'ui-monospace,Menlo,monospace' });
      svg.appendChild(lEl);
      svg.appendChild(vEl);
      return vEl;
    }
    var statVisited = hudRow(68, 'Đã duyệt');
    var statFrontier = hudRow(94, 'Tập biên');
    var statPath = hudRow(120, 'Đường đi');

    svg.appendChild(svgEl('line', { x1: hx + 14, y1: hy + 136, x2: hx + hw - 14, y2: hy + 136, stroke: pal.border, 'stroke-width': 1 }));
    var curLabel = svgEl('text', { x: hx + 14, y: hy + 158, fill: pal.muted, 'font-size': 11.5, 'font-weight': 700, 'font-family': 'Inter,system-ui,sans-serif' });
    curLabel.textContent = 'Ô ĐANG MỞ RỘNG';
    svg.appendChild(curLabel);
    var curVal1 = svgEl('text', { x: hx + 14, y: hy + 180, fill: pal.ink, 'font-size': 13.5, 'font-weight': 800, 'font-family': 'ui-monospace,Menlo,monospace' });
    var curVal2 = svgEl('text', { x: hx + 14, y: hy + 200, fill: pal.visitedStroke, 'font-size': 12.5, 'font-weight': 700, 'font-family': 'ui-monospace,Menlo,monospace' });
    svg.appendChild(curVal1);
    svg.appendChild(curVal2);

    // Legend
    var legends = [
      [pal.startBg, 'Đầu (S) / Đích (G)'],
      [pal.visitedStroke, 'Đã duyệt'],
      [pal.frontierStroke, 'Tập biên (Frontier)'],
      [pal.pathStroke, 'Đường đi tối ưu'],
    ];
    for (var li = 0; li < legends.length; li++) {
      var ly = hy + 228 + li * 19;
      svg.appendChild(svgEl('circle', { cx: hx + 20, cy: ly - 4, r: 4.5, fill: legends[li][0] }));
      var lt = svgEl('text', { x: hx + 32, y: ly, fill: pal.muted, 'font-size': 12, 'font-weight': 600, 'font-family': 'Inter,system-ui,sans-serif' });
      lt.textContent = legends[li][1];
      svg.appendChild(lt);
    }

    function setProgress(p) {
      var prog = clamp01(p);
      var explorePhase = Math.min(1, prog / 0.78);
      var stepIdx = steps.length ? Math.min(steps.length - 1, Math.floor(explorePhase * steps.length)) : 0;
      var st = steps[stepIdx] || { current: startKey, visited: {}, frontier: {}, g: {}, f: {}, found: false };

      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var k = keyOf(r, c);
          if (wallSet[k] || k === startKey || k === goalKey) continue;
          var cn = cellNodes[k];
          var isCur = st.current === k;
          var isVis = Boolean(st.visited[k]);
          var isFr = Boolean(st.frontier[k]);

          if (isCur) {
            cn.rect.setAttribute('fill', pal.currentBg);
            cn.rect.setAttribute('stroke', pal.currentStroke);
            cn.rect.setAttribute('stroke-width', '2.5');
          } else if (isVis) {
            cn.rect.setAttribute('fill', pal.visitedBg);
            cn.rect.setAttribute('stroke', pal.visitedStroke);
            cn.rect.setAttribute('stroke-width', '1.7');
          } else if (isFr) {
            cn.rect.setAttribute('fill', pal.frontierBg);
            cn.rect.setAttribute('stroke', pal.frontierStroke);
            cn.rect.setAttribute('stroke-width', '1.8');
          } else {
            cn.rect.setAttribute('fill', pal.cellBg);
            cn.rect.setAttribute('stroke', pal.cellStroke);
            cn.rect.setAttribute('stroke-width', '1.4');
          }

          if (algo === 'astar' && (isVis || isFr) && st.f[k] !== undefined) {
            cn.mainTxt.textContent = 'f=' + st.f[k];
            cn.mainTxt.setAttribute('font-size', cellSize >= 50 ? '12' : '10.5');
            cn.subTxt.textContent = (st.g[k] || 0) + '+' + (st.f[k] - (st.g[k] || 0));
          } else if (isVis) {
            cn.mainTxt.textContent = '#' + st.visited[k];
            cn.subTxt.textContent = '';
          } else if (isFr) {
            cn.mainTxt.textContent = '•';
            cn.subTxt.textContent = '';
          } else {
            cn.mainTxt.textContent = '';
            cn.subTxt.textContent = '';
          }
        }
      }

      var visCount = Object.keys(st.visited).length;
      var frCount = Object.keys(st.frontier).length;
      statVisited.textContent = visCount + ' ô';
      statFrontier.textContent = frCount + ' ô';

      var showPath = found && prog >= 0.74;
      if (showPath && pathKeys.length >= 2) {
        var pathFrac = Math.min(1, (prog - 0.74) / 0.22);
        var visiblePts = Math.max(2, Math.ceil(pathFrac * pathKeys.length));
        var pts = [];
        for (var pi = 0; pi < visiblePts; pi++) {
          var pt = cellCenter[pathKeys[pi]];
          if (pt) pts.push(pt[0].toFixed(1) + ',' + pt[1].toFixed(1));
        }
        pathLine.setAttribute('points', pts.join(' '));
        pathLine.setAttribute('opacity', dark ? '0.45' : '0.35');
        for (var pkIdx = 0; pkIdx < visiblePts; pkIdx++) {
          var pkKey = pathKeys[pkIdx];
          if (pkKey !== startKey && pkKey !== goalKey && cellNodes[pkKey]) {
            cellNodes[pkKey].rect.setAttribute('stroke', pal.pathStroke);
            cellNodes[pkKey].rect.setAttribute('stroke-width', '2.4');
          }
        }
        statPath.textContent = (pathKeys.length - 1) + ' bước';
      } else {
        pathLine.setAttribute('opacity', '0');
        statPath.textContent = 'Đang tìm...';
      }

      var cp = (st.current || startKey).split(',');
      var gNow = st.g[st.current] || 0;
      var hNow = heuristic(Number(cp[0]), Number(cp[1]));
      curVal1.textContent = 'Ô (' + cp[0] + ', ' + cp[1] + ')' + (st.current === goalKey ? ' · ĐÍCH!' : '');
      curVal2.textContent = algo === 'astar'
        ? 'g=' + gNow + ' + h=' + hNow + ' ⇒ f=' + (gNow + hNow)
        : 'Bước #' + (st.visited[st.current] || 1) + ' · g=' + gNow;
    }

    setProgress(0.86);
    return { setProgress: setProgress, update: setProgress, svg: svg };
  }

  /* ============================================================================
   * 10. AlgoViz.packetEncap — Live OSI / TCP-IP Packet Encapsulation & Wire Transit
   * Shows Application Payload descending layers (wrapping headers ETH|IP|TCP|DATA),
   * gliding across the network via Router icon, and peeling headers at Receiver.
   * ============================================================================ */
  function packetEncap(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var payload = opts.payload || 'HTTP GET /api';
    var senderLabel = opts.senderLabel || 'Máy gửi (Client)';
    var receiverLabel = opts.receiverLabel || 'Máy nhận (Server)';
    var layers = Array.isArray(opts.layers) && opts.layers.length >= 2 ? opts.layers.slice(0, 5) : [
      { id: 'app', name: 'Application', header: 'HTTP', detail: 'Dữ liệu ứng dụng', color: '#38BDF8' },
      { id: 'trans', name: 'Transport', header: 'TCP', detail: 'Port 51420 → 443', color: '#A78BFA' },
      { id: 'net', name: 'Network', header: 'IP', detail: 'Src IP → Dst IP', color: '#F59E0B' },
      { id: 'link', name: 'Link / Frame', header: 'ETH', detail: 'MAC + FCS', color: '#10B981' },
    ];

    var pal = dark ? {
      bg: '#0B1220', card: '#111A2E', border: '#24324A', ink: '#F8FAFC', muted: '#94A3B8',
      wire: '#334155', pillBg: '#162238',
    } : {
      bg: '#F8FAFC', card: '#FFFFFF', border: '#CBD5E1', ink: '#0F172A', muted: '#475569',
      wire: '#94A3B8', pillBg: '#F1F5F9',
    };

    var W = 780, H = 370;
    host.innerHTML = '';
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      preserveAspectRatio: 'xMidYMid meet',
      style: 'width:100%;height:auto;max-height:100%;display:block',
      'data-algo-packet-encap': '1',
    });
    host.appendChild(svg);

    svg.appendChild(svgEl('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 14, fill: pal.bg, stroke: pal.border, 'stroke-width': 1.5 }));

    var phasePill = svgEl('rect', { x: 245, y: 10, width: 290, height: 28, rx: 14, fill: '#0284C7' });
    var phaseTxt = svgEl('text', { x: 390, y: 29, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': 13.5, 'font-weight': 800, 'font-family': 'Inter,system-ui,sans-serif' });
    svg.appendChild(phasePill);
    svg.appendChild(phaseTxt);

    // Sender & Receiver stacks
    var sx = 22, rxX = 538, colW = 220, stackTop = 52;
    svg.appendChild(svgEl('rect', { x: sx, y: stackTop, width: colW, height: 190, rx: 12, fill: pal.card, stroke: pal.border, 'stroke-width': 1.4 }));
    svg.appendChild(svgEl('rect', { x: rxX, y: stackTop, width: colW, height: 190, rx: 12, fill: pal.card, stroke: pal.border, 'stroke-width': 1.4 }));

    var sTitle = svgEl('text', { x: sx + colW / 2, y: stackTop + 22, 'text-anchor': 'middle', fill: pal.ink, 'font-size': 14, 'font-weight': 800, 'font-family': 'Inter,system-ui,sans-serif' });
    sTitle.textContent = senderLabel;
    var rTitle = svgEl('text', { x: rxX + colW / 2, y: stackTop + 22, 'text-anchor': 'middle', fill: pal.ink, 'font-size': 14, 'font-weight': 800, 'font-family': 'Inter,system-ui,sans-serif' });
    rTitle.textContent = receiverLabel;
    svg.appendChild(sTitle);
    svg.appendChild(rTitle);

    var sBoxes = [], rBoxes = [];
    var rowH = Math.floor(148 / layers.length);
    for (var i = 0; i < layers.length; i++) {
      var ly = stackTop + 34 + i * rowH;
      var L = layers[i];
      var sRect = svgEl('rect', { x: sx + 12, y: ly, width: colW - 24, height: rowH - 6, rx: 7, fill: pal.pillBg, stroke: pal.border, 'stroke-width': 1.4 });
      var sTxt = svgEl('text', { x: sx + 20, y: ly + (rowH - 6) / 2 + 5, fill: pal.ink, 'font-size': 13.5, 'font-weight': 700, 'font-family': 'Inter,system-ui,sans-serif' });
      sTxt.textContent = L.name;
      var sBadge = svgEl('text', { x: sx + colW - 18, y: ly + (rowH - 6) / 2 + 5, 'text-anchor': 'end', fill: L.color || '#38BDF8', 'font-size': 13, 'font-weight': 800, 'font-family': 'ui-monospace,Menlo,monospace' });
      sBadge.textContent = '+' + (L.header || 'HDR');
      svg.appendChild(sRect); svg.appendChild(sTxt); svg.appendChild(sBadge);
      sBoxes.push({ rect: sRect, color: L.color || '#38BDF8' });

      var rRect = svgEl('rect', { x: rxX + 12, y: ly, width: colW - 24, height: rowH - 6, rx: 7, fill: pal.pillBg, stroke: pal.border, 'stroke-width': 1.4 });
      var rTxt = svgEl('text', { x: rxX + 20, y: ly + (rowH - 6) / 2 + 5, fill: pal.ink, 'font-size': 13.5, 'font-weight': 700, 'font-family': 'Inter,system-ui,sans-serif' });
      rTxt.textContent = L.name;
      var rBadge = svgEl('text', { x: rxX + colW - 18, y: ly + (rowH - 6) / 2 + 5, 'text-anchor': 'end', fill: L.color || '#38BDF8', 'font-size': 13, 'font-weight': 800, 'font-family': 'ui-monospace,Menlo,monospace' });
      rBadge.textContent = '−' + (L.header || 'HDR');
      svg.appendChild(rRect); svg.appendChild(rTxt); svg.appendChild(rBadge);
      rBoxes.push({ rect: rRect, color: L.color || '#38BDF8' });
    }

    // Center network wire + Router icon
    var wireY = stackTop + 162;
    svg.appendChild(svgEl('line', { x1: sx + colW, y1: wireY, x2: rxX, y2: wireY, stroke: pal.wire, 'stroke-width': 3.5, 'stroke-dasharray': '7 5' }));
    var routerG = svgEl('g');
    svg.appendChild(routerG);
    if (global.TechIcons && typeof global.TechIcons.mountSvg === 'function') {
      global.TechIcons.mountSvg(routerG, 'router', { x: 390, y: wireY - 56, size: 42, centered: true });
    } else {
      routerG.appendChild(svgEl('circle', { cx: 390, cy: wireY - 56, r: 18, fill: '#0284C7' }));
    }
    var rtrLbl = svgEl('text', { x: 390, y: wireY - 18, 'text-anchor': 'middle', fill: pal.muted, 'font-size': 13, 'font-weight': 700, 'font-family': 'Inter,system-ui,sans-serif' });
    rtrLbl.textContent = 'Mạng · Router';
    svg.appendChild(rtrLbl);

    var flyingDot = svgEl('rect', { x: sx + colW, y: wireY - 9, width: 32, height: 18, rx: 9, fill: '#10B981', stroke: '#FFFFFF', 'stroke-width': 1.8, opacity: 0 });
    svg.appendChild(flyingDot);

    // Bottom Live Packet Anatomy strip
    var bx = 22, by = 258, bw = W - 44, bh = 96;
    svg.appendChild(svgEl('rect', { x: bx, y: by, width: bw, height: bh, rx: 12, fill: pal.card, stroke: pal.border, 'stroke-width': 1.4 }));
    var bLbl = svgEl('text', { x: bx + 16, y: by + 23, fill: pal.muted, 'font-size': 13, 'font-weight': 800, 'font-family': 'Inter,system-ui,sans-serif' });
    bLbl.textContent = 'CẤU TRÚC GÓI TIN HIỆN TẠI (PACKET ANATOMY)';
    svg.appendChild(bLbl);
    var pktLayer = svgEl('g');
    svg.appendChild(pktLayer);
    var detailTxt = svgEl('text', { x: W / 2, y: by + bh - 10, 'text-anchor': 'middle', fill: pal.muted, 'font-size': 13, 'font-weight': 600, 'font-family': 'Inter,system-ui,sans-serif' });
    svg.appendChild(detailTxt);

    function renderPacketBar(wrappedCount) {
      while (pktLayer.firstChild) pktLayer.removeChild(pktLayer.firstChild);
      var segs = [];
      for (var wi = wrappedCount - 1; wi >= 1; wi--) {
        segs.push({ text: (layers[wi].header || 'HDR') + ' HDR', color: layers[wi].color || '#38BDF8', w: 96 });
      }
      segs.push({ text: payload, color: layers[0].color || '#0284C7', w: 196 });
      if (wrappedCount >= layers.length) {
        segs.push({ text: 'FCS', color: layers[layers.length - 1].color || '#10B981', w: 58 });
      }
      var totalW = 0;
      for (var si = 0; si < segs.length; si++) totalW += segs[si].w + (si > 0 ? 6 : 0);
      var curX = (W - totalW) / 2;
      for (var j = 0; j < segs.length; j++) {
        var sg = segs[j];
        pktLayer.appendChild(svgEl('rect', { x: curX, y: by + 34, width: sg.w, height: 34, rx: 7, fill: sg.color }));
        var st = svgEl('text', { x: curX + sg.w / 2, y: by + 56, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': 13.5, 'font-weight': 800, 'font-family': 'ui-monospace,Menlo,monospace' });
        st.textContent = sg.text;
        pktLayer.appendChild(st);
        curX += sg.w + 6;
      }
    }

    function setProgress(p) {
      var prog = clamp01(p);
      var n = layers.length;
      for (var i = 0; i < n; i++) {
        sBoxes[i].rect.setAttribute('stroke', pal.border);
        sBoxes[i].rect.setAttribute('stroke-width', '1.4');
        rBoxes[i].rect.setAttribute('stroke', pal.border);
        rBoxes[i].rect.setAttribute('stroke-width', '1.4');
      }

      if (prog < 0.42) {
        var idx = Math.min(n - 1, Math.floor((prog / 0.42) * n));
        phasePill.setAttribute('fill', '#0284C7');
        phaseTxt.textContent = '1. ĐÓNG GÓI (ENCAPSULATION) ↓';
        for (var k = 0; k <= idx; k++) {
          sBoxes[k].rect.setAttribute('stroke', sBoxes[k].color);
          sBoxes[k].rect.setAttribute('stroke-width', k === idx ? '2.6' : '1.8');
        }
        flyingDot.setAttribute('opacity', '0');
        renderPacketBar(idx + 1);
        detailTxt.textContent = 'Tầng ' + layers[idx].name + ': gắn thêm ' + (layers[idx].header || 'Header') + ' (' + (layers[idx].detail || '') + ')';
      } else if (prog < 0.58) {
        var t = (prog - 0.42) / 0.16;
        phasePill.setAttribute('fill', '#059669');
        phaseTxt.textContent = '2. TRUYỀN KHUNG TIN QUA MẠNG →';
        sBoxes[n - 1].rect.setAttribute('stroke', sBoxes[n - 1].color);
        flyingDot.setAttribute('opacity', '1');
        flyingDot.setAttribute('x', (sx + colW + t * (rxX - sx - colW - 32)).toFixed(1));
        renderPacketBar(n);
        detailTxt.textContent = 'Khung tin hoàn chỉnh đi qua dây dẫn và Router định tuyến tới máy nhận';
      } else {
        var decFrac = (prog - 0.58) / 0.42;
        var peeled = Math.min(n - 1, Math.floor(decFrac * n));
        var rIdx = n - 1 - peeled;
        phasePill.setAttribute('fill', '#7C3AED');
        phaseTxt.textContent = '3. MỞ GÓI (DECAPSULATION) ↑';
        for (var m = n - 1; m >= rIdx; m--) {
          rBoxes[m].rect.setAttribute('stroke', rBoxes[m].color);
          rBoxes[m].rect.setAttribute('stroke-width', m === rIdx ? '2.6' : '1.8');
        }
        flyingDot.setAttribute('opacity', '0');
        renderPacketBar(n - peeled);
        detailTxt.textContent = rIdx === 0
          ? 'Tầng ' + layers[0].name + ': nhận nguyên vẹn dữ liệu "' + payload + '"'
          : 'Tầng ' + layers[rIdx].name + ': kiểm tra & bóc lớp ' + (layers[rIdx].header || 'Header') + ' rồi đẩy lên tầng trên';
      }
    }

    setProgress(0.38);
    return { setProgress: setProgress, update: setProgress, svg: svg };
  }

  /* ============================================================================
   * 11. AlgoViz.memoryMap — Live Call Stack Frames + Heap Objects + Pointer Arrows
   * Visualizes LIFO stack frames, hex pointer references to Heap objects, and GC.
   * ============================================================================ */
  function memoryMap(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var steps = Array.isArray(opts.steps) && opts.steps.length ? opts.steps : [
      {
        badge: 'Bước 1 · Gọi hàm',
        note: 'Khung main() được đẩy lên Stack; mảng [10, 20, 30] cấp phát trên Heap tại 0x2A04',
        stack: [{ name: 'main()', vars: [{ k: 'x', v: '5' }, { k: 'ptr', v: '0x2A04', ref: 'h1' }], active: true }],
        heap: [{ id: 'h1', addr: '0x2A04', label: 'Array [10, 20, 30]', alive: true }],
      },
      {
        badge: 'Bước 2 · Chia sẻ con trỏ',
        note: 'Đẩy khung fn() lên đỉnh Stack; ref2 giữ cùng địa chỉ 0x2A04 (không nhân bản dữ liệu)',
        stack: [
          { name: 'main()', vars: [{ k: 'x', v: '5' }, { k: 'ptr', v: '0x2A04', ref: 'h1' }] },
          { name: 'fn()', vars: [{ k: 'ref2', v: '0x2A04', ref: 'h1' }], active: true },
        ],
        heap: [{ id: 'h1', addr: '0x2A04', label: 'Array [10, 20, 30]', alive: true }],
      },
      {
        badge: 'Bước 3 · Pop & Thu hồi GC',
        note: 'Thoát hàm → Pop sạch khung Stack; đối tượng mồ côi trên Heap được Garbage Collector dọn',
        stack: [],
        heap: [{ id: 'h1', addr: '0x2A04', label: 'Array [10, 20, 30]', alive: false, gc: true }],
      },
    ];

    var pal = dark ? {
      bg: '#0B1220', card: '#111A2E', border: '#24324A', ink: '#F8FAFC', muted: '#94A3B8',
      stackBg: '#162238', stackStroke: '#38BDF8', stackActiveBg: 'rgba(14,165,233,0.22)',
      heapBg: 'rgba(124,58,237,0.16)', heapStroke: '#A78BFA',
      gcBg: 'rgba(239,68,68,0.14)', gcStroke: '#F87171',
      ptrFill: '#F59E0B',
    } : {
      bg: '#F8FAFC', card: '#FFFFFF', border: '#CBD5E1', ink: '#0F172A', muted: '#475569',
      stackBg: '#F0F9FF', stackStroke: '#0284C7', stackActiveBg: '#E0F2FE',
      heapBg: '#F5F3FF', heapStroke: '#7C3AED',
      gcBg: '#FEF2F2', gcStroke: '#DC2626',
      ptrFill: '#D97706',
    };

    var W = 780, H = 370;
    host.innerHTML = '';
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      preserveAspectRatio: 'xMidYMid meet',
      style: 'width:100%;height:auto;max-height:100%;display:block',
      'data-algo-memory-map': '1',
    });
    host.appendChild(svg);

    var defs = svgEl('defs');
    var mid = 'avPtrArr_' + Math.floor(Math.random() * 1e6);
    var marker = svgEl('marker', { id: mid, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' });
    marker.appendChild(svgEl('path', { d: 'M0,1 L10,5 L0,9 z', fill: pal.ptrFill }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    svg.appendChild(svgEl('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 14, fill: pal.bg, stroke: pal.border, 'stroke-width': 1.5 }));

    // Top step pill
    var stepPill = svgEl('rect', { x: 22, y: 12, width: 210, height: 24, rx: 12, fill: '#0284C7' });
    var stepTxt = svgEl('text', { x: 127, y: 28, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-size': 11, 'font-weight': 800, 'font-family': 'Inter,system-ui,sans-serif' });
    svg.appendChild(stepPill);
    svg.appendChild(stepTxt);

    var titleEl = svgEl('text', { x: W - 22, y: 28, 'text-anchor': 'end', fill: pal.muted, 'font-size': 11.5, 'font-weight': 700, 'font-family': 'Inter,system-ui,sans-serif' });
    titleEl.textContent = opts.title || 'Call Stack (LIFO) ↔ Bộ nhớ Heap & Con trỏ';
    svg.appendChild(titleEl);

    // Left Stack column & Right Heap arena
    var sx = 22, sy = 48, sw = 304, sh = 264;
    var hx = 454, hy = 48, hw = 304, hh = 264;
    svg.appendChild(svgEl('rect', { x: sx, y: sy, width: sw, height: sh, rx: 12, fill: pal.card, stroke: pal.stackStroke, 'stroke-width': 1.6 }));
    svg.appendChild(svgEl('rect', { x: hx, y: hy, width: hw, height: hh, rx: 12, fill: pal.card, stroke: pal.heapStroke, 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }));

    var sHdr = svgEl('text', { x: sx + 16, y: sy + 24, fill: pal.stackStroke, 'font-size': 12, 'font-weight': 800, 'font-family': 'Inter,system-ui,sans-serif' });
    sHdr.textContent = 'CALL STACK (LIFO · Ngăn xếp)';
    var hHdr = svgEl('text', { x: hx + 16, y: hy + 24, fill: pal.heapStroke, 'font-size': 12, 'font-weight': 800, 'font-family': 'Inter,system-ui,sans-serif' });
    hHdr.textContent = 'VÙNG NHỚ HEAP (Cấp phát động)';
    svg.appendChild(sHdr);
    svg.appendChild(hHdr);

    var dynLayer = svgEl('g');
    svg.appendChild(dynLayer);

    // Bottom note bar
    svg.appendChild(svgEl('rect', { x: 22, y: 322, width: W - 44, height: 36, rx: 10, fill: pal.card, stroke: pal.border, 'stroke-width': 1.2 }));
    var noteTxt = svgEl('text', { x: W / 2, y: 344, 'text-anchor': 'middle', fill: pal.ink, 'font-size': 12, 'font-weight': 700, 'font-family': 'Inter,system-ui,sans-serif' });
    svg.appendChild(noteTxt);

    function setProgress(p) {
      var prog = clamp01(p);
      var idx = Math.min(steps.length - 1, Math.floor(prog * steps.length));
      var st = steps[idx] || steps[0];
      stepTxt.textContent = st.badge || ('Bước ' + (idx + 1) + '/' + steps.length);
      noteTxt.textContent = st.note || '';

      while (dynLayer.firstChild) dynLayer.removeChild(dynLayer.firstChild);

      var stackFrames = Array.isArray(st.stack) ? st.stack : [];
      var heapObjs = Array.isArray(st.heap) ? st.heap : [];
      var ptrSources = [];
      var heapCenters = {};

      // Draw Heap objects first so we know exact target coordinates
      var heapCount = Math.max(1, heapObjs.length);
      var hBoxH = Math.min(72, Math.floor((hh - 54 - (heapCount - 1) * 10) / heapCount));
      for (var hi = 0; hi < heapObjs.length; hi++) {
        var obj = heapObjs[hi];
        var oy = hy + 42 + hi * (hBoxH + 10);
        var isGc = Boolean(obj.gc || obj.alive === false);
        dynLayer.appendChild(svgEl('rect', {
          x: hx + 16, y: oy, width: hw - 32, height: hBoxH, rx: 9,
          fill: isGc ? pal.gcBg : pal.heapBg,
          stroke: isGc ? pal.gcStroke : pal.heapStroke,
          'stroke-width': 1.8,
          'stroke-dasharray': isGc ? '5 3' : 'none',
          opacity: isGc ? 0.85 : 1,
        }));
        var addrTxt = svgEl('text', { x: hx + 26, y: oy + 20, fill: isGc ? pal.gcStroke : pal.heapStroke, 'font-size': 10.5, 'font-weight': 800, 'font-family': 'ui-monospace,Menlo,monospace' });
        addrTxt.textContent = (obj.addr || ('0x2A0' + hi)) + (isGc ? ' · GC THU HỒI' : ' · ĐANG SỐNG');
        var valTxt = svgEl('text', { x: hx + 26, y: oy + 42, fill: pal.ink, 'font-size': 12.5, 'font-weight': 800, 'font-family': 'ui-monospace,Menlo,monospace' });
        valTxt.textContent = obj.label || obj.value || 'Object';
        dynLayer.appendChild(addrTxt);
        dynLayer.appendChild(valTxt);
        heapCenters[obj.id || obj.addr || String(hi)] = [hx + 16, oy + hBoxH / 2];
      }

      // Draw Stack frames from bottom up (true LIFO visual!)
      if (stackFrames.length === 0) {
        var emp = svgEl('text', { x: sx + sw / 2, y: sy + sh / 2 + 8, 'text-anchor': 'middle', fill: pal.muted, 'font-size': 12.5, 'font-weight': 700, 'font-family': 'Inter,system-ui,sans-serif' });
        emp.textContent = 'Stack rỗng (đã Pop toàn bộ khung hàm)';
        dynLayer.appendChild(emp);
      } else {
        var fCount = stackFrames.length;
        var fH = Math.min(74, Math.floor((sh - 50 - (fCount - 1) * 8) / fCount));
        for (var si = 0; si < fCount; si++) {
          var fr = stackFrames[si];
          var fy = sy + sh - 14 - (si + 1) * fH - si * 8;
          var isAct = Boolean(fr.active || si === fCount - 1);
          dynLayer.appendChild(svgEl('rect', {
            x: sx + 16, y: fy, width: sw - 32, height: fH, rx: 9,
            fill: isAct ? pal.stackActiveBg : pal.stackBg,
            stroke: pal.stackStroke,
            'stroke-width': isAct ? 2.2 : 1.3,
          }));
          var fnTxt = svgEl('text', { x: sx + 26, y: fy + 19, fill: pal.ink, 'font-size': 12, 'font-weight': 800, 'font-family': 'ui-monospace,Menlo,monospace' });
          fnTxt.textContent = (fr.name || 'frame()') + (si === fCount - 1 ? '  ← TOP' : '');
          dynLayer.appendChild(fnTxt);

          var vars = Array.isArray(fr.vars) ? fr.vars : [];
          for (var vi = 0; vi < Math.min(2, vars.length); vi++) {
            var vr = vars[vi];
            var vy = fy + 38 + vi * 18;
            var vLine = svgEl('text', { x: sx + 28, y: vy, fill: vr.ref ? pal.ptrFill : pal.muted, 'font-size': 11, 'font-weight': 700, 'font-family': 'ui-monospace,Menlo,monospace' });
            vLine.textContent = (vr.k || 'v') + ' = ' + (vr.v || '');
            dynLayer.appendChild(vLine);
            if (vr.ref && heapCenters[vr.ref]) {
              ptrSources.push({ x: sx + sw - 16, y: vy - 4, target: heapCenters[vr.ref], addr: vr.v || '' });
            }
          }
        }
      }

      // Draw glowing curved Bezier pointers from Stack -> Heap
      for (var pi = 0; pi < ptrSources.length; pi++) {
        var ps = ptrSources[pi];
        var tx = ps.target[0], ty = ps.target[1];
        var mx = (ps.x + tx) / 2;
        var d = 'M ' + ps.x + ' ' + ps.y + ' C ' + mx + ' ' + ps.y + ', ' + mx + ' ' + ty + ', ' + (tx - 6) + ' ' + ty;
        dynLayer.appendChild(svgEl('path', {
          d: d, fill: 'none', stroke: pal.ptrFill, 'stroke-width': 2.6, 'marker-end': 'url(#' + mid + ')',
        }));
        dynLayer.appendChild(svgEl('circle', { cx: ps.x, cy: ps.y, r: 4, fill: pal.ptrFill }));
      }
    }

    setProgress(0.55);
    return { setProgress: setProgress, update: setProgress, svg: svg };
  }


  function binarySearch(target, {values, key}) {
    const el=typeof target==='string'?document.querySelector(target):target;
    if(!el || !Number.isFinite(key) || !Array.isArray(values) || !values.length || values.length>16 ||
       !values.every((v,i)=>Number.isFinite(v)&&(!i||v>=values[i-1]))) throw new Error('Expected 1–16 sorted values and a numeric key');
    let lo=0,hi=values.length-1,found=-1;
    const steps=[];
    while(lo<=hi){
      const mid=Math.floor((lo+hi)/2);
      steps.push({lo,hi,mid});
      if(values[mid]===key){found=mid;break;}
      if(values[mid]<key)lo=mid+1;else hi=mid-1;
    }
    const row=document.createElement('div'),note=document.createElement('div');
    row.style.cssText='display:flex;flex-wrap:wrap;gap:5px;justify-content:center';
    row.setAttribute('data-keep-columns','');
    note.style.cssText='font:600 19px system-ui;text-align:center;margin-top:20px';
    const cells=values.map((value,i)=>{
      const cell=document.createElement('div');
      cell.style.cssText='white-space:pre;text-align:center;border-radius:6px;padding:8px;min-width:26px;font:600 18px/1.6 monospace';
      cell.textContent='['+i+']\n'+value; row.append(cell);return cell;
    });
    const panel=document.createElement('div');
    panel.style.cssText='width:100%;min-width:0';
    panel.append(row,note);
    el.replaceChildren(panel);
    function setProgress(p){
      const t=Math.max(0,Math.min(1,p)),s=steps[Math.min(steps.length-1,Math.floor(t*steps.length))];
      cells.forEach((c,i)=>{
        const active=i===s.mid;
        c.style.background=active?'#0369a1':'#64748b26';
        c.style.color=active?'white':'inherit';
        c.style.opacity = (i < s.lo || i > s.hi) ? .35 : 1;
      });
      note.textContent=t>.9&&found<0?'Không tìm thấy '+key:
        'A['+s.mid+'] = '+values[s.mid]+(values[s.mid]===key?' = ':values[s.mid]<key?' < ':' > ')+key;
    }
    setProgress(0);return {steps,found,setProgress};
  }

  global.AlgoViz = {
    binarySearch: binarySearch,
    codeStepper: codeStepper,
    neuralNet: neuralNet,
    arraySort: arraySort,
    treeGraph: treeGraph,
    singleNeuron: singleNeuron,
    terminal: terminal,
    tactileRail: tactileRail,
    tactileFlow: tactileFlow,
    gridSearch: gridSearch,
    packetEncap: packetEncap,
    memoryMap: memoryMap,
  };
})(typeof window !== 'undefined' ? window : globalThis);
