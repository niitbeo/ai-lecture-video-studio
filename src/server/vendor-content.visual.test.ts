import {afterAll,expect,it} from 'vitest';
import {closeBrowserH5Verifier,verifyH5InBrowser} from './browser-h5-verifier';
afterAll(closeBrowserH5Verifier);
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('rejects object stringification actually visible inside a vendor visualization',async()=>{
 const result=await verifyH5InBrowser({html:'<!doctype html><html><body><div class="h5-stage"><h1>Đối chiếu nguồn</h1><div data-vendor-viz="metaphor" style="padding:60px;font-size:30px">[object Object]</div></div><script>window.__seek=function(){};</script></body></html>',forceRun:true,checkBothAspectRatios:true});
 expect(result.skipped).not.toBe(true);
 expect(result.ok).toBe(false);
 for(const viewport of ['16:9','9:16'])expect(result.issues.some(i=>i.viewport===viewport&&i.code==='VENDOR_CONTRACT_ERROR'&&i.messageVi.includes('[object Object]'))).toBe(true);
},30000);
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('distinguishes a static fallback from explicitly requested slider/reset controls',async()=>{
 const html='<!doctype html><html><body><div class="h5-stage"><h1>y = 2x + 1</h1>CONTROLS</div><script>window.__seek=function(){};</script></body></html>';
 const missing=await verifyH5InBrowser({html:html.replace('CONTROLS','<p>Đặt lại x về 0</p>'),forceRun:true,requireInteractiveControls:true,checkBothAspectRatios:true});
 expect(missing.issues.filter(i=>i.code==='INTERACTION_MISSING').map(i=>i.viewport)).toEqual(expect.arrayContaining(['16:9','9:16']));
 const present=await verifyH5InBrowser({html:html.replace('CONTROLS','<input type="range" min="-2" max="3"><button>Đặt lại</button>'),forceRun:true,requireInteractiveControls:true,checkBothAspectRatios:true});
 expect(present.issues.filter(i=>i.code==='INTERACTION_MISSING')).toEqual([]);
 // Presence is necessary, not sufficient: live interaction oracle tests the math separately.
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('compares a named icon slot with the glyph actually mounted',async()=>{
  for(const key of ['briefcase','hotel']) {
    const html=`<!doctype html><html><body><main class="h5-stage"><h1>Khách sạn</h1><span id="icon-hotel"></span></main><script>DomainIcons.mount("#icon-hotel","${key}");window.__seek=function(){};</script></body></html>`;
    const result=await verifyH5InBrowser({html,forceRun:true,checkBothAspectRatios:true});
    expect(result.skipped).not.toBe(true);
    const errors=result.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR' && i.messageVi.includes('hotel'));
    if(key==='hotel') expect(errors).toHaveLength(0);
    else expect(errors.map(i=>i.viewport)).toEqual(expect.arrayContaining(['16:9','9:16']));
  }
},30000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('rejects absent, truncated or unrecognized circuit components even when scene code catches a failure',async()=>{
  for(const components of [[],Array(7).fill({type:'R'}),[{type:'missing-symbol'}],[{type:'V',label:'6 V'},{type:'R',label:'3 Ω'}]]){
    const html='<html><body><main id="sim"></main><script>try{PhysicsViz.circuit("#sim",'+JSON.stringify({components})+')}catch(e){}window.__seek=()=>{}</script></body></html>';
    const report=await verifyH5InBrowser({html,requiredVendorMethod:'PhysicsViz.circuit',forceRun:true});
    expect(report.skipped).toBeFalsy();
    expect(report.issues.some(i=>i.code==='VENDOR_CONTRACT_ERROR' && i.messageVi.includes('PhysicsViz.circuit'))).toBe(components.length!==2);
  }
},30000);
