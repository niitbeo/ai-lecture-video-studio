import fs from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { chromium } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import { applyThemeToH5Html } from './video-dsl';

describe.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('Opaque H5 iframe browser contract',()=>{
  it('keeps an authored portrait SVG tall while preserving the default fit for older scenes', async () => {
    const browser = await chromium.launch({
      headless: true,
      executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    });
    try {
      const page = await browser.newPage({viewport: {width: 540, height: 960}});
      await page.route('**/*', request => request.abort());
      for (const dedicated of [false, true]) {
        const raw = `<!DOCTYPE html><html><body data-stage-mode="fixed">
          <main class="h5-stage"><header class="h5-hdr"><h1 class="h5-title">Sơ đồ dọc</h1></header>
            <div class="h5-body"><div class="st-canvas">
              <svg viewBox="0 0 500 627" ${dedicated ? 'data-studio-portrait-layout' : ''}>
                <rect x="4" y="4" width="492" height="611" rx="12" fill="#DBEAFE"/>
                <text x="28" y="42" font-size="24">Đầu vào</text>
                <text x="28" y="590" font-size="24">Kết quả</text>
              </svg>
            </div><div class="st-caption">Dòng giải thích</div></div>
          </main></body></html>`;
        await page.goto('about:blank');
        await page.setContent(applyThemeToH5Html(raw, 'cream-editorial', {aspectRatio: '9:16'}));
        const diagram = page.locator('.st-canvas svg');
        await diagram.waitFor();
        await page.waitForFunction(() => Boolean(document.querySelector('.st-canvas svg[data-studio-reflow]')));
        const height = (await diagram.boundingBox())!.height;
        if (dedicated) {
          expect(height).toBeGreaterThan(560);
          expect((await page.locator('.st-caption').boundingBox())!.y).toBeLessThan(860);
        } else {
          expect(height).toBeLessThanOrEqual(461);
        }
      }
    } finally {
      await browser.close();
    }
  }, 15000);

  it('blocks parent DOM access while preserving seek, text edits and formula edits',async()=>{
    const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
    try {
      const page=await browser.newPage({viewport:{width:1100,height:800}});
      await page.route('http://localhost:3100/bridge-test',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<html><body style="background:#e6edf5"><h1>Studio: kiểm tra khung H5 an toàn</h1><input id="sentinel" value="private-fake-secret"><iframe sandbox="allow-scripts" style="width:960px;height:540px;border:0"></iframe></body></html>'}));
      await page.goto('http://localhost:3100/bridge-test');
      const raw=`<html><body><main class="h5-stage" style="padding:50px"><h1 id="heading">Bài giảng an toàn</h1><p id="editable">Nội dung trước khi sửa</p><div id="formula" data-alv-latex="x^2">x²</div><div id="progress">0</div></main><script>window.__seek=function(p){document.getElementById('progress').textContent=String(p)};try{window['parent']['doc'+'ument'].querySelector('#sentinel').value='escaped'}catch(e){document.body.dataset.blocked='yes'}</script></body></html>`;
      const html=applyThemeToH5Html(raw,'cream-editorial',{artStyleId:'edu-blueprint',mathVendorBaseUrl:'http://localhost:3100/vendor',gsapUrl:'http://localhost:3100/vendor/gsap.min.js'});
      // Exercise actual theme output, including the automatically injected bridge.
      expect(html).toContain('alv-frame-bridge');
      await page.locator('iframe').evaluate((f,html)=>(f as HTMLIFrameElement).srcdoc=html,html);
      const frame=page.frames().find(f=>f.parentFrame())!;
      await frame.waitForSelector('#editable');
      expect(await page.locator('#sentinel').inputValue()).toBe('private-fake-secret');
      expect(await frame.evaluate(()=>{try{return Boolean(parent.document)}catch{return false}})).toBe(false);
      async function rpc(command:string,payload:Record<string,unknown>={}) {
        return page.evaluate(({command,payload})=>new Promise<any>((resolve,reject)=>{
          const target=document.querySelector('iframe')!.contentWindow!;const id=crypto.randomUUID();
          const t=setTimeout(()=>reject(Error('RPC timed out')),4000);
          const receive=(e:MessageEvent)=>{if(e.source===target && e.data?.channel==='alv:h5-frame:v1'&&e.data.id===id){clearTimeout(t);window.removeEventListener('message',receive);resolve(e.data.result)}};
          window.addEventListener('message',receive);target.postMessage({channel:'alv:h5-frame:v1',id,command,payload},'*');
        }),{command,payload});
      }
      await rpc('seek',{progress:0.65});expect(await frame.locator('#progress').textContent()).toBe('0.65');
      expect((await rpc('edit-start')).editableCount).toBeGreaterThan(0);
      await frame.locator('#editable').fill('Nội dung đã chỉnh sửa');
      await rpc('latex-commit',{targetId:'0',tex:'x^3'});
      await rpc('latex-preview',{targetId:'0',tex:'discarded draft'});
      await rpc('latex-revert',{targetId:'0'});
      expect(await frame.locator('#formula').textContent()).toBe('x^3');
      const edits=await rpc('edit-save');
      expect(edits.replacements).toContainEqual({orig:'Nội dung trước khi sửa',next:'Nội dung đã chỉnh sửa'});
      expect(edits.latexEdits).toContainEqual({origTex:'x^2',nextTex:'x^3',targetId:'formula'});
      const output=path.join(process.cwd(),'docs/audit-2026-12-11/fixes');await fs.mkdir(output,{recursive:true});
      await page.screenshot({path:path.join(output,'isolated-h5-editing.png')});
      await rpc('edit-start');await frame.locator('#editable').fill('Bản nháp hủy');await rpc('edit-cancel');
      expect(await frame.locator('#editable').textContent()).toBe('Nội dung đã chỉnh sửa');
    }finally{await browser.close();}
  },30000);
});

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('edits a repeated inline fraction in place, keeps its prose and restores the saved H5',async()=>{
  const {applyH5FormulaEdits}=await import('./h5-formula-source');
  const browser=await chromium.launch({channel:'chrome'});
  // Chrome assigns the parent address space from the socket. A synthetic route for
  // localhost is classified differently from the actual loopback Studio page.
  const server=createServer(async(req,res)=>{
    const pathname=new URL(req.url||'/', 'http://localhost').pathname;
    if(pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<iframe sandbox="allow-scripts"></iframe>');return;}
    if(!/^\/vendor\/[a-z0-9./_-]+$/i.test(pathname)){res.writeHead(404);res.end();return;}
    try{
      const bytes=await fs.readFile(path.join(process.cwd(),'public',pathname));
      const type=pathname.endsWith('.js')?'text/javascript':pathname.endsWith('.css')?'text/css':'font/woff2';
      res.writeHead(200,{'Content-Type':type,'Access-Control-Allow-Origin':'*'});res.end(bytes);
    }catch{res.writeHead(404);res.end();}
  });
  try{
    await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
    const base='http://127.0.0.1:'+(server.address() as AddressInfo).port;
    const page=await browser.newPage();
    const raw='<html><body><p id="one">Lần đầu $\\frac{1}{2}$.</p><p id="two">Lần sau $\\frac{1}{2}$.</p></body></html>';
    async function mount(html:string){
      const themed=applyThemeToH5Html(html,'cream-editorial',{mathVendorBaseUrl:base+'/vendor'});
      expect(themed).toContain('/vendor/math-engine.js');
      await page.goto(base);
      await page.locator('iframe').evaluate((el,source)=>(el as HTMLIFrameElement).srcdoc=source,themed);
      const frame=page.frames().find(f=>f.parentFrame())!;
      await frame.locator('#two .katex').waitFor({state:'attached'});
      return frame;
    }
    async function rpc(command:string,payload:Record<string,unknown>={}){
      return page.evaluate(({command,payload})=>new Promise<any>((resolve,reject)=>{
        const id=String(Math.random());
        const timer=setTimeout(()=>reject(Error('timeout')),3500);
        const recv=(e:MessageEvent)=>{if(e.data.id===id){clearTimeout(timer);window.removeEventListener('message',recv);resolve(e.data.result)}};
        window.addEventListener('message',recv);
        document.querySelector('iframe')!.contentWindow!.postMessage({channel:'alv:h5-frame:v1',command,payload,id},'*');
      }),{command,payload});
    }
    let frame=await mount(raw);
    expect((await rpc('edit-start')).formulaCount).toBe(2);
    await rpc('latex-commit',{targetId:'1',tex:'-\\frac{3}{4}'});
    expect(await frame.locator('#two').textContent()).toContain('Lần sau ');
    const saved=applyH5FormulaEdits(raw,(await rpc('edit-save')).latexEdits);
    expect(saved.applied).toBe(1);
    frame=await mount(saved.html);
    expect(await frame.locator('annotation').allTextContents()).toEqual(['\\frac{1}{2}','-\\frac{3}{4}']);
    expect(await frame.locator('#two mfrac').textContent()).toBe('34');
  } finally {await browser.close();server.close();}
},20000);
