import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/zoning');
const baseline=process.argv[2];
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage();
  const served=await (await page.request.get('http://127.0.0.1:3100/vendor/geo-viz.js')).text();
  assert.equal(served,await fs.readFile('public/vendor/geo-viz.js','utf8'));
  const script=baseline?await fs.readFile(baseline,'utf8'):served;
  const results=[];
  for(const viewport of [{width:960,height:540},{width:360,height:640}]){
    const dark=viewport.width<500;
    await page.setViewportSize(viewport);
    await page.setContent('<style>*{box-sizing:border-box}body{margin:0}#map{width:100vw;height:100vh}</style><div id="map"></div>');
    await page.addScriptTag({content:script});
    const result=await page.evaluate(dark=>{
      const host=document.getElementById('map');
      function render(options){
        host.replaceChildren();
        try {
          const visualization=GeoViz.urbanZoning(host,{...options,isDark:dark});
          const ticks=[0,.5,1,.5,1].map(p=>{
            visualization.setProgress(p);
            return [...host.querySelectorAll('[data-zoning-ring]')].map(r=>r.getAttribute('opacity'));
          });
          const frames=[0,.6,1,0].map(p=>{
            visualization.setProgress(p);
            return {shown:[...host.querySelectorAll('[data-zoning-minutes]')].filter(row=>row.checkVisibility()).map(row=>row.innerText),
              zones:[...host.querySelectorAll('.zoning-legend p')].filter(row=>row.checkVisibility()).map(row=>row.innerText),
              x:host.querySelector('[data-zoning-traveler]')?.cx.baseVal.value};
          });
          visualization.setProgress(1);
          return {frames,text:host.innerText,radii:[...host.querySelectorAll('circle[fill="none"]')].map(c=>c.r.baseVal.value),
            legend:[...host.querySelectorAll('[data-zoning-minutes]')].map(r=>r.textContent),
            overlap:host.scrollWidth>host.clientWidth+2 || host.scrollHeight>host.clientHeight+2,ticks};
        }catch(e){return {error:e.message};}
      }
      const empty=render({}), zero=render({densityPct:0,far:0,isochroneMin:[0]}),
          reversed=render({isochroneMin:[20,5,10]}),
          bad=[{far:-1},{densityPct:110},{isochroneMin:['x']},{isochroneMin:[-2]},{walkingSpeedKmh:0},{isochroneMin:'5,10'}].map(render),
          regionalMax=render({title:'Phân khu quanh ga',far:2,maxDensityPct:40,isochroneMin:[8]}),
          missingSpeed=render({isochroneMin:[4,12]}),
          many=render({title:'Tiếp cận các khu vực trong học phần quy hoạch và hạ tầng đô thị',isochroneMin:[1,2,3,4,5,6,7],zones:['Đất ở','Giáo dục','Công viên','Văn hóa','Thể thao và sinh hoạt cộng đồng trong khu dân cư tập trung']}),
          main=render({title:'Tiếp cận nhà ga theo thời gian đi bộ',far:2.75,densityPct:37.5,isochroneMin:[2,5,11,20],walkingSpeedKmh:3.6});
      return {empty,zero,reversed,bad,regionalMax,missingSpeed,many,main};
    },dark);
    await page.screenshot({path:path.join(out,(baseline?'before-':'after-')+(dark?'phone':'wide')+'.png')});
    if(!baseline){
      assert.doesNotMatch(result.empty.text,/4\.5|42%|400m|800m|QCVN|\d+ phút/);
      assert.equal(result.empty.radii.length,0);assert.equal(result.zero.radii[0],0);
      assert.ok(result.bad.every(r=>r.error?.startsWith('GeoViz.urbanZoning')));
      assert.deepEqual(result.main.legend.map(s=>s.replace(/\s/g,'')),['2phút120m','5phút300m','11phút660m','20phút1200m']);
      for(const [index,min] of [2,5,11,20].entries())assert.ok(Math.abs(result.main.radii[index]/result.main.radii[3]-min/20)<.0001);
      assert.ok(Math.abs(result.reversed.radii[1]/result.reversed.radii[0]-.25)<.001);
      assert.doesNotMatch(result.missingSpeed.legend.join(' '),/\d\s*m\b/);
      assert.equal(result.regionalMax.radii.length,1);assert.match(result.regionalMax.text,/40/);
      assert.match(result.main.text,/2[,.]75/);assert.match(result.main.text,/37[,.]5/);
      assert.deepEqual(result.many.frames[0],result.many.frames[3]);
      assert.equal(result.many.frames[1].shown.length,2);assert.equal(result.many.frames[2].zones.length,1);
      assert.equal(result.many.overlap,false);
      assert.ok(Math.abs(result.main.frames[1].x-(172+112*.6))<.001);
      assert.equal(result.main.overlap,false);assert.deepEqual(result.main.ticks[1],result.main.ticks[3]);assert.notDeepEqual(result.main.ticks[0],result.main.ticks[2]);
    }
    results.push({viewport,...result});
  }
  await fs.writeFile(path.join(out,baseline?'before.json':'after.json'),JSON.stringify(results,null,2)+'\n');
} finally {await browser.close();}
