import {expect,it} from 'vitest';
import {citedTimingReference,sourceTimingScene} from '@/core/wave-timing-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const signals = [{name:'CLK',wave:'N...'}, {name:'DATA',wave:'=69.',data:[0,'Chuyển dữ liệu sang khung kế tiếp',false]}, {name:'OUT',wave:'0z1x'}];
const fence=(text:string)=>'```wavejson\n'+text+'\n```';
const source=fence(JSON.stringify({signals}));
const expected=citedTimingReference(source);
const frame=(opts:unknown)=>'<!DOCTYPE html><html><body><main class="h5-stage"><h1>Quan sát cạnh đồng hồ</h1><div id="sim" style="width:85vw;height:54vh"></div></main><script>const w=WaveViz.timing("#sim",'+JSON.stringify(opts)+');window.__seek=p=>w.setProgress(p);</script></body></html>';

it('selects the cited digital recording, including zero and false bus labels',()=>{
  expect(citedTimingReference(source.replace('N...','P...'),source)).toEqual(expected);
  expect(citedTimingReference(source,source+'\n'+source)).toEqual({invalid:true});
  expect(citedTimingReference(source,'Không có bản ghi')).toEqual({invalid:true});
  expect(citedTimingReference(fence('{broken'))).toEqual({invalid:true});
  expect(citedTimingReference('Dẫn nhập giản đồ xung')).toBeUndefined();
  const table='Tín hiệu | Loại | T0 | T1 | T2\nEN | logic | 0 | 1 | Z\nBUS | bus | 0 | 001 | false';
  expect(citedTimingReference(table)).toEqual({lanes:[{name:'EN',period:1,wave:'01z',data:[]},{name:'BUS',period:1,wave:'===',data:['0','001','false']}]});
  expect(citedTimingReference(table.replace('T1','T2'))).toEqual({invalid:true});
  expect(citedTimingReference(table.replace(' | Z',' | '))).toEqual({invalid:true});
});

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks the displayed clock polarity, lane lengths, bit positions and bus values against the source',async()=>{
  try {
    const rescue=sourceTimingScene(expected,'Giản đồ từ nguồn');
    expect(rescue).toBeTruthy();
    const rescueProof=await verifyH5InBrowser({html:rescue!,expectedTiming:expected,requiredVendorMethod:'WaveViz.timing',forceRun:true,checkBothAspectRatios:true});
    expect(rescueProof.ok,JSON.stringify(rescueProof.issues)).toBe(true);
    for(const [opts,ok] of [
      [{signals},true],
      [{signal:[signals[0],{...signals[1],data:['0','Chuyển dữ liệu sang khung kế tiếp','false']},signals[2]]},true],
      [{signals:[{...signals[0],wave:'n...'},...signals.slice(1)]},false],
      [{signals:[{...signals[0],wave:'P...'},...signals.slice(1)]},false],
      [{signals:[signals[0],{...signals[1],data:[1,'Nhận',false]},signals[2]]},false],
      [{signals:[signals[0],signals[1],{...signals[2],wave:'1z0x'}]},false],
      [{signals:[{...signals[0],period:0.5},...signals.slice(1)]},false],
    ] as const){
      const proof=await verifyH5InBrowser({html:frame(opts),requiredVendorMethod:'WaveViz.timing',expectedTiming:expected,forceRun:true,checkBothAspectRatios:true});
      expect(proof.skipped).toBeFalsy();
      expect(proof.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(new Set(proof.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport)), JSON.stringify(proof.issues)).toEqual(new Set(ok?[]:['16:9','9:16']));
    }
  } finally {await closeBrowserH5Verifier();}
},60000);
