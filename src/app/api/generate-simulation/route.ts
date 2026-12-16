import { NextRequest, NextResponse } from 'next/server';
import { hasConfiguredLiveAiProvider, readStudioSettings } from '@/server/studio-settings';
import {
  createProject,
  getProjectById,
  updateProjectFromSnapshot,
} from '@/server/project-repository';
import { aiGenerationQueue } from '@/server/concurrency-queue';
import {
  generateFullSingleStageSimulation,
  generateSingleStageHtmlWithSettings,
  matchCuratedSingleStageShowcase,
  resolveSingleStageEngine,
} from '@/server/simulation-stage-generator';
import { authorizeProjectMedia } from '@/server/studio-access';
import { verifyStudioAdminMutation } from '@/server/security-guards';
import { resolveAutomaticAppearance } from '@/core/automatic-appearance';
import {
  simulationSurfaceToThemeId,
  themeIdToSimulationSurface,
  type AspectRatio,
  type IngestedAsset,
  type SubtitleLanguageMode,
  type SubtitlePreset,
  type VideoThemeId,
  type VoiceId,
} from '@/core/video-dsl';

export async function POST(req: NextRequest) {
  const blocked = verifyStudioAdminMutation(req);
  if (blocked) return blocked;

  const body = (await req.json().catch(() => ({}))) as {
    mode?: 'full' | 'regenerate-stage';
    projectId?: string;
    prompt?: string;
    domain?: string;
    aspectRatio?: AspectRatio;
    dimensionMode?: 'auto' | '2d' | '3d';
    themeId?: VideoThemeId;
    userPickedTheme?: boolean;
    voiceId?: VoiceId;
    speechRate?: number;
    subtitlePreset?: SubtitlePreset;
    subtitleMode?: SubtitleLanguageMode;
    assets?: IngestedAsset[];
    customInstruction?: string;
  };

  const settings = await readStudioSettings();

  try {
    if (body.mode === 'regenerate-stage') {
      if (!body.projectId) {
        return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
      }
      const project = await getProjectById(body.projectId);
      if (!project) {
        return NextResponse.json({ error: 'Không tìm thấy dự án mô phỏng.' }, { status: 404 });
      }
      if (!hasConfiguredLiveAiProvider(settings)) {
        const curated = matchCuratedSingleStageShowcase(project.prompt || project.title, project.speechRate);
        if (curated) {
          const nextBeats = project.beats.map((b, i) =>
            i === 0 ? { ...b, h5Html: curated.sharedStageHtml, h5TemplateId: 'single-stage-sim' } : b,
          );
          const saved = await updateProjectFromSnapshot(project, {
            projectMode: 'simulation',
            sharedStageHtml: curated.sharedStageHtml,
            beats: nextBeats,
          });
          if (!saved) {
            return NextResponse.json({ error: 'Không lưu được dự án mô phỏng.' }, { status: 404 });
          }
          return NextResponse.json({ project: await authorizeProjectMedia(saved) });
        }
        return NextResponse.json(
          { error: 'Chưa gắn API Key AI. Vui lòng bấm "Gắn API" để vẽ lại sân khấu mô phỏng.', needApiKey: true },
          { status: 400 },
        );
      }

      const recommendedEngine =
        project.beats[0]?.engineHint || resolveSingleStageEngine(`${project.title} ${project.prompt}`);
      const stage = await aiGenerationQueue.enqueue(() =>
        generateSingleStageHtmlWithSettings(settings, {
          title: project.title,
          prompt: project.prompt,
          domain: project.domain,
          aspectRatio: project.aspectRatio,
          themeId: simulationSurfaceToThemeId(themeIdToSimulationSurface(project.themeId || 'slate-academic')),
          recommendedEngine,
          beats: project.beats,
          assets: project.assets,
          customInstruction: body.customInstruction,
        }),
      );

      const nextBeats = project.beats.map((b, i) =>
        i === 0 ? { ...b, h5Html: stage.html, h5TemplateId: 'single-stage-sim' } : b,
      );
      const saved = await updateProjectFromSnapshot(
        project,
        {
          projectMode: 'simulation',
          sharedStageHtml: stage.html,
          beats: nextBeats,
          reviewedByTeacher: false,
        },
        stage.usage,
      );
      if (!saved) {
        return NextResponse.json({ error: 'Không lưu được dự án mô phỏng.' }, { status: 404 });
      }
      return NextResponse.json({
        project: await authorizeProjectMedia(saved),
        usage: stage.usage,
      });
    }

    // Full 1-shot Single-Stage Simulation creation/generation
    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      return NextResponse.json({ error: 'Vui lòng mô tả thứ bạn muốn mô phỏng.' }, { status: 400 });
    }

    const hasLiveAi = hasConfiguredLiveAiProvider(settings);
    const dimensionMode = body.dimensionMode === '2d' || body.dimensionMode === '3d' ? body.dimensionMode : 'auto';
    const canUseCuratedDemo = Boolean(matchCuratedSingleStageShowcase(prompt, body.speechRate ?? 1.0, dimensionMode));
    if (!hasLiveAi && !canUseCuratedDemo) {
      return NextResponse.json(
        {
          error:
            'Chưa gắn API Key AI (Gemini / OpenAI / DeepSeek). Bạn có thể bấm "Gắn API" ở góc trên phải, hoặc chọn thử các mẫu mô phỏng dựng sẵn!',
          needApiKey: true,
        },
        { status: 400 },
      );
    }

    const aspectRatio: AspectRatio = body.aspectRatio === '9:16' ? '9:16' : '16:9';
    const assets = Array.isArray(body.assets) ? body.assets : [];
    const autoAppearance = resolveAutomaticAppearance({
      domain: body.domain || 'auto',
      prompt,
    });
    const rawThemeId: VideoThemeId =
      body.userPickedTheme && body.themeId ? body.themeId : autoAppearance.themeId;
    // Lock single-stage simulations strictly to the 4 clean surfaces (Trắng Studio, Giấy Kem, Tối Obsidian, Xanh Đêm)
    // so AI generation stays crisp, high-contrast, and 100% synced between Editor and Cinema Embed!
    const themeId: VideoThemeId = simulationSurfaceToThemeId(themeIdToSimulationSurface(rawThemeId));

    const existing = body.projectId ? await getProjectById(body.projectId) : null;
    const result = await aiGenerationQueue.enqueue(() =>
      generateFullSingleStageSimulation(settings, {
        prompt,
        domain: body.domain || existing?.domain || 'auto',
        aspectRatio,
        dimensionMode,
        themeId,
        speechRate: body.speechRate ?? existing?.speechRate ?? 1.0,
        assets,
        customInstruction: body.customInstruction,
      }),
    );

    const totalSec = Math.max(
      15,
      Math.round(result.beats.reduce((sum, b) => sum + (b.durationMs || 5000), 0) / 1000),
    );
    const lastUsage = result.usages.at(-1);

    if (existing) {
      const saved = await updateProjectFromSnapshot(
        existing,
        {
          title: result.title,
          prompt,
          projectMode: 'simulation',
          sharedStageHtml: result.sharedStageHtml,
          aspectRatio,
          themeId,
          appearanceMode: body.userPickedTheme ? 'manual' : 'auto',
          voiceId: body.voiceId || existing.voiceId,
          subtitlePreset: body.subtitlePreset || existing.subtitlePreset,
          subtitleMode: body.subtitleMode || existing.subtitleMode,
          targetDurationSec: totalSec,
          assets,
          beats: result.beats,
          reviewedByTeacher: false,
        },
        lastUsage,
      );
      if (!saved) {
        return NextResponse.json({ error: 'Không lưu được dự án mô phỏng.' }, { status: 404 });
      }
      return NextResponse.json({
        project: await authorizeProjectMedia(saved),
        recommendedEngine: result.recommendedEngine,
        usedCuratedShowcase: result.usedCuratedShowcase,
        usage: lastUsage,
      });
    }

    const created = await createProject({
      title: result.title,
      domain: body.domain || 'auto',
      prompt,
      projectMode: 'simulation',
      sharedStageHtml: result.sharedStageHtml,
      aspectRatio,
      stylePreset: 'slide-lecture',
      themeId,
      appearanceMode: body.userPickedTheme ? 'manual' : 'auto',
      subtitlePreset: body.subtitlePreset || autoAppearance.subtitlePreset,
      subtitleMode: body.subtitleMode || 'vi',
      voiceId: body.voiceId || 'vi-VN-NamMinhNeural',
      speechRate: body.speechRate ?? 1.0,
      targetDurationSec: totalSec,
      assets,
      beats: result.beats,
      lastTokenUsage: lastUsage,
      tokenHistory: result.usages,
    });

    return NextResponse.json({
      project: await authorizeProjectMedia(created),
      recommendedEngine: result.recommendedEngine,
      usedCuratedShowcase: result.usedCuratedShowcase,
      usage: lastUsage,
    });
  } catch (err) {
    const message =
      err instanceof Error && err.message.trim()
        ? err.message.trim()
        : 'Không thể khởi tạo mô phỏng lúc này. Vui lòng thử lại.';
    console.error('[api/generate-simulation] error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
