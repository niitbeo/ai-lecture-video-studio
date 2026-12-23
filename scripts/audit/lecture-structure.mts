// Keep source warnings visible alongside measured similarity, also on resume.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {auditEpisodeCompositions} from '../../src/core/visual-composition';
const dir=process.argv[2];
const entries={};
for(let i=1;i<=14;i++){
  const k=String(i).padStart(2,'0');
  const meta=JSON.parse(readFileSync(join(dir,k+'.json'),'utf8'));
  if(!meta.scenes?.length){
    entries[k]={missing:true,repeats:[]};
    process.exitCode=1;
    continue;
  }
  const {project}=await (await fetch('http://127.0.0.1:3100/api/projects?id='+meta.projectId)).json();
  if(meta.projectId!==project.id||project.beats.length!==6||
    project.beats.some((b,j)=>b.title!==meta.scenes[j].title || b.narration!==meta.scenes[j].narration || b.id!==meta.scenes[j].id))
    throw Error('Chưa thể đối chiếu dự án '+k);
  const missing=project.beats.filter(b=>!b.h5Html).map(b=>b.id);
  if(missing.length||meta.stage!=='exported')process.exitCode=1;
  entries[k]={...auditEpisodeCompositions(project.beats),missing};
}
writeFileSync(join(dir,'structure.json'),JSON.stringify(entries,null,2));
