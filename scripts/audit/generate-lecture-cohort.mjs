// Launch with node scripts/audit/generate-lecture-cohort.mjs <input-dir> <empty-output-dir> --preflight=<evidence.json>
// Each new project gets one storyboard and one automatic drawing request.
// No PATCH, no regenerating individual beats, no reference answers in requests.
import {checkLessonChains} from './check-lesson-chains.mjs';
import {lectureSourceHash} from './lecture-source-hash.mjs';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {request} from 'node:http';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
const [inputs,dir]=process.argv.slice(2);
// An optional second pass requires a different build. Use a separate
// evidence directory and retain every accepted drawing and narration. Include only repeats confirmed by the rendered audit.
const previous=process.argv.find(a=>a.startsWith('--resume-missing='))?.split('=')[1];
const compareSamples=process.argv.includes('--recheck-placeholders');
if(compareSamples)assert(previous&&!process.argv.includes('--verify-only')&&!process.argv.includes('--recheck-content'));
const verifyOnly=process.argv.includes('--verify-only');
const recheck=process.argv.includes('--recheck-content');
if(recheck)assert(previous&&!verifyOnly);
const decisions=recheck?JSON.parse(readFileSync(join(previous,'content.json'),'utf8')):[];
if(verifyOnly)assert(previous);
const build=()=>readFileSync('.next/BUILD_ID','utf8').trim();
const buildId=build();
const origin='http://127.0.0.1:3100';
const preflight=process.argv.find(a=>a.startsWith('--preflight='))?.slice('--preflight='.length);
assert(verifyOnly||preflight,'Hãy chạy verify-lecture-build.mts trước khi sinh lô 14 bài.');
if(preflight){
  const evidence=JSON.parse(readFileSync(preflight,'utf8'));
  assert(evidence.verified && evidence.buildId===buildId && evidence.flagged===14 && evidence.auditFlag===14 && !evidence.originalAlerts,
    'Chưa kiểm đủ 14 lỗi trên bản dựng này.');
  assert.equal(evidence.sourceHash,lectureSourceHash(Date.parse(evidence.built)),'Mã nguồn thay đổi sau khi kiểm.');
  const visualFile=process.argv.find(a=>a.startsWith('--visuals='))?.slice('--visuals='.length);
  if(visualFile){
    const v=JSON.parse(readFileSync(visualFile,'utf8'));
    assert(v.ok && v.sourceHash===evidence.sourceHash && !v.errors.length &&
      new Set(v.reports.map(r=>r.id)).size===10 && v.reports.length===10 &&
      v.reports.filter(r=>r.pair?.wasRepeated&&!r.pair.repeat).length===2 &&
      v.reports.every(r=>!r.issues.length&&r.views.length===2&&['16:9','9:16'].every(ratio=>
        r.views.some(view=>view.ratio===ratio&&view.frames.length===4))),
      'Chưa kiểm xong 8 cảnh và 2 cặp lặp trên phiên bản này.');
  }
  // A fresh cohort must pass all historical fixtures on this build before
  // the first write, including the current compiler and the offline player.
  if(!verifyOnly&&(!previous||compareSamples)){
    const root=process.argv.find(a=>a.startsWith('--replays='))?.slice('--replays='.length);
    assert(root&&visualFile,'Cần --replays=<thư mục kiểm tra> và --visuals=<báo cáo gốc>.');
    checkLessonChains(join(root,'chains'),evidence.sourceHash);
    checkLessonChains(join(root,'contracts'),evidence.sourceHash,true);
    checkLessonChains(join(root,'alignment'),evidence.sourceHash,'alignment');
    const read=name=>JSON.parse(readFileSync(join(root,name+'.json'),'utf8'));
    const batches={
      actions:'01-4 01-6 02-4 03-3 03-4 03-6 04-2 04-4 05-1 05-6 06-1 06-4 06-6 07-5 08-5 08-6 09-2 09-4 10-6 11-5 11-6 12-1 12-2 12-3 14-3',
      compiled:'02-2 02-5 03-2 03-3 03-4 03-5 03-6 04-3 04-4 05-2 06-2 06-4 06-5 07-4 07-5 07-6 09-2 09-3 09-4 10-2 10-6 11-2 11-4 11-5 11-6 12-1 12-3 13-2 13-5 14-2',
      base:'02-2 02-3 04-1 05-2 07-2 07-5 08-2 09-2 12-6 14-1',
      additional:'02-2 03-4 04-3 04-5 04-6 10-1 12-2 14-1',
      program:'10-5 11-6 12-2 01-2 01-3 02-1 02-4 02-5 02-6 03-1 03-2 04-4 04-5 05-5 05-6 07-3 07-4',
      '.':'01-1 02-5 03-1 03-2 03-4 03-5 04-2 04-4 05-2 05-5 06-3 06-4 07-2 07-6 08-2 08-4 09-2 10-2 10-5 11-1 12-3 12-4 14-5',
    };
    batches.blocked='01-4 02-1 02-4 02-6 03-4 03-6 05-4 05-5 06-6 07-4 07-5 08-1 10-1 11-6 12-1 12-5 12-6 14-3';
    batches.recent='01-4 01-6 02-2 02-4 02-6 03-1 03-5 03-6 05-4 05-6 06-3 09-5 10-4 13-6';
    batches.cohort='01-6 02-1 02-2 02-3 02-4 02-5 02-6 03-1 03-5 05-1 05-5 06-1 06-5 06-6 07-2 08-2 09-4 09-5 09-6 11-6 12-5 14-1 14-3';
    batches.proofs='01-5 03-6 05-6 06-4 07-1 08-3 08-6 09-3 10-3 10-6 11-1 11-2 11-3 11-5 13-1 13-2 13-3 13-4 13-5 13-6';
    batches.heldout='01-1 02-1 02-2 02-3 02-4 02-5 02-6 03-2 04-1 04-5 05-3 07-2 07-4 07-5 07-6 09-3 12-6';
    for(const [folder,ids] of Object.entries(batches)){
      const report=read(join(folder,'visuals'));
      assert(report.ok&&!report.errors.length&&report.sourceHash===evidence.sourceHash,folder);
      assert.deepEqual(report.reports.map(row=>row.id).sort(),ids.split(' ').sort());
      for(const row of report.reports){
        assert(!row.issues.length&&!row.pair?.repeat,row.id);
        assert.deepEqual(row.views.map(v=>v.ratio).sort(),['16:9','9:16']);
        for(const view of row.views){
          assert.deepEqual(view.frames.map(f=>f.phase),[.15,.55,.95,.55]);
          if(folder==='actions'){
            assert(view.frames.every(f=>f.art&&!f.art.small),row.id+' '+view.ratio);
            assert.equal(view.frames[1].text,view.frames[3].text);
            if(row.id==='14-3')assert.equal(view.frames[2].metrics.paintedUnits,11);
          }
          for(const [i,frame] of view.frames.entries()){
            assert.equal(frame.image,row.id+'-'+(view.ratio==='16:9'?960:540)+'-'+i+'.jpg');
            assert(readFileSync(join(root,folder,frame.image)).length>0);
          }
        }
      }
    }
    const labels=read('annotations');
    assert.equal(labels.sourceHash,evidence.sourceHash);
    assert.equal(labels.evidence.length,8);
    for(const ratio of ['16:9','9:16']){
      const views=labels.evidence.filter(f=>f.aspectRatio===ratio);
      assert.deepEqual(views.map(f=>f.phase),[.15,.55,.95,.55]);
      for(const f of views){
        assert.equal(f.points,8);
        assert.deepEqual(f.labels,['A','B','C','D','A′','B′','C′','D′']);
        assert.deepEqual(f.conflicts,[]);
      }
    }
    assert(labels.forces.length===2 && labels.forces.every(s=>s.includes('Ay = 12 kN')&&s.includes('−120 kN·m')));
    assert(labels.circuits.length===2 && labels.circuits.every(s=>s.includes('I = 12 V / 2 Ω = 6 A')&&s.includes('2 A + 4 A = 6 A')));
    const openings=read('openings/openings');
    assert(openings.ok&&openings.sourceHash===evidence.sourceHash&&openings.reports.length===54);
    for(const {image,art,tiny} of openings.reports)
      assert(art&&!art.small&&!tiny.length&&readFileSync(join(root,'openings',image)).length>0);
    const [offline]=read('offline');
    assert(offline.status==='no-detected-fault'&&offline.count===6&&!offline.issues.length);
    assert.equal(offline.hash,createHash('sha256').update(readFileSync(join(root,'language.html'))).digest('hex'));
  }
  const home=await fetch(origin+'/',{redirect:'error'});
  assert(home.ok && (await home.text()).includes(buildId),'Máy chủ 3100 khác bản đã kiểm.');
}
if(process.argv.includes('--check-only')){
  assert(preflight&&(!previous||compareSamples)&&!verifyOnly);
  console.log('Đã kiểm tra điều kiện sinh mới. Chưa ghi dự án hoặc gọi AI.');
  process.exit(0);
}
const api=(name,body)=>new Promise((resolve,reject)=>{
  assert.equal(build(),buildId);
  const req=request(origin+'/api/'+name,{method:body?'POST':'GET',headers:{origin,'content-type':'application/json'}},res=>{
    const chunks=[];
    res.on('data',c=>chunks.push(c));
    res.on('error',reject);
    res.on('end',()=>{
      const data=Buffer.concat(chunks);
      if(name==='export-html' && res.statusCode===200 && /html/i.test(res.headers['content-type']||''))return resolve(data);
      let json;
      try{json=JSON.parse(data)}catch{return reject(Error(name+' '+res.statusCode+' '+data.toString().slice(0,180)))}
      if(res.statusCode!==200)return reject(Error(name+' '+res.statusCode+' '+String(JSON.stringify(json.failedBeats??json.error)).slice(0,2500)));
      resolve(json);
    });
  });
  req.on('error',reject);
  req.end(body?JSON.stringify(body):undefined);
});
const ids=Array.from({length:14},(_,i)=>String(i+1).padStart(2,'0'));
const load=k=>JSON.parse(readFileSync(join(inputs,k+'-input.json'),'utf8'));
const specs=ids.map(load);
assert.equal(new Set(specs.map(x=>x.domain)).size,14);
mkdirSync(dir,{recursive:true});
const file=k=>join(dir,k+'.json');
const {settings}=await api('settings');
assert.equal(settings.providerId,'antigravity-cli');
assert.match(settings.model,/^gemini-helium-/);
const signature=p=>p.beats.map(({id,title,narration})=>({id,title,narration}));
// A GET signs local TTS URLs afresh. Compare the resource and every other
// field exactly. Do not print signed links or the HTML of an entire project.
function durableBeat(beat){
  if(!/^\/api\/tts\/[a-zA-Z0-9_-]+\?mediaToken=[\w.-]+$/.test(beat.audioUrl??''))return beat;
  return {...beat,audioUrl:beat.audioUrl.split('?')[0]};
}
async function run(k){
  if(existsSync(file(k)))return;
  const {domain,prompt}=load(k);
  const record={k,buildId,domain,prompt,start:new Date().toISOString()};
  const log=(stage,info={})=>{
    Object.assign(record,info,{stage,last:new Date().toISOString()});
    writeFileSync(file(k),JSON.stringify(record,null,2));
    console.log(record.last,k,stage,record.h5??'',record.error?.slice(0,225)??'');
  };
  try { writeFileSync(file(k),JSON.stringify(record),{flag:'wx'}) }
  catch(e){if(e.code==='EEXIST')return;throw e}
  log('start');
  const voice={voiceId:'vi-VN-NamMinhNeural',speechRate:1};
  const conf={domain,prompt,aspectRatio:'16:9',targetDurationSec:90,depthPreset:'summary',visualMixMode:'pure-h5',groundingMode:'open-knowledge',assets:[],subtitleMode:'vi',subtitlePreset:'classic',...voice,transitionStyle:'crossfade'};
  try{
    const snapshot=previous?readFileSync(join(previous,k+'.json')):undefined;
    let prior=snapshot?JSON.parse(snapshot):undefined;
    if(verifyOnly)assert(prior?.stage==='exported' && prior.scenes?.length===6);
    if(prior){
      assert.notEqual(prior.buildId,buildId);
      assert.equal(prior.prompt,prompt);
      assert.equal(prior.domain,domain);
      assert.match(prior.projectId,/^proj_[a-z0-9]+$/);
      assert(['partial','error','exported'].includes(prior.stage));
    }
    // A failed knowledge gate invalidates the whole lesson. Never mutate
    // that project, request a fresh one with exactly the original prompt.
    if(recheck){
      const decision=decisions.find(x=>x.key===k);
      assert.equal(decision.hash,createHash('sha256').update(snapshot).digest('hex'));
      assert.equal(decision.projectId,prior.projectId);
      if(decision.errors.length){
        record.rejectedProject=decision.projectId;
        record.rejectionReasons=decision.errors;
        prior=undefined;
      }
    }
    const before=prior ? (await api('projects?id='+prior.projectId)).project :
      (await api('projects',{...conf,title:'[QA '+buildId.slice(0,5)+' · '+k+'] '+domain})).project;
    const projectId=before.id;
    assert.equal(before.prompt,prompt);
    if(prior?.scenes)assert.deepEqual(signature(before),prior.scenes);
    else assert(!before.beats.some(b=>b.h5Html));
    if(compareSamples){
      const original=JSON.parse(readFileSync(join(previous,'inputs',k+'.json'),'utf8'));
      assert(prior?.scenes&&original.id===before.id);
      assert(isDeepStrictEqual(original.beats.map(durableBeat),before.beats.map(durableBeat)),
        'Dự án thử đã thay đổi sau khi lưu bản gốc.');
    }
    log('story',{projectId,previousBuild:prior?.buildId});
    const story=prior?.scenes?{project:before,usage:prior.storyUsage}:
      await api('generate',{...conf,projectId,mode:'full',stylePreset:'slide-lecture',userPickedTheme:false});
    assert(!story.usedFallbackDemo);
    assert.equal(story.usage.provider,'antigravity-cli');
    const scenes=signature(story.project);
    const pairLog=prior && join(previous,k+'-audit.json');
    const audit=pairLog&&existsSync(pairLog)?JSON.parse(readFileSync(pairLog,'utf8')):undefined;
    if(audit)assert.equal(audit.id,projectId);
    const duplicates=new Set(audit?.pairs.filter(p=>p.repeat && p.measured).map(p=>p.b));
    const offlinePath=prior && join(previous,k+'-offline.json');
    if(offlinePath && existsSync(offlinePath)){
      const [offline]=JSON.parse(readFileSync(offlinePath,'utf8'));
      assert.equal(offline.hash,prior.sha);
      for(const issue of offline.issues)if(issue.rule==='repeated-mounted-labels')duplicates.add(issue.scene);
    }
    const failed=new Set(prior?.failed?.map(x=>x.beatId));
    if(compareSamples){
      const examples=story.project.beats.filter(b=>
        /data-wcag-specimen="1"[^>]*>Aa<\/div>|"sample":"Aa"/u.test(b.h5Html??''));
      record.placeholderRechecks=examples.map(b=>b.id);
      for(const b of examples)failed.add(b.id);
    }
    const pending=story.project.beats.filter((b,i)=>!b.h5Html||failed.has(b.id)||duplicates.has(i+1)).map(b=>b.id);
    record.duplicateRechecks=[...duplicates];
    if(verifyOnly)assert(!pending.length && story.project.beats.every(b=>b.audioId||b.audioUrl));
    log('draw',{scenes,model:story.usage.model,storyUsage:story.usage,pending,storyBuild:prior?.scenes?(prior.storyBuild||prior.buildId):buildId});
    assert.equal(scenes.length,6);
    const drawing=pending.length?await api('generate-h5',{projectId,mode:'batch-all',renderMode:'auto',
      expectedRevision:story.project.revision,beatIds:pending}):{project:story.project};
    const p=drawing.project;
    assert.deepEqual(signature(p),scenes);
    for(const [index,b] of story.project.beats.entries())if(b.h5Html&&!pending.includes(b.id))assert.equal(b.h5Html,p.beats[index].h5Html);
    const h5=p.beats.filter(b=>b.h5Html).length;
    log('inspect',{h5,failed:drawing.failedBeats,warning:drawing.warningVi,usage:drawing.usage,review:drawing.compositionReview});
    if(h5!==scenes.length||drawing.failedBeats?.length)return log('partial');
    if(p.beats.some(b=>!(b.audioId||b.audioUrl)))try{await api('tts',{mode:'project',projectId,...voice})}catch(err){record.ttsError=String(err).slice(0,250)}
    const saved=(await api('projects?id='+projectId)).project;
    assert.deepEqual(signature(saved),scenes);
    assert.deepEqual(saved.beats.map(b=>b.h5Html),p.beats.map(b=>b.h5Html));
    log('export',{audio:saved.beats.filter(b=>b.audioId||b.audioUrl).length});
    const html=await api('export-html',{projectId});
    assert(Buffer.isBuffer(html));
    writeFileSync(join(dir,k+'.html'),html);
    log('exported',{sha:createHash('sha256').update(html).digest('hex')});
  }catch(err){
    if(record.projectId&&record.scenes){
      const saved=await api('projects?id='+record.projectId).catch(()=>null);
      if(saved?.project)record.h5=saved.project.beats.filter(b=>b.h5Html).length;
    }
    log('error',{error:String(err).replace(/mediaToken=[\w.-]+/g,'mediaToken=[redacted]').slice(0,3000)})
  }
}
// A transport failure can occur before the storyboard exists. Preserve
// the first result and re-enter through project creation, never a beat PATCH.
const storyFailures=process.argv.find(a=>a.startsWith('--retry-stories='))?.slice('--retry-stories='.length);
if(storyFailures)assert(!previous && storyFailures!==dir);
const queue=ids.filter(k=>{
  if(existsSync(file(k)))return false;
  if(!storyFailures)return true;
  const path=join(storyFailures,k+'.json');
  if(!existsSync(path))return false;
  const failed=JSON.parse(readFileSync(path,'utf8'));
  if(failed.stage!=='error'||failed.scenes?.length)return false;
  assert.equal(failed.buildId,buildId);
  assert.equal(failed.prompt,load(k).prompt);
  assert.equal(failed.domain,load(k).domain);
  return true;
});
if(process.argv.includes('--reverse'))queue.reverse();
if(process.argv.includes('--center'))queue.sort((a,b)=>Math.abs(+a-7.5)-Math.abs(+b-7.5));
await Promise.all(Array.from({length:storyFailures?1:2},async()=>{while(queue.length)await run(queue.shift())}));
