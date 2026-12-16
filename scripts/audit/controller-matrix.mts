import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import sharp from 'sharp';
import {VENDOR_REGISTRY} from '../../src/core/vendor-registry.ts';
import {invokePluginFixture} from './plugin-drivers.ts';
import {testController} from './controller-contracts.ts';
const base=path.resolve('docs/full-audit-2026-12-11'),out=path.join(base,'controllers');await fs.mkdir(out,{recursive:true});
const old=JSON.parse(await fs.readFile(path.join(base,'plugins/results.json'),'utf8'));
const targets=old.filter((r:any)=>r.variant==='normal').flatMap((r:any)=>(r.methods??[]).filter((m:string)=>m!==r.seek).map((method:string)=>({id:r.id,method})));
const filter=process.env.AUDIT_CONTROLLER_FILTER?new RegExp(process.env.AUDIT_CONTROLLER_FILTER):null;
const selected=targets.filter((x:any)=>!filter||filter.test(x.id+'().'+x.method));
const sources=await Promise.all([...new Set(['gsap.min.js',...VENDOR_REGISTRY.flatMap(p=>p.jsFiles)])].map(async f=>({f,content:await fs.readFile(path.join('public/vendor',f),'utf8')})));
const hanzi=JSON.parse(await fs.readFile('node_modules/hanzi-writer-data/好.json','utf8'));
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const resultFile=path.join(out,filter?'filtered-results.json':'results.json');
const rows:any[]=process.env.AUDIT_CONTROLLER_RESUME==='1'?JSON.parse(await fs.readFile(resultFile,'utf8').catch(()=>'[]')):[];
const done=new Set(rows.map(r=>r.key+' '+r.config));
try{
 for(const target of selected)for(const portrait of [false,true])for(const dark of [false,true]){
  const config=(portrait?'9x16':'16x9')+'-'+(dark?'dark':'light');const key=target.id+'().'+target.method;
  if(done.has(key+' '+config))continue;
  const page=await browser.newPage({viewport:portrait?{width:540,height:960}:{width:960,height:540}}),errors:string[]=[],blocked:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>{blocked.push(r.request().url());return r.abort();});
  await page.setContent(`<style>body{margin:0;background:${dark?'#0b1220':'#f8f3e8'};color:${dark?'#f8fafc':'#1c1917'};font-family:Arial}#frame{position:absolute;inset:48px 30px 60px}#host{width:100%;height:100%;position:relative}#svg{width:100%;height:100%;position:absolute;inset:0;pointer-events:none}.brand{position:absolute;top:10px;left:30px}.subtitle{position:absolute;bottom:10px;width:100%;text-align:center}</style><div class="brand">ĐẠI HỌC · KIỂM THỬ</div><div id="frame"><div id="host"></div><svg id="svg" viewBox="0 0 640 400">${target.id.endsWith('.choreograph')?'<rect id="boxA" x="40" y="80" width="100" height="60" fill="#0f766e"/><rect id="boxB" x="480" y="260" width="100" height="60" fill="#b45309"/><path id="path" d="M140 110 L480 290" stroke="#64748b" fill="none"/>':''}</svg></div><div class="subtitle">Phụ đề kiểm thử: Công thức và tiếng Việt.</div>`);
  const needed=new Set(['gsap.min.js',...VENDOR_REGISTRY.filter(p=>p.detectRe.test(target.id)||p.globalName===target.id.split('.')[0]||(target.id.startsWith('MotionKit.')&&p.globalName==='MetaphorViz')).flatMap(p=>p.jsFiles)]);
  await page.addScriptTag({content:'window.__name=(fn)=>fn;\n'+sources.filter(s=>needed.has(s.f)).map(s=>s.content).join('\n;\n')});
  await page.evaluate(data=>{(window as any).__HANZI_INLINE_DATA__={'好':data};},hanzi);
  let result:any;
  try{await page.evaluate(invokePluginFixture,{id:target.id,variant:'normal'});result=await page.evaluate(testController,target);}catch(e){result={status:'error',error:String(e)};}
  const canvasComparisons=[];
  for(const a of result.assertions??[])if(!a.pass&&a.actual?.canvas&&a.expected?.canvas){
   for(let i=0;i<a.actual.canvas.length;i++)if(a.actual.canvas[i]!==a.expected.canvas[i]){
    const [actual,expected]=await page.evaluate(keys=>keys.map(k=>(window as any).__auditCanvasSamples[k]),[a.actual.canvas[i],a.expected.canvas[i]]);
    const ab=Buffer.from(actual.split(',')[1],'base64'),eb=Buffer.from(expected.split(',')[1],'base64');
    const ap=await sharp(ab).ensureAlpha().raw().toBuffer(),ep=await sharp(eb).ensureAlpha().raw().toBuffer();
    let changed=0,max=0;for(let j=0;j<ap.length;j+=4){let d=0;for(let k=0;k<4;k++)d=Math.max(d,Math.abs(ap[j+k]-ep[j+k]));if(d){changed++;max=Math.max(max,d);}}
    const prefix=target.id+'.'+target.method+'-'+config+'-difference-'+canvasComparisons.length;
    await fs.writeFile(path.join(out,prefix+'-actual.png'),ab);await fs.writeFile(path.join(out,prefix+'-expected.png'),eb);
    canvasComparisons.push({assertion:a.name,prefix,changedPixels:changed,maxChannelDelta:max,sameLength:ap.length===ep.length});
   }
  }
  result.canvasComparisons=canvasComparisons;
  const file=target.id+'.'+target.method+'-'+config+'.png';
  await page.screenshot({path:path.join(out,file)});
  rows.push({...target,key,config,...result,errors,blocked,screenshot:file,visualReview:'not-reviewed'});
  await fs.writeFile(resultFile,JSON.stringify(rows,null,2));
  await page.close();console.log(key+' '+config+' '+result.status);
 }
}finally{await browser.close();}
console.log(JSON.stringify({methods:selected.length,cases:rows.length,passed:rows.filter(r=>r.status==='passed-contract'&&!r.errors.length).length}));
