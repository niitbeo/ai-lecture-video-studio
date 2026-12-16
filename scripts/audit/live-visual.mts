import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import sharp from 'sharp';
import {applyThemeToH5Html} from '../../src/core/video-dsl.ts';
const root=path.resolve(import.meta.dirname,'../..');
const out=path.join(root,'docs/full-audit-2026-12-11/live-2026-12-12');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const results=[];
const selected=process.env.AUDIT_LIVE_FILTER?new RegExp(process.env.AUDIT_LIVE_FILTER):null;
const previous=JSON.parse(await fs.readFile(path.join(out,'visual-results.json'),'utf8').catch(()=>'[]'));
const numericY=(raw:string)=>{const m=raw.trim().replace(/−/g,'-').match(/^(?:x\s*=\s*-?\d+\s*→\s*)?(?:y\s*=\s*)?(-?\d+(?:\.\d+)?)$/i);return m?Number(m[1]):NaN;};
try{
 for(const name of (await fs.readdir(out)).filter(n=>/^(text|formula|data|diagram|language|animation|interactive)-h5-\d+\.html$/.test(n)&&(!selected||selected.test(n))).sort()){
  const html=await fs.readFile(path.join(out,name),'utf8');
  const shots=[];
  for(const aspect of ['16:9','9:16'] as const){
   const page=await browser.newPage({viewport:aspect==='16:9'?{width:960,height:540}:{width:540,height:960}});
   const errors:string[]=[];const blocked:string[]=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.hostname==='localhost'&&u.pathname.startsWith('/vendor/')){
     const file=path.resolve(root,'public','.'+u.pathname);
     if(file.startsWith(path.join(root,'public/vendor/')))try{await r.fulfill({body:await fs.readFile(file),contentType:u.pathname.endsWith('.js')?'application/javascript':u.pathname.endsWith('.css')?'text/css':'application/octet-stream'});return;}catch{}
    }
    blocked.push(r.request().url());await r.abort();
   });
   await page.setContent(applyThemeToH5Html(html,'cream-editorial',{aspectRatio:aspect,gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));
   await page.addScriptTag({content:'window.__name=(fn)=>fn;'});
   await page.waitForTimeout(200);
   const states=[];
   for(const p of [0,.5,1,.25,.5]){
    await page.evaluate(p=>{(window as any).__seek?.(p);(window as any).__studioRefit?.();},p);
    await page.waitForTimeout(80);
    states.push(await page.locator('body').innerText());
    if(shots.filter(s=>s.aspect===aspect).length<3){
     const file=name.replace('.html',`-${aspect.replace(':','x')}-${p}.png`);
     await page.screenshot({path:path.join(out,file)});shots.push({aspect,p,file});
    }
   }
   let animationOracle:any;
   if(name.startsWith('animation')&&await page.locator('#audit-point,#audit-a,#audit-b').count()===3){
    const samples=[];
    for(const p of [0,.25,.5,.75,1,.5,0,1]){
     await page.evaluate(p=>{(window as any).__seek(p);(window as any).__studioRefit?.();},p);
     samples.push(await page.evaluate(p=>{
      const pos=(id:string)=>{const e=document.getElementById(id) as unknown as SVGCircleElement;const m=e.getScreenCTM()!;const point=new DOMPoint(e.cx.baseVal.value,e.cy.baseVal.value).matrixTransform(m);return {x:point.x,y:point.y,cx:e.getAttribute('cx'),cy:e.getAttribute('cy'),transform:e.getAttribute('transform')};};
      const a=pos('audit-a'),b=pos('audit-b'),actual=pos('audit-point');const expected={x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p};
      return {p,a,b,actual,expected,passed:Math.hypot(actual.x-expected.x,actual.y-expected.y)<.1};
     },p));
    }
    animationOracle={samples,passed:samples.every(s=>s.passed),scope:'actual screen coordinates, not just raw SVG attributes'};
   }
   let interaction:any;
   let negationOracle:any;
   if(name==='language-h5-0.html'){
    const samples=[];
    for(const p of [0,.25,.4,.5,.6,.75,1,.5]){
     await page.evaluate(p=>(window as any).__seek(p),p);
     samples.push(await page.evaluate(p=>{
      const opacity=(el:Element|null)=>{let n=1;for(let e=el;e;e=e.parentElement)n*=Number(getComputedStyle(e).opacity);return n;};
      const clause=opacity(document.querySelector('#card-neg')),not=opacity(document.querySelector('#lego-not'));
      return {p,clause,not,passed:clause<.1||not>=clause*.99};
     },p));
    }negationOracle={samples,passed:samples.every(s=>s.passed)};
   }
   if(name.startsWith('interactive')){
    if(!await page.locator('input[type="range"]').count()||!await page.getByRole('button',{name:'Đặt lại',exact:true}).count()) interaction={status:'failed',reason:'Required slider/reset lost in fallback'};
    else if(!await page.locator('#y-val,#xy-readout').count()) interaction={status:'not-verified',reason:'Output selector needs independent inspection'};
    else{
     const slider=page.locator('input[type="range"]').first();const samples=[];
     await slider.focus();await slider.press('Home');
     for(let x=-2;x<=3;x++){
      if(x>-2)await slider.press('ArrowRight');
      const rawY=await page.locator('#y-val,#xy-readout').innerText();
      let graph:any;
      if(name==='interactive-h5-1.html'){
       graph=await page.locator('#audit-model-point').evaluate(e=>({cx:Number(e.getAttribute('cx')),cy:Number(e.getAttribute('cy'))}));
       graph.expected={cx:60+(x+2.5)/6*500,cy:30+(8-(2*x+1))/12*230};
       graph.passed=Math.abs(graph.cx-graph.expected.cx)<.01&&Math.abs(graph.cy-graph.expected.cy)<.01;
       graph.curvePresent=await page.locator('#audit-function-curve').evaluate(e=>(e.getAttribute('d')??'').length>100);
      }
      samples.push({x:Number(await slider.inputValue()),y:numericY(rawY),rawY,expected:2*x+1,graph});
     }
     const seekSamples=[];
     for(const p of [0,.5,1,.25,1]){await page.evaluate(p=>(window as any).__seek(p),p);seekSamples.push({p,x:await slider.inputValue(),y:await page.locator('#y-val,#xy-readout').innerText()});}
     if(await page.locator('#btn-play').count()){await page.locator('#btn-play').click();await page.waitForTimeout(900);seekSamples.push({p:1,x:await slider.inputValue(),y:await page.locator('#y-val,#xy-readout').innerText()});}
     await page.getByRole('button',{name:'Đặt lại',exact:true}).click();
     const reset={x:await slider.inputValue(),y:await page.locator('#y-val,#xy-readout').innerText()};
     const passed=samples.every((s,i)=>s.x===i-2&&s.y===s.expected&&(!s.graph||(s.graph.passed&&s.graph.curvePresent)))&&seekSamples.every(s=>s.x==='3'&&numericY(s.y)===7)&&reset.x==='0'&&numericY(reset.y)===1;
     interaction={status:passed?'passed':'failed',samples,seekSamples,reset};
    }
   }
   results.push({name,aspect,errors,blocked,states,interaction,animationOracle,negationOracle,interactiveControls:await page.locator('input,button,select').count(),visualReview:'pending'});
   await page.close();
  }
  const thumbs=await Promise.all(shots.map(async(s,i)=>({input:await sharp(path.join(out,s.file)).resize({width:320,height:320,fit:'contain',background:'#ddd'}).png().toBuffer(),left:(i%3)*320,top:Math.floor(i/3)*320})));
  await sharp({create:{width:960,height:640,channels:3,background:'#ddd'}}).composite(thumbs).jpeg({quality:90}).toFile(path.join(out,name.replace('.html','-contact.jpg')));
 }
 const names=new Set(results.map(r=>r.name));
 await fs.writeFile(path.join(out,'visual-results.json'),JSON.stringify([...previous.filter((r:any)=>!names.has(r.name)),...results],null,2));
 console.log(JSON.stringify({scenes:results.length/2,errors:results.reduce((n,r)=>n+r.errors.length,0)}));
}finally{await browser.close();}
