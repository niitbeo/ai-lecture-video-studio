import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/parcel');
const baseline=process.argv.includes('--before');
const browser=await chromium.launch({channel:'chrome'});
const cases={
  empty:{},area:{areaTotal:75},cap:{areaM2:75,maxDensityPct:80},zero:{areaTotal:75,builtPct:0},
  comparison:{areaTotal:75,builtPct:85,maxDensityPct:80},partial:{areaTotal:75,lotW:5},
  legacy:{title:'Lô đất 5m × 15m',maxDensityPct:80},bounded:{lotW:6,lotL:20,frontSetbackM:3,rearSetbackM:1.5,builtPct:35},
  title:{title:'Phân tích phần diện tích sử dụng trong một lô đất cụ thể ở học phần kiến trúc đô thị',areaTotal:125,builtPct:12.5,labels:{built:'Diện tích chiếm đất theo số liệu khảo sát',open:'Diện tích còn lại của lô đất'}},
  invalidArea:{lotW:5,lotL:15,areaTotal:62},invalidPct:{builtPct:120},invalidLength:{lotL:-1},
  invalidSetbacks:{lotL:8,frontSetbackM:6,rearSetbackM:3},invalidAlias:{areaTotal:80,areaM2:75}
};
try{
  const evidence=[];
  for(const phone of [false,true]) for(const dark of [false,true]){
    const page=await browser.newPage({viewport:phone?{width:360,height:640}:{width:960,height:540}});
    await page.setContent('<style>*{box-sizing:border-box}body{margin:0}#lot{width:100vw;height:100vh}</style><div id="lot"></div>');
    for(const [asset,old] of [['interior-viz.js','interior'],['geo-viz.js','geo']]){
      const res=await page.request.get('http://127.0.0.1:3100/vendor/'+asset);
      assert.equal(res.status(),200);
      const current=await res.text();assert.equal(current,await fs.readFile('public/vendor/'+asset,'utf8'));
      await page.addScriptTag({content:baseline?await fs.readFile('/private/tmp/parcel-before-'+old+'.js','utf8'):current});
    }
    const results=await page.evaluate(({cases,dark})=>{
      const host=document.getElementById('lot');
      function draw(options,viaGeo){
        try{
          host.replaceChildren();
          const model=(viaGeo?GeoViz.urbanZoning:InteriorViz.lotSetback)(host,{title:'Lô đất',...options,isDark:dark});
          const read=()=>{
            const svg=host.querySelector('svg');
            const rect=id=>{
              const el=host.querySelector('[data-parcel-shape="'+id+'"]');
              return el&&['x','y','width','height'].map(k=>+el.getAttribute(k));
            };
            return {text:host.innerText||host.textContent,values:Object.fromEntries([...host.querySelectorAll('[data-parcel-field]')].map(e=>[e.dataset.parcelField,e.innerText])),
              parcel:rect('lot'),front:rect('front'),rear:rect('rear'),bar:rect('share'),rail:rect('scale'),
              opacity:svg?.querySelector('[data-parcel-shape="share"]')?.getAttribute('opacity'),overflow:host.scrollWidth>host.clientWidth+2 || host.scrollHeight>host.clientHeight+2};
          };
          const states=[0,.5,1,0,1].map(p=>{model.setProgress(p);return read()});
          return {...states[2],repeat:JSON.stringify(states[0])===JSON.stringify(states[3])&&JSON.stringify(states[2])===JSON.stringify(states[4])};
        }catch(err){return {error:String(err.message)}}
      }
      const results=Object.fromEntries(Object.entries(cases).map(([name,opts])=>[name,draw(opts,false)]));
      results.delegated=draw(cases.bounded,true);
      draw(cases.bounded,false);
      return results;
    },{cases,dark});
    if(!baseline){
      for(const [key,r] of Object.entries(results)){
        if(key.startsWith('invalid'))assert.match(r.error,/lotSetback/);
        else {assert.ok(r.repeat,key);assert.equal(r.overflow,false,key);assert.equal(r.error,undefined,key);}
      }
      assert.equal(results.empty.parcel,null);assert.equal(results.area.parcel,null);assert.equal(results.partial.parcel,null);
      assert.deepEqual(Object.keys(results.area.values),['area']);
      assert.ok(results.cap.values.maxBuilt.includes('60 m²'));assert.ok(results.cap.values.minOpen.includes('15 m²'));
      assert.ok(!('built' in results.cap.values));assert.equal(results.zero.bar[2],0);
      assert.ok(results.comparison.values.built.includes('63,75 m²'));
      const b=results.bounded; assert.ok(Math.abs(b.parcel[2]/b.parcel[3]-20/6)<.001);
      assert.ok(Math.abs(b.front[2]/b.parcel[2]-.15)<.001);assert.ok(Math.abs(b.rear[2]/b.parcel[2]-.075)<.001);
      assert.ok(Math.abs(b.bar[2]/b.rail[2]-.35)<.001);assert.deepEqual(results.delegated,b);
      assert.equal(results.legacy.parcel[2]/results.legacy.parcel[3],3);
      assert.equal(results.legacy.front,null);
    }
    await page.screenshot({path:path.join(out,(baseline?'before-':'after-')+(phone?'phone':'wide')+(dark?'-dark':'-light')+'.png')});
    evidence.push({phone,dark,results});await page.close();
  }
  if(!baseline){
    const page=await browser.newPage();
    const requests=[];
    page.on('request',r=>requests.push(r.url()));
    const origin='http://127.0.0.1:3100';
    await page.route('**/__parcel_standalone__',r=>r.fulfill({contentType:'text/html',body:
      '<script src="/vendor/geo-viz.js"></script><div id="plot"></div><script>GeoViz.urbanZoning("#plot",{areaTotal:99});const view=GeoViz.urbanZoning("#plot",{areaTotal:75,maxDensityPct:80});view.setProgress(0)</script>'}));
    await page.goto(origin+'/__parcel_standalone__');
    const field=page.locator('[data-parcel-field=maxBuilt] strong');
    await field.waitFor();
    assert.equal(await field.innerText(),'60 m²');
    assert.equal(await page.locator('[data-parcel-shape=share]').getAttribute('opacity'),'0.55');
    assert.equal(requests.filter(u=>u.endsWith('/interior-viz.js')).length,1);
    assert.ok(requests.every(u=>u.startsWith(origin+'/')));
    await fs.writeFile(path.join(out,'standalone.json'),JSON.stringify({requests,maxBuilt:await field.innerText(),rewound:true},null,2));
    await page.close();
  }
  await fs.writeFile(path.join(out,baseline?'before.json':'after.json'),JSON.stringify(evidence,null,2)+'\n');
}finally{await browser.close();}
