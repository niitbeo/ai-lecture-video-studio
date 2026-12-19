import {expect,it} from 'vitest';
import {chromium} from 'playwright-core';
import {applyThemeToH5Html} from '@/core/video-dsl';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('distinguishes velocity endpoints from dangling diagram arrows and checks dense default grids',async()=>{
  const run=async(html:string)=>verifyH5InBrowser({html:'<!doctype html><html><head></head><body><main class="h5-stage"><div class="h5-body">'+html+'</div></main></body></html>',forceRun:true,checkBothAspectRatios:true});
  try {
    const plot=await run('<svg id="plot" viewBox="0 0 640 400" style="width:90vw"></svg><script>const ax=MathViz.createAxes2D("#plot",{xRange:[0,1.5],yRange:[0,100]});MathViz.plotFunction(ax,x=>60*x);window.__seek=()=>{}</script>');
    const velocity=await run('<div id="vel" style="width:90vw;height:60vh"></div><script>const v=PhysicsViz.vectorDiagram("#vel",{vectors:[{fx:60,fy:0,label:"A"},{fx:40,fy:0,label:"B"}],showResultant:false});window.__seek=p=>v.setProgress(p)</script>');
    for(const result of [plot,velocity]){
      expect(result.skipped).toBeFalsy();
      expect(result.issues.filter(i=>/JS_RUNTIME_ERROR|SVG_DANGLING_ARROW|SVG_TEXT_COLLISION|VENDOR_CONTRACT_ERROR/.test(i.code))).toEqual([]);
    }
    const bad=await run('<svg viewBox="0 0 500 300" style="width:90vw"><defs><marker id="tip" markerWidth="6" markerHeight="6"><path d="M0 0L6 3L0 6Z"/></marker></defs><rect x="20" y="90" width="70" height="50"/><rect x="340" y="225" width="80" height="50"/><line x1="90" y1="115" x2="200" y2="115" stroke="black" stroke-width="3" marker-end="url(#tip)"/></svg><script>window.__seek=()=>{}</script>');
    expect(bad.issues.map(i=>i.code)).toContain('SVG_DANGLING_ARROW');
  } finally{await closeBrowserH5Verifier()}
},60000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps a landscape plot between its wrapped legend and its caption', async () => {
  const html = `<!doctype html><html><head></head><body data-stage-mode="fixed">
    <main class="h5-stage" data-shell="frameless-canvas">
      <div class="h5-hdr"><h1 class="h5-title">Chuyển động</h1></div>
      <div class="h5-body">
        <div class="st-canvas" id="sim">
          <div style="width:100%;max-width:720px;display:flex;flex-direction:column;gap:10px">
            <div id="legend">Xe A đi từ gốc<br>Xe B đi trước</div>
            <svg id="plot" viewBox="0 0 640 480" style="width:100%;height:auto">
              <path d="M20 450 L600 20" stroke="blue"/>
            </svg>
          </div>
        </div>
        <div class="st-caption">Hai xe gặp nhau.</div>
      </div>
    </main><script>window.__seek=()=>{}</script></body></html>`;
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({offline:true, viewport:{width:1280,height:720}});
    await page.setContent(applyThemeToH5Html(html, 'cream-editorial', {aspectRatio:'16:9'}));
    await page.evaluate(async () => { await document.fonts.ready; });
    const [legend, plot, caption] = await Promise.all(
      ['#legend', '#plot', '.st-caption'].map(sel => page.locator(sel).boundingBox())
    );
    expect(plot!.height).toBeGreaterThan(150);
    expect(legend!.y + legend!.height).toBeLessThanOrEqual(plot!.y + 1);
    expect(plot!.y + plot!.height).toBeLessThanOrEqual(caption!.y + 1);
  } finally { await browser.close(); }
}, 30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('keeps the tip on the original target and the shaft centred at a sharp bend', async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const doc = `<!doctype html><html><head></head><body>
      <main class="h5-stage"><div class="h5-body">
      <svg viewBox="0 0 400 300">
        <defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
          <path d="M 0 1 L 9 5 L 0 9 Z" fill="#059669"/>
        </marker></defs>
        <g fill="none" stroke="#059669" stroke-width="3" marker-end="url(#tip)">
          <path id="up" d="M 286 144 C 306 134, 310 74, 326 74" marker-end="url(#tip)"/>
          <path id="down" d="M 286 172 C 300 186, 302 224, 310 224" marker-end="url(#tip)" stroke-dasharray="6 5"/>
          <line id="straight" x1="50" y1="90" x2="160" y2="90" marker-end="url(#tip)"/>
        </g>
      </svg></div></main><script>window.__seek=()=>{}</script></body></html>`;
    for (const portrait of [false,true]) {
      const page = await browser.newPage({offline:true});
      await page.route('http://studio.test/vendor/**', route => route.fulfill({
        path:process.cwd()+'/public'+new URL(route.request().url()).pathname,
      }));
      await page.setViewportSize(portrait ? {width:540,height:960} : {width:960,height:540});
      await page.setContent(applyThemeToH5Html(doc, undefined, {gsapUrl:'http://studio.test/vendor/gsap.min.js',aspectRatio:portrait?'9:16':'16:9'}));
      await page.waitForTimeout(160);
      for (const [id,x,y] of [['up',326,74],['down',310,224],['straight',160,90]] as const) {
        const measured = await page.locator('#'+id).evaluate((node) => {
          const el = node as unknown as SVGGeometryElement;
          const marker = document.querySelector(el.getAttribute('marker-end')!.slice(4,-1))!;
          const n = el.getTotalLength(), end = el.getPointAtLength(n), before = el.getPointAtLength(n-3);
          const scale = 3 * Number(marker.getAttribute('markerWidth')) / 10;
          const bridge = marker.querySelector('line');
          return {x:end.x + (9-Number(marker.getAttribute('refX')))*scale, y:end.y,
            dy:end.y-before.y, dx:end.x-before.x,
            bridge:bridge ? (Number(bridge.getAttribute('x2'))-Number(bridge.getAttribute('x1')))*scale : 0};
        });
        // The authored marker protruded (9-7) * 6.5 * 3 / 10 = 3.9 units.
        expect(measured.x).toBeCloseTo(x+3.9,1);
        expect(measured.y).toBeCloseTo(y,1);
        expect(Math.abs(measured.dy)).toBeLessThan(0.05);
        expect(measured.dx).toBeCloseTo(3,1);
        if (id==='down') expect(measured.bridge).toBeGreaterThanOrEqual(5);
        else expect(measured.bridge).toBe(0);
      }
    }
  } finally { await browser.close(); }
}, 30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('lets a centred chart panel fill the stacked split on phones without overriding its own cap', async () => {
  const html = `<!doctype html><html><head></head><body data-stage-mode="fixed">
    <main class="h5-stage" data-shell="frameless-canvas">
      <div class="h5-body">
        <div style="display:flex;flex-direction:column;align-items:center;width:100%">
          <div style="flex:1 1 46%;display:flex;align-items:center;flex-direction:column;min-width:0">
            <div id="plot" style="max-width:340px;width:100%;min-height:230px">
              <div _echarts_instance_="test"><canvas style="width:100%" width="100" height="200"></canvas></div>
            </div>
          </div>
          <div>35 / 50</div>
        </div>
      </div>
    </main><script>window.__seek=()=>{}</script></body></html>`;
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({offline:true, viewport:{width:540,height:960}});
    await page.setContent(applyThemeToH5Html(html, 'cream-editorial', {aspectRatio:'9:16'}));
    const plot = await page.locator('#plot').boundingBox();
    expect(plot!.width).toBeGreaterThanOrEqual(300);
    // The camera scales the whole stage. Check the CSS cap in logical pixels.
    expect(await page.locator('#plot').evaluate(el => el.clientWidth)).toBe(340);
    expect(plot!.x + plot!.width / 2).toBeCloseTo(270, -1);
  } finally { await browser.close(); }
}, 30000);
