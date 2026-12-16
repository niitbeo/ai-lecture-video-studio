/* AI Lecture Video Studio — Offline Deterministic Chinese Stroke-Order, Chao 5-Level Tone & Ruby Sentence Engine (HanziViz) */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var _cache = {};
  var _uid = 0;

  function elOf(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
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

  function parseRgbLum(str) {
    if (!str) return null;
    var m = String(str).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
    if (!m) return null;
    if (m[4] !== undefined && Number(m[4]) <= 0.18) return null;
    return (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
  }

  function detectDark(host, explicitDark) {
    if (typeof explicitDark === 'boolean') return explicitDark;
    try {
      var probes = [];
      if (host && host.closest) {
        var st = host.closest('.h5-stage');
        if (st) probes.push(st);
      }
      var qSt = document.querySelector('.h5-stage');
      if (qSt && probes.indexOf(qSt) === -1) probes.push(qSt);
      if (document.body) probes.push(document.body);
      if (document.documentElement) probes.push(document.documentElement);
      for (var i = 0; i < probes.length; i++) {
        var cs = getComputedStyle(probes[i]);
        var bgLum = parseRgbLum(cs.backgroundColor);
        if (bgLum !== null) return bgLum < 0.48;
      }
      if (document.body) {
        var fgLum = parseRgbLum(getComputedStyle(document.body).color);
        if (fgLum !== null) return fgLum > 0.58;
      }
    } catch (e) {}
    return false;
  }

  function safeTrunc(raw, maxLen) {
    var s = String(raw || '').trim();
    if (s.length <= maxLen) return s;
    var cut = s.slice(0, maxLen - 1);
    var op = cut.lastIndexOf('(');
    var cp = cut.lastIndexOf(')');
    if (op > cp && op > 4) return cut.slice(0, op).trim();
    var sp = cut.lastIndexOf(' ');
    if (sp > Math.floor(maxLen * 0.62)) cut = cut.slice(0, sp);
    return cut.trim() + '…';
  }

  function inferPinyinTone(py) {
    var s = String(py || '').trim();
    if (!s) return 5;
    if (/[āēīōūǖĀĒĪŌŪǕ]/.test(s) || /1\b/.test(s)) return 1;
    if (/[áéíóúǘÁÉÍÓÚǗ]/.test(s) || /2\b/.test(s)) return 2;
    if (/[ǎěǐǒǔǚǍĚǏǑǓǙ]/.test(s) || /3\b/.test(s)) return 3;
    if (/[àèìòùǜÀÈÌÒÙǛ]/.test(s) || /4\b/.test(s)) return 4;
    return 5;
  }

  function tonePalette(isDark) {
    return isDark
      ? { 1: '#F87171', 2: '#34D399', 3: '#60A5FA', 4: '#C084FC', 5: '#CBD5E1' }
      : { 1: '#DC2626', 2: '#047857', 3: '#1D4ED8', 4: '#7C3AED', 5: '#475569' };
  }

  function detectScriptOrigin() {
    try {
      if (global.location && global.location.origin && global.location.origin !== 'null' && /^https?:/i.test(global.location.origin)) {
        return global.location.origin;
      }
      var scripts = document.querySelectorAll('script[src]');
      for (var i = 0; i < scripts.length; i++) {
        var src = scripts[i].getAttribute('src') || '';
        if (src.indexOf('hanzi-viz.js') !== -1 || src.indexOf('/vendor/') !== -1) {
          var m = src.match(/^(https?:\/\/[^/]+)/i);
          if (m) return m[1];
        }
      }
    } catch (e) {}
    return '';
  }

  function medianToPath(pts) {
    if (!Array.isArray(pts) || pts.length === 0) return '';
    var d = 'M ' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      d += ' L ' + pts[i][0] + ' ' + pts[i][1];
    }
    return d;
  }

  function loadCharData(ch, baseUrl) {
    var inline = global.__HANZI_INLINE_DATA__ || {};
    if (inline[ch]) return Promise.resolve(inline[ch]);
    if (global.__HANZI_OFFLINE__) return Promise.resolve(null);
    if (_cache[ch]) return Promise.resolve(_cache[ch]);
    var root = baseUrl || global.__STUDIO_API_ORIGIN__ || detectScriptOrigin() || '';
    var url = root + '/api/vendor/hanzi/' + encodeURIComponent(ch);
    return fetch(url)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        _cache[ch] = data;
        return data;
      })
      .catch(function () {
        return null;
      });
  }

  function extractCjkChars(str) {
    return Array.from(String(str || '')).filter(function (ch) { return /\p{Script=Han}/u.test(ch); });
  }

  /**
   * 1. HanziViz.mount(target, charOrOpts, opts)
   * Authentic Chinese calligraphy Tianzige (田字格) with deterministic 60fps stroke-by-stroke reveal & radical highlight.
   * Supports:
   *   - HanziViz.mount("#sim", "好", { size: 156, pinyin: "hǎo", meaning: "Tốt / Đẹp", radical: "女 (Nữ)" })
   *   - HanziViz.mount("#sim", "合作", { title: "...", pinyin: "hé zuò", meaning: "Hợp tác" })
   *   - HanziViz.mount("#sim", { title: "...", chars: [{ char: "休", pinyin: "xiū", meaning: "Nghỉ ngơi", radical: "亻+木" }, ...] })
   */
  function mount(target, charStr, rawOpts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };

    var opts = rawOpts || {};
    if (charStr && typeof charStr === 'object' && !Array.isArray(charStr)) {
      opts = charStr;
      charStr = opts.char || opts.hanzi || opts.word || opts.text || '';
    }

    var isDark = detectDark(host, typeof opts.isDark === 'boolean' ? opts.isDark : opts.dark);
    var tCols = tonePalette(isDark);
    var showGrid = !(opts && opts.showGrid === false);
    var showStrokeCount = !(opts && opts.showStrokeCount === false);
    var strokeColor = opts.strokeColor || (isDark ? '#F8FAFC' : '#0F172A');
    var radicalColor = opts.radicalColor || (isDark ? '#F87171' : '#DC2626');
    var outlineColor = opts.outlineColor || (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.13)');
    var gridColor = isDark ? 'rgba(248,113,113,0.34)' : 'rgba(220,38,38,0.32)';
    var boxBg = isDark ? '#111827' : '#FFFDF9';
    var boxBorder = isDark ? '#F87171' : '#DC2626';
    var cardBg = isDark ? '#0B1324' : '#FFFFFF';
    var cardBorder = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';

    var charSpecs = [];
    var rawList = Array.isArray(opts.chars) ? opts.chars : Array.isArray(opts.characters) ? opts.characters : Array.isArray(opts.items) ? opts.items : null;
    var entries = rawList || [Object.assign({}, opts, { char: charStr || opts.char || opts.hanzi || opts.word })];
    var invalidEntry = !entries.length;
    entries.forEach(function (entry) {
      var it = typeof entry === 'string' ? { char: entry } : (entry || {});
      var chars = extractCjkChars(it.char || it.hanzi || it.word || it.text);
      if (!chars.length) invalidEntry = true;
      var pinyin = String(it.pinyin || it.ruby || it.py || '').trim();
      var syllables = pinyin.split(/\s+/);
      var gloss = String(it.meaning || it.gloss || it.vi || it.sub || '');
      var radical = String(it.radical || it.structure || '');
      chars.forEach(function (ch, i) {
        var separate = syllables.length === chars.length;
        // A word gloss or unsplit transcription belongs to the complete word.
        var wordLabel = chars.length > 1 && i === 0 ? [chars.join(''), separate ? '' : pinyin, gloss, radical].filter(Boolean).join(' · ') : '';
        charSpecs.push({ char: ch, pinyin: separate ? syllables[i] : chars.length === 1 ? pinyin : '',
          meaning: chars.length === 1 ? gloss : wordLabel, radical: chars.length === 1 ? radical || it.note || '' : '' });
      });
    });
    if (invalidEntry) {
      host.textContent = 'Thiếu chữ Hán trong dữ liệu của cảnh.';
      host.setAttribute('data-hanzi-error', host.textContent);
      return { setProgress: function () {}, update: function () {} };
    }
    host.removeAttribute('data-hanzi-error');

    var count = charSpecs.length;
    var defaultSize = count === 1 ? 154 : count === 2 ? 128 : count === 3 ? 104 : 86;
    var size = opts.size ? Math.min(Number(opts.size) || defaultSize, count >= 3 ? 108 : count === 2 ? 136 : 172) : defaultSize;
    var sharedMeaning = String(opts.translation || (rawList && (opts.meaning || opts.vi)) || '');
    var sharedNote = String(opts.note || (count > 1 ? (opts.radical || opts.structure || '') : '') || '');

    host.innerHTML = '';
    var outer = document.createElement('div');
    outer.setAttribute('data-vendor-viz', 'hanzi-stroke');
    outer.style.cssText =
      'width:100%;height:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;align-items:center;gap:8px;padding:12px 14px;border-radius:12px;background:' +
      cardBg +
      ';border:1px solid ' +
      cardBorder +
      ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

    if (count >= 3) {
      if (!opts.size) outer.setAttribute('data-hanzi-group', '');
      if (!document.getElementById('hanzi-group-layout')) {
        var layout = document.createElement('style');
        layout.id = 'hanzi-group-layout';
        layout.textContent = '[data-hanzi-char][hidden]{display:none!important}' +
          '@media (orientation:portrait){[data-hanzi-group] [data-hanzi-row]{display:grid!important;' +
          'grid-template-columns:repeat(2,minmax(0,1fr));justify-items:center}' +
          '[data-hanzi-group] [data-hanzi-char]{width:clamp(86px,23vmin,156px);max-width:100%}' +
          '[data-hanzi-row][data-single] [data-hanzi-char]:not([hidden]){grid-column:1/-1}' +
          '[data-hanzi-group] [data-hanzi-char] svg{width:clamp(86px,23vmin,156px);max-width:100%}}';
        document.head.appendChild(layout);
      }
    }

    // Top bar: title (if provided) + radical/stroke legend
    var headBar = document.createElement('div');
    headBar.style.cssText = 'width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;';
    var titleTxt = String(opts.title || (count > 1 ? 'Bút Thuận & Cấu Tạo Từ Hán Ngữ' : 'Quy Tắc Bút Thuận Ô Điền Tự (田字格)'));
    var titleSpan = document.createElement('span');
    titleSpan.style.cssText = 'font-size:12px;font-weight:800;color:' + ink + ';';
    titleSpan.textContent = titleTxt;
    headBar.appendChild(titleSpan);

    var legSpan = document.createElement('span');
    legSpan.style.cssText = 'display:inline-flex;align-items:center;gap:8px;font-size:10px;font-weight:800;';
    legSpan.innerHTML =
      '<span style="color:' + radicalColor + ';">● Bộ thủ</span>' +
      '<span style="color:' + (isDark ? '#CBD5E1' : '#334155') + ';">● Nét bút thuận</span>';
    headBar.appendChild(legSpan);
    outer.appendChild(headBar);

    // Center row of Tianzige boxes
    var row = document.createElement('div');
    row.style.cssText = 'width:100%;flex:1;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:' + (count >= 3 ? '10px' : '16px') + ';';

    row.setAttribute('data-hanzi-row', '');
    var boxControllers = [];
    var lastProgress = 0.88;
    var pageSize = 4;

    charSpecs.forEach(function (spec) {
      var ch = spec.char;
      var wrap = document.createElement('div');
      wrap.dataset.hanziChar = ch;
      wrap.dataset.hanziStatus = 'loading';
      wrap.style.cssText = 'display:inline-flex;flex-direction:column;align-items:center;gap:5px;max-width:100%;overflow-wrap:anywhere;text-align:center;';

      if (spec.pinyin) {
        var py = document.createElement('div');
        var pyTone = inferPinyinTone(spec.pinyin);
        py.textContent = spec.pinyin;
        py.style.cssText =
          'font-size:' + Math.max(13, Math.round(size * 0.125)) + 'px;font-weight:800;letter-spacing:0.02em;line-height:1.1;color:' +
          (tCols[pyTone] || (isDark ? '#38BDF8' : '#0284C7')) + ';';
        wrap.appendChild(py);
      }

      var svg = makeEl('svg', {
        viewBox: '0 0 1024 1024',
        width: String(size),
        height: String(size),
        style:
          'display:block;max-width:100%;height:auto;border-radius:12px;background:' +
          boxBg +
          ';border:2.2px solid ' +
          boxBorder +
          ';box-shadow:0 6px 18px rgba(15,23,42,0.10);overflow:hidden;',
      });

      if (showGrid) {
        svg.appendChild(makeEl('line', { x1: '0', y1: '512', x2: '1024', y2: '512', stroke: gridColor, 'stroke-width': '10', 'stroke-dasharray': '28 20' }));
        svg.appendChild(makeEl('line', { x1: '512', y1: '0', x2: '512', y2: '1024', stroke: gridColor, 'stroke-width': '10', 'stroke-dasharray': '28 20' }));
        svg.appendChild(makeEl('line', { x1: '0', y1: '0', x2: '1024', y2: '1024', stroke: gridColor, 'stroke-width': '6', 'stroke-dasharray': '22 24', opacity: '0.52' }));
        svg.appendChild(makeEl('line', { x1: '1024', y1: '0', x2: '0', y2: '1024', stroke: gridColor, 'stroke-width': '6', 'stroke-dasharray': '22 24', opacity: '0.52' }));
      }

      var defs = makeEl('defs');
      svg.appendChild(defs);

      var charLayer = makeEl('g', { transform: 'scale(1, -1) translate(0, -900)' });
      svg.appendChild(charLayer);

      var fallbackText = makeEl('text', {
        x: '512',
        y: '745',
        'text-anchor': 'middle',
        fill: strokeColor,
        'font-size': '740',
        'font-family': '"Kaiti SC","STKaiti","PingFang SC","Noto Serif SC",serif',
      }, ch);
      svg.appendChild(fallbackText);

      var tipDot = makeEl('circle', {
        cx: '512',
        cy: '512',
        r: '26',
        fill: '#F59E0B',
        stroke: '#FFFFFF',
        'stroke-width': '10',
        opacity: '0',
      });
      charLayer.appendChild(tipDot);

      wrap.appendChild(svg);

      var footer = document.createElement('div');
      footer.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:2px;';

      var badgeRow = document.createElement('div');
      badgeRow.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;';
      if (spec.meaning) {
        var meaningEl = document.createElement('span');
        meaningEl.textContent = spec.meaning;
        meaningEl.style.cssText = 'font-size:11.5px;font-weight:800;color:' + ink + ';';
        badgeRow.appendChild(meaningEl);
      }
      var badgeEl = null;
      if (showStrokeCount) {
        badgeEl = document.createElement('span');
        badgeEl.style.cssText =
          'padding:1.5px 7px;border-radius:999px;font-size:10.5px;font-weight:800;background:' +
          (isDark ? 'rgba(248,113,113,0.18)' : 'rgba(220,38,38,0.10)') +
          ';color:' +
          radicalColor +
          ';';
        badgeEl.textContent = ch;
        badgeRow.appendChild(badgeEl);
      }
      if (badgeRow.childNodes.length > 0) footer.appendChild(badgeRow);

      if (spec.radical) {
        var radEl = document.createElement('div');
        radEl.textContent = spec.radical;
        radEl.style.cssText = 'font-size:10px;font-weight:700;color:' + muted + ';';
        footer.appendChild(radEl);
      }
      if (footer.childNodes.length > 0) wrap.appendChild(footer);
      row.appendChild(wrap);

      var ctrl = {
        wrap: wrap,
        strokeItems: [],
        tipDot: tipDot,
        badgeEl: badgeEl,
        fallbackText: fallbackText,
        fallbackScaleGroup: svg,
      };
      boxControllers.push(ctrl);

      loadCharData(ch, opts && opts.apiOrigin).then(function (data) {
        if (!data || !Array.isArray(data.strokes) || !data.strokes.length ||
            !Array.isArray(data.medians) || data.medians.length !== data.strokes.length ||
            !data.strokes.every(function (d) { return typeof d === 'string' && d.trim(); }) ||
            !data.medians.every(function (points) {
              return Array.isArray(points) && points.length >= 2 && points.every(function (pt) {
                return Array.isArray(pt) && pt.length === 2 && pt.every(Number.isFinite);
              });
            })) {
          wrap.dataset.hanziStatus = 'missing';
          var warning = document.createElement('span');
          warning.textContent = 'Thiếu dữ liệu thứ tự nét của ' + ch;
          warning.setAttribute('data-hanzi-error', warning.textContent);
          wrap.appendChild(warning);
          return;
        }
        wrap.dataset.hanziStatus = 'ready';
        if (fallbackText.parentNode) fallbackText.parentNode.removeChild(fallbackText);
        var radSet = {};
        (data.radStrokes || []).forEach(function (idx) { radSet[idx] = true; });

        // 1. Guide outline
        data.strokes.forEach(function (d) {
          charLayer.insertBefore(makeEl('path', { d: d, fill: outlineColor }), tipDot);
        });

        // 2. Clipped calligraphy brush strokes along MakeMeAHanzi medians
        data.strokes.forEach(function (d, idx) {
          _uid += 1;
          var clipId = 'hz_clip_' + _uid;
          var cp = makeEl('clipPath', { id: clipId });
          cp.appendChild(makeEl('path', { d: d }));
          defs.appendChild(cp);

          var med = (data.medians && data.medians[idx]) || [];
          var medPath = medianToPath(med);
          var color = radSet[idx] ? radicalColor : strokeColor;
          var brush = makeEl('path', {
            d: medPath,
            fill: 'none',
            stroke: color,
            'stroke-width': '165',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'clip-path': 'url(#' + clipId + ')',
            opacity: '0',
          });
          charLayer.insertBefore(brush, tipDot);
          var len = med.slice(1).reduce(function (length, pt, i) {
            return length + Math.hypot(pt[0] - med[i][0], pt[1] - med[i][1]);
          }, 0);
          brush.setAttribute('stroke-dasharray', String(len));
          brush.setAttribute('stroke-dashoffset', String(len));
          ctrl.strokeItems.push({ brush: brush, len: len, med: med });
        });

        applyProgress(lastProgress);
      });
    });

    outer.appendChild(row);

    if (sharedMeaning || sharedNote) {
      var bot = document.createElement('div');
      bot.style.cssText = 'width:100%;text-align:center;display:flex;flex-direction:column;gap:2px;';
      if (sharedMeaning) {
        var sm = document.createElement('div');
        sm.style.cssText = 'font-size:12.5px;font-weight:800;color:' + ink + ';';
        sm.textContent = 'Nghĩa: ' + sharedMeaning;
        bot.appendChild(sm);
      }
      if (sharedNote) {
        var sn = document.createElement('div');
        sn.style.cssText = 'font-size:10.5px;font-weight:700;color:' + muted + ';';
        sn.textContent = sharedNote;
        bot.appendChild(sn);
      }
      outer.appendChild(bot);
    }

    host.appendChild(outer);

    function applyProgress(p) {
      lastProgress = Math.max(0, Math.min(1, Number(p) || 0));
      var totalBoxes = Math.max(1, boxControllers.length);
      var globalNorm = Math.max(0, Math.min(1, (lastProgress - 0.03) / 0.70));

      var activeBox = Math.min(totalBoxes - 1, Math.floor(globalNorm * totalBoxes));
      row.toggleAttribute('data-single', totalBoxes - Math.floor(activeBox / pageSize) * pageSize === 1);
      boxControllers.forEach(function (ctrl, bIdx) {
        ctrl.wrap.hidden = Math.floor(bIdx / pageSize) !== Math.floor(activeBox / pageSize);
        var boxStart = bIdx / totalBoxes;
        var boxEnd = (bIdx + 1) / totalBoxes;
        var boxNorm = Math.max(0, Math.min(1, (globalNorm - boxStart) / Math.max(0.001, boxEnd - boxStart)));
        var n = ctrl.strokeItems.length;
        if (n === 0) {
          if (ctrl.fallbackText && ctrl.fallbackText.parentNode) {
            ctrl.fallbackText.setAttribute('opacity', Math.max(0.25, boxNorm).toFixed(2));
          }
          return;
        }
        var completedCount = 0;
        var activeTip = null;
        for (var i = 0; i < n; i++) {
          var it = ctrl.strokeItems[i];
          var segStart = i / n;
          var segEnd = (i + 1) / n;
          var local = Math.max(0, Math.min(1, (boxNorm - segStart) / Math.max(0.001, segEnd - segStart)));
          if (local > 0.02) completedCount = i + 1;
          if (local <= 0.005) {
            it.brush.setAttribute('opacity', '0');
            it.brush.setAttribute('stroke-dashoffset', String(it.len));
          } else {
            it.brush.setAttribute('opacity', '1');
            it.brush.setAttribute('stroke-dashoffset', String((it.len * (1 - local)).toFixed(1)));
            if (local < 0.995) {
              try {
                activeTip = it.brush.getPointAtLength(it.len * local);
              } catch (e) {}
            }
          }
        }
        if (activeTip && boxNorm > 0.01 && boxNorm < 0.995) {
          ctrl.tipDot.setAttribute('cx', activeTip.x.toFixed(1));
          ctrl.tipDot.setAttribute('cy', activeTip.y.toFixed(1));
          ctrl.tipDot.setAttribute('opacity', '0.95');
        } else {
          ctrl.tipDot.setAttribute('opacity', '0');
        }
        if (ctrl.badgeEl) {
          ctrl.badgeEl.textContent = 'Nét ' + completedCount + '/' + n;
        }
      });
    }

    applyProgress(lastProgress);
    return { setProgress: applyProgress, update: applyProgress };
  }

  /**
   * 2. HanziViz.toneCurve(target, opts)
   * Authentic Chao 5-Level Tone Pitch Contour (55, 35, 214, 51) synced to progress.
   * Supports:
   *   - Single tone card: HanziViz.toneCurve("#t3", { tone: 3, sample: "mǎ", label: "Thanh 3 (214)" })
   *   - Full 4-tone / Tone-Sandhi dashboard: HanziViz.toneCurve("#sim", { title: "...", tones: [...] }) or HanziViz.toneCurve("#sim", { title: "..." })
   */
  function toneCurve(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var isDark = detectDark(host, typeof opts.isDark === 'boolean' ? opts.isDark : opts.dark);
    var tCols = tonePalette(isDark);

    var rawList = Array.isArray(opts.tones) ? opts.tones : Array.isArray(opts.items) ? opts.items : Array.isArray(opts.syllables) ? opts.syllables : null;
    var hasSingleTone = !rawList && opts.tone !== undefined && opts.tone !== null && opts.tone !== 'all' && Number(opts.tone) >= 1 && Number(opts.tone) <= 5;

    if (!hasSingleTone) {
      var list = rawList && rawList.length > 0
        ? rawList.slice(0, 4)
        : [
            { tone: 1, sample: 'mā (妈)', label: 'Thanh 1 · Cao bằng (55)', meaning: 'Mẹ' },
            { tone: 2, sample: 'má (麻)', label: 'Thanh 2 · Đi lên (35)', meaning: 'Cây gai' },
            { tone: 3, sample: 'mǎ (马)', label: 'Thanh 3 · Trầm gãy (214)', meaning: 'Con ngựa' },
            { tone: 4, sample: 'mà (骂)', label: 'Thanh 4 · Đi xuống (51)', meaning: 'Mắng' },
          ];

      var bg = isDark ? '#0B1324' : '#FFFFFF';
      var panel = isDark ? '#111C33' : '#F8FAFC';
      var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
      var ink = isDark ? '#F8FAFC' : '#0F172A';
      var muted = isDark ? '#94A3B8' : '#475569';
      var gridStroke = isDark ? 'rgba(148,163,184,0.20)' : 'rgba(15,23,42,0.11)';

      var vbW = 540, vbH = 310;
      host.innerHTML = '';
      var svgM = makeEl('svg', {
        'data-vendor-viz': 'hanzi-tone',
        viewBox: '0 0 ' + vbW + ' ' + vbH,
        width: '100%',
        height: '100%',
        preserveAspectRatio: 'xMidYMid meet',
        style: 'display:block;border-radius:12px;background:' + bg + ';border:1px solid ' + border + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
      });

      var mTitle = opts.title || 'Thang Cao Độ 5 Bậc Chao (55 – 35 – 214 – 51) Trong Tiếng Trung';
      svgM.appendChild(makeEl('text', { x: 16, y: 22, fill: ink, 'font-size': '11.4', 'font-weight': '800' }, safeTrunc(mTitle, 44)));
      svgM.appendChild(makeEl('text', { x: vbW - 16, y: 22, 'text-anchor': 'end', fill: muted, 'font-size': '9.8', 'font-weight': '800' }, 'Thang âm vực: 1 (Thấp) → 5 (Cao)'));

      var isTwoColOnly = list.length <= 2;
      var cols = list.length === 1 ? 1 : 2;
      var rows = list.length <= 2 ? 1 : 2;
      var padX = 16, topY = 34, botReserve = opts.note ? 26 : 14;
      var gapX = 12, gapY = 10;
      var cellW = (vbW - padX * 2 - gapX * (cols - 1)) / cols;
      var cellH = (vbH - topY - botReserve - gapY * (rows - 1)) / rows;

      var subCurves = [];
      list.forEach(function (item, idx) {
        var tNum = Number(item.tone) || inferPinyinTone(item.sample || item.pinyin || '') || ((idx % 4) + 1);
        if (tNum < 1 || tNum > 5) tNum = 1;
        var col = item.color || tCols[tNum] || tCols[1];
        var defLabels = ['Thanh 1 (55)', 'Thanh 2 (35)', 'Thanh 3 (214)', 'Thanh 4 (51)', 'Thanh nhẹ (0)'];
        var defSamples = ['mā', 'má', 'mǎ', 'mà', 'ma'];
        var lbl = String(item.label || item.name || defLabels[tNum - 1]);
        var smp = String(item.sample || item.pinyin || defSamples[tNum - 1]);
        var mng = String(item.meaning || item.gloss || item.note || '');
        var pitchMode = String(item.contour || item.pitch || '');

        var cx0 = padX + (idx % cols) * (cellW + gapX);
        var cy0 = topY + Math.floor(idx / cols) * (cellH + gapY);

        var cg = makeEl('g');
        cg.appendChild(makeEl('rect', { x: cx0, y: cy0, width: cellW, height: cellH, rx: 9, fill: panel, stroke: border, 'stroke-width': '1' }));

        // Card header: sample + label
        cg.appendChild(makeEl('text', { x: cx0 + 12, y: cy0 + 18, fill: col, 'font-size': isTwoColOnly ? '13' : '11.4', 'font-weight': '900' }, safeTrunc(smp, 16)));
        cg.appendChild(makeEl('text', { x: cx0 + cellW - 10, y: cy0 + 17.5, 'text-anchor': 'end', fill: ink, 'font-size': isTwoColOnly ? '10.2' : '9.2', 'font-weight': '800' }, safeTrunc(lbl, 22)));

        var staveTop = cy0 + (isTwoColOnly ? 38 : 28);
        var staveBot = cy0 + cellH - (mng ? 24 : 14);
        var stepY = (staveBot - staveTop) / 4;
        var xL = cx0 + 30, xR = cx0 + cellW - 18;
        var xMid = (xL + xR) / 2;

        [5, 4, 3, 2, 1].forEach(function (lvl, li) {
          var ly = staveTop + li * stepY;
          cg.appendChild(makeEl('line', { x1: xL - 4, y1: ly.toFixed(1), x2: xR + 4, y2: ly.toFixed(1), stroke: gridStroke, 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
          cg.appendChild(makeEl('text', { x: cx0 + 14, y: (ly + 3.2).toFixed(1), 'text-anchor': 'middle', fill: muted, 'font-size': '8.4', 'font-weight': '700' }, String(lvl)));
        });

        var yOf = function (lv) { return staveTop + (5 - lv) * stepY; };
        var dPath = '';
        if (pitchMode === '21' || /nửa thanh 3|21\b/.test(lbl.toLowerCase())) {
          dPath = 'M ' + xL + ' ' + yOf(2).toFixed(1) + ' Q ' + xMid.toFixed(1) + ' ' + yOf(1.1).toFixed(1) + ' ' + xR + ' ' + yOf(1).toFixed(1);
        } else if (tNum === 1) {
          dPath = 'M ' + xL + ' ' + yOf(5).toFixed(1) + ' L ' + xR + ' ' + yOf(5).toFixed(1);
        } else if (tNum === 2) {
          dPath = 'M ' + xL + ' ' + yOf(3).toFixed(1) + ' Q ' + xMid.toFixed(1) + ' ' + yOf(3.7).toFixed(1) + ' ' + xR + ' ' + yOf(5).toFixed(1);
        } else if (tNum === 3) {
          var xDip = xL + (xR - xL) * 0.42;
          dPath =
            'M ' + xL + ' ' + yOf(2).toFixed(1) +
            ' Q ' + (xL + (xR - xL) * 0.24).toFixed(1) + ' ' + yOf(1).toFixed(1) + ' ' + xDip.toFixed(1) + ' ' + yOf(1).toFixed(1) +
            ' Q ' + (xL + (xR - xL) * 0.72).toFixed(1) + ' ' + yOf(1.8).toFixed(1) + ' ' + xR + ' ' + yOf(4).toFixed(1);
        } else if (tNum === 4) {
          dPath = 'M ' + xL + ' ' + yOf(5).toFixed(1) + ' Q ' + xMid.toFixed(1) + ' ' + yOf(3.3).toFixed(1) + ' ' + xR + ' ' + yOf(1).toFixed(1);
        } else {
          var xm = xL + (xR - xL) * 0.45;
          dPath = 'M ' + xm.toFixed(1) + ' ' + yOf(2.6).toFixed(1) + ' L ' + (xm + 14).toFixed(1) + ' ' + yOf(2.6).toFixed(1);
        }

        var pathEl = makeEl('path', {
          d: dPath,
          fill: 'none',
          stroke: col,
          'stroke-width': isTwoColOnly ? '5.5' : '4.6',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        });
        cg.appendChild(pathEl);

        var dotEl = makeEl('circle', { r: isTwoColOnly ? '5.5' : '4.8', fill: '#FFFFFF', stroke: col, 'stroke-width': '2.6', cx: xL, cy: yOf(5).toFixed(1) });
        cg.appendChild(dotEl);

        if (mng) {
          cg.appendChild(makeEl('text', { x: cx0 + cellW / 2, y: cy0 + cellH - 7, 'text-anchor': 'middle', fill: muted, 'font-size': '8.8', 'font-weight': '700' }, safeTrunc(mng, 34)));
        }
        svgM.appendChild(cg);

        var pLen = 180;
        try { pLen = Math.max(24, pathEl.getTotalLength()); } catch (e) {}
        pathEl.setAttribute('stroke-dasharray', String(pLen));
        subCurves.push({ path: pathEl, dot: dotEl, len: pLen, idx: idx });
      });

      if (opts.note) {
        svgM.appendChild(makeEl('text', { x: vbW / 2, y: vbH - 8, 'text-anchor': 'middle', fill: muted, 'font-size': '9.4', 'font-weight': '700' }, safeTrunc(opts.note, 74)));
      }
      host.appendChild(svgM);

      function setProgressMulti(p) {
        var cl = Math.max(0.06, Math.min(1, Number(p) || 0));
        var nC = Math.max(1, subCurves.length);
        var span = Math.min(1, cl / 0.82);
        subCurves.forEach(function (sc) {
          var start = (sc.idx / nC) * 0.45;
          var local = Math.max(0.06, Math.min(1, (span - start) / Math.max(0.25, 1 - start)));
          sc.path.setAttribute('stroke-dashoffset', (sc.len * (1 - local)).toFixed(1));
          try {
            var pt = sc.path.getPointAtLength(sc.len * local);
            sc.dot.setAttribute('cx', pt.x.toFixed(1));
            sc.dot.setAttribute('cy', pt.y.toFixed(1));
          } catch (e) {}
        });
      }
      setProgressMulti(0.90);
      return { setProgress: setProgressMulti, update: setProgressMulti };
    }

    // Single-tone compact card mode
    var tone = Number(opts && opts.tone) || 1;
    var label = (opts && opts.label) || ['Thanh 1 (55)', 'Thanh 2 (35)', 'Thanh 3 (214)', 'Thanh 4 (51)', 'Thanh nhẹ'][tone - 1] || 'Thanh 1';
    var sample = (opts && (opts.sample || opts.pinyin)) || ['mā', 'má', 'mǎ', 'mà', 'ma'][tone - 1] || 'mā';
    var color = (opts && opts.color) || tCols[tone] || tCols[1];

    var paths = {
      1: 'M 36 24 L 188 24',
      2: 'M 36 68 Q 112 52 188 24',
      3: 'M 36 90 Q 92 118 118 110 Q 154 96 188 46',
      4: 'M 36 24 Q 114 58 188 112',
      5: 'M 102 78 L 122 78',
    };
    var d = paths[tone] || paths[1];
    host.innerHTML = '';

    var svg = makeEl('svg', {
      'data-vendor-viz': 'hanzi-tone',
      viewBox: '0 0 224 148',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'width:100%;height:100%;max-height:100%;display:block;',
    });
    var sGridStroke = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)';
    var txtColor = isDark ? '#94A3B8' : '#64748B';
    [5, 4, 3, 2, 1].forEach(function (lvl, idx) {
      var y = 24 + idx * 22;
      svg.appendChild(makeEl('line', { x1: '30', y1: String(y), x2: '198', y2: String(y), stroke: sGridStroke, 'stroke-width': '1', 'stroke-dasharray': '4 4' }));
      svg.appendChild(makeEl('text', { x: '18', y: String(y + 4), 'text-anchor': 'middle', fill: txtColor, 'font-size': '10', 'font-weight': '700' }, String(lvl)));
    });

    var curve = makeEl('path', {
      d: d,
      fill: 'none',
      stroke: color,
      'stroke-width': '6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    svg.appendChild(curve);
    var dot = makeEl('circle', { r: '6', fill: '#FFFFFF', stroke: color, 'stroke-width': '3', cx: '36', cy: '24' });
    svg.appendChild(dot);

    svg.appendChild(makeEl('text', {
      x: '112', y: '138', 'text-anchor': 'middle',
      fill: isDark ? '#F1F5F9' : '#0F172A', 'font-size': '11.5', 'font-weight': '800',
    }, safeTrunc(sample + ' · ' + label, 28)));
    host.appendChild(svg);

    var len = 180;
    try { len = Math.max(24, curve.getTotalLength()); } catch (e) {}
    curve.setAttribute('stroke-dasharray', String(len));

    function setProgress(p) {
      var norm = Math.max(0.05, Math.min(1, Number(p) || 0));
      curve.setAttribute('stroke-dashoffset', String((len * (1 - norm)).toFixed(1)));
      try {
        var pt = curve.getPointAtLength(len * norm);
        dot.setAttribute('cx', pt.x.toFixed(1));
        dot.setAttribute('cy', pt.y.toFixed(1));
      } catch (e) {}
    }

    setProgress(0.88);
    return { setProgress: setProgress, update: setProgress };
  }

  /**
   * 3. HanziViz.rubySentence(target, opts)
   * Chinese <ruby> Sentence & Grammar Card with Pleco 4-Color Tone Coding + Word Glosses.
   * Accepts token schemas `{ char, pinyin, tone, meaning }` AND `{ text, ruby, meaning }`.
   */
  function rubySentence(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    var isDark = detectDark(host, typeof opts.isDark === 'boolean' ? opts.isDark : opts.dark);
    var TONE_COLORS = tonePalette(isDark);

    var hasCustomTokens = Boolean(
      (Array.isArray(opts.tokens) && opts.tokens.length) ||
      (Array.isArray(opts.words) && opts.words.length) ||
      (Array.isArray(opts.items) && opts.items.length)
    );
    var rawTokens = (Array.isArray(opts.tokens) && opts.tokens.length)
      ? opts.tokens
      : (Array.isArray(opts.words) && opts.words.length)
        ? opts.words
        : (Array.isArray(opts.items) && opts.items.length)
          ? opts.items
          : [
              { char: '我', pinyin: 'wǒ', tone: 3, meaning: 'Tôi' },
              { char: '今天', pinyin: 'jīn tiān', meaning: 'Hôm nay' },
              { char: '去', pinyin: 'qù', tone: 4, meaning: 'Đi' },
              { char: '图书馆', pinyin: 'tú shū guǎn', meaning: 'Thư viện' },
              { char: '学', pinyin: 'xué', tone: 2, meaning: 'Học' },
              { char: '中文', pinyin: 'zhōng wén', meaning: 'Tiếng Trung' },
            ];

    var title = String(opts.title || 'Mẫu Câu Tiếng Trung · Phiên Âm Pinyin 4 Màu Thanh Điệu');
    var translation = String(
      opts.translation || opts.meaning || opts.vi || opts.subtitle ||
      (hasCustomTokens ? '' : 'Hôm nay tôi đi thư viện học tiếng Trung.')
    );
    var grammarNote = String(
      opts.grammarNote || opts.grammar || opts.structure || opts.note ||
      (hasCustomTokens ? '' : 'Cấu trúc: Chủ ngữ + Thời gian + 去 + Địa điểm + Động từ')
    );

    var bg = isDark ? '#0B1324' : '#FFFFFF';
    var panel = isDark ? '#111C33' : '#F8FAFC';
    var border = isDark ? 'rgba(148,163,184,0.24)' : '#CBD5E1';
    var ink = isDark ? '#F8FAFC' : '#0F172A';
    var muted = isDark ? '#94A3B8' : '#475569';

    var totalChars = 0;
    rawTokens.forEach(function (tk) {
      var cStr = String((tk && (tk.char || tk.text || tk.hanzi || tk.word || tk.zh)) || '');
      totalChars += Math.max(1, Array.from(cStr).length);
    });
    var hanziFontPx = totalChars >= 14 ? 23 : totalChars >= 10 ? 27 : 31;
    var pyFontPx = totalChars >= 14 ? 11.5 : 12.5;

    host.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.setAttribute('data-vendor-viz', 'hanzi-ruby');
    wrap.style.cssText =
      'width:100%;height:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:14px 16px;border-radius:12px;background:' +
      bg +
      ';border:1px solid ' +
      border +
      ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

    // Header + Tone Legend
    var head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;';
    var titleEl = document.createElement('span');
    titleEl.style.cssText = 'font-size:12px;font-weight:800;color:' + ink + ';';
    titleEl.textContent = safeTrunc(title, 44);
    head.appendChild(titleEl);

    var leg = document.createElement('span');
    leg.style.cssText = 'display:inline-flex;gap:8px;font-size:10px;font-weight:800;';
    leg.innerHTML =
      '<span style="color:' + TONE_COLORS[1] + ';">● T1 (55)</span>' +
      '<span style="color:' + TONE_COLORS[2] + ';">● T2 (35)</span>' +
      '<span style="color:' + TONE_COLORS[3] + ';">● T3 (214)</span>' +
      '<span style="color:' + TONE_COLORS[4] + ';">● T4 (51)</span>';
    head.appendChild(leg);
    wrap.appendChild(head);

    // Ruby sentence stage
    var stage = document.createElement('div');
    stage.style.cssText =
      'display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;gap:10px 8px;padding:14px 8px;border-radius:10px;background:' +
      panel +
      ';border:1px solid ' +
      border +
      ';margin:8px 0;';

    var chipEls = [];
    rawTokens.forEach(function (tk, idx) {
      if (!tk) return;
      var charStr = String(tk.char || tk.text || tk.hanzi || tk.word || tk.zh || '').trim();
      var pyStr = String(tk.pinyin || tk.ruby || tk.py || tk.phonetic || '').trim();
      var glossStr = String(tk.meaning || tk.gloss || tk.vi || tk.sub || tk.role || '').trim();
      if (!charStr && !pyStr) return;

      var chars = Array.from(charStr);
      var pySyllables = pyStr ? pyStr.split(/\s+/).filter(Boolean) : [];
      var explicitTone = tk.tone !== undefined ? Number(tk.tone) : NaN;

      var chip = document.createElement('div');
      chip.style.cssText =
        'display:inline-flex;flex-direction:column;align-items:center;gap:3px;padding:5px 8px;border-radius:8px;border:1.5px solid transparent;transition:opacity 120ms ease;';

      var syllablesRow = document.createElement('div');
      syllablesRow.style.cssText = 'display:inline-flex;align-items:flex-end;gap:3px;';

      var primaryCol = TONE_COLORS[5];
      if (chars.length > 1 && pySyllables.length === chars.length) {
        chars.forEach(function (cCh, ci) {
          var sy = pySyllables[ci] || '';
          var tn = Array.isArray(tk.tones) && tk.tones[ci] ? Number(tk.tones[ci]) : inferPinyinTone(sy);
          var sCol = TONE_COLORS[tn] || TONE_COLORS[5];
          if (ci === 0) primaryCol = sCol;
          var rb = document.createElement('ruby');
          rb.style.cssText =
            'font-size:' + hanziFontPx + 'px;font-weight:800;line-height:1.15;color:' + sCol +
            ';font-family:"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif;ruby-position:over;';
          rb.appendChild(document.createTextNode(cCh));
          var rt = document.createElement('rt');
          rt.style.cssText = 'font-size:' + pyFontPx + 'px;font-weight:800;color:' + sCol + ';letter-spacing:0.01em;padding-bottom:2px;';
          rt.textContent = sy;
          rb.appendChild(rt);
          syllablesRow.appendChild(rb);
        });
      } else {
        var singleTone = Number.isFinite(explicitTone) && explicitTone >= 1 && explicitTone <= 5
          ? explicitTone
          : inferPinyinTone(pyStr);
        primaryCol = TONE_COLORS[singleTone] || TONE_COLORS[5];
        var rbSingle = document.createElement('ruby');
        rbSingle.style.cssText =
          'font-size:' + hanziFontPx + 'px;font-weight:800;line-height:1.15;color:' + primaryCol +
          ';font-family:"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif;ruby-position:over;';
        rbSingle.appendChild(document.createTextNode(charStr));
        if (pyStr) {
          var rtSingle = document.createElement('rt');
          rtSingle.style.cssText = 'font-size:' + pyFontPx + 'px;font-weight:800;color:' + primaryCol + ';letter-spacing:0.01em;padding-bottom:2px;';
          rtSingle.textContent = pyStr;
          rbSingle.appendChild(rtSingle);
        }
        syllablesRow.appendChild(rbSingle);
      }

      chip.appendChild(syllablesRow);

      if (glossStr) {
        var glEl = document.createElement('span');
        glEl.style.cssText =
          'font-size:10.5px;font-weight:700;color:' + muted + ';padding:1px 5px;border-radius:4px;background:' +
          (isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.05)') + ';';
        glEl.textContent = safeTrunc(glossStr, 18);
        chip.appendChild(glEl);
      }

      stage.appendChild(chip);
      chipEls.push({ el: chip, col: primaryCol, idx: chipEls.length });
    });
    wrap.appendChild(stage);

    // Translation + Grammar footer
    if (translation || grammarNote) {
      var foot = document.createElement('div');
      foot.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
      if (translation) {
        var trDiv = document.createElement('div');
        trDiv.style.cssText = 'font-size:13px;font-weight:800;color:' + ink + ';';
        trDiv.textContent = '“' + safeTrunc(translation, 76) + '”';
        foot.appendChild(trDiv);
      }
      if (grammarNote) {
        var grDiv = document.createElement('div');
        grDiv.style.cssText = 'font-size:11px;font-weight:700;color:' + muted + ';';
        grDiv.textContent = safeTrunc(grammarNote, 84);
        foot.appendChild(grDiv);
      }
      wrap.appendChild(foot);
    }
    host.appendChild(wrap);

    function setProgressR(p) {
      var cl = Math.max(0, Math.min(1, Number(p) || 0));
      var n = Math.max(1, chipEls.length);
      var activeIdx = Math.min(n - 1, Math.floor(cl * n));
      chipEls.forEach(function (ch) {
        var reached = ch.idx <= activeIdx;
        ch.el.style.opacity = reached ? '1' : '0.32';
        ch.el.style.borderColor = ch.idx === activeIdx ? ch.col : 'transparent';
        ch.el.style.background = ch.idx === activeIdx ? (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.04)') : 'transparent';
      });
    }
    setProgressR(0.92);
    return { setProgress: setProgressR, update: setProgressR };
  }

  global.HanziViz = {
    mount: mount,
    toneCurve: toneCurve,
    rubySentence: rubySentence,
  };
})(typeof window !== 'undefined' ? window : globalThis);
