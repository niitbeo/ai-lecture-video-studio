import {describe,it,expect,vi} from 'vitest';
import {NextRequest,NextResponse} from 'next/server';
import {createStarterReelProject} from '@/core/video-dsl';
const state=vi.hoisted(()=>({project:null as any,queue:vi.fn(),html:vi.fn()}));
vi.mock('@/server/project-repository',()=>({getProjectById:async()=>state.project}));
vi.mock('@/server/cloud-storage',()=>({isServerlessRuntime:()=>false,readAudioBufferStorage:async()=>null}));
vi.mock('@/server/public-job-runner',()=>({enqueueExportMp4Job:state.queue,toPublicJobResponse:vi.fn()}));
vi.mock('@/server/lms-html-exporter',()=>({buildStandaloneLmsHtml:state.html}));
vi.mock('@/server/public-api-auth',()=>({
 verifyPublicApiRequest:async()=>({ok:true,apiKey:{id:'fixture',allowedOrigins:[]},requestId:'test'}),
 apiError:(code:string,message:string,status:number)=>NextResponse.json({code,message},{status}),
 apiOk:(value:unknown)=>NextResponse.json(value),apiOptionsResponse:vi.fn(),
 buildCorsHeaders:()=>({}),resolvePublicBaseUrl:()=> 'http://localhost:3100',readEmbedPolicy:()=>({allowedFrameAncestors:[]}),
}));
import {POST as mp4} from '@/app/api/v1/projects/[id]/mp4/route';
import {GET as html} from '@/app/api/v1/projects/[id]/html/route';
import {GET as embed} from '@/app/api/v1/projects/[id]/embed-code/route';
describe('Public API checks media without mandatory approval',()=>{
 it.each([['MP4',mp4],['HTML',html],['embed',embed]] as const)('blocks incomplete %s without enqueue/render',async(name,handler)=>{
  state.project={...createStarterReelProject(),assets:[],groundingMode:'open-knowledge',reviewedByTeacher:false};
  const response=await handler(new NextRequest('http://localhost:3100/api/v1/projects/p/'+name),{params:Promise.resolve({id:'p'})});
  expect(response.status).toBe(422);
  const {message}=await response.json();
  expect(message).toMatch(/giọng đọc|âm thanh/);
  expect(message).not.toMatch(/đánh dấu đã duyệt/);
  expect(state.queue).not.toHaveBeenCalled();expect(state.html).not.toHaveBeenCalled();
 });
});
