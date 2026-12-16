import fs from 'node:fs/promises';
import path from 'node:path';
import {planEpisodeVisualVariety} from '../../src/core/episode-visual-variety.ts';
import {observeTeachingOutput} from '../../src/core/teaching-design.ts';
const root=path.resolve(import.meta.dirname,'../..');
const old=path.join(root,'docs/full-audit-2026-12-11/sql-chapter-2026-12-12');
const out=path.join(root,'docs/full-audit-2026-12-11/teaching-design-fix-2026-12-12');
const lessons=[];
for(let i=1;i<=4;i++){
  const project=JSON.parse(await fs.readFile(path.join(old,`lesson-${i}-project.json`),'utf8'));
  const beats=project.beats.map((b:any)=>({...b,h5Html:undefined,h5TemplateId:undefined}));
  const plans=planEpisodeVisualVariety(beats,[],{episodeOrdinal:i-1,preserveAppearance:true});
  lessons.push({lesson:i,title:project.title,scenes:plans.map((p,index)=>({id:p.beatId,title:beats[index].title,previous:observeTeachingOutput(project.beats[index].h5Html??''),planned:p.teachingDesign}))});
}
await fs.writeFile(path.join(out,'chapter-plan-comparison.json'),JSON.stringify({status:'Planning only: not 28 regenerated scenes',lessons},null,2));
console.log(JSON.stringify(lessons.map(l=>({lesson:l.lesson,operations:[...new Set(l.scenes.map(s=>s.planned?.operation))]}))));
