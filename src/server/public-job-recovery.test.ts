import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStarterReelProject, type LectureVideoProject, type TokenUsageRecord } from '@/core/video-dsl';
import type { TaskContext } from './durable-tasks';
const state=vi.hoisted(()=>({storage:new Map<string,unknown>(),projects:new Map<string,any>(),updates:[] as any[],storyboard:vi.fn(),h5:vi.fn(),tasks:vi.fn()}));
vi.mock('@/server/cloud-storage',()=>({readJsonStorage:async(_:string,key:string)=>state.storage.get(key)??null,writeJsonStorage:async(_:string,key:string,v:unknown)=>{state.storage.set(key,structuredClone(v));}}));
vi.mock('@/server/postgres-db',()=>({hasPostgresConfigured:()=>false}));
vi.mock('@/server/durable-tasks',()=>({enqueueDurableTask:state.tasks,startDurableTaskWorker:vi.fn()}));
vi.mock('@/server/studio-settings',()=>({readStudioSettings:async()=>({providerId:'gemini'}),hasConfiguredLiveAiProvider:()=>true}));
vi.mock('@/server/llm-storyboard-engine',()=>({generateStoryboardWithSettings:state.storyboard}));
vi.mock('@/server/h5-generator',()=>({generateH5SceneWithSettings:state.h5}));
vi.mock('@/server/concurrency-queue',()=>({aiGenerationQueue:{enqueue:(f:()=>unknown)=>f()}}));
vi.mock('@/server/bullmq-runtime',()=>({MP4_EXPORTS_DIR:'/unused'}));
vi.mock('@/server/playwright-mp4-renderer',()=>({renderProjectWithPlaywrightMp4:vi.fn()}));
vi.mock('@/server/tts-ffmpeg',()=>({synthesizeBeatSpeech:vi.fn()}));
vi.mock('@/server/visual-asset-resolver',()=>({resolvePhotoWaterfall:vi.fn()}));
vi.mock('@/server/project-repository',()=>({
  getProjectById:async(id:string)=>state.projects.get(id)??null,
  listProjectsSummary:async()=>({projects:[]}),
  createProject:async(p:Partial<LectureVideoProject>,id:string)=>{const result={...createStarterReelProject(),...p,id};state.projects.set(id,result);return result;},
  updateProjectFromSnapshot:async(base:LectureVideoProject,patch:Partial<LectureVideoProject>,usage?:TokenUsageRecord)=>{
    const id=base.id;
    state.updates.push({id,patch:structuredClone(patch),usage});
    const next={...state.projects.get(id),...structuredClone(patch)};state.projects.set(id,next);return next;
  },
}));
import { enqueueExportMp4Job, enqueueGenerateLectureJob, executePublicTask, getPublicApiJob } from './public-job-runner';
const usage:TokenUsageRecord={provider:'fake',model:'test',inputTokens:10,outputTokens:20,totalTokens:30,costUsd:0.01,costVnd:250,createdAt:'2026-12-11T00:00:00Z'};
const report={mode:'strict-source' as const,overallScore:100,groundedBeats:1,reviewBeats:0,totalCheckedBeats:1,sourceSummaryVi:'Nguồn kiểm thử',beats:[]};
function context(checkpoint:Record<string,unknown>={}):TaskContext {const ctx={checkpoint,saveCheckpoint:async(value:Record<string,unknown>)=>{ctx.checkpoint=structuredClone(value);}};return ctx;}
function storyboard(){const beat={...createStarterReelProject().beats[0],id:'beat1',visualMode:'h5-scene' as const,h5Html:undefined,sourceExcerpt:'Nguồn kiểm thử'};return {title:'Bài thử',beats:[beat],usage,groundingMode:'strict-source',groundingReport:report};}
beforeEach(()=>{state.storage.clear();state.projects.clear();state.updates=[];vi.clearAllMocks();state.storyboard.mockResolvedValue(storyboard());state.h5.mockResolvedValue({h5Html:'<h1>H5 test</h1>',usage,usedFallback:false});});
describe('Public generation persistence contract',()=>{
  it.each([4,undefined])('fails an MP4 job that cannot prove the requested revision (%s)',async(revision)=>{
    const project={...createStarterReelProject(),revision:5};
    state.projects.set(project.id,project);
    const input={projectId:project.id,revision:4,baseUrl:'http://localhost:3100',apiKeyId:null};
    const initial=await enqueueExportMp4Job(input);
    expect(state.tasks.mock.calls[0][1].input.revision).toBe(4);
    await executePublicTask({kind:'mp4',input:{...input,revision},initial},context());
    expect(await getPublicApiJob(initial.id)).toMatchObject({status:'failed',errorMessage:expect.stringContaining('Phiên bản yêu cầu xuất MP4')});
  });
  it.each([true,false])('repairs same-wave duplicate before checkpoint; repair succeeds=%s',async(repaired)=>{
    const sb=storyboard();sb.beats=[{...sb.beats[0],title:'Ví dụ A'},{...sb.beats[0],id:'beat2',title:'Ví dụ B'}];
    state.storyboard.mockResolvedValue(sb);
    const copied='<svg><rect x="10" y="100" width="150" height="80"/><path d="M160 140H230"/><rect x="230" y="100" width="150" height="80"/><path d="M380 140H450"/><rect x="450" y="100" width="140" height="80"/></svg>';
    const distinct='<svg>'+Array.from({length:5},(_,i)=>`<circle cx="${30+i*60}" cy="50" r="20"/>`).join('')+'</svg>';
    state.h5.mockResolvedValueOnce({h5Html:copied,usage}).mockResolvedValueOnce({h5Html:copied,usage}).mockResolvedValueOnce({h5Html:repaired?distinct:copied,usage});
    const input={apiKeyId:null,baseUrl:'http://localhost:3100',prompt:'Bài kiểm tra bản lặp',autoTts:false};
    const initial=await enqueueGenerateLectureJob(input);const ctx=context();
    await executePublicTask({kind:'generate',input,initial},ctx);
    expect(state.h5).toHaveBeenCalledTimes(3);
    const cached=ctx.checkpoint.h5 as Record<string,{h5Html:string}>;
    expect(cached.beat1.h5Html).toBe(copied);
    if(repaired)expect(cached.beat2.h5Html).toBe(distinct);
    else {expect(cached.beat2).toBeUndefined();expect(state.projects.get(`proj_${initial.id}`).beats[1].h5TemplateId).toMatch(/^error:/);}
    const events=state.updates.filter(x=>x.usage).map(x=>x.usage.eventId);
    expect(events).toContain(`${initial.id}:h5:beat2:repeat`);
    expect(events).toContain(`${initial.id}:h5:beat2${repaired?'':':repeat-rejected'}`);
    expect(events.filter(e=>e.includes(':h5:'))).toHaveLength(3);
  });
  it('propagates grounding, persists each H5 result and records stable usage events',async()=>{
    const input={apiKeyId:null,baseUrl:'http://localhost:3100',prompt:'Bài kiểm thử',autoTts:false};
    const initial=await enqueueGenerateLectureJob(input);const ctx=context();
    await executePublicTask({kind:'generate',input,initial},ctx);
    expect((await getPublicApiJob(initial.id))?.status).toBe('completed');
    expect(state.h5.mock.calls[0][1]).toMatchObject({groundingMode:'strict-source',sourceExcerpt:'Nguồn kiểm thử'});
    expect(state.projects.get(`proj_${initial.id}`)).toMatchObject({groundingMode:'strict-source',groundingReport:report});
    expect(state.updates.filter(x=>x.usage).map(x=>x.usage.eventId)).toEqual([`${initial.id}:storyboard`,`${initial.id}:h5:beat1`]);
    expect((ctx.checkpoint.h5 as any).beat1.h5Html).toContain('H5 test');
    expect(state.updates.some(x=>x.patch.beats?.[0]?.h5Html && x.usage?.eventId.endsWith(':h5:beat1'))).toBe(true);
  });
  it('replays a persisted H5 checkpoint without calling either AI provider again',async()=>{
    const input={apiKeyId:null,baseUrl:'http://localhost:3100',prompt:'Bài tiếp tục',autoTts:false};
    const initial=await enqueueGenerateLectureJob(input);
    const ctx=context({storyboard:storyboard(),h5:{beat1:{h5Html:'<h1>Saved before crash</h1>',usage,usedFallback:false}}});
    await executePublicTask({kind:'generate',input,initial},ctx);
    expect(state.storyboard).not.toHaveBeenCalled();expect(state.h5).not.toHaveBeenCalled();
    expect((await getPublicApiJob(initial.id))?.status).toBe('completed');
    expect(state.projects.get(`proj_${initial.id}`).beats[0].h5Html).toContain('Saved before crash');
  });
  it('retries a failed webhook with a stable event ID and stops after delivery',async()=>{
    const input={apiKeyId:null,baseUrl:'http://localhost:3100',prompt:'Bài webhook',autoH5:false,autoTts:false,webhookUrl:'https://hooks.example.com/done'};
    const initial=await enqueueGenerateLectureJob(input);await executePublicTask({kind:'generate',input,initial},context());
    const fetcher=vi.fn().mockResolvedValueOnce(new Response('',{status:500})).mockResolvedValueOnce(new Response('',{status:200}));vi.stubGlobal('fetch',fetcher);
    try {
      const task={kind:'webhook',jobId:initial.id,baseUrl:input.baseUrl};
      await expect(executePublicTask(task,context())).rejects.toThrow('failed (500)');
      await executePublicTask(task,context());await executePublicTask(task,context());
      expect(fetcher).toHaveBeenCalledTimes(2);
      expect(fetcher.mock.calls.map(c=>c[1].headers['X-ALV-Event-Id'])).toEqual([`${initial.id}:lecture.generated`,`${initial.id}:lecture.generated`]);
    }finally{vi.unstubAllGlobals();}
  });
});
