import type {Page} from 'playwright-core';
import type {ReplaySource} from '@/core/code-replay-source';

export async function matchesRenderedReplay(page: Page, source: ReplaySource): Promise<boolean> {
  if (source.kind === 'both') {
    for (const item of source.items) if (!await matchesRenderedReplay(page,item)) return false;
    return true;
  }
  if (source.kind === 'ambiguous') return false;
  return page.evaluate(ref => {
    (window as Window & {__seek?:(progress:number)=>void}).__seek?.(1);
    const selector = ref.kind === 'terminal' ? '[data-av-transcript]' : '[data-av-code]';
    const visible = [...document.querySelectorAll(selector)].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 24 && r.height > 20 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0 &&
        el.checkVisibility({checkVisibilityCSS:true,checkOpacity:true});
    });
    if (visible.length !== 1) return false;
    const region = visible[0];
    if (ref.kind === 'terminal') {
      const entries = [...region.children];
      return entries.length === ref.commands.length && entries.every((el,i) => {
        const record = ref.commands[i];
        const lines = [...el.querySelectorAll('[data-av-output]')].filter(node=>node.checkVisibility()).map(node=>node.textContent);
        const status = el.querySelector('[data-av-result]');
        return el.querySelector('[data-av-command]')?.textContent === record.cmd &&
          JSON.stringify(lines) === JSON.stringify(record.output) &&
          (record.exit === undefined ? !status : status?.checkVisibility() && status.textContent === 'EXIT '+record.exit);
      });
    }
    const lines = [...region.querySelectorAll('[data-av-line]')].map(el=>el.textContent);
    if (JSON.stringify(lines) !== JSON.stringify(ref.lines)) return false;
    if (!ref.variables && !ref.steps) return true;
    const literal = (value:unknown):string => {
      if (Array.isArray(value)) return '[' + value.map(literal).join(', ') + ']';
      if (value && typeof value === 'object') return '{' + Object.entries(value).map(([key,v])=>JSON.stringify(key)+': '+literal(v)).join(', ') + '}';
      if (ref.python && value === null) return 'None';
      if (ref.python && typeof value === 'boolean') return value ? 'True' : 'False';
      return JSON.stringify(value);
    };
    const matchVariables = (expected:Record<string,unknown>) => {
      const variables = [...region.parentElement!.querySelectorAll<HTMLElement>('[data-av-variable]')].filter(el=>el.checkVisibility());
      return variables.length === Object.keys(expected).length && Object.entries(expected).every(([key,v])=>
        variables.some(el=>el.dataset.avVariable === key && el.lastElementChild?.textContent === literal(v)));
    };
    if (ref.variables && !matchVariables(ref.variables)) return false;
    if (!ref.steps) return true;
    let last = -1;
    const seek = (window as Window & {__seek?:(p:number)=>void}).__seek;
    if (!seek) return false;
    const samples = Math.min(900, Math.max(32,ref.steps.length*6));
    for (let i=0; i<=samples; i++) {
      seek(i/samples);
      const index = Number(region.getAttribute('data-av-step'));
      const step = ref.steps[index];
      if (!step || index<last || index>last+1) return false;
      const row = region.children[step.line];
      if (row?.getAttribute('aria-current') !== 'step' || !matchVariables(step.vars)) return false;
      last = index;
    }
    return last === ref.steps.length-1;
  },source);
}
