import {afterEach,expect,it,vi} from 'vitest';
import {SceneBudget,SceneService,invalidModelMessage,rethrowSceneTransport,transientSceneError} from './scene-budget';
import {PendingReviews,reviewKey,reviewSameFrame} from './pending-review';
import type {GenerateH5Input,GenerateH5Result} from './h5-generator';
import type {StudioProviderSettings} from './studio-settings';
import type {VlmH5AuditResult} from './vlm-h5-auditor';
import {auditH5ScreenshotWithVlm} from './vlm-h5-auditor';
import {callAgyCli} from './agy-cli-bridge';

vi.mock('./agy-cli-bridge',()=>({callAgyCli:vi.fn(),resolveFastAgyModel:()=> 'fixture'}));
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();vi.clearAllMocks();});
const settings={providerId:'antigravity-cli',model:'fixture'} as StudioProviderSettings;
const input={budget:new SceneBudget('p1'),domain:'Điện',projectTitle:'Mạch',beat:{id:'b',narration:'R bằng 9 ôm'}} as GenerateH5Input;
const result={h5Html:'<div>9 Ω</div>',usage:{inputTokens:10},browserAudit:{screenshot169Base64:'should not persist'}} as GenerateH5Result;
const unreadable:VlmH5AuditResult={skipped:true,ok:false,defects:['Không gọi được dịch vụ'],score:0,fixInstructionVi:'',inputTokens:30,outputTokens:2,cachedInputTokens:0,thinkingTokens:0};

it('retries transport but never consumes a new drawing on rejected or unavailable review',()=>{
  expect(transientSceneError('Antigravity CLI (agy) vượt quá thời gian chờ (240s).')).toBe(true);
  expect(transientSceneError('Hình 500 px. Cần 504 px.')).toBe(false);
  expect(transientSceneError('[H5_REVIEW_PENDING] timeout')).toBe(false);
  expect(transientSceneError('Chưa xác minh được hình với lời. timeout')).toBe(false);
  expect(transientSceneError('invalid model selection (HTTP 503)')).toBe(false);
  expect(()=>rethrowSceneTransport(new Error('invalid model selection (secret)'))).toThrow(invalidModelMessage);
  expect(()=>rethrowSceneTransport(new Error('HTTP 503'))).toThrow('HTTP 503');
  expect(()=>rethrowSceneTransport(new Error('Thiếu tiêu đề của hình'))).not.toThrow();
});

it('does not retry an invalid CLI model, does not disclose details, and stops queued siblings',async()=>{
  vi.stubEnv('VITEST','');vi.stubEnv('H5_VLM_AUDIT','always');
  const service=new SceneService();
  const ledger=new SceneBudget('p',service), sibling=new SceneBudget('p',service);
  vi.mocked(callAgyCli).mockRejectedValue(new Error('invalid model selection secret-data'));
  const review=await reviewSameFrame(ledger,()=>auditH5ScreenshotWithVlm({settings,screenshotBase64:'frame',beatTitle:'A',narration:'B'}));
  expect(review).toMatchObject({skipped:true,invalidModel:true,ok:false,defects:[invalidModelMessage]});
  expect(callAgyCli).toHaveBeenCalledTimes(1);
  expect(()=>sibling.take('draw')).toThrow(/H5_MODEL_INVALID/);
  expect(sibling.counts.draw).toBe(0);
  expect(()=>new SceneBudget('p').take('draw')).not.toThrow();
});

it('charges both review calls and keeps the already drawn scene',async()=>{
  vi.useFakeTimers();
  const budget=new SceneBudget('p');
  budget.take('draw');
  const audit=vi.fn().mockResolvedValueOnce(unreadable).mockResolvedValueOnce({...unreadable,skipped:false,ok:true,defects:[],score:9});
  const running=reviewSameFrame(budget,audit);
  await vi.advanceTimersByTimeAsync(1500);
  expect(await running).toMatchObject({ok:true,inputTokens:60,outputTokens:4});
  expect(budget.counts).toEqual({draw:1,review:2});
});

it('honours the inner review budget and treats actual defects as final',async()=>{
  const budget=new SceneBudget('p');
  budget.take('review');
  const read=vi.fn().mockResolvedValue(unreadable);
  expect(await reviewSameFrame(budget,read)).toMatchObject({skipped:true,ok:false});
  expect(read).toHaveBeenCalledTimes(1);
  const rejected=vi.fn().mockResolvedValue({...unreadable,skipped:false,defects:['Sai đơn vị']});
  expect(await reviewSameFrame(new SceneBudget(),rejected)).toMatchObject({ok:false,skipped:false});
  expect(rejected).toHaveBeenCalledTimes(1);
});

it('only resumes the same project, renderer settings, source and script and drops previous screenshots',()=>{
  const key=reviewKey(settings,input);
  expect(key).toBeTruthy();
  const cache=new PendingReviews();
  expect(cache.save(key,result,3200)).toBe(true);
  for(const change of [
    {budget:new SceneBudget('p2')},{fullSourceText:'changed'},{aspectRatio:'9:16' as const},
    {beat:{...input.beat,narration:'R bằng 8 ôm'}},{customInstruction:'chỉnh hình'},
  ])expect(cache.take(reviewKey(settings,{...input,...change}))).toBeUndefined();
  expect(cache.take(reviewKey({...settings,model:'other'},input))).toBeUndefined();
  const retry={...input,budget:new SceneBudget('p1'),beat:{...input.beat,h5TemplateId:'error:pending'}};
  const saved=cache.take(reviewKey(settings,retry));
  expect(saved?.result.browserAudit).toBeUndefined();
  expect(saved?.result.h5Html).toEqual(result.h5Html);
  expect(saved?.minimumMs).toBe(3200);
  expect(cache.take(key)).toBeUndefined();
  expect(reviewKey(settings,{...input,budget:new SceneBudget()})).toBeUndefined();
});

it('bounds resident drafts, refuses oversize drafts and expires old candidates',()=>{
  vi.useFakeTimers();
  const cache=new PendingReviews(1,100);
  expect(cache.save('huge',{...result,h5Html:'x'.repeat(600001)})).toBe(false);
  cache.save('a',result);
  cache.save('b',result);
  expect(cache.take('a')).toBeUndefined();
  vi.advanceTimersByTime(101);
  expect(cache.take('b')).toBeUndefined();
});
