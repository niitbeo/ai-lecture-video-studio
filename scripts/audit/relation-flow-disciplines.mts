import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {applyThemeToH5Html} from '../../src/core/video-dsl';
import {relationSource,relationEngine,sourceRelationScene} from '../../src/core/relation-flow-source';
import {relationsMatch} from '../../src/server/relation-flow-proof';
const cases=[
 {id:'software',title:'Đường đi của bản dựng thử',nodes:['Mã nguồn','Bộ biên dịch','Tệp đích'],pairs:[[0,1,'Đầu vào'],[1,2,'Đầu ra']]},
 {id:'hotel',title:'Hai kết quả khi xử lý yêu cầu đặt phòng',nodes:['Yêu cầu','Còn phòng','Hết phòng'],pairs:[[0,1,'Xác nhận'],[0,2,'Thông báo']]},
 {id:'design',title:'Quy trình duyệt bản thiết kế trong bài tập',nodes:['Phác thảo','Góp ý','Bàn giao'],pairs:[[0,1,'Xin ý kiến'],[1,0,'Sửa bản vẽ'],[1,2,'Duyệt mẫu']]},
 {id:'logistics',title:'Luồng phiếu nhập kho trong tình huống thực hành',nodes:['Nhận hàng','Đối chiếu','Lập phiếu','Nhập kho','Lưu phiếu'],pairs:[[0,1,'Gửi chứng từ'],[1,2,'Xác nhận'],[2,3,'Giao hàng'],[2,4,'Gửi bản sao']]},
] as const;
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/relation-flows');
const records=[];
const browser=await chromium.launch({channel:'chrome'});
try{
 for(const c of cases){
  const edges=c.pairs.map(([a,b,label])=>({from:c.nodes[a],to:c.nodes[b],label}));
  const source='Thực thể: '+c.nodes.join(' | ')+'\nTừ | Đến | Quan hệ\n'+edges.map(e=>[e.from,e.to,e.label].join(' | ')).join('\n');
  const ref=relationSource(source)!;
  assert.deepEqual(ref,{nodes:c.nodes,edges});
  const engine=relationEngine(ref)!;
  const html=sourceRelationScene(engine,c.title,ref)!;
  for(const [width,height] of [[960,540],[360,640]]){
   const p=await browser.newPage({viewport:{width,height}});
   const errors:string[]=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route(/^https?:/,async route=>{
    const u=new URL(route.request().url());
    if(u.host!=='studio.test' || !/^\/vendor\/[\w.-]+\.js$/.test(u.pathname))return route.abort();
    await route.fulfill({contentType:'text/javascript',body:await fs.readFile(path.resolve('public',u.pathname.slice(1)))});
   });
   await p.setContent(applyThemeToH5Html(html,'cream-editorial',{gsapUrl:'https://studio.test/vendor/gsap.min.js',mathVendorBaseUrl:'https://studio.test/vendor',aspectRatio:width>height?'16:9':'9:16'}));
   await p.evaluate('globalThis.__name = fn=>fn; window.__seek(.5);window.__seek(0);window.__seek(1);');
   await p.waitForTimeout(200);
   const ok=await p.evaluate(relationsMatch,{nodes:[...c.nodes],edges});
   records.push({id:c.id,width,height,engine,source,ok,errors});
   await p.screenshot({path:path.join(dir,c.id+'-'+width+'.png')});
   await p.close();
  }
 }
}finally{await browser.close();}
await fs.writeFile(path.join(dir,'domain-cases.json'),JSON.stringify(records,null,2)+'\n');
assert.deepEqual(records.filter(r=>!r.ok||r.errors.length),[]);
