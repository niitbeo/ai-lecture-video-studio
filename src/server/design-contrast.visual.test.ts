import { afterAll, expect, it } from 'vitest';
import { citedContrastPairs, contrastPairs } from '@/core/contrast-source';
import { computeWcagContrast } from '@/core/domain-validators';
import { verifyH5InBrowser, closeBrowserH5Verifier } from './browser-h5-verifier';

const source = 'Chữ #00848a trên nền #fff. Chữ #888, nền #888.';
afterAll(closeBrowserH5Verifier);
it('keeps the unrounded contrast threshold, even for abbreviated HEX and cited subsets', () => {
  const r = computeWcagContrast('#00848a', '#fff');
  expect(r.ratio).toBeCloseTo(4.499195339828941, 12);
  expect(r.passNormalText).toBe(false);
  expect(r.passLargeText).toBe(true);
  expect(() => computeWcagContrast('#fffa', '#fff')).toThrow();
  expect(contrastPairs('Màu thương hiệu #00848a và #fff.')).toEqual([]);
  expect(citedContrastPairs('Chữ #888, nền #888.', source)).toHaveLength(1);
  expect(citedContrastPairs('Chữ #000, nền #fff.', source)).toEqual(contrastPairs(source));
});
it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('compares actual themed specimens, grades and seek-time values to the cited colors', async () => {
  const verify = async (fg: string, change = '') => {
    const html = `<!doctype html><main class="h5-stage"><h1>Tương phản văn bản</h1><div id="sim" style="height:60vh"></div></main><script>const v=DesignViz.wcagContrast('#sim',{pairs:[{fg:'${fg}',bg:'#fff'},{fg:'#888',bg:'#888'}]});window.__seek=p=>{v.setProgress(p);${change}};</script>`;
    const audit = await verifyH5InBrowser({html,themeId:'midnight-tech',expectedContrast:contrastPairs(source),requiredVendorMethod:'DesignViz.wcagContrast',forceRun:true,checkBothAspectRatios:true});
    expect(audit.skipped).not.toBe(true);
    return audit.issues.filter(i => i.code === 'VENDOR_CONTRACT_ERROR' && i.messageVi.includes('WCAG'));
  };
  expect(await verify('#00848a')).toEqual([]);
  for (const wrong of [
    await verify('#11848a'),
    await verify('#00848a', "document.querySelector('[data-wcag-grade]').textContent='ĐẠT AAA';"),
    await verify('#00848a', "if(p===.5)document.querySelector('[data-wcag-ratio]').textContent='7:1';"),
    await verify('#00848a', "document.querySelector('[data-design-pair]').style.background='#eee';")
  ]) expect(wrong.map(i=>i.viewport)).toEqual(expect.arrayContaining(['16:9','9:16']));
}, 45000);
