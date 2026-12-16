import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createStarterReelProject, sanitizeBeats} from '../../src/core/video-dsl';
import {H5_MULTIDOMAIN_TEMPLATES} from '../../src/core/h5-templates';

const api = 'http://127.0.0.1:3199';
const out = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/piles');
const stage = (await fs.readFile('/private/tmp/lecture-pile-build-path', 'utf8')).trim();
const pid = execFileSync('lsof', ['-nP','-iTCP:3199','-sTCP:LISTEN','-t'], {encoding:'utf8'}).trim();
assert(stage.startsWith('/private/tmp/lecture-pile-build.'));
assert(execFileSync('lsof',['-a','-p',pid,'-d','cwd','-Fn'],{encoding:'utf8'}).split('\n').includes('n'+stage));
const headers = {origin:api,'Content-Type':'application/json'};
const post = (route:string, data:object) => fetch(api+'/api/'+route, {method:'POST',headers,body:JSON.stringify(data)});
const starter = createStarterReelProject();
const title = 'Độ lún của nhóm cọc';
const narration = 'Đường cong minh họa biến dạng của nền đất. Để ước tính độ lún của nhóm cọc, cần biết tải trọng và đặc trưng của các lớp đất.';
const name = 'Bài đọc về nhóm cọc.txt';
const source = [title,narration,'Hình minh họa. Đáy tầng hầm. Móng ảo.',
  'Tài liệu tham khảo: FHWA GEC 12, tập I, mục 7.3.5.3. https://www.fhwa.dot.gov/engineering/geotech/pubs/gec12/nhi16009_v1.pdf#page=366'].join('\n');
await fs.writeFile(path.join(out,'source.txt'),source);
const form = new FormData();form.append('files',new Blob([source]),name);
const ing = await fetch(api+'/api/ingest',{method:'POST',headers:{origin:api},body:form});
assert.equal(ing.status,200);const {assets} = await ing.json();
const speech = await post('tts',{mode:'single-beat',text:narration,voiceId:'vieneu:Mai Anh'});
assert.equal(speech.status,200,speech.ok?'':await speech.text());
const audio = await speech.json();assert(audio.audioId);
const native = {...starter.beats[3], title, narration, sourceRef:name, sourceExcerpt:narration, sourceAnchor:title,
  diagramLabels:['Đáy tầng hầm'], durationMs:audio.durationMs, audioUrl:audio.audioUrl, audioId:audio.audioId};
const base = {...starter,title,assets,groundingMode:'strict-source',beats:[native],voiceId:'vieneu:Mai Anh'};
const create = async (body:object) => {
  const res = await post('projects',body);assert.equal(res.status,200);return (await res.json()).project;
};
const checkReview = (p:any) => post('projects/review',{projectId:p.id,revision:p.revision,confirmed:true});
const evidence: {pending:object[],approved:object[]} = {pending:[],approved:[]};
const [unrelated] = sanitizeBeats([{title:'Vòng lặp Python',narration:'Vòng lặp duyệt danh sách.',visualMode:'diagram-2d'}]);
assert.equal(unrelated.diagramPreset,undefined);
for (const beat of [unrelated,{...native,h5TemplateId:'error:Không tạo được cảnh'},{...native,visualMode:'h5-scene'}]) {
  const p = await create({...base,beats:[{...beat,audioId:audio.audioId,durationMs:audio.durationMs}],groundingMode:'open-knowledge',assets:[]});
  const res = await checkReview(p);const {issues} = await res.json();assert.equal(res.status,422);
  assert(issues.some((i:any)=>i.code==='VISUAL_MISSING'));evidence.pending.push({title:beat.title,status:res.status,issues});
}
await fs.writeFile(path.join(out,'builtin.html'),H5_MULTIDOMAIN_TEMPLATES.find(t=>t.id==='h5-civil-pile-group')!.buildHtml());
for (const [ratio,slug,themeId] of [['16:9','wide','cream-editorial'],['9:16','portrait','midnight-tech']]) {
  const p = await create({...base,aspectRatio:ratio,themeId});
  const before = await post('export-html',{projectId:p.id});assert.equal(before.status,422);
  const review = await checkReview(p);assert.equal(review.status,200,review.ok?'':await review.text());
  const {project:approved} = await review.json();
  evidence.approved.push({id:p.id,revision:approved.revision,slug,ratio,durationMs:native.durationMs,preReview:before.status,review:review.status});
  await fs.writeFile(path.join(out,'results.json'),JSON.stringify(evidence,null,2));
  for (const format of ['html','pdf','mp4']) {
    const file = await post('export-'+format,{projectId:p.id,fps:24});assert.equal(file.status,200,file.ok?'':await file.text());
    await fs.writeFile(path.join(out,slug+'.'+format),Buffer.from(await file.arrayBuffer()));
  }
}
