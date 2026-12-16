import {beforeEach,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({verify:vi.fn(),cli:vi.fn()}));
vi.mock('@/server/browser-h5-verifier',()=>({requireBrowserH5Verifier:vi.fn(),verifyH5InBrowser:mocks.verify}));
vi.mock('@/server/agy-cli-bridge',()=>({callAgyCli:mocks.cli,resolveFastAgyModel:()=> 'test-model'}));
import {generateH5SceneWithSettings,buildJustInTimeMicroRecipe} from './h5-generator';
import {planEpisodeVisualVariety} from '../core/episode-visual-variety';
import {resolveChannelDna} from '../core/channel-dna';
import {createStarterReelProject} from '../core/video-dsl';
const spec={template:'chart-bar',title:'Lớp học',labels:['A','B','C'],datasets:[{label:'Sinh viên',data:[20,30,0]}]};
const input={domain:'general',projectTitle:'Dữ liệu kiểm thử',aspectRatio:'16:9',themeId:'cream-editorial',renderMode:'structured',groundingMode:'reference',beat:{...createStarterReelProject().beats[0],title:'Số lượng từng lớp',sceneKind:'data-chart',narration:'A có 20, B có 30 và C có 0 sinh viên.'}} as any;
const settings={providerId:'antigravity-cli',baseUrl:'agy',model:'test'} as any;
beforeEach(()=>{vi.clearAllMocks();mocks.cli.mockResolvedValue({text:JSON.stringify(spec),inputTokens:10,outputTokens:10,cachedInputTokens:0,thinkingTokens:0});});
it('does not append a legacy recipe that contradicts the planned learning action',()=>{
 const closing={...input.beat,title:'Tổng kết SQL',narration:'Tổng kết các kiến thức đã học.'};
 const plan=planEpisodeVisualVariety([closing],[],{episodeOrdinal:3})[0];
 const dna=resolveChannelDna('CNTT','SQL','SQL');
 const recipe=buildJustInTimeMicroRecipe(plan,dna,'SQL');
 expect(recipe).toContain('data-learning-phase');
 expect(recipe).not.toContain('Dựng lưới 2–3 trụ cột');
 const sql={...input.beat,title:'SELECT lọc hàng',narration:'SELECT lọc hàng theo WHERE.'};
 expect(buildJustInTimeMicroRecipe(planEpisodeVisualVariety([sql])[0],dna,'SQL SELECT')).not.toContain('AlgoViz.codeStepper');
 const physics={...input.beat,title:'Mạch điện định luật Ohm',narration:'Mạch điện định luật Ohm'};
 const specialized=buildJustInTimeMicroRecipe(planEpisodeVisualVariety([physics])[0],dna,physics.title);
 expect(specialized).toContain('PhysicsViz.circuit');expect(specialized).not.toContain('MetaphorViz.splitArena');
});
it('runs the browser on structured output and retains the actual audit',async()=>{
 mocks.verify.mockResolvedValue({ok:true,durationMs:12,issues:[]});
 const result=await generateH5SceneWithSettings(settings,input);
 expect(mocks.verify).toHaveBeenCalledWith(expect.objectContaining({html:expect.stringContaining('ChartViz'),beatDurationMs:input.beat.durationMs,checkBothAspectRatios:true}));
 expect(result.browserAudit).toEqual({ok:true,durationMs:12,issues:[]});
});
it('does not accept a compiled structured scene when browser checks fail',async()=>{
 mocks.verify.mockResolvedValue({ok:false,durationMs:12,issues:[{code:'JS_RUNTIME_ERROR',viewport:'16:9',progress:0,messageVi:'fixture rendering error'}]});
 await expect(generateH5SceneWithSettings(settings,input)).rejects.toThrow('fixture rendering error');
 expect(mocks.verify).toHaveBeenCalled();
});
it('fails closed instead of replacing strict source content with a generic motion fallback',async()=>{
 mocks.cli.mockResolvedValue({text:'not valid HTML or JSON',inputTokens:10,outputTokens:10,cachedInputTokens:0,thinkingTokens:0});
 mocks.verify.mockResolvedValue({ok:true,durationMs:12,issues:[]});
 await expect(generateH5SceneWithSettings(settings,{...input,renderMode:'auto',groundingMode:'strict-source',sourceExcerpt:'Một điểm đi từ A đến B.',fullSourceText:'Một điểm đi từ A đến B.',beat:{...input.beat,title:'Vị trí điểm',sceneKind:'hero',narration:'Một điểm đi từ A đến B.'}})).rejects.toThrow();
 // Raw attempts and source-driven JSON rescue may run; generic motion payloads must not.
 expect(mocks.cli.mock.calls.some(([a])=>/dual-sides|math-canvas|spatial-field/.test(a.systemPrompt))).toBe(false);
});

it('retains the requested library through JSON rescue and rejects a clipped replacement',async()=>{
  const instruction='Dùng biểu tượng từ bộ DomainIcons.';
  const sample={template:'architecture-flow',title:'Khách sạn',nodes:[{id:'a',label:'Khách sạn',icon:'hotel'},{id:'b',label:'Ngân hàng',icon:'bank'}],edges:[{from:'a',to:'b'}]};
  mocks.cli.mockImplementation(async ({systemPrompt})=>({
    text:systemPrompt.includes('Scene DSL') ? JSON.stringify(sample) : 'invalid HTML',
    inputTokens:5,outputTokens:5,cachedInputTokens:0,thinkingTokens:0,
  }));
  mocks.verify.mockResolvedValue({ok:false,issues:[{code:'STAGE_CLIP',messageVi:'fixture clipping',viewport:'9:16',progress:.5}]});
  const narration='Khách sạn gửi hợp đồng tới ngân hàng.';
  await expect(generateH5SceneWithSettings(settings,{...input,renderMode:'auto',groundingMode:'strict-source',customInstruction:instruction,
    domain:'Du lịch',sourceExcerpt:narration,fullSourceText:narration,beat:{...input.beat,title:'Khách sạn',sceneKind:'hero',narration}})).rejects.toThrow();
  expect(mocks.cli.mock.calls.some(([call])=>call.userPrompt?.includes('Bố cục dự kiến') && call.userPrompt.includes(instruction))).toBe(true);
  expect(mocks.verify.mock.calls.some(([call])=>call.html.includes('id="dsl-flow-svg"'))).toBe(true);
});
