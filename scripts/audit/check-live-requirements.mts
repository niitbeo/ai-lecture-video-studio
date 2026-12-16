import fs from 'node:fs/promises';import path from 'node:path';
import {verifyH5InBrowser,closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
const out=path.resolve('docs/full-audit-2026-12-11/live-2026-12-12');const results=[];
try{
 for(let i=0;i<6;i++){
  const html=await fs.readFile(path.join(out,`interactive-h5-${i}.html`),'utf8');
  const result=await verifyH5InBrowser({html,themeId:'cream-editorial',forceRun:true,checkBothAspectRatios:true,requireInteractiveControls:true});
  results.push({beat:i,ok:result.ok,issues:result.issues});
 }
 await fs.writeFile(path.join(out,'interaction-required-gate.json'),JSON.stringify(results,null,2));
 console.log(JSON.stringify(results.map(r=>({beat:r.beat,ok:r.ok,codes:[...new Set(r.issues.map(i=>i.code))]}))));
}finally{await closeBrowserH5Verifier();}
