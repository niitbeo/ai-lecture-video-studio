// Load only the local vendor files. Check the actual browser API against every
// domain's suggestions, fallbacks and prompts. No AI calls or project writes.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { VENDOR_REGISTRY } from '../../src/core/vendor-registry';
import {DOMAIN_SKILL_PACKS} from '../../src/core/skill-packs/packs';
import {buildScopedStoryboardCatalog,buildScopedH5DomainBrief,resolveDomainSkillPack} from '../../src/core/skill-packs/resolver';

const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH || (process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),headless:true});
try {
  const page=await browser.newPage({offline:true});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const file of new Set(VENDOR_REGISTRY.flatMap(v=>v.jsFiles))){
    await page.addScriptTag({path:resolve('public/vendor',file)});
  }
  const methods=await page.evaluate(names=>Object.fromEntries(names.map(name=>{
    const api=(window as unknown as Record<string,object>)[name];
    return [name,api?Object.entries(Object.getOwnPropertyDescriptors(api)).filter(([,p])=>typeof p.value==='function').map(([k])=>k):null];
  })), VENDOR_REGISTRY.map(v=>v.globalName));
  for(const [name,api] of Object.entries(methods)){
    if (!api) errors.push('Missing global: '+name);
  }
  const packs=[...Object.values(DOMAIN_SKILL_PACKS),resolveDomainSkillPack({domain:'Y khoa & Sinh học'}),resolveDomainSkillPack({domain:'Hóa học'})].map(pack=>{
    const prompts=(buildScopedStoryboardCatalog(pack)+" "+buildScopedH5DomainBrief(pack)).match(/\b[A-Z]\w+\.\w+/g)??[];
    const ids=new Set([...pack.allowedEngines,...prompts,...Object.values(pack.sameFamilyFallback??{})]);
    const missing=[...ids].filter(id=>id.includes('.')&&!methods[id.split('.')[0]]?.includes(id.split('.')[1]));
    const conflict=pack.allowedEngines.filter(e=>pack.forbiddenEngines.includes(e));
    if(conflict.length)errors.push(pack.id+' has conflicting rules: '+conflict.join(', '));
    return {pack:pack.id,allowed:pack.allowedEngines,missing};
  });
  console.log(JSON.stringify({methods,packs,errors},null,2));
  if(errors.length||packs.some(p=>p.missing.length))process.exitCode=1;
}finally{await browser.close()}
