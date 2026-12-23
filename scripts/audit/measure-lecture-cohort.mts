// Read-only. Recheck saved H5 even when another beat prevented export.
// No synthetic replacement for missing artwork. Bundle first to avoid tsx injecting __name into page.evaluate:
// esbuild scripts/audit/measure-lecture-cohort.mts --bundle --platform=node --format=esm --packages=external --outfile=exports/check.mjs
// node exports/check.mjs <output-dir>
import {chromium} from 'playwright-core';
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import sharp from 'sharp';
import {applyThemeToH5Html} from '../../src/core/video-dsl';
import {visibleSvgLabels,visibleHtmlLabels} from '../../src/server/lesson-labels';
import {measureArtwork} from '../../src/server/artwork-size';
import {inspectTeachingEvidence} from '../../src/server/teaching-evidence';
import {teachingComposition} from '../../src/server/lesson-composition';
import {inspectRenderedPresentation,renderedPresentationSimilarity,sameTeachingLayout,closePresentationInspector} from '../../src/server/presentation-render-audit';
import {samePanelLayout} from '../../src/server/presentation-layout';
import {factConflicts} from '../../src/core/lesson-evidence';
const dir=process.argv[2];
const files=(await readdir(dir)).filter(f=>/^\d\d\.json$/.test(f) &&
  (process.argv[3]===undefined||Number(f.slice(0,2))%2===Number(process.argv[3])));
const base=resolve('public/vendor');
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
try{
for(const f of files){
  const spec=JSON.parse(await readFile(join(dir,f),'utf8'));
  if(!['partial','exported','error'].includes(spec.stage)||!spec.scenes)continue;
  const path=join(dir,spec.k+'-audit.json');
  if(await readFile(path).then(()=>true,()=>false))continue;
  // Explicit read-only ablation using the untouched source snapshot and
  // the compiler output for missing beats. Never mix this with live audits.
  const {project:p}=process.argv.includes('--snapshot')
    ? {project:JSON.parse(await readFile(join(dir,'snapshots',f),'utf8'))}
    : await (await fetch('http://127.0.0.1:3100/api/projects?id='+spec.projectId)).json();
  if(p.id!==spec.projectId)throw Error('Different project');
  const shots=join(dir,'frames');
  await mkdir(shots,{recursive:true});
  const rows=[],pairs=[],prior=[];
  for(const [i,b] of p.beats.entries()){
    const scene=i+1;
    if(spec.scenes[i].id!==b.id || spec.scenes[i].narration!==b.narration||spec.scenes[i].title!==b.title)throw Error('Storyboard changed');
    const row={scene,title:b.title,conflicts:factConflicts(spec.prompt,[b.narration]),missing:!b.h5Html,views:[],errors:[]};
    rows.push(row);
    if(row.missing)continue;
    const seen=await inspectRenderedPresentation(b.h5Html,p);
    for(const prev of prior){
      const similarity=renderedPresentationSimilarity(prev.seen,seen);
      const repeat=sameTeachingLayout(prev.seen,seen)||similarity>=.94;
      const panels=prev.seen.layout&&seen.layout&&samePanelLayout(prev.seen.layout,seen.layout);
      pairs.push({a:prev.scene,b:scene,similarity,repeat,panels,measured:prev.seen.measurable&&seen.measurable});
    }
    prior.push({seen,scene});
    for(const [ratio,width,height] of [['16:9',960,540],['9:16',540,960]] as const){
      const page=await browser.newPage({viewport:{width,height}});
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.startPreciseCoverage',{callCount:true,detailed:false});
      page.on('pageerror',err=>row.errors.push(String(err).slice(0,200)));
      await page.route('**/*',async route=>{
        const url=new URL(route.request().url()),filename=resolve('public','.'+url.pathname);
        if(url.hostname==='presentation.local' && filename.startsWith(base+sep)){
          try{await route.fulfill({path:filename});return}catch{}
        }
        await route.abort();
      });
      await page.setContent(applyThemeToH5Html(b.h5Html,p.themeId,{artStyleId:p.artStyleId,brandPaletteId:p.brandPaletteId,
        aspectRatio:ratio,narration:b.narration,beatDurationMs:b.durationMs,gsapUrl:'http://presentation.local/vendor/gsap.min.js',mathVendorBaseUrl:'http://presentation.local/vendor'}));
      await page.evaluate('window.__name ||= f=>f');
      await page.evaluate(()=>document.fonts.ready);
      const frames=[];
      for(const phase of [.15,.55,.95,.55]){
        await page.evaluate(x=>window.__seek(x),phase);
        await page.waitForTimeout(160);
        const art=await page.evaluate(measureArtwork)??null;
        const composition=await page.evaluate(teachingComposition);
        const evidence=await page.evaluate(inspectTeachingEvidence,b.narration);
        const text=await page.evaluate(()=>[...document.querySelectorAll('.h5-body *')].filter(el=>{
          if(el.children.length || !el.textContent?.trim() || !el.getBoundingClientRect().width)return false;
          for(let e=el;e;e=e.parentElement)if(+getComputedStyle(e).opacity<.3||getComputedStyle(e).visibility==='hidden')return false;
          return true;
        }).map(el=>el.textContent.trim()).join(' | ').slice(0,2000));
        const conflicts=factConflicts(spec.prompt,text.split(' | '));
        const labels=[...await page.evaluate(visibleHtmlLabels),...await page.evaluate(visibleSvgLabels)];
        const tiny=labels.filter(l=>l.px<14);
        if(tiny.length)evidence.push('Chữ dưới 14px · '+tiny.map(l=>l.text+' ('+l.px+')').join(' / '));
        const image=spec.k+'-'+scene+'-'+width+'-'+frames.length+'.jpg';
        await page.screenshot({path:join(shots,image),type:'jpeg',quality:80});
        frames.push({phase,image,art,composition,evidence,conflicts,labels,text});
      }
      const {result}=await cdp.send('Profiler.takePreciseCoverage');
      const vendors=result.filter(x=>x.url.includes('/vendor/')).map(s=>({file:s.url.split('/').pop(),
        methods:s.functions.filter(x=>x.functionName && x.ranges[0].count>0 && b.h5Html.includes('.'+x.functionName+'(')).map(x=>x.functionName)})).filter(s=>s.methods.length);
      row.views.push({ratio,vendors,seekTextStable:frames[1].text===frames[3].text,frames});
      await page.close();
    }
  }
  const cards=[];
  for(const row of rows)for(const [idx,view] of row.views.entries()){
    cards.push({input:await sharp(join(shots,view.frames[2].image)).resize(idx?162:384).png().toBuffer(),left:(row.scene-1)%2*570+idx*390,top:Math.floor((row.scene-1)/2)*298+(idx?0:36)});
  }
  if(cards.length)await sharp({create:{width:1130,height:890,channels:3,background:'#253245'}}).composite(cards).jpeg({quality:90}).toFile(join(dir,spec.k+'-sheet.jpg'));
  await writeFile(path,JSON.stringify({id:p.id,rows,pairs},null,2));
  console.log(spec.k,prior.length,'H5',pairs.filter(t=>t.repeat).length,'repeated pairs');
}
}finally{await browser.close();await closePresentationInspector()}
