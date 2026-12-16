import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';

const base='http://127.0.0.1:3199';
const stage=(await fs.readFile('/private/tmp/lecture-erd-runtime-path','utf8')).trim();
assert(stage.startsWith('/private/tmp/lecture-erd-runtime.'));
const pid=execFileSync('lsof',['-nP','-iTCP:3199','-sTCP:LISTEN','-t'],{encoding:'utf8'}).trim();
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/erd');
const chapter=JSON.parse(await fs.readFile(path.join(dir,'chapter.json')));
const projects=JSON.parse(await fs.readFile(path.join(stage,'data/projects.json'))).projects;
const post=(route,body)=>fetch(base+'/api/'+route,{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify(body)});
const result=[];
for(const record of chapter){
  const p=projects.find(p=>p.id===record.id);
  assert(p.reviewedByTeacher);
  const blocked=await post('export-html',{projectId:p.id});
  assert.equal(blocked.status,422);
  const reviewed=await post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});
  assert.equal(reviewed.status,200,reviewed.ok?'':await reviewed.text());
  for(const ext of ['html','pdf']){
    const response=await post('export-'+ext,{projectId:p.id});
    assert.equal(response.status,200,response.ok?'':await response.text());
    await fs.writeFile(path.join(dir,'chapter-'+record.name+'.'+ext),Buffer.from(await response.arrayBuffer()));
  }
  result.push({id:p.id,name:record.name,oldApproval:blocked.status,newApproval:reviewed.status});
}
await fs.writeFile(path.join(dir,'old-approval.json'),JSON.stringify(result,null,2));
