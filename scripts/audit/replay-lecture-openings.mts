import {lectureSourceHash} from './lecture-source-hash.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core'
import fs from 'node:fs';
import {applyThemeToH5Html} from '../../src/core/video-dsl';
import {measureArtwork} from '../../src/server/artwork-size';
import {visibleSvgLabels,visibleHtmlLabels} from '../../src/server/lesson-labels';
import {join,resolve,sep} from 'node:path';
const root='exports/lecture34-check/combined/',dst=process.argv[2]+'/',base=resolve('public/vendor');
const reports=[];
fs.mkdirSync(dst,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
const issues=JSON.parse(fs.readFileSync(root+'summary.json','utf8')).issues;
assert.equal(issues.length,27);
try {
for(const {key,ratio,image} of issues) {
 const [id,n]=key.split('-'),p=JSON.parse(fs.readFileSync(root+'snapshots/'+id+'.json','utf8')),b=p.beats[n-1];
 const [width,height]=ratio==='9:16'?[540,960]:[960,540];
 const page=await browser.newPage({viewport:{width,height}});
 page.on('pageerror',e=>console.log(key,'error',e.message));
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
 for(const phase of [.15,.95]){
  await page.evaluate(x=>window.__seek(x),phase);
  await page.waitForTimeout(40);
  const art=await page.evaluate(measureArtwork)??null;
  const labels=[...await page.evaluate(visibleHtmlLabels),...await page.evaluate(visibleSvgLabels)];
  const tiny=labels.filter(l=>l.px<14);
  reports.push({key,ratio,image,phase,art,tiny});
  if(!art||art.small||tiny.length)console.log('bad',image,phase,art,tiny)
  if(phase<.2)await page.screenshot({path:dst+image,type:'jpeg',quality:80});
 }
 await page.close();
}
}finally{await browser.close()}

const ok=reports.length===54&&reports.every(r=>r.art&&!r.art.small&&!r.tiny.length);
fs.writeFileSync(join(dst,'openings.json'),JSON.stringify({ok,sourceHash:lectureSourceHash(Date.now()),reports},null,2));
assert(ok);
