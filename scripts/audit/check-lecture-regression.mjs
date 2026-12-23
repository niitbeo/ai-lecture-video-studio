// Compare a recheck with the original AI cohort. Read only, no generation.
// node scripts/audit/check-lecture-regression.mjs <original-dir> <rechecked-dir>
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';

const [baseline,current]=process.argv.slice(2);
const json=(dir,name)=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
const errors=[], projects=new Set(), domains=new Set(), builds=new Set(), pictures=new Set();
let stories=0, comparisons=0, unchanged=0, views=0, submitted=0;
for(let i=1;i<=14;i++){
  const key=String(i).padStart(2,'0');
  const check=(condition,reason)=>{if(!condition)errors.push(key+' · '+reason)};
  try{
    const before=json(baseline,key), after=json(current,key), audit=json(current,key+'-audit');
    projects.add(after.projectId);
    domains.add(after.domain);
    builds.add(after.buildId);
    check(before.projectId===after.projectId && audit.id===after.projectId,'Khác dự án');
    check(before.prompt===after.prompt && before.domain===after.domain,'Đổi đề hoặc ngành');
    check((before.storyBuild||before.buildId)===after.storyBuild,'Khác phiên bản tạo kịch bản');
    check(after.scenes.length===6 && same(before.scenes,after.scenes),'Kịch bản đã thay đổi');
    if(same(before.scenes,after.scenes))unchanged++;
    check(after.stage==='exported' && after.audio===6 && after.h5===6 && !after.failed?.length,'Chưa đủ H5, âm thanh hoặc HTML');
    stories+=after.scenes.length;
    submitted+=after.pending.length;
    check(audit.rows.length===6,'Thiếu cảnh khi đo');
    const pairs=new Set(audit.pairs.filter(p=>p.measured).map(p=>p.a+'-'+p.b));
    for(let a=1;a<=6;a++)for(let b=a+1;b<=6;b++){
      if(pairs.has(a+'-'+b))comparisons++;
      else check(false,'Chưa đo '+a+'-'+b);
    }
    for(const p of audit.pairs)check(!p.repeat && !p.panels,'Cần xem cặp '+p.a+'-'+p.b);
    for(const [idx,row] of audit.rows.entries()){
      const tag='Cảnh '+(idx+1);
      check(row.scene===idx+1 && row.title===after.scenes[idx].title && !row.missing,tag+' thiếu hoặc sai thứ tự');
      check(!row.conflicts.length && !row.errors.length,tag+' có xung đột hoặc lỗi trình duyệt');
      check(same(row.views.map(v=>v.ratio).sort(),['16:9','9:16']),tag+' thiếu tỷ lệ');
      for(const v of row.views){
        views++;
        check(same(v.frames.map(f=>f.phase),[.15,.55,.95,.55]) && v.seekTextStable,tag+' thiếu mốc hoặc tua sai');
        check(v.frames[2].art && !v.frames[2].art.small,tag+' hình nhỏ hoặc chưa đo được');
        for(const f of v.frames){
          check(!f.conflicts.length && !f.evidence.length,tag+' '+v.ratio+' '+[...f.conflicts,...f.evidence].join(', '));
          check(statSync(join(current,'frames',f.image)).size>0 && !pictures.has(f.image),tag+' thiếu ảnh hoặc trùng tên ảnh');
          pictures.add(f.image);
        }
      }
    }
    const [gate]=json(current,key+'-offline');
    const hash=createHash('sha256').update(readFileSync(join(current,key+'.html'))).digest('hex');
    check(gate.hash===hash && after.sha===hash && gate.count===6 && gate.status==='no-detected-fault' &&
      Object.keys(gate.checks).length>0 && Object.values(gate.checks).every(v=>v==='measured'),'Chưa xác nhận bản ngoại tuyến');
  }catch(e){check(false,e.message)}
}
if(projects.size!==14||domains.size!==14||builds.size!==1)errors.push('Thiếu 14 dự án riêng, 14 ngành hoặc nhiều phiên bản đo');
console.log(JSON.stringify({unchanged,stories,submitted,views,comparisons,frames:pictures.size,errors},null,2));
if(errors.length)process.exitCode=1;
