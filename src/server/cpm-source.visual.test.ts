import {expect,it,afterAll} from 'vitest';
import {sourceCpmTable,cpmClaimIssues} from '@/core/cpm-source';
import {closeBrowserH5Verifier,verifyH5InBrowser} from './browser-h5-verifier';
const text='Mã | Công việc | Thời lượng (ngày) | Tiền nhiệm\nA | Nền | 1 | —\nB | Trái | 2 | A\nC | Phải | 2 | A\nD | Thử | 0,5 | A\nM | Giao | 0 | B,C,D';
const table=sourceCpmTable(text)!;
afterAll(closeBrowserH5Verifier);
it('recognizes real branches and rejects invented links, wrong endpoints and invalid source data',()=>{
  expect(table.totalDuration).toBe(3);expect(table.unit).toBe('ngày');
  for(const path of ['A → B → M','A -> C -> M'])expect(cpmClaimIssues('Đường găng: '+path,table)).toEqual([]);
  for(const path of ['A → B → C → M','A → D → M','A → C','M → B → A'])
    expect(cpmClaimIssues('Đường găng: '+path,table)).toHaveLength(1);
  expect(cpmClaimIssues('Ví dụ sai: Đường găng: A → B → C → M',table)).toEqual([]);
  expect(cpmClaimIssues('Thời gian hoàn thành dự án là 2 ngày.',table)).toHaveLength(1);
  expect(cpmClaimIssues('Thời gian hoàn thành dự án là 3 ngày.',table)).toEqual([]);
  expect(sourceCpmTable(text.replace('1 | —','1 |'))?.totalDuration).toBe(3);
  expect(sourceCpmTable(text.replace('1 | —','1 |').replaceAll(' |','\t'))?.totalDuration).toBe(3);
  const distinct=sourceCpmTable(text.replaceAll('B','a'));
  expect(cpmClaimIssues('Đường găng: A → a → M',distinct)).toEqual([]);
  expect(cpmClaimIssues('Đường găng: a → A → M',distinct)).toHaveLength(1);
  expect(sourceCpmTable(text.replace('0 | B,C,D','0 | X'))?.issue).toBeTruthy();
  expect(sourceCpmTable(text.replace('1 | —','1 | M'))?.issue).toBeTruthy();
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('compares mounted tasks with their source, even for two graphs with the same finish date',async()=>{
  const tasks=table.tasks.map(({id,name,dur,deps})=>({id,name,dur,deps}));
  async function run(rows:typeof tasks,unit='ngày'){
    return verifyH5InBrowser({html:'<!doctype html><html><body><main class="h5-stage"><h1>Tiến độ CPM</h1><div id="g" style="width:90%;height:65vh"></div></main><script>const viz=ProjectViz.cpmGantt("#g",'+JSON.stringify({tasks:rows,unit})+');window.__seek=p=>viz.setProgress(p);</script></body></html>',requiredVendorMethod:'ProjectViz.cpmGantt',expectedCpm:table,forceRun:true,checkBothAspectRatios:true});
  }
  const good=await run(tasks);expect(good.skipped).not.toBe(true);
  expect(good.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR')).toEqual([]);
  for(const result of [await run(tasks.map(t=>t.id==='M'?{...t,deps:['B','D']}:t)),await run(tasks.map(t=>t.id==='D'?{...t,dur:1}:t)),await run(tasks,'tuần')])
    expect(result.issues.filter(i=>i.messageVi.includes('bảng CPM')).map(i=>i.viewport)).toEqual(expect.arrayContaining(['16:9','9:16']));
},60000);
