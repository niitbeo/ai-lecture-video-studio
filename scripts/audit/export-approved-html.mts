import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';import {lectureContentHash} from '../../src/server/lecture-preflight.ts';
const out=path.resolve('docs/full-audit-2026-12-11/e2e-2026-12-12');const rows=[];
for(const lesson of ['formula','data','diagram','animation','interactive']){
 const dir=path.join(out,lesson),p=JSON.parse(await fs.readFile(path.join(dir,'project.json'),'utf8'));
 const current=(await(await fetch('http://localhost:3100/api/projects?id='+p.id)).json()).project;
 assert.equal(current?.title,p.title);assert(p.title.startsWith('AUDIT ONLY'));assert(current.reviewedByTeacher);assert.equal(current.revision,p.revision);assert.equal(lectureContentHash(current),p.teacherReview.contentHash);
 const response=await fetch('http://localhost:3100/api/export-html',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId:p.id}),signal:AbortSignal.timeout(30000)});assert.equal(response.status,200);assert.equal(response.headers.get('x-lms-audio-count'),'6');
 const bytes=Buffer.from(await response.arrayBuffer());const file=path.join(dir,'route-lecture.html');
 await fs.copyFile(file,path.join(dir,'route-lecture-before-overlay-fix.html'),fs.constants.COPYFILE_EXCL).catch(e=>{if(e.code!=='EEXIST')throw e});await fs.writeFile(file,bytes);
 rows.push({lesson,route:'export-html',status:response.status,bytes:bytes.length,audioCount:6,approvedRevision:p.revision,approvedHash:p.teacherReview.contentHash});
}
await fs.writeFile(path.join(out,'html-reexport.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify(rows));
