import {afterAll,expect,it} from 'vitest';
import {oscilloscopeSource,oscilloscopeClaimIssues} from '@/core/oscilloscope-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const text='Cửa sổ thời gian: 500 ms\nKênh | Dạng | Tần số (Hz) | Biên độ (V) | Offset (V) | Pha (độ) | Duty (%)\nU | sin | 4 | 3 | 1 | 90 | —\nP | PWM | 2 | 5 | 0 | 0 | 1';
const expected=oscilloscopeSource(text)!;
afterAll(closeBrowserH5Verifier);
it('reads voltage, frequency and window units and flags incomplete/conflicting signal tables',()=>{
  expect(oscilloscopeClaimIssues('Hệ số lấp đầy là 75%',expected)).toHaveLength(1);
  expect(oscilloscopeClaimIssues('Nếu tăng Duty lên 75%, hãy dự đoán. Duty = 1%',expected)).toEqual([]);
  expect(expected.seconds).toBe(.5);expect(expected.signals[0]).toMatchObject({name:'U',hz:4,amplitude:3,offset:1,degrees:90});
  expect(oscilloscopeSource(text.replace('Biên độ (V)','Biên độ (mV)'))?.signals[0].amplitude).toBe(.003);
  expect(oscilloscopeSource(text.replace('P | PWM','U | PWM'))?.issue).toBeTruthy();
  expect(oscilloscopeSource(text.replace('0 | 1','0 | 101'))?.issue).toBeTruthy();
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('reads actual voltage and duty from SVG paths for both aspect ratios',async()=>{
  const good=[{label:'U',type:'sin',freqHz:4,amp:3,offset:1,phaseDeg:90},{label:'P',type:'pwm',freqHz:2,amp:5,dutyPct:1}];
  async function issues(signals:object[],seconds=.5){
    const options=JSON.stringify({windowSeconds:seconds,unit:'V',channels:signals});
    const result=await verifyH5InBrowser({html:'<!doctype html><html><body><main class="h5-stage"><h1>Máy hiện sóng</h1><div id="sim" style="width:90%;height:65vh"></div></main><script>const v=PhysicsViz.oscilloscope("#sim",'+options+');window.__seek=p=>v.setProgress(p);</script></body></html>',requiredVendorMethod:'PhysicsViz.oscilloscope',expectedScope:expected,forceRun:true,checkBothAspectRatios:true});
    expect(result.skipped).not.toBe(true);
    return result.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR');
  }
  expect(await issues(good)).toEqual([]);
  for(const bad of [await issues([good[0],{...good[1],dutyPct:0}]),await issues([{...good[0],phaseDeg:-90},good[1]]),await issues(good,.25)])
    expect(bad.map(i=>i.viewport)).toEqual(expect.arrayContaining(['16:9','9:16']));
},60000);
