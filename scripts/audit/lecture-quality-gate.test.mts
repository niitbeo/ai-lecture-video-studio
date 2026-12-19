// node --import tsx --test scripts/audit/lecture-quality-gate.test.mts
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const probe=fileURLToPath(new URL('./lecture-quality-gate.mts',import.meta.url));
const html='<html>synthetic evidence only</html>';
const hash=createHash('sha256').update(html).digest('hex');
function labels(clashes:number[]=[],names=['left','right']){
  const samples=[.1,.25,.42,.55,.7,.86,.98,.42].map(phase=>({
    phase,readouts:[] as {label:string;value:number;unit:string}[][],clashes:clashes.includes(phase)?[names]:[],emptyBalance:false
  }));
  const observations=[.42,.86].map(phase=>({phase,evidence:[],labels:[{text:'A',px:14}],art:{width:.4,height:.4,small:false}}));
  return [{samples,observations}];
}

test('offline audit uses both views, distinct times, complete evidence and exact export',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'lecture-rules-'));
  t.after(()=>rm(dir,{force:true,recursive:true}));
  const player={scenes:[{rewind:true}],errors:[]};
  const marks=[{marks:[.42,.86,.98].map(phase=>({phase}))}];
  const empty=labels();
  empty[0].samples[5].emptyBalance=true;
  const missing=labels();
  missing[0].observations.pop();
  const numeric=labels();
  for(const f of numeric[0].samples){
    const values=[100*f.phase,100,100-100*f.phase+(f.phase===.42?1:0)];
    f.readouts.push(values.map((value,i)=>({label:['paid','total','remaining'][i],value,unit:'EUR'})));
  }
  const tiny=labels(),oldProbe=labels();
  tiny[0].observations[1].labels.push({text:'B',px:4});
  Reflect.deleteProperty(oldProbe[0].observations[0],'labels');
  const sampling=labels(),smallHtml=labels();
  sampling[0].observations[1].labels.push({text:'Tầng 1: Đa kênh',px:18},{text:'Tỷ lệ phản hồi',px:18});
  Object.assign(smallHtml[0].observations[0],{htmlLabels:[{text:'Điều kiện',px:12.5}]});
  const pivot=labels(),moment=labels();
  for(const data of [pivot,moment])data[0].observations[0].labels.push({text:'By = 4 kN',px:18});
  pivot[0].observations[1].labels.push({text:'Tâm quay B (By = 0)',px:16});
  moment[0].observations[1].labels.push({text:'Tâm quay B (M(By) = 0)',px:16});
  const cases=[
    ['numeric',numeric,labels(),'review'],
    ['small-secondary',labels(),tiny,'review'],
    ['new-probe',labels(),labels(),'review'],
    ['invalid-review',labels(),labels(),'unverified'],
    ['missing-label-samples',oldProbe,labels(),'unverified'],
    ['clean',labels(),labels(),'no-detected-fault'],
    ['rewind-only',labels([.42]),labels(),'review'],
    ['shifted',labels([.55]),labels([.7]),'review'],
    ['different',labels([.55]),labels([.55],['a','b']),'review'],
    ['both',labels([.55]),labels([.55],['right','left']),'blocked'],
    ['sustained',labels([.7,.86]),labels(),'blocked'],
    ['empty',empty,labels(),'blocked'],
    ['missing',missing,labels(),'unverified'],
    ['stale',labels(),labels(),'unverified'],
    ['pivot',labels(),pivot,'review'],
    ['moment',moment,labels(),'no-detected-fault'],
    ['sampling',sampling,labels(),'review'],
    ['transition-html',labels(),smallHtml,'review']
  ] as const;
  const files=[];
  for(const [name,wide,portrait] of cases){
    const base=join(dir,name);
    const save=(key:string,data:object)=>writeFile(base+'-'+key+'.json',JSON.stringify({hash,...data}));
    await writeFile(base+'.html',name==='stale'?html+'changed':html);
    await save('tested',{wide:player,vertical:player});
    await save('marks',{wide:marks,portrait:marks});
    const extra=name==='new-probe'?{version:4,reviewByScene:{1:['caption-overflow']}}:
      name==='invalid-review'?{version:4,reviewByScene:{2:['repeated-mounted-labels']}}:{version:3};
    await save('labels',{wide,portrait,...extra,transcript:true});
    files.push(base+'.html');
  }
  const run=spawnSync(process.execPath,['--import','tsx',probe,'--reuse',...files],{encoding:'utf8'});
  assert.equal(run.status,2,run.stderr);
  const actual=JSON.parse(run.stdout);
  assert.equal(actual.length,cases.length);
  assert.equal(actual[0].issues.length,1);
  assert.equal(actual[0].issues[0].rule,'inconsistent-displayed-sum');
  assert.equal(actual[0].issues[0].phase,.42);
  assert.equal(actual[1].issues[0].rule,'small-individual-labels');
  assert.equal(actual[2].issues[0].rule,'caption-overflow');
  assert.equal(actual.at(-4).issues[0].rule,'pivot-force-vs-moment');
  assert.equal(actual.at(-2).issues[0].rule,'sampling-method-as-stratum');
  assert.equal(actual.at(-1).issues[0].rule,'small-html-at-seek');
  await writeFile(join(dir,'clean-canvas.json'),JSON.stringify({
    hash,wide:[[]],portrait:[[{text:'Y axis',px:11}]],
  }));
  const canvas=spawnSync(process.execPath,['--import','tsx',probe,'--reuse','--canvas',join(dir,'clean.html')],{encoding:'utf8'});
  assert.equal(canvas.status,0,canvas.stderr);
  const [report]=JSON.parse(canvas.stdout);
  assert.equal(report.status,'review');
  assert.equal(report.issues[0].rule,'small-canvas-text');
  assert.equal(report.issues[0].view,'portrait');
  await writeFile(join(dir,'clean-html.json'),JSON.stringify({
    hash,kind:'html',wide:[[{text:'\u200b',px:1},{text:'Subtotal',px:13.5}]],portrait:[[]],
  }));
  const dom=spawnSync(process.execPath,['--import','tsx',probe,'--reuse','--html',join(dir,'clean.html')],{encoding:'utf8'});
  assert.equal(dom.status,0,dom.stderr);
  const [domReport]=JSON.parse(dom.stdout);
  assert.equal(domReport.issues[0].rule,'small-html-text');
  assert.deepEqual(domReport.issues[0].detail,[{text:'Subtotal',px:13.5}]);
  cases.forEach(([name,,,expected],i)=>{
    assert.equal(actual[i].status,expected,name);
    assert.equal(actual[i].knowledge,'requires-independent-evidence');
  });
});
