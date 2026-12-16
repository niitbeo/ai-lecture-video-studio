import path from 'node:path';
import { chromium } from 'playwright-core';
import { expect, it } from 'vitest';
import { sankeySource } from '@/core/sankey-source';

it('reads transfers from the cited table including zero values and repeated pairs', () => {
  const header = 'Đích | Đơn vị | Giá trị | Nguồn\n';
  const source = header+'B | kg | 0 | A\nB | kg | 0,2 | A\nC | kg | 0,6 | A';
  expect(sankeySource(header+'B | kg | 5 | A', source)).toEqual([
    {from:'A',to:'B',value:0,unit:'kg'}, {from:'A',to:'B',value:.2,unit:'kg'},
  ]);
  for (const bad of [source+'\n'+source, source.replace('0,2','-1'),source.replace('0,2','')])
    expect(sankeySource(bad)).toBeUndefined();
});

it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('preserves transfer width at both ends, zeros and parallel edges at either aspect ratio', async () => {
  const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ||
    (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined)});
  try {
    const page = await browser.newPage();
    await page.setContent('<div id="diagram" style="width:92vw;height:75vh"></div>');
    await page.addScriptTag({path:path.resolve('public/vendor/finance-viz.js')});
    const errors = await page.evaluate(() => {
      type Controller = {setProgress:(t:number)=>void;total:number};
      const win = window as unknown as {FinanceViz:{sankey:(id:string,options:object)=>Controller};flow:Controller};
      const draw = (opts:object)=>win.FinanceViz.sankey('#diagram',opts);
      const row = {from:'A',to:'B',value:.2};
      const bad = [{}, {flows:[]}, ...[-1,NaN,null,'',Infinity].map(value=>({flows:[{...row,value}]})),
        {flows:[row,{to:'D',value:1}]},{flows:[{from:'A',value:1}]},
        {flows:[{...row,unit:'kg'},row]},{flows:[{...row,unit:'kg'},{...row,unit:'m'}]}];
      const errors = bad.map(opts=>{try {draw(opts);return '';}catch(e){return String(e);}});
      draw({flows:[{...row,value:0}]});
      const zero=document.querySelector('svg')!;
      const emptyShare = {label:zero.textContent,paths:zero.querySelectorAll('path').length};
      win.flow=draw({unit:'kg',edges:[{source:'A',target:'B',value:0},{source:'A',target:'C',value:'0,2'},
        {source:'D',target:'C',value:.3},{source:'D',target:'C',value:.3}]});
      return {errors,emptyShare,total:win.flow.total};
    });
    expect(errors.errors.every(s=>s.includes('FinanceViz.sankey'))).toBe(true);
    expect(errors.emptyShare.paths).toBe(0);
    expect(errors.emptyShare.label).toContain('chưa xác định tỷ trọng');
    expect(errors.total).toBeCloseTo(.8);
    for (const [width,height] of [[960,540],[390,693],[960,540]]) {
      await page.setViewportSize({width,height});
      const layout = await page.evaluate(()=>{
        const flow=(window as unknown as {flow:{setProgress:(t:number)=>void}}).flow;
        flow.setProgress(0);
        const svg = document.querySelector('svg')!;
        const groups = Array.from(svg.querySelectorAll('g[data-flow-value]'));
        const bands = groups.map(group=>{
          const path = group.querySelector('path');
          if(!path) return [0,0];
          const coord = path.getAttribute('d')!.match(/[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/gi)!.map(Number);
          return [coord[15]-coord[1],coord[9]-coord[7]];
        });
        const dot=svg.querySelector('circle')!;
        const positions=[0,.5,1,.5,0].map(t=>{flow.setProgress(t);return Number(dot.getAttribute('cx'));});
        return {portrait:svg.hasAttribute('data-studio-portrait-layout'),bands,positions,unit:svg.getAttribute('data-sankey-unit'),label:svg.textContent};
      });
      expect(layout.portrait).toBe(height>width);
      expect(layout.unit).toBe('kg');
      expect(layout.label).toContain('A → B · 0 kg');
      expect(layout.bands).toHaveLength(4);
      for(const end of [0,1]){
        const total=layout.bands.reduce((sum,b)=>sum+b[end],0);
        for(const [i,portion] of [0,.25,.375,.375].entries()) expect(layout.bands[i][end]/total).toBeCloseTo(portion,8);
      }
      const [start,mid,last,back,first]=layout.positions;
      expect(start).toBeLessThan(mid); expect(mid).toBeLessThan(last);
      expect(back).toBe(mid); expect(first).toBe(start);
    }
  } finally {await browser.close();}
},30000);
