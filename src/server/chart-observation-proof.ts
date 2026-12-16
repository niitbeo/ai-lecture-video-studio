import type {Page} from 'playwright-core';
import type {ChartObservations} from '@/core/chart-observations';

interface MeasurementChart {
  canvas: HTMLCanvasElement;
  config: {type: string};
  options: {indexAxis?: string};
  data: {labels: string[]; datasets: unknown[]};
  getDatasetMeta(index: number): {
    vScale: {axis: string; options: {title?: {display?: boolean; text?: string}}};
    controller: {getParsed(index: number): Record<string, number | null>};
  };
  isDatasetVisible(index: number): boolean;
}

export async function renderedChartMatches(page: Page, table: ChartObservations): Promise<boolean> {
  return page.evaluate(expected => {
    const env = window as typeof window & {Chart?: {instances: Record<string, MeasurementChart>}; __seek?: (p:number)=>void};
    env.__seek?.(1);
    if (!expected.labels.length) return false;
    const charts = Object.values(env.Chart?.instances || {}).filter(c => {
      const rect = c.canvas.getBoundingClientRect();
      return ['bar','line'].includes(c.config.type) && rect.width > 20 && rect.height > 20 &&
        rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth &&
        c.canvas.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
    });
    return charts.some(c => {
      if (c.data.labels.length !== expected.labels.length || c.data.datasets.length !== 1 || !c.isDatasetVisible(0)) return false;
      const meta = c.getDatasetMeta(0);
      const title = meta.vScale.options.title;
      if (expected.unit && (!title?.display || title.text !== expected.unit)) return false;
      return c.data.labels.every((label, i) => {
        const index = c.config.type === 'line' ? i : expected.labels.indexOf(label);
        if (index < 0 || label !== expected.labels[index] || c.data.labels.indexOf(label) !== i) return false;
        return meta.controller.getParsed(i)?.[meta.vScale.axis] === expected.values[index];
      });
    });
  }, table);
}
