import { expect, it } from 'vitest';
import { metricChartTable, metricRescueOptions, scopedMetricChart } from '@/core/metric-chart-source';
import { closeBrowserH5Verifier, verifyH5InBrowser } from './browser-h5-verifier';

const source = {
  funnel: 'Stage | Value | Unit\nIn | 4 | kg\nOut | 0 | kg',
  radar: 'Axis | Value | Max | Unit\nA | 2 | 4 | m\nB | 0 | 4 | m\nC | 1 | 4 | m',
  gauge: 'Metric | Value | Min | Max | Unit\nMass | 0,025 | 0 | 0,05 | g',
};

it('derives rescue measurements and scale from a single applicable table', () => {
  for (const [method,table] of Object.entries(source)) {
    const parsed = metricChartTable(table);
    expect(parsed?.method).toBe(method);
    expect(metricRescueOptions('EChartsViz.'+method,parsed)).toBeDefined();
    expect(metricRescueOptions('MetaphorViz.gaugeMeter',parsed)).toBeUndefined();
    expect(metricChartTable(table+'\n\n'+table)).toBeUndefined();
  }
  expect(metricChartTable(source.radar.replace('2 | 4','5 | 4'))).toBeUndefined();
  expect(metricChartTable(source.funnel.replace('4 | kg','4 | g'))).toBeUndefined();
  expect(metricChartTable(source.funnel.replace('4 | kg',' | kg'))).toBeUndefined();
  expect(metricChartTable(source.gauge.replace('0,05','-1'))).toBeUndefined();
  expect(scopedMetricChart(source.funnel.replace('4 | kg','8 | kg'),source.funnel)?.rows[0].value).toBe(4);
  expect(scopedMetricChart(source.radar,source.gauge+'\n\n'+source.radar)).toEqual(metricChartTable(source.radar));
  expect(scopedMetricChart(source.gauge,source.gauge+'\n\n'+source.gauge)?.rows).toEqual([]);
  expect(scopedMetricChart(source.funnel,source.gauge)?.rows).toEqual([]);
  expect(metricRescueOptions('EChartsViz.gauge',metricChartTable(source.gauge))).toMatchObject({value:.025,min:0,max:.05,unit:'g'});
});

it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('checks actual ECharts values, including a missing zero or a changed scale, at both ratios', async () => {
  const cases = [
    ['funnel', {labels:['In','Out'],values:[4,0],unit:'kg'},true],
    ['funnel', {labels:['In','Out'],values:[0,4],unit:'kg'},false],
    ['funnel', {stages:[{name:'In',val:4},{name:'Out',val:0}],unit:'g'},false],
    ['radar', {axes:['A','B','C'],values:[2,0,1],max:4,unit:'m'},true],
    ['radar', {axes:['A','B','C'],values:[2,0,1],max:3,unit:'m'},false],
    ['radar', {axes:['A','B','C'],values:[2,1],unit:'m'},false],
    ['gauge', {value:.025,min:0,max:.05,unit:'g'},true],
    ['gauge', {value:.025,min:0,max:.5,unit:'g'},false],
    ['gauge', {min:0,max:.05,unit:'g'},false],
  ] as const;
  try {
    for (const [method,options,good] of cases) {
      const html = '<!doctype html><html><body><main class="h5-stage"><h1>Đo lường</h1><div class="h5-body"><div id="m" style="height:52vh;width:90vw"></div></div></main><script>try{const v=EChartsViz.'+method+'("#m",'+JSON.stringify(options)+');window.__seek=p=>v.setProgress(p)}catch(e){window.__seek=()=>{}}</script></body></html>';
      const result=await verifyH5InBrowser({html,expectedMetric:metricChartTable(source[method]),requiredVendorMethod:'EChartsViz.'+method,forceRun:true,checkBothAspectRatios:true});
      expect(result.skipped).toBeFalsy();
      const rejected=result.issues.filter(issue=>issue.code==='VENDOR_CONTRACT_ERROR').map(issue=>issue.viewport);
      expect(new Set(rejected),JSON.stringify(result.issues)).toEqual(new Set(good ? [] : ['16:9','9:16']));
      if(good) expect(result.issues.some(issue=>issue.code==='VERIFIER_UNAVAILABLE')).toBe(false);
    }
  } finally {await closeBrowserH5Verifier();}
},60000);
