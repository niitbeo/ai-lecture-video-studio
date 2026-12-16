import {it,expect,vi} from 'vitest';import {buildTokenUsageRecord,callGeminiOptimized} from './gemini-optimizer';
it('uses published Gemini 3.5 global standard and cached rates, including thinking output',()=>{
 const settings={providerId:'gemini',model:'gemini-3.5-flash'} as any;
 expect(buildTokenUsageRecord({settings,inputTokens:1000000,outputTokens:1000000,cachedInputTokens:500000,thinkingTokens:1000000,note:'fixture'}).costUsd).toBe(18.825);
 expect(buildTokenUsageRecord({settings:{...settings,model:'gemini-3.5-flash-lite'},inputTokens:1000000,outputTokens:1000000,note:'fixture'}).costUsd).toBe(2.8);
});
it('rejects too many source images before any request instead of dropping later images',async()=>{
 const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);try{await expect(callGeminiOptimized({settings:{} as any,systemPrompt:'',userPrompt:'',taskKind:'h5',inlineImages:Array.from({length:5},()=>({mimeType:'image/png',base64:'test'}))})).rejects.toThrow('không tự bỏ ảnh');expect(fetcher).not.toHaveBeenCalled();}finally{vi.unstubAllGlobals();}
});
