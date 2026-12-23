import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { chromium } from 'playwright-core';
import { expect, it } from 'vitest';
import { h5NarrationTimingScript } from '@/core/h5-narration-timing';
import { canonicalLectureValue, lectureReviewContent } from '@/core/lecture-review';
import {compileLessonScene} from './lesson-scene';
import type {GenerateH5Input} from './h5-generator';
import { applyThemeToH5Html, createStarterReelProject } from '@/core/video-dsl';

const cue = (text:string, startMs:number, endMs:number) => ({text,startMs,endMs});
const anchors = [{phrase:'Giữ tải',progress:0.36},{phrase:'Giữ tải',edge:'end',progress:0.36}];

it('resolves whole unique phrases across cues, rejects ambiguity, and safely embeds narration', () => {
  const script = h5NarrationTimingScript([
    cue('Giữ tải. Giữ nguyên.',0,200),cue('Tăng tải.',200,650),cue('Dỡ tải. </ScRiPt>$&',650,1000),
  ],1000);
  expect(script.match(/<\/script>/ig)).toHaveLength(1);
  const window = runInNewContext(script.slice(script.indexOf('>')+1,-9) + ';window',{window:{}});
  const timing = window.LectureTiming;
  expect(timing.phraseWindow('giu')).toBeUndefined();
  expect(timing.phraseWindow('tả')).toBeUndefined();
  expect(timing.phraseWindow('tải')).toBeUndefined();
  expect(timing.phraseWindow('Tăng tải. Dỡ')).toEqual({start:.2,end:1});
  expect(timing.track(anchors)(.1)).toBe(.36);
  for (const invalid of [[{phrase:'tải',progress:.2}],null,[null],[{phrase:'Dỡ tải',progress:.7},{phrase:'Giữ tải',progress:.3}]]) {
    expect(timing.track(invalid)(.3)).toBe(.3);
  }
  expect(window.__H5_CONTRACT_ERRORS__).toHaveLength(4);
});

it('requires a new review for affected H5 and preserves prior review snapshots for other scenes', () => {
  const project = createStarterReelProject();
  const {revision,updatedAt,reviewedByTeacher,teacherReview,groundingReport,tokenHistory,lastTokenUsage,...content} = project;
  void [revision,updatedAt,reviewedByTeacher,teacherReview,groundingReport,tokenHistory,lastTokenUsage];
  expect(lectureReviewContent(project)).toBe(JSON.stringify(canonicalLectureValue(content)));
  project.beats[0] = {...project.beats[0],visualMode:'h5-scene',h5Html:'<script>AlgoViz.arraySort("#chart",{})</script>'};
  expect(lectureReviewContent(project)).toMatch(/^narration-timing-v1\n/);
});

it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('holds the real structural model at half load during its caption, including after rewind', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH ||
    (process.platform==='darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined)});
  try {
    const page = await browser.newPage();
    await page.setContent(h5NarrationTimingScript([cue('Tăng tải',0,200),cue('Giữ tải',200,600),cue('Tăng tiếp',600,1000)],1000) +
      '<div id="beam" style="width:400px;height:400px"></div>');
    await page.addScriptTag({path:path.resolve('public/vendor/physics-viz.js')});
    const results = await page.evaluate(steps => {
      const frame = window as unknown as {
        LectureTiming:{track:(steps:typeof anchors)=>(t:number)=>number};
        PhysicsViz:{beamStress:(id:string,opts:object)=>{setProgress:(t:number)=>void}};
      };
      const time = frame.LectureTiming.track(steps);
      const model = frame.PhysicsViz.beamStress('#beam',{span:4,loadKn:8});
      return [0,.21,.59,1,.4].map(t=>{
        model.setProgress(time(t));
        return Array.from(document.querySelectorAll('#beam text'),el=>el.textContent).find(s=>s?.startsWith('P ='));
      });
    },anchors);
    expect(results).toEqual(['P = 0 kN','P = 4 kN','P = 4 kN','P = 8 kN','P = 4 kN']);
  } finally {await browser.close();}
});

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('honours late phrases and isolated rail clocks after rewind',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const beat={title:'Đồng bộ',narration:'Mở đầu. Quan sát vị trí đầu tiên rồi dừng lại để kiểm tra cả chiều và độ lớn của các đại lượng được cho trong đề. Kết thúc.'};
    const html=compileLessonScene(JSON.stringify({steps:['Điểm đầu','Điểm cuối'],cues:['Mở đầu','Kết thúc'],
      layers:[[['circle',80,150,40]],[['circle',310,150,40]]]}),{beat} as GenerateH5Input);
    for(const [width,height] of [[960,540],[540,960]]){
      const page=await browser.newPage({viewport:{width,height}});
      await page.route('**/*',r=>path.basename(new URL(r.request().url()).pathname)==='algo-viz.js'?
        r.fulfill({path:path.resolve('public/vendor/algo-viz.js')}):r.abort());
      await page.setContent(applyThemeToH5Html(html.replace('</body>','<script>void AlgoViz.tactileRail;</script></body>'),undefined,{
        aspectRatio:width>height?'16:9':'9:16',narration:beat.narration,beatDurationMs:10000,mathVendorBaseUrl:'http://presentation.local/vendor'}));
      const opacity=await page.evaluate(() => [0,.7,1,.7].map(p=>{
        (window as unknown as {__seek:(t:number)=>void}).__seek(p);
        return ['[data-layer="1"]','[data-note="1"]'].map(sel=>Number((document.querySelector(sel) as HTMLElement).style.opacity));
      }));
      expect(opacity).toEqual([[0,0],[0,0],[1,1],[0,0]]);
      const state=await page.evaluate(()=>{
        const w=window as unknown as {AlgoViz:{tactileRail:(el:Element,opts:object)=>{setProgress:(t:number)=>void}};__SIM_PHASE_STARTS__?:number[]};
        const host=document.createElement('div');
        document.body.appendChild(host);
        const rail=w.AlgoViz.tactileRail(host,{keys:['4'],slots:3,steps:Array.from({length:6},(_,i)=>({badge:'STEP'+(i+1),tiles:[{key:'4'}]}))});
        const result=[.45,.55,.70,.55].map(p=>{rail.setProgress(p);return host.textContent?.match(/STEP\d/)?.[0]});
        const leaked='__SIM_PHASE_STARTS__' in window;
        w.__SIM_PHASE_STARTS__=[0,.1,.2,.3,.4,.5];
        rail.setProgress(.55);
        return {result,leaked,explicit:host.textContent?.match(/STEP\d/)?.[0]};
      });
      expect(state).toEqual({result:['STEP3','STEP4','STEP5','STEP4'],leaked:false,explicit:'STEP6'});
      await page.close();
    }
  }finally{await browser.close()}
},30000);
