import {NextRequest} from 'next/server';
import {beforeEach, expect, it, vi} from 'vitest';
import {createStarterReelProject} from '@/core/video-dsl';
import {POST} from '@/app/api/generate-h5/route';
import {getProjectById} from './project-repository';
import {generateH5SceneWithSettings} from './h5-generator';

vi.mock('./studio-settings',()=>({
  readStudioSettings:async()=>({providerId:'antigravity-cli',model:'fixture'}),
  hasConfiguredLiveAiProvider:()=>true,
}));
vi.mock('./project-repository',()=>({
  getProjectById:vi.fn(),listProjectsSummary:async()=>({projects:[]}),
  updateProjectFromSnapshot:vi.fn(async(project,patch)=>({...project,...patch})),
}));
vi.mock('./h5-generator',()=>({
  generateH5SceneWithSettings:vi.fn(async()=>({h5Html:'<p>v = d / t</p>',usage:{inputTokens:1,outputTokens:1,totalTokens:2,costUsd:0,costVnd:0}})),
}));
const base=createStarterReelProject();
const books=['[Trang 1]\nv = d / t\n[Trang 2]\nS = a * b','[Trang 1]\nC = 2πr\n[Trang 2]\nρ = m / V'];
const sourceRef='Cơ học 2026.pdf (Trang 1) và Hình học.pdf (Trang 2)';
const beat={...base.beats[0],id:'sample',visualMode:'h5-scene' as const,sourceRef,sourceExcerpt:'S = a * b',title:'Tốc độ trung bình',narration:'Tốc độ trung bình.'};
const project={...base,beats:[beat],assets:books.map((extractedText,i)=>({id:String(i),name:['Cơ học 2026.pdf (2 trang PDF)','Hình học.pdf (2 trang PDF)'][i],sizeBytes:20,kind:'document' as const,mimeType:'application/pdf',extractedText}))};

beforeEach(()=>{vi.clearAllMocks();vi.mocked(getProjectById).mockResolvedValue(project);});

it.each(['single','batch-all'])('sends only the requested pages to H5, including the embedded beat, in %s mode',async mode=>{
  const send=()=>POST(new NextRequest('http://localhost/api/generate-h5',{method:'POST',body:JSON.stringify({mode,projectId:project.id,beatId:beat.id,persist:false})}));
  const res=await send();expect(res.status).toBe(200);
  expect(generateH5SceneWithSettings).toHaveBeenCalledTimes(1);
  const input=vi.mocked(generateH5SceneWithSettings).mock.calls[0][1];
  const expected='[Trang 1]\nv = d / t\n\n[Trang 2]\nρ = m / V';
  expect([input.sourceExcerpt,input.fullSourceText,input.beat.sourceExcerpt]).toEqual([expected,expected,expected]);
  const data=await res.json();
  expect(mode==='single'?data.sourceExcerpt:data.project.beats[0].sourceExcerpt).toBe(expected);
  vi.mocked(getProjectById).mockResolvedValue({...project,beats:[{...beat,sourceRef:'Trang 1'}]});
  expect((await send()).status).toBe(422);
  expect(generateH5SceneWithSettings).toHaveBeenCalledTimes(1);
});
