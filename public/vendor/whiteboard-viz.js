/* AI Lecture Video Studio — Offline Whiteboard Marker Explainer Engine (WhiteboardViz v3)
 * Distilled from lemo-opuscar/styles/whiteboard/demo/engine/wb.js + Felo Whiteboard:
 *   - Authentic Hand-Speed Easing: u - sin(2πu)/(2π) * 0.8 (slow start, brisk middle, gentle land)
 *   - Progressive card outlines, aligned arrowheads and a marker following each stroke
 *   - Glossy diagonal window sheen + subtle ghost eraser marks on warm enamel board
 *   - ZERO premature `marker-end` arrowheads: the live marker pen draws both arrowhead barbs (h1, h2) itself!
 *   - Emits deterministic window.__SFX_CUES__ ('markerScratch', 'nibTap') for broadcast MP4 foley sync
 * 100% offline pure SVG, 60fps window.__seek(p) compatible, zero external CDN.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var TAU = Math.PI * 2;
  var uidCounter = 0;

  function elOf(t) { return typeof t === 'string' ? document.querySelector(t) : t; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function handSpeed(u) {
    var x = clamp(u, 0, 1);
    return x - (Math.sin(TAU * x) / TAU) * 0.78;
  }
  function makeEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function emitSfxCues(cues) {
    if (!Array.isArray(cues) || !cues.length) return;
    try {
      var list = Array.isArray(global.__SFX_CUES__) ? global.__SFX_CUES__ : [];
      cues.forEach(function (c) {
        list.push({ p: clamp(c.p, 0, 1), type: String(c.type || 'markerScratch'), pan: clamp(c.pan || 0, -0.7, 0.7) });
      });
      global.__SFX_CUES__ = list.slice(-24);
    } catch (_) {}
  }

  // Sleek dry-erase marker pen vector group whose chisel nib sits cleanly at local origin (0, 0)
  function createMarkerPen(accentColor) {
    var g = makeEl('g', { opacity: '0.96' });
    var scaled = makeEl('g', { transform: 'scale(0.76)' });
    scaled.appendChild(makeEl('ellipse', {
      cx: 26, cy: 28, rx: 16, ry: 4.5, fill: 'rgba(24,24,27,0.13)', transform: 'rotate(36 26 28)',
    }));
    var pen = makeEl('g', { transform: 'rotate(36)' });
    pen.appendChild(makeEl('circle', { cx: 0, cy: 0, r: 1.9, fill: accentColor || '#D96B43', opacity: '0.88' }));
    pen.appendChild(makeEl('polygon', { points: '0,0 8,-3.2 8,3.2', fill: '#18181B' }));
    pen.appendChild(makeEl('path', { d: 'M 8 -4 L 18 -6.5 L 18 6.5 L 8 4 Z', fill: '#3F3F46' }));
    pen.appendChild(makeEl('rect', { x: 18, y: -7.5, width: 52, height: 15, rx: 3.5, fill: '#FFFFFF', stroke: '#27272A', 'stroke-width': '1.5' }));
    pen.appendChild(makeEl('rect', { x: 25, y: -5, width: 22, height: 10, rx: 2, fill: accentColor || '#D96B43' }));
    pen.appendChild(makeEl('rect', { x: 53, y: -4.5, width: 9, height: 9, rx: 1.5, fill: '#18181B' }));
    pen.appendChild(makeEl('rect', { x: 70, y: -6.5, width: 8, height: 13, rx: 3, fill: '#18181B' }));
    scaled.appendChild(pen);
    g.appendChild(scaled);
    return g;
  }

  // Build 2 hand-drawn arrowhead barb paths at the tip of an SVG path (eliminates premature marker-end forever!)
  function createPenDrawnArrowBarbs(svg, shaftPath, color, barbLen) {
    var len = shaftPath.getTotalLength();
    var tip = { x: 0, y: 0 };
    var prev = { x: -10, y: 0 };
    try {
      tip = shaftPath.getPointAtLength(len);
      prev = shaftPath.getPointAtLength(Math.max(0, len - Math.min(0.2,len / 10)));
    } catch (_) {
      return [];
    }
    var ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    var hl = barbLen || 9.5;
    var x1 = tip.x + Math.cos(ang + 2.55) * hl;
    var y1 = tip.y + Math.sin(ang + 2.55) * hl;
    var x2 = tip.x + Math.cos(ang - 2.55) * hl;
    var y2 = tip.y + Math.sin(ang - 2.55) * hl;

    var barbD = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L ' + tip.x.toFixed(1) + ' ' + tip.y.toFixed(1) + ' L ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
    var barbPath = makeEl('path', {
      d: barbD,
      fill: 'none',
      stroke: color,
      'stroke-width': '2.5',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      opacity: '0',
    });
    svg.appendChild(barbPath);
    var bLen = hl * 2;
    try { bLen = Math.max(10, barbPath.getTotalLength()); } catch (_) {}
    barbPath.setAttribute('stroke-dasharray', String(bLen));
    barbPath.setAttribute('stroke-dashoffset', String(bLen));
    return [{ path: barbPath, len: bLen, isBarb: true }];
  }

  function detectIsDark(host) {
    for (var node=host; node; node=node.parentElement) {
      var parts=getComputedStyle(node).backgroundColor.match(/[\d.]+/g);
      if (parts && (parts.length===3 || Number(parts[3])>.9)) {
        return (Number(parts[0])*299+Number(parts[1])*587+Number(parts[2])*114)/1000<125;
      }
    }
    return false;
  }

  // Glossy dry-erase board backdrop with diagonal window sheen & subtle ghost marks (from wb.js STYLE.md; dark-theme adaptive!)
  function createBoardSvg(vbW, vbH, isDark) {
    var gid = 'wb-sheen-' + (++uidCounter);
    var boardBg = isDark ? '#0F172A' : '#F8F8F4';
    var svg = makeEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;width:100%;height:100%;border-radius:10px;background:' + boardBg + ';font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    });
    var defs = makeEl('defs');
    var sheenGrad = makeEl('linearGradient', { id: gid, x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    sheenGrad.appendChild(makeEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0' }));
    sheenGrad.appendChild(makeEl('stop', { offset: '42%', 'stop-color': '#FFFFFF', 'stop-opacity': isDark ? '0.04' : '0.52' }));
    sheenGrad.appendChild(makeEl('stop', { offset: '58%', 'stop-color': '#FFFFFF', 'stop-opacity': isDark ? '0.015' : '0.18' }));
    sheenGrad.appendChild(makeEl('stop', { offset: '100%', 'stop-color': '#FFFFFF', 'stop-opacity': '0' }));
    defs.appendChild(sheenGrad);
    svg.appendChild(defs);

    // Enamel / Slate ground
    svg.appendChild(makeEl('rect', { x: 0, y: 0, width: vbW, height: vbH, fill: boardBg }));
    // Faint ghost marks of earlier wiped lessons
    svg.appendChild(makeEl('path', { d: 'M 44 76 Q 110 72 162 78', fill: 'none', stroke: isDark ? 'rgba(148,163,184,0.06)' : 'rgba(42,92,179,0.05)', 'stroke-width': '6', 'stroke-linecap': 'round' }));
    svg.appendChild(makeEl('circle', { cx: 452, cy: 244, r: 22, fill: 'none', stroke: isDark ? 'rgba(148,163,184,0.05)' : 'rgba(24,24,27,0.04)', 'stroke-width': '3.5' }));
    svg.appendChild(makeEl('rect', { x: 332, y: 222, width: 136, height: 8, rx: 4, fill: isDark ? 'rgba(148,163,184,0.04)' : 'rgba(24,24,27,0.028)' }));
    // Diagonal glossy window sheen stripe
    svg.appendChild(makeEl('polygon', {
      points: (vbW * 0.14) + ',0 ' + (vbW * 0.44) + ',0 ' + (vbW * 0.18) + ',' + vbH + ' ' + (-vbW * 0.08) + ',' + vbH,
      fill: 'url(#' + gid + ')',
    }));

    return svg;
  }

  function resolveWbColor(raw, fallback) {
    if (!raw) return fallback || '#D96B43';
    var s = String(raw).trim();
    var low = s.toLowerCase();
    var named = {
      blue: '#1D4ED8',
      sky: '#0369A1',
      cyan: '#0E7490',
      teal: '#0F766E',
      green: '#047857',
      emerald: '#047857',
      amber: '#B45309',
      yellow: '#A16207',
      orange: '#C2410C',
      red: '#DC2626',
      rose: '#BE123C',
      pink: '#BE185D',
      purple: '#6D28D9',
      violet: '#6D28D9',
      indigo: '#4338CA',
      slate: '#334155',
      gray: '#475569',
      grey: '#475569',
    };
    if (named[low]) return named[low];
    if (low === '#0d9488' || low === '#059669' || low === '#10b981') return '#047857';
    if (low === '#d97706' || low === '#f59e0b' || low === '#ea580c') return '#B45309';
    if (low === '#0284c7' || low === '#0ea5e9') return '#0369A1';
    if (/^#[0-9a-fA-F]{3,8}$/.test(s) || /^rgba?\(/i.test(s)) return s;
    return fallback || '#D96B43';
  }

  // SVG coordinates, text measurement and drawing share the same logical units.
  function textField(obj, keys) {
    for (var key of keys) {
      var value = obj && obj[key];
      if (typeof value === 'number' || (typeof value === 'string' && value.trim())) return String(value).trim();
    }
    return '';
  }

  function readBoard(opts, map) {
    var raw = map ? opts.callouts || opts.branches || opts.nodes || opts.items : opts.steps || opts.items || opts.nodes || opts.stages;
    var cap = map ? 4 : 6;
    if (!Array.isArray(raw) || !raw.length || raw.length > cap) {
      return {error: 'Sơ đồ cần từ 1 đến ' + cap + (map ? ' nhánh' : ' bước') + ' có nội dung.'};
    }
    var items = [];
    for (var item of raw) {
      var row = typeof item === 'string' || typeof item === 'number' ? {label:item} : item;
      var label = textField(row, ['label','title','name','heading']);
      if (!label) return {error:'Thiếu nhãn cho mục ' + (items.length + 1) + ' của sơ đồ.'};
      items.push({label:label, detail:textField(row,['detail','note','body','desc','sub','text']),
        badge:textField(row,['badge']), tone:textField(row,['color','accent','tone'])});
    }
    var center = textField(opts,['centerLabel','centerTitle','center']) || textField(opts.center,['title','label','name','word']);
    var title = textField(opts,['title']);
    var cycle = typeof opts.cyclic === 'boolean' ? opts.cyclic :
      items.length === 4 && (/\bPDCA\b/i.test(title + ' ' + items.map(row=>row.label).join(' ')) || /^(?:chu trình|vòng lặp|cycle|loop)(?=[\s:–—-]|$)/iu.test(title.trim()));
    return {items:items, title:title, subtitle:textField(opts,['subtitle']), center:center || (map ? title : ''),
      centerBadge:textField(opts,['centerBadge','ipa']) || textField(opts.center,['badge','ipa','sub','detail']),
      cyclic:!map && cycle, accent:resolveWbColor(opts.accent,'#C45131')};
  }

  var measuringContext;
  function linesOf(text, width, size, weight) {
    if (!text) return [];
    if (!measuringContext) measuringContext = document.createElement('canvas').getContext('2d');
    measuringContext.font = weight + ' ' + size + 'px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
    function fits(s) { return measuringContext.measureText(s).width <= width - 2; }
    var lines = [];
    text.split(/\r?\n/).forEach(function (para) {
      var line = '';
      para.trim().split(/\s+/).forEach(function (word) {
        if (line && fits(line + ' ' + word)) { line += ' ' + word; return; }
        if (line) lines.push(line);
        line = '';
        for (var ch of word) {
          if (line && !fits(line + ch)) { lines.push(line); line = ''; }
          line += ch;
        }
      });
      if (line) lines.push(line);
    });
    return lines;
  }

  function addLines(group, lines, x, top, size, weight, color) {
    var spacing = Math.ceil(size * 1.3);
    lines.forEach(function (line, i) {
      group.appendChild(makeEl('text',{x:x,y:top+size+i*spacing,'font-size':size,'font-weight':weight,fill:color},line));
    });
    return top + spacing * lines.length;
  }

  function cardData(row, width, badge) {
    var title = linesOf(row.label, width - 24, 14, 750);
    var detail = linesOf(row.detail, width - 24, 12.5, 550);
    var tag = linesOf(badge, width - 24, 11.5, 750);
    return {w:width, tag:tag, title:title, detail:detail,tone:row.tone,
      h:20 + title.length*19 + (detail.length ? 5 + detail.length*17 : 0) + (tag.length ? tag.length*15+4 : 0)};
  }

  function layoutBoard(data, map, portrait) {
    var n = data.items.length, w = portrait ? 360 : 650;
    var gutter = 30, gap = 24;
    var hdr = linesOf(data.title===data.center && map ? '' : data.title,w-40,19,800);
    var sub = linesOf(data.subtitle,w-40,13,650);
    var top = 14 + hdr.length*25 + sub.length*17 + (hdr.length || sub.length ? 16 : 0);
    var cols = portrait || map ? 1 : (n===4 ? 2 : Math.min(n,3));
    var cw = map ? (portrait ? w-76 : 350) : (w-gutter*2-(cols-1)*gap)/cols;
    var cards = data.items.map((row,i)=>cardData(row,cw,row.badge || (map ? '' : String(i+1))));
    var root = map ? cardData({label:data.center,detail:data.centerBadge,tone:data.accent},portrait?w-76:175,'') : null;
    var y = top;
    if (map && portrait) {
      root.x = 18; root.y = y; y += root.h + 26;
    }
    var groups = [];
    for (var i=0; i<n; i+=cols) {
      var row = cards.slice(i,i+cols);
      var rowHeight = Math.max.apply(null,row.map(c=>c.h));
      groups.push({cards:row,height:rowHeight,y:y});
      y += rowHeight + gap;
    }
    var h = Math.max(portrait ? 555 : 300, y-gap + gutter);
    var free = Math.max(0,h-(y-gap+gutter));
    groups.forEach(function(group,r){
      var extra = free*(r+1)/(groups.length+1);
      group.cards.forEach(function(c,col){
        var column = r%2 ? cols-1-col : col;
        c.x = map ? (portrait ? 56 : w-gutter-cw) : gutter+column*(cw+gap);
        c.y = group.y+extra+(group.height-c.h)/2;
      });
    });
    if (root && !portrait) {root.x=20;root.y=(h+top-root.h)/2;}
    return {w:w,h:h,header:hdr,subtitle:sub,cards:cards,root:root,cols:cols};
  }

  function connector(a,b,map,portrait,closing) {
    var ax=a.x+a.w/2, ay=a.y+a.h/2, bx=b.x+b.w/2, by=b.y+b.h/2;
    if(closing) {
      // The last step always lies on the last row. Return outside every card.
      var down=a.y+a.h+13, left=b.x-16;
      return 'M '+ax+' '+(a.y+a.h)+' V '+down+' H '+left+' V '+by+' H '+b.x;
    }
    if(map && portrait) {
      return 'M '+(a.x+12)+' '+(a.y+a.h)+' V '+(by-10)+' Q '+(a.x+12)+' '+by+' '+(a.x+22)+' '+by+' H '+b.x;
    }
    if(map || Math.abs(ay-by)<(a.h+b.h)/2) {
      var forward=bx>ax, x=forward?a.x+a.w:a.x, end=forward?b.x:b.x+b.w, mid=(x+end)/2;
      return 'M '+x+' '+ay+' C '+mid+' '+ay+' '+mid+' '+by+' '+end+' '+by;
    }
    var y=a.y+a.h, middle=(y+b.y)/2;
    return 'M '+ax+' '+y+' C '+ax+' '+middle+' '+bx+' '+middle+' '+bx+' '+b.y;
  }

  function mountBoard(target, opts, map) {
    var host=elOf(target);
    var idle={setProgress:function(){}};
    if(!host)return idle;
    var data=readBoard(opts || {},map);
    if(map && !data.error && !data.center)data.error='Sơ đồ nhánh thiếu chủ đề trung tâm.';
    if(data.error) {
      host.textContent=data.error;
      var errors=global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__=[]);
      if(!errors.includes(data.error))errors.push(data.error);
      return idle;
    }
    var dark=detectIsDark(host);
    var ink=dark?'#F8FAFC':'#18181B', muted=dark?'#CBD5E1':'#3F3F46', paper=dark?'#1E293B':'#FFFFFF';
    var layout, portrait, svg, marker, sequence, progress=.76;
    function draw() {
      var rect=host.getBoundingClientRect();
      var tall=rect.height>0 && rect.width>0 ? rect.height>rect.width : global.innerHeight>global.innerWidth;
      if (layout && portrait===tall) return;
      portrait=tall;layout=layoutBoard(data,map,portrait);
      svg=createBoardSvg(layout.w,layout.h,dark);
      svg.setAttribute('data-vendor-viz',map?'whiteboard-concept':'whiteboard-flow');
      if(portrait)svg.setAttribute('data-studio-portrait-layout','');
      // Geometry reads below need the SVG in the document.
      host.replaceChildren(svg);
      var headerEnd=addLines(svg,layout.header,20,10,19,800,ink);
      addLines(svg,layout.subtitle,20,headerEnd+2,13,650,muted);
      var links=[], cards=[];
      function card(b,id) {
        var g=makeEl('g',{'data-board-node':id});
        var outline=makeEl('rect',{x:b.x,y:b.y,width:b.w,height:b.h,rx:9,fill:paper,stroke:resolveWbColor(b.tone,data.accent),'stroke-width':1.7});
        g.appendChild(outline);
        var y=addLines(g,b.tag,b.x+12,b.y+9,11.5,750,muted);
        var label=makeEl('g',{'data-board-label':''});
        g.appendChild(label);
        y=addLines(label,b.title,b.x+12,y+(b.tag.length?4:0),14,750,ink);
        addLines(g,b.detail,b.x+12,y+5,12.5,550,muted);svg.appendChild(g);
        var len=outline.getTotalLength();
        outline.setAttribute('stroke-dasharray',len);
        return {parts:[{path:outline,len:len}],group:g,weight:.8};
      }
      function edge(from,to,a,b,closing) {
        var color=resolveWbColor(data.items[map?to:from].tone,data.accent);
        var path=makeEl('path',{d:connector(a,b,map,portrait,closing),fill:'none',stroke:color,'stroke-width':2.3,'stroke-linecap':'round','data-board-from':from,'data-board-to':to});
        svg.appendChild(path);
        var len=path.getTotalLength();
        path.setAttribute('stroke-dasharray',len);
        var parts=[{path:path,len:len}].concat(createPenDrawnArrowBarbs(svg,path,color,7));
        links.push({parts:parts,weight:.65});
      }
      var rootGroup=layout.root ? card(layout.root,'center') : null;
      layout.cards.forEach(function(b,i){
        if(map)edge('center',i,layout.root,b,false);
        else if(i)edge(i-1,i,layout.cards[i-1],b,false);
      });
      if(data.cyclic)edge(layout.cards.length-1,0,layout.cards[layout.cards.length-1],layout.cards[0],true);
      layout.cards.forEach((b,i)=>cards.push(card(b,i)));
      sequence=rootGroup ? [rootGroup] : [];
      cards.forEach(function(c,i){
        if(map) sequence.push(links[i],c);
        else {
          sequence.push(c);
          if(links[i])sequence.push(links[i]);
        }
      });
      marker=createMarkerPen(data.accent);svg.appendChild(marker);
    }
    function setProgress(p) {
      progress=clamp(Number(p)||0,0,1);draw();
      var total=sequence.reduce((sum,s)=>sum+s.weight,0);
      var phase=clamp(progress/.66,0,1)*total, point, start=0;
      sequence.forEach(function(step){
        var t=handSpeed(clamp((phase-start)/step.weight,0,1));
        step.parts.forEach(function(part,k){
          var v=step.parts.length===1 ? t : k ? clamp((t-.76)/.24,0,1) : clamp(t/.76,0,1);
          part.path.setAttribute('stroke-opacity',v>0?1:0);
          if(k)part.path.setAttribute('opacity',v>0?1:0);
          part.path.setAttribute('stroke-dashoffset',part.len*(1-v));
          if(v>0 && v<1)point=part.path.getPointAtLength(part.len*v);
        });
        if(step.group)step.group.setAttribute('opacity',(.38+.62*t).toFixed(3));
        start+=step.weight;
      });
      marker.setAttribute('opacity',point ? 0.96 : 0);
      marker.setAttribute('transform',point?'translate('+point.x+' '+point.y+')':'translate(0 0)');
    }
    setProgress(progress);
    if(global.ResizeObserver) {
      // Observe the SVG rather than retaining a removed host on repeated mounts.
      var observer=new ResizeObserver(function(){
        if(!host.contains(svg) || !host.isConnected) {observer.disconnect();return;}
        var prev=svg;setProgress(progress);
        if(svg!==prev){observer.unobserve(prev);observer.observe(svg);}
      });
      observer.observe(svg);
    }
    emitSfxCues(data.items.map((row,i)=>({p:.06+i*.6/data.items.length,type:'markerScratch',pan:0})));
    return {setProgress:setProgress};
  }
  function sketchFlow(target,opts){return mountBoard(target,opts,false);}
  function conceptPin(target,opts){return mountBoard(target,opts,true);}

  function withWbCtrlAliases(fn) {
    return function () {
      var res = fn.apply(this, arguments);
      if (res && typeof res.setProgress === 'function') {
        var sp = res.setProgress;
        res.update = sp;
        res.animate = function (arg) {
          if (arg && typeof arg === 'object' && typeof arg.to === 'function') {
            var proxy = { p: 0 };
            sp(0);
            arg.to(
              proxy,
              {
                p: 1,
                duration: 0.78,
                ease: 'none',
                onUpdate: function () {
                  sp(proxy.p);
                },
              },
              0,
            );
            return arg;
          }
          return sp(arg);
        };
      }
      return res;
    };
  }

  global.WhiteboardViz = {
    sketchFlow: withWbCtrlAliases(sketchFlow),
    conceptPin: withWbCtrlAliases(conceptPin),
    board: withWbCtrlAliases(sketchFlow),
  };
})(typeof window !== 'undefined' ? window : globalThis);
