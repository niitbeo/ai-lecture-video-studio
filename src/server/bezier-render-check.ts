import {splitVietnameseCaptions} from '@/core/video-dsl';
import type {Page} from 'playwright-core';
import {bezierValue,type BezierExercise} from '@/core/bezier-source';

export async function bezierRenderMatches(page: Page, exercise: BezierExercise) {
  if (exercise.issue) return false;
  for (const progress of [0, .25, .5, 1]) {
    const frame = await page.evaluate(async progress => {
      (window as unknown as {__seek?: (p:number)=>void}).__seek?.(progress);
      await new Promise<void>(r => requestAnimationFrame(()=>r()));
      const svg = document.querySelector('svg[data-vendor-viz="design-bezier"]');
      const slider = svg?.parentElement?.querySelector<HTMLInputElement>('input[type="range"]');
      if (slider) {
        slider.value = String(progress);
        slider.dispatchEvent(new Event('input',{bubbles:true}));
      }
      const label = svg?.parentElement?.querySelector('[data-bezier-result]');
      const match = label?.textContent?.match(/^t = ([.\de+-]+)\s*\|\s*B\(t\) [=≈] \(([-.\de+]+), ([-.\de+]+)\)$/i);
      const curve = svg?.querySelector<SVGPathElement>('[data-bezier-trace]');
      const pen = svg?.querySelector<SVGCircleElement>('[data-bezier-pen]');
      if (!svg || !match || !curve || !pen || !label?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) return null;
      const end = curve.getPointAtLength(curve.getTotalLength());
      const controls = [...svg.querySelectorAll<SVGGraphicsElement>('[data-bezier-control]')].map(el=>{
        const b=el.getBBox();
        return {point:el.getAttribute('data-bezier-control'),center:[b.x+b.width/2,b.y+b.height/2]};
      });
      return {controls,interactive:Boolean(slider),system:svg.getAttribute('data-bezier-system'),t:Number(match[1]),value:match.slice(2).map(Number),end:[end.x,end.y],pen:[pen.cx.baseVal.value,pen.cy.baseVal.value]};
    }, progress);
    if (!frame || frame.controls.length !== exercise.points.length || !Number.isFinite(frame.t) || frame.t < 0 || frame.t > 1) return false;
    if (frame.interactive && frame.t !== progress) return false;
    if (exercise.system && exercise.system !== frame.system) return false;
    if (frame.controls.some((el,i)=>el.point !== JSON.stringify(exercise.points[i]))) return false;
    const deltas = exercise.points.flatMap((pt,i) => [0,1].map(axis => ({
      source:(pt[axis]-exercise.points[0][axis]) * (axis===1 && frame.system==='cartesian' ? -1 : 1),
      pixels:frame.controls[i].center[axis]-frame.controls[0].center[axis],
    })));
    const longest = deltas.reduce((a,b)=> Math.abs(a.source)>=Math.abs(b.source)?a:b);
    const scale = longest.source ? longest.pixels / longest.source : 1;
    if (!(scale > 0) || deltas.some(d=>Math.abs(d.pixels-d.source*scale)>.16)) return false;
    const expected = bezierValue(exercise.points,frame.t);
    if (expected.some((v,k)=>Math.abs(v-frame.value[k]) > 1e-6*Math.max(1,Math.abs(v)))) return false;
    const drawn = bezierValue(frame.controls.map(el=>[el.center[0],el.center[1]]),frame.t);
    if ([frame.pen,frame.end].some(pair=>Math.hypot(pair[0]-drawn[0],pair[1]-drawn[1])>.2)) return false;
  }
  return true;
}

/** Keep an explicitly narrated parameter on screen through the coordinate that follows it. */
export async function checkBezierSpeech(page: Page, narration: string, duration: number) {
  const cues = splitVietnameseCaptions('bezier',narration,0,duration);
  const words = cues.map(cue=>cue.text.trim()).join(' ');
  const numeric = /(?:khi|tại|với)\s+(?:tham số(?:\s+t)?|t)\s*(?:bằng|=)\s*(một nửa|một phần tư|0[.,]\d+|[01])\s*[,，]\s*((?:(?:\.(?=\d))|[^.!?])+)[.!?]?/giu;
  for (const claim of words.matchAll(numeric)) {
    if (!/(?:tọa độ|hoành độ|tung độ|B\(t\))/iu.test(claim[2])) continue;
    const value = claim[1] === 'một nửa' ? .5 : claim[1] === 'một phần tư' ? .25 : Number(claim[1].replace(',','.'));
    if (!(value>=0 && value<=1)) continue;
    let offset = 0;
    const relevant = cues.filter(cue=>{
      const begin=offset, end=begin+cue.text.trim().length;
      offset=end+1;
      return end>claim.index! && begin<claim.index!+claim[0].length;
    });
    if (!relevant.length) continue;
    const from = relevant[0].startMs, to = relevant[relevant.length-1].endMs;
    for (const fraction of [.1,.5,.9]) {
      const progress=(from+fraction*(to-from))/duration;
      const matches=await page.evaluate(async ({progress,value})=>{
        (window as unknown as {__seek?:(p:number)=>void}).__seek?.(progress);
        await new Promise<void>(r=>requestAnimationFrame(()=>r()));
        const text=document.querySelector('[data-bezier-result]')?.textContent || '';
        const found=text.match(/^t = ([\d.e+-]+)/i);
        return Boolean(found && Math.abs(Number(found[1])-value)<1e-6);
      },{progress,value});
      if(!matches)return {progress,messageVi:'Giữ t = '+value+' trong suốt câu giải thích tọa độ. Dùng hai mốc LectureTiming.track cùng progress, tại đầu câu và tại edge:"end" của cụm từ kết câu.'};
    }
  }
}
