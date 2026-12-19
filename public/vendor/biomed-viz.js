/**
 * BioMedViz v1.0 — Offline Medicine, Clinical Physiology & Pharmacology Visualization Engine
 * 100% deterministic window.__seek(progress: 0..1) compatible — zero external deps.
 * Exposes window.BioMedViz:
 *   - ecgMonitor(target, opts)   : Clinical P-QRS-T ECG monitor + live BPM / SpO2 vitals
 *   - cellMembrane(target, opts) : Phospholipid bilayer + ion channel + passive/active transport
 *   - synapse(target, opts)      : Action potential + synaptic vesicle neurotransmitter release
 *   - pkCurve(target, opts)      : Pharmacokinetics plasma concentration curve + Therapeutic Window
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
    return false;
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

  // Mathematically accurate single P-QRS-T ECG beat waveform on phase u in [0, 1)
  function ecgSample(u) {
    var t = ((u % 1) + 1) % 1;
    var pWave = 0.14 * Math.exp(-Math.pow((t - 0.18) / 0.038, 2));
    var qWave = -0.14 * Math.exp(-Math.pow((t - 0.30) / 0.014, 2));
    var rWave = 1.00 * Math.exp(-Math.pow((t - 0.34) / 0.016, 2));
    var sWave = -0.26 * Math.exp(-Math.pow((t - 0.38) / 0.016, 2));
    var tWave = 0.28 * Math.exp(-Math.pow((t - 0.58) / 0.055, 2));
    return pWave + qWave + rWave + sWave + tWave;
  }

  /**
   * 1. BioMedViz.ecgMonitor(target, opts)
   */
  function ecgMonitor(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var bpm = Number(opts.bpm) || 72;
    var spo2 = Number(opts.spo2) || 99;
    var rhythm = opts.rhythm || 'Nhịp xoang bình thường (Normal Sinus)';
    var cycles = bpm >= 110 ? 4.2 : bpm <= 55 ? 2.1 : 3.0;

    var W = 640, H = 330;
    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    // Authentic dark clinical ICU bezel
    svg.appendChild(svgEl('rect', {
      x: 8, y: 8, width: W - 16, height: H - 16, rx: 14,
      fill: '#07161B', stroke: '#134E4A', 'stroke-width': 2,
    }));

    // ECG paper grid
    var gx0 = 26, gy0 = 56, gw = 438, gh = 220;
    for (var x = gx0; x <= gx0 + gw; x += 22) {
      svg.appendChild(svgEl('line', { x1: x, y1: gy0, x2: x, y2: gy0 + gh, stroke: 'rgba(20,184,166,0.14)', 'stroke-width': 1 }));
    }
    for (var y = gy0; y <= gy0 + gh; y += 22) {
      svg.appendChild(svgEl('line', { x1: gx0, y1: y, x2: gx0 + gw, y2: y, stroke: 'rgba(20,184,166,0.14)', 'stroke-width': 1 }));
    }

    var hdr = svgEl('text', {
      x: 26, y: 36, fill: '#5EEAD4', 'font-size': 13, 'font-weight': 800,
      'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    hdr.textContent = opts.title || ('ECG LEAD II — ' + rhythm);
    svg.appendChild(hdr);

    // Vitals sidebar inside monitor
    var vx = 482;
    svg.appendChild(svgEl('rect', { x: vx, y: 56, width: 132, height: 100, rx: 10, fill: '#0D262D', stroke: 'rgba(52,211,153,0.35)' }));
    var hrLbl = svgEl('text', { x: vx + 14, y: 78, fill: '#94A3B8', 'font-size': 10.5, 'font-weight': 800, 'font-family': 'system-ui,sans-serif' });
    hrLbl.textContent = 'NHỊP TIM (BPM)';
    svg.appendChild(hrLbl);
    var hrVal = svgEl('text', { x: vx + 14, y: 132, fill: '#34D399', 'font-size': 42, 'font-weight': 900, 'font-family': 'ui-monospace,monospace' });
    hrVal.textContent = String(bpm);
    svg.appendChild(hrVal);

    svg.appendChild(svgEl('rect', { x: vx, y: 174, width: 132, height: 102, rx: 10, fill: '#0D262D', stroke: 'rgba(56,189,248,0.35)' }));
    var spLbl = svgEl('text', { x: vx + 14, y: 196, fill: '#94A3B8', 'font-size': 10.5, 'font-weight': 800, 'font-family': 'system-ui,sans-serif' });
    spLbl.textContent = 'SpO₂ (%)';
    svg.appendChild(spLbl);
    var spVal = svgEl('text', { x: vx + 14, y: 250, fill: '#38BDF8', 'font-size': 40, 'font-weight': 900, 'font-family': 'ui-monospace,monospace' });
    spVal.textContent = spo2 + '%';
    svg.appendChild(spVal);

    var waveLayer = svgEl('g');
    svg.appendChild(waveLayer);

    // Wave annotations footer
    var foot = svgEl('text', {
      x: 26, y: H - 22, fill: '#94A3B8', 'font-size': 11, 'font-weight': 700,
      'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    foot.textContent = 'P: Khử cực nhĩ  •  QRS: Khử cực thất  •  T: Tái cực thất';
    svg.appendChild(foot);

    host.appendChild(svg);

    function setProgress(p) {
      var prog = Math.max(0.08, clamp01(p));
      waveLayer.innerHTML = '';
      var steps = 480;
      var maxIdx = Math.max(3, Math.floor(steps * prog));
      var baseY = gy0 + gh * 0.68;
      var amp = gh * 0.56;
      var pts = [];
      for (var i = 0; i <= maxIdx; i++) {
        var u = i / steps;
        var x = gx0 + u * gw;
        var y = baseY - ecgSample(u * cycles) * amp;
        pts.push((i === 0 ? 'M ' : 'L ') + x.toFixed(1) + ' ' + y.toFixed(1));
      }
      waveLayer.appendChild(svgEl('path', {
        d: pts.join(' '), fill: 'none', stroke: '#34D399', 'stroke-width': 2.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
      }));
      // Direct textbook wave annotations (P, QRS, T) on the first complete cardiac cycle
      var curPhase = (maxIdx / steps) * cycles;
      var waveMarks = [
        { phase: 0.18, label: 'P', dy: -22, col: '#38BDF8', peak: 0.14 },
        { phase: 0.34, label: 'QRS', dy: -12, col: '#FBBF24', peak: 1.00 },
        { phase: 0.58, label: 'T', dy: -18, col: '#A78BFA', peak: 0.28 },
      ];
      waveMarks.forEach(function (mk) {
        if (curPhase >= mk.phase + 0.02) {
          var mx = gx0 + (mk.phase / cycles) * gw;
          var my = Math.max(gy0 + 16, baseY - mk.peak * amp + mk.dy);
          var badgeW = mk.label.length > 1 ? 34 : 20;
          waveLayer.appendChild(svgEl('rect', {
            x: (mx - badgeW / 2).toFixed(1), y: (my - 11).toFixed(1), width: badgeW, height: 16, rx: 8,
            fill: 'rgba(7,22,27,0.88)', stroke: mk.col, 'stroke-width': 1.2,
          }));
          var txt = svgEl('text', {
            x: mx.toFixed(1), y: (my + 0.5).toFixed(1), 'text-anchor': 'middle',
            fill: mk.col, 'font-size': 10.5, 'font-weight': 900, 'font-family': 'ui-monospace,monospace',
          });
          txt.textContent = mk.label;
          waveLayer.appendChild(txt);
        }
      });
      var lu = maxIdx / steps;
      var lx = gx0 + lu * gw;
      var ly = baseY - ecgSample(lu * cycles) * amp;
      waveLayer.appendChild(svgEl('circle', { cx: lx.toFixed(1), cy: ly.toFixed(1), r: 5, fill: '#A7F3D0' }));
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }

  /**
   * 2. BioMedViz.cellMembrane(target, opts)
   * Phospholipid bilayer + transmembrane channel + ions crossing smoothly.
   */
  function cellMembrane(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var active = opts.transport === 'active';
    var ionLabel = opts.ionLabel || (active ? 'Na⁺ / K⁺ (Bơm ATP)' : 'O₂ / Ion Khuếch tán');

    var W = 620, H = 330;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    var ttl = svgEl('text', {
      x: W / 2, y: 24, 'text-anchor': 'middle', fill: ink,
      'font-size': 13.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    ttl.textContent = opts.title || ('Màng tế bào — ' + ionLabel);
    svg.appendChild(ttl);

    // Extra / Intra labels
    var extT = svgEl('text', { x: 24, y: 66, fill: '#0284C7', 'font-size': 11.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' });
    extT.textContent = 'NGOẠI BÀO (Extracellular)';
    svg.appendChild(extT);
    var intT = svgEl('text', { x: 24, y: 294, fill: '#059669', 'font-size': 11.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' });
    intT.textContent = 'NỘI BÀO (Intracellular)';
    svg.appendChild(intT);

    // Phospholipid bilayer rows (skip middle for protein channel)
    var midY = 175;
    for (var x = 36; x <= W - 36; x += 24) {
      if (x > W / 2 - 48 && x < W / 2 + 48) continue;
      svg.appendChild(svgEl('line', { x1: x - 3, y1: midY - 28, x2: x - 3, y2: midY - 3, stroke: '#F59E0B', 'stroke-width': 2 }));
      svg.appendChild(svgEl('line', { x1: x + 3, y1: midY - 28, x2: x + 3, y2: midY - 3, stroke: '#F59E0B', 'stroke-width': 2 }));
      svg.appendChild(svgEl('circle', { cx: x, cy: midY - 34, r: 8.5, fill: '#0D9488' }));

      svg.appendChild(svgEl('line', { x1: x - 3, y1: midY + 3, x2: x - 3, y2: midY + 28, stroke: '#F59E0B', 'stroke-width': 2 }));
      svg.appendChild(svgEl('line', { x1: x + 3, y1: midY + 3, x2: x + 3, y2: midY + 28, stroke: '#F59E0B', 'stroke-width': 2 }));
      svg.appendChild(svgEl('circle', { cx: x, cy: midY + 34, r: 8.5, fill: '#0D9488' }));
    }

    // Protein channel halves
    svg.appendChild(svgEl('rect', { x: W / 2 - 46, y: midY - 52, width: 26, height: 104, rx: 12, fill: '#6366F1' }));
    svg.appendChild(svgEl('rect', { x: W / 2 + 20, y: midY - 52, width: 26, height: 104, rx: 12, fill: '#6366F1' }));

    var ions = [];
    for (var i = 0; i < 4; i++) {
      var c = svgEl('circle', { cx: W / 2 + (i % 2 === 0 ? -6 : 6), cy: 76, r: 8, fill: '#38BDF8', stroke: dark ? '#0F172A' : '#FFFFFF', 'stroke-width': 1.8 });
      svg.appendChild(c);
      ions.push(c);
    }

    var atpBadge = svgEl('text', {
      x: W / 2 + 64, y: midY + 46, fill: '#F59E0B', 'font-size': 12, 'font-weight': 900,
      'font-family': 'ui-monospace, monospace', opacity: active ? 1 : 0,
    });
    atpBadge.textContent = '⚡ ATP → ADP + Pi';
    svg.appendChild(atpBadge);

    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      ions.forEach(function (ion, idx) {
        var frac = (prog * 1.3 + idx * 0.24) % 1;
        ion.setAttribute('cy', (68 + frac * 204).toFixed(1));
      });
      if (active) {
        atpBadge.setAttribute('opacity', String(0.45 + 0.55 * Math.sin(prog * Math.PI * 4)));
      }
    }

    setProgress(0.65);
    return { setProgress: setProgress };
  }

  /**
   * 3. BioMedViz.synapse(target, opts)
   * Neural impulse & neurotransmitter release across synaptic cleft.
   */
  function synapse(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var ntName = opts.neurotransmitter || 'Dopamine / Acetylcholine';

    var W = 620, H = 320;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    var ttl = svgEl('text', {
      x: W / 2, y: 24, 'text-anchor': 'middle', fill: ink,
      'font-size': 13.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    ttl.textContent = opts.title || ('Dẫn truyền Xung Thần kinh qua Khớp Synapse (' + ntName + ')');
    svg.appendChild(ttl);

    // Pre-synaptic bulb (left) & Post-synaptic dendrite (right)
    svg.appendChild(svgEl('path', {
      d: 'M 40 132 L 155 132 Q 245 100 250 164 Q 245 228 155 196 L 40 196 Z',
      fill: 'rgba(56,189,248,0.22)', stroke: '#38BDF8', 'stroke-width': 2.6,
    }));
    svg.appendChild(svgEl('path', {
      d: 'M 580 120 L 420 120 Q 375 164 420 208 L 580 208 Z',
      fill: 'rgba(16,185,129,0.22)', stroke: '#10B981', 'stroke-width': 2.6,
    }));

    // Receptors on post-synaptic membrane
    [138, 164, 190].forEach(function (ry) {
      svg.appendChild(svgEl('rect', { x: 382, y: ry - 8, width: 16, height: 16, rx: 4, fill: '#10B981' }));
    });

    // Labels
    var l1 = svgEl('text', { x: 145, y: 248, 'text-anchor': 'middle', fill: '#38BDF8', 'font-size': 12, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' });
    l1.textContent = 'Màng trước Synapse';
    svg.appendChild(l1);
    var l2 = svgEl('text', { x: 318, y: 248, 'text-anchor': 'middle', fill: '#F59E0B', 'font-size': 11.5, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' });
    l2.textContent = 'Khe Synapse';
    svg.appendChild(l2);
    var l3 = svgEl('text', { x: 485, y: 248, 'text-anchor': 'middle', fill: '#10B981', 'font-size': 12, 'font-weight': 800, 'font-family': 'Be Vietnam Pro, system-ui, sans-serif' });
    l3.textContent = 'Thụ thể sau Synapse';
    svg.appendChild(l3);

    var impulse = svgEl('circle', { cx: 60, cy: 164, r: 9, fill: '#FBBF24' });
    svg.appendChild(impulse);

    var particles = [];
    for (var i = 0; i < 6; i++) {
      var pt = svgEl('circle', { cx: 245, cy: 136 + i * 11, r: 5, fill: '#F43F5E', opacity: 0 });
      svg.appendChild(pt);
      particles.push({ el: pt, y0: 138 + (i % 3) * 26 });
    }

    host.appendChild(svg);

    function setProgress(p) {
      var prog = clamp01(p);
      var impP = Math.min(1, prog / 0.4);
      impulse.setAttribute('cx', (58 + impP * 170).toFixed(1));
      impulse.setAttribute('opacity', String(prog < 0.5 ? 1 : Math.max(0.2, 1 - (prog - 0.5) * 2)));

      var relP = Math.max(0, Math.min(1, (prog - 0.3) / 0.65));
      particles.forEach(function (pt, idx) {
        var frac = Math.max(0, Math.min(1, relP * 1.25 - idx * 0.06));
        pt.el.setAttribute('cx', (248 + frac * 134).toFixed(1));
        pt.el.setAttribute('cy', String(pt.y0));
        pt.el.setAttribute('opacity', String(frac > 0.05 ? 0.95 : 0));
      });
    }

    setProgress(0.8);
    return { setProgress: setProgress };
  }

  /**
   * 4. BioMedViz.pkCurve(target, opts)
   * Clinical Pharmacokinetics curve with shaded Therapeutic Window (MEC - MTC).
   */
  function pkCurve(target, opts) {
    var host = resolveEl(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts.dark);
    var drugName = opts.drugName || 'Nồng độ thuốc huyết tương C(t)';

    var W = 620, H = 330;
    var padL = 56, padR = 28, padT = 46, padB = 46;
    var pw = W - padL - padR, ph = H - padT - padB;
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#94A3B8' : '#475569';

    host.innerHTML = '';
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, style: 'width:100%;height:100%;display:block;' });

    var ttl = svgEl('text', {
      x: padL, y: 26, fill: ink, 'font-size': 13.5, 'font-weight': 800,
      'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
    });
    ttl.textContent = opts.title || drugName;
    svg.appendChild(ttl);

    // Therapeutic Window shaded band (y from 28% to 68% of height)
    var mtcY = padT + ph * 0.18;
    var mecY = padT + ph * 0.66;
    svg.appendChild(svgEl('rect', {
      x: padL, y: mtcY, width: pw, height: mecY - mtcY,
      fill: 'rgba(16,185,129,0.14)',
    }));
    svg.appendChild(svgEl('line', { x1: padL, y1: mtcY, x2: padL + pw, y2: mtcY, stroke: '#EF4444', 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }));
    svg.appendChild(svgEl('line', { x1: padL, y1: mecY, x2: padL + pw, y2: mecY, stroke: '#10B981', 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }));

    var mtcT = svgEl('text', { x: padL + pw - 6, y: mtcY - 6, 'text-anchor': 'end', fill: '#EF4444', 'font-size': 10.5, 'font-weight': 800, 'font-family': 'system-ui,sans-serif' });
    mtcT.textContent = 'MTC — Ngưỡng gây độc';
    svg.appendChild(mtcT);
    var mecT = svgEl('text', { x: padL + pw - 6, y: mecY + 14, 'text-anchor': 'end', fill: '#10B981', 'font-size': 10.5, 'font-weight': 800, 'font-family': 'system-ui,sans-serif' });
    mecT.textContent = 'MEC — Nồng độ hiệu quả tối thiểu';
    svg.appendChild(mecT);

    // Axes
    svg.appendChild(svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + ph, stroke: muted, 'stroke-width': 1.8 }));
    svg.appendChild(svgEl('line', { x1: padL, y1: padT + ph, x2: padL + pw, y2: padT + ph, stroke: muted, 'stroke-width': 1.8 }));

    var curveLayer = svgEl('g');
    svg.appendChild(curveLayer);
    host.appendChild(svg);

    function pkVal(u) {
      var t = u * 12;
      var raw = Math.exp(-0.24 * t) - Math.exp(-1.15 * t);
      return Math.max(0, raw / 0.56); // normalized peak ~0.82
    }

    function setProgress(p) {
      var prog = Math.max(0.08, clamp01(p));
      curveLayer.innerHTML = '';
      var steps = 90;
      var maxI = Math.max(2, Math.floor(steps * prog));
      var pts = [];
      var peakX = padL, peakY = padT + ph, peakV = 0;
      for (var i = 0; i <= maxI; i++) {
        var u = i / steps;
        var v = pkVal(u);
        var x = padL + u * pw;
        var y = padT + ph - v * (ph * 0.78);
        pts.push((i === 0 ? 'M ' : 'L ') + x.toFixed(1) + ' ' + y.toFixed(1));
        if (v > peakV) { peakV = v; peakX = x; peakY = y; }
      }
      curveLayer.appendChild(svgEl('path', {
        d: pts.join(' '), fill: 'none', stroke: '#0284C7', 'stroke-width': 3.2, 'stroke-linecap': 'round',
      }));
      if (prog > 0.25) {
        curveLayer.appendChild(svgEl('circle', { cx: peakX.toFixed(1), cy: peakY.toFixed(1), r: 5.5, fill: '#F59E0B' }));
        var cLbl = svgEl('text', {
          x: peakX + 10, y: peakY - 8, fill: '#F59E0B', 'font-size': 11.5, 'font-weight': 900,
          'font-family': 'Be Vietnam Pro, system-ui, sans-serif',
        });
        cLbl.textContent = 'C_max (T_max)';
        curveLayer.appendChild(cLbl);
      }
    }

    setProgress(0.85);
    return { setProgress: setProgress };
  }


  // Single diploid locus, independent, equiprobable gametes.
  function punnettSquare(target, {parents}) {
    const el = typeof target==='string' ? document.querySelector(target) : target;
    if (!el || !Array.isArray(parents) || parents.length!==2 ||
        !parents.every(p=>typeof p==='string' && /^[a-z]{2}$/i.test(p)) ||
        new Set(parents.join('').toUpperCase()).size!==1) throw new Error('Expected two genotypes of one locus');
    const outcomes = [], grid = document.createElement('div');
    // These columns encode gametes, not panels to stack on a phone.
    grid.setAttribute('data-keep-columns','');
    // A centred flex parent otherwise collapses the square to min-content.
    grid.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:6px;width:100%;min-width:0;max-width:340px;margin:auto;height:100%;max-height:340px;font:700 28px system-ui';
    const cells=[];
    for(let y=0;y<3;y++)for(let x=0;x<3;x++){
      const cell=document.createElement('div');
      cell.style.cssText='display:grid;place-items:center;border-radius:10px';
      if(x && y){
        const pair=[parents[0][x-1],parents[1][y-1]].sort().join('');
        outcomes.push(pair);
        cell.textContent=pair;
        cell.style.background=pair[0]===pair[1]?'#0284c729':'#0d948839';
        cells.push(cell);
      }else {
        cell.textContent=x?parents[0][x-1]:y?parents[1][y-1]:'×';
        if(x || y) cell.style.background='color-mix(in srgb,currentColor 8%,transparent)';
      }
      grid.append(cell);
    }
    el.replaceChildren(grid);
    function setProgress(p){
      cells.forEach((c,i)=>{c.style.opacity=String(Math.min(1,Math.max(0,(p-.16*i)*6)));});
    }
    setProgress(0);
    return {outcomes,setProgress};
  }

  global.BioMedViz = {
    punnettSquare: punnettSquare,
    ecgMonitor: ecgMonitor,
    cellMembrane: cellMembrane,
    synapse: synapse,
    pkCurve: pkCurve,
  };
})(typeof window !== 'undefined' ? window : globalThis);
