import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/routes');
const before=process.argv[2];
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  const deployed=await (await page.request.get('http://127.0.0.1:3100/vendor/geo-viz.js')).text();
  assert.equal(deployed,await fs.readFile('public/vendor/geo-viz.js','utf8'));
  const script=before?await fs.readFile(before,'utf8'):deployed;
  const evidence=[];
  for(const phone of [false,true]){
    await page.setViewportSize(phone?{width:360,height:640}:{width:960,height:540});
    await page.setContent('<style>body{background:'+(phone?'#0c1324':'white')+';margin:0}#map{height:100vh;width:100vw}</style><div id="map"></div>');
    await page.addScriptTag({content:script});
    const result=await page.evaluate(()=>{
      const render=opts=>{
        const {svg,setProgress}=GeoViz.mount('#map',opts);
        const pins=[...svg.querySelectorAll('circle[r="4.6"]')].map(el=>({label:el.parentNode.querySelector('text').textContent,x:el.cx.baseVal.value,y:el.cy.baseVal.value}));
        const paths=[...svg.querySelectorAll('path[stroke-width="2.6"][stroke-dasharray]')];
        const samples=[0,.18,.36,.54,1,.36,0,1].map(p=>{
          setProgress(p);
          const dot=svg.querySelector('circle[r="4.4"]');
          return [dot.cx.baseVal.value,dot.cy.baseVal.value];
        });
        const label=svg.querySelector('[data-geo-stop] text');
        const labelHeight=label?.getBoundingClientRect().height;
        return {pins,labelHeight,paths:paths.map(p=>p.getAttribute('d')),samples,view:svg.getAttribute('viewBox')};
      };
      const bad=[['Honolulu'],['Hà Nội','Ga không có trong danh mục','Huế'],[{label:'Tokyo',lat:140,lon:50}],[{label:'Paris',lat:12}],['hueville'],[{label:'M',x:-10,y:44}]];
      const failures=bad.map(stops=>{try{return render({stops}).pins}catch(e){return e.message}});
      const long='Trạm quan sát địa lý và đối chiếu dữ liệu môi trường ven bờ biển trong học phần thực tập của sinh viên';
      const custom=render({region:'world',points:[{label:long,lat:0,lon:0},{label:'Paris',latitude:10,longitude:20}]});
      const svg=document.querySelector('svg');
      const text=[...svg.querySelectorAll('text')].find(el=>el.textContent.includes(long)).getBBox();
      const inside=text.x>=0 && text.x+text.width<=svg.viewBox.baseVal.width;
      const empty=render({stops:[]});
      const aliases=render({stops:['Tokyo','Osaka']});
      const boundary=render({region:'world',stops:[{label:'Đông',lat:10,lon:179},{label:'Tây',lat:10,lon:-179}]});
      const journey=render({region:'world',stops:[{label:'Osaka',lat:34.69379,lon:135.50107},{label:'Honolulu',lat:21.30694,lon:-157.85833},{label:'San Francisco',lat:37.77493,lon:-122.41942}]});
      return {failures,custom,inside,empty,aliases,boundary,journey};
    });
    if(!before){
      assert.ok(result.failures.every(s=>typeof s==='string'&&s.startsWith('GeoViz')));
      assert.equal(result.empty.pins.length,0);assert.ok(result.inside);
      assert.deepEqual(result.aliases.pins.map(p=>p.label),['1. Tokyo','2. Osaka']);
      const tokyo=result.aliases.pins[0],osaka=result.aliases.pins[1];
      assert.ok(tokyo.x>osaka.x && tokyo.y<osaka.y);
      for (const [i,[x,y]] of [[340,199.4],[376.9,174.88]].entries()){
        const point=result.custom.pins[i];assert.ok(Math.hypot(point.x-x,point.y-y)<.001);
      }
      const boundary=result.boundary;
      assert.equal(boundary.paths[0].match(/M/g).length,2);
      assert.ok(boundary.samples.every(([x])=>x<12||x>668));
      if(phone) assert.ok(result.journey.labelHeight>=11,'small-screen pin labels are too small');
      const {samples,pins}=result.journey;
      assert.ok(Math.hypot(samples[2][0]-pins[1].x,samples[2][1]-pins[1].y)<.1);
      assert.deepEqual(samples[2],samples[5]);assert.deepEqual(samples[0],samples[6]);assert.deepEqual(samples[4],samples[7]);
      assert.ok(Math.hypot(samples[4][0]-pins[2].x,samples[4][1]-pins[2].y)<.1);
    }
    await page.screenshot({path:path.join(out,(before?'before-':'route-')+(phone?'phone':'wide')+'.png')});
    evidence.push(result);
  }
  await fs.writeFile(path.join(out,before?'before.json':'after.json'),JSON.stringify(evidence,null,2));
}finally{await browser.close()}
