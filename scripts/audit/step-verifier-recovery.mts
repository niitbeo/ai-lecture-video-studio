import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import type {Browser} from 'playwright-core';
import {closeBrowserH5Verifier,verifyH5InBrowser} from '../../src/server/browser-h5-verifier';
import {citedStepResponse} from '../../src/core/step-response-source';
const dir='docs/full-audit-2026-12-11/subject-plugins-2026-12-12/step-response';
const opts={
  html:'<html><body><main class="h5-stage"><div id="sim" style="width:95vw;height:70vh"></div></main><script>const v=PhysicsViz.pidStepResponse("#sim",{wn:1,zeta:2,tMax:2});window.__seek=p=>v.update(p)</script></body></html>',
  expectedStep:citedStepResponse('G(s)=1/(s²+4s+1), tMax=2 s.'),
  requiredVendorMethod:'PhysicsViz.pidStepResponse',checkBothAspectRatios:true,forceRun:true,
};
try {
  const healthy=await verifyH5InBrowser(opts);assert(healthy.ok && !healthy.skipped);
  const pool=(globalThis as typeof globalThis & {__h5VerifierPool:{browserPromise:Promise<Browser>}}).__h5VerifierPool;
  const first=await pool.browserPromise;
  // Reproduce a connected browser whose newContext never completes, only in this audit process.
  first.newContext=()=>new Promise(()=>{});
  const start=Date.now();const recovered=await verifyH5InBrowser(opts);const elapsed=Date.now()-start;
  assert(recovered.ok && !recovered.skipped,JSON.stringify(recovered.issues));
  assert.notEqual(await pool.browserPromise,first);
  assert(elapsed>=15000 && elapsed<60000);
  await fs.writeFile(dir+'/verifier-recovery.json',JSON.stringify({connectedBrowserWithPendingNewContext:true,
    replacedBrowser:true,elapsedMs:elapsed,reviewedBothAspectRatios:recovered.ok,issues:recovered.issues},null,2));
} finally {await closeBrowserH5Verifier();}
