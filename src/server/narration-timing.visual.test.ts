import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { chromium } from 'playwright-core';
import { expect, it } from 'vitest';
import { h5NarrationTimingScript } from '@/core/h5-narration-timing';
import { canonicalLectureValue, lectureReviewContent } from '@/core/lecture-review';
import { createStarterReelProject } from '@/core/video-dsl';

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
