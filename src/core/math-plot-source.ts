import {sourceFormulaScene} from './h5-formula-source';
import {rootSurfaceSource,type RootSurface} from './root-surface-source';
import {planeProjectionSource,type PlaneProjection} from './plane-projection-source';
import {sourceSolid, type SourceSolid} from './solid-source';

/** Recognise explicit source notation without evaluating lesson text as JavaScript. */
export interface MathPlotSource {
  coefficients?: number[];
  interval?: [number, number];
  point?: number;
  slices?: number;
  rule?: 'left' | 'right' | 'mid';
  matrix?: number[][];
  solid?: SourceSolid;
  projection?: PlaneProjection;
  rootSurface?: RootSurface;
  conflict?: boolean;
}

const decimal = '[+-]?(?:\\d+(?:[.,]\\d+)?|[.,]\\d+)';
function unique<T>(values: T[]): T | undefined {
  return values.length && values.every(v => JSON.stringify(v) === JSON.stringify(values[0])) ? values[0] : undefined;
}
const number = (s: string) => Number(s.replace(',','.'));

function polynomial(rhs: string): number[] | undefined {
  const body = rhs.trim().replace(/²/g,'^2').replace(/³/g,'^3').replace(/·|×/g,'*');
  // Do not join separate digits into one number when removing surrounding whitespace.
  if (/\d\s+\d/.test(body)) return;
  let remaining = body.replace(/\s+/g,'');
  const coefficients: number[] = [];
  while (remaining) {
    const term = /^([+-]?)(?:(\d+(?:[.,]\d+)?|[.,]\d+)(?:\*?(x)(?:\^(\d+))?)?|(x)(?:\^(\d+))?)/i.exec(remaining);
    if (!term || (coefficients.length && !term[1])) return;
    const degree = term[3] || term[5] ? Number(term[4] || term[6] || 1) : 0;
    if (degree > 8) return;
    while (coefficients.length <= degree) coefficients.push(0);
    coefficients[degree] += (term[1] === '-' ? -1 : 1) * number(term[2] || '1');
    if (!Number.isFinite(coefficients[degree])) return;
    remaining = remaining.slice(term[0].length);
  }
  while (coefficients.length > 1 && coefficients.at(-1) === 0) coefficients.pop();
  return coefficients.length ? coefficients : undefined;
}

export function mathPlotSource(raw?: string): MathPlotSource | undefined {
  const text = (raw || '').normalize('NFC').replace(/[−–](?=\s*[\dx])/g,'-');
  const formulas = Array.from(text.matchAll(/\bf\s*\(\s*x\s*\)\s*=\s*([^;\n]+)/gi), m =>
    polynomial(m[1].split(/\.(?=\s|$)/)[0]));
  const coefficients = unique(formulas);
  const matrixPattern = /(?:\b[A-Z]|ma trận)\s*=\s*(\[\s*\[[^\[\]]+\]\s*,\s*\[[^\[\]]+\]\s*\])(?=[ \t]*(?:[;.!?\n]|$))/gi;
  const matrices = Array.from(text.matchAll(matrixPattern),m=>{
    try {
      const rows: unknown = JSON.parse(m[1]);
      if (Array.isArray(rows) && rows.length === 2 && rows.every(r=>Array.isArray(r) && r.length === 2 && r.every(Number.isFinite))) return rows as number[][];
    } catch { /* Unsupported notation cannot establish a numeric transformation. */ }
  });
  const matrix = unique(matrices);
  const solid = sourceSolid(text);
  const projection=planeProjectionSource(text);
  const rootSurface = rootSurfaceSource(text);
  if (!coefficients && !matrix && !solid && !projection && !rootSurface) return;
  const numericParameter = (key:string) => unique(Array.from(text.matchAll(new RegExp(key+'\\s*=\\s*('+decimal+')(?![\\d\\w]|[.,]\\d|[ \\t]*[+*/^−-])','gi')), m=>number(m[1])).filter(Number.isFinite));
  const bounds = Array.from(text.matchAll(/(?:x\s*∈|trên|đoạn|khoảng|interval)\s*\[([^\]]+)\]/gi),m=>{
    const items = m[1].split(m[1].includes(';') ? ';' : ',').map(s=>s.trim());
    if (items.length === 2 && items.every(s=>new RegExp('^'+decimal+'$').test(s)) && items.every(s=>Number.isFinite(number(s)))) return items.map(number) as [number,number];
  });
  const interval = unique(bounds), point = numericParameter('\\bx(?:0|₀|_0)'), slices = numericParameter('\\bn');
  const rules = Array.from(text.matchAll(/trung điểm|điểm giữa|đầu trái|đầu phải|điểm trái|điểm phải|left endpoint|right endpoint|midpoint/gi),m=>
    /trái|left/i.test(m[0]) ? 'left' as const : /phải|right/i.test(m[0]) ? 'right' as const : 'mid' as const);
  return {coefficients,matrix,solid,projection,rootSurface,interval,point,slices,rule:unique(rules)};
}

/** Compare with the cited page, allowing information elsewhere on that page to supply parameters. */
export function citedMathPlot(excerpt?: string, page?: string): MathPlotSource | undefined {
  const selected = mathPlotSource(excerpt);
  if (!page) return selected;
  if (!selected) return;
  const source = mathPlotSource(page);
  if (!source) return {conflict:true};
  if (selected.rootSurface && Object.entries(selected.rootSurface).some(([key,value]) =>
    JSON.stringify(value) !== JSON.stringify(source.rootSurface?.[key as keyof RootSurface]))) return {conflict:true};
  if (Object.entries(selected).some(([key,value])=>key !== 'rootSurface' && value !== undefined &&
      JSON.stringify(value) !== JSON.stringify(source[key as keyof MathPlotSource]))) return {conflict:true};
  return source;
}

export function mathRescueDrawing(engine:string, source?:MathPlotSource): string | undefined {
  if (!source || source.conflict) return;
  if (engine === 'MathViz.drawSurface3D' && source.rootSurface) {
    const {variable,xRange,yRange,steps} = source.rootSurface;
    if (!xRange || !yRange || [xRange,yRange].some(([a,b])=>!Number.isFinite(b-a) || b<=a) ||
        (steps!==undefined && (!Number.isInteger(steps) || steps<1 || steps>128))) return;
    const [lo,hi]=variable==='x'?xRange:yRange;
    if (hi<=0) return;
    const visibleX=variable==='x'?[Math.max(0,lo),hi]:xRange;
    const visibleY=variable==='y'?[Math.max(0,lo),hi]:yRange;
    const corners=visibleX.flatMap(x=>visibleY.flatMap(y=>[Math.sqrt(Math.max(0,lo)),Math.sqrt(hi)].map(z=>[x,y,z])));
    const axisSize=xRange[0]<=0 && yRange[0]<=0 ? Math.min(xRange[1],yRange[1],Math.sqrt(hi)) : 0;
    if(axisSize>0)corners.push([0,0,0],[axisSize,0,0],[0,axisSize,0],[0,0,axisSize]);
    return `MathViz.clear('#sim');const svg=document.querySelector('#sim'),box=svg.getBoundingClientRect();
      const w=Math.max(1,box.width),h=Math.max(1,box.height);svg.setAttribute('viewBox','0 0 '+w+' '+h);
      const cam=MathViz.fitCamera3D(${JSON.stringify(corners)},{mode:'orthographic',width:w,height:h,padding:30,yaw:.38+.4*t,pitch:.48});
      MathViz.drawSurface3D(svg,cam,(x,y)=>Math.sqrt(${variable}),${JSON.stringify({xRange,yRange,steps})});
      ${axisSize>0?`MathViz.drawAxes3D(svg,cam,{size:${axisSize}});`:''}`;
  }
  if (engine === 'MathViz.drawPolyhedron' && source.solid) {
    const {vertices,faces,labels}=source.solid;
    return `MathViz.clear("#sim");const points=${JSON.stringify(vertices)};const frame=document.querySelector("#sim");const portrait=innerHeight>innerWidth && frame.matches("svg");const width=portrait?420:640,height=portrait?460:380;if(frame.matches("svg"))frame.setAttribute("viewBox","0 0 "+width+" "+height);const cam=MathViz.fitCamera3D(points,{width,height,padding:48,mode:"orthographic",yaw:.6+.32*t,pitch:.45});MathViz.drawPolyhedron("#sim",cam,points,${JSON.stringify(faces)},{vertexLabels:${JSON.stringify(labels)}});`;
  }
  if (engine === 'MathViz.drawMatrixGrid') return source.matrix ?
    `MathViz.drawMatrixGrid("#sim",{x:50,y:24,width:520,height:310},${JSON.stringify(source.matrix)},t);` : undefined;
  const coefficients = source.coefficients, interval = source.interval;
  if (!coefficients || !interval || interval[0] === interval[1]) return;
  const [lo,hi] = [Math.min(...interval),Math.max(...interval)];
  // Interval arithmetic on each subinterval encloses the entire polynomial, including interior extrema.
  let lowY = 0, highY = 0;
  for (let i = 0; i < 32; i++) {
    const a = lo+(hi-lo)*i/32, b = lo+(hi-lo)*(i+1)/32;
    let low = 0, high = 0;
    for (const c of [...coefficients].reverse()) {
      const products = [low*a,low*b,high*a,high*b];
      low = Math.min(...products)+c;
      high = Math.max(...products)+c;
    }
    lowY = Math.min(lowY,low);
    highY = Math.max(highY,high);
  }
  const padding = (highY-lowY || 1)*.12;
  if (!Number.isFinite(highY+padding) || !Number.isFinite(lowY-padding) || !Number.isFinite(hi-lo)) return;
  const step = (range:number) => {
    const unit = 10**Math.floor(Math.log10(range/5));
    return ([1,2,5,10].find(n=>n*unit >= range/5) ?? 10)*unit;
  };
  const axes = {xRange:[lo,hi],yRange:[lowY-padding,highY+padding],gridStepX:step(hi-lo),gridStepY:step(highY-lowY+2*padding)};
  const graph = `MathViz.clear("#sim");const ax=MathViz.createAxes2D("#sim",${JSON.stringify(axes)});const fn=x=>${JSON.stringify(coefficients)}.reduceRight((y,c)=>y*x+c,0);MathViz.plotFunction(ax,fn);`;
  if (engine === 'MathViz.createAxes2D') return graph;
  if (engine === 'MathViz.plotTangent' && source.point !== undefined && source.point >= lo && source.point <= hi)
    return graph+`MathViz.plotTangent(ax,fn,${source.point},{halfSpan:${(hi-lo)/6}});`;
  if (engine === 'MathViz.plotRiemannSum' && source.slices && Number.isInteger(source.slices) &&
      source.slices > 0 && source.slices <= 4096 && source.rule)
    return graph+`MathViz.plotRiemannSum(ax,fn,${JSON.stringify({a:interval[0],b:interval[1],n:source.slices,mode:source.rule})});`;
}

/** Recover a failed explanatory scene while keeping the selected math engine and the complete source excerpt. */
export function sourceMathScene(engine:string, title:string, excerpt:string, narration?:string): string | undefined {
  if(engine==='MathViz.renderTex')return sourceFormulaScene(title,excerpt,narration);
  const source = mathPlotSource(excerpt), draw = mathRescueDrawing(engine,source);
  if (!draw) return;
  const escape = (s:string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  if (engine==='MathViz.drawSurface3D' && source?.rootSurface) {
    const {variable,xRange,yRange}=source.rootSurface;
    return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>
    main.h5-stage.surface-lesson{height:100vh;display:grid!important;grid-template-rows:auto minmax(0,1fr) auto;align-items:stretch!important;padding:5vh 6vw 12vh;gap:2vh;box-sizing:border-box}
    .surface-lesson h1,.surface-lesson p{margin:0}.surface-lesson svg{display:block;width:100%;height:100%;min-height:0}.surface-lesson p{font-size:clamp(18px,2.6vw,28px);text-align:center}
    </style></head><body><main class="h5-stage surface-lesson"><h1>${escape(title)}</h1><svg id="sim" role="img" aria-label="${escape(title)}"></svg>
    <p>z = √${variable} · x ∈ [${xRange!.join('; ')}] · y ∈ [${yRange!.join('; ')}]</p></main>
    <script>window.__seek=function(p){const t=Math.max(0,Math.min(1,p));${draw}};window.__seek(0);</script></body></html>`;
  }
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><style>
  .equation-lesson {box-sizing:border-box;display:flex;flex-direction:column;height:100vh;padding:3vh 4vw 12vh;gap:2vh;color:var(--h5-text,currentColor)}
  .equation-lesson h1 {font-size:clamp(20px,3.2vw,32px);line-height:1.16;margin:0}
  .math-layout {display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);align-items:center;flex:1;min-height:0;gap:3vw}
  .math-layout svg {width:100%;height:auto;display:block}.math-layout p {line-height:1.5;font-size:clamp(16px,2vw,24px);white-space:pre-line;overflow-wrap:anywhere;margin:0}
  .math-layout svg .mathviz-axes-2d text {font-size:15px}
  @media(max-aspect-ratio:1/1){main.equation-lesson {display:flex;justify-content:flex-start;align-items:stretch;height:100vh;padding:6vh 4vw 14vh}.math-layout svg .mathviz-axes-2d text {font-size:19px}.math-layout{display:flex;flex-direction:column;justify-content:space-evenly;align-items:stretch}.math-layout p{font-size:clamp(17px,4vw,23px)}}
  @media(max-aspect-ratio:1/1){
    body main.h5-stage.equation-solid{justify-content:flex-start!important;padding-top:5vh!important}
    main.equation-solid .h5-body.math-layout{flex:1 1 auto!important;justify-content:space-evenly!important}
    main.equation-solid .math-layout svg{width:100%!important;height:clamp(300px,49vh,540px)!important;flex:0 1 auto!important;min-height:0!important}
  }
  </style></head><body><main class="h5-stage equation-lesson${engine==='MathViz.drawPolyhedron'?' equation-solid':''}"><header class="h5-hdr"><h1 class="h5-title">${escape(title)}</h1></header>
  <div class="h5-body math-layout"><svg id="sim" viewBox="0 0 640 380" role="img" aria-label="${escape(title)}"></svg><p>${escape(excerpt)}</p></div></main>
  <script>window.__seek=function(p){const t=Math.max(0,Math.min(1,Number(p)||0));${draw}
  const model=document.getElementById("sim");
  const steps=model.querySelectorAll(".mathviz-riemann rect,.mathviz-tangent line");
  steps.forEach((el,i)=>el.style.opacity=t>=(i+1)/(steps.length+1)?"1":".3");
  };window.__seek(1);</script></body></html>`;
}
