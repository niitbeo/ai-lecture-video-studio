import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {VENDOR_REGISTRY} from '../../src/core/vendor-registry';
const dir=path.resolve('docs/full-audit-2026-12-11/trace');
await fs.mkdir(dir,{recursive:true});
const globals=VENDOR_REGISTRY.map(v=>v.globalName);
const hook=`(()=>{const names=${JSON.stringify(globals)};window.__auditCalls=[];const wrap=(name,obj)=>{if(!obj)return obj;for(const k of Object.keys(obj)){if(typeof obj[k]!=='function'||obj[k].__audited)continue;const fn=obj[k];function traced(...args){const row={id:name+'.'+k,ok:false,types:args.map(a=>a===null?'null':typeof a),at:Date.now()};window.__auditCalls.push(row);try{const value=fn.apply(this,args);row.ok=true;if(value&&typeof value.then==='function')value.catch(e=>{row.ok=false;row.error=String(e)});return value}catch(e){row.error=String(e);throw e}}traced.__audited=true;Object.assign(traced,fn);obj[k]=traced;}return obj};for(const name of names){let v;Object.defineProperty(window,name,{configurable:true,get(){return v},set(x){v=wrap(name,x)}})}})();`;
const launch=chromium.launch.bind(chromium);let sequence=0;
chromium.launch=async (...args:any[])=>{
 const browser=await launch(...args);const newContext=browser.newContext.bind(browser);
 browser.newContext=async(...args:any[])=>{
  const context=await newContext(...args);const newPage=context.newPage.bind(context);
  context.newPage=async(...args:any[])=>{
   const page=await newPage();await page.addInitScript(hook);const setContent=page.setContent.bind(page);
   page.setContent=async(html:string,...args:any[])=>setContent(html.replace(/(<head[^>]*>)/i,'$1<script>'+hook+'</script>'),...args);
   return page;
  };
  const close=context.close.bind(context);
  context.close=async(...args:any[])=>{
   for(const page of context.pages())try{const rows=await page.evaluate('window.__auditCalls||[]');await fs.writeFile(path.join(dir,`${process.pid}-${sequence++}.json`),JSON.stringify({viewport:page.viewportSize(),rows},null,2));}catch{}
   return close(...args);
  };
  return context;
 };
 return browser;
};
