import {expect,it,vi} from 'vitest';
import type {Browser,BrowserContext} from 'playwright-core';
import {openVerifierContext,VerifierBrowserLeases} from './verifier-context';

it('expires a stalled creation, disposes the late context, and permits a fresh browser',async()=>{
  vi.useFakeTimers();
  try {
    let finish!:(v:BrowserContext)=>void;
    const context={close:vi.fn().mockResolvedValue(undefined)} as unknown as BrowserContext;
    const stale={newContext:()=>new Promise<BrowserContext>(r=>{finish=r;})} as Browser;
    const timeout=expect(openVerifierContext(stale,{},100)).rejects.toThrow('Chrome');
    await vi.advanceTimersByTimeAsync(100);await timeout;
    finish(context);await Promise.resolve();
    expect(context.close).toHaveBeenCalledTimes(1);
    const fresh={newContext:vi.fn().mockResolvedValue(context)} as unknown as Browser;
    expect(await openVerifierContext(fresh,{})).toBe(context);
    expect(vi.getTimerCount()).toBe(0);
  } finally {vi.useRealTimers();}
});
it('lets an in-flight check finish before disposing a retired browser',()=>{
  const b={close:vi.fn().mockResolvedValue(undefined)} as unknown as Browser;
  const leases=new VerifierBrowserLeases();
  leases.acquire(b);leases.acquire(b);leases.retire(b);leases.release(b);
  expect(b.close).not.toHaveBeenCalled();
  leases.release(b);expect(b.close).toHaveBeenCalledTimes(1);
});
