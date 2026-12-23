// Read-only local regression. Work from the failed runs, no model or project writes.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {buildBeatTruthAudit} from '../../src/core/truth-audit';
import {lessonProgram} from '../../src/core/lesson-program';
import {lessonIssues} from '../../src/core/lesson-contract';
import {auditH5VarietyCompliance,planEpisodeVisualVariety} from '../../src/core/episode-visual-variety';
import {isPrecisionSubjectEngine,requiredTeachingEngine,teachingSceneContent,auditTeachingOutput} from '../../src/core/teaching-design';
import {stickGroups,stickRegrouping} from '../../src/core/subject-models';
import {compileLessonScene,plannedSceneData,sceneEngine} from '../../src/server/lesson-scene';
import {localSceneDraft} from '../../src/server/lesson-plan';
import {verifyH5InBrowser,closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier';
import {inspectRenderedPresentation,closePresentationInspector,sameTeachingLayout,renderedPresentationSimilarity} from '../../src/server/presentation-render-audit';
import {generateH5SceneWithSettings,auditH5SceneQuality} from '../../src/server/h5-generator';
import {needsTypeSpecimens} from '../../src/core/contrast-presentation';
import {lectureSourceHash} from './lecture-source-hash.mjs';
import {markLectureShot} from '../../src/core/lecture-direction';
import {fitGeneratedLabels} from '../../src/server/lesson-labels';
import {applyThemeToH5Html,sanitizeH5Html} from '../../src/core/video-dsl';
import {chromium} from 'playwright-core';
import {measureArtwork} from '../../src/server/artwork-size';
import {diagramPatterns} from '../../src/server/diagram-patterns';
import {inspectTeachingEvidence} from '../../src/server/teaching-evidence';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const [base,out,mode,expectedPath,priorInputs]=process.argv.slice(2);
// Recheck an untouched generation snapshot using independent expected labels.
// The manifest is test data only. Nothing in it is supplied to the generator.
const recovery=mode==='--recovery';
const expected:Record<string,string[]>=recovery?JSON.parse(readFileSync(expectedPath,'utf8')):{};
const latest=mode==='--program';
const recent=mode==='--recent';
const live=mode==='--cohort';
const proofs=mode==='--proofs';
const held=mode==='--heldout';
const relations=mode==='--relations';
const contracts=mode==='--contracts';
const chains=mode==='--chains'||contracts;
const alignment=mode==='--alignment';
const actions=mode==='--actions';
const compiled=mode==='--compiled'||chains||alignment||actions||recovery;
const operations=compiled||mode==='--operations';
const blocked=operations||relations||held||mode==='--blocked'||recent||live||proofs;
const bound=mode==='--bound'||blocked;
// Prior missing scenes, wrong labels, repeated representations and early reveals.
const cases:Record<string,number[]>={'01':[1],'02':[5],'03':[1,2,4,5],'04':[2,4],'05':[2,5],'06':[3,4],'07':[2,6],'08':[2,4],'09':[2],'10':[2,5],'11':[1],'12':[3,4],'14':[5]};
const refs:Record<string,number>={'01-1':3,'02-5':2,'03-2':1,'03-5':2,'04-4':2,'05-2':6,'06-4':3,'07-2':1,'07-6':3,'08-4':3,'10-2':1,'12-3':1,'14-5':1};
if(blocked){
 for(const id of Object.keys(refs))delete refs[id];
 for(const id of Object.keys(cases))delete cases[id];
 for(let n=1;n<=14;n++){
  const key=String(n).padStart(2,'0');
  const p=JSON.parse(readFileSync(join(base,key+'.json'),'utf8'));
  assert.equal(p.beats.length,6);
  const program=lessonProgram(p.prompt,p.beats);
  const missing=p.beats.flatMap((beat:{h5Html?:string},i:number)=>{
   const text=beat.h5Html??'';
   const placeholder=/data-wcag-specimen="1"[^>]*>Aa<\/div>/u.test(text);
   const repeat=program.shots[i]?.view==='net'&&program.shots.some(s=>s?.view==='unit-margin');
   if(recovery)return text?[]:[i+1];
   if(held)return !text||placeholder||text.includes('"sample":"Aa"')?[i+1]:[];
   return !text||placeholder||repeat?[i+1]:[];
  });
  if(missing.length)cases[key]=missing;
 }
 if(recovery){
   const ids=Object.entries(cases).flatMap(([key,list])=>list.map(i=>key+'-'+i));
   assert.deepEqual(ids.sort(),Object.keys(expected).sort(),'Cần đáp án riêng cho mọi cảnh thiếu');
   for(const labels of Object.values(expected))assert(labels.length&&labels.every(l=>typeof l==='string'&&l.trim()));
 }else if(actions){
   assert.equal(Object.values(cases).flat().length,25);
 }else if(alignment){
   assert.equal(Object.values(cases).flat().length,21);
   cases['02'].push(5);
 }else if(contracts){
   assert.equal(Object.values(cases).flat().length,18);
   for(const [key,n,expected] of [['03',5,'while'],['09',6,'hiển thị']] as const){
     const original=JSON.parse(readFileSync(join(base,key+'.json'),'utf8'));
     const b=original.beats[n-1];
     assert(b.h5Html&&lessonIssues(original.prompt,b.title,b.h5Html,b.narration).some(s=>s.includes(expected)));
     cases[key]=[...cases[key]??[],n].sort();
   }
 }else if(chains){
   assert.equal(Object.values(cases).flat().length,16);
 }else if(compiled){
   assert.equal(Object.values(cases).flat().length,24);
   cases['09']=[2,3,4];
   cases['11'].push(6);
   cases['13'].push(5);
   cases['06'].push(4);
   cases['06'].sort();
 }else if(operations){
   assert.equal(Object.values(cases).flat().length,19);
   cases['14']=[1,3,4,5,6];
   const first=JSON.parse(readFileSync(join(base,'01.json'),'utf8'));
   const checks=buildBeatTruthAudit(first.beats[4],4).arithmeticChecks;
   assert(checks.every(v=>v.ok)&&[45,18,63].every(n=>checks.some(v=>v.computed===n)));
 }
 if(relations){
   assert.equal(Object.values(cases).flat().length,7);
   for(const [key,more] of Object.entries({'04':[3],'08':[5],'09':[6],'12':[4],'13':[4]}))
     cases[key]=[...new Set([...(cases[key]??[]),...more])].sort();
 }
 if(proofs){
   for(const key of Object.keys(cases))delete cases[key];
   Object.assign(cases,{'01':[5],'03':[6],'05':[6],'06':[4],'07':[1],'08':[3,6],'09':[3],'10':[3,6],'11':[1,2,3,5],'13':[1,2,3,4,5,6]});
 }
 if(live){
   // The original run must retain all failures. Include semantic defects in
   // measured scenes, even when the original checker passed those images.
   const absent=['02-1','02-6','03-5','05-1','06-1','06-5','06-6','07-2','08-2','09-4','09-5','09-6','11-6','12-5','14-1','14-3'];
   assert(absent.every(id=>cases[id.slice(0,2)]?.includes(Number(id.slice(3)))));
   for(const [k,more] of Object.entries({'01':[6],'02':[2,3,4,5],'03':[1]}))
     cases[k]=[...new Set([...(cases[k]??[]),...more])].sort();
 }
 if(recent){
   const expected=['01-4','01-6','03-1','03-5','03-6','06-3','09-5','10-4'];
   assert(expected.every(id=>cases[id.slice(0,2)]?.includes(Number(id.slice(3)))));
   for(const [key,more] of Object.entries({'02':[2,4,6],'05':[6],'13':[6]}))
     cases[key]=[...new Set([...(cases[key]??[]),...more])].sort();
 }
 assert(Object.keys(cases).length>0);
}
let sampleRate:string|undefined;
const focus:Record<string,number[]>={'01':[2,3],'02':[1,4,5,6],'03':[1,2],'04':[4,5],'05':[5,6],'07':[3,4],'10':[5],'11':[6],'12':[2]};
const pairs:Record<string,number>={'01-3':2,'03-2':1,'07-4':2,'12-2':1,'04-5':4,'05-6':5,'07-3':2,'02-4':1,'02-6':4};
const additional=mode==='--additional';
mkdirSync(out,{recursive:true});
const startHash=lectureSourceHash(Date.now());
const reports=[],browser=await chromium.launch({channel:'chrome'});
const errors:string[]=[];
try{
for(const key of bound?Object.keys(cases).sort(alignment?(a,b)=>b.localeCompare(a):relations?(a,b)=>Number(b==='11')-Number(a==='11'):undefined):latest?Object.keys(focus):additional?['02','03','04','10','12','14']:['02','04','05','07','08','09','12','14']){
 const p=JSON.parse(readFileSync(join(base,key+'.json'),'utf8'));
 p.title??=p.prompt.split(/[.!?]/u)[0];
 const generated=new Map<number,string>();
 // Only reuse an identical, completed render within this one project.
 const measured=new Map<string,Awaited<ReturnType<typeof inspectRenderedPresentation>>>();
 const measure=async(html:string)=>{
   const seen=measured.get(html);
   if(seen)return seen;
   const result=await inspectRenderedPresentation(html,p);
   measured.set(html,result);
   return result;
 };
 const plans=planEpisodeVisualVariety(p.beats,[],{disableInteractiveControls:operations,domain:p.domain,lessonPrompt:p.prompt,projectTitle:p.title,preserveAppearance:!!p.brandPaletteId});
 const other=bound||additional||latest?-1:key==='05'?4:key==='08'?5:-1;
 for(const [i,beat] of p.beats.entries()){
  if(bound?!cases[key].includes(i+1):latest?!focus[key].includes(i+1):beat.h5Html && !(i===1&&other>=0))continue;
  const id=key+'-'+(i+1);
  try{
   const intro=i===0;
   const regroup=!intro&&stickRegrouping(p.prompt,beat.narration);
   const requested=requiredTeachingEngine(plans[i]?.teachingDesign);
   const opening=intro&&beat.visualPlan?.visualPrimitive!=='custom-svg-metaphor'&&requested&&
    (requested.startsWith('WhiteboardViz.')||((beat.visualConcept||beat.animationAction)&&isPrecisionSubjectEngine(requested,teachingSceneContent(beat))))?requested:undefined;
   const groups=regroup?regroup.totals:intro||plans[i]?.teachingDesign?.engine==='MathViz.countingSticks'?stickGroups(p.prompt,beat.narration+' '+beat.title):[];
   const basePlan=(proofs||held)&&plans[i]?.teachingDesign
     ? {...plans[i],teachingDesign:{...plans[i].teachingDesign!,interaction:'none' as const}}:plans[i];
   const plan=intro?undefined:regroup?{...plans[i],preferredSimEngine:'MathViz.countingSticks'}:basePlan;
   const input={...p,projectTitle:p.title,lessonPrompt:p.prompt,sequence:p.beats,groundingMode:'open-knowledge',beat,beatIndex:i,
    h5Mode:intro?'opening-intro':'standard',renderMode:'auto',disableInteractiveControls:true,varietyPlan:plan,
    stickTotals:groups,openingEngine:groups.length?'MathViz.countingSticks':opening};
   if((actions||alignment||recovery)&&plan){
     const prior=JSON.parse(readFileSync(join(recovery?priorInputs:join(base,actions?'../../lecture45-review/inputs':'../../lecture44/inputs'),key+'.json'),'utf8'));
     plan.priorScenes=prior.beats.filter((b:any)=>b.h5Html).map((b:any)=>({beatId:'previous:'+b.id,html:b.h5Html}));
   }
   const engine=sceneEngine(input);
   const draft=plannedSceneData(input);
   if(!draft){
     const local=localSceneDraft(input,engine,needsTypeSpecimens(p.prompt,beat.title));
     if(local)compileLessonScene(local,input);
     throw Error('No local model '+engine);
   }
   // Local provider with no listening endpoint. A model dependency must fail this replay.
   const production=relations||operations?await generateH5SceneWithSettings({
     providerId:'ollama-local',baseUrl:'http://127.0.0.1:1',model:'offline-check',apiKey:'',temperature:0,updatedAt:''
   },{...input,beat:{...beat,h5Html:undefined},sequence:p.beats.map(({h5Html,...b}:any)=>b),
     aspectRatio:'16:9',totalBeats:p.beats.length}):undefined;
   if(production){
     assert(!production.usedFallback);
     assert(production.h5Html.includes('data-lesson-compiler="1"'));
     assert(production.browserAudit?.ok&&!production.browserAudit.skipped);
   }
   const html=production?.h5Html??fitGeneratedLabels(markLectureShot(sanitizeH5Html(compileLessonScene(draft,input)),input));
   const issues=[...lessonIssues(p.prompt,p.title+' '+p.domain+' '+beat.title,html,beat.narration),...auditH5VarietyCompliance(html,plan).violations,...auditH5SceneQuality(html).errors,...auditTeachingOutput(html,beat,plan?.teachingDesign).violations];
   const row={id,engine,issues,views:[] as any[],pair:null as any};
   reports.push(row);
   generated.set(i+1,html);
   if(bound){
    writeFileSync(join(out,id+'.html'),html);
    if(id==='09-2')sampleRate=html;
   }
   if(blocked){
    const actual=await measure(html);
    for(const [at,b] of p.beats.entries()){
     // Compare each pair of regenerated scenes when both members exist.
     // Never use a superseded drawing as the reference for its replacement.
     if((operations||relations) && cases[key].includes(at+1) && at>i)continue;
     const ref=generated.get(at+1)??b.h5Html;
     if(at===i||!ref)continue;
     const other=await measure(ref);
     const score=renderedPresentationSimilarity(actual,other);
     const repeat=sameTeachingLayout(actual,other);
     if(!actual.measurable||!other.measurable||repeat||score>=.94)issues.push('layout '+(at+1)+' '+score);
     if(!row.pair||row.pair.score<score)row.pair={other:at+1,score,repeat};
    }
   }else if(bound?refs[id]||id==='12-4':latest?pairs[id]:additional ? i>0 : other>=0||key==='07'||key==='12'){
    const compare=bound?refs[id]-1:latest?pairs[id]-1:additional ? (key==='03'?2:key==='04'&&i!==5?i-1:0) : Math.max(0,other);
    const ref=bound&&id==="12-4"?sampleRate!:generated.get(compare+1)??p.beats[compare].h5Html;
    const a=await inspectRenderedPresentation(html,p),b=await inspectRenderedPresentation(ref,p);
    const original=other<0?undefined:await inspectRenderedPresentation(beat.h5Html,p);
    row.pair={other:bound&&id==="12-4"?"09-2":compare+1,wasRepeated:original&&sameTeachingLayout(original,b),
       repeat:sameTeachingLayout(a,b),score:renderedPresentationSimilarity(a,b),patterns:[a.patterns,b.patterns]};
    if(!a.measurable||!b.measurable||row.pair.repeat||row.pair.score>=.94||original&&!row.pair.wasRepeated)issues.push('layout '+JSON.stringify(row.pair));
   }
   const audit=await verifyH5InBrowser({html,beatDurationMs:beat.durationMs,narration:beat.narration,themeId:p.themeId,
      artStyleId:p.artStyleId,brandPaletteId:p.brandPaletteId,checkBothAspectRatios:true,checkPortraitFill:true,requiredVendorMethod:engine,expectedSticks:groups.length?groups:undefined,forceRun:true,aspectRatio:'16:9'});
   if(!audit.ok||audit.skipped)issues.push('browser '+audit.issues.map(i=>i.messageVi).join(' '));
   for(const [ratio,width,height] of [['16:9',960,540],['9:16',540,960]] as const){
    const page=await browser.newPage({viewport:{width,height}});
    page.on('pageerror',e=>issues.push(String(e)));
    await page.route('**/*',r=>{const url=new URL(r.request().url());return url.hostname==='presentation.local' && /^\/vendor\/[a-z0-9._-]+$/i.test(url.pathname)?r.fulfill({path:'public'+url.pathname}):r.abort()});
    await page.setContent(applyThemeToH5Html(html,p.themeId,{artStyleId:p.artStyleId,brandPaletteId:p.brandPaletteId,aspectRatio:ratio,narration:beat.narration,beatDurationMs:beat.durationMs,gsapUrl:'http://presentation.local/vendor/gsap.min.js',mathVendorBaseUrl:'http://presentation.local/vendor'}));
    await page.evaluate('window.__name ||= f=>f');
    await page.evaluate(()=>document.fonts.ready);
    const frames=[];
    for(const phase of [.15,.55,.95,.55]){
     await page.evaluate(p=>(window as any).__seek(p),phase);
     await page.waitForTimeout(85);
     const art=await page.evaluate(measureArtwork);
     const evidence=await page.evaluate(inspectTeachingEvidence,beat.narration);
     const text=await page.locator('.h5-body').innerText();
     const metrics=await page.evaluate(()=>({
      extra:document.querySelectorAll('.unpack span.extra').length,
      swatches:Array.from(document.querySelectorAll('[data-wcag-specimen]')).map(el=>getComputedStyle(el).color),
      rods:Array.from(document.querySelectorAll('[data-stick-total]')).map(el=>Array.from(el.querySelectorAll('span')).filter(s=>s.getBoundingClientRect().width>2).length),
      bundles:Array.from(document.querySelectorAll('[data-stick-total] b')).map(b=>b.parentElement!.querySelectorAll('span').length),
      samples:Array.from(document.querySelectorAll('[data-wcag-specimen]')).map(el=>el.textContent),
      forceHeights:Array.from(document.querySelectorAll('svg [data-bar] rect'),el=>Number(el.getAttribute('height'))),
      horizontalForces:Array.from(document.querySelectorAll<SVGLineElement>('svg line[marker-end]'))
        .filter(l=>l.y1.baseVal.value===l.y2.baseVal.value&&l.x1.baseVal.value!==l.x2.baseVal.value).length,
      svg:Array.from(document.querySelectorAll('.board-art svg text')).map(t=>t.textContent).join(' '),
      span:document.querySelector('[data-diagonal="AC"]')?.getBoundingClientRect().width
     }));
     if(evidence.length)issues.push(...evidence);
     const image=id+'-'+width+'-'+frames.length+'.jpg';
     const capture=await page.screenshot({path:join(out,image),quality:85});
     if(phase===.95&&/data-projection="exchange-(?:ten|remove)"/.test(html)){
       // DOM strokes can exist yet be clipped by a stale viewBox or mask.
       const loose=await page.evaluate(offset=>Array.from(
         document.querySelectorAll<SVGLineElement>('#drawing [data-layer="0"] line'))
         .filter(el=>Number(el.getAttribute('stroke-width'))>=7)
         .map(el=>{
           const r=el.getBoundingClientRect();
           const rgb=getComputedStyle(el).stroke.match(/\d+/g)!.map(Number);
           return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height*offset),rgb};
         }),html.includes('data-projection="exchange-remove"')?.2:.5);
       const start=lessonProgram(p.prompt,p.beats).shots[i]?.rods?.start;
       assert(start&&loose.length===10+start%10,id+' thiếu que rời');
       const pixels=await sharp(capture).removeAlpha().raw().toBuffer();
       for(const {x,y,rgb} of loose){
         const offset=(y*width+x)*3;
         assert(x>=0&&x<width&&y>=0&&y<height&&rgb.slice(0,3).every((c,i)=>Math.abs(pixels[offset+i]-c)<55),
           id+' que bị che tại '+x+','+y+' '+ratio);
       }
       Object.assign(metrics,{paintedUnits:loose.length});
     }
     frames.push({phase,image,art,text,metrics,patterns:await page.evaluate(diagramPatterns)});
    }
    row.views.push({ratio,frames});
    const {metrics:m,art}=frames[2];
    if(!art||art.small||frames[1].text!==frames[3].text)issues.push('size/seek '+ratio);
    if(blocked){
     if(compiled){
       for(const frame of frames)assert(frame.art&&!frame.art.small,id+' small/unmeasured '+ratio+' '+frame.phase);
       const values:Record<string,string[]>={
         '02-2':['8/15','9/20'],'02-5':['250 / 1600','200 / 1280','5/32','15,625%'],
         '03-2':['[M, N]','[N]','→ M'],'03-3':['Đầu P','Cuối Q','→ N'],
         '03-4':['→ P','→ Q','[]','IndexError'],'03-5':['if q','except IndexError','pass'],'03-6':['FIFO','IndexError'],
         '04-3':['15 cm','20 cm','25 cm','√(225 + 400)'],'04-4':['35 cm','25 cm','10 cm'],
         '05-2':['720.000','680.000','1.400.000'],'06-2':['24.000.000','9.600.000','33.600.000'],
         '06-4':['36 phòng','933.333','12 phòng trống'],'06-5':['48 phòng','75%','700.000','36 / 48'],
         '07-4':['10,8 m³','1,08 m³','9,72 m³'],'07-5':['0,3888','10,1088'],'07-6':['1,04','9,72','1,08','10,1088'],
         '09-2':['240','960','20%','7,5%'],'09-3':['13,75%','20%','7,5%'],'09-4':['1200','120','10%','13,75%'],
         '10-2':['17 m','5 m'],'10-6':['+15 m','−12 m','27 m','3 m','5 m'],
         '11-2':['faster','lighter','cheaper','than'],'11-4':['Sai','Đúng','more faster','more cheaper'],
         '11-5':['A train is faster','than a bus','A bike is lighter','Walking is cheaper'],
         '11-6':['A train','Trains','faster than','are'],'13-5':['biên bản lễ','Sổ chi (nếu có)'],
         '12-1':['6 Ω','9 Ω','12 V'],'12-3':['15 Ω','0,8 A'],'13-2':['1921','1924','1940','3 năm','16 năm','19 năm'],
         '14-2':['6 bó chục','11 que rời','60 + 11 = 71']
       };
       const actual=(m.svg+' '+frames[2].text).replace(/\s+/gu,' ');
       const chainsExpected:Record<string,string[]>={
         '01-2':['10 cm','6 cm','1 cm','150'],
         '03-2':["append('M')",'[M, N]','→ M','[N]'],
         '03-4':['→ P','→ Q','[]','rỗng','IndexError'],
         '03-5':['if q','except IndexError','popleft','M, N','P, Q'],
         '04-3':['15 cm','20 cm','AC′ = 25 cm','√(225 + 400)'],
         '05-2':['720.000','680.000','1.400.000 ÷ 100 = 14.000'],
         '06-4':['ADR','RevPAR','36 phòng','48 phòng','933.333','700.000'],
         '06-5':['33.600.000 / 36','36 / 48','700.000','75%'],
         '08-3':['Aa · 1/2 tím','aa · 1/2 trắng'],
         '08-5':['C(3,2) = 3','1/8','3/8','37,5%'],
         '09-2':['48','240','72','960','20%','7,5%'],
         '10-4':['15 + 0 + 12 = 27 m','+3 m','5 + 2 + 3 = 10 s'],
         '10-6':['x₀ = 2 m','Δt = 10 s','0,3 × 10 = 3 m','2 + 3 = 5 m','2,7 × 10 = 27 m'],
         '12-1':['6 Ω','9 Ω','12 V','Nút chung'],
         '14-4':['Chục','Đơn vị','11','−','35 cuốn'],
         '14-6':['35 + 36 = 71 cuốn']
       };
       const contractsExpected:Record<string,string[]>={
         '01-4':['4 × 2,25 = 9 m²','15 m','9 − 3 = 6 m'],
         '02-2':['3/2','16/9','8/15','9/20'],
         '03-2':chainsExpected['03-2'],'03-3':['Đầu P','Cuối Q','→ N'],
         '03-4':[...chainsExpected['03-4'],'if q','except IndexError'],
         '03-5':[...chainsExpected['03-5'],'while q'],
         '03-6':['4 − 2 = 2','IndexError','M','N','P','Q'],
         '04-3':chainsExpected['04-3'],'05-1':['60 × 12.000','40 × 17.000','Xuất 35'],
         '06-4':['33.600.000','36 phòng đã bán','12 phòng trống','933.333'],
         '07-1':['10 m × 6 m','3 m × 2 m','180 mm','4%'],
         '07-4':['10,8 m³','1,08 m³','9,72 m³'],
         '08-6':['1/8','3/8','5/8','8/8'],
         '09-6':['1.200 × 10% = 120','48 + 72 = 120','Số người khác nhau · ?'],
         '10-1':['2 m','+3 m/s','5 s','Dừng 2 s','−4 m/s','3 s'],
         '10-2':['2 m','17 m','5 m','x (m)','t (s)'],
         '10-5':['27 m ÷ 10 s = 2,7 m/s','+3 m ÷ 10 s = +0,3 m/s'],
         '12-1':chainsExpected['12-1'],'12-3':['12 V','15 Ω','0,8 A','I₁ = I₂'],
         '12-6':['3,84 W','5,76 W','9,6 W','12 V × 0,8 A']
       };
       const alignmentExpected:Record<string,string[]>={
         '01-4':['135 − 72 = 63 m²'],
         '02-3':['1350 px','250 / 1600','125 px gốc'],
         '02-4':['1080 px','200 / 1280','100 px màn hình'],
         '02-5':['250 / 1600','200 / 1280','2 × 125','2 × 100'],
         '03-1':['[]','Đầu','Cuối','popleft() → M'],
         '03-2':chainsExpected['03-2'],'03-5':['M, N','P, Q','while q','try: q.popleft()','except IndexError'],
         '05-2':[...values['05-2'],'100 cuốn'],
         '06-2':[...values['06-2'],'36 phòng'],
         '06-6':['700.000','933.333','33.600.000','75%'],
         '09-1':['Tương tác','Hiển thị','48','240','72','960'],
         '09-2':chainsExpected['09-2'],
         '11-4':['A bicycle is lighter','than a motorbike','Walking is cheaper','than taking a taxi'],
         '11-5':['A train is more faster than a bus','A train is faster than a bus'],
         '11-6':['Trains are faster than buses','are','faster than'],
         '12-1':chainsExpected['12-1'],'12-2':['6 Ω + 9 Ω','15 Ω'],
         '12-5':['3,84 W','5,76 W'],
         '14-3':values['14-2'],'14-4':['11 − 6 = 5','6 − 3 = 3','35 cuốn'],
         '14-5':['11 − 6 = 5','3 + 1 = 4','7 − 4 = 3','35 cuốn'],
         '14-6':['35 + 36 = 71 cuốn','5 + 6 = 11']
       };
       if(alignment&&id==='02-5'){
         const phases=await page.evaluate(()=>{
           const w=window as any;
           const corners=w.LectureTiming.phraseWindow('gồm cả bốn vùng góc.');
           const whole=w.LectureTiming.phraseWindow('Cách trọn ảnh giữ đủ ảnh gốc tỷ lệ 3 phần 2.');
           if(!corners||!whole)throw Error('Không đo được lời cắt và giữ trọn ảnh.');
           const count=(t:number)=>{
             w.__seek(t);
             return Array.from(document.querySelectorAll('#drawing [data-layer]'))
               .filter(g=>Number(getComputedStyle(g).opacity)>.4)
               .reduce((n,g)=>n+g.querySelectorAll('rect').length,0);
           };
           const at=(corners.start+corners.end)/2;
           return [count(at),count(whole.end),count(at)];
         });
         assert.deepEqual(phases,[3,6,3],id+' hình cắt và giữ trọn bị lệch thời điểm '+ratio);
       }
       if(alignment&&id==='11-5')assert.equal(await page.locator('#drawing text[text-decoration="line-through"]').textContent(),'more');
       if(contracts&&id==='09-6')assert(!/1[.]?080|90\s*%/.test(actual));
       const actionExpected:Record<string,string[]>={
         '01-4':['45 + 27 = 72','4 × 1,5 × 1,5 = 9','72 − 9 = 63 m²'],
         '01-6':['10 × 6 cm','60 cm²','135 m²','72 + 63'],
         '02-4':['Khung · 1280 × 720 px','1080 px','200 / 1280','100 px màn hình'],
         '03-3':["append('P')","append('Q')",'[N, P, Q]','→ N','Đầu P','Cuối Q'],
         '03-4':['→ P','→ Q','[]','rỗng','IndexError'],
         '03-6':['4 − 2 = 2','[P, Q]','M → N → P → Q','Kiểm tra trước khi lấy'],
         '04-2':['AB = 9 cm','12 cm','225 cm²','AC = 15 cm'],
         '04-4':['15 + 20 = 35 cm','35 − 25 = 10 cm'],
         '05-1':contractsExpected['05-1'],'05-6':['490.000 + 910.000','720.000 + 680.000','1.400.000','0 đ'],
         '06-1':['30 phòng','800.000','6 phòng','1.600.000','3.000.000','48 phòng'],
         '06-4':['36 phòng đã bán','33.600.000','933.333 đ/phòng'],
         '06-6':['700.000 × 48 = 33.600.000','3.000.000','75%','933.333','RevPAR'],
         '07-5':['9,72','0,3888','10,1088 m³'],'08-5':chainsExpected['08-5'],
         '08-6':['1 / 3 / 3 / 1','8/8 = 1','C(3,2)','3/8'],
         '09-2':[...chainsExpected['09-2'],'13,75%'],'09-4':['80%','20%','40%','60%','12,5%','10%'],
         '10-6':['0,3 × 10 = 3','2 + 3 = 5','27 − 3 = 24','2 × 12 = 24'],
         '11-5':['Walking is cheaper than taking a taxi','Walking → is'],
         '11-6':['A train is faster than a bus','more','is','are'],
         '12-1':['6 Ω','9 Ω','12 V'],'12-2':chainsExpected['12-1'],'12-3':['6 + 9 = 15 Ω','12 V / 15 Ω = 0,8 A'],
         '14-3':['6 bó chục','11 que rời','11 − 6 = 5','6 − 3 = 3','35 cuốn']
       };
       if(recovery){
         const painted=await page.evaluate(()=>{
           const w=window as any;
           const reading=document.querySelector('#drawing [data-reading-frame]');
           const next=document.querySelector('#drawing [data-layer="1"]');
           if(reading&&next)for(let i=0;i<=100;i++){
             w.__seek(i/100);
             if(getComputedStyle(reading).display!=='none'&&Number(getComputedStyle(reading).opacity)>0&&
                Number(getComputedStyle(next).opacity)>0)throw Error('Chồng câu hỏi với đáp án');
           }
           w.__seek(.95);
           return Array.from(document.querySelectorAll('#lesson-board text, #lesson-board :is(div,span,code,b,strong):not(:has(*))'))
             .filter(t=>t.checkVisibility({opacityProperty:true,visibilityProperty:true})&&t.getBoundingClientRect().width>0)
             .map(t=>t.textContent).join(' ').replace(/\s+/gu,' ');
         });
         Object.assign(m,{painted});
         for(const label of expected[id])assert(painted.includes(label),id+' thiếu '+label+' trong '+painted);
       }else for(const word of (actions?actionExpected:alignment?alignmentExpected:contracts?contractsExpected:chains?chainsExpected:values)[id])assert(actual.includes(word),id+' thiếu '+word+' trong '+actual);
       // Portrait reading frames intentionally retain the question in a
       // display:none SVG group. Check painted labels at the answer cue.
       if(chains&&(id==='14-6'||id==='01-2')){
         const answers=await page.evaluate(()=>{
           (window as any).__seek(.95);
           return Array.from(document.querySelectorAll<SVGTextElement>('.board-art svg text'))
             .filter(t=>t.checkVisibility({opacityProperty:true,visibilityProperty:true})&&t.getBoundingClientRect().width>0)
             .map(t=>t.textContent).join(' ');
         });
         assert(!answers.includes('?'),id+' dấu hỏi che kết quả '+ratio);
         assert(answers.includes(id==='14-6'?'35 + 36 = 71 cuốn':'10 cm'),id+' chưa hiện kết quả '+ratio);
       }
       if(actions&&id==='14-3'){
         const phases=await page.evaluate(()=>{
           const w=window as any;
           const a=w.LectureTiming.phraseWindow('11 trừ 6 còn 5 que.');
           const b=w.LectureTiming.phraseWindow('6 bó trừ 3 bó còn 3 bó');
           if(!a||!b||a.start>=b.start)throw Error('Thiếu mốc trừ đơn vị trước trừ chục');
           const read=(t:number)=>{
             w.__seek(t);
             return Array.from(document.querySelectorAll('#drawing [data-layer]'))
               .filter(el=>Number(getComputedStyle(el).opacity)>.2).map(el=>el.textContent).join(' ');
           };
           const mid=(a.start+b.start)/2;
           return [read(a.start-.01),read(mid),read(.99),read(mid),read(a.start-.01)];
         });
         assert(!phases[0].includes('11 − 6'));
         assert(phases[1].includes('11 − 6 = 5')&&!phases[1].includes('35 cuốn'));
         assert(phases[2].includes('35 cuốn'));
         assert.equal(phases[1],phases[3]);
         assert.equal(phases[0],phases[4]);
       }
       if(chains&&id==='14-4'){
         const observed=await page.evaluate(()=>{
           const w=window as any;
           const read=(p:number)=>{
             w.__seek(p);
             return Array.from(document.querySelectorAll('#drawing [data-layer]')).filter(el=>Number(getComputedStyle(el).opacity)>.2).map(el=>el.textContent);
           };
           const units=w.LectureTiming.phraseWindow('11 trừ 6 bằng 5');
           const tens=w.LectureTiming.phraseWindow('6 trừ 3 bằng 3.');
           if(!units||!tens)throw Error('Không đo được mốc đặt tính');
           const middle=(units.start+tens.start)/2;
           return [read(units.start-.01),read(middle),read(.98),read(middle)];
         });
         assert.equal(observed[0].length,2);
         assert.deepEqual(observed[1].slice(2),['5']);
         assert.deepEqual(observed[2].slice(2),['5','3']);
         assert.deepEqual(observed[3],observed[1]);
       }
       if(chains&&id==='12-1')assert(await page.locator('svg circle').evaluateAll(nodes=>nodes.some(node=>{
         const c=node as SVGCircleElement;
         return Array.from(c.ownerSVGElement!.querySelectorAll('line')).some(line=>
           Math.abs(line.x1.baseVal.value-c.cx.baseVal.value)>c.r.baseVal.value&&
           Math.hypot(line.x2.baseVal.value-c.cx.baseVal.value,line.y2.baseVal.value-c.cy.baseVal.value)<=c.r.baseVal.value);
       })), 'Nhãn không trỏ đúng nút chung');
     }else if(operations){
       // Independent answers from the original problem statements. Read rendered text,
       // never the result object that fed the drawing.
       const values:Record<string,string[]>={
         '02-2':['8/15','9/20'],'03-4':['popleft','[P, Q]','[M, N]'],
         '04-4':['35 cm','25 cm','10 cm'],'05-4':['490.000','910.000'],
         '06-5':['48 phòng','12 trống','700.000'],'06-6':['700.000','33.600.000'],
         '07-2':['60 m²','6 m²','54 m²'],'07-4':['10,8 m³','1,08 m³','9,72 m³'],
         '08-3':['Aa · 1/2','aa · 1/2'],'08-6':['1/8 3/8 3/8 1/8'],
         '10-2':['17 m','5 m'],'10-6':['27 m','3 m','5 m'],
         '11-3':['A bike is lighter than a motorbike','Walking is cheaper than taking a taxi'],
         '12-3':['12 Ω','18 Ω','0,5 A','0,3333 A'],'12-4':['0,8333'],'12-5':['7,2 Ω'],
         '14-1':['71','36','?'],'14-3':['6 bó chục','11 que rời','60 + 11 = 71'],
         '14-4':['35 cuốn'],'14-5':['35 cuốn'],'14-6':['71 cuốn']
       };
       const actual=(m.svg+' '+frames[2].text).replace(/\s+/gu,' ');
       for(const word of values[id])assert(actual.includes(word),id+' thiếu '+word+' trong '+actual);
     }
     if(relations){
       const actual=m.svg+' '+frames[2].text;
       const expected:Record<string,string[]>={
         '04-3':['AB · AC = 12','√20','CH = 4'],'07-4':['38 m²','0,15 m','5,7 m³'],
         '08-5':['15%','10%','giả định'],'09-2':['30%','10%','20%'],'09-6':['6%','8%','14%'],
         '11-4':['Hoa is taller','than the red bag','than the taxi'],
         '12-1':['4 Ω','8 Ω','18 V'],'12-3':['12 Ω','1,5 A','I₁ = I₂'],'12-4':['U₁ = 6 V','U₂ = 12 V'],
         '13-4':['1914','1930','Một gốc thông tin'],'14-1':['62','28','?'],'14-3':['5 bó chục','12 que rời','50 + 12 = 62']
       };
       for(const term of expected[id])assert(actual.includes(term),id+' thiếu '+term);
       assert(!/TB 20% SAI|2 nguồn SAI|Mất nhiệt$/iu.test(actual));
     }
     if(held){
       const actual=m.svg+' '+frames[2].text;
       if(id==='01-1')assert(m.svg.includes('9 m')&&m.svg.includes('6 m'));
       if(key==='02'){
         assert(m.samples.some(t=>t==='Giờ mở cửa'));
         assert(!m.samples.includes('Aa')&&!m.samples.some(t=>t==='Giờ mở cửa với'));
         if(id==='02-1')assert(m.samples.includes('Đêm nghệ thuật'));
       }
       if(id==='03-2')assert(actual.includes('21')&&actual.includes('3'));
       if(id==='04-5')assert(actual.includes('289')&&actual.includes('17'));
       if(id==='05-3')assert(frames.every(f=>f.text.includes('Sản lượng hòa vốn = 50 sản phẩm')));
       if(id==='07-2')assert(m.horizontalForces>0&&m.svg.includes('Ax = 0 kN'));
       if(id==='07-4')assert(m.svg.includes('20 − 8 = 12 kN'));
       if(id==='07-5'){
         assert.equal(m.forceHeights.length,3);
         assert(m.forceHeights.every((h,i)=>Math.abs(h/m.forceHeights[2]-[.6,.4,1][i])<1e-7));
       }
       if(id==='07-6')assert(m.svg.includes('20 × 6 = +120')&&m.svg.includes('−12 × 10 = −120')&&
         m.svg.indexOf('20 × 6')<m.svg.indexOf('−12 × 10'));
       if(id==='09-3')assert(m.svg.includes('× 100% = 20 %'));
       if(id==='12-6')assert(m.svg.includes('12 V')&&m.svg.includes('2 Ω')&&m.svg.includes('6 A')&&!m.svg.includes('Dòng nhánh'));
     }
     if(live){
       const actual=m.svg+' '+frames[2].text;
       if(id==='01-6')assert(m.svg.includes('12 m')&&m.svg.includes('7 m'));
       if(id==='03-1')assert(m.svg.includes('19 và 34')&&m.svg.includes('lần so sánh')&&!m.svg.includes('Chỉ số giữa đầu tiên?'));
       if(id==='03-5')assert(m.svg.includes('≤ 19 < 34'));
       if(id==='07-2')assert(m.svg.includes('16 kN')&&m.svg.includes('8 m')&&m.svg.includes('3 m'));
       if(id==='08-2')assert(m.svg.includes('không đo khối lượng'));
       if(id==='09-6')assert(actual.includes('60%')&&actual.includes('10%'));
       if(id==='11-6')assert(actual.includes('play tennis')&&actual.includes('go to school'));
       if(id==='14-1'||id==='14-3'){
         const counts=id==='14-1'?[68,74]:[74];
         for(const f of frames){
           assert.deepEqual(f.metrics.rods,counts);
           assert.deepEqual(f.metrics.bundles,Array(id==='14-1'?13:7).fill(10));
         }
       }
       if(key==='02'&&i>0)assert(m.samples.includes('Triển lãm ảnh')&&!m.samples.includes('Aa'));
     }
     if(recent){
       const expected:Record<string,string[]>={
         '01-4':['12 × 7 cm','24 × 14 cm'],'01-6':['12 m','7 m','84 m²'],
         '03-1':['19','Chỉ số giữa đầu tiên?'],'03-5':['Làm tròn xuống','A[5] = 34'],
         '03-6':['1 lần','2 lần','A[3]','A[5]'],'05-6':['240.000','0 đồng'],
         '06-3':['900.000 đ/phòng bán'],'09-5':['người được mời','phản hồi'],
         '10-4':['70 × 2 = 140 km'],'13-6':['Chưa đủ bằng chứng nhân quả'],
       };
       for(const word of expected[id]??[])assert(m.svg.includes(word),id+' thiếu '+word+' trong '+m.svg);
       if(id==='03-1')assert(!/Khớp|Mấy lần|A\[3\]/iu.test(m.svg));
       if(id==='02-6')assert(html.includes('class="proof-samples proof-compare"'));
       if(id==='13-6')assert(!/chưa độc lập/iu.test(frames[2].text));
     }
     if(beat.h5Html?.includes('>Aa</div>')){
      assert(m.samples.every(x=>x&&x!=='Aa'&&p.beats.some((b:{narration:string})=>b.narration.includes(x))));
      assert(m.samples.length>1);
     }
     continue;
    }
    if(bound){
     const contains=(...words:string[])=>{for(const word of words)assert((m.svg+' '+frames[2].text).includes(word),'missing '+word)};
     if(id==='02-5')assert(m.swatches.includes('rgb(204, 204, 204)')&&m.swatches.includes('rgb(102, 102, 102)'),m.swatches.join(','));
     if(id==='03-1')assert(!/Khớp|A\[3\]|= 3\b/i.test(m.svg));
     if(id==='03-2')contains('A[3] = 19');
     if(id==='03-5')contains('4 lần','1 lần','6 lần','2 lần');
     if(id==='04-2')contains('5 cm','12 cm');
     if(id==='04-4'){contains('AC ⊥ CC′');assert(!m.svg.includes('D′'))}
     if(id==='05-2'){contains('30.000');assert(!m.svg.includes('240.000'))}
     if(id==='06-3'){contains('900.000');assert(!m.svg.includes('675.000'))}
     if(id==='06-4')contains('675.000');
     if(id==='07-2')contains('Ax = 0','Ay','By','16 kN','3 m','8 m');
     if(id==='03-4')contains('34','low = 4','high = 7');
     if(id==='05-5')contains('4.320.000','4.080.000','240.000');
     if(id==='08-2')assert.equal(m.svg.match(/1 \/ 2/g)?.length,2);
     if(id==='10-5')contains('70 × 2','140 km');
     if(id==='07-6')contains('−Ay × 8','−80','+80','ΣM(B)');
     if(id==='08-4')contains('75%','25%','50%');
     if(id==='09-2')contains('60%','72','120');
     if(id==='10-2')contains('30 km/h','70 km/h','40 km/h');
     if(id==='11-1')contains('yesterday');
     if(id==='12-3'||id==='12-4')contains('2 A','4 A','6 A');
     if(id==='14-5'){assert.deepEqual(frames[0].metrics.rods,[68,74]);assert.equal(m.extra,6)}
     continue;
    }
    if(key==='14'){assert.deepEqual(m.rods,[68,74]);assert.deepEqual(m.bundles,Array(13).fill(10))}
    if(latest){
     const contains=(...words:string[])=>{for(const word of words)assert((m.svg+' '+frames[2].text+' '+m.samples.join(' ')).includes(word),'missing '+word)};
     assert(!html.includes('data-scenery='));
     if(id==='01-3')contains('24 cm','14 cm');
     if(id==='02-1'){assert(!/1,61|21:1|không đạt/iu.test(frames[2].text));assert.deepEqual(m.samples,['TRIỂN LÃM MỚI','Mở cửa 9 giờ'])}
     if(id==='02-4'||id==='02-6')assert(m.samples.includes('Mở cửa 9 giờ')&&m.samples.includes('TRIỂN LÃM MỚI'));
     if(id==='02-5')assert.deepEqual(m.samples,['Đọc rõ chữ','Đọc rõ chữ','Đọc rõ chữ']);
     if(id==='03-1')assert(!/Khớp|A\[3\]|= 3\b/i.test(m.svg));
     if(id==='03-2')contains('A[3] = 19');
     if(id==='04-4'){contains('AC ⊥ CC′');assert(!m.svg.includes('D′'))}
     if(id==='04-5')contains('7.056','169','85 cm');
     if(id==='05-5'||id==='05-6')contains('4.320.000','4.080.000','240.000');
     if(id==='07-3'){contains('ΣM(A)','48','6 kN');assert(!m.svg.includes('10 kN'))}
     if(id==='07-4')contains('ΣFᵧ','10 kN');
     if(id==='10-5')contains('70 × 2 = 140 km','140 + 0 = 140 km');
     if(id==='11-6')contains('Khẳng định','played','went','play / go');
     if(id==='12-2')contains('R₁ · 24 V','R₂ · 24 V');
    }else if(additional){
     assert(!html.includes('data-scenery='));
     if(id==='02-2')assert(m.samples.length&&frames[2].text.includes('1,61'));
     if(id==='03-4')assert(m.svg.includes('4 đến 7'));
     if(id==='04-5')assert(m.svg.includes('169')&&m.svg.includes('7.056'));
     if(id==='12-2')assert(m.svg.includes('2 A')&&m.svg.includes('4 A'));
    }
    if(!latest&&!additional&&id==='02-2')assert.deepEqual(m.samples,['Triển lãm ảnh','Triển lãm ảnh']);
    if(id==='02-3')for(const label of ['0,604','0,396','#CCCCCC','#FFFFFF'])assert(m.svg.includes(label),label);
    if(!latest&&id==='04-1')assert(m.span&&m.span>40,'base projection '+m.span);
    if(id==='07-2')for(const label of ['R_Ax','R_Ay','R_By'])assert(m.svg.includes(label),label);
    if(id==='07-5')for(const label of ['10 / 16','6 / 16'])assert(m.svg.includes(label),label);
    if(id==='09-2')assert(m.svg.includes('120 / 1.200')&&m.svg.includes('72 / 120'));
    if(id==='12-6')assert(m.svg.includes('2 A + 4 A = 6 A'));
    if(id==='05-2')assert(m.svg.includes('30.000 đ'));
    if(id==='08-2')assert.equal(m.svg.match(/1 \/ 2/g)?.length,2);
    await page.close();
   }
   console.log(id,engine,issues.join(' ').slice(0,475));
  }catch(e){if(e instanceof TypeError)console.error(e.stack);errors.push(id+' '+String(e));console.log(id,String(e).slice(0,260))}
 }
}
}finally{await browser.close();await closeBrowserH5Verifier();await closePresentationInspector()}
assert.equal(lectureSourceHash(Date.now()),startHash,'Mã nguồn đã đổi trong khi chạy');
const ok=!errors.length&&reports.length===(bound?Object.values(cases).flat().length:latest?17:additional?8:10)&&reports.every(r=>!r.issues.length&&r.views.length===2);
writeFileSync(join(out,'visuals.json'),JSON.stringify({ok,sourceHash:lectureSourceHash(Date.now()),errors,reports},null,2));
if(!ok)process.exitCode=1;
