import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright-core';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/groups');
const browser=await chromium.launch({channel:'chrome'});
const rows=[{label:'Kho A',count:0},{label:'Kho B',count:21.5},{label:'Kho C',count:.5},{label:'Kho D',count:4},{label:'Kho E',count:null}].map(r=>({...r,unit:'kg'}));
const results=[];
try {
  if(process.argv[2]){
    const page=await browser.newPage();
    await page.setContent('<div id="sim"></div>');await page.addScriptTag({path:process.argv[2]});
    const before=await page.evaluate(rows=>{
      SimViz.isotypeGrid('#sim',{groups:rows}).setProgress(1);
      return [...document.querySelectorAll('svg > text')].map(t=>t.textContent);
    },rows);
    assert.ok(before.includes('8 kg')&&before.includes('20 kg')&&!before.includes('Kho E'));
    await fs.writeFile(path.join(out,'before.json'),JSON.stringify(before,null,2));await page.close();
  }
  for(const phone of [false,true]){
    const page=await browser.newPage({offline:true,viewport:phone?{width:360,height:640}:{width:960,height:540}});
    await page.setContent('<style>*{box-sizing:border-box}body{margin:0}#s{height:100vh;width:100vw}</style><div id="s"></div>');
    await page.addScriptTag({path:path.resolve('public/vendor/sim-viz.js')});
    const grid=await page.evaluate(({rows,phone})=>{
      const v=SimViz.isotypeGrid('#s',{title:'Khối lượng tại các kho',icon:'coin',groups:rows,dark:phone});
      const read=p=>{
        v.setProgress(p);
        return [...document.querySelectorAll('[data-isotype-row]')].map(row=>({
          label:row.dataset.isotypeRow,text:row.querySelector('[data-isotype-value]').textContent,
          icons:[...row.querySelectorAll('[data-icon-fraction]')].map(icon=>{
            const parts=icon.querySelectorAll('ellipse'),ink=parts[0].getBBox(),cut=icon.querySelector('clipPath rect');
            return {fraction:cut ? cut.getBBox().width/ink.width : 1, transform:parts[0].parentElement.getAttribute('transform')};
          })
        }));
      };
      return {scale:document.querySelector('[data-units-per-icon]').dataset.unitsPerIcon,
        frames:[0,.3,1,.3,1].map(read)};
    },{rows,phone});
    assert.equal(grid.scale,'2');assert.deepEqual(grid.frames[1],grid.frames[3]);assert.deepEqual(grid.frames[2],grid.frames[4]);
    for(const [i,r] of grid.frames[2].entries()){
      assert.equal(r.label,rows[i].label);
      assert.equal(r.text,rows[i].count==null?'Chưa có số liệu':rows[i].count+' kg');
      assert.ok(Math.abs(r.icons.reduce((sum,icon)=>sum+icon.fraction*2,0)-(rows[i].count??0))<1e-5);
      assert.ok(r.icons.every(x=>x.transform==='scale(1.000)'));
    }
    await page.screenshot({path:path.join(out,phone?'grid-phone.png':'grid-wide.png')});
    const agents=await page.evaluate(()=>{
      const groups=[{label:'A',startPct:20,endPct:0,color:'#dd2222'},{label:'B',startPct:30,endPct:50,color:'#22aa22'},{label:'C',startPct:50,endPct:50,color:'#2244aa'}];
      const v=SimViz.agentSim('#s',{title:'Chuyển dịch giữa ba nhóm',groups,count:7,seed:0});
      const ctx=document.querySelector('canvas').getContext('2d');
      const arc=ctx.arc.bind(ctx),fillText=ctx.fillText.bind(ctx);
      let labels,counts;
      ctx.arc=function(x,y,r,...args){
        if(r===5.6)counts[groups.findIndex(g=>g.color===ctx.fillStyle)]++;
        return arc(x,y,r,...args);
      };
      ctx.fillText=function(s,...rest){labels.push(s);return fillText(s,...rest)};
      return [0,.35,1,.35,0,1].map(p=>{
        labels=[];counts=[0,0,0];v.setProgress(p);return {counts,labels};
      });
    });
    assert.deepEqual(agents[0].counts,[1,2,4]);assert.deepEqual(agents[2].counts,[0,4,3]);
    assert.ok(agents[2].labels.includes('A: 0%')&&agents[2].labels.includes('B: 50%'));
    assert.deepEqual(agents[0],agents[4]);assert.deepEqual(agents[1],agents[3]);
    await page.screenshot({path:path.join(out,phone?'agents-phone.png':'agents-wide.png')});
    const legacy=await page.evaluate(()=>{
      const name='Nhóm kiểm kê có tên dài để xác định đầy đủ từng lô hàng trong học liệu';
      const note='Đối chiếu số lượng theo phiếu xuất kho tại thời điểm đã ghi.';
      SimViz.isotypeGrid('#s',{items:[{title:name,count:14,display:'70%',note},{title:'B',count:8,display:'40%'}]});
      const row=document.querySelector('[data-isotype-row]');
      const read=t=>[...t.querySelectorAll('tspan')].map(span=>span.textContent).join(' ');
      return {name,note,shown:[...row.querySelectorAll('text')].map(read),
        values:[...document.querySelectorAll('[data-isotype-value]')].map(el=>el.textContent)};
    });
    assert.ok(legacy.shown.includes(legacy.name)&&legacy.shown.includes(legacy.note));
    assert.deepEqual(legacy.values,['70 %','40 %']);
    for(const [method,options] of [['isotypeGrid',{}],['isotypeGrid',{groups:[{count:-1}]}],['isotypeGrid',{groups:[{count:' '}]}],['agentSim',{}],['agentSim',{groups:[{startPct:0,endPct:99}]}],['agentSim',{groups:[{startPct:110,endPct:100}]}],['agentSim',{groups:[{startPct:25,endPct:82},{startPct:45,endPct:58},{startPct:70,endPct:30}]}],['isotypeGrid',{groups:[{count:1,unit:'kg'},{count:2,unit:'tấn'}]}],['isotypeGrid',{groups:[{count:1,unit:'kg',display:'5 kg'}]}]]){
      await assert.rejects(page.evaluate(([method,options])=>SimViz[method]('#s',options),[method,options]),/SimViz/);
    }
    results.push({phone,grid,agents,legacy});await page.close();
  }
  await fs.writeFile(path.join(out,'chrome.json'),JSON.stringify(results,null,2));
} finally {await browser.close()}
