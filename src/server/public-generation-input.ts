import { z } from 'zod';
import { VOICE_OPTIONS, type VoiceId } from '@/core/video-dsl';

const optionalNumber = z.preprocess((v) => typeof v === 'string' && v.trim() ? Number(v) : v,
  z.number().finite().optional());
const booleanInput = z.preprocess((v) => v === 'true' || v === '1' ? true : v === 'false' || v === '0' ? false : v,
  z.boolean().optional());
export const generationInputSchema = z.object({
  prompt: z.string().trim().max(250_000).default(''),
  domain: z.string().trim().max(160).optional(),
  aspectRatio: z.enum(['16:9', '9:16']).optional(),
  depthPreset: z.enum(['summary', 'balanced', 'in-depth', 'comprehensive']).optional(),
  targetDurationSec: optionalNumber.refine((v) => v === undefined || (v >= 1 && v <= 3600), 'targetDurationSec: 1–3600'),
  stylePreset: z.enum(['reel-explainer', 'slide-lecture', 'photo-breakdown']).optional(),
  visualMixMode: z.enum(['auto-hybrid', 'pure-h5', 'photo-canva', 'ai-infographic']).optional(),
  voiceId: z.string().refine((v) => VOICE_OPTIONS.some((o) => o.id === v), 'voiceId không hợp lệ').transform((v) => v as VoiceId).optional(),
  speechRate: optionalNumber.refine((v) => v === undefined || (v >= 0.75 && v <= 1.35), 'speechRate: 0.75–1.35'),
  autoH5: booleanInput,
  autoTts: booleanInput,
  webhookUrl: z.string().url().refine((v) => /^https?:\/\//i.test(v), 'Webhook phải dùng HTTP(S)').optional(),
  webhookSecret: z.string().max(512).optional(),
});

export function validateGenerationFiles(entries: FormDataEntryValue[]): File[] {
  const files = entries.filter((e): e is File => e instanceof File);
  if (files.length > 12 || files.some((f) => f.size > 60 * 1024 * 1024) || files.reduce((s, f) => s + f.size, 0) > 120 * 1024 * 1024) {
    throw new Error('Tối đa 12 tệp, 60 MB/tệp và 120 MB/lượt.');
  }
  return files;
}
