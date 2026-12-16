import fs from 'node:fs/promises';
import path from 'node:path';
const out=path.resolve('docs/full-audit-2026-12-11/live-2026-12-12/exports-text');
const p=JSON.parse(await fs.readFile(path.join(out,'project.json'),'utf8'));
const check=await fetch('http://localhost:3100/api/projects');
const store=await check.json();
if(!store.projects?.some((v:any)=>v.id===p.id&&v.title===p.title&&v.title.startsWith('AUDIT ONLY')))throw new Error('Fixture missing: refusing to export against an unrelated store.');
const results=[];
for(const [route,file]of [['export-html','route-lecture.html'],['export-pdf','lecture.pdf'],['export-mp4','lecture.mp4']].filter(([route])=>!process.env.AUDIT_EXPORT_ROUTE||process.env.AUDIT_EXPORT_ROUTE===route)){
 const start=Date.now();const response=await fetch('http://localhost:3100/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId:p.id,jobId:'audit-live-text',fps:24}),signal:AbortSignal.timeout(300000)});
 const bytes=Buffer.from(await response.arrayBuffer());await fs.writeFile(path.join(out,response.ok?(process.env.AUDIT_EXPORT_ROUTE?file.replace(/\.(mp4|pdf)$/,'-fixed.$1'):file):route+'-error.txt'),bytes);
 results.push({route,status:response.status,bytes:bytes.length,durationMs:Date.now()-start});
 await fs.writeFile(path.join(out,process.env.AUDIT_EXPORT_ROUTE?route+'-fixed.json':'routes.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results.at(-1)));
}
