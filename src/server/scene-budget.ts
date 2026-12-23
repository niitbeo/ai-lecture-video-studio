// A configuration failure applies to every worker of this request using the
// same settings. Never cache it across requests or include provider output.
export const invalidModelMessage='[H5_MODEL_INVALID] Dịch vụ từ chối mô hình được chọn. Kiểm tra mô hình trước khi thử lại.';
export function invalidSceneModel(error:unknown){
  const message=error instanceof Error?error.message:String(error);
  return /\[H5_MODEL_INVALID\]|invalid model selection|unknown model(?: id)?\b|model (?:is )?not found|unsupported model\b/i.test(message);
}
export class SceneService {
  private invalid=false;
  report(error:unknown){
    if(invalidSceneModel(error))this.invalid=true;
  }
  check(){
    if(this.invalid)throw Error(invalidModelMessage);
  }
}

// One ledger per target, including transport retries and post-batch layout repairs.
// Callers create a new ledger only for a new user action.
export class SceneBudget {
  constructor(readonly projectId?:string,readonly service=new SceneService()){}
  localIssue?:string;
  readonly counts={draw:0,review:0};
  readonly drafts=new Set<string>();
  readonly approved=new Set<string>();
  private readonly failures=new Map<string,string>();
  take(stage:'draw'|'review'){
    this.service.check();
    // A third draft could never receive a new verdict after both reviews.
    if(stage==='draw' && this.counts.review>=2)throw Error('Đã hết hai lượt đối chiếu ảnh. '+([...this.failures.values()].at(-1)??''));
    if(this.counts[stage]>=2)throw Error('Đã hết hai lượt '+(stage==='draw'?'dựng hình':'đối chiếu ảnh')+' của cảnh. '+([...this.failures.values()].at(-1)??''));
    this.counts[stage]++;
    if(process.env.LECTURE_MODEL_TRACE==='1')console.info('[scene-call]',stage,this.counts[stage]);
  }
  reject(html:string,why:string){
    this.failures.set(html,why);
  }
  previousFailure(html:string){return this.failures.get(html)}
}

export function transientSceneError(message:string){
  // Review retries reuse the same frame inside the generator. Restarting the
  // generator here would spend a drawing turn on an availability problem.
  if(invalidSceneModel(message)||/\[H5_REVIEW_PENDING\]|Chưa xác minh được hình với lời|Đã hết hai lượt/i.test(message))return false;
  return /(?:^|HTTP\/?[\d.]*\s+|status(?: code)?[ :=]+)(?:429|500|502|503|504)\b|rate.?limit|overloaded|resource.?exhausted|econnreset|etimedout|fetch failed|socket hang up|vượt quá thời gian chờ|timed out|\btimeout\b/i.test(message);
}

/** Content repair may switch renderers. A provider outage must not. */
export function rethrowSceneTransport(error:unknown){
  if(invalidSceneModel(error))throw Error(invalidModelMessage);
  if(transientSceneError(error instanceof Error?error.message:String(error)))throw error;
}
