// Validate an isolated reflow before any new paid/model-powered generation.
import {readFileSync,statSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {lectureSourceHash} from './lecture-source-hash.mjs';
const [old,compiled,board]=process.argv.slice(2);
const read=(path,name)=>JSON.parse(readFileSync(join(path,name+'.json'),'utf8'));
const stamp=lectureSourceHash(statSync('.next/BUILD_ID').mtimeMs);
const replay=read(compiled,'visuals');
const inputs=read(board,'layout-inputs');
const summary={build:readFileSync('.next/BUILD_ID','utf8').trim(),sourceHash:stamp,
 missingBefore:[],recreated:[],views:0,frames:0,pairs:0,repeated:[],signals:[],similarFrames:[],sameZones:[]};
assert(replay.ok&&replay.sourceHash===stamp&&stamp===inputs.sourceHash);
const pairs=read(board,'pairs');
const layouts=read(board,'layout');
const bars=read(board,'bar-pairs');
for(let k=1;k<=14;k++){
 const key=String(k).padStart(2,'0');
 const p=read(join(old,'inputs'),key);
 const a=read(board,key+'-audit');
 assert.equal(p.id,a.id);
 assert.equal(a.rows.length,6);
 for(const [i,beat] of p.beats.entries()){
   const id=key+'-'+(i+1),row=a.rows[i];
   assert.equal(row.scene,i+1);
   assert.equal(row.title,beat.title);
   assert(!row.missing);
   if(!beat.h5Html){
     summary.missingBefore.push(id);
     const r=replay.reports.find(r=>r.id===id);
     assert(r&&!r.issues.length&&inputs.log.some(v=>v.id===id&&v.fresh),id);
     summary.recreated.push(id);
   }
   for(const err of [...row.errors,...row.conflicts])summary.signals.push({id,err});
   assert.deepEqual(row.views.map(v=>v.ratio).sort(),['16:9','9:16']);
   for(const v of row.views){
     summary.views++;
     assert.deepEqual(v.frames.map(f=>f.phase),[.15,.55,.95,.55]);
     if(!v.seekTextStable)summary.signals.push({id,ratio:v.ratio,err:'seek'});
     for(const f of v.frames){
       assert(statSync(join(board,'frames',f.image)).size>0);
       summary.frames++;
       const errs=[...f.evidence,...f.conflicts];
       if(!f.art||f.art.small)errs.push('small or unmeasured');
       if(f.labels.some(l=>l.px<14))errs.push('small type');
       if(errs.length)summary.signals.push({id,ratio:v.ratio,phase:f.phase,errs});
     }
   }
 }
 assert(a.pairs.length===15&&a.pairs.every(p=>p.measured));
 for(const ratio of ['16:9','9:16']){
   const set=pairs.filter(p=>p.k===key&&p.ratio===ratio);
   assert.equal(new Set(set.map(t=>t.a+'-'+t.b)).size,15);
   summary.pairs+=set.length;
   for(const pair of set){
     if(pair.strict||pair.panels||pair.composition)summary.repeated.push(pair);
     if(pair.late>=.75)summary.similarFrames.push(pair);
   }
   for(const pair of layouts[ratio].similarBoxAndNotes.filter(p=>p.k===key))summary.sameZones.push({ratio,...pair});
 }
}
assert.equal(summary.missingBefore.length,24);
assert.equal(bars.measured.length,168);
summary.repeated.push(...bars.pairs);
summary.ok=!summary.repeated.length&&!summary.signals.length&&!summary.sameZones.length;
writeFileSync(join(board,'gate.json'),JSON.stringify(summary,null,2));
console.log('Rebuilt',summary.recreated.length,'frames',summary.frames,'pairs',summary.pairs,'similar',summary.similarFrames.length,'same zones',summary.sameZones.length,'repeated',summary.repeated.length,'signals',summary.signals.length);
if(!summary.ok)process.exitCode=1;
