import fs from 'node:fs/promises';
import path from 'node:path';
import {getProjectById,updateProjectFromSnapshot} from '../../src/server/project-repository.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/network-chapter-2026-12-12');
if(!process.cwd().startsWith('/private/tmp/lecture-network-chapter-'))throw new Error('Isolated store required');
const state=JSON.parse(await fs.readFile(path.join(out,'generation-state.json'),'utf8'));
let p=await getProjectById(state.lessons[2].projectId);if(!p)throw new Error('Missing project');
const changes=[];
const beats=p.beats.map(b=>{
 let narration=b.narration;
 if(b.id==='beat_3')narration=narration.replace('không policy routing hay metric','không xét policy routing hay so sánh metric');
 if(b.id==='beat_5')narration='Router chuyển tiếp phải giảm TTL ít nhất một. Trong ví dụ lab này, ta xét mức giảm một: TTL ban đầu 64 qua R1 còn 63. Giá trị 64 là dữ liệu lab tự chọn, không bắt buộc cho mọi hệ điều hành. TTL không phải số router đã đi qua.';
 if(narration!==b.narration)changes.push({lesson:3,beatId:b.id,before:b.narration,after:narration,reason:'Editorial clarification after source review; RFC 1812 section 5.3.1 requires decrement by at least one.'});
 return {...b,narration};
});
if(changes.length){p=await updateProjectFromSnapshot(p,{beats,reviewedByTeacher:false});await fs.writeFile(path.join(out,'editorial-changes.json'),JSON.stringify(changes,null,2));}
console.log(JSON.stringify({editorialChanges:changes.length,teacherApproved:false}));
