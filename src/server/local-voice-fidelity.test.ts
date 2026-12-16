import { afterEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({read:vi.fn(), write:vi.fn(), edge:vi.fn()}));
vi.mock('msedge-tts',()=>({MsEdgeTTS:mocks.edge,OUTPUT_FORMAT:{}}));
vi.mock('./cloud-storage',()=>({readAudioBufferStorage:mocks.read,writeAudioBufferStorage:mocks.write}));
vi.mock('./studio-settings',()=>({readStudioSettings:async()=>({ttsProvider:'local-vieneu'})}));
vi.mock('./bullmq-runtime',()=>({hasRedisConfigured:()=>false}));
import {computeAudioHash,synthesizeBeatSpeech,vietnameseMathSpeech} from './tts-ffmpeg';
afterEach(()=>{ vi.unstubAllGlobals(); vi.clearAllMocks(); });
it('keeps a failed local narration local and excludes legacy cache entries of uncertain voice', async () => {
  const text='Tại x bằng một thì y bằng hai.';
  const voice='vieneu:Hải Đăng';
  const oldId=computeAudioHash(text,voice,1,'local-vieneu:Hải Đăng');
  mocks.read.mockImplementation(async (_dir,id)=>id===oldId ? Buffer.alloc(1000) : null);
  const fetcher=vi.fn().mockResolvedValue(new Response('',{status:503}));
  vi.stubGlobal('fetch',fetcher);
  await expect(synthesizeBeatSpeech({text,voiceId:voice,rate:1})).rejects.toThrow('VieNeu cục bộ');
  expect(fetcher.mock.calls.map(c=>c[0])).toEqual(['http://127.0.0.1:8018/tts']);
  expect(mocks.edge).not.toHaveBeenCalled();
  expect(mocks.write).not.toHaveBeenCalled();
});

it('speaks signs and coefficients without changing IDs, URLs or ordinary ranges', () => {
  expect(vietnameseMathSpeech('z = 2x − 3y, từ −1 đến 1. x=-2.'))
    .toBe('dét bằng 2 nhân ích trừ 3 nhân i, từ âm 1 đến 1. ích bằng âm 2.');
  const plain = 'REV-12 ngày 10-12; size=2x; https://local/?x=3';
  expect(vietnameseMathSpeech(plain)).toBe(plain);
});
