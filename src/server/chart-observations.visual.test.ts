import {expect, it} from 'vitest';
import {chartObservations, citedChartObservations} from '@/core/chart-observations';
import {compileSceneDslToH5, parseAndValidateSceneDsl} from '@/core/scene-dsl-compiler';
import {verifyH5InBrowser, closeBrowserH5Verifier} from './browser-h5-verifier';

const table = 'Mốc đo | Số đo | Đơn vị\nA | -0,025 | mV\nB | chưa đo | mV\nC | 0 | mV\nD | 2,75 | mV';
const data = [-.025, null, 0, 2.75];
const spec = {template:'chart-line',title:'Quan sát tín hiệu',chartTitle:'Sai lệch cảm biến',labels:['A','B','C','D'],unit:'mV',datasets:[{label:'Sai lệch',data}]};
it('preserves observed zero, sign and gaps through the DSL parser and compiler',()=>{
  const parsed=parseAndValidateSceneDsl(JSON.stringify({...spec,datasets:[{data:['-0.025',null,'0','2.75']}]}));
  expect(parsed.ok).toBe(true);
  if(parsed.ok) expect(compileSceneDslToH5(parsed.spec)).toContain('[-0.025,null,0,2.75]');
  for(const invalid of [[1,'error',0,1],[true,null,0,1],[1,2]]) {
    expect(parseAndValidateSceneDsl(JSON.stringify({...spec,datasets:[{data:invalid}]})).ok).toBe(false);
  }
  expect(parseAndValidateSceneDsl(JSON.stringify({...spec,template:'chart-donut',values:data})).ok).toBe(false);
  expect(chartObservations(table)?.values).toEqual(data);
  expect(citedChartObservations(table.replace('chưa đo','0'),table)?.values).toEqual(data);
  expect(citedChartObservations(table,table.replace('A |','E |'))?.values).toEqual([]);
  expect(chartObservations(table.replace('2,75 | mV','2,75 | V'))).toBeUndefined();
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('compares rendered chart measurements against the source in both orientations',async()=>{
  try{
    for(const [template,values,unit,good] of [
      ['chart-line',data,'mV',true],['chart-bar',data,'mV',true],
      ['chart-line',[-.025,0,null,2.75],'mV',false],['chart-bar',data,'V',false],
    ] as const){
      const parsed=parseAndValidateSceneDsl(JSON.stringify({...spec,template,unit,datasets:[{label:'Sai lệch',data:values}]}));
      if(!parsed.ok)throw Error(parsed.error);
      const result=await verifyH5InBrowser({html:compileSceneDslToH5(parsed.spec),expectedObservations:chartObservations(table),forceRun:true,checkBothAspectRatios:true});
      expect(result.skipped).toBeFalsy();
      expect(result.issues.filter(i=>i.code==='VERIFIER_UNAVAILABLE')).toEqual([]);
      expect(new Set(result.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport)),JSON.stringify(result.issues)).toEqual(new Set(good?[]:['16:9','9:16']));
    }
  } finally {await closeBrowserH5Verifier()}
},60000);
