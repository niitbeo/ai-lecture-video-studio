import type {Browser, BrowserContext, BrowserContextOptions} from 'playwright-core';

/** Playwright's newContext has no timeout option. Dispose a context if it arrives after expiry. */
export async function openVerifierContext(browser:Browser,options:BrowserContextOptions,timeoutMs=15000):Promise<BrowserContext> {
  let expired=false;
  let timer:ReturnType<typeof setTimeout> | undefined;
  const creation=browser.newContext(options).then(context=>{
    if (expired) void context.close().catch(()=>{});
    return context;
  });
  try {
    return await Promise.race([creation,new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>{expired=true;reject(new Error('Chrome chưa mở được phiên kiểm tra.'));},timeoutMs);
    })]);
  } finally { clearTimeout(timer); }
}

/** Replace a stuck browser without closing another check's active context. */
export class VerifierBrowserLeases {
  private readonly users = new WeakMap<Browser,number>();
  private readonly retired = new WeakSet<Browser>();
  acquire(browser:Browser) { this.users.set(browser,(this.users.get(browser)??0)+1); }
  retire(browser:Browser) { this.retired.add(browser); }
  release(browser:Browser) {
    const remaining=(this.users.get(browser)??1)-1;
    if(remaining>0) { this.users.set(browser,remaining); return; }
    this.users.delete(browser);
    if(this.retired.delete(browser)) void browser.close().catch(()=>{});
  }
}
