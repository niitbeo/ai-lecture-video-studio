import type {Page} from 'playwright-core';
import type {BohrReference} from '@/core/bohr-source';

export async function renderedBohrMatches(page: Page, ref: BohrReference): Promise<boolean> {
  return page.evaluate(expected => {
    const models = Array.from(document.querySelectorAll<SVGSVGElement>('svg[data-chem-model="bohr"]'));
    return models.some(svg => {
      if (!svg.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})) return false;
      const number = (el: Element, attr: string) => Number(el.getAttribute(attr));
      const symbol = expected.symbol + (expected.charge === 0 ? '' :
        (Math.abs(expected.charge) === 1 ? '' : Math.abs(expected.charge)) + (expected.charge > 0 ? '+' : '−'));
      const core = svg.querySelector('circle');
      if (!core || svg.querySelector('[data-nucleus-label]')?.textContent !== symbol) return false;
      const rings = [...svg.querySelectorAll('circle[stroke-dasharray]')].map(e => number(e,'r'));
      const counts = rings.map(() => 0);
      const dots = [...svg.querySelectorAll('circle')].filter(c => c !== core && !c.hasAttribute('stroke-dasharray'));
      for (const dot of dots) {
        if (!dot.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) || number(dot,'r') <= 0) return false;
        const radius = Math.hypot(number(dot,'cx')-number(core,'cx'), number(dot,'cy')-number(core,'cy'));
        const ring = rings.findIndex(r => Math.abs(r - radius) < .15);
        if (ring < 0) return false;
        counts[ring]++;
      }
      const expectedShells = expected.shells;
      return dots.length === expected.z - expected.charge &&
        (!expectedShells || (counts.length === expectedShells.length && counts.every((v,i)=>v === expectedShells[i])));
    });
  }, ref);
}
