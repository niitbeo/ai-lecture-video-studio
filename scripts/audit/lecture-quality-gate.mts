import {checkDisplayedSums} from '../../src/server/motion-evidence';
/**
 * Read-only offline audit. Run with node --import tsx scripts/audit/lecture-quality-gate.mts file.html ...
 * Reuse matching -tested, -marks and -labels evidence from a prior audit with --reuse.
 * Fresh runs include Canvas and HTML. With --reuse add --canvas --html to
 * require the matching -canvas.json and -html.json evidence.
 * Exit 2 means a blocking technical fault, 3 means incomplete evidence. No edits or AI calls.
 */
import {samePanelLayout} from '../../src/server/presentation-layout';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {basename,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

type Level='block'|'review'|'unverified';
type Issue={level:Level;rule:string;view?:string;scene?:number;phase?:number;detail?:unknown};
const run=promisify(execFile);
const args=process.argv.slice(2);
const reuse=args.includes('--reuse');
const files=args.filter(a=>!a.startsWith('--'));
if(!files.length)throw Error('Supply one or more offline lesson HTML files');
const digest=async(file:string)=>createHash('sha256').update(await readFile(file)).digest('hex');

// A force applied at the pivot has zero moment about it, but the force
// need not vanish. Compare with labelled reactions in the same lesson.
// A new load case can legitimately change the answer, so require review.
type Caption={text:string};
function pivotConflicts(scenes:{observations?:{labels?:Caption[];htmlLabels?:Caption[]}[]}[]){
  const claims=new Map<string,Set<number>>();
  const checks:{scene:number;label:string;symbol:string}[]=[];
  for(const [i,row] of scenes.entries()){
    for(const frame of row.observations??[]){
      const labels=[...(frame.labels??[]),...(frame.htmlLabels??[])];
      for(const {text} of labels){
        const value=text.match(/^(?:Phản lực\s+)?([A-Z])_?[yY]\s*=\s*([+−-]?\d+(?:[.,]\d+)?)\s*kN\s*$/u);
        if(value && Number(value[2].replace(',','.').replace('−','-'))!==0){
          const indices=claims.get(value[1])??new Set<number>();
          indices.add(i+1);
          claims.set(value[1],indices);
        }
        const zero=text.match(/(?:tâm quay|quanh(?: gối)?|trục quay)\s+([A-Z])\s*\(\s*\1_?y\s*=\s*0(?:\s*kN)?\s*\)/iu);
        if(zero&&!checks.some(a=>a.scene===i+1&&a.label===text))
          checks.push({scene:i+1,label:text,symbol:zero[1].toUpperCase()});
      }
    }
  }
  return checks.filter(c=>claims.has(c.symbol)).map(c=>({...c,compare:[...claims.get(c.symbol)!]}));
}

async function audit(input:string){
  const file=resolve(input),hash=await digest(file);
  const issues:Issue[]=[];
  const checks:Record<string,string>={};
  let count=0;
  const probes=[['tested','camera'],['marks','visible-marks'],['labels','labels']];
  if(!reuse||args.includes('--canvas'))probes.push(['canvas','canvas']);
  else checks.canvas='not-requested';
  if(!reuse||args.includes('--html'))probes.push(['html','canvas']);
  else checks.html='not-requested';
  for(const [key,probe] of probes){
    try{
      const script=fileURLToPath(new URL('./lecture-'+probe+'.mts',import.meta.url));
      const raw=reuse?await readFile(file.replace(/\.html?$/i,'')+'-'+key+'.json','utf8'):
        (await run(process.execPath,['--import','tsx',script,...(key==='html'?['--html']:[]),file],{maxBuffer:24*1024*1024,timeout:300000})).stdout;
      const report=JSON.parse(raw);
      if(report.hash!==hash)throw Error('HTML digest mismatch');
      if((key==='html'||key==='canvas')&&(report.kind??'canvas')!==key)throw Error('Wrong text probe');
      if(key==='labels'){
        if(report.version!==3 && report.version!==4)throw Error('Incompatible probe version');
        if(report.version===4){
          for(const [scene,reasons] of Object.entries(report.reviewByScene)){
            const n=Number(scene);
            if(!Array.isArray(reasons)||!Number.isInteger(n)||n<1||n>report.wide.length)
              throw Error('Invalid scene review');
            for(const reason of reasons){
              if(typeof reason!=='string')throw Error('Invalid review reason');
              if(!['small-model','small-svg-labels'].includes(reason))
                issues.push({rule:reason,level:'review',scene:n});
            }
          }
        }
        if(!report.transcript)issues.push({rule:'missing-matching-transcript',level:'unverified'});
        for(let i=0;i<report.wide.length;i++)for(let j=0;j<i;j++){
          const pair=[j,i].map(n=>({wide:report.wide[n].panels,portrait:report.portrait[n].panels}));
          const models=[j,i].map(n=>report.wide[n].observations[1].art);
          const repeatedModel=models[0] && models[1] && (['grid','pairedBars'] as const).some(k=>
            models[0][k] && models[0][k]===models[1][k]);
          const shared=new Set<string>();
          for(const view of [report.wide,report.portrait]){
            const [a,b]=[j,i].map(n=>view[n].observations[1].patterns ?? []);
            for(const pattern of a)if(b.includes(pattern))shared.add(pattern);
          }
          if(repeatedModel || shared.size || (pair.every(p=>p.wide && p.portrait) && samePanelLayout(pair[0],pair[1])))
            issues.push({rule:'similar-layout',level:'review',scene:i+1,detail:{previous:j+1,patterns:[...shared]}});
        }
      }
      for(const view of ['wide','portrait']){
        const data=report[key==='tested'&&view==='portrait'?'vertical':view];
        const scenes=key==='tested'?data.scenes:data;
        if(!Array.isArray(scenes) || !scenes.length || (count && count!==scenes.length))throw Error('Inconsistent scene count');
        count=scenes.length;
        if(key==='labels')for(const {scene,...detail} of pivotConflicts(scenes))
          issues.push({rule:'pivot-force-vs-moment',level:'review',scene,view,detail});
        if(key==='tested' && data.errors?.length)issues.push({rule:'player-errors',level:'block',view,detail:data.errors});
        for(const [i,row] of scenes.entries()){
          const where={view,scene:i+1};
          if(key==='canvas'||key==='html'){
            if(!Array.isArray(row)||row.some(l=>typeof l?.text!=='string'||!Number.isFinite(l.px)||l.px<=0))
              throw Error('Invalid text measurements');
            const tiny=row.filter(l=>l.text.replace(/[\s\u200b]/g,'')&&l.px<14);
            if(tiny.length)issues.push({...where,rule:'small-'+key+'-text',level:'review',detail:tiny});
            continue;
          }
          if(key==='tested'){
            if(row.rewind!==true)issues.push({...where,rule:'rewind',level:'block'});
            continue;
          }
          if(key==='labels'){
            if(!Array.isArray(row.observations) || row.observations.length!==2 ||
              row.observations[0]?.phase!==.42 || row.observations[1]?.phase!==.86)
              throw Error('Incomplete artwork sampling');
            for(const obs of row.observations){
              const context={...where,phase:obs.phase};
              const small=obs.htmlLabels?.filter((l:{text:string;px:number})=>l.text.trim()&&l.px<14);
              if(small?.length)issues.push({...context,rule:'small-html-at-seek',level:'review',detail:small});
              const mislabeled=obs.labels.filter((l:{text:string})=>/^tầng\s*\d+\s*[:.-]\s*(?:đa kênh|ngẫu nhiên)$/iu.test(l.text));
              if(mislabeled.length && obs.labels.some((l:{text:string})=>/phản hồi|chọn mẫu|khảo sát/iu.test(l.text)))
                issues.push({...context,rule:'sampling-method-as-stratum',level:'review',detail:mislabeled});
              if(!obs.art)issues.push({...context,rule:'unmeasured-artwork',level:'unverified'});
              if(!Array.isArray(obs.labels))
                issues.push({...context,rule:'missing-individual-labels',level:'unverified'});
              else {
                const tiny=obs.labels.filter((label:{px:number})=>label.px<14);
                if(tiny.length)issues.push({...context,rule:'small-individual-labels',level:'review',detail:tiny});
              }
              if(obs.art?.labelHeight!=null && obs.art.labelHeight<14)
                issues.push({...context,rule:'small-svg-labels',level:'review',detail:obs.art.labelHeight});
              if(obs.art?.small)issues.push({...context,rule:'small-model',level:'review',detail:obs.art});
              if(obs.evidence.length)issues.push({...context,rule:'teaching-evidence',level:'review',detail:obs.evidence});
            }
          }
          const frames=key==='marks'?row.marks:row.samples;
          const required=key==='marks'?[.42,.86,.98]:[.1,.25,.42,.55,.7,.86,.98,.42];
          if(!Array.isArray(frames)||frames.length!==required.length||required.some((p,j)=>frames[j]?.phase!==p))throw Error('Incomplete sampling');
          if(key==='labels')for(const detail of checkDisplayedSums(frames))
            issues.push({...where,phase:detail.phase,level:'review',rule:'inconsistent-displayed-sum',detail});
          const collisions=new Map<string,Set<number>>();
          for(const f of frames){
            const at={...where,phase:f.phase};
            if(key==='marks'){
              if(f.clippedText?.length)issues.push({...at,rule:'clipped-text',level:'review',detail:f.clippedText});
              if(f.partial || f.outside)issues.push({...at,rule:'outside-stage',level:'review',detail:[f.partial,f.outside]});
              if(f.caseChanges?.length)issues.push({...at,rule:'changed-notation',level:'review',detail:f.caseChanges});
            }else{
              if(f.emptyBalance && f.phase>=.86)issues.push({...at,rule:'empty-balance',level:'block'});
              for(const [x,y] of f.clashes){
                const pair=JSON.stringify([x,y].sort());
                if(!collisions.has(pair))collisions.set(pair,new Set());
                collisions.get(pair)!.add(f.phase);
              }
            }
          }
          for(const [pair,phases] of collisions){
            const sustained=phases.size>=2 && [...phases].some(t=>t>=.86);
            issues.push({...where,rule:'svg-text-intersection',level:sustained?'block':'review',detail:{labels:JSON.parse(pair),phases:[...phases]}});
          }
        }
      }
      // A collision at just one transition can be reproducible in BOTH views.
      // Require the same labels in the same scene and phase, never two seeks
      // of one view or two unrelated labels in the same scene.
      if(key==='labels'){
        const intersections=issues.filter(i=>i.rule==='svg-text-intersection');
        const otherView=(a:Issue,b:Issue)=>{
          if(a.scene!==b.scene || a.view===b.view)return false;
          const x=a.detail as {labels:string[];phases:number[]};
          const y=b.detail as typeof x;
          return JSON.stringify(x.labels)===JSON.stringify(y.labels) && x.phases.some(p=>y.phases.includes(p));
        };
        for(const issue of intersections)
          if(intersections.some(other=>otherView(issue,other)))issue.level='block';
      }
      checks[key]='measured';
    }catch(e){
      checks[key]='unverified';
      issues.push({level:'unverified',rule:key,detail:String(e).slice(0,240)});
    }
  }
  if(await digest(file)!==hash)issues.push({rule:'changed-during-audit',level:'unverified'});
  const status=issues.some(i=>i.level==='block')?'blocked':issues.some(i=>i.level==='unverified')?'unverified':
    issues.length?'review':'no-detected-fault';
  return {file:basename(file),hash,count,status,checks,issues,knowledge:'requires-independent-evidence'};
}
const results=[];
for(const file of files)results.push(await audit(file));
console.log(JSON.stringify(results,null,2));
if(results.some(r=>r.status==='blocked'))process.exitCode=2;
else if(results.some(r=>r.status==='unverified'))process.exitCode=3;
