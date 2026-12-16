import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {applyThemeToH5Html,resolveEffectiveVideoTheme,createStarterReelProject} from '../../src/core/video-dsl.ts';
import {buildStandaloneLmsHtml} from '../../src/server/lms-html-exporter.ts';
import {BRAND_COLOR_PALETTES} from '../../src/core/style-palettes.ts';
import {resolveAutomaticAppearance} from '../../src/core/automatic-appearance.ts';
import {auditEpisodeCompositions} from '../../src/core/visual-composition.ts';
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'docs/full-audit-2026-12-11/appearance-fix-2026-12-12');await fs.mkdir(out,{recursive:true});
const raw=`<html><head><meta charset="utf-8"></head><body><main class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas"><header class="h5-hdr"><span class="h5-badge">KIỂM THỬ MÀU</span><h1 class="h5-title">Màu nhấn và màu mang ý nghĩa</h1></header><div class="h5-body"><div class="st-canvas"><svg viewBox="0 0 600 340" style="width:100%;height:auto;display:block"><rect id="correct" x="10" y="30" width="275" height="80" rx="10" fill="#047857"/><rect id="wrong" x="315" y="30" width="275" height="80" rx="10" fill="#be123c"/><g data-color-role="primary"><rect id="data" data-color-role="data" x="10" y="130" width="275" height="70" rx="10" fill="#2563eb"/></g><rect id="primary" data-color-role="primary" x="315" y="130" width="275" height="70" rx="10" fill="#047857"/><rect id="accent" data-color-role="accent" x="10" y="220" width="580" height="70" rx="10" fill="#f59e0b"/><g fill="#ffffff" font-size="22" font-family="Arial" text-anchor="middle"><text x="148" y="78">ĐÚNG ✓</text><text x="452" y="78">SAI ✕</text><text x="148" y="173">Nhóm dữ liệu A</text><text x="452" y="173">Màu chủ đạo</text><text x="300" y="263">Màu nhấn phụ</text></g></svg></div><p class="st-caption">Đổi bộ màu không đổi ý nghĩa đúng/sai.</p></div></main><script>window.__seek=function(){}</script></body></html>`;
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const cases:any[]=[];const offlineCases:any[]=[];
try{
 const page=await browser.newPage();
 await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname==='localhost'&&u.pathname.startsWith('/vendor/')){try{const file=path.resolve(root,'public','.'+u.pathname);if(file.startsWith(path.join(root,'public/vendor/'))){await route.fulfill({body:await fs.readFile(file),contentType:'application/javascript'});return;}}catch{}}await route.abort();});
 for(const style of ['editorial-flat-vector','edu-dark-keynote'] as const)for(const aspect of ['16:9','9:16'] as const)for(const palette of BRAND_COLOR_PALETTES){
  await page.setViewportSize(aspect==='16:9'?{width:960,height:540}:{width:540,height:960});
  await page.setContent(applyThemeToH5Html(raw,'cream-editorial',{artStyleId:style,brandPaletteId:palette.id,aspectRatio:aspect,gsapUrl:'http://localhost:3100/vendor/gsap.min.js',mathVendorBaseUrl:'http://localhost:3100/vendor'}));await page.waitForTimeout(100);
  const colors=await page.evaluate(()=>Object.fromEntries(['correct','wrong','data','primary','accent'].map(id=>[id,document.getElementById(id)?.getAttribute('fill')?.toLowerCase()])));
  assert.equal(colors.correct,'#047857');assert.equal(colors.wrong,'#be123c');assert.equal(colors.data,'#2563eb');
  const theme=resolveEffectiveVideoTheme('cream-editorial',palette.id,style);
  if(palette.id!=='style-default'){assert.equal(colors.primary,theme.accent.toLowerCase());assert.equal(colors.accent,theme.secondaryAccent.toLowerCase());}
  let screenshot:string|undefined;if(['tech-purple','growth-green'].includes(palette.id)){screenshot=`${style}-${aspect.replace(':','x')}-${palette.id}.png`;await page.screenshot({path:path.join(out,screenshot)});}
  cases.push({style,aspect,palette:palette.id,colors,passed:true,screenshot});
 }
 const starter=createStarterReelProject();
 const offline=await browser.newContext({offline:true,viewport:{width:1280,height:1000}});
 for(const aspect of ['16:9','9:16'] as const){
  const project={...starter,id:'appearance-offline',title:'Kiểm thử màu offline',themeId:'cream-editorial' as const,artStyleId:'edu-dark-keynote' as const,brandPaletteId:'tech-purple' as const,aspectRatio:aspect,assets:[],beats:[{...starter.beats[0],id:'colors',title:'Kiểm thử màu',visualMode:'h5-scene' as const,h5Html:raw,audioId:undefined,audioUrl:undefined,durationMs:10000}]};
  const file=path.join(out,`offline-${aspect.replace(':','x')}.html`);await fs.writeFile(file,(await buildStandaloneLmsHtml(project)).html);
  const p=await offline.newPage();await p.goto('file://'+file);await p.waitForFunction(()=>Boolean((window as any).__LMS_PLAYER__));await p.evaluate(()=>(window as any).__LMS_PLAYER__.seekGlobal(5000,false));
  const frame=p.locator('iframe[title="Kiểm thử màu"]').contentFrame();await frame.locator('#correct').waitFor();
  const colors=await frame.locator('body').evaluate(()=>Object.fromEntries(['correct','wrong','data','primary','accent'].map(id=>[id,document.getElementById(id)?.getAttribute('fill')?.toLowerCase()])));
  assert.equal(colors.correct,'#047857');assert.equal(colors.wrong,'#be123c');assert.equal(colors.data,'#2563eb');assert.equal(colors.primary,resolveEffectiveVideoTheme('cream-editorial','tech-purple','edu-dark-keynote').accent.toLowerCase());
  await p.screenshot({path:path.join(out,`offline-${aspect.replace(':','x')}.png`)});offlineCases.push({aspect,colors,passed:true});await p.close();
 }
 await offline.close();
}finally{await browser.close();}
const topics=['Giải tích: đạo hàm và tích phân','Tài chính ngân hàng: dòng tiền','Luật dân sự: hợp đồng','Y học: giải phẫu tim','Kiến trúc: cấu tạo không gian','Vật lý: con lắc đơn','Ngoại ngữ: phủ định tiếng Anh','Du lịch: hành trình khách hàng','Lập trình Python và SQL Server','Thiên văn: thiên hà và hố đen'];
const auto=topics.map(title=>({title,...resolveAutomaticAppearance({title})}));
const duplicate=auditEpisodeCompositions(Array.from({length:6},(_,i)=>({id:String(i),title:String(i),narration:'Kiểm thử sao chép hình',visualMode:'h5-scene' as const,h5Html:raw.replace('Màu nhấn và màu mang ý nghĩa','Nội dung '+i)})));
assert.equal(duplicate.repeats.filter(r=>!r.intentional).length,15);
await fs.writeFile(path.join(out,'results.json'),JSON.stringify({cases,offlineCases,auto,duplicate,scope:'Local Chrome with authored fixtures; not live AI or full-system acceptance.'},null,2));
await fs.writeFile(path.join(out,'gallery.html'),`<!doctype html><meta charset="utf-8"><title>Kiểm chứng màu</title><style>body{font:16px system-ui;background:#eef2f7;padding:24px}main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}img{max-width:100%;max-height:700px}figure{background:white;padding:16px;margin:0}</style><h1>Màu mang ý nghĩa được giữ nguyên</h1><p>48 cấu hình: 12 bảng màu × 2 tông nền × 2 tỷ lệ.</p><main>${cases.filter(c=>c.screenshot).map(c=>`<figure><figcaption>${c.style} · ${c.palette} · ${c.aspect}</figcaption><img src="${c.screenshot}"></figure>`).join('')}</main>`);
console.log(JSON.stringify({passedColorCases:cases.length,passedOfflineCases:offlineCases.length,duplicatePairs:duplicate.repeats.length,autoStyles:[...new Set(auto.map(a=>a.artStyleId))],out}));
