import {expect,test} from 'vitest';
import {chromium} from 'playwright-core';
import {applyThemeToH5Html} from '@/core/video-dsl';
import {compileLessonScene} from './lesson-scene';
import type {GenerateH5Input} from './h5-generator';
import {measureArtwork,type ArtworkSize} from './artwork-size';

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('stages the calculation before the result and restores the unanswered operation on rewind',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({viewport:{width:540,height:960}});
    const scene=compileLessonScene(JSON.stringify({
      steps:['Số phần','Cộng hai nhóm','Đối chiếu'],
      layers:[
        [['text',300,42,'Số phần','ink',28]],
        [['line',90,135,510,135],['text',300,235,'15 + 28 = 43','ink',30]],
        [['text',300,345,'Tổng hai nhóm','ink',28]],
      ],
    }),{beat:{title:'Tính tổng',narration:'Đếm hai nhóm. Cộng hai số. Đối chiếu.'}} as GenerateH5Input);
    const html=applyThemeToH5Html(scene,undefined,{aspectRatio:'9:16'});
    await page.route('**/*',route=>route.abort());
    await page.setContent(html);
    await page.evaluate(()=>document.fonts.ready);
    for(const [width,height] of [[540,960],[960,540]]){
      await page.setViewportSize({width,height});
      for(const phase of [.15,.95,.15]){
        await page.evaluate(p=>(window as unknown as {__seek(p:number):void}).__seek(p),phase);
        const art=await page.evaluate<ArtworkSize>(measureArtwork);
        expect(art?.small).toBe(false);
        const frame=page.locator('[data-reading-frame]');
        expect(await frame.count()).toBe(1);
        expect(await frame.isVisible()).toBe(phase<.5);
        const solution=page.locator('#drawing [data-layer="1"]');
        expect(await solution.evaluate(el=>+getComputedStyle(el).opacity)).toBe(phase<.5?0:1);
        expect(await frame.textContent()).toBe('15 + 28 = ?');
      }
      // Seek through the transition in both directions. A faint answer
      // overlapping the question, or a gap between them, is a failure.
      const states=await page.evaluate(()=>{
        const next=document.querySelector('#drawing [data-layer="1"]')!;
        const hint=document.querySelector('[data-reading-frame]')!;
        const ramp=Array.from({length:101},(_,i)=>i/100);
        return [...ramp,...ramp.slice().reverse()].map(p=>{
          (window as unknown as {__seek(p:number):void}).__seek(p);
          const a=getComputedStyle(hint);
          return [a.display==='none'?0:Number(a.opacity),Number(getComputedStyle(next).opacity)];
        });
      });
      for(const state of states)expect([[1,0],[0,1]]).toContainEqual(state);
      expect(states.slice(101)).toEqual(states.slice(0,101).reverse());
    }
  }finally{await browser.close()}
});

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps a lone subject and a node leader with the layer that explains them',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage();
    await page.route('**/*',route=>route.abort());
    for(const layer of [
      [['text',160,156,'I'],['text',440,156,'am'],['text',160,227,'You'],['text',440,227,'are']],
      [['circle',270,144,8,'ink','ink'],['line',270,152,270,210,'accent',2],['text',270,237,'Nút chung']],
    ]){
      const scene=compileLessonScene(JSON.stringify({
        steps:['Nhận diện','Ghép cặp','Kết luận'],
        layers:[[['text',300,45,'Bắt đầu']],layer,[['text',300,351,'Kết luận']]],
      }),{beat:{title:'Minh họa',narration:'Bắt đầu. Ghép cặp. Kết luận.'}} as GenerateH5Input);
      for(const [width,height] of [[960,540],[540,960]]){
        await page.setViewportSize({width,height});
        await page.setContent(applyThemeToH5Html(scene,undefined,{aspectRatio:width>height?'16:9':'9:16'}));
        await page.evaluate(()=>document.fonts.ready);
        for(const p of [.05,.95,.05]){
          await page.evaluate(t=>(window as unknown as {__seek(p:number):void}).__seek(t),p);
          expect(await page.locator('[data-reading-frame] :is(line,text)').count()).toBe(0);
          const group=page.locator('#drawing [data-layer="1"]');
          expect(await group.locator('text').allTextContents()).toEqual(layer.filter(r=>r[0]==='text').map(r=>r[3]));
          expect(await group.evaluate(el=>Number(getComputedStyle(el).opacity))).toBe(p>.5?1:0);
        }
      }
    }
  }finally{await browser.close()}
},60000);
