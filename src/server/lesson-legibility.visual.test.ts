import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {expect, test} from 'vitest';
import type {GenerateH5Input} from './h5-generator';
import {compileLessonScene} from './lesson-scene';
import {measureArtwork, type ArtworkSize} from './artwork-size';

const box='Hình hộp chữ nhật có đáy 6 cm × 8 cm và chiều cao 24 cm. Tìm đường chéo đáy và đường chéo không gian.';
const hotel='Một đêm có 60 phòng khả dụng, bán 20 phòng, thu 24000000 đồng tiền phòng.';
const examples=[
  ['MathViz.drawPolyhedron','math-engine',box,'Góc vuông trong tam giác ACC′'],
  ['MathViz.drawPolyhedron','math-engine',box,'Kiểm tra đường chéo đáy'],
  ['MathViz.drawPolyhedron','math-engine',box,'Kiểm chứng trên hình hộp bằng ba cạnh vuông góc'],
  ['HospitalityViz.revparKpi','hospitality-viz',hotel,'Giá phòng bình quân ADR'],
];

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps projection and KPI labels legible when seeking and rotating',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const [openingEngine,plugin,lessonPrompt,title] of examples){
      const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
      const errors:string[]=[];
      page.on('pageerror',error=>errors.push(error.message));
      const scene=compileLessonScene(JSON.stringify({steps:['Dữ kiện','Cách tính','Đối chiếu']}),{
        openingEngine,lessonPrompt,beatIndex:2,beat:{title,narration:title},
      } as GenerateH5Input);
      const source=readFileSync('public/vendor/'+plugin+'.js','utf8').replaceAll('</script','<\\/script');
      await page.setContent(scene.replace('<head>',()=>'<head><script>'+source+'</script>'));
      for(const [width,height] of [[960,540],[540,960],[960,540]]){
        await page.setViewportSize({width,height});
        for(const phase of [.86,.25,.86]){
          await page.evaluate(async p=>{
            await document.fonts.ready;
            await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
            (window as unknown as {__seek(p:number):void}).__seek(p);
          },phase);
          const art=await page.evaluate<ArtworkSize>(measureArtwork);
          expect(art?.labelHeight,title+' '+width+' @ '+phase).toBeGreaterThanOrEqual(14);
          expect(art?.small).toBe(false);
          if(title.startsWith('Kiểm chứng')){
            expect(await page.locator('#model text').allTextContents()).toEqual(expect.arrayContaining(['A','B','C','C′','D′']));
            const endpoints=await page.locator('[data-diagonal]').evaluate(el=>{
              const seg=el as SVGLineElement;
              return [seg.x1,seg.y1,seg.x2,seg.y2].map(n=>n.baseVal.value);
            });
            const actual=await page.locator('#model line').nth(1).evaluate(el=>{
              const seg=el as SVGLineElement;
              return [seg.x1,seg.y1,seg.x2,seg.y2].map(n=>n.baseVal.value);
            });
            expect(endpoints.every((n,i)=>Math.abs(n-actual[i])<.06)).toBe(true);
          }
          if(title.startsWith('Kiểm tra')){
            expect(await page.locator('#model').getAttribute('aria-label')).toEqual(phase>.46?'Mặt cắt vuông tại B':null);
          }
        }
      }
      expect(errors).toEqual([]);
      await page.close();
    }
  }finally{await browser.close();}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps all bundle rods distinct through rotation and replay',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    const scene=compileLessonScene(JSON.stringify({steps:['Đếm bó','Đếm que rời','So sánh']}),{
      openingEngine:'MathViz.countingSticks',h5Mode:'opening-intro',stickTotals:[68,74],
      lessonPrompt:'An có 6 bó và 8 que rời. Bình có 7 bó và 4 que rời. Mỗi bó 10 que.',
      beat:{title:'Hai nhóm que',narration:'Hãy đếm que của từng bạn.'},
    } as GenerateH5Input);
    const source=readFileSync('public/vendor/math-engine.js','utf8').replaceAll('</script','<\\/script');
    await page.setContent(scene.replace('<head>',()=>'<head><script>'+source+'</script>'));
    for(const [width,height] of [[960,540],[540,960],[960,540]]){
      await page.setViewportSize({width,height});
      const counts=await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
        (window as unknown as {__seek(p:number):void}).__seek(.93);
        return [...document.querySelectorAll('[data-stick-total]')].map(el=>{
          const rods=[...el.querySelectorAll('span')].map(s=>s.getBoundingClientRect());
          const art=el.closest('.board-art')!.getBoundingClientRect();
          return rods.filter((r,i)=>r.width>2&&r.left>=art.left-1&&r.right<=art.right+1&&r.top>=art.top-1&&r.bottom<=art.bottom+1&&
            rods.every((o,j)=>i===j||o.left>=r.right+1||o.right<=r.left-1||o.top>=r.bottom||o.bottom<=r.top)).length;
        });
      });
      expect(counts,String(width)).toEqual([68,74]);
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('reserves the label on a crossing edge during replay',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    const scene=compileLessonScene(JSON.stringify({steps:['Mốc đầu','Mốc cuối'],layers:[
      [['text',300,185,'Ghi chép','ink',25],['text',300,290,'Đối chiếu','ink',25]],
      [['line',300,24,300,345,'accent',4]],
    ]}),{beat:{title:'Mốc thời gian',narration:'Ghi chép và đối chiếu.'}} as GenerateH5Input);
    await page.setContent(scene);
    for(const [width,height] of [[960,540],[540,960],[960,540]]){
      await page.setViewportSize({width,height});
      const covered=await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
        const seek=(window as unknown as {__seek(p:number):void}).__seek;
        seek(1);seek(.1);seek(.95);
        const rects=Array.from(document.querySelectorAll<SVGRectElement>('#reading-gap rect[fill=black]'));
        return rects.length===2&&[...document.querySelectorAll<SVGTextElement>('#drawing text')].every((text,i)=>{
          const t=text.getBBox(),r=rects[i].getBBox();
          return r.x<t.x&&r.y<t.y&&r.x+r.width>t.x+t.width&&r.y+r.height>t.y+t.height;
        });
      });
      expect(covered).toBe(true);
      expect(await page.locator('#drawing line').getAttribute('mask')).toBe('url(#reading-gap)');
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('removes the same number of tens, unpacks and pairs the originals in either direction',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    const scene=compileLessonScene(JSON.stringify({steps:['Cất','Tách','Ghép']}),{
      openingEngine:'MathViz.countingSticks',beatIndex:3,stickTotals:[53,47],
      lessonPrompt:'Lan có 5 bó que tính và 3 que rời. An có 4 bó và 7 que rời. Mỗi bó 10 que.',
      beat:{title:'Tách bó',narration:'Bỏ chung 4 bó. Tách bó còn lại rồi ghép cặp. Lan còn dư 6 que.'},
    } as GenerateH5Input);
    const source=readFileSync('public/vendor/math-engine.js','utf8').replaceAll('</script','<\\/script');
    await page.setContent(scene.replace('<head>',()=>'<head><script>'+source+'</script>'));
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      for(const phase of [.15,.6,.95,.15]){
        const result=await page.evaluate(p=>{
          (window as unknown as {__seek(p:number):void}).__seek(p);
          return [...document.querySelectorAll('[data-stick-total]')].map(el=>[
            [...el.querySelectorAll('span')].filter(s=>s.getBoundingClientRect().width>0).length,
            el.querySelectorAll('span.extra').length]);
        },phase);
        expect(result).toEqual(phase<.25?[[53,0],[47,0]]:[[13,phase>.7?6:0],[7,0]]);
      }
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('binds proportional timeline labels to actual tick positions on both axes',async()=>{
  const input={openingEngine:'EditorialViz.timeline',beatIndex:1,
    beat:{title:'Trục năm',narration:'Mốc năm 1910, 1915, 1925, 1950 trên trục năm theo tỷ lệ.'}} as GenerateH5Input;
  const compile=(years:number[])=>compileLessonScene(JSON.stringify({steps:['Đề nghị','Bắt đầu','Ghi lại'],
    options:{events:years.map((year,i)=>({year,title:'Sự kiện '+(i+1)}))}}),input);
  expect(()=>compile([])).toThrow(/mốc/);
  expect(()=>compile([1910,1918])).toThrow(/căn cứ/);
  expect(()=>compile([1910,1910])).toThrow(/trùng/);
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    const scene=compile([1910,1915,1925,1950]);
    const source=readFileSync('public/vendor/editorial-viz.js','utf8').replaceAll('</script','<\\/script');
    await page.setContent(scene.replace('<head>',()=>'<head><script>'+source+'</script>'));
    for(const [width,height] of [[960,540],[540,960],[960,540]]){
      await page.setViewportSize({width,height});
      const data=await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
        (window as unknown as {__seek(p:number):void}).__seek(.98);
        return [...document.querySelectorAll<HTMLElement>('.ev-tl-axis .ev-tl-dot')].map(el=>{
          const r=el.getBoundingClientRect();
          return {year:el.title,label:getComputedStyle(el,'::after').content,at:innerWidth>innerHeight?r.x:r.y};
        });
      });
      expect(data.map(x=>+x.year)).toEqual([1910,1915,1925,1950]);
      expect(data.every(x=>x.label.includes(x.year))).toBe(true);
      const [a,b,c,d]=data.map(x=>x.at);
      expect((d-a)/(b-a)).toBeCloseTo(8,1);
      expect((c-a)/(b-a)).toBeCloseTo(3,1);
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('anchors eight leader lines to the actual projected long-prism corners',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    const scene=compileLessonScene(JSON.stringify({steps:['Đáy ABCD','CC′ vuông góc đáy','AC vuông góc CC′']}),{
      openingEngine:'MathViz.drawPolyhedron',beatIndex:3,
      lessonPrompt:'Hình hộp chữ nhật có đáy 5 cm × 12 cm và chiều cao 84 cm. Tìm hai đường chéo.',
      beat:{title:'Chứng minh CC′ vuông góc với AC',narration:'Cạnh CC′ vuông góc đáy. Tam giác ACC′ vuông tại C.'},
    } as GenerateH5Input);
    const source=readFileSync('public/vendor/math-engine.js','utf8').replaceAll('</script','<\\/script');
    await page.setContent(scene.replace('<head>',()=>'<head><script>'+source+'</script>'));
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      for(const p of [.15,.95,.4]){
        const anchored=await page.evaluate(t=>{
          (window as unknown as {__seek(p:number):void}).__seek(t);
          const vertices=[...document.querySelectorAll<SVGCircleElement>('#model>circle')];
          return [...document.querySelectorAll<SVGPathElement>('#model [data-vertex]')].filter(el=>{
            const point=el.getPointAtLength(0);
            return vertices.some(v=>Math.hypot(point.x-v.cx.baseVal.value,point.y-v.cy.baseVal.value)<.2);
          }).map(el=>el.dataset.vertex);
        },p);
        expect(anchored.sort()).toEqual(['A','A′','B','B′','C','C′','D','D′']);
      }
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps live search results visible when focusing and rewinding',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    const input={lessonPrompt:'Tìm kiếm nhị phân. Mảng [1, 5, 8, 10, 16]. Tìm 8. Chỉ số từ 0, bao gồm cả hai đầu, làm tròn xuống.',
      groundingMode:'open-knowledge',openingEngine:'AlgoViz.binarySearch',disableInteractiveControls:true,
      beat:{title:'Tìm 8',narration:'Chỉ số giữa bằng 2.',diagramLabels:['Mốc đầu','Giữa','Dừng']}} as GenerateH5Input;
    const {plannedSceneData}=await import('./lesson-scene');
    const html=compileLessonScene(plannedSceneData(input)!,input);
    const src=readFileSync('public/vendor/algo-viz.js','utf8').replaceAll('</script','<\\/script');
    await page.setContent(html.replace('<head>',()=>'<head><script>'+src+'</script>'));
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      for(const p of [.15,.55,.95,.15]){
        await page.evaluate(t=>(window as unknown as {__seek(p:number):void}).__seek(t),p);
        expect(await page.locator('#model [data-keep-columns]+div').isVisible()).toBe(true);
        expect(await page.locator('#model [data-keep-columns]+div').innerText()).toContain('A[2] = 8');
        expect(await page.locator('#model #drawing').isVisible()).toBe(p>.38);
        expect(await page.locator('#model [data-keep-columns]').isVisible()).toBe(p<.38);
      }
    }
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1').each([1,3])('remounts a saved language timeline with %i examples after rotating the same player iframe',async count=>{
  const {applyThemeToH5Html}=await import('@/core/video-dsl');
  const openingEngine='LangViz.tenseTimeline';
  const example='Mai walked home yesterday.';
  const input={openingEngine,beatIndex:2,beat:{title:'Simple past',narration:example}} as GenerateH5Input;
  const tenses=[['Mai walked home yesterday.','walked'],['Mai did not walk home yesterday.','did not walk'],['Did Mai walk home yesterday?','Did']].map(([sentence,highlight],i)=>({
    sentence,highlight,label:['Affirmative','Negative','Question'][i],type:'point',start:.25,meaning:'Thời điểm trước hiện tại',
  }));
  const html=compileLessonScene(JSON.stringify({steps:['Quá khứ','Ví dụ','Đối chiếu'],options:{tenses:tenses.slice(0,count)}}),input);
  const frame=applyThemeToH5Html(html,undefined,{aspectRatio:'16:9',narration:example,mathVendorBaseUrl:'http://presentation.local/vendor',gsapUrl:'http://presentation.local/vendor/gsap.min.js'});
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}});
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.hostname==='presentation.local'&&url.pathname.startsWith('/vendor/'))await route.fulfill({path:'public'+url.pathname});
      else await route.abort();
    });
    await page.setContent(frame);
    for(const width of [960,540,960,540]){
      await page.setViewportSize({width,height:width===960?540:960});
      await page.evaluate(async()=>{
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        (window as unknown as {__seek(t:number):void}).__seek(.86);
      });
      expect(await page.locator('#model .lv-card:visible').count()).toBe(1);
      await page.evaluate(()=>document.fonts.ready);
      expect(await page.locator('#model .lv-card:visible').count()).toBe(1);
      if(count===1){
        expect(await page.locator('#model svg').getAttribute('viewBox')).toBe('0 0 '+(width===960?620:360)+' 204');
        expect(await page.locator('#model svg text').last().textContent()).toBe('walked');
      }
      await expect.poll(async()=>(await page.evaluate<ArtworkSize>(measureArtwork))?.small,{timeout:1200}).toBe(false);
    }
    expect(await page.locator('#model .lv-card').count()).toBe(1);
  }finally{await browser.close()}
},30000);
