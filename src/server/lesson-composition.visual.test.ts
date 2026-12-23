import {expect, test} from 'vitest';
import {chromium} from 'playwright-core';
import {teachingComposition} from './lesson-composition';
import {fitGeneratedLabels,visibleSvgLabels} from './lesson-labels';

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps collinear vector lengths proportional and does not claim equilibrium for a residual',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({offline:true});
    await page.setContent('<div id="forces" style="height:75vh"></div>');
    await page.addScriptTag({path:'public/vendor/physics-viz.js'});
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      const result=await page.evaluate(()=>{
        const {PhysicsViz}=window as unknown as {PhysicsViz:{vectorDiagram:(el:Element,args:object)=>{setProgress:(n:number)=>void}}};
        const el=document.querySelector('#forces')!;
        const draw=(ys:number[])=>PhysicsViz.vectorDiagram(el,{vectors:ys.map(fy=>({fx:0,fy,label:fy+' kN'}))});
        const view=draw([3,12,-15]);
        view.setProgress(1);
        const paths=[...el.querySelectorAll<SVGPathElement>('[data-vector-term] path')];
        const heights=paths.map(p=>p.getBBox().height);
        const columns=new Set(paths.map(p=>p.getBBox().x)).size;
        view.setProgress(0);
        const hidden=getComputedStyle(el.querySelector('[data-vector-sum]')!).opacity;
        draw([3,12,-14.5]).setProgress(1);
        const residual=el.textContent;
        const lines=[...el.querySelectorAll<SVGLineElement>('line[marker-end]')].map(p=>p.getBBox().height);
        return {heights,columns,hidden,residual,lines};
      });
      expect(result.columns).toBe(3);
      expect(result.heights[0]/result.heights[2]).toBeCloseTo(.2);
      expect(result.heights[1]/result.heights[2]).toBeCloseTo(.8);
      expect(result.hidden).toBe('0');
      expect(result.residual).not.toMatch(/bằng 0|Σy = 0/);
      expect(result.lines[0]/result.lines[1]).toBeCloseTo(.25);
    }
  } finally {await browser.close()}
},60000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('uses one scale for solved vertical forces, keeping unknowns in the free body view',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    await page.setContent(fitGeneratedLabels('<!doctype html><html><body><main class="h5-stage"><h1 class="h5-title">Cân bằng lực đứng</h1><div class="h5-body" style="height:60vh"></div></main></body></html>'));
    await page.addScriptTag({path:'public/vendor/civil-viz.js'});
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      const data=await page.evaluate(()=>{
        const {CivilViz}=window as unknown as {CivilViz:{pointLoadBeam:(el:Element,args:object)=>{setProgress:(n:number)=>void}}};
        const el=document.querySelector('.h5-body')!;
        const args={load:20,length:8,at:2};
        CivilViz.pointLoadBeam(el,{...args,view:'freeBody'}).setProgress(1);
        const free=el.textContent;
        const view=CivilViz.pointLoadBeam(el,args);
        view.setProgress(1);
        const lengths=Array.from(el.querySelectorAll<SVGPathElement>('path'),p=>p.getBBox().height);
        const solved=el.textContent;
        view.setProgress(0);
        const initial=getComputedStyle(el.querySelector('[data-equilibrium]')!).opacity;
        view.setProgress(1);
        return {free,lengths,solved,initial};
      });
      expect(data.free).toContain('V_A');
      expect(data.free).not.toContain('15 kN');
      expect(data.lengths).toEqual([220,165,55]);
      expect(data.solved).toContain('15 kN');
      expect(data.initial).toBe('0');
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps KaTeX semantic operands identical to the reference after fitting scripts', async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    await page.setContent(fitGeneratedLabels('<!doctype html><html><body><div class="h5-body"><div id="formula"></div></div></body></html>'));
    await page.addStyleTag({path:'public/vendor/katex/katex.min.css'});
    for(const path of ['public/vendor/katex/katex.min.js','public/vendor/math-engine.js'])
      await page.addScriptTag({path});
    for(const size of [16,20,28,32]){
      await page.evaluate(px=>{
        const el=document.querySelector<HTMLElement>('#formula')!;
        el.style.fontSize=px+'px';
        const {MathViz}=window as unknown as {MathViz:{renderTex:(target:HTMLElement,tex:string)=>void}};
        MathViz.renderTex(el,'AC^2 = AB^2 + BC^2 = 3^2 + 4^2');
      },size);
      await page.waitForTimeout(220);
      const result=await page.evaluate(()=>{
        const actual=document.querySelector<HTMLElement>('#formula')!;
        const reference=document.createElement('span');
        const {katex}=window as unknown as {katex:{render:(tex:string,target:HTMLElement)=>void}};
        katex.render(actual.dataset.alvLatex!,reference);
        const selector='math semantics > :first-child';
        return [actual.querySelector(selector)!.isEqualNode(reference.querySelector(selector)),
          actual.querySelector('.katex-html')!.textContent===reference.querySelector('.katex-html')!.textContent];
      });
      expect(result).toEqual([true,true]);
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps the language rule below both tracks inside a split pane',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const {visibleHtmlLabels}=await import('./lesson-labels');
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    await page.setContent(fitGeneratedLabels(`<html><body>
      <style>#lesson{margin-top:52px;width:51vw;height:78vh;overflow:hidden;font-family:Arial}
        @media(orientation:portrait){#lesson{width:94vw}}</style>
      <div class="h5-body"><div id="lesson"></div></div></body></html>`));
    await page.addScriptTag({path:'public/vendor/lang-viz.js'});
    await page.evaluate(()=>{
      const subject={role:'S',text:'Lan'};
      const place={role:'O + time',text:'the museum yesterday'};
      (window as unknown as {LangViz:{legoSentence:(el:Element,opts:object)=>{setProgress:(t:number)=>void}}})
        .LangViz.legoSentence(document.querySelector('#lesson')!,{
          label:"Câu phủ định với didn't",formula:"S + didn't + V (nguyên mẫu)",
          blocks:[subject,{role:'V-ed',text:'visited'},place],
          afterBlocks:[subject,{role:'Quá khứ',text:"didn't"},{role:'V nguyên mẫu',text:'visit'},place],
          result:"Lan didn't visit the museum yesterday.",rule:'Giữ nguyên mẫu sau trợ động từ.'
        }).setProgress(1);
    });
    for(const [width,height] of [[960,540],[540,960],[960,540]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(350);
      const labels=await page.evaluate(visibleHtmlLabels);
      expect(labels.some(l=>l.text.includes('trợ động từ'))).toBe(true);
      expect(Math.min(...labels.map(l=>l.px))).toBeGreaterThanOrEqual(14);
      const root=await page.locator('#lesson').boundingBox();
      const rule=await page.locator('.lv-rule-bar').boundingBox();
      expect(rule!.y+rule!.height).toBeLessThanOrEqual(root!.y+root!.height);
    }
  }finally{await browser.close()}
},20000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('tracks layout independently of text and placement and fits an inset after redraw and rotation', async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    const shapes=Array.from({length:6},(_,i)=>'<rect x="'+i*80+'" y="40" width="76" height="64" fill="white"/><text x="'+(i*80+14)+'" y="80">'+i+'</text>').join('');
    const html=fitGeneratedLabels('<html><body><div class="h5-body"><div class="board-art"><svg viewBox="0 0 500 190" style="width:80vw">'+shapes+'</svg><svg id="inset" viewBox="0 0 500 120" width="230"><text x="20" y="60" font-size="9">Q</text></svg></div></div></body></html>');
    expect(fitGeneratedLabels(html)).toEqual(html);
    await page.setContent(html);
    const read=async()=>{
      await page.waitForTimeout(120);
      const labels=await page.evaluate(visibleSvgLabels);
      expect(labels).toHaveLength(7);
      expect(Math.min(...labels.map(l=>l.px))).toBeGreaterThanOrEqual(14);
      expect(await page.evaluate(teachingComposition)).toBe('cells:row:6');
    };
    await read();
    await page.setViewportSize({width:540,height:960});
    await page.evaluate(()=>{
      document.querySelector<HTMLElement>('.board-art')!.style.marginLeft='42px';
      document.querySelector('#inset')!.innerHTML='<text x="20" y="60" font-size="6">km/h</text>';
    });
    await read();
    await page.setViewportSize({width:960,height:540});
    await read();
    await page.locator('.board-art rect').evaluateAll(rects=>rects.slice(0,3).forEach(r=>r.setAttribute('y','114')));
    expect(await page.evaluate(teachingComposition)).toBeUndefined();
  } finally {await browser.close()}
},20000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('fits direct HTML, mixed content, MathML and mounted text through responsive zoom',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const {visibleHtmlLabels}=await import('./lesson-labels');
    const page=await browser.newPage({offline:true});
    const html=fitGeneratedLabels('<html><body><style>.h5-body{zoom:.8;font-size:13px}@media(orientation:portrait){.h5-body{zoom:1;font-size:19px}}</style><div class="h5-body"> <section>Chữ <b>đậm</b></section><math><msup><mi>x</mi><mn>2</mn></msup></math><div id="plugin"></div></div></body></html>');
    await page.setContent(html);
    for(const [width,height] of [[960,540],[540,960],[960,540]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.querySelector('#plugin')!.innerHTML='<span style="font-size:10px">Đơn vị</span>');
      await page.waitForTimeout(180);
      const labels=await page.evaluate(visibleHtmlLabels);
      expect(labels.map(l=>l.text)).toEqual(['Chữ','đậm','x','2','Đơn vị']);
      expect(Math.min(...labels.map(l=>l.px))).toBeGreaterThanOrEqual(14);
      if(width<height)expect(labels[0].px).toBe(19);
    }
  }finally{await browser.close()}
},20000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('measures painted HTML, ignores prose, and catches a base substituted for a space diagonal',async()=>{
  const {measureArtwork}=await import('./artwork-size');
  const {inspectTeachingEvidence}=await import('./teaching-evidence');
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      const host='<div class="h5-body"><div id="sim" style="width:90vw;height:60vh">';
      await page.setContent(host+'<p>Hướng dẫn</p><div hidden><b style="background:red">Ẩn</b></div></div></div>');
      expect(await page.evaluate(measureArtwork)).toBeUndefined();
      await page.setContent(host+'<div data-keep-columns style="display:flex;width:240px;overflow:hidden">'+
        Array.from({length:6},(_,i)=>'<div style="background:teal;flex:none;width:45px;height:90px">['+i+'] '+i+'</div>').join('')+'</div></div></div>');
      const art=await page.evaluate<{width:number,height:number}>(measureArtwork);
      expect(art.width*width).toBeCloseTo(240);
      expect(art.height*height).toBeCloseTo(90);
      expect(await page.evaluate(teachingComposition)).toBe('cells:row:6');
      await page.setContent(host+'<svg><text y="20">A</text><text y="40">B</text><text y="60">C</text><text y="80" opacity="0">C′</text></svg></div></div>');
      expect((await page.evaluate(inspectTeachingEvidence,'Kiểm tra trên hình hộp bằng ba cạnh vuông góc')).join()).toContain('đáy ABC');
      expect(await page.evaluate(inspectTeachingEvidence,'Kiểm tra đường chéo đáy')).toEqual([]);
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('compares the main drawing across renderers and distinguishes a different operation',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    const read=async(drawing:string)=>{
      await page.setContent('<main class="h5-body"><svg viewBox="0 0 480 310" style="height:52vh;width:88vw">'+drawing+'</svg></main>');
      return page.evaluate(teachingComposition);
    };
    const circuit=(branches:number)=>'<text x="16" y="75">9 V</text><path d="M55 120V35H415M55 145V270H415" stroke="black" fill="none"/>'+
      Array.from({length:branches},(_,i)=>'<g transform="translate('+(400-i*160)+' 0)"><path d="M0 35V100M0 170V270" stroke="black"/><rect x="-12" y="100" width="24" height="70"/><text x="18" y="140">5 Ω</text></g>').join('');
    const flowers=(parent:string)=>[125,365].map(x=>'<g transform="translate('+x+' 55)"><circle r="20"/><circle cx="23" r="13"/><circle cx="-23" r="13"/><text y="47">'+parent+'</text></g>').join('')+'<text x="140" y="260">F1 hoa trắng (aa)</text>';
    const beam='<rect x="25" y="130" width="415" height="16"/><text x="50" y="42">Dầm AB</text>';
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      const points=Array.from({length:6},(_,i)=>{
        const x=40+70*i,y=205-27*i;
        return '<line x1="'+x+'" y1="240" x2="'+x+'" y2="'+y+'" stroke="black"/>'+
          '<circle cx="'+x+'" cy="'+y+'" r="6"/><text x="'+x+'" y="275">'+i+'</text><text x="'+x+'" y="'+(y-20)+'">'+(2*i+5)+'</text>';
      }).join('');
      expect(await read('<text y="303">Chỉ số</text>'+points)).toBe('indexed:stem-plot');
      for(const n of [1,2])expect(await read(circuit(n))).toBe('circuit:loop:'+n);
      expect(await read(circuit(2).replaceAll('width="24" height="70"','width="70" height="24"'))).toBe('circuit:loop:2:horizontal:2');
      expect(await read('<text x="12" y="60">9 V, 5 Ω</text>')).toBeUndefined();
      for(const label of ['Hoa tím (Aa)','P: A | a'])expect(await read(flowers(label))).toBe('branch:parent-pair');
      const balance='<rect x="35" y="100" width="250" height="35"/><rect x="285" y="100" width="160" height="35"/><rect x="35" y="154" width="410" height="35"/>';
      for(const name of ['Ay + By = 18 kN','Phản lực 8 kN'])
        expect(await read(balance+'<text x="88" y="67">'+name+'</text>')).toBe('beam:proportional-balance');
      for(const label of ['Gối A, tải 6 kN','Ay + By = 6 kN'])expect(await read(beam+'<text y="90">'+label+'</text>')).toBe('beam:loads');
      expect(await read(beam+'<text y="90">12 kN·m</text>')).toBe('beam:moment');
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('separates a projected triangle from a full comparison of the same path only at the correct scale',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      const view=async (length:number)=>{
        await page.setContent(`<div class="h5-body"><svg width="500" height="360">
          <text x="8" y="200">A</text><text x="126" y="42">C</text><text x="330" y="200">C′</text>
          <text x="10" y="110">15 cm</text><text x="288" y="110">20 cm</text>
          <g stroke="black"><line x1="20" y1="200" x2="128" y2="56"/>
          <line x1="128" y1="56" x2="320" y2="200"/><line x1="20" y1="200" x2="320" y2="200"/>
          ${length?'<line x1="20" y1="300" x2="200" y2="300"/><line x1="200" y1="300" x2="'+(200+length)+'" y2="300"/>':''}
          </g></svg></div>`);
        return page.evaluate(teachingComposition);
      };
      const triangle=await view(0);
      expect(triangle).toBe('plane:A/C/C′:15cm/20cm');
      expect(await view(225)).toBe(triangle);
      const unrolled=await view(240);
      expect(unrolled).toBe(triangle+':path-comparison');
      expect(await view(240)).toBe(unrolled);
    }
  }finally{await browser.close()}
},60000);
