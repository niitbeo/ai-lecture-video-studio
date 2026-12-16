import {chromium} from 'playwright-core';
import {applyThemeToH5Html} from '@/core/video-dsl';
import {expect,it,afterAll} from 'vitest';
import {citedMarket,marketSource,sourceMarketScene} from '@/core/market-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const source='Nội suy tuyến tính giữa các dòng.\nP | Qd | Qs\n0 | 100 | 0\n4 | 80 | 20\n10 | 20 | 80\nGiá trần: 9';
const ref=marketSource(source)!;
it('reads the declared model, policy, units and scoped table without merging separate markets',()=>{
  expect(ref).toEqual({schedule:[{price:0,demand:100,supply:0},{price:4,demand:80,supply:20},{price:10,demand:20,supply:80}],priceCeiling:9});
  expect(marketSource(source.replace('Nội suy tuyến tính','Dữ liệu quan sát'))).toBeUndefined();
  expect(marketSource(source.replace('Nội suy','Không dùng nội suy'))).toEqual({invalid:true});
  expect(marketSource(source+'\nGiá sàn: 4')).toEqual({invalid:true});
  expect(citedMarket(source,source.replace('trần: 9','sàn: 0'))).toMatchObject({priceFloor:0});
  expect(marketSource(source+'\nĐơn vị lượng: thùng')).toMatchObject({xLabel:'Lượng (thùng)'});
});
afterAll(closeBrowserH5Verifier);
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks real curves, intersections, labels and nonbinding policies at both aspect ratios',async()=>{
  for (const policy of ['Giá trần: 4','Giá sàn: 9','Giá sàn: 0','Giá trần: 7']){
    const inputs=marketSource(source.replace('Giá trần: 9',policy)+'\nĐơn vị lượng: thùng');
    const html=sourceMarketScene('Bảng cung cầu',inputs)!;
    const audit=await verifyH5InBrowser({html,expectedMarket:inputs,themeId:'cream-editorial',checkBothAspectRatios:true,forceRun:true,beatDurationMs:20000});
    expect(audit.skipped).not.toBe(true);
    expect(audit.ok,JSON.stringify(audit.issues)).toBe(true);
  }
  const schedule='invalid' in ref?[]:ref.schedule;
  for(const [opts,edit,valid] of [
    [ref,'',true],
    [{schedule,priceFloor:9},'',false],
    [{schedule:schedule.map((r,i)=>i===0?{...r,demand:91}:r),priceCeiling:9},'',false],
    [ref,'document.querySelector("[data-market-point=equilibrium]").setAttribute("cx",55)',false],
    [ref,'document.querySelector("[data-market-label=policy]").textContent="Thiếu hụt: 40"',false],
    [{priceCeiling:true},'',false],
  ] as const){
    const html='<html><body><main class="h5-stage"><div id="market" style="height:70vh;width:100%"></div></main><script>const c=FinanceViz.marketEquilibrium("#market",'+JSON.stringify(opts)+'); window.__seek=p=>{c.setProgress(p);'+edit+'};</script></body></html>';
    const audit=await verifyH5InBrowser({html,expectedMarket:ref,themeId:'cream-editorial',checkBothAspectRatios:true,forceRun:true,beatDurationMs:20000});
    expect(audit.skipped).not.toBe(true);
    if(valid)expect(audit.ok,JSON.stringify(audit.issues)).toBe(true);
    else expect(new Set(audit.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport))).toEqual(new Set(['16:9','9:16']));
  }
},90000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('lets the market renderer use the full-height plot area after the Studio portrait layout runs',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:540,height:960}});
    await page.route('**/*',route=>{
      const file=new URL(route.request().url()).pathname;
      return file.startsWith('/vendor/')?route.fulfill({path:'public'+file}):route.abort();
    });
    const html=applyThemeToH5Html(sourceMarketScene('Bảng cung cầu',ref)!,'cream-editorial',{
      aspectRatio:'9:16',mathVendorBaseUrl:'http://localhost/vendor',gsapUrl:'http://localhost/vendor/gsap.min.js'});
    await page.setContent(html);
    await page.locator('[data-market-plot]').waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-market-plot]')!.getBoundingClientRect().height>innerHeight*.50);
    await page.evaluate(()=>{(window as Window & {__seek?:(p:number)=>void}).__seek?.(.8);});
    await page.waitForTimeout(500);
    expect(await page.locator('[data-market-plot]').evaluate(el=>el.getBoundingClientRect().height/innerHeight)).toBeGreaterThan(.50);
  }finally{await browser.close();}
},45000);
