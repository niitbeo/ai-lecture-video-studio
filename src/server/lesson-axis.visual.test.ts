import { test, expect } from 'vitest';
import { chromium } from 'playwright-core';

test.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('preserves x-axis categories for offline line and bar charts', async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ offline: true });
    await page.setContent('<div id="plot" style="width:660px;height:340px"></div>');
    for (const name of ['echarts.min.js', 'echarts-viz.js']) {
      await page.addScriptTag({ path: 'public/vendor/' + name });
    }
    for (const kind of ['line', 'bar']) {
      const labels = ['0', '10', '20', '30 (HV)', '36', '45'];
      for (const inputs of [{ xAxis: labels }, { xAxis: {data: labels} }, { labels, xAxis: ['X'] }]) {
        const actual = await page.evaluate(({ kind, inputs }) => {
          const api = (window as unknown as { EChartsViz: Record<string, (target:string, opts:object) => {
            setProgress(p:number):void; chart:{getOption():{xAxis:{data:string[]}[]}}; destroy():void;
          }> }).EChartsViz;
          const view = api[kind]('#plot', { ...inputs, series: [{ name: 'TR', data: [0,800,1600,2400,2880,3600] }] });
          view.setProgress(1);
          const ticks = view.chart.getOption().xAxis[0].data;
          view.destroy();
          return ticks;
        }, { kind, inputs });
        expect(actual).toEqual(labels);
      }
    }
  } finally {
    await browser.close();
  }
}, 20000);
