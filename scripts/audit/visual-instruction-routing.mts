import fs from 'node:fs/promises';
import path from 'node:path';
import { planEpisodeVisualVariety } from '../../src/core/episode-visual-variety';
import { auditTeachingOutput } from '../../src/core/teaching-design';
const fixtures=[
  ['Mạch điện nối tiếp, định luật Ohm','PhysicsViz.circuit'],
  ['Vẽ lô đất chữ nhật và khoảng lùi trước, sau','InteriorViz.lotSetback'],
  ['Vẽ cây cú pháp của câu tiếng Anh theo cụm danh từ và cụm động từ','EditorialViz.syntaxTree'],
];
const results=[];
for(const [instruction,expected] of fixtures) {
  for(const field of ['visualConcept','animationAction']) {
    const beat={id:'one',title:'Quan sát ví dụ',narration:'Theo dõi hình và giải thích kết quả.',visualMode:'h5-scene' as const,[field]:instruction};
    const plan=planEpisodeVisualVariety([beat])[0].teachingDesign;
    const generic=auditTeachingOutput('<svg><rect/><text>Minh họa</text></svg>',beat,plan);
    results.push({field,instruction,expected,planned:plan?.engine,genericAccepted:generic.ok});
  }
}
const before=process.argv.includes('--before');
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12');
await fs.writeFile(path.join(dir,'visual-instructions-'+(before?'before':'after')+'.json'),JSON.stringify(results,null,2)+'\n');
console.log(results);
if(!before && results.some(r=>r.planned!==r.expected || r.genericAccepted))process.exitCode=1;
