import path from 'node:path';
import { chromium } from 'playwright-core';
import { expect, it } from 'vitest';
import { closeBrowserH5Verifier, verifyH5InBrowser } from './browser-h5-verifier';

const visual = it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1');
const bars = [
  {t:'A',open:10,high:14,low:8,close:12},
  {t:'B',open:12,high:19,low:11,close:18},
  {t:'C',open:18,high:19,low:5,close:6},
  {t:'D',open:6,high:12,low:5,close:12},
];

visual('plots only complete OHLC observations and full source-requested SMA windows', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH ||
    (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined)});
  try {
    const page = await browser.newPage();
    await page.setContent('<div id="chart" style="width:540px;height:310px"></div>');
    await page.addScriptTag({path:path.resolve('public/vendor/finance-viz.js')});
    const result = await page.evaluate(bars => {
      const draw = (window as unknown as {FinanceViz:{candlestick:(id:string, opts:object)=>{setProgress:(p:number)=>void}}}).FinanceViz.candlestick;
      const chart = document.querySelector('#chart')!;
      function plot(candles: typeof bars, maPeriod?:number) {
        const controller = draw('#chart',{candles,maPeriod});
        controller.setProgress(1);
        return {count:chart.querySelectorAll('g title').length,path:chart.querySelector('path')?.getAttribute('d'),
          dots:chart.querySelectorAll('circle').length,text:chart.textContent};
      }
      const full = plot(bars,3);
      const path = chart.querySelector('path')!;
      const pts = [path.getPointAtLength(0),path.getPointAtLength(path.getTotalLength())];
      // The first two SMA(3) values equal 12, the high of candle D.
      const wicks = Array.from(chart.querySelectorAll('g line'));
      const delta = pts.map((pt,i)=>[pt.x-Number(wicks[i+2].getAttribute('x1')), pt.y-Number(wicks[3].getAttribute('y1'))]);
      const one = plot(bars.slice(0,1),3), dot = plot(bars.slice(0,3),3), omitted = plot(bars);
      const gap = plot([{...bars[0],open:0,low:0}]);
      const range = plot(Array.from({length:12},()=>bars[0]),12);
      const invalid = [[],[{...bars[0],high:null}],[{...bars[0],high:8}],[{...bars[0],low:20}], [null]];
      const errors = invalid.map(candles=>{try {draw('#chart',{candles});return '';} catch(e){return String(e);}});
      return {full,delta,one,dot,omitted,gap,range,errors};
    },bars);
    for(const [dx,dy] of result.delta){expect(Math.abs(dx)).toBeLessThan(.1);expect(Math.abs(dy)).toBeLessThan(.1);}
    expect(result.one.count).toBe(1);
    expect(result.one.text).toContain('chưa đủ phiên');
    expect(result.one.path).toBeUndefined();
    expect(result.dot.dots).toBe(1);
    expect(result.range.dots).toBe(1);
    expect(result.omitted.text).not.toMatch(/MA\(|VN30|FPT/);
    expect(result.gap.text).not.toContain('%');
    expect(result.errors.every(s=>s.includes('FinanceViz.candlestick'))).toBe(true);
    await page.evaluate(rows=>{
      const w = window as unknown as {probe?:{setProgress:(p:number)=>void}; FinanceViz:{candlestick:(id:string,options:object)=>{setProgress:(p:number)=>void}}};
      w.probe = w.FinanceViz.candlestick('#chart',{candles:rows,maPeriod:3,title:'Bốn phiên cổ phiếu giả định (đơn vị: điểm)'});
    },bars);
    for (const [width,height,portrait] of [[390,693,true],[960,540,false]] as const) {
      await page.setViewportSize({width,height});
      const snapshot = await page.evaluate(()=>{
        const host = document.querySelector('#chart') as HTMLElement;
        host.style.width = '92vw';
        (window as unknown as {probe:{setProgress:(p:number)=>void}}).probe.setProgress(1);
        const svg = host.querySelector('svg')!;
        return {portrait:svg.hasAttribute('data-studio-portrait-layout'), title:Array.from(svg.querySelectorAll('text'),t=>t.textContent).join(' '),
          sessions:svg.querySelectorAll('[data-ohlc-session]').length};
      });
      expect(snapshot.portrait).toBe(portrait);
      expect(snapshot.title).toContain('Bốn phiên cổ phiếu giả định (đơn vị: điểm)');
      expect(snapshot.sessions).toBe(4);
    }
  } finally {await browser.close();}
});

visual('retains contract failures when an authored scene catches a bad candle', async () => {
  try {
    const html = '<!doctype html><html><body><main class="h5-stage"><h1>Nến OHLC</h1><div class="h5-body"><div id="sim" style="height:220px;width:90%"></div></div></main><script>try{FinanceViz.candlestick("#sim",{candles:[{o:10,h:8,l:7,c:12}]})}catch(e){};window.__seek=()=>{};</script></body></html>';
    const result = await verifyH5InBrowser({html,forceRun:true,checkBothAspectRatios:true});
    expect(result.skipped).toBeFalsy();
    expect(new Set(result.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport))).toEqual(new Set(['16:9','9:16']));
  } finally {await closeBrowserH5Verifier();}
},30000);
