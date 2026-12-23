import { expect, it } from 'vitest';
import { lectureDirection, markLectureShot } from './lecture-direction';
import { applyThemeToH5Html } from './video-dsl';
import { VENDOR_REGISTRY, resolveRequiredVendorSpecs } from './vendor-registry';

const sequence = ['Mở','So sánh A và B','So sánh B và C','Theo dòng điện','Kiểm tra','Kết luận']
  .map((title,i)=>({title,visualConcept:'Mô hình '+i,animationAction:'thao tác '+i}));
const input={domain:'Điện và điện tử',projectTitle:'Mạch điện',sequence,beat:sequence[0]};

it('plans coherent shots using the original order even for single scene retries',()=>{
  const plans=sequence.map((beat,beatIndex)=>lectureDirection({...input,beat,beatIndex}));
  expect(plans.map(p=>p.angle)).toEqual(['reveal','compare','isolate','trace','test','return']);
  expect(new Set(plans.map(p=>p.title)).size).toBe(4);
  expect(plans.every(p=>p.setting==='circuit')).toBe(true);
  const rendered=sequence.map(beat=>({...beat,simulationFamily:'dramatic-split-contrast'}));
  expect(lectureDirection({...input,beat:rendered[3],beatIndex:3,sequence:rendered})).toEqual(plans[3]);
  expect(plans[2].direction).toContain('Mô hình 0');
  expect(plans[2].direction).toContain('thao tác 1');
  expect(plans[2].direction).toContain('Theo dòng điện');
  expect(plans[2]).toEqual(lectureDirection({...input,beat:sequence[2],beatIndex:2}));
});

it('preserves domain specific settings with a neutral fallback',()=>{
  for(const [domain,setting] of [
    ['Toán lớp 2','workshop'],['Kiến trúc','drafting'],['Mỹ thuật','gallery'],['CNTT','trace'],
    ['Vật lý','board'],['Tài chính','ledger'],['Khách sạn','place'],['Sinh học','field'],
    ['Lịch sử','archive'],['Ngoại ngữ','language'],['Điện tử','circuit'],['Đa ngành','studio'],
  ]) expect(lectureDirection({...input,domain,projectTitle:'Bài tập'}).setting).toBe(setting);
});

it('keeps the marker free of lesson strings, preserves legacy lessons and plugin selection',()=>{
  const raw='<!DOCTYPE html><html><head></head><body data-stage-mode="fixed"><h1>X</h1></body></html>';
  const shot=markLectureShot(raw,{...input,projectTitle:'</body><script>oops()</script>'});
  expect(shot).not.toContain('oops');
  expect(markLectureShot(shot,input).match(/data-lecture-shot=/g)).toHaveLength(1);
  expect(applyThemeToH5Html(raw)).not.toContain('id="alv-shot"');
  expect(applyThemeToH5Html(shot)).toContain('id="alv-shot"');
  expect(applyThemeToH5Html(shot,undefined,{cinemaShell:true})).not.toContain('id="alv-shot"');
  for(const plugin of VENDOR_REGISTRY){
    const doc=raw.replace('X',plugin.globalName+'.mount()');
    expect(resolveRequiredVendorSpecs(markLectureShot(doc,input))).toEqual(resolveRequiredVendorSpecs(doc));
  }
});

it('preserves measurements, graph coordinates and the experiment when choosing a shot',async()=>{
  const {lessonToolPolicy}=await import('./lesson-tool-policy');
  const {lessonIssues}=await import('./lesson-contract');
  const {planTeachingDesign}=await import('./teaching-design');
  const {visualRequirement}=await import('./visual-semantics');
  const brief='Tỷ lệ bản vẽ 1:100. Cùng một phòng hình chữ nhật';
  const policy=lessonToolPolicy(brief,'diện tích');
  expect(policy?.excludes('ThreeViz.whiteMassingStage')).toBe(true);
  expect(policy?.excludes('echarts-compare')).toBe(true);
  expect(lessonToolPolicy(brief+' và bóng đổ 3D','')?.excludes('ThreeViz.whiteMassingStage')).toBeFalsy();
  const mixed=JSON.stringify({categories:['Dài (cm)','Rộng (cm)','Diện tích (cm²)'], unit:'cm / cm²'});
  expect(lessonIssues(brief,'Đối chiếu',mixed)).toContainEqual(expect.stringMatching(/Khác đơn vị/));
  const svg='<svg><text>Đơn vị cm / cm²</text><text>Diện tích</text><text>Rộng</text><rect/><rect/><rect/></svg>';
  expect(lessonIssues(brief,'Đối chiếu',svg)).toContainEqual(expect.stringMatching(/Khác đơn vị/));
  expect(lessonIssues(brief,'Đối chiếu',svg.replace('cm / cm²','8 cm × 5 cm = 40 cm²'))).toEqual([]);
  expect(policy?.excludes('EChartsViz.bar')).toBe(true);
  expect(visualRequirement({title:'Đồ thị x(t)',narration:'Xác định giao điểm của hai đường'})?.kind).toBe('xy');
  const beat={id:'end',title:'Kết luận',narration:'Tóm lại, ta đã thấy sự thay đổi.',
    visualConcept:'Quay lại vật thể mở bài',animationAction:'Tái hiện',visualMode:'h5-scene' as const};
  expect(planTeachingDesign(beat,5,6,[],2).representation).toBe('state-replay');
});

it('keeps background and subject dependencies but never adds decorative sprites',()=>{
  const art='<body data-backdrop="M0 5L12 22"></body>';
  const car=markLectureShot(art,{...input,domain:'Vật lý',projectTitle:'Hai xe đi cùng chiều'});
  expect(car).not.toContain('data-scenery');
  expect(resolveRequiredVendorSpecs(car)).toEqual([]);
  const legacy=car.replace('<body','<body data-scenery="SceneAssets:sedan-side"');
  expect(resolveRequiredVendorSpecs(legacy).map(s=>s.globalName)).toContain('SceneAssets');
  const next=markLectureShot(legacy,{...input,domain:'Sinh học',projectTitle:'Phép lai hai alen'});
  expect(next).not.toContain('data-scenery');
  expect(resolveRequiredVendorSpecs(next+'<script>DomainIcons.mountSvg(svg,"dna")</script>').map(s=>s.globalName)).toContain('DomainIcons');
  expect(next).not.toContain('SceneAssets');
  expect(next).toContain('data-backdrop="M0 5L12 22"');
  expect(markLectureShot(next,{...input,domain:'Sinh học',projectTitle:'Phép lai hai alen'})).toEqual(next);
});

it('balances final layouts across parallel scenes without changing the model or explicit continuity',async()=>{
  const {planEpisodeVisualVariety,redirectRepeatedLayout}=await import('./episode-visual-variety');
  const beats=Array.from({length:6},(_,i)=>({id:'cell-'+i,title:'Định luật Ôm: tính dòng từng nhánh '+i,
    visualMode:'h5-scene' as const,narration:'Theo định luật Ôm, nhánh sáu ôm có dòng bằng mười hai chia sáu, đạt hai ampe.'}));
  const opts={domain:'Điện tử',lessonPrompt:'Mạch điện song song 12 V'};
  const plans=planEpisodeVisualVariety(beats,[],opts);
  expect(new Set(plans.map(p=>p.stageShell)).size).toBeGreaterThanOrEqual(3);
  const plan=plans.find(p=>p.teachingDesign?.engine==='custom-svg-metaphor')!;
  expect(plan).toBeDefined();
  const retry=redirectRepeatedLayout(plan,'<main data-shell="frameless-canvas"></main>');
  expect(retry.stageShell).not.toBe('frameless-canvas');
  expect(retry.teachingDesign?.engine).toEqual(plan.teachingDesign?.engine);
  const linked={...plan,continuityFromBeatId:'cell-0'};
  expect(redirectRepeatedLayout(linked,'')).toBe(linked);
});

it('directs opening layouts from the task without inventing missing data',async()=>{
  const {buildOpeningIntroDirective,openingComposition}=await import('./h5-scene-blueprints');
  for(const [title,shell] of [
    ['Đối chiếu hai tư liệu','split-contrast-arena'],['Các giai đoạn phát triển','journey-timeline'],
    ['Vì sao có sự chênh lệch?','sim-right-notes-left'],['Khảo sát với 75% đồng ý','hero-stat-spotlight'],
    ['Khảo sát chưa có dữ liệu','frameless-canvas'],['Hành trình của gói tin','frameless-canvas'],
  ]){
    const beat={title,narration:title};
    expect(openingComposition(title,beat).shell).toBe(shell);
    expect(buildOpeningIntroDirective({projectTitle:title,beat}).directiveVi).toContain('data-shell="'+shell+'"');
  }
});

it('does not leave row two empty by inheriting the arena column split',()=>{
  const rows='.st-arena {display:grid;grid-template-rows:auto minmax(0, 1fr);';
  const doc=(cols:string)=>'<html><head><style>'+rows+cols+'}</style></head><body></body></html>';
  expect(applyThemeToH5Html(doc(''))).toContain('.st-arena {grid-template-columns:minmax(0,1fr);display:grid;');
  const columns='grid-template-columns:2fr 1fr;';
  expect(applyThemeToH5Html(doc(columns))).toContain(rows+columns);
});
