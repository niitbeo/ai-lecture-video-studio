import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const out = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/wave');
const phase = process.argv[2] || 'after';
const js = await fs.readFile('public/vendor/wavedrom-viz.js', 'utf8');
const signals = [
  {name:'CLK ↓',wave:'N...'},
  {name:'CLK ↑',wave:'P...'},
  {name:'ENABLE',wave:'01.0'},
  {name:'BUS',wave:'=6=9',data:[0,'Vị trí khung dữ liệu thứ hai',false,'Kết thúc']},
  {name:'OUT',wave:'z.x0'},
];
await fs.writeFile(path.join(out,'source.json'),JSON.stringify({signals},null,2));
const browser = await chromium.launch({channel:'chrome'});
const rows = [];
try {
  for (const [width,height] of [[960,540],[360,640]]) for (const dark of [false,true]) {
    const page=await browser.newPage({viewport:{width,height},offline:true});
    await page.setContent('<meta charset="utf-8"><body style="margin:12px"><main id="sim" style="width:100%;height:80vh"></main>');
    await page.addScriptTag({content:js});
    const result=await page.evaluate(({signals,dark})=>{
      const host=document.querySelector('#sim');
      document.body.style.background=dark?'#0b1324':'#fff';
      const draw=opts=>WaveViz.timing(host,opts);
      const viz=draw({title:'Giản đồ xung và bus dữ liệu',signals,isDark:dark});
      const svg=host.querySelector('svg'), g=[...svg.querySelectorAll(':scope > g')];
      const y=(el)=>el.getAttribute('points').split(' ').map(s=>Number(s.split(',')[1]));
      const polarity=g.slice(0,2).map(group=>[...group.querySelectorAll('polygon')].map(p=>{const [tip,base]=y(p);return Math.sign(base-tip);}));
      const labels=host.textContent;
      const busPolygons=g[3].querySelectorAll('polygon').length;
      const busValues=[...g[3].querySelectorAll('text')].map(node=>{
        const ref=node.getAttribute('data-wave-ref');
        if (!ref)return node.textContent;
        const entry=svg.querySelector('text[data-wave-legend="'+ref.slice(1)+'"]');
        return entry?.textContent?.slice(ref.length+1);
      });
      const grid=[...svg.querySelectorAll(':scope > line[stroke-dasharray]')].map(l=>Number(l.getAttribute('x1')));
      const cursor=svg.querySelector('[data-wave-cursor]') ?? svg.lastElementChild;
      const positions=[0,.5,1,.25,0,1].map(p=>{viz.setProgress(p);return Number(cursor.getAttribute('x1'));});
      const enable=[...g[2].querySelectorAll('line')].filter(l=>l.getAttribute('x1')!==l.getAttribute('x2')).map(l=>['x1','x2','y1'].map(k=>+l.getAttribute(k)));
      const clocks=g.slice(0,2).map(group=>[...group.querySelectorAll('path')].map(el=>el.getAttribute('d').match(/-?[\d.]+/g).map(Number)));
      const captured={polarity,labels,busValues,busPolygons,grid,positions,enable,clocks};
      return captured;
    },{signals,dark});
    await page.screenshot({path:path.join(out,phase+'-'+width+'-'+(dark?'dark':'light')+'.png')});
    const invalid=await page.evaluate(()=>{
      function probe(opts){
        try{ WaveViz.timing('#sim',opts);return document.querySelector('#sim').textContent; }
        catch(e){return 'ERROR '+e.message;}
      }
      return {empty:probe({signals:[]}),invalid:probe({signals:[{name:'A',wave:'0?1'}]}),missing:probe({})};
    });
    rows.push({width,height,dark,...result,invalid});
    if(phase==='after'){
      assert.deepEqual(result.polarity,[Array(4).fill(-1),Array(4).fill(1)]);
      assert.equal(result.busPolygons,4);
      assert.deepEqual(result.busValues,['0','Vị trí khung dữ liệu thứ hai','false','Kết thúc']);
      const [x0,x1]=result.grid,w=x1-x0;
      assert.deepEqual(result.positions,[0,2,4,1,0,4].map(t=>x0+t*w));
      const enable=result.enable;
      assert.deepEqual(enable.map(([left,right])=>[(left-x0)/w,(right-x0)/w]),[[0,1],[1,3],[3,4]]);
      assert(enable[1][2]<enable[0][2] && enable[2][2]===enable[0][2]);
      for(const [i,clock] of result.clocks.entries()){
        assert.equal(clock.length,4);
        for(const [k,points] of clock.entries()){
          assert.deepEqual(points.filter((_,j)=>j%2===0).map(x=>(x-x0)/w),[k,k,k+.5,k+.5,k+1]);
          assert.equal(Math.sign(points[3]-points[1]),i===0?1:-1);
        }
      }
      assert(!invalid.empty.includes('MOSI') && !invalid.missing.includes('MOSI'));
      assert(invalid.invalid.startsWith('ERROR'));
    }
    await page.close();
  }
} finally {await browser.close();}
await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(rows,null,2));
