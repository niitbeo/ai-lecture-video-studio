import path from 'node:path';
import { chromium } from 'playwright-core';
import { expect, it } from 'vitest';
import { namedSortAlgorithm, sortInputFromSource, sortModelExpectation } from '@/core/teaching-design';
import { closeBrowserH5Verifier, verifyH5InBrowser } from './browser-h5-verifier';

const visual = it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1');

it('reads only explicit, unambiguous sort inputs', () => {
  expect(namedSortAlgorithm('Sắp xếp chọn với mảng A')).toBe('selection');
  expect(namedSortAlgorithm('Bubble sort và merge sort')).toBeUndefined();
  expect(sortModelExpectation({title:'Bubble sort',narration:'Sắp xếp nổi bọt.',sourceExcerpt:'Sắp xếp chọn theo thứ tự tăng dần.'}))
    .toMatchObject({algorithm:'selection',conflictingAlgorithm:true,order:'asc'});
  expect(sortInputFromSource('Mảng ban đầu: [−3, 0, 4, 4]. Kết quả [0, 1].')).toEqual([-3,0,4,4]);
  expect(sortInputFromSource('Mảng ban đầu []')).toEqual([]);
  expect(sortInputFromSource('Mảng ban đầu [x, 1]')).toBeUndefined();
  expect(sortInputFromSource('Input array [1]. Input array [2].')).toBeUndefined();
});

visual('matches independent intermediate states and preserves every value through seek', async () => {
  const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ||
    (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined)});
  try {
    const page = await browser.newPage();
    await page.setContent('<main style="width:560px;height:320px"></main>');
    await page.addScriptTag({path:path.resolve('public/vendor/algo-viz.js')});
    const runs = await page.evaluate(() => {
      const viz = (window as unknown as {AlgoViz:{arraySort:(target:string, opts:object)=>{setProgress:(p:number)=>void}}}).AlgoViz;
      const values = () => Array.from(document.querySelectorAll('rect'), el=>Number(el.dataset.value));
      const labels = () => Array.from(document.querySelectorAll('svg text'), el=>el.textContent);
      return ['bubble','selection','insertion','quick','merge'].map(algorithm=>{
        const model = viz.arraySort('main',{algorithm,values:[3,1,2]});
        const changes = [values()];
        const events: string[] = [];
        for(let tick=0;tick<=64;tick++) {
          model.setProgress(tick/64);
          const a = values(), note = labels()[0]!;
          if (String(changes.at(-1)) !== String(a)) changes.push(a);
          if (events.at(-1) !== note) events.push(note);
        }
        model.setProgress(0); const reset = values();
        const descending = viz.arraySort('main',{algorithm,order:'desc',values:[-5,0,2,-5,1]});
        descending.setProgress(1);
        return {algorithm,changes,events,reset,desc:values()};
      });
    });
    for (const run of runs) {
      expect(run.reset).toEqual([3,1,2]);
      expect(run.desc).toEqual([2,1,0,-5,-5]);
      expect(run.changes).toEqual(run.algorithm === 'merge' ? [[3,1,2],[1,2,3]] : [[3,1,2],[1,3,2],[1,2,3]]);
      const comparisons = run.events.map(s=>s.split(' · ').at(-1)).filter(s=>s?.startsWith('So sánh'));
      const expected: Record<string,string[]> = {
        bubble:['3 và 1','3 và 2','1 và 2'], selection:['3 và 1','1 và 2','3 và 2'],
        insertion:['3 và 1','3 và 2','1 và 2'], quick:['3 và 2','1 và 2'], merge:['1 và 2','3 và 1','3 và 2'],
      };
      expect(comparisons).toEqual(expected[run.algorithm].map(pair=>'So sánh '+pair));
    }
  } finally {await browser.close();}
}, 30000);

visual('checks the mounted model against the named sort and initial data in the source', async () => {
  try {
    for(const [algorithm, values, order, valid] of [
      ['selection','-2,0,3,3','asc',true],['bubble','-2,0,3,3','asc',false],['selection','0,3,3','asc',false],['selection','-2,0,3,3','desc',false],
    ] as const) {
      const html = '<!doctype html><html><body><main class="h5-stage"><h1>Sắp xếp chọn</h1><div class="h5-body"><div id="sim" style="height:220px;width:90%"></div></div></main><script>const viz=AlgoViz.arraySort("#sim",{values:[' + values + '],order:"' + order + '",algorithm:"' + algorithm + '"});window.__seek=p=>viz.setProgress(p);</script></body></html>';
      const result = await verifyH5InBrowser({html,requiredVendorMethod:'AlgoViz.arraySort',expectedSort:{input:[-2,0,3,3],algorithm:'selection',order:'asc'},forceRun:true,checkBothAspectRatios:true});
      expect(result.skipped).toBeFalsy();
      expect(result.issues.filter(i=>i.code==='VERIFIER_UNAVAILABLE' || i.code==='JS_RUNTIME_ERROR' || i.code==='VENDOR_NOT_RENDERED')).toEqual([]);
      const failures = result.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR');
      if(valid) expect(failures).toEqual([]);
      else expect(new Set(failures.map(i=>i.viewport))).toEqual(new Set(['16:9','9:16']));
    }
  } finally {await closeBrowserH5Verifier();}
},30000);

visual('keeps empty and long arrays intact, separates zero from signed bars, and rejects missing data', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH ||
    (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined)});
  try {
    const page = await browser.newPage();
    await page.setContent('<main style="width:90vw;height:85vh"></main>');
    await page.addScriptTag({path:path.resolve('public/vendor/algo-viz.js')});
    for (const viewport of [{width:390,height:693},{width:960,height:540}]) {
      await page.setViewportSize(viewport);
      const measurements = await page.evaluate(() => {
        const viz = (window as unknown as {AlgoViz:{arraySort:(target:string,opts:object)=>{setProgress:(p:number)=>void}}}).AlgoViz;
        const draw = (opts:object) => viz.arraySort('main',opts);
        draw({values:[-2,0,2,2]});
        const endpoint = Number(document.querySelector('line')!.getAttribute('y1'));
        const zeroY = Number(document.querySelector('circle[data-zero-index="1"]')!.getAttribute('cy'));
        const bars = Array.from(document.querySelectorAll('rect'), el=>({y:Number(el.getAttribute('y')),h:Number(el.getAttribute('height'))}));
        const long = Array.from({length:64},(_,i)=>63-i);
        draw({values:long}).setProgress(1);
        const final = Array.from(document.querySelectorAll('rect'),el=>Number(el.dataset.value));
        draw({values:[]}).setProgress(1);
        const empty = document.querySelector('main')!.textContent;
        const errors = [{},{values:[1,null]},{values:[Infinity]},{values:Array(65).fill(1)},{values:[2,1],algorithm:'unknown'}].map(opts=>{
          try {draw(opts);return false;} catch { return true; }
        });
        return {endpoint,zeroY,bars,final,empty,errors};
      });
      expect(measurements.bars[0].y).toBe(measurements.endpoint);
      expect(measurements.bars[0].h).toBeGreaterThan(0);
      expect(measurements.bars[1].h).toBe(0);
      expect(measurements.zeroY).toBe(measurements.endpoint);
      expect(measurements.bars[2].y+measurements.bars[2].h).toBeCloseTo(measurements.endpoint,8);
      expect(measurements.bars[0].h).toBe(measurements.bars[2].h);
      expect(measurements.final).toEqual(Array.from({length:64},(_,i)=>i));
      expect(measurements.empty).toContain('Mảng rỗng []');
      expect(measurements.errors).toEqual(Array(5).fill(true));
    }
  } finally {await browser.close();}
},30000);
