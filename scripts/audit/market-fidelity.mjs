import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright-core';

const phase=process.argv[2],out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/market');
assert(['before','after'].includes(phase));
const schedule=[{price:0,supply:0,demand:100},{price:4,supply:20,demand:80},{price:10,supply:80,demand:20}];
const cases=[
 ['supplyDemand',{schedule,priceCeiling:{value:4}},'Thiếu hụt: 60'],
 ['marketEquilibrium',{schedule,priceFloor:{value:9}},'Dư thừa: 40'],
 ['supplyDemand',{schedule,priceCeiling:{value:9}},'Không ràng buộc'],
 ['marketEquilibrium',{schedule,priceFloor:0},'Không ràng buộc'],
 ['supplyDemand',{schedule,priceCeiling:{value:7}},'Tại cân bằng'],
 ['marketEquilibrium',{priceFloor:{label:'P_min'}},'Minh họa định tính'],
 ['supplyDemand',{schedule:[]},'error'],
 ['supplyDemand',{schedule,priceFloor:{value:12}},'error'],
 ['marketEquilibrium',{priceCeiling:{value:4}},'error'],
 ['supplyDemand',{schedule:schedule.slice().reverse(),title:'Đối chiếu đường cung và đường cầu sau khi thay đổi mức giá, giữ cả điều kiện của chính sách và từ phủ định ở cuối câu',xLabel:'Lượng hàng trao đổi (thùng trong một tuần)'},'từ phủ định ở cuối câu'],
 ['marketEquilibrium',{schedule:[{price:0,supply:0,demand:12},{price:6,supply:6,demand:0}],priceCeiling:0},'Thiếu hụt: 12'],
 ['supplyDemand',{schedule:[{price:0,supply:0,demand:20},{price:10,supply:5,demand:15}]},'error'],
 ['marketEquilibrium',{schedule:[{price:0,supply:1,demand:1},{price:1,supply:1,demand:1}]},'error'],
 ['supplyDemand',{schedule:[schedule[0],schedule[0]]},'error'],
 ['marketEquilibrium',{schedule:[schedule[0],{price:4,demand:120,supply:20}]},'error'],
 ['supplyDemand',{schedule,priceFloor:3,priceCeiling:7},'error']
];
const browser=await chromium.launch({channel:'chrome'}),result=[];
try{
 for(const [width,height] of [[960,540],[360,640]])for(const isDark of [false,true]){
  const page=await browser.newPage({viewport:{width,height}});
  await page.setContent('<style>body{margin:0}#panel{width:100vw;height:100vh}</style><div id="panel"></div>');
  await page.addScriptTag({path:path.resolve('public/vendor/finance-viz.js')});
  for(const [index,[method,opts,expected]] of cases.entries()){
   const data=await page.evaluate(({method,opts,isDark})=>{
    window.__H5_CONTRACT_ERRORS__=[];
    const host=document.querySelector('#panel'),c=FinanceViz[method](host,{...opts,isDark});
    const snap=p=>{c.setProgress(p);return host.innerHTML};
    const mid=snap(.5);snap(1);const sameMid=mid===snap(.5);snap(1);
    return {text:host.textContent,errors:window.__H5_CONTRACT_ERRORS__,sameMid,negative:[...host.querySelectorAll('rect')].some(e=>Number(e.getAttribute('height'))<0)};
   },{method,opts,isDark});
   if(index<2)await page.screenshot({path:path.join(out,[phase,method,width,isDark?'dark':'light'].join('-')+'.png')});
   result.push({width,height,isDark,method,index,expected,...data});
  }
  await page.close();
 }
 await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(result,null,2));
 if(phase==='after')for(const row of result){assert(!row.negative && row.sameMid);assert(row.expected==='error'?row.errors.length:row.text.includes(row.expected),JSON.stringify(row));}
}finally{await browser.close()}
