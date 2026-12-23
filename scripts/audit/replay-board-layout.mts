// Offline layout regression. Mount archived content under current Studio
// styles only in an isolated test directory. Do not persist to Studio.
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {boardStyles,boardLayout,portraitLayout} from '../../src/server/lesson-scene';
import {lectureSourceHash} from './lecture-source-hash.mjs';
const [archive,compiled,target]=process.argv.slice(2);
assert(target&&resolve(target)!==resolve(archive));
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const report=read(join(compiled,'visuals.json'));
assert(report.ok&&report.sourceHash===lectureSourceHash(Date.now()));
const ids=new Set(report.reports.map((r:{id:string})=>r.id));
const log=[];
mkdirSync(join(target,'snapshots'),{recursive:true});
function replaceSection(html:string,first:string,end:string,value:string){
  const from=html.indexOf(first),to=html.indexOf(end,from);
  assert(from>=0&&to>from,'Unknown archived layout');
  return html.slice(0,from)+value+html.slice(to);
}
for(let k=1;k<=14;k++){
  const key=String(k).padStart(2,'0'),file=key+'.json';
  const p=read(join(archive,'inputs',file));
  assert(!existsSync(join(target,file)));
  const spec=read(join(archive,file));
  const scenario=p.beats.map((b:{title:string;narration:string;id:string})=>({id:b.id,title:b.title,narration:b.narration}));
  assert.deepEqual(scenario,spec.scenes);
  for(const [beatIndex,beat] of p.beats.entries()){
    const id=key+'-'+(beatIndex+1);
    const fresh=ids.has(id);
    const html:string=fresh?readFileSync(join(compiled,id+'.html'),'utf8'):beat.h5Html;
    assert(html?.includes('data-lesson-compiler="1"'),id);
    const input={...p,beatIndex,beat,sequence:p.beats,episodeOrdinal:0};
    const labels=Array.from(html.matchAll(/<div data-note="\d+"[^>]*>([^<]+)<\/div>/g),m=>m[1]);
    assert(labels.length>0,id);
    const replay=html.includes('i===active?1:0');
    const fixedPlugin=/\b(?:LangViz|AlgoViz|MathViz|HospitalityViz|EditorialViz|PhysicsViz)\./.test(html);
    const layout=fixedPlugin?Number(html.match(/data-board-layout="(\d+)"/)?.[1]):boardLayout(input);
    const portrait=portraitLayout(input,labels,replay);
    const css=boardStyles(layout,labels.length,replay);
    let stage=replaceSection(html,'#lesson-board{display:grid!important;flex:1','#lesson-board #model:has(>.ev-tl-wrap)',css.baseCss);
    stage=replaceSection(stage,'@media(orientation:portrait){\n body #lesson-board{grid-template-columns:','</style></head><body',css.portraitCss);
    stage=stage.replace(/data-board-layout="\d+"/,'data-board-layout="'+layout+'"')
      .replace(/data-responsive-board="2" data-portrait="\w+"/,'data-responsive-board="2" data-portrait="'+portrait+'"')
      .replace(/<div class="h5-stage" data-shell="[^"]+" data-archetype="[^"]+"/,'<div class="h5-stage" data-shell="'+css.shell+'" data-archetype="'+css.stage+'"');
    // No change to figures, captions, layers or timing in this reflow.
    const artwork='<div class="board-art"';
    assert(stage.includes(artwork)&&stage.slice(stage.indexOf(artwork))===html.slice(html.indexOf(artwork)));
    beat.h5Html=stage;
    log.push({id,layout,portrait,fresh});
  }
  writeFileSync(join(target,'snapshots',file),JSON.stringify(p));
  writeFileSync(join(target,file),JSON.stringify({...spec,stage:'partial',h5:6,scope:'offline-reflow'}));
}
writeFileSync(join(target,'layout-inputs.json'),JSON.stringify({sourceHash:report.sourceHash,log},null,2));
