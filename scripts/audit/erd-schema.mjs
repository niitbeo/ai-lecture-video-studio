import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { chromium } from 'playwright-core';

const out = 'docs/full-audit-2026-12-11/subject-plugins-2026-12-12/erd';
const phase = process.argv[2] ?? 'after';
assert(['before','after'].includes(phase));
const sql = await fs.readFile('scripts/audit/erd-university.sql','utf8');
function query(statement) {
  return JSON.parse(execFileSync('sqlite3',['-json',':memory:'],{input:sql+'\n'+statement,encoding:'utf8'}) || '[]');
}
const tables = query("select name from sqlite_schema where type='table' order by rowid").map(({name}) => {
  const fks = query("select * from pragma_foreign_key_list('"+name+"')");
  const cols = query("select * from pragma_table_info('"+name+"')").map(col => ({
    name:col.name,type:col.type,key:[col.pk?'PK':'',fks.some(f=>f.from===col.name)?'FK':''].filter(Boolean).join('/'),
  }));
  return {id:name,name,cols};
});
const relations = query('select t.name as src, f."from" as srcCol, f."table" as dst, f."to" as dstCol from sqlite_schema t, pragma_foreign_key_list(t.name) f').map(row=>({
  from:row.src,fromColumn:row.srcCol,to:row.dst,toColumn:row.dstCol,label:row.srcCol+' tham chiếu '+row.dstCol,
}));
await fs.writeFile(out+'/source.json',JSON.stringify({tables,relations},null,2)+'\n');
const browser = await chromium.launch({channel:'chrome'});
const rows=[];
try {
  for (const [width,height] of [[960,540],[360,640]]) for(const dark of [false,true]) {
    const page=await browser.newPage({viewport:{width,height},offline:true});
    await page.setContent('<body style="margin:0"><main id="host" style="width:100vw;height:100vh"></main>');
    await page.addScriptTag({path:'public/vendor/flow-layout.js'});
    const run=async options=>page.evaluate(options=>{
      const h=document.querySelector('main');
      try {
        const ctrl=FlowLayout.erdDiagram(h,options);
        window.drawn=ctrl;
        ctrl.setProgress(1);
        return {texts:[...h.querySelectorAll('svg text')].map(t=>t.textContent)};
      } catch(error){return {error:error.message};}
    },options);
    const empty=await run({});
    const invalid=await run({tables,relations:[{from:'khoa',to:'unknown'}]});
    const wrongCol=await run({tables,relations:[{from:'khoa',fromColumn:'unknown',to:'sinh_vien'}]});
    const {texts}=await run({title:'Lược đồ đăng ký học phần',tables,relations,isDark:dark});
    const missing=tables.flatMap(table=>[table.name,...table.cols.flatMap(col=>[col.name,col.type,...(col.key?[col.key]:[])])]).concat(relations.map(r=>r.label)).filter(s=>!texts.includes(s));
    await page.screenshot({path:out+'/'+phase+'-'+width+'-'+(dark?'dark':'light')+'.png'});
    const positions = await page.evaluate(()=>[0,.5,1,.25,0,1].map(p=>{
      window.drawn.setProgress(p);
      const frame=document.querySelector('main > div');
      const active=[...document.querySelectorAll('[data-erd-table]')].find(g=>g.firstElementChild.getAttribute('stroke-width')==='2');
      return [frame?.scrollTop ?? 0,active?.dataset.erdTable];
    }));
    const endpointErrors=await page.evaluate(({relations})=>{
      const g=[...document.querySelectorAll('[data-erd-edge]')];
      return relations.flatMap((rel,i)=>{
        const connector=g[i]?.querySelector('path');
        if(!connector)return [i];
        const ends=[connector.getPointAtLength(0),connector.getPointAtLength(connector.getTotalLength())];
        return ['from','to'].some((side,j)=>{
          const table=[...document.querySelectorAll('[data-erd-table]')].find(t=>t.dataset.erdTable===rel[side]);
          const row=[...(table?.querySelectorAll('[data-erd-column]')||[])].find(c=>c.dataset.erdColumn===rel[side+'Column']);
          return !row || Math.abs(ends[j].y-Number(row.getAttribute('y'))+4)>0.2;
        })?[i]:[];
      });
    },{relations});
    const markers=[];
    for(const card of ['1:1','1:N','N:1','N:M']){
      await run({tables:tables.slice(0,2),relations:[{from:'khoa',to:'giang_vien',card}]});
      markers.push(await page.evaluate(()=>[...document.querySelectorAll('[data-erd-marker]')].map(g=>g.querySelectorAll('line').length)));
    }
    rows.push({width,height,dark,positions,missing,empty,invalid,wrongCol,endpointErrors,markers});
    await page.close();
  }
} finally {await browser.close();}
await fs.writeFile(out+'/'+phase+'.json',JSON.stringify(rows,null,2)+'\n');
if(phase==='after')for(const r of rows){
  assert.deepEqual(r.positions[0],r.positions[4]); assert.deepEqual(r.positions[2],r.positions[5]);
  assert.deepEqual(r.positions.map(p=>p[1]),['khoa','sinh_vien','dang_ky','giang_vien','khoa','dang_ky']);
  assert.deepEqual(r.missing,[]); assert.deepEqual(r.endpointErrors,[]);
  assert(r.empty.error && r.invalid.error && r.wrongCol.error);
  assert.deepEqual(r.markers,[[1,1],[1,2],[2,1],[2,2]]);
}
