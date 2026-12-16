import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {VENDOR_REGISTRY} from '../../src/core/vendor-registry.ts';
import {invokePluginFixture} from './plugin-drivers.ts';
const out=path.resolve('docs/full-audit-2026-12-11/plugins');await fs.mkdir(out,{recursive:true});
const files=[...new Set(['gsap.min.js',...VENDOR_REGISTRY.flatMap(p=>p.jsFiles)])];
const sources=await Promise.all(files.map(async f=>({f,content:await fs.readFile(path.join('public/vendor',f),'utf8')})));
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const rows:any[]=[];
const selection=process.env.AUDIT_PLUGIN_FILTER?new RegExp(process.env.AUDIT_PLUGIN_FILTER):null;
try {
 const discovery=await browser.newPage();for(const s of sources)await discovery.addScriptTag({content:s.content});
 const members=await discovery.evaluate(names=>names.flatMap(name=>Object.keys((window as any)[name]||{}).map(key=>({id:name+'.'+key,kind:typeof (window as any)[name][key]}))),VENDOR_REGISTRY.map(p=>p.globalName));
 await fs.writeFile(path.join(out,'runtime-exports.json'),JSON.stringify(members,null,2));await discovery.close();
 for(const member of members.filter(m=>m.kind==='function'&&(!selection||selection.test(m.id)))){
  for(const variant of ['normal','long-text','boundary','invalid']){
   const page=await browser.newPage({viewport:{width:960,height:540}});const errors:string[]=[],requests:string[]=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{const url=route.request().url();if(url.startsWith('data:'))return route.continue();requests.push(url);await route.abort();});
   await page.setContent('<style>body{margin:0;background:#f8f3e8;color:#1c1917;font-family:Arial}#host{position:absolute;inset:48px 30px 60px}#svg{width:100%;height:100%;position:absolute;inset:0;pointer-events:none}.brand{position:absolute;top:10px;left:30px}.subtitle{position:absolute;bottom:10px;width:100%;text-align:center}</style><div class="brand">ĐẠI HỌC · BẢN KIỂM THỬ</div><div id="host"></div><svg id="svg" viewBox="0 0 640 400"><rect id="boxA" x="40" y="80" width="100" height="60" fill="#0f766e"/><rect id="boxB" x="480" y="260" width="100" height="60" fill="#b45309"/><path id="path" d="M140 110 L480 290" stroke="#64748b" fill="none"/></svg><div class="subtitle">Phụ đề kiểm thử: Công thức, số liệu và tiếng Việt.</div>');
   await page.addScriptTag({content:'window.__name=(fn)=>fn;'});for(const s of sources)await page.addScriptTag({content:s.content});
   const hanzi=JSON.parse(await fs.readFile('node_modules/hanzi-writer-data/好.json','utf8'));
   await page.evaluate(data=>{(window as any).__HANZI_DATA__={'好':data};},hanzi);
   let outcome:any;
   try{outcome=await page.evaluate(invokePluginFixture,{id:member.id,variant});}catch(e){outcome={error:String(e)};}
   const row:any={id:member.id,variant,...outcome,errors,blockedRequests:requests,screenshots:[],visualReview:'not-reviewed',contentValidation:'not-verified'};
   if(variant==='normal'&&!outcome.error){
    for(const portrait of [false,true])for(const dark of [false,true]){
     await page.setViewportSize(portrait?{width:540,height:960}:{width:960,height:540});
     await page.evaluate(d=>{document.body.style.background=d?'#0b1220':'#f8f3e8';document.body.style.color=d?'#f8fafc':'#1c1917';},dark);
     const file=member.id+'-'+(portrait?'9x16':'16x9')+'-'+(dark?'dark':'light')+'.png';
     await page.screenshot({path:path.join(out,file)});row.screenshots.push(file);
    }
   }
   rows.push(row);await fs.writeFile(path.join(out,'results.json'),JSON.stringify(rows,null,2));await page.close();console.log(member.id+' '+variant+': '+(outcome.error?'ERROR '+outcome.error.slice(0,120):'invoked'));
  }
 }
}finally{await browser.close();}
