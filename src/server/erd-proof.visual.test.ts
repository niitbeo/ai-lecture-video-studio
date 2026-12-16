import {expect,it} from 'vitest';
import {citedErdSchema} from '@/core/erd-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const expected=citedErdSchema('CREATE TABLE lop (id INTEGER PRIMARY KEY); CREATE TABLE sv (id INTEGER PRIMARY KEY, lop_id INTEGER REFERENCES lop(id));');
const tables=[{id:'lop',cols:[{name:'id',type:'INTEGER',key:'PK'}]},
  {id:'sv',cols:[{name:'id',type:'INTEGER',key:'PK'},{name:'lop_id',type:'INTEGER',key:'FK'}]}];
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('compares both visible relationship ends and their cardinality with the referenced key',async()=>{
  try{
    for(const [card,toColumn,ok] of [['1:N','lop_id',true],['N:M','lop_id',false],['1:N','id',false]] as const){
      const options={tables,relations:[{from:'lop',fromColumn:'id',to:'sv',toColumn,card}]};
      const html='<html><body><main class="h5-stage"><div id="sim" style="width:90vw;height:60vh"></div></main><script>const v=FlowLayout.erdDiagram("#sim",'+JSON.stringify(options)+');window.__seek=p=>v.setProgress(p)</script></body></html>';
      const result=await verifyH5InBrowser({html,expectedErd:expected,requiredVendorMethod:'FlowLayout.erdDiagram',forceRun:true,checkBothAspectRatios:true});
      expect(result.skipped).toBeFalsy();
      expect(result.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(result.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport).sort()).toEqual(ok?[]:['16:9','9:16']);
    }
  }finally{await closeBrowserH5Verifier();}
},60000);
