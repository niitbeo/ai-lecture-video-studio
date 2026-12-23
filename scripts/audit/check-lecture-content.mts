// Read-only check against the current production content rules. Does not
// instantiate a provider, run a renderer, or import reference answers.
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {prepareTeachingStage} from '../../src/server/lesson-stage';
import {lessonFacts} from '../../src/core/lesson-facts';
const dir=process.argv[2];
const checks=[];
for(let i=1;i<=14;i++){
  const key=String(i).padStart(2,'0');
  const path=join(dir,key+'.json');
  if(!existsSync(path))continue;
  const data=readFileSync(path);
  const {projectId,prompt,scenes}=JSON.parse(data.toString());
  const errors=scenes?.length===6?prepareTeachingStage(prompt,scenes,true).errors:['Chưa có đủ sáu cảnh.'];
  checks.push({key,projectId,hash:createHash('sha256').update(data).digest('hex'),errors,facts:lessonFacts(prompt)});
}
console.log(JSON.stringify(checks,null,2));
if(checks.length!==14||checks.some(c=>c.errors.length))process.exitCode=1;
