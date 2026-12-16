import {expect,it} from 'vitest';
import {generationInputSchema,validateGenerationFiles} from './public-generation-input';
it('normalizes JSON and form options identically and rejects invalid enums/ranges',()=>{
 const json={prompt:'Test',speechRate:1.2,targetDurationSec:180,autoH5:true,stylePreset:'photo-breakdown',visualMixMode:'photo-canva'};
 const form=Object.fromEntries(Object.entries(json).map(([k,v])=>[k,String(v)]));
 expect(generationInputSchema.parse(form)).toEqual(generationInputSchema.parse(json));
 for(const bad of [{speechRate:7},{stylePreset:'missing'},{aspectRatio:'4:3'},{autoH5:'nope'},{voiceId:'invalid'}]) expect(generationInputSchema.safeParse({...json,...bad}).success).toBe(false);
 expect(()=>validateGenerationFiles(Array.from({length:13},()=>new File(['a'],'a.txt')))).toThrow();
});
