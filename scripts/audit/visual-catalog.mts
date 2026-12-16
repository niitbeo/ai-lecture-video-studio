import fs from 'node:fs/promises';
import path from 'node:path';
import {H5_MULTIDOMAIN_TEMPLATES} from '../../src/core/h5-templates.ts';
import {compileSceneDslToH5,parseAndValidateSceneDsl} from '../../src/core/scene-dsl-compiler.ts';
import {verifyH5InBrowser,closeBrowserH5Verifier} from '../../src/server/browser-h5-verifier.ts';
import {readDslFixtures} from './fixtures.mts';
const out=path.resolve(process.env.AUDIT_CATALOG_OUT || 'docs/full-audit-2026-12-11/catalog');await fs.mkdir(out,{recursive:true});
const variants=['normal','long-text','empty','markup'];
const cases:any[]=[];
for(const spec of H5_MULTIDOMAIN_TEMPLATES)for(const variant of variants){
 const title=variant==='long-text'?'Giải thích nguyên lý và đối chiếu từng bước của mô hình trong điều kiện thay đổi tham số — dữ liệu kiểm thử tiếng Việt có dấu với tiêu đề rất dài':variant==='empty'?'':variant==='markup'?'Ký hiệu <b>không phải HTML</b> & phép so sánh a < b':undefined;
 cases.push({id:spec.id,variant,html:spec.buildHtml(title===undefined?{}:{title})});
}
for(const spec of await readDslFixtures())for(const variant of ['normal','long-text']){
 const data={...spec,title:variant==='long-text'?'Bài giảng đại học: phân tích các mối quan hệ và kiểm tra kết quả theo từng bước với tiêu đề tiếng Việt dài để kiểm tra bố cục':spec.title};
 const valid=parseAndValidateSceneDsl(JSON.stringify(data));
 cases.push({id:'dsl-'+spec.template,variant,parse:valid.ok,html:compileSceneDslToH5(data)});
}
const results:any[]=[];
try{
 for(const item of cases.filter(c=>!process.env.AUDIT_CATALOG_FILTER||new RegExp(process.env.AUDIT_CATALOG_FILTER).test(c.id))){for(const theme of ['cream-editorial','midnight-tech'] as const){
  const filename=`${item.id}-${item.variant}-${theme}`;
  const result=await verifyH5InBrowser({html:item.html,themeId:theme,checkBothAspectRatios:true,forceRun:true,captureScreenshot169:true,beatDurationMs:18000});
  if(result.screenshot169Base64)await fs.writeFile(path.join(out,filename+'.jpg'),Buffer.from(result.screenshot169Base64,'base64'));
  if(result.filmstrip169Base64)await fs.writeFile(path.join(out,filename+'-motion.jpg'),Buffer.from(result.filmstrip169Base64,'base64'));
  results.push({id:item.id,variant:item.variant,theme,parse:item.parse,ok:result.ok,skipped:result.skipped,issues:result.issues,motionDeltaPct:result.motionDeltaPct,screenshot:filename+'.jpg'});
  await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));
  console.log(`${filename}: ${result.ok?'PASS':'FAIL'} ${result.issues.map(i=>i.code+'@'+i.viewport).filter((v,i,a)=>a.indexOf(v)===i).join(',')}`);
 }}
}finally{await closeBrowserH5Verifier();}
