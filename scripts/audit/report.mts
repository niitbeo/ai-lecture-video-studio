import fs from 'node:fs/promises';import path from 'node:path';
const base='docs/full-audit-2026-12-11';const read=async(file:string,fallback:any=[])=>{try{return JSON.parse(await fs.readFile(path.join(base,file),'utf8'));}catch{return fallback;}};
const inventory=await read('inventory.json',{}),runtime=await read('plugins/runtime-exports.json'),runs=await read('plugins/results.json'),builtins=await read('builtins/results.json');
const catalog=[...await read('catalog/results.json'),...await read('catalog-after/results.json'),...await read('catalog-final/results.json')];const special=await read('special-scenes/results.json');
const methodsRead=new Set(['FinanceViz.computeNpvIrr','HospitalityViz.computeRevPar','HospitalityViz.computeTourCosting','CivilViz.computeRebarMetrics','ProjectViz.solveCpm','MathViz.planeFromPoints','MathViz.projectPointToPlane','MathViz.intersectLinePlane','MathViz.intersectPlanes']);
const numericVerified=new Set(['FinanceViz.computeNpvIrr','HospitalityViz.computeRevPar','ProjectViz.solveCpm']);
const testedStudio=new Set(['flushSaveProject','updateBeatAt','moveBeat','deleteBeat']);
const liveWorkflow=new Set(['generateStoryboardWithSettings','rewriteSingleBeatWithSettings','generateH5SceneWithSettings','auditH5ScreenshotWithVlm','callAgyCli','buildStandaloneLmsHtml','renderProjectWithPlaywrightMp4']);
for(const item of inventory.items){
 if(item.group==='plugin'){
  const actual=runtime.find((r:any)=>r.id===item.id);item.kind=actual?.kind??item.kind;
  const calls=runs.filter((r:any)=>r.id===item.id);item.execution=calls.length?'invoked-smoke-only':'not-run';item.evidence=calls.length?['plugins/results.json',...calls.flatMap((c:any)=>c.screenshots.map((s:string)=>'plugins/'+s))]:[];
  item.variants=calls.map((c:any)=>({variant:c.variant,parametersVary:c.parametersVaryWithVariant??false,error:c.error??null}));
  item.codeReview=methodsRead.has(item.id)?'read':'not-reviewed';item.contentValidation=numericVerified.has(item.id)?'independent-regression-fixtures':'not-verified';
  if(numericVerified.has(item.id))item.evidence.push('../../src/core/vendor-numeric-audit.test.ts');
  if(item.kind!=='function'){item.execution=actual?'runtime-value-observed':'not-run';item.visualReview='not-applicable-constant';}
 }
 if(item.group==='builtin-h5'){
  item.codeReview='read';item.execution=builtins.some((r:any)=>r.id===item.id)?'behavior-assertions-passed':'not-run';item.visualReview='contact-sheet-reviewed-with-limitations';
  item.evidence=['builtins/results.json',...builtins.filter((b:any)=>b.id===item.id).flatMap((b:any)=>b.screenshots.map((s:string)=>'builtins/'+s))];
  item.contentValidation=item.id==='h5-medical-circulation'?'flow-topology-checked-NHLBI-only':item.id==='h5-finance-growth'?'formula-inspected-not-full-domain-validation':'not-verified';
  item.latestGeometry=catalog.filter((r:any)=>r.id===item.id).slice(-8).map((r:any)=>({variant:r.variant,theme:r.theme,ok:r.ok,issues:r.issues}));
  item.remaining=['No exhaustive continuous visual/audio review','Dark-theme contrast and portrait readability need further review','Actual Studio/export not checked for this individual template'];
 }
 if(item.group==='scene-dsl'){
  const own=catalog.filter((c:any)=>c.id==='dsl-'+item.template),extra=special.filter((c:any)=>c.id===item.template);
  item.execution=own.length||extra.length?'browser-cases-recorded':'not-run';item.evidence=extra.length?['special-scenes/results.json']:own.length?['catalog/results.json']:[];
  item.dispatch=['elk-diagram','live-code-sim'].includes(item.template)?'specialized-compiler':'scene-dsl-compiler';
  item.remaining=['Generated screenshot is not a manual review','AI selection/fallback not exercised live','Not every data field has long/boundary/invalid fixtures'];
 }
 if(item.group==='studio-operation'&&testedStudio.has(item.operation)){item.execution='ui-fixture-exercised';item.evidence=['exports/studio-operations.json'];}
 if(item.group==='workflow'&&/document-ingestor/.test(item.file)){item.codeReview='read';item.execution='regression-fixtures';item.evidence=['../../src/server/ingestion-fidelity.test.ts','../../src/server/source-coverage.test.ts'];}
 if(item.group==='workflow'&&(liveWorkflow.has(item.operation)||/src\/app\/api\/export-(html|pdf|mp4)\/route/.test(item.file))){item.codeReview='relevant-paths-read';item.execution='live-fixture-recorded';item.evidence.push('live-2026-12-12/REPORT.md');item.contentValidation='fixture-limited-see-live-report';}
 if(item.group==='plugin'&&['MetaphorViz.splitArena','SimViz.isoStack'].includes(item.id)){item.codeReview='read';item.execution='live-ai-scene-and-export-fixture';item.visualReview='live-contact-sheets-reviewed';item.contentValidation='fixture-labels-only';item.evidence.push('live-2026-12-12/REPORT.md','live-2026-12-12/visual-results.json');}
}
const parents=inventory.items.filter((i:any)=>i.group==='plugin');
const controllerRuns=await read('controllers/results.json');
for(const parent of parents){
 const normal=runs.find((r:any)=>r.id===parent.id&&r.variant==='normal');
 for(const method of normal?.methods??[]){
  const id=parent.id+'().'+method,cases=controllerRuns.filter((r:any)=>r.key===id);
  const passed=cases.length===4&&cases.every((r:any)=>r.status==='passed-contract'&&!r.errors.length&&!r.blocked.length);
  inventory.items.push({id,group:'plugin-controller',file:parent.file,line:parent.line,parent:parent.id,
   codeReview:cases.length?'controller-contract-reviewed; parent-not-fully-reviewed':'not-reviewed',
   execution:cases.length?(passed?'four-configuration-contracts-passed':'executed-with-failure-or-incomplete'):normal.seek===method?'seek-smoke-only':'not-run',
   visualReview:cases.some((r:any)=>r.visualReview!=='not-reviewed')?'selected-screens-reviewed-see-evidence':'not-reviewed',
   contentValidation:cases.length?[...new Set(cases.map((r:any)=>r.scope??'not-verified'))].join('; '):'not-verified',
   evidence:cases.length?['controllers/results.json','live-2026-12-12/CONTINUATION_REPORT.md',...cases.map((r:any)=>'controllers/'+r.screenshot)]:normal.seek===method?['plugins/results.json']:[],
   remaining:['Contract success is not scientific or pedagogical approval','Not all parameter variants, Studio paths or exports have been checked']});
 }
}
inventory.counts={plugins:28,publicPluginFunctions:runtime.filter((r:any)=>r.kind==='function').length,publicPluginValues:runtime.filter((r:any)=>r.kind!=='function').length,uiBindings:inventory.items.filter((i:any)=>i.group==='ui-binding').length,controllerMethods:inventory.items.filter((i:any)=>i.group==='plugin-controller').length,builtinH5:10,sceneDsl:18,workflow:inventory.items.filter((i:any)=>i.group==='workflow').length,studioOperations:inventory.items.filter((i:any)=>i.group==='studio-operation').length};
inventory.note='No overall pass. Invoked means only that the fixture called the function. Static references, screenshots and test counts are not semantic or visual approval. Plugin dark screenshots change host theme without remount: not valid evidence of full theme initialization. Some variants do not vary helper parameters; explicitly flagged.';
await fs.writeFile(path.join(base,'coverage.json'),JSON.stringify(inventory,null,2));
const cols=['id','group','file','line','codeReview','execution','visualReview','contentValidation','evidence'];await fs.writeFile(path.join(base,'coverage.csv'),[cols,...inventory.items.map((i:any)=>cols.map(k=>Array.isArray(i[k])?i[k].join('; '):i[k]??''))].map(row=>row.map((x:any)=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\n'));
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><title>Bảng kiểm toàn hệ thống</title><style>body{font:14px system-ui;margin:28px;background:#f7f6f2;color:#16242a}h1{font-size:26px}input,select{padding:9px;margin:5px}table{border-collapse:collapse;width:100%;background:white}td,th{padding:10px;border:1px solid #ddd;text-align:left;vertical-align:top}th{position:sticky;top:0;background:#dfeae8}small{display:block;color:#617074}a{color:#006b66}.notice{background:#fff1d5;padding:16px;max-width:1050px}</style><h1>Rà soát học liệu đại học — chưa nghiệm thu toàn hệ thống</h1><p class="notice">4 cột độc lập: đọc code / đã chạy / đã xem hình / kiểm chứng nội dung. “invoked-smoke-only” chỉ là gọi được hàm, không phải đạt. Ảnh chụp chưa xem không được ghi đã duyệt. Chi tiết hạn chế và lỗi còn mở trong <a href="REPORT.md">REPORT.md</a>.</p><p>${JSON.stringify(inventory.counts)}</p><input id="q" placeholder="Tìm hàm, template, thao tác..." size="48"><select id="group"><option value="">Tất cả nhóm</option>${[...new Set(inventory.items.map((i:any)=>i.group))].map(g=>'<option>'+g+'</option>').join('')}</select><span id="count"></span><table><thead><tr><th>Mục</th><th>Đọc code</th><th>Đã chạy</th><th>Xem hình</th><th>Nội dung</th><th>Bằng chứng</th></tr></thead><tbody id="rows"></tbody></table><script>const data=${JSON.stringify(inventory.items).replace(/</g,'\\u003c')};const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));function draw(){const selected=data.filter(i=>(!group.value||i.group===group.value)&&i.id.toLowerCase().includes(q.value.toLowerCase()));count.textContent=selected.length+' mục';rows.innerHTML=selected.map(i=>'<tr><td>'+esc(i.id)+'<small>'+esc(i.file)+':'+i.line+'</small></td>'+['codeReview','execution','visualReview','contentValidation'].map(k=>'<td>'+esc(i[k])+'</td>').join('')+'<td>'+i.evidence.slice(0,6).map(e=>'<a href="'+esc(e)+'">'+esc(e.split('/').pop())+'</a>').join('<br>')+'</td></tr>').join('')}q.oninput=draw;group.onchange=draw;draw();</script></html>`;
await fs.writeFile(path.join(base,'index.html'),html);console.log(JSON.stringify(inventory.counts));
