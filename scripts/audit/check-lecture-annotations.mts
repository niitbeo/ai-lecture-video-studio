// Check actual coordinates independently of the renderer's label solver.
// Run after the --heldout replay, before checking or resuming a cohort.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {applyThemeToH5Html} from '../../src/core/video-dsl';
import {lectureSourceHash} from './lecture-source-hash.mjs';
const [inputs,root]=process.argv.slice(2);
const saved=process.argv.includes('--saved');
const replay=join(root,'heldout');
const get=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const sourceHash=lectureSourceHash(Date.now());
assert.equal(get(join(replay,'visuals.json')).sourceHash,sourceHash);
const p=get(join(inputs,'04.json')),b=p.beats[0];
const html=saved?b.h5Html:readFileSync(join(replay,'04-1.html'),'utf8');
assert(html?.includes('MathViz.drawPolyhedron'));
const evidence=[];
const actual:Record<string,string[]>={'07-6':[],'12-6':[]};
const browser=await chromium.launch({channel:'chrome'});
try{
 for(const [aspectRatio,width,height] of [['16:9',960,540],['9:16',540,960]] as const){
  const page=await browser.newPage({viewport:{width,height}});
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    return u.hostname==='presentation.local'&&/^\/vendor\/[a-z0-9._-]+$/i.test(u.pathname)
      ?r.fulfill({path:'public'+u.pathname}):r.abort();
  });
  await page.setContent(applyThemeToH5Html(html,p.themeId,{artStyleId:p.artStyleId,
    brandPaletteId:p.brandPaletteId,aspectRatio,narration:b.narration,beatDurationMs:b.durationMs,
    gsapUrl:'http://presentation.local/vendor/gsap.min.js',mathVendorBaseUrl:'http://presentation.local/vendor'}));
  await page.evaluate('window.__name ||= f=>f');
  await page.evaluate(()=>document.fonts.ready);
  for(const phase of [.15,.55,.95,.55]){
   const result=await page.evaluate((phase)=>{
    (window as any).__seek(phase);
    const vertices=Array.from(document.querySelectorAll('#model circle'),el=>el.getBoundingClientRect());
    const labels=Array.from(document.querySelectorAll('#model text'));
    const edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7],[0,6]];
    const conflicts:string[]=[];
    if(vertices.length===8)for(const t of labels){
     const rect=t.previousElementSibling;
     if(!rect||rect.localName!=='rect')throw Error('Missing label background');
     const r=rect.getBoundingClientRect();
     for(const [i,j] of edges){
      const a=vertices[i],b=vertices[j],n=Math.ceil(2*Math.hypot(b.x-a.x,b.y-a.y));
      // Sample all edges every half CSS pixel, also during a partial reveal.
      for(let k=0;k<=n;k++){
       const x=a.x+a.width/2+(b.x-a.x)*k/n,y=a.y+a.height/2+(b.y-a.y)*k/n;
       if(x>r.left-1&&x<r.right+1&&y>r.top-1&&y<r.bottom+1){
        conflicts.push(t.textContent+' on '+i+'-'+j);break;
       }
      }
     }
    }
    return {points:vertices.length,labels:labels.map(l=>l.textContent),conflicts};
   },phase);
   evidence.push({aspectRatio,phase,...result});
  }
  if(saved){
   for(const key of ['07','12']){
    const lesson=get(join(inputs,key+'.json')),beat=lesson.beats[5];
    await page.setContent(applyThemeToH5Html(beat.h5Html,lesson.themeId,{
      artStyleId:lesson.artStyleId,brandPaletteId:lesson.brandPaletteId,aspectRatio,
      narration:beat.narration,beatDurationMs:beat.durationMs,
      gsapUrl:'http://presentation.local/vendor/gsap.min.js',mathVendorBaseUrl:'http://presentation.local/vendor'}));
    await page.evaluate('window.__name ||= f=>f');
    await page.evaluate(()=>document.fonts.ready);
    await page.evaluate(()=>(window as any).__seek(.95));
    actual[key+'-6'].push((await page.locator('.board-art svg text').allTextContents()).join(' '));
   }
  }
  await page.close();
 }
}finally{await browser.close()}
const reports=get(join(replay,'visuals.json')).reports;
const read=(id:string)=>saved?actual[id]:reports.find((r:any)=>r.id===id).views.map((v:any)=>v.frames[2].metrics.svg);
const forces=read('07-6'),circuits=read('12-6');
writeFileSync(join(root,saved?'annotations-saved.json':'annotations.json'),JSON.stringify({sourceHash,evidence,forces,circuits},null,2));
for(const f of evidence){
 assert.equal(f.points,8);
 assert.deepEqual(f.labels,['A','B','C','D','A′','B′','C′','D′']);
 assert.deepEqual(f.conflicts,[],f.aspectRatio+' '+f.phase+' '+f.conflicts.join(', '));
}
assert.equal(forces.length,2);
assert.equal(circuits.length,2);
for(const s of forces)assert(s.includes('Ay = 12 kN')&&s.includes('−120 kN·m'),s);
for(const s of circuits)assert(s.includes('I = 12 V / 2 Ω = 6 A')&&s.includes('2 A + 4 A = 6 A'),s);
console.log('Verified projected edges, reaction and circuit in both aspect ratios.');

