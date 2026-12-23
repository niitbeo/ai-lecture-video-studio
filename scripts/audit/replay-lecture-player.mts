// Render a frozen project through the real offline player without touching Studio.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {buildStandaloneLmsHtml} from '../../src/server/lms-html-exporter';
import type {VideoBeat} from '../../src/core/video-dsl';

const [root,input,metadata]=process.argv.slice(2);
const project=JSON.parse(readFileSync(input,'utf8'));
const meta=JSON.parse(readFileSync(metadata,'utf8'));
assert.equal(project.id,meta.projectId);
const report=JSON.parse(readFileSync(join(root,'visuals.json'),'utf8'));
assert(report.ok);
const replacements=new Set(report.reports.map((r:{id:string})=>r.id));
const beats=project.beats.map((beat:VideoBeat,i:number)=>{
  const key=meta.k+'-'+(i+1);
  return replacements.has(key)?{...beat,h5Html:readFileSync(join(root,key+'.html'),'utf8')}:beat;
});
assert.deepEqual(beats.map(({id,title,narration}:VideoBeat)=>({id,title,narration})),meta.scenes);
const {html,embeddedAudioCount}=await buildStandaloneLmsHtml({...project,beats},{requireAudio:true});
assert.equal(embeddedAudioCount,beats.length);
const sha=createHash('sha256').update(html).digest('hex');
writeFileSync(join(root,'language.html'),html);
writeFileSync(join(root,'language.json'),JSON.stringify({sha,scenes:meta.scenes}));
