import fs from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';
import {verifyH5InBrowser,closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
const base=path.resolve('docs/full-audit-2026-12-11'),out=path.join(base,'live-2026-12-12');
const kinds=['formula','data','diagram','language','animation'];
// Explicit human review manifest, updated only after viewing every listed contact sheet.
const reviewed=new Set(kinds.flatMap(k=>Array.from({length:6},(_,i)=>`${k}-h5-${i}.html`)));
const visual=JSON.parse(await fs.readFile(path.join(out,'visual-results.json'),'utf8'));
for(const r of visual)if(reviewed.has(r.name)){
 r.visualReview='contact-sheet-reviewed-start-middle-end';
 r.contentReview='read-visible-labels-vs-independent-authored-source; not scientific domain approval';
 r.limitations=['Only cream-editorial initialized for this live scene','No full audio listening, continuous video review or Studio/export pass for this scene'];
 if(['formula-h5-1.html','language-h5-1.html'].includes(r.name))r.reviewNote='Repeated caption sentence; wording correct but editorial duplication remains.';
 if(r.name==='diagram-h5-4.html')r.reviewNote='Source order/branches reviewed; portrait diagram text needs actual-device readability review.';
}
await fs.writeFile(path.join(out,'visual-results.json'),JSON.stringify(visual,null,2));
try{
 const html=await fs.readFile(path.join(out,'language-h5-0.html'),'utf8');
 const recheck=await verifyH5InBrowser({html,themeId:'cream-editorial',forceRun:true,checkBothAspectRatios:true});
 await fs.writeFile(path.join(out,'negation-manual-patch.json'),JSON.stringify({kind:'manual correction to AI-generated test artifact',change:'Removed separate opacity/y tween on the do not token; entire clause now reveals together.',sourceChange:'Generation prompt now forbids temporary polarity inversion; does not prove all future model outputs comply.',before:'rejected-before-source-rescue-fix/language-h5-0.html',afterSha256:crypto.createHash('sha256').update(html).digest('hex'),browserAudit:recheck,oracle:visual.filter((r:any)=>r.name==='language-h5-0.html').map((r:any)=>({aspect:r.aspect,...r.negationOracle}))},null,2));
 if(!recheck.ok||recheck.skipped)throw new Error('Edited language scene failed production recheck');
}finally{await closeBrowserH5Verifier();}
const previous=JSON.parse(await fs.readFile(path.join(out,'coverage-live.json'),'utf8'));
const old=previous.filter((r:any)=>!kinds.some(k=>r.id.startsWith(k+'-h5-'))),newRows=[],usage=[];
for(const kind of kinds)for(let i=0;i<6;i++){
 const name=`${kind}-h5-${i}`,doc=JSON.parse(await fs.readFile(path.join(out,name+'.json'),'utf8'));
 const html=await fs.readFile(path.join(out,name+'.html'),'utf8');
 for(const r of visual.filter((r:any)=>r.name===name+'.html'))newRows.push({id:name+'-'+r.aspect,readCode:'generation gates and relevant adapters; generated scene labels/scripts inspected',executed:!!doc.result&&!r.errors.length&&!r.blocked.length,visual:r.visualReview,content:r.contentReview,animationOracle:r.animationOracle?.passed,negationOracle:r.negationOracle?.passed,limitations:r.limitations,reviewNote:r.reviewNote,htmlSha256:crypto.createHash('sha256').update(html).digest('hex'),evidence:[name+'.json',name+'.html',name+'-contact.jpg','visual-results.json']});
 if(doc.result?.usage)usage.push({scene:name,usage:doc.result.usage});
}
await fs.writeFile(path.join(out,'coverage-live.json'),JSON.stringify([...old,...newRows],null,2));
await fs.writeFile(path.join(out,'continuation-usage.json'),JSON.stringify({note:'Result-level token records only. Failed/regenerated attempts and internal retries may not be completely represented; CLI price 0 is not proof of free use.',scenes:usage},null,2));
const controllers=JSON.parse(await fs.readFile(path.join(base,'controllers/results.json'),'utf8'));
const summary={newH5Scenes:reviewed.size,liveBrowserCases:newRows.length,controllerMethods:new Set(controllers.map((r:any)=>r.key)).size,controllerCases:controllers.length,controllerPassingCases:controllers.filter((r:any)=>r.status==='passed-contract'&&!r.errors.length&&!r.blocked.length).length,completeSystemAcceptance:false};
await fs.writeFile(path.join(out,'continuation-summary.json'),JSON.stringify(summary,null,2));
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const cards=kinds.map(k=>`<section><h2>${k}</h2><div class="grid">${Array.from({length:6},(_,i)=>{const name=k+'-h5-'+i;return `<article><h3>${esc(name)}</h3><a href="${name}-contact.jpg"><img loading="lazy" src="${name}-contact.jpg" alt="Đầu giữa cuối ở hai tỷ lệ"></a><p><a href="${name}.json">Kết quả AI</a> · <a href="${name}.html">Mã H5</a></p></article>`;}).join('')}</div></section>`).join('');
await fs.writeFile(path.join(out,'continuation-gallery.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>30 cảnh H5 đã rà soát</title><style>body{font:16px system-ui;background:#f6f3eb;color:#19302e;margin:24px auto;max-width:1500px;padding:0 20px}h1{font-size:30px}.notice{padding:18px;background:#fff1cb;border-radius:12px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:18px}article{background:white;border:1px solid #ddd;border-radius:12px;padding:16px}img{width:100%;height:auto}a{color:#006b60}h3{margin-top:0}@media(max-width:480px){.grid{grid-template-columns:1fr}}</style><h1>30 cảnh H5 — bằng chứng kiểm thử</h1><p class="notice">Đã tạo, chạy Chrome và xem đầu–giữa–cuối ở 16:9/9:16. Đây là dữ liệu thử tự soạn, chưa phải bài giảng được giảng viên duyệt. Chưa nghiệm thu toàn hệ thống; chưa xuất trọn năm bài này. <a href="CONTINUATION_REPORT.md">Báo cáo và giới hạn</a>.</p>${cards}</html>`);
console.log(JSON.stringify(summary));
