import { it, expect } from 'vitest';
import { mathPlotSource, mathRescueDrawing, citedMathPlot } from '@/core/math-plot-source';
import { verifyH5InBrowser, closeBrowserH5Verifier } from './browser-h5-verifier';

const formula = 'f(x) = x² - 2x + 3. Trên [-1; 3], x0 = 1.';
const sum = 'f(x) = x - 1. Trên [0; 2], n = 4. Quy tắc đầu trái.';
const matrix = 'Ma trận A = [[0,1],[-1,0]].';

it('binds the fallback to a full literal formula, sampling rule, evaluation point or matrix', () => {
  expect(mathPlotSource(formula)).toMatchObject({coefficients:[3,-2,1],interval:[-1,3],point:1});
  expect(mathPlotSource('f(x) = 0,25x³ + 1.')).toMatchObject({coefficients:[1,0,0,.25]});
  expect(mathPlotSource(matrix)?.matrix).toEqual([[0,1],[-1,0]]);
  expect(citedMathPlot(formula,formula.replace('2x','3x'))).toEqual({conflict:true});
  for (const text of ['f(x) = x² / 2.', 'f(x) = sin(x).', 'f(x) = 3 5x.',matrix.replace(']].',']] + I.')])
    expect(mathPlotSource(text)).toBeUndefined();
  expect(mathRescueDrawing('MathViz.plotTangent',mathPlotSource(formula.replace('1.','1 + 2.')))).toBeUndefined();
  expect(mathRescueDrawing('MathViz.plotRiemannSum', mathPlotSource(sum.replace('đầu trái','không rõ')))).toBeUndefined();
  expect(mathRescueDrawing('MathViz.drawMatrixGrid',mathPlotSource(formula))).toBeUndefined();
});

it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('checks actual plotted functions, signed sums and transformed bases against the cited source', async () => {
  try {
    for (const [method,text,changes] of [
      ['plotTangent',formula,[['[3,-2,1]','[1,2,-1]'],['ax,fn,1,','ax,fn,0,']]],
      ['plotRiemannSum',sum,[['"left"','"right"'],['"n":4','"n":8']]],
      ['drawMatrixGrid',matrix,[['[[0,1],[-1,0]]','[[0,-1],[1,0]]'],[',t);',',0.5);']]],
    ] as const) {
      const expectedMath=mathPlotSource(text);
      const draw=mathRescueDrawing('MathViz.'+method,expectedMath)!;
      expect(draw).toBeTruthy();
      for(const [before,after] of [['',''],...changes]){
        const source = before ? draw.replace(before,after) : draw;
        if(before) expect(source).not.toBe(draw);
        const html='<!doctype html><html><body><main class="h5-stage"><h1>Đối chiếu mô hình</h1><div class="h5-body"><svg id="sim" viewBox="0 0 640 380" style="width:90vw;height:55vh"></svg></div></main><script>window.__seek=function(t){'+source+'};window.__seek(1);</script></body></html>';
        const r=await verifyH5InBrowser({html,expectedMath,requiredVendorMethod:'MathViz.'+method,forceRun:true,checkBothAspectRatios:true});
        expect(r.skipped).toBeFalsy();
        const proof=r.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport);
        expect(new Set(proof),JSON.stringify(r.issues)).toEqual(new Set(before?['16:9','9:16']:[]));
        if (!before) expect(r.issues.some(i=>['VENDOR_NOT_RENDERED','JS_RUNTIME_ERROR','VERIFIER_UNAVAILABLE'].includes(i.code)),JSON.stringify(r.issues)).toBe(false);
      }
    }
  } finally {await closeBrowserH5Verifier();}
},60000);

it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('fits the matrix origin and padded axes to the SVG viewport', async () => {
  const html = `<main class="h5-stage"><svg id="sim" viewBox="0 0 420 300"></svg></main>
    <script>window.__seek=function(t){
      MathViz.drawMatrixGrid('#sim',[[0,-1],[-1,0]],t);
      const arrow=document.querySelector('#sim line[stroke-width="3.2"]');
      if (+arrow.getAttribute('x1')!==210 || +arrow.getAttribute('y1')!==150) throw Error('Off-centre origin');
      const axes=MathViz.createAxes2D('#sim',{width:420,height:300,padding:40,xRange:[-1,3],yRange:[0,6]});
      if(axes.toX(-1)!==40 || axes.toX(3)!==380 || axes.toY(0)!==260 || axes.toY(6)!==40) throw Error('Clipped axes');
    };window.__seek(1);</script>`;
  try {
    const result=await verifyH5InBrowser({html,forceRun:true,checkBothAspectRatios:true});
    expect(result.skipped).toBeFalsy();
    expect(result.issues.filter(i=>['VERIFIER_UNAVAILABLE','JS_RUNTIME_ERROR'].includes(i.code))).toEqual([]);
  } finally {await closeBrowserH5Verifier();}
},30000);

it('selects the surface renderer for the cited square root and keeps its domain in recovery',async()=>{
  const {planTeachingDesign}=await import('@/core/teaching-design');
  const {sourceMathScene}=await import('@/core/math-plot-source');
  const sourceExcerpt='z = sqrt(y)\nx ∈ [-2;3]\ny ∈ [-4;4]\nChia mỗi chiều thành 8 khoảng bằng nhau.';
  const beat={id:'surface',title:'Miền xác định của mặt căn bậc hai',narration:'Quan sát độ cao theo tung độ.',sourceExcerpt,visualMode:'h5-scene' as const};
  expect(planTeachingDesign(beat,0,1,[]).engine).toBe('MathViz.drawSurface3D');
  expect(mathPlotSource(sourceExcerpt)?.rootSurface).toEqual({variable:'y',xRange:[-2,3],yRange:[-4,4],steps:8});
  expect(sourceMathScene('MathViz.drawSurface3D',beat.title,sourceExcerpt)).toContain('Math.sqrt(y)');
  expect(sourceMathScene('MathViz.drawSurface3D',beat.title,'z = sqrt(y)')).toBeUndefined();
  expect(sourceMathScene('MathViz.drawSurface3D',beat.title,sourceExcerpt.replace('8 khoảng','999 khoảng'))).toBeUndefined();
});
