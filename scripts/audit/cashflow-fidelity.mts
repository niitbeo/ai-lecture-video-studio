import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {computeNpvIrr} from '../../src/core/domain-validators';
const phase=process.argv[2],d=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/cashflows');
assert(['before','after'].includes(phase));
const browser=await chromium.launch({channel:'chrome'});
const results=[];
try{
 for(const [width,height] of [[960,540],[360,640]]){
  const p=await browser.newPage({viewport:{width,height}});
  await p.setContent('<style>body{margin:0}#chart{width:100vw;height:100vh}</style><main id="chart"></main>');
  await p.addScriptTag({path:path.resolve('public/vendor/finance-viz.js')});
  for(const isDark of phase==='after'?[false,true]:[false]) for(const [name,cfs,rate,irr,npv] of [
   ['IRR dương lớn',[-100,500],0,400,400],
   ['IRR âm',[-100,10],0,-90,-90],
   ['Dòng tiền đổi dấu hai lần',[-100,230,-132],0,null,-2],
   ['Chiết khấu âm, kỳ bằng 0, phần thập phân',[-1.25,0,2.5],-50,41.42,8.75],
   ['Giá trị bằng nhau ở kỳ 0 và kỳ 2',[-1,0,1],0,0,0],
   ['Không có vốn ban đầu',[0,10,-8],0,-20,2],
   ['Thiếu dữ liệu',undefined,undefined,null,null],
   ['Thiếu lãi suất',[-100,110],undefined,null,null]
  ] as const){
   const chart=await p.evaluate(({cfs,rate,name,isDark})=>{
    const host=document.querySelector('#chart')!;host.innerHTML='';(window as any).__H5_CONTRACT_ERRORS__=[];
    const ctl=(window as any).FinanceViz.npvCashflow(host,{title:name,isDark,cashflows:cfs,ratePct:rate,unit:' triệu đồng'});
    ctl.setProgress(.4);const mid=host.innerHTML;ctl.setProgress(1);ctl.setProgress(.4);const repeat=mid===host.innerHTML;ctl.setProgress(1);
    return {text:host.textContent,metrics:ctl.metrics,errors:(window as any).__H5_CONTRACT_ERRORS__,repeat};
   },{cfs,rate,name,isDark});
   const core=cfs && rate!==undefined?computeNpvIrr([...cfs],rate):null;
   results.push({width,height,isDark,name,chart,core});
   if(name.startsWith('Chiết khấu'))await p.screenshot({path:path.join(d,phase+'-'+width+(isDark?'-dark':'')+'.png')});
   if(phase==='after'){
    if(npv===null)assert(chart.errors.length && !chart.metrics && !chart.text?.includes('NPV dương'));
    else{assert.equal(core?.irrPct,irr);assert.equal(core?.npv,npv);assert.equal(chart.metrics.irrPct,irr);assert.equal(chart.metrics.npv,npv);assert(chart.repeat);}
   }
  }
  if(phase==='after'){
    const siblings=await p.evaluate(()=>{
      const host=document.querySelector('#chart')!;
      const finance=(window as any).FinanceViz;
      finance.tAccountLedger(host,{accounts:[{code:'TK',name:'Thử',debits:[{amount:8}],credits:[{amount:8}]}]}).setProgress(1);
      const account=host.textContent?.includes('CÂN BẰNG');
      finance.incoterms(host,{term:'DAP'}).setProgress(1);
      return {account,shipping:host.textContent?.includes('DAP')};
    });
    assert.deepEqual(siblings,{account:true,shipping:true});
  }
  await p.close();
 }
}finally{await browser.close();}
await fs.writeFile(path.join(d,phase+'.json'),JSON.stringify(results,null,2)+'\n');
