import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {NextRequest} from 'next/server';
import {POST} from '../../src/app/api/generate-h5/route.ts';
import {getProjectById} from '../../src/server/project-repository.ts';
import {closePresentationInspector} from '../../src/server/presentation-render-audit.ts';
import {closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
const root=path.resolve(import.meta.dirname,'../..');
const out=path.join(root,'docs/full-audit-2026-12-11/presentation-diversity-2026-12-12');
if(!process.cwd().startsWith('/private/tmp/lecture-diversity-'))throw Error('Test copy required');
const hashes=async()=>Object.fromEntries(await Promise.all((await fs.readdir(path.join(root,'data'))).filter(n=>n.endsWith('.json')).map(async n=>[n,crypto.createHash('sha256').update(await fs.readFile(path.join(root,'data',n))).digest('hex')])));
const before=await hashes();
const state=JSON.parse(await fs.readFile(path.join(out,'generation-state.json'),'utf8'));
const targets:Record<number,number[]>={2:[3,4,5],3:[2,3,5,7],4:[4,6]};
try{
 for(const [lesson,scenes] of Object.entries(targets)){
  if(process.env.AUDIT_LESSONS&&!process.env.AUDIT_LESSONS.split(',').includes(lesson))continue;
  const id=state.lessons[Number(lesson)-1].projectId;
  const p=(await getProjectById(id))!;
  const dir=path.join(out,`lesson-${lesson}`);await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,'before.json'),JSON.stringify(p,null,2),{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e});
  for(const index of scenes){
   if(process.env.AUDIT_SCENES&&!process.env.AUDIT_SCENES.split(',').map(Number).includes(index))continue;
   const beat=p.beats[index-1];
   const body={projectId:id,beatId:beat.id,renderMode:'auto',persist:true,customInstruction:'Dựng lại hình để giải thích trực tiếp đối tượng, cơ chế và biến đổi trong nguồn. Giữ nguyên lời giảng, dữ kiện và nhãn. Không đổi chữ trên cùng khung bốn ô/sơ đồ ghim; không thêm biểu đồ chỉ để đủ loại. Ưu tiên một mô hình có chuyển động mang ý nghĩa, nhãn gắn trực tiếp đối tượng và đọc được ở cả hai tỷ lệ.'};
   console.log(JSON.stringify({event:'start',lesson,index,title:beat.title}));
   const response=await POST(new NextRequest('http://localhost:3186/api/generate-h5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
   const result=await response.json();
   await fs.writeFile(path.join(dir,`generation-${index}-${Date.now()}.json`),JSON.stringify({status:response.status,result},null,2));
   const current=(await getProjectById(id))!;
   await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(current,null,2));
   await fs.writeFile(path.join(out,`lesson-${lesson}-project.json`),JSON.stringify(current,null,2));
   if(response.ok)await fs.writeFile(path.join(dir,`scene-${index}.html`),current.beats[index-1].h5Html!);
   console.log(JSON.stringify({event:'finish',lesson,index,status:response.status,error:result.error}));
  }
 }
}finally{
 await closePresentationInspector();
 await closeBrowserH5Verifier();
 await fs.writeFile(path.join(out,`data-integrity-${process.env.AUDIT_LESSONS||'all'}.json`),JSON.stringify({realDataUnchanged:JSON.stringify(before)===JSON.stringify(await hashes()),localTestCopy:true}));
}
