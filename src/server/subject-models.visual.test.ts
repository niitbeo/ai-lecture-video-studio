import {chromium} from 'playwright-core';
import {it,expect} from 'vitest';
import {applyThemeToH5Html} from '@/core/video-dsl';
import {SPECIALIZED_DOMAIN_RECIPE_CATALOG} from './h5-generator';

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('teaches the actual SketchViz dimension handle, not a detached SVG node',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({offline:true});
    await page.addScriptTag({path:'public/vendor/sketch-engine.js'});
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      await page.setContent('<svg viewBox="0 0 500 300"></svg>');
      const result=await page.evaluate(()=>{
        const svg=document.querySelector('svg')!;
        const lib=(window as unknown as {SketchViz:{drawDimensionLine(el:SVGSVGElement,options:object):
          {group:SVGGElement,setProgress:(p:number)=>void}}}).SketchViz;
        const dim=lib.drawDimensionLine(svg,{x1:80,y1:180,x2:420,y2:180,label:'8 cm'});
        for (const t of [0,1,0,1]) dim.setProgress(t);
        return [dim instanceof Node,dim.group.parentNode===svg,dim.group.getBBox().width>330,
          dim.group.textContent?.includes('8 cm'),svg.querySelectorAll('.sketch-dimension').length];
      });
      expect(result).toEqual([false,true,true,true,1]);
    }
    expect(SPECIALIZED_DOMAIN_RECIPE_CATALOG['SketchViz.drawDimensionLine']).toContain('dim.group');
  } finally { await browser.close(); }
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('computes independently checkable models and restores their state on seek',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({offline:true});
    for (const name of ['math-engine','physics-viz','civil-viz','biomed-viz','algo-viz','finance-viz']){
      await page.addScriptTag({path:'public/vendor/'+name+'.js'});
    }
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      const rows=await page.evaluate(()=>{
        const cases:[string,Record<string,unknown>][]=[
          ['PhysicsViz.parallelCircuit',{volts:24,r1:12,r2:4}],
          ['CivilViz.pointLoadBeam',{length:8,at:2,load:20}],
          ['BioMedViz.punnettSquare',{parents:['Bb','bb']}],
          ['AlgoViz.binarySearch',{values:[2,8,20,50,99],key:50}],
          ['MathViz.countingSticks',{total:68}],
          ['PhysicsViz.linearMotion',{x1:0,x2:9,v1:5,v2:2,duration:3,distanceUnit:'m',timeUnit:'s'}],
          ['FinanceViz.breakEven',{price:65,variable:35,fixed:300,quantity:9}],
        ];
        return cases.map(([id,args])=>{
          const [library,method]=id.split('.');
          const fn=(window as unknown as Record<string,Record<string,Function>>)[library][method];
          const host=document.createElement('div');
          host.style.cssText='width:100%;height:300px;display:flex;flex-direction:column;justify-content:center';
          document.body.replaceChildren(host);
          if (['BioMedViz.punnettSquare','PhysicsViz.linearMotion','AlgoViz.binarySearch','MathViz.countingSticks'].includes(id))
            host.style.flexDirection='row';
          const {setProgress,...result}=fn(host,args);
          if (id==='BioMedViz.punnettSquare' && host.children[0].getBoundingClientRect().width<300)
            throw new Error('Punnett square collapsed in a flex row');
          if (id==='PhysicsViz.linearMotion' && (host.querySelector('span')?.parentElement?.offsetWidth ?? 0)<host.clientWidth*.8)
            throw new Error('Motion track collapsed in a flex row');
          const seek=(p:number)=>{setProgress(p);return host.innerHTML};
          const start=seek(0),end=seek(1);
          seek(.4);
          const replay=seek(0)===start && seek(1)===end;
          if (id==='CivilViz.pointLoadBeam'){
            const arrows=Array.from(host.querySelectorAll<SVGPathElement>('[data-reaction] path'),p=>p.getBBox().height);
            if (arrows.length!==2 || Math.abs(arrows[0]/arrows[1]-3)>.01)
              throw new Error('Reaction lengths must represent the 15:5 force ratio');
            fn(host,{...args,view:'freeBody'}).setProgress(1);
            if(!['H_A','V_A','V_B'].every(name=>host.textContent?.includes(name)) || /15 kN|5 kN/.test(host.textContent||''))
              throw new Error('Free body view leaked the vertical reactions or missed a force');
          }
          let refused=false;
          try {fn(host,{})}catch{refused=true}
          return {result,replay,changed:start!==end,refused,overflow:host.scrollWidth>host.clientWidth+1};
        });
      });
      expect(rows.map(r=>r.result)).toMatchObject([
        {i1:2,i2:6,total:8,equivalent:3}, {left:15,right:5},
        {outcomes:['Bb','bb','Bb','bb']}, {found:3,steps:[{mid:2},{mid:3}]},
        {tens:6,units:8},{meetingTime:3},{threshold:10,profit:-30,margin:30},
      ]);
      for(const r of rows)expect(r).toMatchObject({changed:true,replay:true,refused:true,overflow:false});
    }
  }finally{await browser.close()}
},60000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('ignores a stale landscape chart bitmap when rotating the stage',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    const html=`<!DOCTYPE html><html><head></head><body data-stage-mode="fixed">
      <div class="h5-stage"><div class="h5-hdr"><h1 class="h5-title">So sánh</h1></div>
      <div class="h5-body"><div style="width:100%;height:290px;overflow:hidden" _echarts_instance_="test">
      <canvas width="940" height="275" style="min-width:940px"></canvas></div></div></div>
      <script>window.__seek=()=>{}</script></body></html>`;
    await page.setContent(applyThemeToH5Html(html,'cream-editorial',{aspectRatio:'16:9'}));
    for (const [width,height] of [[540,960],[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.postMessage({type:'studio-refit'},'*'));
      await page.waitForTimeout(350);
      const rect=await page.locator('[_echarts_instance_]').boundingBox();
      expect(rect!.width).toBeGreaterThan(width*.84);
      expect(Math.abs(rect!.x+rect!.width/2-width/2)).toBeLessThan(15);
    }
  }finally{await browser.close()}
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps the genotype table two-dimensional when the actual Studio layout stacks panels',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:540,height:960}});
    const html='<html><head></head><body data-stage-mode="fixed"><main class="h5-stage"><div class="h5-body"><div id="host" style="display:flex;justify-content:center;align-items:center;width:100%;height:260px"></div></div></main></body></html>';
    await page.setContent(applyThemeToH5Html(html,'cream-editorial',{aspectRatio:'9:16'}));
    await page.addScriptTag({path:'public/vendor/biomed-viz.js'});
    await page.addScriptTag({content:'BioMedViz.punnettSquare("#host",{parents:["Aa","Aa"]}).setProgress(1)'});
    for(const [width,height] of [[540,960],[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.postMessage({type:'studio-refit'},'*'));
      await page.waitForTimeout(450);
      const cells=await page.locator('#host > div > div').evaluateAll(nodes=>nodes.map(el=>{
        const r=el.getBoundingClientRect();
        return {x:Math.round(r.left),y:Math.round(r.top),label:el.textContent};
      }));
      expect(new Set(cells.map(c=>c.x)).size).toBe(3);
      expect(new Set(cells.map(c=>c.y)).size).toBe(3);
      expect(cells.map(c=>c.label)).toEqual(['×','A','a','A','AA','Aa','a','Aa','aa']);
    }
  }finally{await browser.close()}
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('renders the supplied chart samples including ECharts point objects, even after scrubbing',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({offline:true});
    await page.setContent('<div id="data" style="width:480px;height:320px"></div>');
    for (const file of ['echarts.min','echarts-viz']) await page.addScriptTag({path:'public/vendor/'+file+'.js'});
    const result=await page.evaluate(()=>{
      type Point={value:number;itemStyle:{color:string}};
      type Draw=(target:string,opts:object)=>{chart:{getOption():{series:Array<{data:Point[]}>}};setProgress(p:number):void;destroy():void};
      const {bar,line}=(window as unknown as {EChartsViz:{bar:Draw;line:Draw}}).EChartsViz;
      const values=[2,4,6], colors=['#123456','#006655','#775544'];
      const options={labels:['A','B','C'],series:[{data:values.map((value,i)=>({value,itemStyle:{color:colors[i]}}))}]};
      const samples=[bar,line].map(fn=>{
        const plot=fn('#data',options);
        for(const progress of [1,0,.3,1])plot.setProgress(progress);
        const data=plot.chart.getOption().series[0].data;
        plot.destroy();
        return data;
      });
      let rejected=false;
      try{ bar('#data',{labels:['A'],data:[{value:'invalid'}]}); }catch(e){rejected=e instanceof RangeError;}
      return {samples,rejected};
    });
    expect(result.rejected).toBe(true);
    for (const series of result.samples) expect(series.map(p=>p.value)).toEqual([2,4,6]);
    expect(result.samples[0].map(p=>p.itemStyle.color)).toEqual(['#123456','#006655','#775544']);
  } finally {await browser.close();}
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('retains a revealed label and aligned place values across refit and orientation switches', async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:540,height:960}});
    const html='<!doctype html><html><head></head><body><main class="h5-stage"><div class="h5-body">'+
      '<div id="grid" style="display:grid;grid-template-columns:1fr 1fr;width:100%">'+
      '<div>Chục</div><div>Đơn vị</div><div>4</div><div>7</div></div>'+
      '<div id="value" style="opacity:0;font-size:13px">Kết quả 47</div></div></main>'+
      '<script>window.__seek=p=>document.getElementById("value").style.opacity=p>.5?1:0</script></body></html>';
    await page.setContent(applyThemeToH5Html(html,'cream-editorial',{aspectRatio:'9:16'}));
    await page.waitForTimeout(450);
    for(const [width,height] of [[540,960],[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>{
        const win=window as unknown as {__seek:(p:number)=>void};
        win.__seek(.42);win.__seek(.86);window.postMessage({type:'studio-refit'},'*');
      });
      await page.waitForTimeout(350);
      const boxes=await page.locator('#grid > div').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().left));
      expect(boxes[1]).toBeGreaterThan(boxes[0]);
      expect(boxes.slice(2)).toEqual(boxes.slice(0,2));
      await expect(page.locator('#value').evaluate(el=>getComputedStyle(el).opacity)).resolves.toBe('1');
    }
  } finally {await browser.close();}
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('shrinks the intrinsic grid track of a chart and fits short lines of code on a phone',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    const raw=`<!doctype html><html><head><style>
      .grid{display:grid;grid-template-columns:1fr;width:100%}
      .chart{display:flex;flex-direction:column}
      .editor{width:100%;height:240px}
      </style></head><body><main class="h5-stage"><div class="h5-body">
      <div class="grid"><div class="chart"><div _echarts_instance_="probe" style="overflow:hidden">
      <canvas width="924" height="245"></canvas></div></div></div>
      <div class="editor"></div>
      </div></main><script>window.__seek=()=>{}</script></body></html>`;
    await page.setContent(applyThemeToH5Html(raw,'cream-editorial',{aspectRatio:'16:9'}));
    await page.addScriptTag({path:'public/vendor/algo-viz.js'});
    await page.addScriptTag({content:'AlgoViz.codeStepper(".editor",{lines:["        mid = (left + right) // 2"]})'});
    await page.setViewportSize({width:540,height:960});
    await page.evaluate(()=>window.postMessage({type:'studio-refit'},'*'));
    await page.waitForTimeout(600);
    const grid=await page.locator('.grid').evaluate(el=>[el.clientWidth,el.scrollWidth,el.getBoundingClientRect().width]);
    expect(grid[1]).toBeLessThanOrEqual(grid[0]+1);
    expect(grid[2]).toBeGreaterThan(440);
    expect(await page.locator('[data-av-line]').evaluate(el=>el.getBoundingClientRect().height/parseFloat(getComputedStyle(el).lineHeight))).toBeLessThan(1.2);
  }finally{await browser.close()}
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('uses elapsed years on both axes and keeps numeric TeX units distinct from prices',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({offline:true});
    await page.setContent('<!doctype html><div id="axis"></div><p>$80 - 20 = 60\\text{ km/h}$</p><p>Giá $100 và $120.</p>');
    for(const name of ['editorial-viz','katex/katex.min','math-engine'])
      await page.addScriptTag({path:'public/vendor/'+name+'.js'});
    await page.evaluate(()=>{
      const api=window as unknown as {
        MathViz:{autoRenderInlineMath:(el:HTMLElement)=>void};
        EditorialViz:{timeline:(el:string,options:object)=>{setProgress:(p:number)=>void}};
      };
      api.MathViz.autoRenderInlineMath(document.body);
      api.EditorialViz.timeline('#axis',{events:[1990,1992,1997].map(year=>({year,title:String(year)})),proportional:true}).setProgress(1);
    });
    expect(await page.locator('p .katex').count()).toBe(1);
    expect(await page.locator('p').last().textContent()).toBe('Giá $100 và $120.');
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      const [a,b,c]=await page.locator('.ev-tl-dot').evaluateAll(nodes=>nodes.map(n=>{
        const rect=n.getBoundingClientRect();
        return window.innerWidth>window.innerHeight?rect.x:rect.y;
      }));
      expect(c-a).toBeGreaterThan(50);
      expect((b-a)/(c-a)).toBeCloseTo(2/7,3);
    }
  } finally {await browser.close()}
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps a changing proof plot and its calculation between the heading and the footer',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    const html=`<!doctype html><html><head><style>
      html body .h5-stage[data-shell] .h5-body > :nth-child(1){grid-template-rows:auto!important;align-items:center!important}
    </style></head><body data-stage-mode="fixed"><main class="h5-stage" data-shell="hero-stat-spotlight">
    <header class="h5-hdr"><h1 class="h5-title">Đối chiếu các giá trị</h1></header>
    <div class="h5-body"><div class="st-hero-grid"><div class="st-hero-focus">Hai đại lượng</div>
    <div class="st-hero-proof"><div id="steps" style="background:#235;height:48px;flex-shrink:0">Phép tính</div>
    <div style="width:100%"><svg style="display:block;width:100%;height:auto" viewBox="0 0 440 275">
    <rect width="400" height="250" fill="#23a"/></svg></div></div></div>
    <div class="st-caption">Đơn vị tính</div></div></main></body></html>`;
    await page.setContent(applyThemeToH5Html(html,'cream-editorial',{aspectRatio:'16:9'}));
    await page.waitForTimeout(300);
    for(const height of [275,420,260]){
      const pos=await page.evaluate(h=>{
        const svg=document.querySelector('.st-hero-proof svg')!;
        svg.setAttribute('viewBox','0 0 440 '+h);
        const rect=(selector:string)=>document.querySelector(selector)!.getBoundingClientRect();
        return {top:rect('#steps').top-rect('.h5-title').bottom,
          height:svg.getBoundingClientRect().height,
          bottom:rect('.st-caption').top-svg.getBoundingClientRect().bottom};
      },height);
      expect(pos.top).toBeGreaterThanOrEqual(0);
      expect(pos.height).toBeGreaterThan(100);
      expect(pos.bottom).toBeGreaterThanOrEqual(-1);
    }
  }finally{await browser.close()}
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('separates recap aids from conclusions without reordering controls or earlier steps',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    const html=`<!doctype html><html><head></head><body data-lecture-shot="board rise return" data-director-version="2">
      <main class="h5-stage"><div class="h5-body">
        <div class="st-canvas"><div style="display:grid;grid-template-columns:1fr 1fr">
          <div><div>Modèle</div><div data-cue="conclusion">Résultat</div></div>
          <div id="art"><svg viewBox="0 0 300 100"><circle cx="50" cy="50" r="30"/></svg></div>
        </div><div class="st-caption">Légende</div></div>
        <div id="notes" class="st-canvas" style="display:flex;flex-direction:column">
          <div data-cue="sample">Exemple</div><div data-cue="rule"><span data-color-role="positive">Règle</span></div>
        </div>
      </div></main></body></html>`;
    await page.setContent(applyThemeToH5Html(html,'cream-editorial',{aspectRatio:'16:9'}));
    const layout=()=>page.evaluate(()=>[getComputedStyle(document.querySelector('#art')!).order,getComputedStyle(document.querySelector('#notes')!).display]);
    expect(await layout()).toEqual(['-1','grid']);
    await page.setViewportSize({width:540,height:960});
    expect(await layout()).toEqual(['-1','flex']);
    await page.setViewportSize({width:960,height:540});
    await page.evaluate(()=>document.querySelectorAll('.st-canvas > div:first-child').forEach(el=>el.append(document.createElement('button'))));
    expect(await layout()).toEqual(['0','flex']);
    await page.evaluate(()=>{document.querySelectorAll('button').forEach(b=>b.remove());document.body.dataset.lectureShot='board rise build'});
    expect(await layout()).toEqual(['0','flex']);
  } finally {await browser.close()}
},30000);
