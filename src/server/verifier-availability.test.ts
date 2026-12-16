import {it,expect,vi} from 'vitest';
vi.mock('playwright-core',()=>({chromium:{launch:vi.fn(async()=>{throw new Error('simulated crash');})}}));
import {verifyH5InBrowser} from './browser-h5-verifier';
it('reports unavailable instead of passing when Chrome cannot launch',async()=>{
 const res=await verifyH5InBrowser({html:'<html><body>Test</body></html>',forceRun:true});
 expect(res.ok).toBe(false);expect(res.skipped).toBe(true);expect(res.issues[0].code).toBe('VERIFIER_UNAVAILABLE');
});
