import {it,expect} from 'vitest';
import {auditTeachingOutput} from '@/core/teaching-design';
import {citedRouteTable,usesGeographicRoute} from '@/core/geo-route-source';
import {compileSceneDslToH5,parseAndValidateSceneDsl} from '@/core/scene-dsl-compiler';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const source='Điểm dừng | Vĩ độ | Kinh độ\nA | 0 | 10\nB | 30,5 | 40';
const stops=citedRouteTable(source)!.stops;
it('carries every cited stop through the route DSL and refuses a partial GPS pair',()=>{
  expect(usesGeographicRoute('Bản đồ hành trình', '<p>Osaka</p>')).toBe(true);
  expect(usesGeographicRoute('Đọc bảng tọa độ', '<p>Osaka</p>')).toBe(false);
  const places=Array.from({length:8},(_,i)=>({id:'stop'+i,label:'Trạm '+i,lat:i,lon:15+i}));
  const spec={template:'geo-route',region:'world',title:'Tám trạm quan sát',stops:places};
  const parsed=parseAndValidateSceneDsl(JSON.stringify(spec));
  expect(parsed.ok).toBe(true);
  if(parsed.ok){
    const html=compileSceneDslToH5(parsed.spec);
    expect(html).toContain('"lat":7,"lon":22');
    expect(html).toContain('8. Trạm 7');
    expect(auditTeachingOutput(html,{id:'route',visualMode:'h5-scene',title:'Bản đồ hành trình qua Thái Bình Dương',narration:'Lần theo từng điểm trên tuyến.',sourceExcerpt:source}).ok).toBe(true);
  }
  expect(parseAndValidateSceneDsl(JSON.stringify({...spec,stops:[...places,{label:'Thiếu',lat:1}]})).ok).toBe(false);
  expect(citedRouteTable(source+'\nC | | 50')?.error).toBeTruthy();
});

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks the order and projected GPS pins against a cited route table',async()=>{
  try {
    for(const [route,ok] of [[stops,true],[[...stops].reverse(),false],[[stops[0],{...stops[1],lon:44}],false]] as const){
      const html='<html><body><main class="h5-stage"><div id="sim" style="width:90vw;height:72vh"></div></main><script>const m=GeoViz.mount("#sim",{region:"world",stops:'+JSON.stringify(route)+'});window.__seek=p=>m.setProgress(p);</script></body></html>';
      const audit=await verifyH5InBrowser({html,expectedRoute:citedRouteTable(source),requiredVendorMethod:'GeoViz.mount',forceRun:true,checkBothAspectRatios:true});
      expect(audit.skipped).toBeFalsy();
      expect(audit.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(audit.issues.some(i=>i.code==='VENDOR_CONTRACT_ERROR'),JSON.stringify(audit.issues)).toBe(!ok);
    }
  } finally {await closeBrowserH5Verifier();}
},30000);
