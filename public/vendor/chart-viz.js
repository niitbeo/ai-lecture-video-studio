/* AI Lecture Video Studio — Deterministic 60fps Financial & Academic ChartViz Engine (powered by Chart.js v4) */
(function (global) {
  'use strict';

  function elOf(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
  }

  function detectDarkTheme() {
    try {
      var cs = getComputedStyle(document.body);
      var bg = cs.backgroundColor || '';
      var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
      if (m && (m[4] === undefined || Number(m[4]) > 0.2)) {
        var lum = (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
        return lum < 0.48;
      }
      var fg = cs.color || '';
      var fm = fg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
      if (fm) {
        var fgLum = (0.299 * Number(fm[1]) + 0.587 * Number(fm[2]) + 0.114 * Number(fm[3])) / 255;
        return fgLum > 0.58;
      }
    } catch (e) {}
    return false;
  }

  function paletteColors(isDark) {
    return isDark
      ? ['#38BDF8', '#34D399', '#FBBF24', '#A78BFA', '#F87171', '#2DD4BF']
      : ['#0284C7', '#059669', '#D97706', '#7C3AED', '#DC2626', '#0D9488'];
  }

  function themeTokens(opts) {
    var isDark = typeof (opts && opts.isDark) === 'boolean' ? opts.isDark : detectDarkTheme();
    return {
      isDark: isDark,
      ink: isDark ? '#F1F5F9' : '#0F172A',
      muted: isDark ? '#94A3B8' : '#475569',
      grid: isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.10)',
      positive: isDark ? '#34D399' : '#059669',
      negative: isDark ? '#F87171' : '#DC2626',
      total: isDark ? '#38BDF8' : '#1D4ED8',
      colors: paletteColors(isDark),
    };
  }

  function ensureCanvas(target, opts) {
    var el = elOf(target);
    if (!el) return null;
    if (el.tagName && el.tagName.toLowerCase() === 'canvas') {
      return el;
    }
    el.style.position = el.style.position || 'relative';
    if (!el.style.minHeight) el.style.minHeight = (opts && opts.minHeight) || '220px';
    el.innerHTML = '';
    var c = document.createElement('canvas');
    c.style.width = '100%';
    c.style.height = '100%';
    c.style.display = 'block';
    el.appendChild(c);
    return c;
  }

  function easeOutCubic(t) {
    var x = Math.max(0, Math.min(1, Number(t) || 0));
    return 1 - Math.pow(1 - x, 3);
  }

  function formatNum(v, unit) {
    var n = Number(v) || 0;
    var abs = Math.abs(n);
    var u = String(unit || '').trim();
    // Auto-compact large VND/currency values so adjacent waterfall/bar labels NEVER collide!
    if (abs >= 1000000) {
      var m = n / 1000000;
      var mTxt = Math.abs(m - Math.round(m)) < 0.05 ? String(Math.round(m)) : m.toFixed(1);
      return mTxt + (/vnd|đ|vnđ/i.test(u) || !u ? ' tr' : 'M ' + u);
    }
    if (abs >= 100000 && /vnd|đ|vnđ/i.test(u)) {
      var k = Math.round(n / 1000);
      return k + 'k';
    }
    var txt =
      abs >= 1000
        ? Math.round(n).toLocaleString('vi-VN')
        : Math.abs(n - Math.round(n)) < 0.05
          ? String(Math.round(n))
          : n.toFixed(1);
    if (!u) return txt;
    return u === '%' || u === '°' || u === 'đ' ? txt + u : txt + ' ' + u;
  }

  function resolveHexColor(color, fallbackHex) {
    var raw = String(color || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(raw)) return raw;
    if (/^#[0-9a-f]{3}$/i.test(raw)) {
      return '#' + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3];
    }
    var named = {
      blue: '#0284C7',
      cyan: '#0891B2',
      green: '#059669',
      emerald: '#059669',
      amber: '#D97706',
      orange: '#EA580C',
      red: '#DC2626',
      purple: '#7C3AED',
      violet: '#7C3AED',
      indigo: '#4F46E5',
      teal: '#0D9488',
      slate: '#475569',
      gray: '#64748B',
    };
    return named[raw.toLowerCase()] || fallbackHex || '#0284C7';
  }

  function hexWithAlpha(hex, alpha) {
    var h = resolveHexColor(hex, '#0284C7');
    var r = parseInt(h.slice(1, 3), 16);
    var g = parseInt(h.slice(3, 5), 16);
    var b = parseInt(h.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  // Value-label plugin drawn cleanly above vertical bars/waterfall columns, inside stacked segments, AND beside horizontal bars
  function makeValueLabelPlugin(tk, unit, isWaterfall, isHorizontal, isStacked) {
    return {
      id: 'alvValueLabels',
      afterDatasetsDraw: function (chart) {
        var ctx = chart.ctx;
        var horiz = Boolean(isHorizontal || (chart.options && chart.options.indexAxis === 'y'));
        ctx.save();
        ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
        chart.data.datasets.forEach(function (ds, di) {
          var meta = chart.getDatasetMeta(di);
          if (meta.hidden) return;
          meta.data.forEach(function (elem, idx) {
            var alpha = ds._labelAlpha ? Number(ds._labelAlpha[idx]) : 1;
            if (!Number.isFinite(alpha) || alpha <= 0.02) return;
            var rawVal = ds._displayValues ? ds._displayValues[idx] : ds.data[idx];
            if (rawVal === null || rawVal === undefined) return;
            var numVal = Array.isArray(rawVal) ? rawVal[1] - rawVal[0] : Number(rawVal);
            if (!Number.isFinite(numVal) || (Math.abs(numVal) < 0.001 && !isWaterfall)) return;
            var prefix = isWaterfall && ds._isDelta && ds._isDelta[idx] && numVal > 0 ? '+' : '';
            var label = prefix + formatNum(numVal, unit);
            ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
            if (isStacked && typeof elem.base === 'number') {
              var segSize = horiz ? Math.abs(elem.x - elem.base) : Math.abs(elem.y - elem.base);
              var needPx = horiz ? ctx.measureText(label).width + 10 : 17;
              if (segSize >= needPx) {
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#FFFFFF';
                var midX = horiz ? (elem.x + elem.base) * 0.5 : elem.x;
                var midY = horiz ? elem.y : (elem.y + elem.base) * 0.5;
                ctx.fillText(label, midX, midY);
              }
              ctx.globalAlpha = 1;
              return;
            }
            ctx.fillStyle = tk.ink;
            if (horiz) {
              ctx.textBaseline = 'middle';
              var barEndX = elem.x;
              var barBaseX = typeof elem.base === 'number' ? elem.base : (chart.chartArea ? chart.chartArea.left : 0);
              var barW = Math.abs(barEndX - barBaseX);
              var labelW = ctx.measureText(label).width;
              var areaLeft = chart.chartArea ? chart.chartArea.left : 0;
              var areaRight = chart.chartArea ? chart.chartArea.right : chart.width;
              if (numVal < 0) {
                var spaceLeft = barEndX - areaLeft;
                if (spaceLeft >= labelW + 10) {
                  ctx.textAlign = 'right';
                  ctx.fillText(label, barEndX - 6, elem.y);
                } else if (barW >= labelW + 14) {
                  // Draw cleanly INSIDE the negative bar so it NEVER crosses into Y-axis labels!
                  ctx.textAlign = 'center';
                  ctx.fillStyle = '#0F172A';
                  ctx.fillText(label, (barEndX + barBaseX) * 0.5, elem.y);
                } else {
                  ctx.textAlign = 'left';
                  ctx.fillText(label, Math.min(areaRight - labelW - 4, barBaseX + 6), elem.y);
                }
              } else {
                var spaceRight = areaRight - barEndX;
                if (spaceRight >= labelW + 8) {
                  ctx.textAlign = 'left';
                  ctx.fillText(label, barEndX + 6, elem.y);
                } else if (barW >= labelW + 14) {
                  ctx.textAlign = 'center';
                  ctx.fillStyle = '#0F172A';
                  ctx.fillText(label, (barEndX + barBaseX) * 0.5, elem.y);
                } else {
                  ctx.textAlign = 'left';
                  ctx.fillText(label, Math.min(chart.width - labelW - 6, barEndX + 6), elem.y);
                }
              }
            } else {
              ctx.textAlign = 'center';
              if (numVal < 0 && !isWaterfall) {
                ctx.textBaseline = 'top';
                var botY = typeof elem.base === 'number' ? Math.max(elem.y, elem.base) : elem.y;
                var yNeg = Math.min(chart.height - 14, botY + 5);
                ctx.fillText(label, elem.x, yNeg);
              } else {
                ctx.textBaseline = 'bottom';
                var topY = typeof elem.base === 'number' ? Math.min(elem.y, elem.base) : elem.y;
                var yPos = Math.max(14, topY - 6);
                ctx.fillText(label, elem.x, yPos);
              }
            }
            ctx.globalAlpha = 1;
          });
        });
        ctx.restore();
      },
    };
  }

  function normalizeChartDatasets(opts, defaultLabel) {
    var src =
      opts && Array.isArray(opts.datasets) && opts.datasets.length
        ? opts.datasets
        : opts && Array.isArray(opts.series) && opts.series.length
          ? opts.series
          : null;
    if (src) {
      return src.map(function (ds, i) {
        return {
          label: ds.label || ds.name || defaultLabel + ' ' + (i + 1),
          data: Array.isArray(ds.data) ? ds.data : Array.isArray(ds.values) ? ds.values : [],
          color: ds.color || ds.colors || ds.backgroundColor || ds.borderColor,
          fill: Boolean(ds.fill || ds.area || (opts && opts.area)),
        };
      });
    }
    return [
      {
        label: (opts && (opts.label || opts.name)) || defaultLabel,
        data: (opts && (opts.data || opts.values)) || [],
        color: opts && (opts.colors || opts.color),
        fill: Boolean(opts && (opts.fill || opts.area)),
      },
    ];
  }

  /**
   * 1. Deterministic Bar / Grouped Bar Chart
   * ChartViz.bar("#chart", { labels: ["Q1","Q2","Q3","Q4"], datasets: [{ label: "Doanh thu", data: [120,165,210,280] }], unit: "tỷ" })
   */
  function bar(target, opts) {
    var canvas = ensureCanvas(target, opts);
    if (!canvas || !global.Chart) return { setProgress: function () {}, destroy: function () {} };
    var tk = themeTokens(opts);
    var labels =
      opts && Array.isArray(opts.labels)
        ? opts.labels
        : opts && Array.isArray(opts.categories)
          ? opts.categories
          : [];
    var rawDatasets = normalizeChartDatasets(opts, 'Giá trị');
    var unit = (opts && opts.unit) || '';
    var horizontal = Boolean(opts && opts.horizontal);
    var isStacked = Boolean(opts && (opts.stack || opts.stacked) && rawDatasets.length > 1);

    var maxAbs = 1;
    var minVal = 0;
    var maxVal = 0;
    if (isStacked) {
      var colCount = Math.max(
        labels.length,
        rawDatasets.reduce(function (m, ds) { return Math.max(m, (ds.data || []).length); }, 0),
      );
      for (var ci = 0; ci < colCount; ci++) {
        var posS = 0;
        var negS = 0;
        rawDatasets.forEach(function (ds) {
          var n = Number((ds.data || [])[ci]) || 0;
          if (n >= 0) posS += n;
          else negS += n;
        });
        maxAbs = Math.max(maxAbs, Math.abs(posS), Math.abs(negS));
        if (posS > maxVal) maxVal = posS;
        if (negS < minVal) minVal = negS;
      }
    } else {
      rawDatasets.forEach(function (ds) {
        (ds.data || []).forEach(function (v) {
          var n = Number(v) || 0;
          maxAbs = Math.max(maxAbs, Math.abs(n));
          if (n < minVal) minVal = n;
          if (n > maxVal) maxVal = n;
        });
      });
    }

    var hasNegative = minVal < 0;
    var hasPositive = maxVal > 0;
    var span = Math.max(1, maxVal - minVal);
    var chartDatasets = rawDatasets.map(function (ds, i) {
      var rawC = ds.color || ds.backgroundColor;
      var c = Array.isArray(rawC)
        ? rawC
        : hasNegative && hasPositive && rawDatasets.length === 1 && (!rawC || typeof rawC === 'string')
          ? (ds.data || []).map(function (v) {
              return (Number(v) || 0) < 0 ? tk.negative : resolveHexColor(rawC, tk.positive);
            })
          : resolveHexColor(rawC, tk.colors[i % tk.colors.length]);
      return {
        label: ds.label || 'Series ' + (i + 1),
        data: (ds.data || []).map(function () { return 0; }),
        _target: (ds.data || []).map(function (v) { return Number(v) || 0; }),
        _displayValues: (ds.data || []).map(function () { return 0; }),
        backgroundColor: c,
        borderColor: c,
        borderRadius: isStacked ? (i === rawDatasets.length - 1 ? 6 : 0) : 6,
        borderSkipped: isStacked ? 'bottom' : false,
        maxBarThickness: isStacked ? 52 : 46,
      };
    });

    var chart = new global.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: { labels: labels, datasets: chartDatasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: horizontal ? 'y' : 'x',
        animation: false,
        layout: { padding: { top: 22, right: horizontal ? 54 : 14, left: 6, bottom: !horizontal && hasNegative ? 22 : 12 } },
        plugins: {
          legend: {
            display: chartDatasets.length > 1,
            labels: { color: tk.ink, font: { size: 11, weight: '600' }, boxWidth: 12, padding: 10 },
          },
          tooltip: { enabled: false },
        },
        scales: {
          x: {
            stacked: isStacked,
            grid: { display: horizontal, color: tk.grid },
            ticks: { color: tk.muted, font: { size: 11, weight: '600' } },
            suggestedMin: horizontal && hasNegative ? minVal - Math.max(Math.abs(minVal) * 0.36, span * 0.24) : undefined,
            suggestedMax: horizontal ? Math.max(maxVal * (isStacked ? 1.14 : 1.28), hasPositive ? maxVal + span * (isStacked ? 0.12 : 0.22) : 0) : undefined,
          },
          y: {
            stacked: isStacked,
            beginAtZero: !hasNegative,
            grid: { display: !horizontal, color: tk.grid },
            ticks: { color: tk.muted, font: { size: 11, weight: horizontal ? '600' : '500' } },
            suggestedMin: !horizontal && hasNegative ? minVal - Math.max(Math.abs(minVal) * 0.28, span * 0.18) : undefined,
            suggestedMax: !horizontal ? Math.max(maxVal * (isStacked ? 1.14 : 1.22), hasPositive ? maxVal + span * (isStacked ? 0.10 : 0.16) : 0) : undefined,
          },
        },
      },
      plugins: [makeValueLabelPlugin(tk, unit, false, horizontal, isStacked)],
    });

    function setProgress(p) {
      var clamped = Math.max(0, Math.min(1, Number(p) || 0));
      var count = Math.max(1, labels.length);
      chart.data.datasets.forEach(function (ds) {
        if (!ds._labelAlpha) ds._labelAlpha = ds._target.map(function () { return 0; });
        for (var i = 0; i < ds._target.length; i++) {
          var start = (i / count) * 0.28;
          var local = easeOutCubic((clamped - start) / 0.26);
          ds.data[i] = ds._target[i] * local;
          // Always show exact target value fading in (NEVER fake mid-animation fractional numbers!)
          ds._displayValues[i] = ds._target[i];
          ds._labelAlpha[i] = local < 0.55 ? 0 : Math.min(1, (local - 0.55) / 0.35);
        }
      });
      chart.update('none');
    }

    setProgress(0.85);
    return {
      chart: chart,
      setProgress: setProgress,
      destroy: function () { chart.destroy(); },
    };
  }

  /**
   * 2. Deterministic Financial Waterfall Chart (The Economist / McKinsey style!)
   * ChartViz.waterfall("#wf", { labels: ["Doanh thu","Giá vốn","Chi phí BH","Chi phí QL","Lợi nhuận"], values: [500,-240,-95,-65,100], isTotal: [true,false,false,false,true], unit: "tỷ" })
   */
  function waterfall(target, opts) {
    var canvas = ensureCanvas(target, opts);
    if (!canvas || !global.Chart) return { setProgress: function () {}, destroy: function () {} };
    var tk = themeTokens(opts);
    var wfItems = opts && Array.isArray(opts.items) && opts.items.length ? opts.items : null;
    var labels = wfItems
      ? wfItems.map(function (it, i) { return it.label || it.name || it.title || ('Mục ' + (i + 1)); })
      : (opts && (opts.labels || opts.categories)) || [];
    var values = wfItems
      ? wfItems.map(function (it) { return Number(it.value) || 0; })
      : (opts && (opts.values || opts.data)) || [];
    var isTotal = wfItems && wfItems.some(function (it) { return typeof it.isTotal === 'boolean'; })
      ? wfItems.map(function (it) { return Boolean(it.isTotal); })
      : (opts && opts.isTotal) || labels.map(function (_, i) { return i === 0 || i === labels.length - 1; });
    var unit = (opts && opts.unit) || '';

    var ranges = [];
    var colors = [];
    var isDelta = [];
    var running = 0;
    var maxY = 10;
    var minY = 0;

    for (var i = 0; i < values.length; i++) {
      var val = Number(values[i]) || 0;
      if (isTotal[i]) {
        var tot = i === 0 ? val : (val !== 0 ? val : running);
        running = tot;
        ranges.push([0, tot]);
        colors.push(i === 0 ? tk.total : (tot >= 0 ? tk.positive : tk.negative));
        isDelta.push(false);
        maxY = Math.max(maxY, tot);
        minY = Math.min(minY, tot);
      } else {
        var prev = running;
        running += val;
        ranges.push([Math.min(prev, running), Math.max(prev, running)]);
        colors.push(val >= 0 ? tk.positive : tk.negative);
        isDelta.push(true);
        maxY = Math.max(maxY, prev, running);
        minY = Math.min(minY, prev, running);
      }
    }

    var ds = {
      label: 'Dòng tiền',
      data: ranges.map(function (r) { return [r[0], r[0]]; }),
      _ranges: ranges,
      _rawValues: values.map(function (v) { return Number(v) || 0; }),
      _displayValues: values.map(function (v) { return Number(v) || 0; }),
      _labelAlpha: values.map(function () { return 0; }),
      _isDelta: isDelta,
      backgroundColor: colors,
      borderRadius: 6,
      borderSkipped: false,
      maxBarThickness: 54,
    };

    var chart = new global.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: { labels: labels, datasets: [ds] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: { top: 24, right: 12, left: 4, bottom: 2 } },
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: tk.ink, font: { size: 11, weight: '700' } },
          },
          y: {
            suggestedMin: minY < 0 ? minY * 1.15 : 0,
            suggestedMax: maxY * 1.18,
            grid: { color: tk.grid },
            ticks: { color: tk.muted, font: { size: 11 } },
          },
        },
      },
      plugins: [makeValueLabelPlugin(tk, unit, true)],
    });

    function setProgress(p) {
      var clamped = Math.max(0, Math.min(1, Number(p) || 0));
      var n = Math.max(1, ranges.length);
      for (var i = 0; i < ranges.length; i++) {
        var start = (i / n) * 0.28;
        var local = easeOutCubic((clamped - start) / 0.24);
        var r = ranges[i];
        var base = ds._rawValues[i] < 0 && isDelta[i] ? r[1] : r[0];
        var end = ds._rawValues[i] < 0 && isDelta[i] ? r[0] : r[1];
        var curEnd = base + (end - base) * local;
        ds.data[i] = [Math.min(base, curEnd), Math.max(base, curEnd)];
        // Always display exact target value once column opens (NEVER misleading mid-animation -27.7 / 27.7!)
        ds._displayValues[i] = ds._rawValues[i];
        ds._labelAlpha[i] = local < 0.55 ? 0 : Math.min(1, (local - 0.55) / 0.35);
      }
      chart.update('none');
    }

    setProgress(0.85);
    return { chart: chart, setProgress: setProgress, destroy: function () { chart.destroy(); } };
  }

  /**
   * 3. Deterministic Multi-Series Line / Area Chart
   */
  function line(target, opts) {
    var canvas = ensureCanvas(target, opts);
    if (!canvas || !global.Chart) return { setProgress: function () {}, destroy: function () {} };
    var tk = themeTokens(opts);
    var labels = (opts && (opts.labels || opts.categories)) || [];
    var rawDatasets = normalizeChartDatasets(opts, 'Chuỗi');

    var maxY = -Infinity;
    var minY = Infinity;
    rawDatasets.forEach(function (ds) {
      (ds.data || []).forEach(function (v) {
        var n = Number(v);
        if (Number.isFinite(n)) {
          maxY = Math.max(maxY, n);
          minY = Math.min(minY, n);
        }
      });
    });
    if (!Number.isFinite(maxY)) { maxY = 100; minY = 0; }

    var chartDatasets = rawDatasets.map(function (ds, i) {
      var c = resolveHexColor(ds.color || ds.borderColor, tk.colors[i % tk.colors.length]);
      return {
        label: ds.label || 'Series ' + (i + 1),
        data: [],
        _target: (ds.data || []).map(function (v) { return Number(v); }),
        borderColor: c,
        backgroundColor: ds.fill ? hexWithAlpha(c, tk.isDark ? 0.22 : 0.14) : 'transparent',
        fill: Boolean(ds.fill),
        borderWidth: 3,
        pointRadius: 4,
        pointBackgroundColor: c,
        tension: typeof ds.tension === 'number' ? ds.tension : 0.34,
      };
    });

    var chart = new global.Chart(canvas.getContext('2d'), {
      type: 'line',
      data: { labels: labels, datasets: chartDatasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: { top: 14, right: 14, left: 4, bottom: 2 } },
        plugins: {
          legend: {
            display: chartDatasets.length > 1,
            labels: { color: tk.ink, font: { size: 11, weight: '600' }, boxWidth: 12 },
          },
          tooltip: { enabled: false },
        },
        scales: {
          x: { grid: { color: tk.grid }, ticks: { color: tk.muted, font: { size: 11, weight: '600' } } },
          y: {
            suggestedMin: minY >= 0 ? 0 : minY * 1.12,
            suggestedMax: maxY * 1.15,
            grid: { color: tk.grid },
            ticks: { color: tk.muted, font: { size: 11 } },
          },
        },
      },
    });

    function setProgress(p) {
      var clamped = Math.max(0.05, Math.min(1, (Number(p) || 0) / 0.72));
      var n = Math.max(1, labels.length);
      var exact = clamped * (n - 1);
      var fullIdx = Math.floor(exact);
      var frac = exact - fullIdx;
      chart.data.datasets.forEach(function (ds) {
        var out = [];
        for (var i = 0; i < n; i++) {
          if (i <= fullIdx) {
            out.push(ds._target[i]);
          } else if (i === fullIdx + 1 && frac > 0.02) {
            var prev = ds._target[fullIdx];
            var next = ds._target[i];
            out.push(prev + (next - prev) * frac);
          } else {
            out.push(null);
          }
        }
        ds.data = out;
      });
      chart.update('none');
    }

    setProgress(0.85);
    return { chart: chart, setProgress: setProgress, destroy: function () { chart.destroy(); } };
  }

  /**
   * 4. Deterministic Donut / Allocation Chart with LOCKED radius (zero jump!),
   *    smooth sequential 360° radial sweep, subtle track ring, per-slice % badges,
   *    and animated Center KPI count-up!
   */
  function donut(target, opts) {
    var canvas = ensureCanvas(target, opts);
    if (!canvas || !global.Chart) return { setProgress: function () {}, destroy: function () {} };
    var tk = themeTokens(opts);
    var sliceItems =
      opts && Array.isArray(opts.items) && opts.items.length
        ? opts.items
        : opts && Array.isArray(opts.slices) && opts.slices.length
          ? opts.slices
          : null;
    var labels = sliceItems
      ? sliceItems.map(function (it, i) { return it.name || it.label || it.title || ('Nhóm ' + (i + 1)); })
      : (opts && (opts.labels || opts.categories)) || [];
    var rawVals = sliceItems
      ? sliceItems.map(function (it) { return it.value; })
      : (opts && (opts.values || opts.data)) || [];
    var values = rawVals.map(function (v) { return Math.max(0, Number(v) || 0); });
    var total = values.reduce(function (acc, v) { return acc + v; }, 0) || 1;
    var colors = sliceItems && sliceItems.some(function (it) { return Boolean(it.color || it.tone); })
      ? sliceItems.map(function (it, i) { return resolveHexColor(it.color || it.tone, tk.colors[i % tk.colors.length]); })
      : (opts && opts.colors) || labels.map(function (_, i) { return tk.colors[i % tk.colors.length]; });
    var centerText = (opts && opts.centerText) || '';
    var centerSub = (opts && opts.centerSub) || '';
    var trackColor = tk.isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.065)';

    // Parse leading number inside centerText (e.g. "100%" or "1.000 tỷ") for smooth count-up
    var centerMatch = String(centerText).match(/^([^\d-]*)(-?[\d.,]+)(.*)$/);
    var centerNum = null;
    var centerDecimals = 0;
    var centerUseDotThousands = false;
    if (centerMatch) {
      var rawDigits = centerMatch[2];
      centerUseDotThousands = /^\d{1,3}(\.\d{3})+$/.test(rawDigits);
      var normalized = centerUseDotThousands ? rawDigits.replace(/\./g, '') : rawDigits.replace(/,/g, '');
      var parsed = parseFloat(normalized);
      if (Number.isFinite(parsed)) {
        centerNum = parsed;
        if (!centerUseDotThousands && normalized.indexOf('.') !== -1) {
          centerDecimals = normalized.split('.')[1].length;
        }
      }
    }

    var state = { sweep: 0.85, p: 0.85 };

    function formatCenterDisplay(frac) {
      if (centerNum === null || !centerMatch) return centerText;
      var cur = centerNum * frac;
      var formatted;
      if (centerUseDotThousands) {
        formatted = Math.round(cur).toLocaleString('vi-VN');
      } else if (centerDecimals > 0) {
        formatted = cur.toFixed(centerDecimals);
      } else {
        formatted = String(Math.round(cur));
      }
      return centerMatch[1] + formatted + centerMatch[3];
    }

    var centerAndPctPlugin = {
      id: 'alvDonutPro',
      afterDatasetsDraw: function (chart) {
        var meta = chart.getDatasetMeta(0);
        if (!meta || !meta.data || !meta.data.length) return;
        var ctx = chart.ctx;
        var firstArc = meta.data[0];
        var cx = firstArc.x;
        var cy = firstArc.y;
        var innerR = firstArc.innerRadius || 48;
        var outerR = firstArc.outerRadius || 96;

        ctx.save();

        // 1. Delicate inner halo ring inside the donut hole
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(12, innerR - 7), 0, Math.PI * 2);
        ctx.strokeStyle = tk.isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.09)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // 2. Crisp white % badge inside each revealed slice (never on the trailing track slice)
        ctx.font = '800 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (var i = 0; i < values.length; i++) {
          var arc = meta.data[i];
          if (!arc) continue;
          var spanAngle = Math.abs((arc.endAngle || 0) - (arc.startAngle || 0));
          if (spanAngle < 0.34) continue; // Wait until slice opens wide enough for crisp text
          var midAngle = (arc.startAngle + arc.endAngle) / 2;
          var rMid = (innerR + outerR) / 2;
          var px = cx + Math.cos(midAngle) * rMid;
          var py = cy + Math.sin(midAngle) * rMid;
          var pct = Math.round((values[i] / total) * 100);
          var alpha = Math.min(1, (spanAngle - 0.34) / 0.25);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = 'rgba(15,23,42,0.35)';
          ctx.shadowBlur = 4;
          ctx.fillText(pct + '%', px, py);
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;

        // 3. Center KPI with smooth count-up
        if (centerText) {
          var mainTxt = formatCenterDisplay(state.sweep);
          var fontPx = Math.max(15, Math.min(22, Math.round(innerR * 0.34)));
          ctx.fillStyle = tk.ink;
          ctx.font = '900 ' + fontPx + 'px system-ui, -apple-system, sans-serif';
          ctx.fillText(mainTxt, cx, centerSub ? cy - 8 : cy);
          if (centerSub) {
            ctx.fillStyle = tk.muted;
            ctx.font = '600 11px system-ui, -apple-system, sans-serif';
            ctx.fillText(centerSub, cx, cy + 12);
          }
        }
        ctx.restore();
      },
    };

    var dsLabels = labels.concat(['__track__']);
    var dsColors = colors.concat([trackColor]);
    var dsBorders = values.map(function () { return 3; }).concat([0]);

    var chart = new global.Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: dsLabels,
        datasets: [
          {
            data: values.concat([0]),
            backgroundColor: dsColors,
            borderColor: tk.isDark ? '#0F172A' : '#FFFFFF',
            borderWidth: dsBorders,
            borderRadius: 6,
            spacing: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        cutout: (opts && opts.cutout) || '62%',
        // LOCK circumference at 360 forever so Chart.js NEVER jumps or oversizes the radius during reveal!
        circumference: 360,
        rotation: -90,
        layout: { padding: { top: 6, bottom: 6, left: 6, right: 6 } },
        plugins: {
          legend: {
            position: (opts && opts.legendPosition) || 'right',
            labels: {
              color: tk.ink,
              font: { size: 11, weight: '600' },
              boxWidth: 12,
              padding: 10,
              filter: function (item) {
                return item.text !== '__track__';
              },
            },
          },
          tooltip: { enabled: false },
        },
      },
      plugins: [centerAndPctPlugin],
    });

    function setProgress(p) {
      var clamped = Math.max(0, Math.min(1, Number(p) || 0));
      // Smoothly complete the full 360° sequential radial sweep by p = 0.72
      var sweep = easeOutCubic(Math.min(1, clamped / 0.72));
      state.p = clamped;
      state.sweep = sweep;

      var drawnTotal = total * sweep;
      var cum = 0;
      var frameData = [];
      var frameBorders = [];
      for (var i = 0; i < values.length; i++) {
        var seg = Math.max(0, Math.min(values[i], drawnTotal - cum));
        frameData.push(seg);
        frameBorders.push(seg > 0.001 ? 3 : 0);
        cum += values[i];
      }
      var rem = Math.max(0, total - drawnTotal);
      frameData.push(rem);
      frameBorders.push(0);

      chart.data.datasets[0].data = frameData;
      chart.data.datasets[0].borderWidth = frameBorders;
      chart.update('none');
    }

    setProgress(0.85);
    return { chart: chart, setProgress: setProgress, destroy: function () { chart.destroy(); } };
  }

  function horizontalBar(target, opts) {
    var merged = Object.assign({}, opts || {}, { horizontal: true });
    return bar(target, merged);
  }

  function stackedBar(target, opts) {
    var merged = Object.assign({}, opts || {}, { stacked: true });
    return bar(target, merged);
  }

  global.ChartViz = {
    bar: bar,
    stackedBar: stackedBar,
    horizontalBar: horizontalBar,
    waterfall: waterfall,
    line: line,
    donut: donut,
    pie: donut,
  };
})(typeof window !== 'undefined' ? window : globalThis);
