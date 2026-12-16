import {expect,it} from 'vitest';
import {citedParcel,unsupportedParcelClaim} from '@/core/parcel-source';
import {buildVendorHeadTags,collectLmsVendorBundle} from '@/core/vendor-registry';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const table='Chỉ tiêu lô đất | Giá trị\nDiện tích lô (m²) | 75\nMật độ tối đa (%) | 80';
it('distinguishes a percentage limit from observed coverage, keeps missing dimensions absent and uses the cited source',()=>{
  expect(citedParcel(table)).toEqual({areaTotal:75,maxDensityPct:80});
  expect(citedParcel('Diện tích lô đất là 75 m². Mật độ tối đa 80%.')).toEqual(citedParcel(table));
  expect(citedParcel('Lô đất 6 × 20 m. Khoảng lùi trước 3 m.')).toMatchObject({lotW:6,lotL:20,frontSetbackM:3});
  expect(citedParcel(table+'\nMật độ xây dựng thực tế (%) | 35')).toEqual({areaTotal:75,maxDensityPct:80,builtPct:35});
  expect(citedParcel(table,'Văn bản khác')).toBeUndefined();
  expect(citedParcel(table+'\nDiện tích lô (m²) | -2')?.error).toBeTruthy();
  expect(unsupportedParcelClaim('Lô đất 5 × 15 m.',citedParcel(table)!)).toBe(true);
  expect(unsupportedParcelClaim('Diện tích xây dựng thực tế là 60 m².',citedParcel(table)!)).toBe(true);
  expect(unsupportedParcelClaim('Diện tích chiếm đất tối đa là 90 m².',citedParcel(table)!)).toBe(true);
  expect(unsupportedParcelClaim('Phần trống tối thiểu là 15 m².',citedParcel(table)!)).toBe(false);
  expect(unsupportedParcelClaim('Phần trống tối thiểu là 18 m².',citedParcel(table)!)).toBe(true);
  expect(unsupportedParcelClaim('Diện tích còn lại là 78 m².',{lotW:6,lotL:20,builtPct:35})).toBe(false);
  expect(unsupportedParcelClaim('Chưa xác định lô đất 5 × 15 m.',citedParcel(table)!)).toBe(false);
  const html='GeoViz.urbanZoning("#sim",{title:"Lô đất",areaTotal:75})';
  expect(buildVendorHeadTags(html,'/vendor')).toContain('interior-viz.js');
  expect(collectLmsVendorBundle([html]).jsFiles).toContain('interior-viz.js');
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('rejects made-up geometry, an actual coverage in place of a cap, wrong bar lengths, or omitted setbacks in the rendered parcel',async()=>{
  try{
    for(const [data,changes,source,valid] of [
      [{areaTotal:75,maxDensityPct:80},'',table,true],
      [{lotW:5,lotL:15,maxDensityPct:80},'',table,false],
      [{areaTotal:75,builtPct:80},'',table,false],
      [{areaTotal:75,maxDensityPct:80},'document.querySelector("[data-parcel-result]").textContent="90 m²";',table,false],
      [{areaTotal:75,maxDensityPct:80},'document.body.append("Diện tích xây dựng tối đa là 90 m².");',table,false],
      [{areaTotal:75,maxDensityPct:80},'document.body.append("Lô đất 5 × 15 m.");',table,false],
      [{areaTotal:75,maxDensityPct:80},'document.querySelector(\'[data-parcel-shape="share"]\').setAttribute("width",13);',table,false],
      [{lotW:6,lotL:20,rearSetbackM:1.5},'','Lô đất 6 × 20 m. Khoảng lùi trước 3 m. Khoảng lùi sau 1,5 m.',false]
    ] as const){
      const html='<html><body><main id="sim" style="height:80vh;width:90vw"></main><script>const model=InteriorViz.lotSetback("#sim",'+JSON.stringify(data)+');window.__seek=p=>model.setProgress(p);'+changes+'</script></body></html>';
      const r=await verifyH5InBrowser({html,expectedParcel:citedParcel(source),requiredVendorMethod:'InteriorViz.lotSetback',checkBothAspectRatios:true,forceRun:true});
      expect(r.skipped).toBeFalsy();expect(r.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(r.issues.some(i=>i.code==='VENDOR_CONTRACT_ERROR'),JSON.stringify({data,changes,source,ref:citedParcel(source),issues:r.issues})).toBe(!valid);
    }
  }finally{await closeBrowserH5Verifier();}
},45000);
