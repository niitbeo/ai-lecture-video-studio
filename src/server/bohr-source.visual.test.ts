import {it,expect} from 'vitest';
import {citedBohrAtom} from '@/core/bohr-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

it('reads the cited species and rejects an ambiguous comparison', () => {
  const oxygen = 'O (Z = 8), số electron từng lớp [2, 6].';
  const sodium = 'Na⁺ (Z=11), số electron từng lớp [2, 8].';
  expect(citedBohrAtom(sodium)).toEqual({symbol:'Na',charge:1,z:11,shells:[2,8]});
  expect(citedBohrAtom(oxygen,sodium)).toEqual(citedBohrAtom(sodium));
  expect(citedBohrAtom(oxygen,oxygen+' '+sodium)).toEqual(citedBohrAtom(oxygen));
  expect(citedBohrAtom(oxygen+' '+sodium)).toBeUndefined();
});

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('compares the nucleus and drawn electrons with the cited atom',async()=>{
  const reference=citedBohrAtom('O (Z = 8), số electron từng lớp [2, 6].');
  try {
    for (const [symbol,removeDot,ok] of [['O',false,true],['Ne',false,false],['O',true,false]] as const) {
      const html='<html><body><main class="h5-stage"><div id="sim" style="width:90vw;height:75vh"></div></main><script>const atom=ChemViz.bohrAtom("#sim",{symbol:"'+symbol+'"});'+
        (removeDot?'document.querySelector("#sim circle:last-of-type").remove();':'')+'window.__seek=p=>atom.setProgress(p);</script></body></html>';
      const result=await verifyH5InBrowser({html,expectedBohr:reference,requiredVendorMethod:'ChemViz.bohrAtom',forceRun:true,checkBothAspectRatios:true});
      expect(result.skipped).toBeFalsy();
      expect(result.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(result.issues.some(i=>i.code==='VENDOR_CONTRACT_ERROR'),JSON.stringify(result.issues)).toBe(!ok);
    }
  } finally {await closeBrowserH5Verifier();}
},30000);
