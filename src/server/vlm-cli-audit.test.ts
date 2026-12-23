import {afterEach,expect,it,vi} from 'vitest';
vi.mock('./agy-cli-bridge',()=>({callAgyCli:vi.fn(),resolveFastAgyModel:()=> 'fixture-fast'}));
import {callAgyCli} from './agy-cli-bridge';
import {auditH5ScreenshotWithVlm} from './vlm-h5-auditor';
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
const input={settings:{providerId:'antigravity-cli',model:'fixture',baseUrl:'agy',apiKey:''} as any,screenshotBase64:'fixture',beatTitle:'Test',narration:'Lời giảng '.repeat(60)+'KHÔNG BỎ KẾT LUẬN',sourceExcerpt:'Nguồn '.repeat(100)+'CHƯA KIỂM CHỨNG'};
it('audits through CLI without an API key and keeps the ends of narration and source',async()=>{
 vi.stubEnv('VITEST','');vi.stubEnv('H5_VLM_AUDIT','always');
 vi.mocked(callAgyCli).mockResolvedValue({text:JSON.stringify({ok:true,score:9,defects:[],fixInstructionVi:''}),inputTokens:12,outputTokens:10,cachedInputTokens:0,thinkingTokens:0});
 const result=await auditH5ScreenshotWithVlm(input);
 expect(result.ok).toBe(true);expect(result.skipped).not.toBe(true);
 expect(vi.mocked(callAgyCli).mock.calls[0][0].userPrompt).toContain('KHÔNG BỎ KẾT LUẬN');
 expect(vi.mocked(callAgyCli).mock.calls[0][0].userPrompt).toContain('CHƯA KIỂM CHỨNG');
});
it('does not award a passing score to timeout, malformed JSON or a missing audit schema',async()=>{
 vi.stubEnv('VITEST','');vi.stubEnv('H5_VLM_AUDIT','always');
 for(const response of ['not JSON','{}','{"ok":true,"score":99,"defects":[]}']){
  vi.mocked(callAgyCli).mockResolvedValue({text:response,inputTokens:1,outputTokens:1,cachedInputTokens:0,thinkingTokens:0});
  expect(await auditH5ScreenshotWithVlm(input)).toMatchObject({ok:false,skipped:true,score:0});
 }
 vi.mocked(callAgyCli).mockRejectedValue(new Error('timeout'));
 expect(await auditH5ScreenshotWithVlm(input)).toMatchObject({ok:false,skipped:true,score:0});
});
it('distinguishes unreadable verdicts from timeouts and accounts for spent tokens',async()=>{
 vi.stubEnv('VITEST','');vi.stubEnv('H5_VLM_AUDIT','always');
 const response={text:'{}',inputTokens:40,outputTokens:25,cachedInputTokens:10,thinkingTokens:4};
 vi.mocked(callAgyCli).mockResolvedValue(response);
 const bad=await auditH5ScreenshotWithVlm(input);
 expect(bad).toMatchObject({ok:false,skipped:true,inputTokens:40,outputTokens:25});
 expect(bad.defects.join()).toContain('cấu trúc');
 vi.mocked(callAgyCli).mockResolvedValue({...response,text:'{"ok":true,"score":6.7,"defects":[]}'});
 expect((await auditH5ScreenshotWithVlm(input)).ok).toBe(false);
 vi.mocked(callAgyCli).mockRejectedValue(new Error('timeout provider-private-data'));
 expect((await auditH5ScreenshotWithVlm(input)).defects).toEqual(['Chưa kiểm chứng hình ảnh do hết thời gian chờ.']);
});
it('keeps label positions bound to their actual screenshot and preserves rejection',async()=>{
 vi.stubEnv('VITEST','');vi.stubEnv('H5_VLM_AUDIT','always');
 vi.mocked(callAgyCli).mockResolvedValue({text:JSON.stringify({ok:false,score:4,defects:['Sai vị trí'],fixInstructionVi:'Đặt lại nhãn'}),inputTokens:2,outputTokens:1,cachedInputTokens:0,thinkingTokens:0});
 const visibleFrameLabels=[[],['L1 15,50 A'],['L2 53,72 B'],['note 85,30 B']];
 const result=await auditH5ScreenshotWithVlm({...input,visibleFrameLabels,filmstripBase64:'frames'});
 expect(vi.mocked(callAgyCli).mock.calls[0][0].userPrompt).toContain(JSON.stringify(visibleFrameLabels));
 expect(result.ok).toBe(false);
});
