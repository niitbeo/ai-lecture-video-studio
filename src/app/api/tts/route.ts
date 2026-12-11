import { NextRequest, NextResponse } from 'next/server';
import { getProjectById, updateProject } from '@/server/project-repository';
import { synthesizeBeatSpeech } from '@/server/tts-ffmpeg';
import { getVoiceOption, type VoiceId } from '@/core/video-dsl';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      mode?: 'project' | 'preview' | 'single-beat' | 'batch-beats';
      projectId?: string;
      text?: string;
      beats?: Array<{ index: number; text: string }>;
      voiceId?: VoiceId;
      speechRate?: number;
    };

    // Instant 0-token voice sample preview
    if (body.mode === 'preview') {
      const spec = getVoiceOption(body.voiceId);
      const res = await synthesizeBeatSpeech({
        text: spec.sampleText,
        voiceId: spec.id,
        rate: body.speechRate ?? 1.0,
      });
      return NextResponse.json({
        audioUrl: res.audioUrl,
        voiceId: spec.id,
        labelVi: spec.labelVi,
        durationMs: res.durationMs,
        provider: res.provider,
      });
    }

    // On-demand single-beat Neural TTS so Play ALWAYS uses the exact Male/Female Neural voice!
    if (body.mode === 'single-beat') {
      const spec = getVoiceOption(body.voiceId);
      const text = (body.text || '').trim();
      if (!text) {
        return NextResponse.json({ error: 'Thiếu nội dung lời thoại.' }, { status: 400 });
      }
      const res = await synthesizeBeatSpeech({
        text,
        voiceId: spec.id,
        rate: body.speechRate ?? 1.0,
      });
      return NextResponse.json(res);
    }

    // Serverless-safe small batch (2-4 beats in parallel) — finishes in ~2s, never hits 30s timeout!
    if (body.mode === 'batch-beats') {
      const spec = getVoiceOption(body.voiceId);
      const speechRate = body.speechRate ?? 1.0;
      const items = (body.beats ?? []).slice(0, 6);
      const results = await Promise.all(
        items.map(async (item) => {
          const text = (item.text || '').trim();
          if (!text) return null;
          const res = await synthesizeBeatSpeech({
            text,
            voiceId: spec.id,
            rate: speechRate,
          });
          return {
            index: item.index,
            audioId: res.audioId,
            audioUrl: res.audioUrl,
            durationMs: res.durationMs,
            cached: res.cached,
            provider: res.provider,
          };
        }),
      );
      return NextResponse.json({
        results: results.filter(Boolean),
        voiceId: spec.id,
        tokenCost: 0,
      });
    }

    if (!body.projectId) {
      return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
    }

    const project = await getProjectById(body.projectId);
    if (!project) {
      return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
    }

    const voiceId: VoiceId = body.voiceId ?? project.voiceId ?? 'vi-VN-NamMinhNeural';
    const speechRate = body.speechRate ?? project.speechRate ?? 1.0;
    const isEnglishVoice = voiceId.startsWith('en-');
    const isChineseVoice = voiceId.startsWith('zh-');

    let cachedCount = 0;
    const providerCounts: Record<string, number> = {};
    const updatedBeats = [...project.beats];

    // Parallel wave synthesis (3 beats at a time) — 3x faster & safe under serverless timeouts
    const CONCURRENCY = 3;
    for (let i = 0; i < updatedBeats.length; i += CONCURRENCY) {
      const slice = updatedBeats.slice(i, i + CONCURRENCY);
      const waveResults = await Promise.all(
        slice.map((beat) =>
          synthesizeBeatSpeech({
            text:
              isEnglishVoice && beat.narrationEn?.trim()
                ? beat.narrationEn
                : isChineseVoice && beat.narrationZh?.trim()
                  ? beat.narrationZh
                  : beat.narration,
            voiceId,
            rate: speechRate,
          }),
        ),
      );
      waveResults.forEach((res, offset) => {
        const idx = i + offset;
        if (res.cached) cachedCount += 1;
        providerCounts[res.provider] = (providerCounts[res.provider] ?? 0) + 1;
        updatedBeats[idx] = {
          ...updatedBeats[idx],
          audioId: res.audioId,
          audioUrl: res.audioUrl,
          durationMs: res.durationMs,
        };
      });
    }

    const saved = await updateProject(project.id, {
      voiceId,
      speechRate,
      beats: updatedBeats,
    });

    return NextResponse.json({
      project: saved,
      synthesizedCount: updatedBeats.length,
      cachedCount,
      providerCounts,
      tokenCost: 0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi tổng hợp giọng đọc Neural TTS';
    return NextResponse.json(
      { error: `Không tổng hợp được giọng đọc Neural (${message}). Vui lòng thử lại sau vài giây.` },
      { status: 502 },
    );
  }
}
