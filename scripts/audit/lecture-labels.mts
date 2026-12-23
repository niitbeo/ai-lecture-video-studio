import {waitForLectureFrame} from './lecture-frame-ready.mts';
import {visibleHtmlLabels,visibleSvgLabels} from '../../src/server/lesson-labels';
import {diagramPatterns} from './lecture-patterns.mts';
import {mountedGridCounts,scenesForRecheck} from './lecture-recheck.mts';
import {sampleMotionEvidence} from '../../src/server/motion-evidence';
// Offline replay. Report candidates for inspection, without modifying the export.
// node --import tsx scripts/audit/lecture-labels.mts exports/example/01.html
import {measureArtwork,type ArtworkSize} from '../../src/server/artwork-size';
import {measurePanels,type PanelLayout} from '../../src/server/presentation-layout';
import {inspectTeachingEvidence} from '../../src/server/teaching-evidence';
import {chromium, type Browser} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename} from 'node:path';

async function replay(browser:Browser,file:string,portrait:boolean, narration:string[]) {
  const page=await browser.newPage({offline:true,viewport:portrait?{width:390,height:895}:{width:1152,height:820}});
  try {
    await page.addInitScript({content:'globalThis.__name = fn => fn'});
    await page.goto(pathToFileURL(file).href);
    const layers=page.locator('#stage-logical iframe');
    await layers.first().waitFor({state:'attached'});
    if(portrait)await page.locator('#btn-ratio-916').click();
    await page.waitForTimeout(750);
    await page.click('#btn-play');
    await page.waitForTimeout(220);
    await page.click('#btn-play');
    const count=await layers.count(),scenes=[];
    for(let i=0;i<count;i++){
      if(i)await page.click('#btn-next');
      await page.waitForTimeout(445);
      const layer=layers.nth(count-1-i);
      const frame=await (await layer.elementHandle())?.contentFrame();
      if(!frame || !await layer.evaluate(el=>el.style.zIndex==='3'))throw Error('Inactive layer '+i);
      await waitForLectureFrame(frame,portrait);
      const samples=await frame.evaluate(sampleMotionEvidence);
      const panels=await frame.evaluate<PanelLayout|undefined>(measurePanels);
      const observations=[];
      for(const phase of [.42,.86]){
        await frame.evaluate(async t=>{
          (window as unknown as {__seek:(p:number)=>void}).__seek(t);
          // CSS transitions on active words can outlive two animation frames.
          // Wait for the paused frame, without changing the animation or layout.
          await document.fonts.ready;
          const pending=document.getAnimations().filter(a=>a instanceof CSSTransition&&a.playState==='running');
          if(pending.length)await Promise.race([
            Promise.allSettled(pending.map(a=>a.finished)),new Promise(r=>setTimeout(r,500))
          ]);
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        },phase);
        const art=await frame.evaluate<ArtworkSize|undefined>(measureArtwork);
        const evidence=await frame.evaluate(inspectTeachingEvidence,narration[i]||'');
        // Measure all visible labels, including secondary SVGs and two-label diagrams.
        // Use stage coordinates so portrait and landscape share the same threshold.
        const labels=await frame.evaluate(visibleSvgLabels);
        // A centred caption may still protrude past both sides of its box.
        // Check the final screen-space bounds after fonts and plugins settle.
        const overflow=await frame.evaluate(()=>{
          const problems:string[]=[];
          // Animated detail can leave its SVG viewport and cover a sibling
          // caption, even though both the text and the SVG box fit.
          const captions=Array.from(document.querySelectorAll<HTMLElement>('.h5-body *'))
            .filter(n=>!n.closest('svg')&&!n.childElementCount&&n.textContent?.trim()&&
              n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
          for(const svg of document.querySelectorAll('.h5-body svg')){
            const area=svg.getBoundingClientRect();
            if(captions.length){
              for(const shape of svg.querySelectorAll('rect,line,circle,ellipse')){
                if(shape.closest('defs,mask,clipPath')||!shape.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
                const b=shape.getBoundingClientRect();
                const narrow=b.height>b.width*6 && b.height>25;
                if(b.width<2||b.height<2||(!narrow && b.bottom<=area.bottom+2&&b.top>=area.top-2&&
                  b.left>=area.left-2&&b.right<=area.right+2))continue;
                for(const caption of captions){
                  const r=caption.getBoundingClientRect();
                  if(r.height<8||r.height>60)continue;
                  const crop=getComputedStyle(svg).overflow!=='visible';
                  const dx=Math.min(b.right,r.right,crop?area.right:Infinity)-Math.max(b.left,r.left,crop?area.left:-Infinity);
                  const dy=Math.min(b.bottom,r.bottom,crop?area.bottom:Infinity)-Math.max(b.top,r.top,crop?area.top:-Infinity);
                  if(dx>=2 && dy>r.height*.38)problems.push(caption.textContent!.trim().slice(0,60));
                }
              }
            }
            const boxes=Array.from(svg.querySelectorAll('rect')).filter(r=>!r.closest('defs,mask,clipPath') &&
              getComputedStyle(r).stroke!=='none').map(r=>r.getBoundingClientRect());
            for(const t of svg.querySelectorAll('text')){
              if(t.closest('defs,mask,clipPath')||!t.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
              const r=t.getBoundingClientRect();
              if(r.height<1||r.width<40)continue;
              if(boxes.some(b=>Math.abs(b.left+b.right-r.left-r.right)<5 &&
                Math.abs(b.top+b.bottom-r.top-r.bottom)<r.height*.65 &&
                b.height>r.height && b.width>r.width*.65 && r.width>b.width+6))
                problems.push(t.textContent?.trim().slice(0,60)||'');
            }
          }
          return [...new Set(problems)];
        });
        const grids=await frame.evaluate(mountedGridCounts);
        const patterns=await frame.evaluate(diagramPatterns);
        const htmlLabels=await frame.evaluate(visibleHtmlLabels);
        observations.push({phase,art,evidence,labels,overflow,grids,patterns,htmlLabels});
      }
      scenes.push({samples,panels,observations});
    }
    return scenes;
  } finally{await page.close()}
}
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
try{
  for(const file of process.argv.slice(2)){
    const hash=createHash('sha256').update(await readFile(file)).digest('hex');
    let narration:string[]=[];
    try{
      const meta=JSON.parse(await readFile(file.replace(/\.html?$/i,'.json'),'utf8'));
      if(meta.sha===hash)narration=meta.scenes.map((s:{narration:string})=>s.narration);
    }catch{ /* A standalone export may have no matching transcript. */ }
    const [wide,portrait]=await Promise.all([replay(browser,file,false,narration),replay(browser,file,true,narration)]);
    // Offline files only carry scene order. Do not invent project beat IDs.
    const reviewByScene=scenesForRecheck(
      wide.map((_,i)=>({id:String(i+1),narration:narration[i]||'',h5Html:''})),
      [wide,portrait].map(mode=>({scenes:mode.map(x=>({frames:x.observations}))})),
    );
    console.log(JSON.stringify({file:basename(file),hash,version:4,siblingCaptions:true,transcript:wide.length===narration.length && narration.every(Boolean),wide,portrait,reviewByScene}));
  }
}finally{await browser.close()}
