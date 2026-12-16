import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const out = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/chemistry');
const lines = (await fs.readFile(path.join(out,'nist-configurations.tsv'),'utf8')).trim().split('\n').slice(1);
const nobleCores = new Map();
const cases = [];
for (const line of lines) {
  const [z,symbol,...states] = line.split('\t');
  for (const [charge,config] of states.entries()) {
    const quantumNumbers = [];
    const core = config.match(/^\[(\w+)\]/);
    if (core) quantumNumbers.push(...nobleCores.get(core[1]));
    for (const [,level,count] of config.matchAll(/(\d)[spdf]\^(\d+)/g)) {
      quantumNumbers.push(...Array(Number(count)).fill(Number(level)));
    }
    assert.equal(quantumNumbers.length,Number(z)-charge);
    if (!charge) nobleCores.set(symbol,quantumNumbers);
    const shells = Array.from({length:Math.max(0,...quantumNumbers)},(_,i)=>quantumNumbers.filter(n=>n===i+1).length);
    cases.push({symbol,charge,shells});
  }
}
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage();
  const url='http://127.0.0.1:3100/vendor/chem-viz.js';
  const script=await (await page.request.get(url)).text();
  assert.equal(script,await fs.readFile('public/vendor/chem-viz.js','utf8'));
  const old = process.argv[2] ? await fs.readFile(process.argv[2],'utf8') : null;
  const rows=[];
  for(const phone of [false,true]){
    await page.setViewportSize(phone?{width:360,height:640}:{width:960,height:540});
    await page.setContent('<style>*{box-sizing:border-box}body{margin:0;background:'+(phone?'#0f172a':'#fff')+'}#sim{width:100vw;height:100vh}</style><main id="sim"></main>');
    await page.addScriptTag({content:old || script});
    const result=await page.evaluate(({cases,before})=>{
      function frame() {
        const svg=document.querySelector('#sim svg');
        const rings=[...svg.querySelectorAll('circle[stroke-dasharray]')];
        const core=svg.querySelector('circle');
        const radii=rings.map(el=>el.r.baseVal.value);
        const dots=[...svg.querySelectorAll('circle')].filter(c=>c!==core&&!rings.includes(c));
        const counts=radii.map(()=>0);
        for(const dot of dots){
          const dist=Math.hypot(dot.cx.baseVal.value-core.cx.baseVal.value,dot.cy.baseVal.value-core.cy.baseVal.value);
          const ring=radii.findIndex(r=>Math.abs(r-dist)<.15);
          if(ring<0)throw Error('Electron ngoài lớp');
          counts[ring]++;
        }
        return {counts,text:[...svg.querySelectorAll('text')].map(t=>t.textContent)};
      }
      const atoms=[];
      for(const entry of before?[{symbol:'O',charge:0},{symbol:'H',charge:1,shells:[0]}]:cases){
        const {symbol,charge}=entry;
        const v=ChemViz.bohrAtom('#sim',before?entry:{symbol,charge});
        for (const p of [0,.5,1,.5]) {
          v.setProgress(p);
          const shown=frame();
          if(!before && String(shown.counts)!==String(entry.shells))throw Error(symbol+' '+charge+' '+shown.counts);
        }
        atoms.push({symbol,charge,...frame()});
      }
      const models={};
      for(const preset of ['water','co2','methane','benzene','ethanol']){
        const v=ChemViz.molecule('#sim',{preset});
        v.setProgress(1);
        const svg=document.querySelector('svg');
        const positions=[...svg.querySelectorAll('g > circle')].map(c=>[c.parentNode.querySelector('text').textContent,c.cx.baseVal.value,c.cy.baseVal.value]);
        models[preset]={positions,lines:svg.querySelectorAll('line').length,wedges:svg.querySelectorAll('polygon').length};
      }
      const fail=(fn,opts)=>{try{ChemViz[fn]('#sim',opts);return false}catch(e){return e instanceof RangeError}};
      return {atoms,models,invalid:[
        ['bohrAtom',{symbol:'Xx'}],['bohrAtom',{symbol:'O',shells:[2,4]}],['bohrAtom',{symbol:'O',shells:[3,5]}],
        ['bohrAtom',{symbol:'O',shells:[2,Infinity]}],['bohrAtom',{symbol:'He',name:'Z = 8'}],['bohrAtom',{symbol:'Na⁺',charge:-1}],
        ['bohrAtom',{symbol:'Og'}],['molecule',{preset:'ammonia'}],['molecule',{preset:'water',formula:'CH4'}],['molecule',{preset:'co2',formula:'C3H8'}],
        ['molecule',{atoms:[{id:'1',el:'O',x:0,y:0}],bonds:[{from:'1',to:'3'}]}],
      ].filter(([,o])=>!before || !o.shells?.includes(Infinity)).map(([fn,opts])=>fail(fn,opts))};
    },{cases,before:Boolean(old)});
    const angles={};
    for (const preset of ['water','co2']) {
      const [center,...arms]=[...result.models[preset].positions].sort(([a],[b])=>Number(b===(preset==='water'?'O':'C'))-Number(a===(preset==='water'?'O':'C')));
      const [[x,y],[u,v]]=arms.map(([,x,y])=>[x-center[1],y-center[2]]);
      angles[preset]=Math.acos((x*u+y*v)/(Math.hypot(x,y)*Math.hypot(u,v)))*180/Math.PI;
    }
    if (!old) {
      // Recover compatible depths from the orthographic projection. A regular tetrahedron
      // must have the same bond length and the same six pairwise angles.
      const [carbon,...hydrogens]=result.models.methane.positions;
      const xy=hydrogens.map(([,x,y])=>[x-carbon[1],y-carbon[2]]);
      const radius2=3/8*xy.reduce((sum,[x,y])=>sum+x*x+y*y,0);
      let tetraAngles;
      for(let mask=0; mask<16; mask++){
        const xyz=xy.map(([x,y],i)=>[x,y,(mask&(1<<i)?1:-1)*Math.sqrt(radius2-x*x-y*y)]);
        const measured=[];
        for(let i=0;i<4;i++)for(let j=0;j<i;j++){
          const dot=xyz[i].reduce((sum,v,k)=>sum+v*xyz[j][k],0);
          measured.push(Math.acos(dot/radius2)*180/Math.PI);
        }
        if(measured.every(a=>Math.abs(a-Math.acos(-1/3)*180/Math.PI)<.001))tetraAngles=measured;
      }
      assert.ok(tetraAngles);
      angles.methane3d=tetraAngles;
      assert.ok(result.invalid.every(Boolean));
      assert.ok(Math.abs(angles.water-104.5)<.001);
      assert.ok(Math.abs(angles.co2-180)<.001);
      assert.equal(result.models.methane.positions.map(p=>p[0]).sort().join(''),'CHHHH');
      assert.equal(result.models.methane.wedges,1);
      assert.equal(result.models.methane.lines,14);
      for(const [preset,formula,bondLines] of [['benzene','CCCCCCHHHHHH',15],['ethanol','CCHHHHHHO',8],['co2','COO',4],['water','HHO',2]]){
        const m=result.models[preset];assert.equal(m.positions.map(p=>p[0]).sort().join(''),formula);assert.equal(m.lines,bondLines);
      }
      const exceptions=await page.evaluate(()=>{
        const checked=[];
        for(const opts of [{symbol:'H',shells:[0,1],state:'excited'},{symbol:'Na⁺'},{symbol:'O',charge:-2,shells:[2,8]},{symbol:'H⁺',shells:[0]}]){
          const v=ChemViz.bohrAtom('#sim',opts);v.setProgress(.5);
          const s=document.querySelector('svg');
          checked.push(s.querySelectorAll('circle').length-s.querySelectorAll('circle[stroke-dasharray]').length-1);
          const first=s.innerHTML;v.setProgress(1);v.setProgress(.5);if(first!==s.innerHTML)throw Error('Sai sau khi tua');
        }
        return checked;
      });
      assert.deepEqual(exceptions,[1,10,10,0]);
      const long = await page.evaluate(()=>{
        const title='Quan sát sự phân bố electron của nguyên tử ở trạng thái cơ bản theo từng lớp năng lượng trong mô hình minh họa cho sinh viên năm thứ nhất';
        ChemViz.bohrAtom('#sim',{symbol:'K',title});
        const svg=document.querySelector('#sim svg'),heading=svg.querySelector('text');
        const content=[...heading.querySelectorAll('tspan')].map(el=>el.textContent).join(' ');
        const b=heading.getBBox(),v=svg.viewBox.baseVal;
        return content===title && b.x>=0 && b.x+b.width<=v.width && b.y+b.height<v.height;
      });
      assert.ok(long);
      for(const [name,method,opts] of [
        ['oxygen','bohrAtom',{symbol:'O',name:'Oxy trung hòa ở trạng thái cơ bản'}],
        ['water','molecule',{preset:'water'}],['methane','molecule',{preset:'methane'}],
      ]){
        await page.evaluate(([method,opts])=>ChemViz[method]('#sim',opts).setProgress(1),[method,opts]);
        await page.screenshot({path:path.join(out,name+(phone?'-phone':'-wide')+'.png')});
      }
    }
    rows.push({phone,angles,...result});
  }
  await fs.writeFile(path.join(out,old?'before.json':'after.json'),JSON.stringify(rows,null,2)+'\n');
} finally {await browser.close();}
