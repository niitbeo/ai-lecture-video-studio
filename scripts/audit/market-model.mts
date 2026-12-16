import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {marketMatches} from '../../src/server/market-proof';
import type {MarketSource} from '../../src/core/market-source';

const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/market');
const browser=await chromium.launch({channel:'chrome'}),records=[];
try {
  for(const [w,h] of [[960,540],[360,640]]){
    const page=await browser.newPage({viewport:{width:w,height:h}});
    await page.setContent('<style>body{margin:0}#market{width:100vw;height:100vh}</style><main id="market"></main>');
    await page.addScriptTag({path:path.resolve('public/vendor/finance-viz.js')});
    await page.evaluate('globalThis.__name = fn => fn');
    // price, demand, supply. These include endpoint crossings, flat sections, fractions and irregular intervals.
    for(const [scenario,table] of [
      ['Giá cân bằng bằng 0',[[0,30,30],[3,18,45],[8,6,66]]],
      ['Cân bằng ở quan sát cuối',[[2,25,0],[3,22,2],[8,12,12]]],
      ['Số thập phân',[[0,4.5,0],[1.5,3.5,1],[4,1,6.5]]],
      ['Đường cung đi ngang rồi tăng',[[0,160,15],[1,140,15],[5,60,35],[12,11,88]]],
      ['Đường cầu đi ngang',[[1,24,5],[4,24,10],[8,14,17]]],
    ] as const){
      const schedule=table.map(([price,demand,supply])=>({price,demand,supply}));
      const pMin=schedule[0].price,pMax=schedule.at(-1)!.price;
      for(const key of ['priceCeiling','priceFloor'] as const)for(const fraction of [0,.25,.5,.75,1]){
        const ref:MarketSource={schedule,[key]:pMin+(pMax-pMin)*fraction};
        await page.evaluate(ref=>{
          const c=(window as any).FinanceViz.supplyDemand('#market',ref);c.setProgress(1);
        },ref);
        const matches=await page.evaluate(marketMatches,ref);
        records.push({scenario,w,h,key,price:pMin+(pMax-pMin)*fraction,matches});
      }
    }
    await page.close();
  }
}finally{await browser.close();}
await fs.writeFile(path.join(out,'model-cases.json'),JSON.stringify(records,null,2)+'\n');
assert.deepEqual(records.filter(x=>!x.matches),[]);
