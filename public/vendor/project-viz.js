/* AI Lecture Video Studio — Offline Construction Management & Schedule Engine (ProjectViz)
 * Deterministic CPM (Critical Path Method — Forward/Backward Pass computing exact ES, EF, LS, LF, Float)
 * + Gantt Bar Chart + Earned Value Management (EVM) S-Curve (PV, EV, AC, CPI, SPI).
 * Zero external CDN. Zero AI arithmetic hallucination. 60fps window.__seek(p) compatible.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function elOf(t) { return typeof t === 'string' ? document.querySelector(t) : t; }
  function safeTrunc(raw, maxLen) {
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
  function makeEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }
  function detectDark(opts) {
    if (opts && typeof opts.isDark === 'boolean') return opts.isDark;
    try {
      var cs = getComputedStyle(document.body);
      var m = (cs.backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
      if (m && (m[4] === undefined || Number(m[4]) > 0.2)) return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) < 130;
    } catch (_) {}
    return false;
  }

  // Exact CPM Forward & Backward Pass Solver (DAG topological order)
  function solveCpm(rawTasks) {
    if (!Array.isArray(rawTasks)) throw new TypeError('CPM tasks must be an array.');
    var map = Object.create(null);
    var list = rawTasks.map(function (t) {
      if (!t || t.id == null || !String(t.id).trim()) throw new Error('CPM task needs an id.');
      var raw = t.dur === undefined ? t.duration : t.dur;
      var duration = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
      if (!Number.isFinite(duration) || duration < 0) throw new RangeError('CPM duration must be finite and non-negative.');
      var id = String(t.id).trim();
      if (map[id]) throw new Error('Duplicate CPM task: ' + id);
      if (t.deps !== undefined && !Array.isArray(t.deps)) throw new TypeError('CPM deps must be an array.');
      var item = {
        id: id, name: String(t.name || id), dur: duration,
        deps: Array.from(new Set((t.deps || []).map(function (d) { return String(d).trim(); }))),
        es: 0, ef: 0, ls: 0, lf: 0, float: 0, critical: false,
      };
      map[item.id] = item;
      return item;
    });

    // Validate the dependency graph before computing dates. A cycle must never
    // produce plausible-looking dates.
    var indegree = Object.create(null), successors = Object.create(null);
    list.forEach(function (t) { indegree[t.id] = t.deps.length; successors[t.id] = []; });
    list.forEach(function (t) {
      t.deps.forEach(function (id) {
        if (!map[id]) throw new Error('Unknown CPM dependency: ' + id);
        successors[id].push(t.id);
      });
    });
    var ready = list.filter(function (t) { return indegree[t.id] === 0; }).map(function (t) { return t.id; });
    for (var qi = 0; qi < ready.length; qi++) {
      successors[ready[qi]].forEach(function (id) { if (--indegree[id] === 0) ready.push(id); });
    }
    if (ready.length !== list.length) throw new Error('Cyclic CPM dependencies.');

    var totalDur = 0;
    ready.forEach(function (id) {
      var t = map[id];
      t.deps.forEach(function (dep) { t.es = Math.max(t.es,map[dep].ef); });
      t.ef = t.es+t.dur;
      if (!Number.isFinite(t.ef)) throw new RangeError('CPM duration overflow.');
      totalDur = Math.max(totalDur,t.ef);
    });
    var epsilon = Number.EPSILON * totalDur * 8;
    var next = Object.create(null), ways = Object.create(null);
    for (var i=ready.length-1;i>=0;i--) {
      var t=map[ready[i]], children=successors[t.id];
      t.lf=totalDur;
      children.forEach(function (id) { t.lf=Math.min(t.lf,map[id].ls); });
      t.ls=t.lf-t.dur;
      t.critical=Math.abs(t.ls-t.es)<=epsilon;
      t.float=t.critical?0:Math.max(0,t.ls-t.es);
      if (t.critical) {t.ls=t.es;t.lf=t.ef;}
      next[t.id]=children.filter(function (id) {
        return t.critical && ways[id]>0 && Math.abs(map[id].es-t.ef)<=epsilon;
      }).sort();
      // The UI presents two examples. Saturate at three to avoid enumerating exponentially many paths.
      ways[t.id] = !children.length && t.critical ? 1 : next[t.id].reduce(function(n,id){return Math.min(3,n+ways[id]);},0);
    }
    var roots=ready.filter(function(id){return !map[id].deps.length && ways[id]>0;}).sort();
    var count=roots.reduce(function(n,id){return Math.min(3,n+ways[id]);},0);
    var examples=[];
    for(var rank=0;rank<Math.min(2,count);rank++) {
      var path=[], choices=roots, offset=rank;
      while (choices.length) {
        var chosen=choices.find(function(id){
          if (offset<ways[id]) return true;
          offset-=ways[id]; return false;
        });
        path.push(chosen); choices=next[chosen];
      }
      examples.push(path);
    }
    return {tasks:list,totalDuration:totalDur,criticalPath:examples[0] || [],exampleCriticalPaths:examples,
      hasMoreCriticalPaths:count>2,criticalTaskIds:list.filter(function(t){return t.critical;}).map(function(t){return t.id;})};
  }

  // ---- 1. Deterministic CPM Gantt & Critical Path Visualizer ----
  function cpmGantt(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {} };
    var isDark = detectDark(opts);
    var rawTasks = opts && opts.tasks !== undefined ? opts.tasks : [];
    var rawUnit = opts && (opts.unit || opts.timeUnit);
    var title = String(opts && opts.title || '');
    var unit = rawUnit ? ' '+String(rawUnit).trim() : (/tháng/i.test(title)?' tháng':/tuần/i.test(title)?' tuần':/ngày/i.test(title)?' ngày':'');
    var solved = solveCpm(rawTasks);
    // Studio's full-screen scene can give a chart a short landscape host in a portrait frame.
    // Reserve room for the header, caption and subtitles while the chart uses the middle.
    if(host.matches('.h5-stage[data-shell="frameless-canvas"] .h5-body > .st-canvas:first-child')) {
      host.classList.add('project-viz-cpm-stage');
      var doc=host.ownerDocument;
      if(!doc.getElementById('project-viz-cpm-layout')) {
        var style=doc.createElement('style');
        style.id='project-viz-cpm-layout';
        style.textContent='@media (orientation:portrait){.h5-stage[data-shell="frameless-canvas"] .h5-body > .project-viz-cpm-stage,.project-viz-cpm-stage > svg{height:62vh;min-height:62vh!important}}';
        doc.head.appendChild(style);
      }
    }
    var total = solved.totalDuration;
    var scale = total || 1;
    var format = function(n) {return String(Number(n.toPrecision(14)));};
    function wrap(text,width,font) {
      var ctx=host.ownerDocument.createElement('canvas').getContext('2d');
      if(!ctx) return [text];
      ctx.font=font+'px system-ui';
      var lines=[],line='';
      for(var word of text.split(/\s+/)) {
        if(line && ctx.measureText(line+' '+word).width>width) {lines.push(line);line='';}
        if(ctx.measureText(word).width<=width) {line+=(line?' ':'')+word;continue;}
        for(var ch of word) {
          if(line && ctx.measureText(line+ch).width>width) {lines.push(line);line='';}
          line+=ch;
        }
      }
      if(line) lines.push(line);
      return lines;
    }
    var bars=[], currentProgress=1, svgRoot, previousLayout='';
    function setProgress(p) {
      currentProgress=Math.max(0,Math.min(1,Number(p)||0));
      var time=Math.min(1,currentProgress/0.95)*total;
      bars.forEach(function(b) {
        if(b.dur===0) b.el.setAttribute('opacity',time>=b.es?'1':'0');
        else b.el.setAttribute('width',String(b.bw*Math.min(1,Math.max(0,(time-b.es)/b.dur))));
      });
    }
    function render() {
      var box=host.getBoundingClientRect(), portrait=box.width>0 && box.height>box.width;
      var vbW=portrait?360:570, labelW=portrait?18:204,chartW=vbW-labelW-25;
      var heading='Thời gian hoàn thành · '+format(total)+unit;
      var headings=wrap(solved.tasks.length?heading:'Chưa có dữ liệu công việc',vbW-38,17);
      solved.exampleCriticalPaths.forEach(function(ids,i){
        var prefix=solved.exampleCriticalPaths.length>1?'Nhánh găng '+(i+1):'Đường găng';
        wrap(prefix+' · '+ids.join(' → '),vbW-38,15).forEach(function(line){headings.push(line);});
      });
      if(solved.hasMoreCriticalPaths) headings.push('Còn các nhánh găng khác.');
      var topPad=18+headings.length*21, botPad=portrait?66:48;
      var rows=solved.tasks.map(function(t) {
        var labelled=t.name===t.id || (t.name.startsWith(t.id) && /^\s*[.:–-]/.test(t.name.slice(t.id.length)));
        var names=wrap(labelled?t.name:t.id+'. '+t.name,portrait?vbW-38:labelW-30,14);
        return {t:t,names:names,height:names.length*17+(portrait?45:24)};
      });
      var naturalHeight=rows.reduce(function(h,r){return h+r.height;},topPad+botPad);
      var vbH=portrait?Math.max(naturalHeight,Math.min(690,Math.round(vbW*box.height/box.width))):naturalHeight;
      var key=vbW+':'+vbH;
      if(key===previousLayout) return;
      previousLayout=key;
      var spacing=rows.length?(vbH-naturalHeight)/rows.length:0;
      var ink=isDark?'#F8FAFC':'#0F172A',muted=isDark?'#CBD5E1':'#475569';
      var red=isDark?'#FB7185':'#BE123C',blue=isDark?'#60A5FA':'#1D4ED8';
      var svg=makeEl('svg',{viewBox:'0 0 '+vbW+' '+vbH,width:'100%',height:'100%',role:'img','aria-label':'Tiến độ công việc theo CPM','data-cpm-unit':unit.trim(),'data-cpm-duration':total,
        style:'display:block;background:'+(isDark?'#0B1324':'#FFFFFF')+';font-family:system-ui,sans-serif'});
      function text(parent,x,y,label,size,color,bold,anchor) {
        parent.appendChild(makeEl('text',{x:x,y:y,fill:color,'font-size':size,'font-weight':bold?700:500,'text-anchor':anchor||'start'},label));
      }
      headings.forEach(function(h,i){text(svg,14,20+i*21,h,i?14:16,i?red:ink,true);});
      var divisions=total>0?(Number.isInteger(total)?Math.min(total,5):4):0;
      for(var tick=0;tick<=divisions;tick++){
        var d=divisions?total*(tick/divisions):0,x=labelW+(d/scale)*chartW;
        if(!portrait) svg.appendChild(makeEl('line',{x1:x,y1:topPad,x2:x,y2:vbH-botPad,stroke:isDark?'#334155':'#E2E8F0'}));
        text(svg,x,vbH-botPad+16,format(d),12,muted,false,'middle');
      }
      var y=topPad;bars=[];
      rows.forEach(function(row) {
        var tk=row.t, group=makeEl('g',{'data-cpm-task':tk.id,'data-cpm-deps':JSON.stringify(tk.deps),'data-cpm-dur':tk.dur,'data-cpm-es':tk.es,'data-cpm-float':tk.float,'data-cpm-name':tk.name});
        svg.appendChild(group);
        row.names.forEach(function(n,j){text(group,14,y+14+j*17,n,14,ink,true);});
        text(group,14,y+row.names.length*17+12,format(tk.dur)+unit+(tk.float>0?' · Dự trữ '+format(tk.float)+unit:''),12,muted,false);
        var boxY=y+(portrait?row.names.length*17+18:4), bx=labelW+(tk.es/scale)*chartW, bw=(tk.dur/scale)*chartW;
        if(portrait) {
          for(var grid=0;grid<=divisions;grid++){
            var gridX=labelW+(divisions?grid/divisions:0)*chartW;
            group.appendChild(makeEl('line',{x1:gridX,x2:gridX,y1:boxY-2,y2:boxY+22,stroke:isDark?'#334155':'#E2E8F0'}));
          }
        }
        if (tk.float>0) group.appendChild(makeEl('rect',{x:bx+bw,y:boxY+3,width:(tk.float/scale)*chartW,height:14,rx:3,fill:'none',stroke:muted,'stroke-dasharray':'3 2'}));
        var color=tk.critical?red:blue;
        var bar=tk.dur===0?makeEl('path',{d:'M '+bx+' '+boxY+' l 6 10 -6 10 -6 -10 Z',fill:color,'data-cpm-milestone':tk.id}):
          makeEl('rect',{x:bx,y:boxY,width:0,height:20,rx:3,fill:color});
        group.appendChild(bar);
        bars.push({el:bar,bw:bw,dur:tk.dur,es:tk.es});y+=row.height+spacing;
      });
      if(rows.length){
        text(svg,14,vbH-(portrait?24:9),'● Công việc găng',13,red,true);
        text(svg,portrait?14:194,vbH-8,'● Công việc có dự trữ',13,blue,true);
      }
      host.replaceChildren(svg);svgRoot=svg;setProgress(currentProgress);
    }
    render();
    if (typeof ResizeObserver!=='undefined') {
      var observer=new ResizeObserver(function(){
        if(!host.isConnected || !host.contains(svgRoot)){observer.disconnect();return;}
        render();
      });
      observer.observe(host);
    }
    return { setProgress: setProgress, update: setProgress, solved: solved };
  }

  // ---- 2. Earned Value Management (EVM) S-Curve & Exact CPI/SPI ----
  function evmCurve(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {} };
    opts = opts || {};
    var dark = detectDark(opts);
    var ink = dark ? '#F8FAFC' : '#0F172A';
    var muted = dark ? '#CBD5E1' : '#475569';
    var unit = String(opts.unit || '').trim();

    function values(key) {
      if (opts[key] === undefined) return [];
      if (!Array.isArray(opts[key])) throw new TypeError(key + ' phải là một dãy số theo kỳ.');
      return Array.from(opts[key], function (v) {
        if (v == null || v === '') return null;
        var number = typeof v === 'string' && /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(v.trim()) ? Number(v.trim().replace(',','.')) : v;
        if (!Number.isFinite(number)) throw new TypeError('Giá trị ' + key.toUpperCase() + ' không hợp lệ.');
        return number;
      });
    }
    var pv = values('pv'), ev = values('ev'), ac = values('ac');
    var count = Math.max(pv.length, ev.length, ac.length);
    if (opts.periods !== undefined && (!Array.isArray(opts.periods) || opts.periods.length < count)) {
      throw new RangeError('Số kỳ EVM không đủ cho dữ liệu được cung cấp.');
    }
    var periods = opts.periods || Array.from({length:count}, function (_, i) {return 'Kỳ ' + (i + 1);});
    periods = periods.map(function (p) {
      if (typeof p !== 'string' && !Number.isFinite(p)) throw new TypeError('Tên kỳ báo cáo EVM không hợp lệ.');
      return String(p).trim();
    });
    if (periods.includes('') || new Set(periods).size !== periods.length) throw new Error('Các kỳ EVM cần có tên riêng biệt.');

    function wrapLabel(text, font) {
      var ctx = host.ownerDocument.createElement('canvas').getContext('2d');
      if (!ctx) return [text];
      ctx.font = font;
      var lines = [], line = '';
      for (var word of text.split(/\s+/)) {
        var next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > 410) { lines.push(line); line = ''; }
        if (ctx.measureText(word).width <= 410) { line = line ? line + ' ' + word : word; continue; }
        for (var char of word) {
          if (line && ctx.measureText(line + char).width > 410) { lines.push(line); line = ''; }
          line += char;
        }
      }
      if (line) lines.push(line);
      return lines;
    }
    var status = ev.length - 1;
    while (status >= 0 && ev[status] == null) status--;
    function performance(denominator) {
      if (status < 0 || denominator[status] == null || denominator[status] === 0) return null;
      var ratio = ev[status] / denominator[status];
      return Number.isFinite(ratio) ? ratio : null;
    }
    var metrics = {cpi:performance(ac), spi:performance(pv)};
    var series = [
      {key:'pv',label:'PV · Kế hoạch',values:pv,color:dark ? '#CBD5E1' : '#475569'},
      {key:'ac',label:'AC · Chi phí',values:ac,color:dark ? '#FDA4AF' : '#B91C1C'},
      {key:'ev',label:'EV · Đạt được',values:ev,color:dark ? '#6EE7B7' : '#047857'},
    ];
    var lo = 0, hi = 0, hasPoints = false;
    series.forEach(function (s) {s.values.forEach(function (v) {
      if (v != null) {hasPoints = true; lo = Math.min(lo,v); hi = Math.max(hi,v);}
    });});
    var span = hi - lo || 1;
    var headings = wrapLabel(status<0?'Chưa có EV theo kỳ':'Kỳ báo cáo · '+periods[status], '700 15px system-ui');
    var units = wrapLabel(unit,'13px system-ui');
    var headerExtra = (headings.length-1)*19;
    var extra = headerExtra + Math.max(0,units.length-1)*16;
    var paths = [], dots = [], currentProgress = 1, currentHeight, svgRoot;
    var left = 60, right = 422;
    function renderSize() {
      var box = host.getBoundingClientRect();
      var viewHeight = box.width && box.height ? Math.max(306, Math.min(650, Math.round(450*box.height/box.width))) : 306;
      if (viewHeight === currentHeight) return;
      currentHeight = viewHeight;
      viewHeight += extra;
      var top = 98 + extra, bottom = viewHeight - 56;
      var px = function (i) {return periods.length === 1 ? (left+right)/2 : left+(right-left)*i/(periods.length-1);};
      var py = function (v) {return bottom-(bottom-top)*(v-lo)/span;};
      var svg = makeEl('svg',{viewBox:'0 0 450 '+viewHeight,width:'100%',height:'100%',role:'img','aria-label':'Biểu đồ giá trị thu được EVM','data-evm-unit':unit,'data-evm-periods':JSON.stringify(periods.map(String)),style:'display:block;font-family:system-ui,sans-serif;background:'+(dark?'#0B1324':'#FFFFFF')});
      function label(x,y,value,size,extra) {
        var node = makeEl('text',Object.assign({x:x,y:y,fill:ink,'font-size':size},extra),value);
        svg.appendChild(node);
        return node;
      }
      headings.forEach(function(h,i){label(16,22+i*19,h,15,{'font-weight':700});});
      function indexText(name,ratio,denominator) {
        var key = name === 'CPI' ? 'AC' : 'PV';
        var display = 'thiếu dữ liệu';
        if (ratio !== null) display = ratio.toFixed(2);
        else if (status >= 0 && denominator[status] === 0) display = 'KXĐ ('+key+' = 0)';
        return name+' · '+display;
      }
      label(16,48+headerExtra,indexText('CPI',metrics.cpi,ac),14,{'data-evm-index':'cpi','font-weight':700});
      label(228,48+headerExtra,indexText('SPI',metrics.spi,pv),14,{'data-evm-index':'spi','font-weight':700});
      units.forEach(function(u,i){label(16,79+headerExtra+i*16,u,13,{fill:muted});});
      paths = []; dots = [];
      if (!hasPoints) label(225,(top+bottom)/2,'Chưa có số liệu PV, EV hoặc AC',17,{'text-anchor':'middle'});
      else {
        var ticks = hi === lo ? 0 : 4;
        for (var g=0;g<=ticks;g++) {
          var v = ticks ? lo + (hi-lo)*g/ticks : lo;
          var y = py(v);
          svg.appendChild(makeEl('line',{x1:left,y1:y,x2:right,y2:y,stroke:dark?'#334155':'#CBD5E1'}));
          label(left-7,y+4,String(Number(v.toPrecision(4))),12,{'text-anchor':'end',fill:muted});
        }
        periods.forEach(function (period,i) {
          if (i === periods.length-1 || (i%Math.max(1,Math.ceil(periods.length/6))===0 && (periods.length<=6 || i<periods.length-2))) {
            var tick = label(px(i),bottom+20,safeTrunc(period,10),12,{'text-anchor':i===periods.length-1 && period.length>6?'end':'middle',fill:muted});
            tick.setAttribute('aria-label',period);
          }
        });
      }
      series.forEach(function (s,idx) {
        var d = '', connected = false;
        s.values.forEach(function (value,i) {
          if (value == null) {connected=false;return;}
          var x=px(i), y=py(value);
          d+=(connected?' L ':' M ')+x+' '+y; connected=true;
          var dot=makeEl('circle',{cx:x,cy:y,r:3.6,fill:s.color,'data-evm-series':s.key,'data-evm-period':periods[i],'data-evm-value':value});
          dot.appendChild(makeEl('title',{},periods[i]+' · '+s.key.toUpperCase()+' '+value+(unit?' '+unit:'')));
          dots.push({el:dot,index:i});
        });
        if (d) {
          var line = makeEl('path',{d:d,fill:'none',stroke:s.color,'stroke-width':2.5,'stroke-linejoin':'round','data-evm-path':s.key});
          if (idx===0) line.setAttribute('stroke-dasharray','6 4');
          svg.appendChild(line);paths.push(line);
        }
        label(16+idx*145,viewHeight-9,s.label,13,{fill:s.color,'font-weight':650});
      });
      dots.forEach(function (dot) { svg.appendChild(dot.el); });
      host.replaceChildren(svg);
      svgRoot = svg;
      setProgress(currentProgress);
    }
    // A single reveal boundary for all series keeps their periods aligned during seeks.
    function setProgress(p) {
      currentProgress = Math.max(0, Math.min(1, Number(p)||0));
      // Encoders sample through the last frame before 1. Hold the finished graph for that frame.
      var fraction = Math.min(1,currentProgress / 0.95);
      var limit = periods.length===1 ? (fraction>0?0:-1) : fraction*(periods.length-1);
      var edge = left+(right-left)*fraction+2;
      paths.forEach(function(line){line.setAttribute('clip-path','inset(0 '+Math.max(0,450-edge)+'px 0 0) view-box');});
      dots.forEach(function(dot){dot.el.setAttribute('opacity',dot.index<=limit?'1':'0');});
    }
    renderSize();
    if (typeof ResizeObserver !== 'undefined') {
      var observer = new ResizeObserver(function() {
        if (!host.contains(svgRoot) || !host.isConnected) { observer.disconnect(); return; }
        renderSize();
      });
      observer.observe(host);
    }
    return {setProgress:setProgress, update:setProgress, metrics:metrics};
  }

  // ---- 3. Deterministic Construction BOQ (Bill of Quantities / Bảng Dự Toán) ----
  // BOQ uses decimal arithmetic. Keep the input's unit throughout the table.
  function boqTable(target, opts) {
    var host = elOf(target);
    if (!host) return { setProgress: function () {}, update: function () {} };
    opts = opts || {};
    function invalid(reason) {
      var message = 'ProjectViz.boqTable: ' + reason;
      host.textContent = message;
      (global.__H5_CONTRACT_ERRORS__ || (global.__H5_CONTRACT_ERRORS__ = [])).push(message);
      throw new RangeError(message);
    }
    var zero = { n: 0n, s: 0 };
    var one = { n: 1n, s: 0 };
    function decimal(raw, name) {
      var text = (typeof raw === 'number' || typeof raw === 'string') ? String(raw).trim().replace(',', '.') : '';
      var m = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(text);
      if (!m || text.length > 60 || Math.abs(Number(m[3] || 0)) > 30) invalid(name + ' phải là số thập phân không âm, hữu hạn.');
      var coefficient = BigInt(m[1] + (m[2] || ''));
      var scale = (m[2] || '').length - Number(m[3] || 0);
      return scale < 0 ? { n: coefficient * 10n ** BigInt(-scale), s: 0 } : { n: coefficient, s: scale };
    }
    function multiply(a, b) { return { n: a.n * b.n, s: a.s + b.s }; }
    function add(a, b) {
      var s = Math.max(a.s, b.s);
      return { n: a.n * 10n ** BigInt(s-a.s) + b.n * 10n ** BigInt(s-b.s), s: s };
    }
    function round(a, places) {
      if (places === null || a.s <= places) return a;
      var divider = 10n ** BigInt(a.s - places);
      return { n: (a.n + divider / 2n) / divider, s: places };
    }
    function display(a) {
      var digits = String(a.n).padStart(a.s + 1,'0');
      var fraction = a.s ? digits.slice(-a.s).replace(/0+$/,'') : '';
      var whole = a.s ? digits.slice(0,-a.s) : digits;
      return whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.') + (fraction ? ',' + fraction : '');
    }
    function number(a) {
      var out = Number(display(a).replace(/\./g,'').replace(',','.'));
      if (!Number.isFinite(out) || out > Number.MAX_SAFE_INTEGER) invalid('Kết quả vượt miền giá trị trả về.');
      return out;
    }
    function pick(obj, keys) {
      return keys.map(function(k){return obj[k];}).find(function(v){return v !== undefined && v !== null;});
    }

    var items = pick(opts,['items','rows','data']);
    if (!Array.isArray(items) || !items.length) invalid('Cần ít nhất một hạng mục từ học liệu.');
    var currency = String(opts.currency || '').trim();
    var moneyPlaces = /^(?:₫|đ|vnd|vnđ|đồng)$/iu.test(currency) ? 0 :
      /^(?:nghìn|ngàn)\s*(?:₫|đ|vnd|vnđ|đồng)$/iu.test(currency) ? 3 :
      /^triệu\s*(?:₫|đ|vnd|vnđ|đồng)$/iu.test(currency) ? 6 : null;
    var vatRaw = pick(opts,['vatPct','vatRate','vat']);
    var vat = vatRaw === undefined ? null : decimal(vatRaw,'Thuế suất');
    // vatPct always denotes percentage points. Legacy rate/vat accept fractional rates.
    if (vat && opts.vatPct == null && number(vat)>0 && number(vat)<1) vat=multiply(vat,{n:100n,s:0});
    if (vat && number(vat)>100) invalid('Thuế suất phải nằm trong khoảng 0–100%.');
    var subtotal = zero;
    var rows = items.map(function(item,index) {
      if (!item || typeof item !== 'object') invalid('Hạng mục ' + (index+1) + ' thiếu dữ liệu.');
      var name = String(pick(item,['name','work','label']) || '').trim();
      if (!name) invalid('Thiếu tên hạng mục ' + (index+1) + '.');
      var qtyRaw = pick(item,['qty','quantity','volume']);
      var qty;
      if (qtyRaw !== undefined) qty=decimal(qtyRaw,'Khối lượng '+name);
      else {
        var factors=['l','w','h','count'].filter(function(k){return item[k] != null;});
        var lengths=factors.filter(function(k){return k!=='count';}).length;
        var unit=String(item.unit || '').trim().toLowerCase();
        var needed=/^m[³3]$/.test(unit)?3:/^m[²2]$/.test(unit)?2:unit==='m'?1:0;
        if (!factors.length || lengths<needed) invalid('Thiếu khối lượng hoặc kích thước của '+name+'.');
        qty=round(factors.reduce(function(product,k){return multiply(product,decimal(item[k],k+' · '+name));},one),2);
      }
      var price=decimal(pick(item,['unitPrice','price','rate','cost']),'Đơn giá '+name);
      var amount=round(multiply(qty,price),moneyPlaces);
      subtotal=add(subtotal,amount);
      return [String(item.code ?? ''),name,String(item.unit ?? ''),display(qty),display(price),display(amount)];
    });
    var tax = vat && round(multiply(subtotal,{n:vat.n,s:vat.s+2}),moneyPlaces);
    var gross = tax && add(subtotal,tax);
    var totals={subtotal:number(subtotal),vatAmount:tax && number(tax),grandTotal:gross && number(gross)};

    function el(tag,parent,text) {
      var child=document.createElement(tag);
      if(text !== undefined) child.textContent=text;
      parent.appendChild(child);
      return child;
    }
    host.replaceChildren();
    var root=el('section',host);
    root.dataset.vendorViz='boq';
    root.className='boq-sheet'+(detectDark(opts)?' boq-dark':'');
    el('style',root,`
      .boq-sheet{--ink:#162d39;--muted:#425968;--tint:#eef5f4;--rule:#b8cbcb;--paper:#fff;color:var(--ink);background:var(--paper);font:500 15px/1.32 system-ui,sans-serif;box-sizing:border-box;width:100%;height:100%;max-height:100%;min-height:0;display:flex;flex-direction:column;container-type:inline-size;overflow:auto;text-align:left;font-variant-numeric:tabular-nums}
      .boq-sheet.boq-dark{--ink:#edf6fb;--muted:#c1d2dc;--tint:#203c49;--rule:#4d6672;--paper:#122733}
      .boq-sheet .boq-head,.boq-sheet .boq-foot{padding:.55em .8em;flex:none}
      .boq-sheet .boq-head strong,.boq-sheet .boq-foot strong{display:block;font-weight:750}
      .boq-sheet .boq-head span,.boq-sheet .boq-foot span{color:var(--muted);display:block}
      .boq-sheet .boq-scroll{overflow:auto;min-height:3em;flex:1 1 auto}
      .boq-sheet table{width:100%;height:100%;border-collapse:collapse;font:inherit;color:inherit;background:var(--paper)}
      .boq-sheet th,.boq-sheet td{padding:.35em .5em;text-align:left;border:0;border-bottom:1px solid var(--rule);overflow-wrap:anywhere;color:inherit;background:inherit}
      .boq-sheet th{height:2.4em;position:sticky;top:0;background:var(--tint);z-index:1}
      .boq-sheet tr.boq-current{background:var(--tint)}
      .boq-sheet .boq-foot{border-top:1px solid var(--rule);text-align:right}
      .boq-sheet .boq-field{display:none}
      @container(max-width:520px){
        .boq-sheet .boq-head,.boq-sheet .boq-scroll,.boq-sheet .boq-foot{font-size:clamp(16px,4.5cqw,24px)}
        .boq-sheet table{display:block}
        .boq-sheet tbody{height:100%;display:flex;flex-direction:column}
        .boq-sheet thead{display:none}
        .boq-sheet tbody tr{display:grid;flex:1 0 auto;align-content:center;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:1px solid var(--rule);padding:.4em}
        .boq-sheet td{display:block;padding:.15em .25em;border:none}
        .boq-sheet td:nth-child(2){font-weight:700;grid-column:span 2}
        .boq-sheet td:nth-child(3){grid-column:1/-1}
        .boq-sheet .boq-field{display:inline;color:var(--muted);font-size:.85em}
      }`);
    var head=el('div',root);head.className='boq-head';
    el('strong',head,opts.title || 'Bảng dự toán khối lượng');
    el('span',head,currency?'Đơn vị tiền · '+currency:'Chưa có đơn vị tiền trong dữ liệu').dataset.boqCurrency='';
    var scroll=el('div',root);scroll.className='boq-scroll';
    var table=el('table',scroll);
    var headings=['Mã','Hạng mục','ĐVT','Khối lượng','Đơn giá','Thành tiền'];
    var tr=el('tr',el('thead',table));
    headings.forEach(function(h){el('th',tr,h).scope='col';});
    var body=el('tbody',table);
    var entries=rows.map(function(row) {
      var line=el('tr',body);
      row.forEach(function(v,i){
        var cell=el('td',line);
        if(i>=2) el('span',cell,headings[i]+' ').className='boq-field';
        el('span',cell,v).dataset.boqValue='';
      });
      return line;
    });
    var footer=el('div',root);footer.className='boq-foot';
    function line(tag,key,label,value) {
      var part=el(tag,footer,label+' · ');
      el('b',part,display(value)+(currency?' '+currency:'')).dataset.boqTotal=key;
    }
    line('span','subtotal','Trước thuế',subtotal);
    if (tax) {
      line('span','vat','VAT '+display(vat)+'%',tax);
      line('strong','gross','Tổng sau thuế',gross);
    } else el('span',footer,'Chưa có thuế suất trong dữ liệu');
    var active=-1;
    function setProgress(p) {
      var fraction=Math.max(0,Math.min(1,Number(p)||0));
      var index=Math.min(entries.length-1,Math.floor(fraction*entries.length));
      if(active!==index){
        if(active>=0) entries[active].classList.remove('boq-current');
        entries[index].classList.add('boq-current');active=index;
      }
      if(scroll.scrollHeight>scroll.clientHeight){
        var delta=entries[index].getBoundingClientRect().top-scroll.getBoundingClientRect().top;
        var sticky=tr.getBoundingClientRect().height;
        scroll.scrollTop=Math.max(0,scroll.scrollTop+delta-sticky);
      }
    }
    setProgress(0);
    return {setProgress:setProgress,update:setProgress,totals:totals};
  }

  global.ProjectViz = {
    cpmGantt: cpmGantt,
    evmCurve: evmCurve,
    boqTable: boqTable,
    solveCpm: solveCpm,
  };
})(typeof window !== 'undefined' ? window : globalThis);
