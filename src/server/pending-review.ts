import {createHash} from 'node:crypto';
import type {GenerateH5Input,GenerateH5Result} from './h5-generator';
import type {StudioProviderSettings} from './studio-settings';
import {SceneBudget,invalidModelMessage} from './scene-budget';
import type {VlmH5AuditResult} from './vlm-h5-auditor';

// Only unverified drafts. No credentials, screenshots or passing verdicts.
// One worker can consume a draft once. Any render/lesson change forces a miss.
export function reviewKey(settings:StudioProviderSettings,input:GenerateH5Input) {
  const {budget,...render}=input;
  if(!budget?.projectId)return;
  const key=JSON.stringify([budget.projectId,settings.providerId,settings.model,settings.baseUrl,render],
    (name,v)=>name==='h5TemplateId'&&typeof v==='string'&&v.startsWith('error:')?undefined:v);
  return createHash('sha256').update(key).digest('hex');
}

type Candidate={result:GenerateH5Result; minimumMs?:number};
export class PendingReviews {
  private entries=new Map<string,{until:number,draft:Candidate}>();
  constructor(private capacity=24,private ttlMs=30*60*1000){}
  save(key:string|undefined,result:GenerateH5Result,minimumMs?:number){
    if(!key || !result.h5Html || result.h5Html.length>600_000 || this.capacity<=0)return false;
    const {browserAudit:_,...draft}=result;
    this.entries.delete(key);
    if(this.entries.size>=this.capacity)this.entries.delete(this.entries.keys().next().value!);
    this.entries.set(key,{until:Date.now()+this.ttlMs,draft:structuredClone({result:draft,minimumMs})});
    return true;
  }
  take(key?:string){
    if(!key)return;
    const entry=this.entries.get(key);
    this.entries.delete(key);
    if(entry && entry.until>Date.now())return entry.draft;
  }
}
export const pendingReviews=new PendingReviews();

// Snapshot and narration are captured by the caller. A negative verdict is
// terminal. Missing or malformed responses may consume one remaining review.
export async function reviewSameFrame(budget:SceneBudget,read:()=>Promise<VlmH5AuditResult>){
  const spent={inputTokens:0,outputTokens:0,cachedInputTokens:0,thinkingTokens:0};
  for(;;){
    budget.take('review');
    const verdict=await read();
    for(const field of Object.keys(spent) as (keyof typeof spent)[])spent[field]+=verdict[field];
    if(verdict.invalidModel)budget.service.report(invalidModelMessage);
    if(!verdict.skipped || verdict.invalidModel || budget.counts.review>=2)return {...verdict,...spent};
    await new Promise(resolve=>setTimeout(resolve,1500));
  }
}
