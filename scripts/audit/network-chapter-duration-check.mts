import fs from 'node:fs/promises';
import path from 'node:path';
import {verifyH5InBrowser,closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
const out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/network-chapter-2026-12-12');
const rows=[];
try{
  for(let lesson=1;lesson<=4;lesson++){
    const p=JSON.parse(await fs.readFile(path.join(out,`lesson-${lesson}-project.json`),'utf8'));
    for(const [i,b]of p.beats.entries()){
      if(!b.h5Html)continue;
      const result=await verifyH5InBrowser({html:b.h5Html,themeId:p.themeId,artStyleId:p.artStyleId,brandPaletteId:p.brandPaletteId,beatDurationMs:b.durationMs,checkBothAspectRatios:true,forceRun:true});
      rows.push({lesson,scene:i+1,title:b.title,durationMs:b.durationMs,...result});
    }
  }
}finally{await closeBrowserH5Verifier()}
await fs.writeFile(path.join(out,'final-duration-check.json'),JSON.stringify(rows,null,2));
console.log(JSON.stringify({checked:rows.length,readingTimeWarnings:rows.filter(r=>r.issues.some(i=>i.code==='READING_TIME_TIGHT')).length,otherIssues:rows.flatMap(r=>r.issues.filter(i=>i.code!=='READING_TIME_TIGHT'))}));
