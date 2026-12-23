// node scripts/audit/report-lecture-cohort.mjs <input-dir> <output-dir> <trace>
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [inputs,out,trace]=process.argv.slice(2);
const json=f=>existsSync(f)?JSON.parse(readFileSync(f,'utf8')):undefined;
const h=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const log=readFileSync(trace,'utf8');
const calls=Array.from(log.matchAll(/^\[agy-usage\] (\{.+\})$/gm),m=>JSON.parse(m[1]));
const count=key=>log.split('[scene-call] '+key+' ').length-1;
const summary={offlineMeasured:0,offlineClean:0,offlineReview:0,projects:0,stories:0,scenes:0,h5:0,checked:0,unmeasured:0,small:0,review:0,repeat:0,pairs:0,soft:0,exports:0,audio:0,cliResponses:calls.length,images:calls.filter(c=>c.vision).length,drawStarts:count('draw'),reviewStarts:count('review')};
const lines=[],pages=[];
const source=json(join(out,'structure.json'));
const regression=json(join(out,'regression.json'));
const audio=json(join(out,'audio.json'));
const sourcePairs=Object.values(source??{}).flatMap(x=>x.repeats);
if(source)summary.sourceWarnings=sourcePairs.length;
const methodSet=new Set();
for(let i=1;i<=14;i++){
  const k=String(i).padStart(2,'0');
  const spec=json(join(inputs,k+'-input.json'));
  const report=json(join(out,k+'.json'));
  const audit=json(join(out,k+'-audit.json'));
  const scenes=report?.scenes??[];
  const saved=report?.h5??0;
  if(report?.projectId)summary.projects++;
  if(scenes.length===6)summary.stories++;
  summary.scenes+=scenes.length;
  summary.h5+=saved;
  summary.audio+=report?.audio??0;
  const exported=existsSync(join(out,k+'.html'));
  if(exported)summary.exports++;
  const [gate]=json(join(out,k+'-offline.json'))??[];
  const measured=exported&&gate?.hash===report?.sha&&gate?.count===scenes.length&&gate?.checks&&Object.values(gate.checks).every(v=>v==='measured');
  const offline=measured?gate.status:'—';
  if(measured){
    summary.offlineMeasured++;
    if(offline==='no-detected-fault')summary.offlineClean++;else summary.offlineReview++;
  }
  const pairs=audit?.pairs??[];
  const sourceList=source?.[k]?.repeats?.map(p=>[p.previousBeatId,p.beatId].map(id=>scenes.findIndex(s=>s.id===id)+1).join('–')).join(', ');
  const pairNames=values=>values.map(p=>p.a+'–'+p.b).join(', ');
  const repeat=pairs.filter(p=>p.repeat),soft=pairs.filter(p=>p.panels&&!p.repeat);
  summary.pairs+=pairs.filter(p=>p.measured).length;
  summary.repeat+=repeat.length;
  summary.soft+=soft.length;
  let frames='',warnings=0,checked=0;
  for(const [idx,scene] of scenes.entries()){
    const row=audit?.rows[idx];
    const issues=new Set([...(row?.conflicts??[]),...(row?.errors??[])]);
    const views=row?.views??[];
    const pictures=[];
    for(const v of views){
      checked++;
      const last=v.frames[2];
      if(!last.art){summary.unmeasured++;issues.add('Chưa đo được hình '+v.ratio)}
      if(last.art?.small){summary.small++;issues.add('Hình nhỏ '+v.ratio)}
      if(!v.seekTextStable)issues.add('Nhãn sau khi tua cần xem lại '+v.ratio);
      for(const sample of v.frames)for(const issue of [...sample.evidence,...sample.conflicts])issues.add(issue);
      for(const s of v.vendors)for(const method of s.methods)methodSet.add(s.file+' · '+method);
      pictures.push('<div>'+h(v.ratio)+' · '+v.frames.map((t,j)=>'<a href="frames/'+h(t.image)+'">'+(j===3?'Tua lại':Math.round(t.phase*100)+'%')+'</a>').join(' &nbsp; ')+'</div>');
    }
    if(issues.size){warnings++;summary.review++}
    const err=report.failed?.find(x=>x.beatId===scene.id)?.error;
    frames+='<article><b>'+ (idx+1)+'. '+h(scene.title)+'</b><p>'+h(scene.narration)+'</p>'+pictures.join('')+
      (views.length===2?'':'<strong>'+h(err||'Chưa kiểm chứng đủ hai tỷ lệ')+'</strong>')+
      [...issues].map(x=>'<p class="warn">'+h(x)+'</p>').join('')+'</article>';
  }
  summary.checked+=checked;
  lines.push('<tr><td><a href="#s'+k+'">'+k+' · '+h(spec.domain)+'</a></td><td>'+h(report?.stage||'Chưa tạo')+'</td><td>'+saved+'/6</td><td>'+checked+'/12</td><td>'+h(audit?pairNames(repeat)||'0':'—')+'</td><td>'+h(audit?pairNames(soft)||'0':'—')+'</td><td>'+h(audit?warnings:'—')+'</td><td>'+h(offline)+'</td></tr>');
  pages.push('<section id="s'+k+'"><a href="#top">↑ Danh mục</a><h2>'+k+' · '+h(spec.domain)+'</h2><p>'+h(report?.projectId)+' · Kịch bản '+h(report?.storyBuild||report?.buildId)+' · Kiểm tra '+h(report?.buildId)+' · Đưa vào lượt dựng này '+h(report?.pending?.length??(report?.scenes?.length??0))+' cảnh'+'</p><p>'+h(spec.prompt)+'</p><p><b>Mốc đối chiếu</b> · '+h(spec.expected)+'</p>'+
    (sourceList?'<p><b>Các cặp có cấu trúc mã tương tự</b> · '+h(sourceList)+'</p>':'')+
    (exported?'<a href="'+k+'.html">Mở bài HTML</a> · ':'')+(audit?'<a href="'+k+'-audit.json">Kết quả đo</a>':'')+
    (measured?' · <a href="'+k+'-offline.json">Đo bản HTML ngoại tuyến</a>':'')+
    (report?.error?'<p class="warn">'+h(report.error)+'</p>':'')+
    (existsSync(join(out,k+'-sheet.jpg'))?'<img loading="lazy" src="'+k+'-sheet.jpg">':'')+frames+'</section>');
}
console.log(summary);
writeFileSync(join(out,'summary.json'),JSON.stringify({...summary,methods:[...methodSet],calls},null,2));
writeFileSync(join(out,'index.html'),`<!doctype html><html lang="vi"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kiểm tra 14 bài giảng</title>
<style>body{font:16px/1.6 system-ui;color:#142942;background:#f4f6fa;margin:auto;max-width:1150px;padding:24px}section,table{background:white;padding:22px;margin:32px 0;border-radius:12px}table{width:100%;border-collapse:collapse;text-align:left}td,th,article{border-bottom:1px solid #c6d3e2;padding:12px}img{width:100%;margin:16px 0}a{color:#005c76}.warn,strong{color:#963811}section{overflow-wrap:anywhere}</style>
<h1 id="top">Kiểm tra hình và lời giảng</h1>
<p>${summary.stories}/14 kịch bản đủ 6 cảnh · ${summary.h5}/84 H5 · ${summary.checked}/168 lượt xem ngang và dọc · ${summary.exports} bài đã xuất HTML</p>
<p>${summary.pairs}/210 cặp trong từng bài đã đo · ${summary.repeat} cặp bị đánh dấu lặp khi dựng hình · ${summary.soft} cặp cùng khung · ${summary.review} cảnh có cảnh báo · ${summary.offlineClean}/${summary.offlineMeasured} bài ngoại tuyến đã đo không phát hiện lỗi</p>
${source?'<p><a href="structure.json">'+sourcePairs.length+' cảnh báo từ cấu trúc mã</a>. Các cảnh có thể dùng cùng khung HTML để vẽ những hình khác nhau. Xem số thứ tự từng cặp bên dưới mỗi bài.</p>':''}
${regression?'<p><a href="regression.json">So với lô sinh ban đầu</a> · '+regression.unchanged+' kịch bản giữ nguyên · '+regression.submitted+' cảnh đưa vào lượt dựng cuối · '+regression.frames+' ảnh · '+regression.errors.length+' lỗi kiểm tra tự động.</p>':''}
${audio?'<p><a href="audio.json">Âm thanh nhúng</a> · '+audio.count+' đoạn giải mã được · '+(audio.durationMs/60000).toFixed(2)+' phút trình chiếu · '+audio.issues.length+' cảnh báo. Chưa đánh giá phát âm.</p>':''}
${existsSync(join(out,'review.html'))?'<p><a href="review.html">Đọc nhận xét từng bài và so sánh các lần chạy</a></p>':''}
${existsSync(join(out,'kiem-chung.json'))?'<p><a href="kiem-chung.json">Dữ liệu đối chiếu độc lập</a> · <a href="doi-chieu.py">Phép tính</a></p>':''}
<p>Đo hình trên bản dựng từ H5 lưu trong Studio ở 15%, 55%, 95% và tua về 55%. Các ảnh không gồm giao diện trình phát. Kết quả đo tự động cần đối chiếu chuyên môn. Cột cùng khung chỉ báo vị trí hình và lời tương tự. Số 0 chỉ tính trên các cảnh có hình được đo. Dấu — nghĩa là chưa kiểm chứng.</p>
<p>Thống kê chung trên nhật ký máy chủ trong đợt thử. Chương trình có thể dựng lại hình bị loại, bố cục lặp hoặc chữ mẫu giữ chỗ. Bản đo lần đầu được lưu riêng. Lượt gọi bao gồm cả các bản bị loại.</p>
<p>${summary.drawStarts} lượt yêu cầu dựng · ${summary.reviewStarts} lượt yêu cầu đọc ảnh · ${summary.cliResponses} phản hồi CLI gồm cả phần kịch bản. <a href="summary.json">Thống kê</a></p>
<div style="overflow:auto"><table><tr><th>Ngành</th><th>Trạng thái</th><th>H5</th><th>Đo</th><th>Cặp lặp</th><th>Cùng khung</th><th>Cảnh cần xem</th><th>HTML ngoại tuyến</th></tr>${lines.join('')}</table></div>${pages.join('')}</html>`);
