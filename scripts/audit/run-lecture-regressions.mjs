// Local fixtures only. No writes to projects and no model requests.
// node scripts/audit/run-lecture-regressions.mjs exports/<new-qa-dir> [group ...]
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {mkdirSync,copyFileSync,readdirSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {lectureSourceHash} from './lecture-source-hash.mjs';

const [root,...only]=process.argv.slice(2);
assert(root&&resolve(root).startsWith(resolve('exports')+'/'));
mkdirSync(root,{recursive:true});
const stamp=lectureSourceHash(Date.now());
const require=createRequire(import.meta.url);
const {build}=createRequire(require.resolve('tsx'))('esbuild');
const bundle=async name=>{
  const outfile=join(root,name+'.mjs');
  await build({entryPoints:['scripts/audit/'+name+'.mts'],platform:'node',format:'esm',
    outfile,bundle:true,packages:'external',banner:{js:"import {createRequire} from 'module';const require=createRequire(import.meta.url);"}});
  return outfile;
};
const cli=await bundle('replay-lecture-visuals');
const all={
  actions:'46-review',alignment:'45-review',contracts:'44',chains:'43-combined',compiled:'42',
  heldout:'35',proofs:'33',cohort:'33',recent:'32',blocked:'28',bound:'28-check',
  program:'27-check',additional:'26-check',base:'25-check'
};
const queue=only.length?[...new Set(only)]:Object.keys(all);
const failed=[];
function run(group,args,output){
  return new Promise((done,reject)=>{
    const proc=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe']});
    let out='';
    proc.stdout.on('data',x=>{out+=x;if(!output)console.log(group,String(x).trim().slice(0,240))});
    proc.stderr.on('data',x=>process.stderr.write(x));
    proc.on('error',reject);
    proc.on('close',code=>{
      writeFileSync(join(root,output??group+'.log'),out);
      if(code!==0)failed.push(group);
      done();
    });
  });
}
async function worker(){
  while(queue.length){
    const key=queue.shift();
    assert(Object.hasOwn(all,key));
    await run(key,[cli,'exports/lecture'+all[key]+'/inputs',join(root,key),...(key==='base'?[]:['--'+key])]);
  }
}
await Promise.all([worker(),worker(),worker()]);
if(!only.length||only.includes('heldout')){
  await run('annotations',[await bundle('check-lecture-annotations'),'exports/lecture35/inputs',root]);
  await run('openings',[await bundle('replay-lecture-openings'),join(root,'openings')]);
}
if(!only.length||only.includes('bound')){
  for(const file of readdirSync(join(root,'bound')))copyFileSync(join(root,'bound',file),join(root,file));
  await run('player',['--import','tsx','scripts/audit/replay-lecture-player.mts',root,'exports/lecture28-check/inputs/11.json','exports/lecture27-final/11.json']);
  await run('offline',['--import','tsx','scripts/audit/lecture-quality-gate.mts',join(root,'language.html')],'offline.json');
}
assert.equal(lectureSourceHash(Date.now()),stamp,'Mã nguồn thay đổi khi kiểm tra');
assert.deepEqual(failed,[]);
