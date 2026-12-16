import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {createStarterReelProject} from '../../src/core/video-dsl.ts';
import {buildStandaloneLmsHtml} from '../../src/server/lms-html-exporter.ts';
import {verifyH5InBrowser, closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';

const out = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/hanzi');
const title = 'Theo dõi thứ tự nét chữ Hán';
const chars = ['一','二','三','中','林'];
const source = '一 二 三 中 林. Trong chữ 三, viết ba nét ngang từ trên xuống dưới.';
const options = {title, chars: chars.map((char, i) => ({char, pinyin:['yī','èr','sān','zhōng','lín'][i]}))};
const scene = (input: string) => '<html lang="vi"><head><meta charset="utf-8"><style>.h5-stage{box-sizing:border-box;width:100vw;height:100vh;display:grid;align-content:center;padding:6%;}#practice{min-height:45vh}</style></head><body><main class="h5-stage"><div id="practice"></div></main><script>const pen = HanziViz.mount("#practice",'+input+');window.__seek=p=>pen.setProgress(p);</script></body></html>';
const browser = await chromium.launch({channel:'chrome'});
try {
  const oldFile = process.argv[2];
  if (oldFile) {
    const page = await browser.newPage();
    await page.setContent('<div id="before"></div>');
    await page.addScriptTag({path:oldFile});
    const before = await page.evaluate(chars => {
      const w = window as any;
      w.HanziViz.mount('#before',{chars});
      const kept = [...document.querySelectorAll('svg text')].map(el=>el.textContent);
      w.HanziViz.mount('#before',{chars:[]});
      return {kept, empty:document.querySelector('svg text')?.textContent};
    },chars);
    assert.equal(before.kept.length,4); assert.equal(before.empty,'好');
    await fs.writeFile(path.join(out,'before.json'),JSON.stringify(before,null,2));
    await page.close();
  }
  const results = [];
  for (const portrait of [false,true]) {
    const name = portrait ? 'portrait' : 'wide';
    const starter = createStarterReelProject();
    const project = {...starter, title, assets:[], domain:'Tiếng Trung', aspectRatio:portrait?'9:16' as const:'16:9' as const,
      themeId:portrait?'midnight-tech' as const:'cream-editorial' as const, subtitleMode:'vi' as const,
      beats:[{...starter.beats[0], title, narration:source, annotations:[], durationMs:10000, visualMode:'h5-scene' as const, h5Html:scene(JSON.stringify(options))}]};
    const result = await buildStandaloneLmsHtml(project);
    const file = path.join(out,name+'.html');
    await fs.writeFile(file,result.html);
    const page = await browser.newPage({offline:true,viewport:portrait?{width:360,height:640}:{width:960,height:540}});
    const network:string[] = [], errors:string[] = [];
    page.on('request',r=>{if (/^https?:/i.test(r.url())) network.push(r.url());});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('file://'+file);
    const panel = page.frameLocator('iframe.scene-layer:visible').locator('[data-vendor-viz="hanzi-stroke"]');
    await panel.locator('[data-hanzi-status="ready"]').nth(4).waitFor({state:'attached'});
    const states = [];
    for (const ms of [0,3800,6800,9990,0,3800]) {
      await page.evaluate(ms=>(window as any).__LMS_PLAYER__.seekGlobal(ms,false),ms);
      // Wait for the child's distinct drawing state after the asynchronous postMessage.
      const activeIndex = ms === 0 ? 0 : ms === 3800 ? 2 : 4;
      await panel.locator('[data-hanzi-char]').nth(activeIndex).waitFor({state:'visible'});
      if(ms===0) await panel.locator('[data-hanzi-char]').nth(4).waitFor({state:'hidden'});
      if(ms===3800) await panel.locator('[data-hanzi-char]').nth(2).locator('path[stroke-dashoffset][opacity="1"]').first().waitFor({state:'attached'});
      const state = await panel.evaluate(el => [...el.querySelectorAll<HTMLElement>('[data-hanzi-char]')].map(box=>{
        const brushes = [...box.querySelectorAll<SVGPathElement>('path[stroke-dashoffset]')];
        return {char:box.dataset.hanziChar, visible:getComputedStyle(box).display!=='none',
          count:brushes.length, ink:brushes.map(b=>b.getAttribute('stroke-dashoffset')),
          directions:brushes.map(b=>{
            const start=b.getPointAtLength(0),end=b.getPointAtLength(b.getTotalLength());
            return [start.x,start.y,end.x,end.y];
          })};
      }));
      assert.deepEqual(state.map(x=>x.char),chars);
      assert.deepEqual(state.map(x=>x.count),[1,2,3,4,8]);
      const directions = state[2].directions;
      assert(directions.every(([x,y,ex,ey])=>ex>x && Math.abs(ey-y)<(ex-x)/3));
      assert(directions[0][1]>directions[1][1] && directions[1][1]>directions[2][1]);
      if(ms===0) {assert(state[0].visible && !state[4].visible); assert(state.every(x=>x.ink.every(d=>Number(d)>0)));}
      if(ms===3800) {assert(state[2].visible && !state[4].visible); assert(state[2].ink.some(d=>Number(d)>0));}
      if(ms===9990) {assert(state[4].visible); assert(state[4].ink.every(x=>Number(x)===0));}

      states.push(state);
    }
    assert.deepEqual(states[0],states[4]); assert.deepEqual(states[1],states[5]);
    await page.locator('#btn-play').click();
    await page.evaluate(()=>(window as any).__LMS_PLAYER__.seekGlobal(3600,true));
    await page.waitForTimeout(320);
    if (portrait) {
      const top = await panel.locator('[data-hanzi-char]').evaluateAll(nodes=>nodes.slice(0,4).map(n=>n.getBoundingClientRect().top));
      assert(Math.abs(top[0]-top[1])<2 && top[2]>top[0]+30, JSON.stringify(top));
    }
    await page.screenshot({path:path.join(out,name+'.png')});
    assert.deepEqual(network,[]); assert.deepEqual(errors,[]);
    results.push({name,states,network,errors});
    await page.close();
  }
  await fs.writeFile(path.join(out,'playback.json'),JSON.stringify(results,null,2));
  const checks = [];
  for (const [name, input] of [['missing','{chars:[]}'],['unknown','"𠀀"'],['off-source','"山"'],['computed','String.fromCodePoint(0x4e09)'],['valid',JSON.stringify(options)]]) {
    const audit = await verifyH5InBrowser({html:scene(input),themeId:'cream-editorial',hanziSource:source,forceRun:true,checkBothAspectRatios:false});
    assert(!audit.skipped);
    const messages = audit.issues.filter(x=>x.code==='VENDOR_CONTRACT_ERROR').map(x=>x.messageVi);
    checks.push({name,ok:audit.ok,messages,issues:audit.issues});
    await fs.writeFile(path.join(out,'verification.json'),JSON.stringify(checks,null,2));
    if(name==='valid')assert(audit.ok,JSON.stringify(audit.issues));
    else assert(messages.length,JSON.stringify(audit));
  }
} finally {await browser.close(); await closeBrowserH5Verifier();}
