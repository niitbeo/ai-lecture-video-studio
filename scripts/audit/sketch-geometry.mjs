import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const out = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/sketch');
await fs.mkdir(out, {recursive: true});
const browser = await chromium.launch({channel: 'chrome'});
const rows = [];
const before = process.argv[2];
try {
  const asset = await browser.newPage();
  const script = before ? await fs.readFile(before, 'utf8') : await fetchAsset('sketch-engine.js');
  async function fetchAsset(name) {
    const response = await asset.request.get('http://127.0.0.1:3100/vendor/' + name);
    assert.equal(response.status(), 200);
    const content = await response.text();
    assert.equal(content, await fs.readFile('public/vendor/' + name, 'utf8'));
    return content;
  }
  const rough = await fetchAsset('rough.js');
  for (const phone of [false,true]) {
    for (const ink of [false,true]) {
      const page = await browser.newPage({offline:true,viewport:phone ? {width:360,height:640} : {width:960,height:540}});
      await page.setContent('<style>*{box-sizing:border-box}body{margin:0;background:' + (phone ? '#101622' : '#fff') + '}#sim{width:100vw;height:100vh}</style><div id="sim"></div>');
      if (ink) await page.addScriptTag({content:rough});
      await page.addScriptTag({content:script});
      const geometry = await page.evaluate(() => {
        const svg = () => document.querySelector('svg');
        const rect = (el) => {const {x,y,width,height}=el.getBBox();return {x,y,width,height}};
        const clear = () => document.querySelector('#sim').replaceChildren();
        const g = SketchViz.drawGoldenRatio('#sim',{title:'Chia hình chữ nhật vàng',width:300,height:300,steps:8});
        g.setProgress(1);
        const outer = rect(g.group.firstElementChild);
        const squares = [...g.group.querySelectorAll('.fibo-sq')].map(rect);
        const replay = [0,.5,1,.5,1].map(p => {g.setProgress(p);return g.group.innerHTML});
        const repeat = replay[1]===replay[3] && replay[2]===replay[4] && replay[0]!==replay[2];
        clear();
        const rc = SketchViz.create('#sim');
        const vp = [[45,90],[550,90]];
        const grid = SketchViz.drawPerspectiveGrid(rc,'#sim',{vpLeft:vp[0],vpRight:vp[1],showLabels:true});
        const box = SketchViz.drawPerspectiveBox(rc,'#sim',{title:'Dựng khối theo hai điểm tụ của lưới'});
        box.setProgress(1);
        const markerCenters = [...grid.group.querySelectorAll('circle')].map(e=>[e.cx.baseVal.value,e.cy.baseVal.value]);
        const rays = [...grid.group.querySelectorAll('path')].map(e=>e.getAttribute('d'));
        const faces = [...box.group.children].filter(e=>e.tagName==='path' && /Z$/i.test(e.getAttribute('d'))).map(e=>e.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number));
        const textOffscreen = [...svg().querySelectorAll('text')].filter(t=>{
          const b=rect(t),v=svg().viewBox.baseVal;
          return b.x < -1 || b.y < -1 || b.x+b.width > v.width+1 || b.y+b.height > v.height+1;
        }).map(t=>t.textContent);
        const modes = {};
        let diagonals;
        for (const mode of ['diagonal','golden','rule-of-thirds']) {
          clear();
          const v=SketchViz.drawGoldenRatio('#sim',{mode,title:'Bài tập quy tắc 1/3'});
          modes[mode]=v.group.classList.value;
          if (modes[mode]==='sketch-dynamic-symmetry' && !window.rough) {
            diagonals=[...v.group.querySelectorAll('path')].map(e=>e.getAttribute('d')).filter(d=>/^M .* L /.test(d));
          }
        }
        return {outer,squares,repeat,vp,markerCenters,modes,diagonals,rays:window.rough?[]:rays,faces,textOffscreen};
      });
      if (!before) {
        assert.ok(geometry.repeat);
        assert.deepEqual(geometry.modes,{diagonal:'sketch-dynamic-symmetry',golden:'sketch-golden-ratio','rule-of-thirds':'sketch-rule-of-thirds'});
        assert.deepEqual(geometry.textOffscreen,[]);
        if (ink) {
          const {width,height}=geometry.outer;
          assert.ok(Math.abs(width/height - (1+Math.sqrt(5))/2)<.08);
          for (const [i,s] of geometry.squares.entries()) {
            assert.ok(Math.abs(s.width-height*Math.pow((Math.sqrt(5)-1)/2,i))<8);
          }
        } else {
          const {width:w,height:h} = geometry.outer;
          assert.ok(Math.abs(w/h - (1+Math.sqrt(5))/2)<1e-6);
          for (const [i,s] of geometry.squares.entries()) {
            assert.ok(Math.abs(s.width-s.height)<.001);
            assert.ok(Math.abs(s.width/h - Math.pow((Math.sqrt(5)-1)/2,i))<.001);
          }
          assert.deepEqual(geometry.markerCenters, geometry.vp);
          const [,primary,...reciprocals] = geometry.diagonals.map(d=>d.match(/-?\d+(?:\.\d+)?/g).map(Number));
          assert.equal(reciprocals.length,2);
          const [px,py,qx,qy]=primary;
          for(const [ax,ay,bx,by] of reciprocals){
            assert.ok(Math.abs((qx-px)*(bx-ax)+(qy-py)*(by-ay))<.001);
            assert.ok(Math.abs((qx-px)*(by-py)-(qy-py)*(bx-px))<.001);
          }
          const [horizon,...rays] = geometry.rays.map(d=>d.match(/-?\d+(?:\.\d+)?/g).map(Number));
          assert.equal(horizon[1],90);
          assert.equal(horizon[3],90);
          assert.equal(rays.length,8);
          rays.forEach((ray,i)=>assert.deepEqual(ray.slice(0,2),geometry.markerCenters[i%2]));
          const sides=geometry.faces.slice(-2);
          assert.equal(sides.length,2);
          for(const [i,[a,b,c,d,e,f,g,h]] of sides.entries()){
            const [x,y]=geometry.markerCenters[i];
            for(const [x1,y1,x2,y2] of [[a,b,c,d],[g,h,e,f]]){
              const distance=Math.abs((x2-x1)*(y1-y)-(y2-y1)*(x1-x))/Math.hypot(x2-x1,y2-y1);
              assert.ok(distance<.001,'Cạnh phải đi qua điểm tụ trên hình');
            }
          }
        }
        await page.evaluate(()=>{
          const clear=()=>document.querySelector('#sim').replaceChildren();
          for(const params of [{steps:Infinity},{height:NaN},{steps:-1}]){
            clear();
            try { SketchViz.drawGoldenRatio('#sim',params); } catch(e){if(e instanceof RangeError) continue;throw e}
            throw Error('Đã nhận đầu vào sai');
          }
          clear();
          const grid=SketchViz.drawPerspectiveGrid('#sim',{vpLeft:[40,100],vpRight:[410,100]});
          try {SketchViz.drawPerspectiveBox('#sim',{vpLeft:[50,100]})}catch(e){if(e instanceof RangeError) return;throw e}
          throw Error('Điểm tụ mâu thuẫn');
        });
        if(ink) {
          for(const [name,method,options] of [
            ['perspective','drawPerspectiveBox',{mode:'birds-eye',title:'Nhìn khối hộp từ trên cao'}],
            ['golden','drawGoldenRatio',{title:'Chia hình chữ nhật vàng',width:300,height:300}],
            ['diagonal','drawGoldenRatio',{title:'Bố cục tác phẩm',mode:'diagonal'}],
          ]){
            await page.evaluate(([method,opts])=>{
              document.querySelector('#sim').replaceChildren();
              SketchViz[method]('#sim',opts).setProgress(1);
            },[method,options]);
            await page.screenshot({path:path.join(out,name+(phone?'-phone':'-wide')+'.png')});
          }
        }
      }
      rows.push({phone,ink,...geometry});
      await page.close();
    }
  }
  await fs.writeFile(path.join(out,before?'before.json':'after.json'),JSON.stringify(rows,null,2)+'\n');
} finally { await browser.close(); }
