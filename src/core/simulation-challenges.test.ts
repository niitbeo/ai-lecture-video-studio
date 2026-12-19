import { describe, expect, it } from 'vitest';
import {
  buildSimulationChallenges,
  evaluateLiveChallenge,
} from '@/core/simulation-challenges';
import { matchCuratedSingleStageShowcase } from '@/server/simulation-stage-generator';
import { createStarterReelProject, type LectureVideoProject } from '@/core/video-dsl';

function makeMockProject(title: string, prompt: string): LectureVideoProject {
  const base = createStarterReelProject();
  return {
    ...base,
    id: 'proj_test_sim',
    revision: 1,
    title,
    domain: 'CNTT & AI',
    prompt,
    projectMode: 'simulation',
    aspectRatio: '16:9',
    stylePreset: 'slide-lecture',
    themeId: 'slate-academic',
    voiceId: 'vi-VN-NamMinhNeural',
    speechRate: 1.0,
    targetDurationSec: 30,
    updatedAt: '2026-12-14T00:00:00Z',
    beats: [
      { ...base.beats[0], id: 'b1', title: '1. Khởi tạo', visualMode: 'h5-scene', narration: 'Khởi tạo hệ thống.', durationMs: 5000, annotations: [] },
      { ...base.beats[0], id: 'b2', title: '2. Xử lý chính', visualMode: 'h5-scene', narration: 'Xử lý luồng dữ liệu.', durationMs: 5000, annotations: [] },
      { ...base.beats[0], id: 'b3', title: '3. Kiểm chứng', visualMode: 'h5-scene', narration: 'Kiểm chứng kết quả.', durationMs: 5000, annotations: [] },
      { ...base.beats[0], id: 'b4', title: '4. Hoàn tất', visualMode: 'h5-scene', narration: 'Hoàn tất chu trình.', durationMs: 5000, annotations: [] },
    ],
  };
}

describe('Now You Try (simulation-challenges) & simModel Tune controls', () => {
  it('generates live Tune + Variant + Quiz challenges for LRU Cache and evaluates live params', () => {
    const project = makeMockProject('Bộ nhớ đệm LRU Cache O(1)', 'Mô phỏng LRU Cache O(1)');
    const list = buildSimulationChallenges({
      project,
      controls: [{ id: 'capacity', label: 'Sức chứa Cache', min: 3, max: 5, step: 1, unit: ' ô', defaultValue: 4 }],
      variants: [
        { name: 'normal', label: 'Chuẩn 4 ô' },
        { name: 'tight', label: 'Áp lực cao (3 ô)' },
      ],
      activeVariant: 'normal',
    });

    expect(list.some((c) => c.kind === 'tune')).toBe(true);
    expect(list.some((c) => c.kind === 'variant')).toBe(true);
    expect(list.some((c) => c.kind === 'quiz')).toBe(true);

    const tuneCh = list.find((c) => c.kind === 'tune')!;
    expect(evaluateLiveChallenge(tuneCh, { params: { capacity: 4 }, activeVariant: 'normal' }).passed).toBe(false);
    expect(evaluateLiveChallenge(tuneCh, { params: { capacity: 5 }, activeVariant: 'normal' }).passed).toBe(true);

    const varCh = list.find((c) => c.kind === 'variant')!;
    expect(evaluateLiveChallenge(varCh, { params: { capacity: 4 }, activeVariant: 'normal' }).passed).toBe(false);
    expect(evaluateLiveChallenge(varCh, { params: { capacity: 4 }, activeVariant: 'tight' }).passed).toBe(true);
  });

  it('generates live Tune + Quiz challenges for Self-Attention temperature slider', () => {
    const project = makeMockProject('Transformer Self-Attention 3D', 'Mô phỏng Self-Attention');
    const list = buildSimulationChallenges({
      project,
      controls: [{ id: 'temperature', label: 'Nhiệt độ Softmax τ', min: 0.5, max: 2.0, step: 0.1, unit: '', defaultValue: 1.0 }],
      variants: [
        { name: 'it', label: 'Query: "nó"' },
        { name: 'sat', label: 'Query: "ngồi"' },
      ],
      activeVariant: 'it',
    });
    const tuneCh = list.find((c) => c.kind === 'tune')!;
    expect(evaluateLiveChallenge(tuneCh, { params: { temperature: 1.0 }, activeVariant: 'it' }).passed).toBe(false);
    expect(evaluateLiveChallenge(tuneCh, { params: { temperature: 0.6 }, activeVariant: 'it' }).passed).toBe(true);
  });

  it('provides universal fallback quiz and generic Tune challenge for custom topics', () => {
    const project = makeMockProject('Hàng đợi thông điệp Kafka', 'Mô phỏng Kafka Partition Consumer Group');
    const list = buildSimulationChallenges({
      project,
      controls: [{ id: 'partitions', label: 'Số phân vùng', min: 1, max: 8, step: 1, unit: '', defaultValue: 2 }],
      variants: [],
      activeVariant: 'default',
    });
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(list.some((c) => c.kind === 'tune' && c.targetParamId === 'partitions')).toBe(true);
    expect(list.some((c) => c.kind === 'quiz')).toBe(true);
  });

  it('ensures curated CS/AI showcases include simModel() and Tune controls', () => {
    const tcp2d = matchCuratedSingleStageShowcase('Bắt tay 3 bước TCP Handshake và Fast Retransmit', 1.0, '2d');
    const multiAgent = matchCuratedSingleStageShowcase('Mô phỏng 3D điều phối đa tác tử AI Multi-Agent', 1.0, '3d');
    const selfAttn = matchCuratedSingleStageShowcase('Mô phỏng 3D cơ chế Self-Attention trong Transformer', 1.0, '3d');
    const lru2d = matchCuratedSingleStageShowcase('Mô phỏng bộ nhớ đệm LRU Cache O(1)', 1.0, '2d');

    for (const sc of [tcp2d, multiAgent, selfAttn, lru2d]) {
      expect(sc).not.toBeNull();
      expect(sc!.sharedStageHtml).toContain('controls:');
    }
    expect(tcp2d!.sharedStageHtml).toContain('function simModel(');
    expect(multiAgent!.sharedStageHtml).toContain('function simModel(');
    expect(selfAttn!.sharedStageHtml).toContain('function simModel(');
  });
});
