import fs from 'node:fs/promises';
import path from 'node:path';
const out=path.resolve('docs/full-audit-2026-12-11/exports');
const p=JSON.parse(await fs.readFile(path.join(out,'project.json'),'utf8'));const results=[];
for(const [route,file] of [['export-html','route-lecture.html'],['export-pdf','lecture.pdf'],['export-mp4','lecture.mp4']]){
 const started=Date.now();const r=await fetch('http://localhost:3100/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId:p.id,jobId:'audit-seven-cases',fps:24}),signal:AbortSignal.timeout(300000)});
 const data=Buffer.from(await r.arrayBuffer());await fs.writeFile(path.join(out,r.ok?file:route+'-error.txt'),data);results.push({route,status:r.status,contentType:r.headers.get('content-type'),bytes:data.length,elapsedMs:Date.now()-started});await fs.writeFile(path.join(out,'routes.json'),JSON.stringify(results,null,2));console.log(results.at(-1));
}
