import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../..');
const out=path.join(root,'docs/full-audit-2026-12-11/network-chapter-2026-12-12');
if(!process.cwd().startsWith('/private/tmp/lecture-network-chapter-'))throw new Error('Isolated store required');
const state=JSON.parse(await fs.readFile(path.join(out,'generation-state.json'),'utf8'));
const requests=JSON.parse(await fs.readFile(path.join(out,'repair-requests.json'),'utf8').catch(()=>'[]'));
const results=[];
for(const [i,row] of state.lessons.entries()){
  if(process.env.AUDIT_LESSONS && !process.env.AUDIT_LESSONS.split(',').map(Number).includes(i+1))continue;
  let project=(await(await fetch(`http://127.0.0.1:3186/api/projects?id=${row.projectId}`)).json()).project;
  if(!project?.beats?.length)continue;
  await fs.mkdir(path.join(out,'first-pass'),{recursive:true});
  await fs.writeFile(path.join(out,'first-pass',`lesson-${i+1}-project.json`),JSON.stringify(project,null,2),{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e});
  for(const beat of project.beats){
    const request=requests.find((r:any)=>r.lesson===i+1&&r.beatId===beat.id);
    if((beat.h5Html||beat.visualMode==='title-card'||beat.visualMode==='image-focus')&&!request)continue;
    const body={projectId:project.id,beatId:beat.id,renderMode:'auto',persist:true,customInstruction:request?.instruction??'Giữ nguyên dữ liệu và nội dung nguồn của cảnh. Sửa nguyên nhân khiến cảnh chưa tạo được H5; nếu có thực hành thì phải có điều khiển thật, reset và không để tua ghi đè lựa chọn. Không thay bằng hình chung chung mất nội dung.'};
    const response=await fetch('http://127.0.0.1:3186/api/generate-h5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(1200000)});
    const result=await response.json();
    await fs.writeFile(path.join(out,`repair-${i+1}-${beat.id}.json`),JSON.stringify({request:body,status:response.status,result},null,2));
    await fs.writeFile(path.join(out,`repair-history-${Date.now()}-${i+1}-${beat.id}.json`),JSON.stringify({request:body,status:response.status,result},null,2));
    results.push({lesson:i+1,beatId:beat.id,status:response.status,error:result.error});
    console.log(JSON.stringify(results.at(-1)));
  }
  project=(await(await fetch(`http://127.0.0.1:3186/api/projects?id=${row.projectId}`)).json()).project;
  await fs.writeFile(path.join(out,`lesson-${i+1}-project.json`),JSON.stringify(project,null,2));
  await fs.mkdir(path.join(out,`lesson-${i+1}`),{recursive:true});
  for(const[j,b]of project.beats.entries())if(b.h5Html)await fs.writeFile(path.join(out,`lesson-${i+1}/scene-${j+1}.html`),b.h5Html);
}
await fs.writeFile(path.join(out,'repair-results.json'),JSON.stringify(results,null,2));
