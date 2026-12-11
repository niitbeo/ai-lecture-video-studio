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

  function highlightCodeLine(line, dark) {
    var escaped = escHtml(line);
    var kwColor = dark ? '#C084FC' : '#7C3AED';
    var fnColor = dark ? '#38BDF8' : '#0284C7';
    var numColor = dark ? '#FBBF24' : '#D97706';
    var strColor = dark ? '#34D399' : '#059669';
    var cmtColor = dark ? '#64748B' : '#94A3B8';

    // Split trailing comment (# or //) safely
    var cmtIdx = -1;
    var hashIdx = escaped.indexOf('#');
    var slashIdx = escaped.indexOf('//');
    if (hashIdx >= 0 && slashIdx >= 0) cmtIdx = Math.min(hashIdx, slashIdx);
    else if (hashIdx >= 0) cmtIdx = hashIdx;
    else if (slashIdx >= 0) cmtIdx = slashIdx;

    var codePart = cmtIdx >= 0 ? escaped.slice(0, cmtIdx) : escaped;
    var cmtPart = cmtIdx >= 0 ? escaped.slice(cmtIdx) : '';

    // Single-pass tokenizer so syntax spans NEVER collide with HTML attributes (e.g. font-weight:700)!
    var tokenRe = /(&quot;[^&]*?&quot;|'[^']*?')|\b(def|class|for|in|while|if|elif|else|return|import|from|as|and|or|not|const|let|var|function|async|await|fn|mut|pub|match|true|false|True|False|None|null|range|len|set|dict|list)\b|\b([a-zA-Z_][a-zA-Z0-9_]*)(?=\s*\()|\b(\d+(?:\.\d+)?)\b/g;
    codePart = codePart.replace(tokenRe, function (match, strTok, kwTok, fnTok, numTok) {
      if (strTok) return '<span style="color:' + strColor + '">' + strTok + '</span>';
      if (kwTok) return '<span style="color:' + kwColor + ';font-weight:700">' + kwTok + '</span>';
      if (fnTok) return '<span style="color:' + fnColor + '">' + fnTok + '</span>';
      if (numTok) return '<span style="color:' + numColor + '">' + numTok + '</span>';
      return match;
    });

    if (cmtPart) {
      return codePart + '<span style="color:' + cmtColor + ';font-style:italic">' + cmtPart + '</span>';
    }
    return codePart;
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
    var lines = Array.isArray(opts.lines) && opts.lines.length
      ? opts.lines
      : [
          'for epoch in range(100):',
          '    grad = compute_gradient(theta)',
          '    theta = theta - eta * grad',
          '    loss = mse_loss(theta)',
        ];
    var steps = Array.isArray(opts.steps) && opts.steps.length
      ? opts.steps
      : lines.map(function (_, i) { return { line: i, vars: {} }; });

    var bg = dark ? '#0F172A' : '#FFFFFF';
    var barBg = dark ? '#1E293B' : '#F1F5F9';
    var border = dark ? 'rgba(148,163,184,0.22)' : '#CBD5E1';
    var ink = dark ? '#E2E8F0' : '#0F172A';
    var muted = dark ? '#64748B' : '#94A3B8';
    var activeBg = dark ? 'rgba(56,189,248,0.18)' : 'rgba(2,132,199,0.12)';
    var activeBorder = dark ? '#38BDF8' : '#0284C7';
    var watchBg = dark ? 'rgba(30,41,59,0.75)' : '#F8FAFC';

    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.style.cssText =
      'width:100%;height:100%;display:flex;flex-direction:column;border-radius:' + (hasOuterChrome ? '8px' : '14px') + ';overflow:hidden;' +
      'background:' + (hasOuterChrome ? 'transparent' : bg) + ';border:' + (hasOuterChrome ? 'none' : '1px solid ' + border) + ';font-family:"JetBrains Mono","Fira Code",ui-monospace,monospace;' +
      'box-shadow:' + (hasOuterChrome ? 'none' : (dark ? '0 10px 28px rgba(0,0,0,0.35)' : '0 8px 22px rgba(15,23,42,0.08)')) + ';';

    var header = document.createElement('div');
    header.style.cssText =
      'display:' + (hasOuterChrome ? 'none' : 'flex') + ';align-items:center;gap:8px;padding:9px 14px;background:' + barBg + ';border-bottom:1px solid ' + border + ';flex-shrink:0;';
    header.innerHTML =
      '<span style="width:10px;height:10px;border-radius:50%;background:#EF4444;display:inline-block"></span>' +
      '<span style="width:10px;height:10px;border-radius:50%;background:#F59E0B;display:inline-block"></span>' +
      '<span style="width:10px;height:10px;border-radius:50%;background:#10B981;display:inline-block"></span>' +
      '<span style="margin-left:8px;font-size:11.5px;font-weight:700;color:' + (dark ? '#CBD5E1' : '#334155') + ';font-family:system-ui,sans-serif">' + escHtml(title) + '</span>' +
      '<span class="av-step-badge" style="margin-left:auto;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:' + activeBg + ';color:' + activeBorder + ';font-family:system-ui,sans-serif">Step 1/' + steps.length + '</span>';
    wrap.appendChild(header);

    var codeBody = document.createElement('div');
    codeBody.style.cssText = 'flex:1;padding:10px 0;overflow:hidden;display:flex;flex-direction:column;justify-content:center;gap:2px;';
    var lineEls = lines.map(function (ln, idx) {
      var row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;gap:10px;padding:4px 14px;font-size:12.5px;line-height:1.45;color:' + ink + ';' +
        'border-left:3px solid transparent;transition:background 0.15s ease;';
      row.innerHTML =
        '<span class="av-gutter" style="width:18px;text-align:right;font-size:11px;color:' + muted + ';user-select:none;flex-shrink:0">' + (idx + 1) + '</span>' +
        '<span style="white-space:pre;overflow:hidden;text-overflow:ellipsis">' + highlightCodeLine(ln, dark) + '</span>';
      codeBody.appendChild(row);
      return row;
    });
    wrap.appendChild(codeBody);

    var watchBar = document.createElement('div');
    watchBar.style.cssText =
      'display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:9px 14px;background:' + watchBg + ';' +
      'border-top:1px solid ' + border + ';font-family:system-ui,sans-serif;flex-shrink:0;min-height:42px;';
    wrap.appendChild(watchBar);
    host.appendChild(wrap);

    var badgeEl = header.querySelector('.av-step-badge');

    function applyState(activeLine, vars, note, stepIndex) {
      if (badgeEl) {
        badgeEl.textContent = note ? note : 'Bước ' + (stepIndex + 1) + '/' + steps.length;
      }

      for (var i = 0; i < lineEls.length; i++) {
        var isAct = i === activeLine;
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
            '<div style="display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:8px;background:' +
            (dark ? 'rgba(15,23,42,0.85)' : '#FFFFFF') + ';border:1px solid ' + border + ';font-size:11.5px;">' +
            '<span style="color:' + muted + ';font-weight:700">' + escHtml(k) + '</span>' +
            '<span style="color:' + activeBorder + ';font-weight:800;font-family:ui-monospace,monospace">' + escHtml(vObj[k]) + '</span>' +
            '</div>'
          );
        }).join('');
      }
    }

    function setProgress(p) {
      var prog = clamp01(p);
      var idx = Math.min(steps.length - 1, Math.floor(prog * steps.length));
      var st = steps[idx] || { line: 0, vars: {} };
      applyState(typeof st.line === 'number' ? st.line : 0, st.vars, st.note, idx);
    }

    function highlight(lineIdx, vars, note) {
      var ln = Math.max(0, Math.min(lines.length - 1, Number(lineIdx) || 0));
      applyState(ln, vars, note, Math.min(steps.length - 1, ln));
    }

    function setStep(stepIdx) {
      var idx = Math.max(0, Math.min(steps.length - 1, Number(stepIdx) || 0));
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
  function neuralNet(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var layers = Array.isArray(opts.layers) && opts.layers.length >= 2 ? opts.layers : [3, 4, 4, 2];
    var layerLabels = Array.isArray(opts.labels) ? opts.labels : ['Input', 'Hidden 1', 'Hidden 2', 'Output'];
    var mode = opts.mode === 'backprop' ? 'backprop' : 'forward';
    var W = 640;
    var H = 360;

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
      '<filter id="av-nn-glow" x="-40%" y="-40%" width="180%" height="180%">' +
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
    var nodeRadius = Math.max(13, Math.min(20, 110 / Math.max.apply(null, layers)));

    for (var l = 0; l < layers.length; l++) {
      var cnt = Math.max(1, Math.min(7, Number(layers[l]) || 3));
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
      lbl.textContent = layerLabels[l] || ('Layer ' + (l + 1));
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
            cx: p0.x, cy: p0.y, r: 3.4, fill: pulseCol, filter: 'url(#av-nn-glow)', opacity: 0,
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
        txt.textContent = l3 === 0 ? 'x' + (n + 1) : l3 === coords.length - 1 ? 'ŷ' + (n + 1) : 'h' + (n + 1);
        nodeLayer.appendChild(ring);
        nodeLayer.appendChild(inner);
        nodeLayer.appendChild(txt);
        nodeObjs.push({
          stage: mode === 'backprop' ? (coords.length - 1 - l3) : l3,
          ring: ring, inner: inner, strokeCol: strokeCol,
        });
      }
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
  function arraySort(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var initVals = Array.isArray(opts.values) && opts.values.length ? opts.values.slice(0, 12) : [42, 18, 65, 9, 51, 27, 34];

    // Auto-generate clean bubble sort trace if steps not provided
    var steps = Array.isArray(opts.steps) && opts.steps.length ? opts.steps : (function () {
      var a = initVals.slice();
      var trace = [{ arr: a.slice(), compare: [], sorted: [], note: 'Mảng ban đầu' }];
      var sorted = [];
      for (var i = 0; i < a.length - 1; i++) {
        for (var j = 0; j < a.length - 1 - i; j++) {
          trace.push({ arr: a.slice(), compare: [j, j + 1], sorted: sorted.slice(), note: 'So sánh ' + a[j] + ' và ' + a[j + 1] });
          if (a[j] > a[j + 1]) {
            var tmp = a[j]; a[j] = a[j + 1]; a[j + 1] = tmp;
            trace.push({ arr: a.slice(), swap: [j, j + 1], sorted: sorted.slice(), note: 'Hoán đổi ' + a[j + 1] + ' ↔ ' + a[j] });
          }
        }
        sorted.push(a.length - 1 - i);
      }
      sorted.push(0);
      trace.push({ arr: a.slice(), compare: [], sorted: sorted.slice(), note: 'Đã sắp xếp tăng dần ✓' });
      return trace;
    })();

    var W = 620;
    var H = 320;
    var maxVal = Math.max.apply(null, initVals.map(function (v) { return Math.abs(Number(v) || 1); })) || 1;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var baseCol = dark ? '#38BDF8' : '#0284C7';
    var cmpCol = '#F59E0B';
    var swpCol = '#F43F5E';
    var okCol = '#10B981';

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });
    var noteEl = svgEl('text', {
      x: W / 2, y: 26, 'text-anchor': 'middle', fill: ink, 'font-size': 13.5, 'font-weight': 800,
      'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    svg.appendChild(noteEl);

    var barLayer = svgEl('g');
    svg.appendChild(barLayer);
    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      var sIdx = Math.min(steps.length - 1, Math.floor(prog * steps.length));
      var st = steps[sIdx];
      noteEl.textContent = (opts.label ? opts.label + ' — ' : '') + (st.note || ('Bước ' + (sIdx + 1)));

      barLayer.innerHTML = '';
      var arr = st.arr || initVals;
      var padX = 42;
      var baseY = H - 46;
      var maxBarH = H - 110;
      var gap = 12;
      var barW = Math.min(56, (W - padX * 2 - gap * (arr.length - 1)) / arr.length);
      var totalW = arr.length * barW + (arr.length - 1) * gap;
      var startX = (W - totalW) / 2;

      var axis = svgEl('line', {
        x1: startX - 14, y1: baseY, x2: startX + totalW + 14, y2: baseY,
        stroke: dark ? 'rgba(148,163,184,0.3)' : '#CBD5E1', 'stroke-width': 1.5,
      });
      barLayer.appendChild(axis);

      for (var i = 0; i < arr.length; i++) {
        var val = Number(arr[i]) || 0;
        var bh = Math.max(18, (Math.abs(val) / maxVal) * maxBarH);
        var x = startX + i * (barW + gap);
        var y = baseY - bh;

        var isSwap = Array.isArray(st.swap) && st.swap.indexOf(i) >= 0;
        var isCmp = Array.isArray(st.compare) && st.compare.indexOf(i) >= 0;
        var isDone = Array.isArray(st.sorted) && st.sorted.indexOf(i) >= 0;
        var fill = isSwap ? swpCol : isCmp ? cmpCol : isDone ? okCol : baseCol;

        barLayer.appendChild(svgEl('rect', {
          x: x, y: y, width: barW, height: bh, rx: 8, fill: fill, opacity: 0.92,
        }));
        var vTxt = svgEl('text', {
          x: x + barW / 2, y: y - 8, 'text-anchor': 'middle', fill: ink,
          'font-size': 13, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
        });
        vTxt.textContent = String(val);
        barLayer.appendChild(vTxt);

        var iTxt = svgEl('text', {
          x: x + barW / 2, y: baseY + 18, 'text-anchor': 'middle', fill: muted,
          'font-size': 11, 'font-weight': 700, 'font-family': 'ui-monospace, monospace',
        });
        iTxt.textContent = '[' + i + ']';
        barLayer.appendChild(iTxt);
      }
    }

    setProgress(0.8);
    return { setProgress: setProgress };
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
    var rawNodes = Array.isArray(opts.nodes) && opts.nodes.length
      ? opts.nodes
      : [
          { id: 'A', label: 'A (Root)' },
          { id: 'B', label: 'B' },
          { id: 'C', label: 'C' },
          { id: 'D', label: 'D' },
          { id: 'E', label: 'E' },
          { id: 'F', label: 'F' },
        ];
    var nodes = rawNodes.map(function (n, idx) {
      if (typeof n !== 'object' || !n) return { id: String(n), label: String(n) };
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
          if (f !== undefined && t !== undefined) {
            edges.push({ from: String(f), to: String(t), weight: e.weight !== undefined ? e.weight : e.label });
          }
        }
      });
    } else if (!Array.isArray(opts.nodes) || !opts.nodes.length) {
      edges = [
        { from: 'A', to: 'B', weight: '2' },
        { from: 'A', to: 'C', weight: '4' },
        { from: 'B', to: 'D', weight: '3' },
        { from: 'B', to: 'E', weight: '1' },
        { from: 'C', to: 'F', weight: '5' },
      ];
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

    var visitOrder = Array.isArray(opts.visitOrder) && opts.visitOrder.length
      ? opts.visitOrder.map(String)
      : nodes.map(function (n) { return n.id; });

    // Compute topological / BFS levels for clean non-overlapping coordinates
    var levelMap = {};
    var inDeg = {};
    var adj = {};
    nodes.forEach(function (n) { inDeg[n.id] = 0; adj[n.id] = []; });
    edges.forEach(function (e) {
      if (adj[e.from]) adj[e.from].push(e.to);
      if (inDeg[e.to] !== undefined) inDeg[e.to]++;
    });
    var q = nodes.filter(function (n) { return inDeg[n.id] === 0; }).map(function (n) { return n.id; });
    if (!q.length && nodes.length) q.push(nodes[0].id);
    q.forEach(function (id) { levelMap[id] = 0; });
    var head = 0;
    while (head < q.length) {
      var cur = q[head++];
      var lv = levelMap[cur];
      (adj[cur] || []).forEach(function (nx) {
        if (levelMap[nx] === undefined) {
          levelMap[nx] = lv + 1;
          q.push(nx);
        }
      });
    }
    nodes.forEach(function (n) { if (levelMap[n.id] === undefined) levelMap[n.id] = 0; });

    var byLevel = {};
    var maxLv = 0;
    nodes.forEach(function (n) {
      var lv = levelMap[n.id];
      if (lv > maxLv) maxLv = lv;
      if (!byLevel[lv]) byLevel[lv] = [];
      byLevel[lv].push(n);
    });

    var W = 640;
    var H = 340;
    var pos = {};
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
        var spanX = (W - 136) * spreadFrac;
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
    titleEl.textContent = opts.title || 'Duyệt Đồ thị / Cây';
    svg.appendChild(titleEl);

    var edgeEls = edges.map(function (e) {
      var a = pos[e.from];
      var b = pos[e.to];
      if (!a || !b) return null;
      var ln = svgEl('line', {
        x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: edgeIdle, 'stroke-width': 2.2,
      });
      svg.appendChild(ln);
      if (e.weight !== undefined) {
        var mx = (a.x + b.x) / 2;
        var my = (a.y + b.y) / 2;
        var pill = svgEl('rect', {
          x: mx - 13, y: my - 9, width: 26, height: 18, rx: 9,
          fill: dark ? '#1E293B' : '#F1F5F9', stroke: edgeIdle, 'stroke-width': 1,
        });
        var wt = svgEl('text', {
          x: mx, y: my + 4, 'text-anchor': 'middle', fill: muted,
          'font-size': 10.5, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
        });
        wt.textContent = String(e.weight);
        svg.appendChild(pill);
        svg.appendChild(wt);
      }
      return { from: e.from, to: e.to, el: ln };
    }).filter(Boolean);

    var nodeEls = {};
    nodes.forEach(function (n) {
      var p0 = pos[n.id];
      var lblStr = String(p0.label || '').trim();
      if (lblStr.length > 14) lblStr = lblStr.slice(0, 13).trim() + '…';
      var g = svgEl('g');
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
        'font-size': 11.2, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
      });
      txt.textContent = lblStr;
      g.appendChild(shapeEl);
      g.appendChild(txt);
      svg.appendChild(g);
      nodeEls[n.id] = { circle: shapeEl, txt: txt };
    });

    var orderText = svgEl('text', {
      x: W / 2, y: H - 14, 'text-anchor': 'middle', fill: activeCol,
      'font-size': 12, 'font-weight': 800, 'font-family': 'ui-monospace, monospace',
    });
    svg.appendChild(orderText);
    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      var count = Math.max(1, Math.min(visitOrder.length, Math.ceil(prog * visitOrder.length)));
      var visited = visitOrder.slice(0, count);
      var currentId = visited[visited.length - 1];
      var visitedSet = {};
      visited.forEach(function (id) { visitedSet[id] = true; });

      edgeEls.forEach(function (e) {
        var both = visitedSet[e.from] && visitedSet[e.to];
        e.el.setAttribute('stroke', both ? doneCol : edgeIdle);
        e.el.setAttribute('stroke-width', both ? '3' : '2');
      });

      nodes.forEach(function (n) {
        var ne = nodeEls[n.id];
        if (!ne) return;
        if (n.id === currentId) {
          ne.circle.setAttribute('stroke', activeCol);
          ne.circle.setAttribute('fill', dark ? 'rgba(56,189,248,0.22)' : 'rgba(2,132,199,0.14)');
          ne.circle.setAttribute('stroke-width', '3.5');
        } else if (visitedSet[n.id]) {
          ne.circle.setAttribute('stroke', doneCol);
          ne.circle.setAttribute('fill', dark ? 'rgba(16,185,129,0.2)' : 'rgba(5,150,105,0.12)');
          ne.circle.setAttribute('stroke-width', '2.8');
        } else {
          ne.circle.setAttribute('stroke', edgeIdle);
          ne.circle.setAttribute('fill', nodeBg);
          ne.circle.setAttribute('stroke-width', '2.2');
        }
      });

      orderText.textContent = 'Thứ tự duyệt: ' + visited.join(' → ');
    }

    setProgress(0.8);
    return { setProgress: setProgress };
  }

  /**
   * 5. AlgoViz.singleNeuron(target, opts)
   * Exact single-neuron forward pass diagram with guaranteed real JS math (NEVER prints ReLU(1.10)=0.00!).
   * Draws labeled inputs X_i, exact edge weight labels w_i, summing junction Σ with bias b,
   * activation badge (ReLU / Sigmoid / Tanh), and active output node A with glowing signal pulses.
   */
  function singleNeuron(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {}, getValues: function () { return { z: 0, a: 0 }; } };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var inputs = Array.isArray(opts.inputs) && opts.inputs.length
      ? opts.inputs
      : [
          { label: 'X₁', val: 1.5, w: 0.8, wLabel: 'w₁ = 0.8' },
          { label: 'X₂', val: -0.5, w: 1.2, wLabel: 'w₂ = 1.2' },
        ];
    var bias = typeof opts.bias === 'number' ? opts.bias : 0.5;
    var actName = (opts.activation || 'ReLU').trim();
    var actKey = actName.toLowerCase();

    // Compute EXACT mathematical forward pass values in JavaScript!
    var zVal = bias;
    for (var i = 0; i < inputs.length; i++) {
      zVal += Number(inputs[i].val || 0) * Number(inputs[i].w || 0);
    }
    var aVal = zVal;
    if (actKey === 'relu') {
      aVal = Math.max(0, zVal);
    } else if (actKey === 'sigmoid') {
      aVal = 1 / (1 + Math.exp(-zVal));
    } else if (actKey === 'tanh') {
      aVal = Math.tanh(zVal);
    }

    var W = 460, H = 208;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';
    var bgNode = dark ? '#0F172A' : '#FFFFFF';
    var inCol = '#38BDF8';
    var sumCol = '#FBBF24';
    var outCol = '#34D399';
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
    var cyMid = 104;
    var rIn = 21;
    var rSum = 26;
    var rOut = 23;

    var inEdges = [];
    var inDots = [];

    // Draw edges from each input X_i to Σ + exact edge weight label!
    var nIn = inputs.length;
    var spanY = nIn === 1 ? 0 : Math.min(82, (nIn - 1) * 76);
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
      var wStr = inp.wLabel || ('w' + (k + 1) + ' = ' + inp.w);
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
      vLbl.textContent = String(inp.val);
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
    bTxt.textContent = 'bias b = ' + (bias >= 0 ? '+' + bias : String(bias));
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
    zReadout.textContent = 'Z = ' + zVal.toFixed(2);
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
    aReadout.textContent = 'A = ' + aVal.toFixed(2);
    svg.appendChild(aReadout);

    host.appendChild(svg);

    var zDom = opts.zSelector ? document.querySelector(opts.zSelector) : null;
    var aDom = opts.aSelector ? document.querySelector(opts.aSelector) : null;

    function setProgress(p) {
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
      var curZ = zVal * clamp01((prog - 0.15) / 0.35);
      zReadout.textContent = 'Z = ' + curZ.toFixed(2);
      if (zDom) zDom.textContent = 'Z = ' + curZ.toFixed(2);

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
      var curA = aVal * clamp01((prog - 0.45) / 0.25);
      aReadout.textContent = 'A = ' + curA.toFixed(2);
      aReadout.setAttribute('opacity', p2 > 0.05 ? '1' : '0.35');
      if (aDom) aDom.textContent = 'A = ' + curA.toFixed(2);
    }

    setProgress(0.8);
    return {
      setProgress: setProgress,
      update: setProgress,
      getValues: function () { return { z: Number(zVal.toFixed(4)), a: Number(aVal.toFixed(4)) }; },
    };
  }

  // ---- 6. VHS-Style Terminal CLI Replay (Linux / Git / Docker / K8s / Python) ----
  function terminal(target, opts) {
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) return { setProgress: function () {}, update: function () {} };
    var NS = 'http://www.w3.org/2000/svg';
    function mk(tag, attrs, txt) {
      var e = document.createElementNS(NS, tag);
      if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, String(attrs[k])); });
      if (txt !== undefined && txt !== null) e.textContent = String(txt);
      return e;
    }
    var title = (opts && opts.title) || 'zsh — docker & git workflow';
    var promptPrefix = (opts && opts.prompt) || 'dev@studio:~$ ';
    var rawCmds = (opts && Array.isArray(opts.commands) && opts.commands.length)
      ? opts.commands
      : [
          { cmd: 'git checkout -b feat/auth-jwt', output: ["Switched to a new branch 'feat/auth-jwt'"], exitCode: 0 },
          { cmd: 'docker compose up -d postgres', output: ['[+] Running 2/2', ' ✔ Network app_net   Created', ' ✔ Container pg_main Started'], exitCode: 0 },
          { cmd: 'pnpm test --run', output: [' ✓ auth.spec.ts (12 tests) 42ms', ' Test Files  1 passed (1)  ·  Exit 0'], exitCode: 0 },
        ];

    var cmds = rawCmds.slice(0, 4).map(function (c) {
      var out = Array.isArray(c.output) ? c.output : (c.output ? String(c.output).split('\n') : []);
      return { cmd: String(c.cmd || ''), output: out.slice(0, 3), exitCode: c.exitCode !== undefined ? Number(c.exitCode) : 0 };
    });

    var vbW = 540, vbH = 310;
    host.innerHTML = '';
    var svg = mk('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;border-radius:12px;background:#0B1120;border:1px solid #334155;font-family:"SF Mono","JetBrains Mono","Fira Code",ui-monospace,monospace;',
    });

    // macOS window titlebar
    svg.appendChild(mk('rect', { x: 0, y: 0, width: vbW, height: 32, fill: '#1E293B' }));
    svg.appendChild(mk('circle', { cx: 18, cy: 16, r: 5.5, fill: '#EF4444' }));
    svg.appendChild(mk('circle', { cx: 36, cy: 16, r: 5.5, fill: '#F59E0B' }));
    svg.appendChild(mk('circle', { cx: 54, cy: 16, r: 5.5, fill: '#10B981' }));
    svg.appendChild(mk('text', { x: vbW / 2, y: 20, 'text-anchor': 'middle', fill: '#94A3B8', 'font-size': '10.5', 'font-weight': '700' }, title));

    var cursorY = 56;
    var entries = [];
    cmds.forEach(function (c, idx) {
      var g = mk('g', { opacity: '1' });
      var promptEl = mk('text', { x: 18, y: cursorY, fill: '#38BDF8', 'font-size': '11', 'font-weight': '700' }, promptPrefix);
      var cmdEl = mk('text', { x: 18 + promptPrefix.length * 6.8, y: cursorY, fill: '#F8FAFC', 'font-size': '11', 'font-weight': '700' }, c.cmd);
      g.appendChild(promptEl);
      g.appendChild(cmdEl);
      cursorY += 18;

      var outEls = [];
      c.output.forEach(function (line) {
        var col = c.exitCode !== 0
          ? '#F87171'
          : (/✔|✓|passed|Started|Created|OK/i.test(line) ? '#34D399' : (/warn|⚠/i.test(line) ? '#FBBF24' : '#CBD5E1'));
        var oEl = mk('text', { x: 22, y: cursorY, fill: col, 'font-size': '10.2', 'font-weight': '600', opacity: '0' }, String(line).slice(0, 68));
        g.appendChild(oEl);
        outEls.push(oEl);
        cursorY += 16;
      });
      cursorY += 12;
      svg.appendChild(g);
      entries.push({ g: g, cmdEl: cmdEl, fullCmd: c.cmd, outEls: outEls, idx: idx });
    });

    // Bottom status strip
    svg.appendChild(mk('rect', { x: 0, y: vbH - 24, width: vbW, height: 24, fill: '#111827' }));
    var statusTxt = mk('text', { x: 16, y: vbH - 9, fill: '#34D399', 'font-size': '9.4', 'font-weight': '700' }, '● READY · EXIT 0');
    svg.appendChild(statusTxt);
    svg.appendChild(mk('text', { x: vbW - 16, y: vbH - 9, 'text-anchor': 'end', fill: '#64748B', 'font-size': '9.2', 'font-weight': '700' }, 'VHS Deterministic CLI'));

    host.appendChild(svg);

    function setProgressT(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var n = Math.max(1, entries.length);
      var slot = 0.86 / n;
      entries.forEach(function (en, i) {
        var start = i * slot;
        var loc = Math.max(0, Math.min(1, (cl - start + 0.06) / slot));
        en.g.setAttribute('opacity', loc > 0.02 || i === 0 ? '1' : '0.15');
        var typeFrac = Math.min(1, loc / 0.52);
        var chars = Math.max(i === 0 ? 4 : 0, Math.round(en.fullCmd.length * typeFrac));
        en.cmdEl.textContent = en.fullCmd.slice(0, chars) + (typeFrac < 1 && loc > 0.02 ? '▋' : '');
        var outFrac = Math.max(0, Math.min(1, (loc - 0.50) / 0.36));
        en.outEls.forEach(function (oe, oi) {
          var oVis = outFrac >= (oi / Math.max(1, en.outEls.length)) * 0.7 ? Math.min(1, outFrac * 1.4) : 0;
          oe.setAttribute('opacity', oVis.toFixed(2));
        });
      });
      var doneCount = Math.min(n, Math.floor(cl * n) + 1);
      statusTxt.textContent = '● STEP ' + doneCount + '/' + n + ' · EXIT 0';
    }
    setProgressT(0.92);
    return { setProgress: setProgressT, update: setProgressT };
  }

  global.AlgoViz = {
    codeStepper: codeStepper,
    neuralNet: neuralNet,
    arraySort: arraySort,
    treeGraph: treeGraph,
    singleNeuron: singleNeuron,
    terminal: terminal,
  };
})(typeof window !== 'undefined' ? window : globalThis);
