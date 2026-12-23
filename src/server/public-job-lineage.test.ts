import {beforeEach,expect,it,vi} from 'vitest';
import {createStarterReelProject,type LectureVideoProject} from '@/core/video-dsl';
import {bindRenderedLesson} from './lesson-lineage';
import {enqueueGenerateLectureJob,executePublicTask,getPublicApiJob} from './public-job-runner';

const data=vi.hoisted(()=>({
  jobs:new Map<string,unknown>(),projects:new Map<string,LectureVideoProject>(),draw:vi.fn(),story:vi.fn(),
}));
vi.mock('./cloud-storage',()=>({
  readJsonStorage:async(_:string,k:string)=>data.jobs.get(k)??null,
  writeJsonStorage:async(_:string,k:string,v:unknown)=>data.jobs.set(k,structuredClone(v))
}));
vi.mock('./postgres-db',()=>({hasPostgresConfigured:()=>false}));
vi.mock('./durable-tasks',()=>({enqueueDurableTask:vi.fn(),startDurableTaskWorker:vi.fn()}));
vi.mock('./studio-settings',()=>({readStudioSettings:async()=>({providerId:'gemini'}),hasConfiguredLiveAiProvider:()=>true}));
vi.mock('./llm-storyboard-engine',()=>({generateStoryboardWithSettings:data.story}));
vi.mock('./h5-generator',()=>({generateH5SceneWithSettings:data.draw}));
vi.mock('./concurrency-queue',()=>({aiGenerationQueue:{enqueue:(f:()=>unknown)=>f()}}));
vi.mock('./bullmq-runtime',()=>({MP4_EXPORTS_DIR:'/unused'}));
vi.mock('./playwright-mp4-renderer',()=>({renderProjectWithPlaywrightMp4:vi.fn()}));
vi.mock('./tts-ffmpeg',()=>({synthesizeBeatSpeech:vi.fn()}));
vi.mock('./visual-asset-resolver',()=>({resolvePhotoWaterfall:vi.fn()}));
vi.mock('./project-repository',()=>({
  listProjectsSummary:async()=>({projects:[]}),
  getProjectById:async(id:string)=>data.projects.get(id),
  createProject:async(p:Partial<LectureVideoProject>,id:string)=>{
    const saved={...createStarterReelProject(),...p,id};
    data.projects.set(id,saved);
    return saved;
  },
  updateProjectFromSnapshot:async(project:LectureVideoProject,patch:Partial<LectureVideoProject>)=>{
    const saved={...project,...structuredClone(patch)};
    data.projects.set(saved.id,saved);
    return saved;
  }
}));

const input={apiKeyId:null,baseUrl:'http://localhost:3100',prompt:'Tính tổng hai số',autoTts:false};
const beat={...createStarterReelProject().beats[0],id:'b',visualMode:'h5-scene' as const,title:'Cộng',narration:'Hai cộng ba bằng năm.',h5Html:undefined};
const storyboard={title:'Cộng',beats:[beat],usage:{},groundingMode:'open-knowledge'};
const output={h5Html:'<h1>5</h1>',usage:{},usedFallback:false};
beforeEach(()=>{
  data.jobs.clear();data.projects.clear();
  data.draw.mockReset().mockResolvedValue(output);
  data.story.mockReset().mockResolvedValue(storyboard);
});
async function execute(prompt=input.prompt,checkpoint:Record<string,unknown>={}){
  const req={...input,prompt};
  const initial=await enqueueGenerateLectureJob(req);
  const ctx={checkpoint,saveCheckpoint:async(next:Record<string,unknown>)=>{ctx.checkpoint=structuredClone(next)}};
  await executePublicTask({kind:'generate',input:req,initial},ctx);
  return {job:await getPublicApiJob(initial.id),checkpoint:ctx.checkpoint};
}
it('shares one transport circuit across scene budgets and routes ordinary lectures to the opening renderer',async()=>{
  data.story.mockResolvedValue({...storyboard,beats:[beat,{...beat,id:'other'}]});
  const {checkpoint}=await execute();
  const [first,second]=data.draw.mock.calls.map(c=>c[1]);
  expect(first).toMatchObject({h5Mode:'opening-intro',disableInteractiveControls:true});
  expect(second).toMatchObject({h5Mode:'standard',disableInteractiveControls:true});
  expect(first.budget.service).toBe(second.budget.service);
  expect(first.budget).not.toBe(second.budget);
  expect(checkpoint.storyKey).toBeTruthy();
  expect((checkpoint.h5 as any).b.inputKey).toBeTruthy();
});
it('keeps controls explicitly requested for a simulation',async()=>{
  await execute('Mô phỏng tương tác có thanh trượt');
  expect(data.draw.mock.calls[0][1].disableInteractiveControls).toBe(false);
});
it('does not reuse a checkpoint from a different prompt or project',async()=>{
  const {checkpoint}=await execute();
  const {job}=await execute('Đề khác',checkpoint);
  expect(job).toMatchObject({status:'failed',errorMessage:expect.stringContaining('học liệu')});
  expect(data.story).toHaveBeenCalledTimes(1);
  expect(data.draw).toHaveBeenCalledTimes(1);
});
it('does not reuse a drawing with a stale narration fingerprint or wrong cache identity',async()=>{
  const stale=bindRenderedLesson(output.h5Html,{...beat,narration:'Sai lời'},input.prompt);
  for(const saved of [{...output,h5Html:stale},{...output,inputKey:'wrong'}]){
    const {job}=await execute(input.prompt,{storyboard,h5:{b:saved}});
    expect(job?.status).toBe('completed');
  }
  expect(data.story).not.toHaveBeenCalled();
  expect(data.draw).toHaveBeenCalledTimes(2);
});
