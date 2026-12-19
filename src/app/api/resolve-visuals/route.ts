import { NextRequest, NextResponse } from 'next/server';
import { getProjectById, updateProjectFromSnapshot } from '@/server/project-repository';
import { readStudioSettings } from '@/server/studio-settings';
import {
  resolvePhotoWaterfall,
  searchRealPhotoCandidates,
} from '@/server/visual-asset-resolver';
import { generateH5SceneWithSettings } from '@/server/h5-generator';
import type { IngestedAsset, VideoBeat } from '@/core/video-dsl';

const MULTI_SVG_INFOGRAPHIC_DIRECTIVE = [
  'CHẾ ĐỘ INFOGRAPHIC ĐA-SVG VECTOR (PHONG CÁCH DISTILBOOK / KURZGESAGT — 1 MÀN HÌNH NHIỀU SVG RỜI, 100% CHUẨN FONT TIẾNG VIỆT):',
  '1. TUYỆT ĐỐI KHÔNG gộp toàn bộ màn hình thành 1 tấm hình lớn hay vẽ chữ tiếng Việt dài bên trong ảnh!',
  '2. BẮT BUỘC chia cảnh thành 3 đến 4 KHỐI/BƯỚC ĐỘC LẬP đặt trong `.h5-flow-row` (hoặc `.h5-grid-3` / `.h5-grid-2` tùy số bước), sao cho ở 16:9 xếp ngang thoáng đẹp và ở 9:16 tự xếp dọc to rõ.',
  '3. MỖI THẺ `.h5-card` BẮT BUỘC có 1 HÌNH MINH HỌA `<svg viewBox="0 0 110 110" style="width:76px;height:76px;margin:0 auto 8px;display:block">` RIÊNG BIỆT được vẽ bằng vector phẳng tỉ mỉ (biểu tượng máy chủ, luồng CPU, thanh RAM, nhân viên, đầu bếp, biểu đồ cột, cơ quan, thiết bị... gồm nhiều `<rect>`, `<circle>`, `<path>`, `<line>` phân lớp sạch sẽ, KHÔNG vẽ chữ dài tiếng Việt vào trong `<svg>` — chỉ vẽ hình minh họa + tối đa ký hiệu ngắn như `V8`, `RAM`, `1x`, `4x`!).',
  '4. MỌI TIÊU ĐỀ, NHÃN BƯỚC, CHÚ THÍCH TIẾNG VIỆT PHẢI dùng thẻ HTML thật (`.h5-badge`, `.h5-title`, `.h5-card-head`, `.h5-card-sub`, `.h5-pill`) để chữ tiếng Việt có dấu sắc nét 100%, không bao giờ bị lỗi font hay dính chữ.',
  '5. CHUYỂN ĐỘNG ĐỘC LẬP TỪNG PHẦN TỬ (GSAP + FlowLayout):',
  '   - Dùng `const tl = gsap.timeline({ paused: true });` làm từng `.h5-card` và từng `<svg>` xuất hiện nối tiếp theo đúng tiến độ `progress` (`scale: 0.88 -> 1`, `y: 18 -> 0`, `opacity: 0 -> 1`).',
  '   - Animate CÁC CHI TIẾT BÊN TRONG MỖI `<svg>` (ví dụ thanh RAM dâng lên, vòng xoay/mạch điện sáng lên, gạch tích xanh vẽ nét bằng `strokeDashoffset`, chấm dữ liệu chạy dọc mũi tên `.h5-arrow` hoặc `FlowLayout.connect("#flow-svg", ...)`).',
  '   - Trong `window.__seek = function(progress)` gọi `tl.progress(progress)` và `flow.setProgress(progress)` (nếu có FlowLayout).',
].join('\n');

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    mode?: 'resolve' | 'candidates' | 'infographic';
    projectId?: string;
    beatId?: string;
    customQuery?: string;
    limit?: number;
    allowAiImages?: boolean;
    maxBeats?: number;
  };

  // Mode 1: Fast 0-token 4-photo candidate picker for Studio Editor (does not mutate project!)
  if (body.mode === 'candidates') {
    const query = (body.customQuery || '').trim();
    if (!query) {
      return NextResponse.json({ error: 'Vui lòng nhập từ khóa tìm ảnh.' }, { status: 400 });
    }
    const settings = await readStudioSettings();
    const candidates = await searchRealPhotoCandidates(
      query,
      Math.max(1, Math.min(6, body.limit ?? 4)),
      {
        pexelsApiKey: settings.pexelsApiKey,
        pixabayApiKey: settings.pixabayApiKey,
      },
    );
    return NextResponse.json({ candidates });
  }

  if (!body.projectId) {
    return NextResponse.json({ error: 'Thiếu projectId.' }, { status: 400 });
  }
  const project = await getProjectById(body.projectId);
  if (!project) {
    return NextResponse.json({ error: 'Không tìm thấy dự án.' }, { status: 404 });
  }

  const settings = await readStudioSettings();
  const nextAssets: IngestedAsset[] = [...project.assets];
  const nextBeats: VideoBeat[] = [...project.beats];

  // Mode 2: Opt-in Multi-SVG Vector Infographic (DistilBook-style: 3–4 independent bespoke inline <svg> illustrations + GSAP choreography + 100% crisp Vietnamese web fonts)
  if (body.mode === 'infographic') {
    if (!settings.enableAiInfographic) {
      return NextResponse.json(
        {
          error:
            'Chế độ "Infographic Đa-SVG Minh họa" đang TẮT trong Cài đặt AI. Hãy bật công tắc này trong Cài đặt AI để sử dụng.',
          disabled: true,
        },
        { status: 400 },
      );
    }

    const indices: number[] = [];
    if (body.beatId) {
      const idx = nextBeats.findIndex((b) => b.id === body.beatId);
      if (idx !== -1) indices.push(idx);
    } else {
      const cap = Math.max(1, Math.min(nextBeats.length, body.maxBeats ?? settings.infographicMaxBeats ?? 4));
      // Pick evenly distributed non-title conceptual beats for multi-SVG infographic styling
      const eligible = nextBeats
        .map((b, i) => ({ b, i }))
        .filter(({ b, i }) => i > 0 && b.visualMode !== 'title-card');
      const step = Math.max(1, eligible.length / cap);
      for (let k = 0; k < cap && Math.floor(k * step) < eligible.length; k += 1) {
        indices.push(eligible[Math.floor(k * step)].i);
      }
    }

    let generatedCount = 0;
    let lastErrorVi = '';
    for (let i = 0; i < indices.length; i += 2) {
      const slice = indices.slice(i, i + 2);
      const resList = await Promise.all(
        slice.map(async (beatIdx) => {
          const b = nextBeats[beatIdx];
          try {
            const h5Res = await generateH5SceneWithSettings(settings, {
              domain: project.domain,
              projectTitle: project.title,
              aspectRatio: project.aspectRatio,
              themeId: project.themeId,
              artStyleId: project.artStyleId,
              brandPaletteId: project.brandPaletteId,
              beat: b,
              lessonPrompt: project.prompt,
              groundingMode: project.groundingMode,
              sourceExcerpt: b.sourceExcerpt,
              sequence: nextBeats,
              beatIndex: beatIdx,
              totalBeats: nextBeats.length,
              customInstruction: MULTI_SVG_INFOGRAPHIC_DIRECTIVE,
            });
            return { h5Html: h5Res.h5Html, errorVi: '' };
          } catch (err) {
            return {
              h5Html: '',
              errorVi: err instanceof Error ? err.message : 'Lỗi sinh Infographic Đa-SVG.',
            };
          }
        }),
      );
      resList.forEach((res, offset) => {
        const beatIdx = slice[offset];
        if (res.h5Html) {
          nextBeats[beatIdx] = {
            ...nextBeats[beatIdx],
            visualMode: 'h5-scene',
            h5Html: res.h5Html,
            photoOverlay: undefined,
            assetId: undefined,
            imageSource: undefined,
          };
          generatedCount += 1;
        } else if (res.errorVi) {
          lastErrorVi = res.errorVi;
        }
      });
    }

    if (generatedCount === 0) {
      return NextResponse.json(
        { error: lastErrorVi || 'Không sinh được Infographic Đa-SVG cho cảnh đã chọn.' },
        { status: 502 },
      );
    }

    const saved = await updateProjectFromSnapshot(project, {
      assets: nextAssets,
      beats: nextBeats,
    });
    return NextResponse.json({
      project: saved,
      generatedCount,
      messageVi: `Đã dựng xong ${generatedCount} cảnh Infographic Đa-SVG Vector (mỗi màn hình 3–4 hình SVG chuyển động độc lập · 100% chuẩn font tiếng Việt).`,
    });
  }

  let resolvedCount = 0;
  let wikiCount = 0;
  let aiCount = 0;

  const targetIndices: number[] = [];
  if (body.beatId) {
    const idx = nextBeats.findIndex((b) => b.id === body.beatId);
    if (idx !== -1) targetIndices.push(idx);
  } else {
    nextBeats.forEach((b, idx) => {
      // Resolve beats marked image-focus that do NOT already point to a valid uploaded image
      const hasValidAsset = Boolean(
        b.assetId && nextAssets.some((a) => a.id === b.assetId && Boolean(a.dataUrl)),
      );
      if (b.visualMode === 'image-focus' && !hasValidAsset) {
        targetIndices.push(idx);
      }
    });
  }

  // Resolve up to 4 photo beats in parallel (Wikimedia Commons + Openverse CC = 0 token, 0đ!)
  for (let i = 0; i < targetIndices.length; i += 4) {
    const slice = targetIndices.slice(i, i + 4);
    const results = await Promise.all(
      slice.map((beatIdx) => {
        const beat = nextBeats[beatIdx];
        const query =
          (body.beatId && body.customQuery?.trim()) ||
          beat.imageQuery?.trim() ||
          `${project.title} ${beat.title}`;
        return resolvePhotoWaterfall(settings, query, Boolean(body.allowAiImages));
      }),
    );

    results.forEach((resolved, rIdx) => {
      const beatIdx = slice[rIdx];
      if (resolved) {
        nextAssets.push(resolved.asset);
        nextBeats[beatIdx] = {
          ...nextBeats[beatIdx],
          visualMode: 'image-focus',
          assetId: resolved.asset.id,
          photoOverlay: nextBeats[beatIdx].photoOverlay ?? 'canva-split',
          imageSource: resolved.source,
        };
        resolvedCount += 1;
        if (resolved.source !== 'ai-generated') wikiCount += 1;
        else aiCount += 1;
      } else if (!body.beatId) {
        // Graceful fallback: if no photo matched, convert cleanly to diagram-2d so H5 SVG draws it (never blank!)
        nextBeats[beatIdx] = {
          ...nextBeats[beatIdx],
          visualMode: 'diagram-2d',
          assetId: undefined,
        };
      }
    });
  }

  const saved = await updateProjectFromSnapshot(project, {
    assets: nextAssets,
    beats: nextBeats,
  });

  return NextResponse.json({
    project: saved,
    resolvedCount,
    wikiCount,
    aiCount,
  });
}
