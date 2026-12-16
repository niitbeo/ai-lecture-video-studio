import {expect,it,vi} from 'vitest';
vi.mock('@/server/postgres-db',()=>({hasPostgresConfigured:()=>true,pgReadSetting:async()=>({providerId:'openai',baseUrl:'https://old.example/v1',model:'fake',apiKey:'FAKE_OLD_KEY',ttsProvider:'openai-tts',ttsBaseUrl:'https://voice-old.example/v1',ttsApiKey:'FAKE_VOICE_KEY'}),pgWriteSetting:vi.fn(async()=>{})}));
import { saveStudioSettings } from './studio-settings';
it('clears secrets across origin/provider changes and preserves same-origin path changes',async()=>{
 expect((await saveStudioSettings({baseUrl:'https://new.example/v1'})).apiKey).toBe('');
 expect((await saveStudioSettings({baseUrl:'https://old.example:8443/v1'})).apiKey).toBe('');
 expect((await saveStudioSettings({providerId:'gemini'})).apiKey).toBe('');
 expect((await saveStudioSettings({baseUrl:'https://old.example/v2'})).apiKey).toBe('FAKE_OLD_KEY');
 expect((await saveStudioSettings({baseUrl:'https://new.example',apiKey:'FAKE_NEW_KEY'})).apiKey).toBe('FAKE_NEW_KEY');
 expect((await saveStudioSettings({ttsBaseUrl:'https://voice-new.example/v1'})).ttsApiKey).toBe('');
 expect((await saveStudioSettings({ttsProvider:'elevenlabs'})).ttsApiKey).toBe('');
});
