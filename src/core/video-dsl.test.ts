import { readLmsTestBundle } from '@/server/read-lms-test-bundle';
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import {
  CORE_VISUAL_BACKGROUNDS,
  LECTURE_DEPTH_PRESETS,
  PROVIDER_PRESETS,
  TITLE_MOTION_OPTIONS,
  VIDEO_THEMES,
  advanceSmoothAudioClock,
  applyThemeToH5Html,
  buildVisualArtStyleSkinCss,
  compileProjectSrt,
  computeSceneTransitionState,
  createStarterReelProject,
  estimateVideoFinOps,
  formatLayerTransformCss,
  formatSrtTime,
  getTotalDurationMs,
  resolveActiveCaption,
  resolveEffectiveVideoTheme,
  resolveLectureDepthPlan,
  resolveOpeningTopicMotif,
  resolveTitleMotionPreset,
  replaceLatexInH5Html,
  stripOuterLatexDelimiters,
  sanitizeBeats,
  sanitizeH5Html,
  splitVietnameseCaptions,
  summarizeProjectTokenUsage,
} from '@/core/video-dsl';
import { H5_MULTIDOMAIN_TEMPLATES } from '@/core/h5-templates';
import { compileSceneDslToH5 } from '@/core/scene-dsl-compiler';
import { DOMAIN_PACKS, isMathOrGeometryTopic, isSketchOrDesignTopic, resolveDomainPack } from '@/core/domain-packs';
import { ingestUploadedFile } from '@/server/document-ingestor';
import { computeAudioHash } from '@/server/tts-ffmpeg';
import { getExportJobProgress } from '@/server/playwright-mp4-renderer';
import { auditH5SceneQuality, suggestH5PromptsWithSettings } from '@/server/h5-generator';
import { buildStandaloneLmsHtml } from '@/server/lms-html-exporter';
import { buildTokenUsageRecord } from '@/server/gemini-optimizer';
import { hasConfiguredLiveAiProvider } from '@/server/studio-settings';
import { buildAgyCliArgs, parseAgyCliJsonOutput, resolveFastAgyModel } from '@/server/agy-cli-bridge';
import {
  compressPagesForBudget,
  stripRepeatedBoilerplate,
} from '@/server/local-doc-compressor';
import sharp from 'sharp';
import { computePhotoRect, hitTestAnnotationHandle } from '@/components/ExplainerCanvasRenderer';
import { scoreRealPhotoCandidate } from '@/server/visual-asset-resolver';
import { shouldEnableInternetRealPhotos } from '@/server/llm-storyboard-engine';
import { readJsonStorage, writeJsonStorage } from '@/server/cloud-storage';
import { BoundedJobQueue } from '@/server/concurrency-queue';
import os from 'node:os';

describe('AI Lecture Video Studio — Core Engine & Ingestor', () => {
  it('splits Vietnamese narration into crisp 3-6 word cues covering full beat duration', () => {
    const narration =
      'Khi các cọc đặt quá sát nhau nhỏ hơn ba lần đường kính, các củ hành áp lực lấn chồng lên nhau tạo thành móng ảo.';
    const cues = splitVietnameseCaptions('b1', narration, 1000, 9000, 6);
    expect(cues.length).toBeGreaterThanOrEqual(4);
    expect(cues[0].startMs).toBe(1000);
    expect(cues[cues.length - 1].endMs).toBe(10000);
    for (let i = 1; i < cues.length; i += 1) {
      expect(cues[i].startMs).toBe(cues[i - 1].endMs);
    }
  });

  it('keeps math operands, reported units and all translated cues when exporting', async () => {
    const text = 'Mặt phẳng z = 2x − 3y trên miền đã cho. Giá phòng là 100 nghìn đồng mỗi đêm.';
    const cues = splitVietnameseCaptions('math',text,0,18000);
    expect(cues.some(c=>c.text.includes('z = 2x − 3y'))).toBe(true);
    expect(cues.some(c=>c.text.includes('100 nghìn đồng'))).toBe(true);
    expect(cues.map(c=>c.text).join(' ')).toBe(text);
    const project=createStarterReelProject();
    const en='Read the occupancy numerator first. Then check the denominator. The final statement must remain visible.';
    project.beats=[{...project.beats[0],narration:'Đọc chỉ số.',narrationEn:en,durationMs:18000}];
    const {compileProjectSubtitles}=await import('./openapi-spec');
    for (const track of [compileProjectSrt(project.beats,6,'bilingual'),compileProjectSubtitles(project,'vtt','bilingual')]) {
      for (const cue of splitVietnameseCaptions('en',en,0,18000,8)) expect(track).toContain(cue.text);
      expect(track).toContain('Đọc chỉ số.');
      expect(track).toMatch(/00:00:18[,.]000/);
    }
  });

  it('formats valid SRT timestamps and compiles full project SRT', () => {
    expect(formatSrtTime(0)).toBe('00:00:00,000');
    expect(formatSrtTime(65_432)).toBe('00:01:05,432');
    const starter = createStarterReelProject();
    const srt = compileProjectSrt(starter.beats, 6);
    expect(srt).toContain('00:00:00,000 --> ');
    expect(srt).toContain('móng ảo');
    expect(getTotalDurationMs(starter.beats)).toBeGreaterThan(40_000);
  });

  it('calculates ultra-low token cost for Gemini Flash and 0 VND for Localhost Ollama', () => {
    const cloud = estimateVideoFinOps({
      durationSec: 150,
      imageCount: 2,
      docChars: 2400,
      providerId: 'gemini',
    });
    expect(cloud.totalTokens).toBeGreaterThan(3500);
    expect(cloud.totalTokens).toBeLessThan(6500);
    expect(cloud.costVnd).toBeGreaterThan(50);
    expect(cloud.costVnd).toBeLessThan(400);
    expect(cloud.isFreeLocal).toBe(false);

    const local = estimateVideoFinOps({
      durationSec: 150,
      imageCount: 2,
      docChars: 2400,
      providerId: 'ollama-local',
    });
    expect(local.costUsd).toBe(0);
    expect(local.costVnd).toBe(0);
    expect(local.isFreeLocal).toBe(true);
  });

  it('clamps out-of-bounds LLM coordinates and sanitizes invalid annotations', () => {
    const beats = sanitizeBeats(
      [
        {
          title: 'Test',
          visualMode: 'image-focus',
          focusX: 1.9,
          focusY: -0.5,
          zoomFrom: 0.2,
          zoomTo: 9.9,
          narration: 'Giải thích trực quan hiện tượng lún móng.',
          annotations: [
            { id: 'a1', type: 'arrow', x: 1.5, y: -0.2, x2: 2.0, y2: 1.4, color: 'invalid' },
          ],
        },
      ],
      'img_1',
    );
    expect(beats).toHaveLength(1);
    expect(beats[0].focusX).toBeLessThanOrEqual(0.96);
    expect(beats[0].focusY).toBeGreaterThanOrEqual(0.04);
    expect(beats[0].zoomFrom).toBe(1);
    expect(beats[0].zoomTo).toBeLessThanOrEqual(2.8);
    expect(beats[0].annotations[0].color).toBe('#C2410C');
  });

  it('extracts PPTX slide text locally at 0 token cost', async () => {
    const zip = new JSZip();
    zip.file(
      'ppt/slides/slide1.xml',
      '<p:sld><a:p><a:t>Chương 1: Tương tác nhóm cọc</a:t></a:p><a:p><a:t>Khoảng cách cọc nhỏ hơn 3D gây lún lệch.</a:t></a:p></p:sld>',
    );
    zip.file(
      'ppt/slides/slide2.xml',
      '<p:sld><a:p><a:t>Giải pháp thiết kế: Giữ S >= 3D đến 4D.</a:t></a:p></p:sld>',
    );
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });

    const assets = await ingestUploadedFile({
      name: 'bai-giang-nen-mong.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      buffer,
    });
    expect(assets).toHaveLength(1);
    expect(assets[0].kind).toBe('slide');
    expect(assets[0].extractedText).toContain('[Slide 1]');
    expect(assets[0].extractedText).toContain('Tương tác nhóm cọc');
    expect(assets[0].extractedText).toContain('[Slide 2]');
  });

  it('sanitizes H5 HTML by stripping external CDNs and ensuring postMessage seek bridge', () => {
    const raw =
      '```html\n<!DOCTYPE html><html><body><script src="https://cdn.evil.test/x.js"></script><script>window.__seek=function(p){};</script></body></html>\n```';
    const clean = sanitizeH5Html(raw);
    expect(clean).not.toContain('cdn.evil.test');
    expect(clean).toContain('window.__seek');
    expect(clean).toContain('__canvas3dSafetyShim');
    expect(clean).toContain('window.__h5SeekBridgeInstalled = true');
    const saved = sanitizeH5Html(clean);
    expect(saved.match(/window\.__h5SeekBridgeInstalled = true/g)).toHaveLength(1);
    const own = '<script>window.addEventListener("message", e => { if (e.data.type === "seek") window.__seek(e.data.progress); });</script>';
    expect(sanitizeH5Html(own)).not.toContain('window.__h5SeekBridgeInstalled = true');
  });

  it('provides 10 valid multi-domain H5 templates including Architecture, Interior, Tourism, and CS', () => {
    expect(H5_MULTIDOMAIN_TEMPLATES.length).toBeGreaterThanOrEqual(10);
    for (const tpl of H5_MULTIDOMAIN_TEMPLATES) {
      const html = tpl.buildHtml({ title: 'Test' });
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('window.__seek');
      expect(html).toContain('message');
    }
  });

  it('resolves all 10 faculty Domain Packs and auto-infers custom majors cleanly', () => {
    expect(DOMAIN_PACKS.length).toBeGreaterThanOrEqual(10);
    expect(resolveDomainPack('Thiết kế Nội thất & Mỹ thuật').id).toBe('interior');
    expect(resolveDomainPack('Du lịch, Nhà hàng & Khách sạn').id).toBe('tourism');
    expect(resolveDomainPack('Kiến trúc & Quy hoạch').id).toBe('architecture');
    expect(resolveDomainPack('Tin học Đại cương & CNTT').id).toBe('cs-general');
    const custom = resolveDomainPack('Âm nhạc Ứng dụng');
    expect(custom.id).toBe('custom-auto');
    expect(custom.labelVi).toBe('Âm nhạc Ứng dụng');
  });

  it('supports 7 color themes (including obsidian-dark), local offline GSAP injection, and bilingual EN+VI subtitles', () => {
    expect(VIDEO_THEMES.length).toBe(7);
    expect(VIDEO_THEMES.some((t) => t.id === 'obsidian-dark')).toBe(true);
    const themed = applyThemeToH5Html(
      '<!DOCTYPE html><html><head></head><body>Hi</body></html>',
      'amber-gold',
      { gsapUrl: 'http://localhost:3100/vendor/gsap.min.js' },
    );
    expect(themed).toContain('#FEF9C3');
    expect(themed).toContain('http://localhost:3100/vendor/gsap.min.js');

    const beat = {
      ...createStarterReelProject().beats[0],
      narration: 'Thuật toán A-Star tìm đường đi ngắn nhất rất nhanh.',
      narrationEn: 'The A-Star algorithm finds the shortest path very quickly.',
    };
    const cap = resolveActiveCaption(beat, 1500, 'bilingual');
    expect(cap.primary.length).toBeGreaterThan(3);
    expect(cap.secondary).toContain('A-Star');

    const srt = compileProjectSrt([beat], 6, 'bilingual');
    expect(srt).toContain('A-Star');
  });

  it('extracts PPTX embedded images in exact slide relationship order', async () => {
    const zip = new JSZip();
    zip.file('ppt/slides/slide1.xml', '<p:sld><a:p><a:t>Mặt bằng kiến trúc</a:t></a:p></p:sld>');
    zip.file(
      'ppt/slides/_rels/slide1.xml.rels',
      '<Relationships><Relationship Id="rId2" Target="../media/image1.png"/></Relationships>',
    );
    // Minimal 1.5KB dummy PNG buffer above the 1KB filter threshold
    const fakePng = Buffer.alloc(1600, 0x89);
    zip.file('ppt/media/image1.png', fakePng);
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });

    const assets = await ingestUploadedFile({
      name: 'kien-truc.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      buffer,
    });
    expect(assets).toHaveLength(2);
    expect(assets[0].kind).toBe('slide');
    expect(assets[0].extractedText).toContain('Ảnh gốc:');
    expect(assets[1].kind).toBe('image');
    expect(assets[1].name).toContain('Slide 1');
    expect(assets[1].dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('enforces modern Microsoft Edge Neural TTS without any macOS say fallback', () => {
    const hash1 = computeAudioHash('Xin chào sinh viên', 'vi-VN-NamMinhNeural', 1.0);
    const hash2 = computeAudioHash('Xin chào sinh viên', 'vi-VN-NamMinhNeural', 1.0, 'msedge96_v3');
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(20);

    const ttsSource = fs.readFileSync(
      path.join(process.cwd(), 'src', 'server', 'tts-ffmpeg.ts'),
      'utf8',
    );
    expect(ttsSource).toContain('api.msedgeservices.com');
    expect(ttsSource).not.toContain("execFileAsync('say'");
    expect(ttsSource).not.toContain('synthesizeWithMacSayFallback');
  });

  it('returns null for unknown MP4 export progress jobs and ships local SFX + BGM assets', () => {
    expect(getExportJobProgress('nonexistent_job_id')).toBeNull();
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'sfx', 'whoosh-soft.mp3'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'bgm', 'ambient-piano.mp3'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'vendor', 'gsap.min.js'))).toBe(true);
  });

  it('injects WCAG contrast guard into dark & light H5 themes without brute-force white SVG text override', () => {
    const sample = '<!DOCTYPE html><html><head></head><body><svg><rect fill="#FFFFFF"/><text fill="#1E293B">9.5</text></svg></body></html>';
    const darkThemed = applyThemeToH5Html(sample, 'midnight-tech', { gsapUrl: '/vendor/gsap.min.js' });
    expect(darkThemed).toContain('studio-contrast-guard');
    expect(darkThemed).toContain('__gsapSeekShim');
    expect(darkThemed).toContain('anchorSvgTargets');
    expect(darkThemed).not.toContain('svg text { fill: #F1F5F9; }');
    expect(darkThemed).not.toContain('origSeek.apply');

    const lightThemed = applyThemeToH5Html(sample, 'cream-editorial');
    expect(lightThemed).toContain('studio-contrast-guard');
  });

  it('auto-detects Solar System topic without hijacking to Architecture and forces 100% H5 when no photo uploaded', () => {
    const autoSolar = resolveDomainPack('auto', 'làm bài giảng hệ mặt trời của chúng ta');
    expect(autoSolar.id).toBe('custom-auto');
    expect(autoSolar.photoSceneRatio).toBe(0);

    // Without uploaded image, orphan image-focus beats must convert to diagram-2d (100% H5)
    const noPhotoBeats = sanitizeBeats(
      [
        {
          title: 'Mặt trời',
          visualMode: 'image-focus',
          narration: 'Mặt trời là ngôi sao trung tâm của hệ mặt trời.',
          annotations: [
            { id: '1', type: 'callout', x: 0.5, y: 0.4, label: 'Mặt trời', color: '#F59E0B' },
            { id: '2', type: 'callout', x: 0.5, y: 0.41, label: 'Mặt trời', color: '#F59E0B' },
          ],
        },
      ],
      undefined,
    );
    expect(noPhotoBeats[0].visualMode).toBe('h5-scene');
    expect(noPhotoBeats[0].annotations).toHaveLength(1);

    // With uploaded photo, repeated annotation labels on consecutive beats using same photo are deduplicated
    const photoBeats = sanitizeBeats(
      [
        {
          title: 'Cảnh 1',
          visualMode: 'image-focus',
          assetId: 'img_1',
          narration: 'Quan sát phần mái của công trình.',
          annotations: [{ id: 'a1', type: 'arrow', x: 0.3, y: 0.3, x2: 0.5, y2: 0.4, label: 'Phần mái', color: '#DC2626' }],
        },
        {
          title: 'Cảnh 2',
          visualMode: 'image-focus',
          assetId: 'img_1',
          narration: 'Tiếp tục quan sát phần chân cột.',
          annotations: [
            { id: 'a2', type: 'arrow', x: 0.3, y: 0.3, x2: 0.5, y2: 0.4, label: 'Phần mái', color: '#DC2626' },
            { id: 'a3', type: 'callout', x: 0.6, y: 0.6, label: 'Chân cột', color: '#2563EB' },
          ],
        },
      ],
      'img_1',
    );
    expect(photoBeats[1].annotations).toHaveLength(1);
    expect(photoBeats[1].annotations[0].label).toBe('Chân cột');
  });

  it('generates 3 tailored Vietnamese H5 prompt suggestions for any scene', async () => {
    const starter = createStarterReelProject();
    const res = await suggestH5PromptsWithSettings(
      {
        providerId: 'demo',
        model: 'demo',
        apiKey: '',
        baseUrl: '',
        temperature: 0.7,
        updatedAt: new Date().toISOString(),
      },
      {
        domain: 'Tin học Đại cương',
        projectTitle: 'Thuật toán Dijkstra',
        aspectRatio: '16:9',
        beat: starter.beats[0],
      },
    );
    expect(res.suggestions).toHaveLength(3);
    for (const s of res.suggestions) {
      expect(s.label.length).toBeGreaterThan(3);
      expect(s.prompt.length).toBeGreaterThan(20);
    }
  });

  it('ships offline KaTeX + MathViz 2D/3D engine and auto-detects Mathematics & Spatial Geometry topics', () => {
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'vendor', 'katex', 'katex.min.js'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'vendor', 'katex', 'katex.min.css'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'vendor', 'math-engine.js'))).toBe(true);

    expect(isMathOrGeometryTopic('Tính thể tích hình chóp S.ABCD trong không gian Oxyz')).toBe(true);
    expect(isMathOrGeometryTopic('Ý nghĩa hình học của đạo hàm và tích phân Riemann')).toBe(true);
    const mathPack = resolveDomainPack('auto', 'Ý nghĩa hình học của đạo hàm và thể tích hình chóp S.ABCD trong không gian Oxyz');
    expect(mathPack.id).toBe('mathematics');
    expect(mathPack.photoSceneRatio).toBe(0);

    const mathHtml = '<!DOCTYPE html><html><head></head><body><script>MathViz.createCamera3D({});</script></body></html>';
    const injected = applyThemeToH5Html(mathHtml, 'midnight-tech', {
      gsapUrl: 'http://localhost:3100/vendor/gsap.min.js',
      mathVendorBaseUrl: 'http://localhost:3100/vendor',
    });
    expect(injected).toContain('/vendor/katex/katex.min.css');
    expect(injected).toContain('/vendor/katex/katex.min.js');
    expect(injected).toContain('/vendor/math-engine.js');
  });

  it('ships offline Rough.js + SketchViz engine and auto-detects Architecture & Graphic Sketch topics', () => {
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'vendor', 'rough.js'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'vendor', 'sketch-engine.js'))).toBe(true);

    expect(isSketchOrDesignTopic('Phác thảo kiến trúc: Phối cảnh 2 điểm tụ và gạch bóng đổ')).toBe(true);
    expect(isSketchOrDesignTopic('Thiết kế đồ họa: Tỷ lệ vàng Fibonacci và bố cục chữ')).toBe(true);

    const sketchHtml = '<!DOCTYPE html><html><head></head><body><script>const rc = SketchViz.create(svg);</script></body></html>';
    const injected = applyThemeToH5Html(sketchHtml, 'cream-editorial', {
      gsapUrl: 'http://localhost:3100/vendor/gsap.min.js',
      mathVendorBaseUrl: 'http://localhost:3100/vendor',
    });
    expect(injected).toContain('/vendor/rough.js');
    expect(injected).toContain('/vendor/sketch-engine.js');
  });

  it('injects zero-clip responsive auto-fit engine (16:9 & 9:16) and exports standalone offline LMS HTML5 player', async () => {
    const sampleH5 = '<!DOCTYPE html><html><head></head><body><div class="stage"><h1>Demo</h1><svg viewBox="0 0 960 430"></svg></div><script>window.__seek=function(){};</script></body></html>';
    const fit169 = applyThemeToH5Html(sampleH5, 'midnight-tech', {
      gsapUrl: 'http://localhost:3100/vendor/gsap.min.js',
      aspectRatio: '16:9',
      subtitleBottomPct: 3,
    });
    const fit916 = applyThemeToH5Html(sampleH5, 'midnight-tech', {
      gsapUrl: 'http://localhost:3100/vendor/gsap.min.js',
      aspectRatio: '9:16',
      subtitleBottomPct: 3,
    });
    expect(fit169).toContain('studio-responsive-fit');
    expect(fit169).toContain('data-studio-aspect="16:9"');
    expect(fit916).toContain('data-studio-aspect="9:16"');
    expect(fit916).toContain('applyPortraitReflow');

    const proj = createStarterReelProject();
    proj.beats[1].visualMode = 'h5-scene';
    proj.beats[1].h5Html = sampleH5;
    const lms = await buildStandaloneLmsHtml(proj);
    expect(lms.fileName.endsWith('-lms.html')).toBe(true);
    expect(lms.sizeBytes).toBeGreaterThan(20_000);
    expect(lms.html).toContain('__LMS_PLAYER__');
    expect(lms.html).toContain('btn-ratio-916');
    expect(lms.html).toContain('btn-ratio-169');
    const scene = readLmsTestBundle(lms.html).scene(proj.beats[1].id);
    expect(scene).toContain('studio-responsive-fit');
    expect(scene).toContain('applyPortraitReflow');
    expect(scene).not.toContain('cdn.jsdelivr.net');
    expect(lms.html).not.toContain('cdn.jsdelivr.net');
  });

  it('tracks cumulative per-project token/VND ledger and applies Google 75% cached-input discount', () => {
    const geminiSettings = {
      providerId: 'gemini' as const,
      model: 'gemini-2.5-flash',
      baseUrl: '',
      apiKey: 'AIzaTest',
      temperature: 0.4,
      updatedAt: new Date().toISOString(),
    };
    const recStory = buildTokenUsageRecord({
      settings: geminiSettings,
      inputTokens: 2000,
      outputTokens: 800,
      thinkingTokens: 200,
      stage: 'storyboard',
      note: 'Kịch bản 8 cảnh',
    });
    const recH5 = buildTokenUsageRecord({
      settings: geminiSettings,
      inputTokens: 12000,
      cachedInputTokens: 9000,
      outputTokens: 6000,
      thinkingTokens: 1000,
      stage: 'h5',
      note: 'Vẽ H5 7 cảnh',
    });
    const recNoCache = buildTokenUsageRecord({
      settings: geminiSettings,
      inputTokens: 12000,
      cachedInputTokens: 0,
      outputTokens: 6000,
      thinkingTokens: 1000,
      stage: 'h5',
      note: 'Vẽ H5 không cache',
    });

    expect(recH5.costUsd).toBeLessThan(recNoCache.costUsd);
    const summary = summarizeProjectTokenUsage({
      tokenHistory: [recStory, recH5],
      lastTokenUsage: recH5,
    });
    expect(summary.callCount).toBe(2);
    expect(summary.cachedInputTokens).toBe(9000);
    expect(summary.storyboardVnd).toBe(recStory.costVnd);
    expect(summary.h5Vnd).toBe(recH5.costVnd);
    expect(summary.costVnd).toBe(recStory.costVnd + recH5.costVnd);
  });

  it('locks PhotoRect to sharp image bounds on 9:16 and accurately hit-tests annotation drag/resize handles', () => {
    const rect916 = computePhotoRect(1200, 900, 540, 960, { focusX: 0.5, focusY: 0.5 }, 1.0);
    expect(rect916.isLetterboxed).toBe(true);
    expect(rect916.y).toBeGreaterThanOrEqual(70);
    expect(rect916.y + rect916.h).toBeLessThanOrEqual(630);

    // 4:3 chart/photo on 16:9 at zoom=1.0 fits cleanly uncropped inside safe bounds (zero top/bottom clipping!)
    const rect43on169 = computePhotoRect(1200, 900, 960, 540, { focusX: 0.5, focusY: 0.5 }, 1.0);
    expect(rect43on169.isLetterboxed).toBe(true);
    expect(rect43on169.y).toBeGreaterThanOrEqual(40);
    expect(rect43on169.y + rect43on169.h).toBeLessThanOrEqual(500);

    // Pure 16:9 photo on 16:9 stays full-bleed edge-to-edge
    const rect169 = computePhotoRect(1920, 1080, 960, 540, { focusX: 0.5, focusY: 0.5 }, 1.0);
    expect(rect169.isLetterboxed).toBe(false);
    expect(rect169.w).toBeGreaterThanOrEqual(960);

    const anns = [
      { id: 'box1', type: 'dashedBox' as const, x: 0.2, y: 0.3, w: 0.4, h: 0.25, label: 'Cửa sổ băng ngang', color: '#16A34A' },
      { id: 'arr1', type: 'arrow' as const, x: 0.15, y: 0.8, x2: 0.45, y2: 0.65, label: 'Cột Pilotis', color: '#2563EB' },
      { id: 'spot1', type: 'spotlight' as const, x: 0.78, y: 0.4, radius: 0.12, label: 'Vòm mái', color: '#EA580C' },
    ];
    const minSide = Math.min(540, 960);

    // Hit top-left & bottom-right corners and center body of dashedBox
    const tlHit = hitTestAnnotationHandle(rect916.x + 0.2 * rect916.w, rect916.y + 0.3 * rect916.h, anns, rect916, minSide);
    expect(tlHit).toEqual({ id: 'box1', part: 'tl' });

    const brHit = hitTestAnnotationHandle(rect916.x + 0.6 * rect916.w, rect916.y + 0.55 * rect916.h, anns, rect916, minSide);
    expect(brHit).toEqual({ id: 'box1', part: 'br' });

    const moveHit = hitTestAnnotationHandle(rect916.x + 0.4 * rect916.w, rect916.y + 0.42 * rect916.h, anns, rect916, minSide);
    expect(moveHit).toEqual({ id: 'box1', part: 'move' });

    // Hit arrow origin & tip
    const arrOrigin = hitTestAnnotationHandle(rect916.x + 0.15 * rect916.w, rect916.y + 0.8 * rect916.h, anns, rect916, minSide);
    expect(arrOrigin).toEqual({ id: 'arr1', part: 'origin' });

    const arrTip = hitTestAnnotationHandle(rect916.x + 0.45 * rect916.w, rect916.y + 0.65 * rect916.h, anns, rect916, minSide);
    expect(arrTip).toEqual({ id: 'arr1', part: 'tip' });

    // Hit spotlight radius handle on right rim
    const refMin = Math.min(rect916.w, rect916.h);
    const spotRadius = hitTestAnnotationHandle(
      rect916.x + 0.78 * rect916.w + 0.12 * refMin,
      rect916.y + 0.4 * rect916.h,
      anns,
      rect916,
      minSide,
    );
    expect(spotRadius).toEqual({ id: 'spot1', part: 'radius' });
  });

  it('exports all 7 analytical photo overlays and PhotoRect coordinate locking into standalone LMS HTML', async () => {
    const proj = createStarterReelProject();
    proj.beats[1].visualMode = 'image-focus';
    proj.beats[1].photoOverlay = 'sun-wind-analysis';
    const lms = await buildStandaloneLmsHtml(proj);
    expect(lms.html).toContain('computePhotoRect');
    expect(lms.html).toContain('golden-ratio');
    expect(lms.html).toContain('sun-wind-analysis');
    expect(lms.html).toContain('color-palette-60-30-10');
    expect(lms.html).toContain('before-after-split');
    expect(lms.html).toContain('landmark-hud');
    expect(lms.html).toContain('technical-scan');
  });

  it('resolves all 4 pedagogical depth tiers (Summary / Balanced / In-depth / Comprehensive) and scales Comprehensive dynamically with materials', () => {
    expect(LECTURE_DEPTH_PRESETS).toHaveLength(4);

    const summary = resolveLectureDepthPlan({ depthPreset: 'summary' });
    const balanced = resolveLectureDepthPlan({ depthPreset: 'balanced' });
    const inDepth = resolveLectureDepthPlan({ depthPreset: 'in-depth' });
    expect(summary.effectiveDurationSec).toBeLessThan(balanced.effectiveDurationSec);
    expect(balanced.effectiveDurationSec).toBeLessThan(inDepth.effectiveDurationSec);
    expect(inDepth.targetBeats).toBeGreaterThanOrEqual(16);

    const compLight = resolveLectureDepthPlan({ depthPreset: 'comprehensive', docChars: 0, imageCount: 0 });
    const compHeavy = resolveLectureDepthPlan({ depthPreset: 'comprehensive', docChars: 6500, imageCount: 3 });
    expect(compHeavy.effectiveDurationSec).toBeGreaterThan(compLight.effectiveDurationSec);
    expect(compHeavy.effectiveDurationSec).toBeLessThanOrEqual(570);

    const costInDepth = estimateVideoFinOps({
      durationSec: 420,
      imageCount: 2,
      docChars: 4000,
      providerId: 'gemini',
    });
    const costSummary = estimateVideoFinOps({
      durationSec: 120,
      imageCount: 2,
      docChars: 4000,
      providerId: 'gemini',
    });
    expect(costInDepth.outputTokens).toBeGreaterThan(costSummary.outputTokens);
  });

  it('resolves 8 distinct pro opening layouts & topic motifs even within the same faculty', async () => {
    expect(TITLE_MOTION_OPTIONS).toHaveLength(9); // auto + 8 big-studio opening layouts

    // Explicit legacy & pro overrides always honored
    expect(resolveTitleMotionPreset({ preset: 'finance-wave', domain: 'Kiến trúc' })).toBe('finance-wave');
    expect(resolveTitleMotionPreset({ preset: 'netflix-cinema-239', domain: 'CNTT' })).toBe('netflix-cinema-239');

    // 4 different CS topics automatically pick 4 DIFFERENT pro opening layouts!
    const nodePreset = resolveTitleMotionPreset({ preset: 'auto', domain: 'CNTT', title: 'Node.js: Sức Mạnh JavaScript Phía Server', seed: 'p1' });
    const idsPreset = resolveTitleMotionPreset({ preset: 'auto', domain: 'CNTT', title: 'Causal-IDS: Phát hiện xâm nhập mạng', seed: 'p2' });
    const llmPreset = resolveTitleMotionPreset({ preset: 'auto', domain: 'CNTT', title: 'Unsloth: Tối Ưu Hóa Tinh Chỉnh LLM', seed: 'p3' });
    const sqlPreset = resolveTitleMotionPreset({ preset: 'auto', domain: 'CNTT', title: 'Hệ Quản Trị Cơ Sở Dữ Liệu SQL Server', seed: 'p4' });
    expect(new Set([nodePreset, idsPreset, llmPreset, sqlPreset]).size).toBe(4);
    expect(nodePreset).toBe('fireship-terminal');
    expect(idsPreset).toBe('vox-editorial-split');
    expect(llmPreset).toBe('apple-keynote-kinetic');
    expect(sqlPreset).toBe('swiss-bauhaus-grid');

    // Distinct topic motifs inside Medical / Architecture / Finance
    expect(resolveOpeningTopicMotif('Y khoa', 'Kỳ tích quả tim con người')).toBe('ecg-heartbeat');
    expect(resolveOpeningTopicMotif('Sinh học', 'Cấu trúc chuỗi xoắn kép ADN')).toBe('dna-helix');
    expect(resolveOpeningTopicMotif('Xây dựng', 'Nguyên lý thiết kế cầu LRFD')).toBe('cad-blueprint');
    expect(resolveOpeningTopicMotif('Kinh tế', 'Cung tiền M2 và Lạm phát')).toBe('finance-candles');

    // Exported LMS HTML contains the new pro opening layout engine
    const proj = createStarterReelProject();
    proj.beats[0].visualMode = 'title-card';
    proj.beats[0].titleMotionPreset = 'fireship-terminal';
    const lms = await buildStandaloneLmsHtml(proj);
    expect(lms.html).toContain('fireship-terminal');
    expect(lms.html).toContain('vox-editorial-split');
    expect(lms.html).toContain('arch-blueprint-sheet');
  });

  it('registers antigravity-cli provider without requiring an API key and parses agy JSON envelopes cleanly', () => {
    const agyPreset = PROVIDER_PRESETS.find((p) => p.id === 'antigravity-cli');
    expect(agyPreset).toBeDefined();
    expect(agyPreset?.supportsVision).toBe(true);
    expect(agyPreset?.category).toBe('localhost');

    expect(
      hasConfiguredLiveAiProvider({
        providerId: 'antigravity-cli',
        baseUrl: 'agy',
        model: 'gemini-4-neon-medium',
        apiKey: '',
        temperature: 0.4,
        updatedAt: new Date().toISOString(),
      }),
    ).toBe(true);

    const parsed = parseAgyCliJsonOutput(
      'Fetching session...\n{"status":"SUCCESS","response":"{\\"ok\\":true}","usage":{"input_tokens":1200,"output_tokens":340,"thinking_tokens":20}}',
    );
    expect(parsed?.status).toBe('SUCCESS');
    expect(parsed?.response).toBe('{"ok":true}');
    expect(parsed?.usage?.output_tokens).toBe(340);

    // Must omit --effort when model already encodes effort suffix (-high / -low / -xhigh)
    const highArgs = buildAgyCliArgs({ prompt: 'hi', model: 'gemini-4-neon-high', effort: 'medium', timeoutSec: 60 });
    expect(highArgs).toContain('--model');
    expect(highArgs).toContain('gemini-4-neon-high');
    expect(highArgs).not.toContain('--effort');

    const orchArgs = buildAgyCliArgs({ prompt: 'hi', model: 'gemini-pro-orchestrator', effort: 'low', timeoutSec: 60 });
    expect(orchArgs).toContain('--effort');
    expect(orchArgs).toContain('low');

    // Fast H5 routing switches Gemini 4 Neon/Carbon/Hydrogen to ultra-fast gemini-4-hydrogen-low (3-5x faster!)
    for (const level of ['low','medium','high','xhigh']) {
      const model='gemini-helium-'+level;
      expect(resolveFastAgyModel(model)).toBe(model);
      expect(buildAgyCliArgs({prompt:'test',model,effort:'low',timeoutSec:30})).not.toContain('--effort');
    }
    expect(resolveFastAgyModel('gemini-4-neon-high')).toBe('gemini-4-hydrogen-low');
    expect(resolveFastAgyModel('gemini-4-carbon-xhigh')).toBe('gemini-4-hydrogen-low');
    expect(resolveFastAgyModel('gemini-pro-orchestrator')).toBe('gemini-pro-orchestrator');
  });

  it('strips repeated headers/footers/references and uses 0-token BM25 to retrieve deep chapters from 30-page docs', () => {
    const pages = Array.from({ length: 30 }, (_, idx) => {
      const n = idx + 1;
      if (n === 25) {
        return `Đại học Kinh tế Quốc dân — Giáo trình Kinh tế Tiền tệ\nChương 25: Nghiệp vụ Thị trường Mở (OMO) & Điều tiết Lãi suất\nNHTW bán tín phiếu để hút cung tiền M2, công thức M × V = P × Y giữ CPI < 4.0%.\nTrang ${n} / 30`;
      }
      if (n === 29) {
        return `Đại học Kinh tế Quốc dân — Giáo trình Kinh tế Tiền tệ\nTài liệu tham khảo\n1. Mankiw (2024) Macroeconomics.\nTrang ${n} / 30`;
      }
      return `Đại học Kinh tế Quốc dân — Giáo trình Kinh tế Tiền tệ\nChương ${n}: Nội dung tổng quan lịch sử kinh tế học phần ${n}. ${'Phân tích diễn biến thị trường giai đoạn cũ rất chi tiết. '.repeat(14)}\nTrang ${n} / 30`;
    });

    const cleaned = stripRepeatedBoilerplate(pages);
    expect(cleaned.removedLinesCount).toBeGreaterThanOrEqual(55);
    expect(cleaned.cleanedPages.join('\n')).not.toContain('Đại học Kinh tế Quốc dân');
    expect(cleaned.cleanedPages.join('\n')).not.toContain('Mankiw (2024)');
    expect(cleaned.cleanedPages[24]).toContain('Nghiệp vụ Thị trường Mở (OMO)');

    const compressed = compressPagesForBudget({
      pages: cleaned.cleanedPages,
      prompt: 'Giải thích Nghiệp vụ Thị trường Mở OMO và phương trình Fisher',
      maxChars: 3800,
    });
    expect(compressed.finalChars).toBeLessThanOrEqual(3800);
    expect(compressed.savedPct).toBeGreaterThan(50);
    // Chapter 25 MUST survive even though it is near the end of a 30-page textbook!
    expect(compressed.condensedText).toContain('Nghiệp vụ Thị trường Mở (OMO)');
  });

  it('extracts PPTX notes and preserves original chart and small image bytes, deduplicating exact copies', async () => {
    const realChartPng = await sharp({
      create: { width: 1200, height: 700, channels: 3, background: { r: 30, g: 64, b: 175 } },
    })
      .png()
      .toBuffer();
    const tinyLogoPng = await sharp({
      create: { width: 80, height: 80, channels: 3, background: { r: 220, g: 38, b: 38 } },
    })
      .png()
      .toBuffer();

    const zip = new JSZip();
    zip.file('ppt/slides/slide1.xml', '<p:sld><a:p><a:t>Slide 1: Cung tiền M2</a:t></a:p></p:sld>');
    zip.file(
      'ppt/slides/_rels/slide1.xml.rels',
      '<Relationships><Relationship Id="rId1" Target="../media/chart1.png"/><Relationship Id="rId2" Target="../media/logo.png"/><Relationship Id="rId3" Target="../notesSlides/notesSlide1.xml"/></Relationships>',
    );
    zip.file(
      'ppt/notesSlides/notesSlide1.xml',
      '<p:notes><a:p><a:t>Nhấn mạnh cho sinh viên sự khác biệt giữa M1 và M2 tại Việt Nam.</a:t></a:p></p:notes>',
    );
    zip.file('ppt/media/chart1.png', realChartPng);
    zip.file('ppt/media/chart1_dup.png', realChartPng); // Exact duplicate of chart1
    zip.file('ppt/media/logo.png', tinyLogoPng); // Small images may carry source content.

    const buf = await zip.generateAsync({ type: 'nodebuffer' });
    const assets = await ingestUploadedFile({
      name: 'tien-te-speaker-notes.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      buffer: buf,
    });

    const slideAsset = assets.find((a) => a.kind === 'slide');
    const imgAssets = assets.filter((a) => a.kind === 'image');
    expect(slideAsset?.extractedText).toContain('Ghi chú giảng viên:');
    expect(slideAsset?.extractedText).toContain('M1 và M2 tại Việt Nam');
    expect(slideAsset?.compressionStats?.speakerNotesCount).toBe(1);
    expect(slideAsset?.compressionStats?.droppedNoiseImages).toBe(0);
    expect(imgAssets).toHaveLength(2);
    expect(imgAssets[0].mimeType).toBe('image/png');
    expect(Buffer.from(imgAssets[0].dataUrl!.split(',')[1], 'base64')).toEqual(realChartPng);
    expect(Buffer.from(imgAssets[1].dataUrl!.split(',')[1], 'base64')).toEqual(tinyLogoPng);
    for (const img of imgAssets) expect(slideAsset?.extractedText).toContain(img.id);
  });

  it('repairs hallucinated/index/filename assetIds and clamps dashedBox bounds in sanitizeBeats', () => {
    const validImages = [
      { id: 'asset_chart_m2', name: 'chart_cpi_m2.png' },
      { id: 'asset_tools_3', name: 'chart_policy_tools.png' },
    ];
    const beats = sanitizeBeats(
      [
        {
          title: 'Index ref',
          visualMode: 'image-focus',
          assetId: 'Ảnh 2',
          narration: 'Quan sát biểu đồ 3 công cụ của NHTW.',
          annotations: [
            { id: 'b1', type: 'dashedBox', x: 0.85, y: 0.82, w: 0.35, h: 0.3, label: 'OMO', color: '#2563EB' },
          ],
        },
        {
          title: 'Filename ref',
          visualMode: 'image-focus',
          assetId: 'chart_cpi_m2.png',
          narration: 'Tăng trưởng cung tiền M2 và CPI.',
        },
        {
          title: 'Hallucinated ID ref',
          visualMode: 'image-focus',
          assetId: 'ghost_nonexistent_id',
          narration: 'Phân tích bổ sung.',
        },
      ],
      validImages[0].id,
      1.0,
      validImages,
    );

    expect(beats[0].assetId).toBe('asset_tools_3');
    expect(beats[0].annotations[0].x + (beats[0].annotations[0].w ?? 0)).toBeLessThanOrEqual(0.97);
    expect(beats[0].annotations[0].y + (beats[0].annotations[0].h ?? 0)).toBeLessThanOrEqual(0.9);
    expect(beats[1].assetId).toBe('asset_chart_m2');
    expect(beats[2].assetId).toBe('asset_chart_m2');
  });

  it('guards GSAP SVG pixel transformOrigin drift and stop-opacity contrast compositing in applyThemeToH5Html', () => {
    const buggySvgH5 = `<!DOCTYPE html><html><head></head><body><svg viewBox="0 0 520 390"><defs><linearGradient id="g1"><stop offset="0%" stop-color="#FBBF24" stop-opacity="0.24"/></linearGradient></defs><rect x="40" y="26" width="250" height="316" fill="#111827"/><rect id="hl" x="78" y="84" width="80" height="226" fill="url(#g1)"/><text id="res" x="224" y="298" fill="#38BDF8">9</text></svg><script>gsap.fromTo("#res",{scale:0.5},{scale:1,transformOrigin:"224px 280px"});window.__seek=function(){};</script></body></html>`;
    const guarded = applyThemeToH5Html(buggySvgH5, 'midnight-tech', {
      gsapUrl: 'http://localhost:3100/vendor/gsap.min.js',
      aspectRatio: '9:16',
    });
    expect(guarded).toContain('hasLargePx');
    expect(guarded).toContain("copy.transformOrigin = '50% 50%'");
    expect(guarded).toContain('stop-opacity');
    expect(guarded).toContain('accBg = blendOver(sh.rgba, accBg)');
  });

  it('scores real photo candidates cleanly (rejects logos/maps/scans, prefers crisp landscape photos) and routes hybrid visualMixMode', async () => {
    const goodPhoto = scoreRealPhotoCandidate({
      title: 'File:Hoi An Ancient Town yellow architecture houses.jpg',
      query: 'Hoi An ancient town yellow architecture',
      width: 1600,
      height: 1000,
      mime: 'image/jpeg',
    });
    const badLogo = scoreRealPhotoCandidate({
      title: 'File:Vietnam coat of arms logo.png',
      query: 'Hoi An ancient town',
      width: 1200,
      height: 1200,
      mime: 'image/png',
    });
    const badMap = scoreRealPhotoCandidate({
      title: 'File:Hoi An administrative map scan page 1.jpg',
      query: 'Hoi An ancient town',
      width: 1400,
      height: 1000,
      mime: 'image/jpeg',
    });
    const tinyThumb = scoreRealPhotoCandidate({
      title: 'File:Hoi An.jpg',
      query: 'Hoi An',
      width: 320,
      height: 200,
      mime: 'image/jpeg',
    });

    expect(goodPhoto).toBeGreaterThan(50);
    expect(badLogo).toBeLessThan(0);
    expect(badMap).toBeLessThan(0);
    expect(tinyThumb).toBeLessThan(0);

    // Pure math in auto-hybrid stays 100% H5 (no random internet photos!)
    expect(
      shouldEnableInternetRealPhotos({
        visualMixMode: 'auto-hybrid',
        domain: 'Toán học',
        prompt: 'Giáo án Toán lớp 2 Tuần 3 phép cộng trừ không nhớ phạm vi 100',
        hasUploadedImages: false,
      }),
    ).toBe(false);

    // Default auto-hybrid keeps Architecture / Academic lectures 100% animated H5 unless real photos are explicitly requested
    expect(
      shouldEnableInternetRealPhotos({
        visualMixMode: 'auto-hybrid',
        domain: 'auto',
        prompt: 'Kiến trúc Phố cổ Hội An và giải pháp thông gió tự nhiên nhà ống nhiệt đới',
        hasUploadedImages: false,
      }),
    ).toBe(false);
    expect(
      shouldEnableInternetRealPhotos({
        visualMixMode: 'auto-hybrid',
        domain: 'auto',
        prompt: 'Kiến trúc Phố cổ Hội An có chèn ảnh thật chụp thực tế',
        hasUploadedImages: false,
      }),
    ).toBe(true);

    // Explicit pure-h5 disables internet photos even for Architecture
    expect(
      shouldEnableInternetRealPhotos({
        visualMixMode: 'pure-h5',
        domain: 'Kiến trúc & Nội thất',
        prompt: 'Kiến trúc Phố cổ Hội An',
        hasUploadedImages: false,
      }),
    ).toBe(false);

    // Explicit photo-canva enables internet photos even for abstract topics
    expect(
      shouldEnableInternetRealPhotos({
        visualMixMode: 'photo-canva',
        domain: 'Kinh tế',
        prompt: 'Lạm phát và chính sách tiền tệ',
        hasUploadedImages: false,
      }),
    ).toBe(true);

    // sanitizeBeats preserves pending image-focus + canva-split when allowPendingPhotoQuery=true
    const hybridBeats = sanitizeBeats(
      [
        {
          title: 'Kiến trúc nhà cổ Hội An',
          visualMode: 'image-focus',
          photoOverlay: 'canva-split',
          imageQuery: 'Hoi An ancient town yellow architecture Vietnam',
          diagramLabels: ['Mái ngói âm dương', 'Tường vàng chống nóng', 'Thông gió sân trong'],
          narration: 'Kiến trúc nhà cổ Hội An kết hợp hài hòa giữa mái ngói âm dương và sân trong thông gió.',
        },
      ],
      undefined,
      1.0,
      [],
      true,
    );
    expect(hybridBeats[0].visualMode).toBe('image-focus');
    expect(hybridBeats[0].photoOverlay).toBe('canva-split');
    expect(hybridBeats[0].imageQuery).toBe('Hoi An ancient town yellow architecture Vietnam');

    // LMS HTML exporter ships the 1:1 Canva Split renderer
    const proj = createStarterReelProject();
    proj.beats[0].photoOverlay = 'canva-split';
    const lms = await buildStandaloneLmsHtml(proj);
    expect(lms.html).toContain("overlayMode === 'canva-split'");
    expect(lms.html).toContain('Ảnh thực tế');
  });

  it('splits Japanese space-free captions cleanly and supports EN, JA, VI+EN, VI+JA across Canvas, SRT, and LMS HTML', async () => {
    const jpText = 'ホイアンの古民家は、中庭の吹き抜けによる煙突効果で熱い空気を排出し、涼しい風を取り込みます。';
    const jpCues = splitVietnameseCaptions('b_jp', jpText, 0, 7000, 6);
    expect(jpCues.length).toBeGreaterThanOrEqual(3);
    for (const c of jpCues) {
      expect(c.text.length).toBeLessThanOrEqual(20);
    }

    const proj = createStarterReelProject();
    proj.beats[0].narrationEn = 'Hoi An shophouses cool naturally using a central courtyard stack effect.';
    proj.beats[0].narrationJa = jpText;
    proj.subtitleMode = 'bilingual-ja';

    const capJaOnly = resolveActiveCaption(proj.beats[0], 1000, 'ja', 6);
    expect(capJaOnly.primary).toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
    expect(capJaOnly.secondary).toBeUndefined();

    const capBiJa = resolveActiveCaption(proj.beats[0], 1000, 'bilingual-ja', 6);
    expect(capBiJa.primary.length).toBeGreaterThan(2);
    expect(capBiJa.secondary).toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);

    const srtJa = compileProjectSrt([proj.beats[0]], 6, 'ja');
    expect(srtJa).toContain('ホイアン');

    const srtBiJa = compileProjectSrt([proj.beats[0]], 6, 'bilingual-ja');
    expect(srtBiJa).toContain('ホイアン');

    const lms = await buildStandaloneLmsHtml(proj);
    expect(lms.html).toContain('jaCues');
    expect(lms.html).toContain('bilingual-ja');
    expect(lms.html).toContain('ホイアン');
    expect(lms.html).toContain('setSubtitleMode');
    expect(lms.html).toContain('sub-menu');
    expect(lms.html).toContain('availableSubModes');
  });

  it('writes JSON atomically with rolling .backup.json auto-recovery and injects SVG box text-fit guard', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-atomic-test-'));
    const storeFile = path.join(tmpDir, 'projects.json');
    try {
      // 1. Write v1, then v2 -> v1 is preserved in .backup.json
      await writeJsonStorage(storeFile, 'test-store', { projects: [{ id: 'p1' }, { id: 'p2' }] });
      await writeJsonStorage(storeFile, 'test-store', { projects: [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }] });
      expect(fs.existsSync(`${storeFile}.backup.json`)).toBe(true);

      // 2. Simulate truncated/corrupt primary file -> readJsonStorage MUST recover from backup instead of returning null!
      fs.writeFileSync(storeFile, '{"projects": [{"id": "trunc', 'utf8');
      const recovered = await readJsonStorage<{ projects: Array<{ id: string }> }>(storeFile, 'test-store');
      expect(recovered?.projects.length).toBeGreaterThanOrEqual(2);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    // 3. Verify applyThemeToH5Html injects fitSvgTextInsideBoxes guard
    const sampleBoxH5 = '<!DOCTYPE html><html><head></head><body><svg viewBox="0 0 200 120"><rect x="60" y="30" width="60" height="50" rx="8" fill="#F59E0B"/><text x="90" y="60" text-anchor="middle" font-size="18">18 - 9 = 9</text></svg><script>window.__seek=function(){};</script></body></html>';
    const guarded = applyThemeToH5Html(sampleBoxH5, 'midnight-tech');
    expect(guarded).toContain('fitSvgTextInsideBoxes');
  });

  it('enforces bounded FIFO concurrency queue limits and reports live queue positions & telemetry', async () => {
    const q = new BoundedJobQueue('test-mp4', 2);
    let running = 0;
    let peak = 0;
    const queuedPositions: number[] = [];

    const results = await Promise.all(
      [1, 2, 3, 4, 5].map((id) =>
        q.enqueue(
          async () => {
            running += 1;
            if (running > peak) peak = running;
            await new Promise((r) => setTimeout(r, 25));
            running -= 1;
            return id * 10;
          },
          (pos) => queuedPositions.push(pos),
        ),
      ),
    );

    expect(results).toEqual([10, 20, 30, 40, 50]);
    expect(peak).toBeLessThanOrEqual(2);
    expect(queuedPositions.length).toBeGreaterThanOrEqual(3);
    const stats = q.getStats();
    expect(stats.completed).toBe(5);
    expect(stats.failed).toBe(0);
    expect(stats.peakActive).toBe(2);
    expect(stats.peakQueued).toBe(3);
  });

  it('compiles all 12 Offline Slide Blueprint layouts into clean zero-CDN H5 with window.__seek and parses <think>-wrapped JSON', async () => {
    const {
      SLIDE_BLUEPRINT_LAYOUT_IDS,
      buildFallbackSlideBlueprint,
      compileSlideBlueprintToH5,
      parseSlideBlueprintFromLlm,
    } = await import('./offline-slide-compiler');

    expect(SLIDE_BLUEPRINT_LAYOUT_IDS.length).toBe(12);

    const sampleBeat = {
      title: 'Cơ chế thông gió nhà ống Hội An',
      narration:
        'Giếng trời ở giữa nhà hút khí mát từ sân trước và đẩy khí nóng thoát nhanh lên mái ngói âm dương.',
      onScreenBullets: ['Mặt tiền hẹp 4-6m', 'Giếng trời trung tâm', 'Mái ngói âm dương'],
    };

    // Tolerates Qwen3 <think> blocks + markdown fences + trailing commas
    const noisyLlmOutput = `<think>Suy luận nội bộ...</think>
\`\`\`json
{
  "layoutId": "compare-2col",
  "eyebrow": "KIẾN TRÚC NHIỆT ĐỚI",
  "title": "Thông gió tự nhiên vs Điều hòa",
  "leftTitle": "Nhà ống cổ Hội An",
  "rightTitle": "Nhà kín hiện đại",
  "items": [
    {"label": "Giếng trời đối lưu", "detail": "Thoát khí nóng tự nhiên", "side": "left",},
    {"label": "Phụ thuộc điện năng", "detail": "Tốn chi phí vận hành", "side": "right",},
  ],
}
\`\`\``;
    const parsed = parseSlideBlueprintFromLlm(noisyLlmOutput, sampleBeat, 'Kiến trúc', 1, 6);
    expect(parsed.layoutId).toBe('compare-2col');
    expect(parsed.items.length).toBe(2);
    expect(parsed.items[0].label).toBe('Giếng trời đối lưu');

    // Every single one of the 12 layouts must compile cleanly & pass sanitizeH5Html
    for (const layoutId of SLIDE_BLUEPRINT_LAYOUT_IDS) {
      const bp = {
        ...buildFallbackSlideBlueprint(sampleBeat, 'Kiến trúc', 0, 6),
        layoutId,
      };
      const html = sanitizeH5Html(compileSlideBlueprintToH5(bp));
      expect(html).toContain('window.__seek');
      expect(html).not.toMatch(/https?:\/\/cdn\./i);
      expect(html.length).toBeGreaterThan(1500);
    }
  });

  it('builds a concise Compact Local H5 System Prompt (< 3,500 chars) preserving SVG, GSAP, and window.__seek contracts', async () => {
    const { buildCompactLocalH5SystemPrompt } = await import('../server/h5-generator');
    const prompt = buildCompactLocalH5SystemPrompt(
      '16:9',
      'Vẽ mặt cắt kiến trúc, luồng gió đối lưu và thông số rõ nét.',
      VIDEO_THEMES[2]?.id,
    );
    expect(prompt.length).toBeLessThan(3500);
    expect(prompt).toContain('<!DOCTYPE html>');
    expect(prompt).toContain('SVG');
    expect(prompt).toContain('gsap.timeline');
    expect(prompt).toContain('window.__seek');
    expect(prompt).toContain('.h5-stage');
  });

  it('keeps 16:9 .h5-body with .h5-svg-box + sibling horizontal and supports MathViz cam.project([x,y,z]) arrays', () => {
    const sampleH5 = '<!DOCTYPE html><html><head></head><body><div class="h5-stage"><div class="h5-body"><div class="h5-svg-box"><svg viewBox="0 0 520 390"></svg></div><div class="h5-card">Info</div></div></div></body></html>';
    const themed = applyThemeToH5Html(sampleH5, VIDEO_THEMES[2]?.id, { aspectRatio: '16:9' });
    expect(themed).toContain(':where(.h5-body)');
    expect(themed).toContain('.h5-body:has(> .h5-svg-box):has(> :nth-child(2))');
    expect(themed).toContain('flex-direction: row !important');

    const mathEngineSrc = fs.readFileSync(
      path.join(process.cwd(), 'public', 'vendor', 'math-engine.js'),
      'utf8',
    );
    expect(mathEngineSrc).toContain('if (Array.isArray(x))');
  });

  it('provides MathViz v2 exact 3D analytic solvers, orthographic/isometric camera, and lazy offline ThreeViz bundling', async () => {
    const vm = await import('vm');
    const mathEngineSrc = fs.readFileSync(
      path.join(process.cwd(), 'public', 'vendor', 'math-engine.js'),
      'utf8',
    );
    const sandbox: Record<string, unknown> = { window: {} };
    sandbox.window = sandbox;
    vm.runInNewContext(mathEngineSrc, sandbox);
    const mv = sandbox.MathViz as {
      createCamera3D: (o?: Record<string, unknown>) => { project: (p: number[]) => number[] & { x: number; y: number; depth: number; scale: number } };
      fitCamera3D: (pts: number[][], o?: Record<string, unknown>) => { project: (p: number[]) => { x: number; y: number } };
      planeFromPoints: (a: number[], b: number[], c: number[]) => { point: number[]; normal: number[] };
      projectPointToPlane: (p: number[], pl: { point: number[]; normal: number[] }) => number[];
      intersectLinePlane: (a: number[], b: number[], pl: { point: number[]; normal: number[] }) => { parallel: boolean; t: number; point: number[] };
      intersectPlanes: (p1: { point: number[]; normal: number[] }, p2: { point: number[]; normal: number[] }) => { parallel: boolean; point: number[]; dir: number[] };
    };

    // 1. Exact plane z = 0, project [2, 3, 5] -> [2, 3, 0]
    const plZ0 = mv.planeFromPoints([0, 0, 0], [1, 0, 0], [0, 1, 0]);
    const foot = mv.projectPointToPlane([2, 3, 5], plZ0);
    expect(foot[0]).toBeCloseTo(2, 6);
    expect(foot[1]).toBeCloseTo(3, 6);
    expect(foot[2]).toBeCloseTo(0, 6);

    // 2. Exact intersection of segment [0,0,2] -> [2,4,-2] with z=0 -> [1, 2, 0] at t=0.5
    const hit = mv.intersectLinePlane([0, 0, 2], [2, 4, -2], plZ0);
    expect(hit.parallel).toBe(false);
    expect(hit.t).toBeCloseTo(0.5, 6);
    expect(hit.point[0]).toBeCloseTo(1, 6);
    expect(hit.point[1]).toBeCloseTo(2, 6);
    expect(hit.point[2]).toBeCloseTo(0, 6);

    // 3. Exact intersection of plane z=0 and plane x=1 -> line parallel to Y axis through x=1, z=0
    const plX1 = mv.planeFromPoints([1, 0, 0], [1, 1, 0], [1, 0, 1]);
    const lineG = mv.intersectPlanes(plZ0, plX1);
    expect(lineG.parallel).toBe(false);
    expect(lineG.point[0]).toBeCloseTo(1, 6);
    expect(lineG.point[2]).toBeCloseTo(0, 6);
    expect(Math.abs(lineG.dir[1])).toBeCloseTo(1, 6);

    // 4. Orthographic camera + hybrid Array/Object return (pt.x, pt[0], pt.join(',') all work)
    const cam = mv.createCamera3D({ mode: 'orthographic', cx: 260, cy: 190, scale: 80 });
    const pt = cam.project([1, 0, 1]);
    expect(Array.isArray(pt)).toBe(true);
    expect(pt.scale).toBe(1);
    expect(pt[0]).toBeCloseTo(pt.x, 6);
    expect(pt[1]).toBeCloseTo(pt.y, 6);
    expect(pt.join(',')).toBe(`${pt.x},${pt.y}`);

    // 5. fitCamera3D keeps all projected points inside viewBox margins
    const pts = [[-2, -2, -1], [2, 2, 2], [0, 0, 3]];
    const fitCam = mv.fitCamera3D(pts, { mode: 'isometric', width: 520, height: 380, padding: 40 });
    for (const p of pts) {
      const pr = fitCam.project(p);
      expect(pr.x).toBeGreaterThanOrEqual(39);
      expect(pr.x).toBeLessThanOrEqual(481);
      expect(pr.y).toBeGreaterThanOrEqual(39);
      expect(pr.y).toBeLessThanOrEqual(341);
    }

    // 6. Lazy offline ThreeViz vendor bundling (injected ONLY when ThreeViz/THREE is referenced)
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'vendor', 'three.min.js'))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), 'public', 'vendor', 'three-viz.js'))).toBe(true);
    const plainH5 = '<!DOCTYPE html><html><head></head><body><div class="h5-stage">Plain</div></body></html>';
    const themedPlain = applyThemeToH5Html(plainH5, VIDEO_THEMES[2]?.id, { mathVendorBaseUrl: '/vendor' });
    expect(themedPlain).not.toContain('three.min.js');

    const threeH5 = '<!DOCTYPE html><html><head></head><body><div id="stage-3d"></div><script>const s = ThreeViz.createStage("#stage-3d");</script></body></html>';
    const themedThree = applyThemeToH5Html(threeH5, VIDEO_THEMES[2]?.id, { mathVendorBaseUrl: '/vendor' });
    expect(themedThree).toContain('/vendor/three.min.js');
    expect(themedThree).toContain('/vendor/three-viz.js');
  });

  it('auto-heals LLM <drop-shadow> SVG filters, polyfills GSAP TextPlugin, and rejects broken JS in H5 Quality Gate', async () => {
    const { auditH5SceneQuality } = await import('../server/h5-generator');

    // 1. <drop-shadow> hallucination -> <feDropShadow>, and empty/missing filter references stripped so SVG never vanishes!
    const brokenSvgH5 = `<!DOCTYPE html><html><head></head><body>
      <svg viewBox="0 0 520 390">
        <defs>
          <filter id="shadow"><drop-shadow dx="0" dy="4" stdDeviation="6" /></filter>
          <filter id="emptyFilter"><bad-tag /></filter>
        </defs>
        <g id="ok" filter="url(#shadow)"><rect width="100" height="50" /></g>
        <g id="broken1" filter="url(#emptyFilter)"><rect width="100" height="50" /></g>
        <g id="broken2" filter="url(#missingId)"><rect width="100" height="50" /></g>
      </svg>
      <script>window.__seek = function(p) {};</script>
    </body></html>`;
    const healed = sanitizeH5Html(brokenSvgH5);
    expect(healed).toContain('<feDropShadow');
    expect(healed).not.toContain('<drop-shadow');
    expect(healed).toContain('id="ok" filter="url(#shadow)"');
    expect(healed).not.toContain('filter="url(#emptyFilter)"');
    expect(healed).not.toContain('filter="url(#missingId)"');

    // 2. GSAP TextPlugin polyfill present in gsapShim
    const themed = applyThemeToH5Html(healed, VIDEO_THEMES[2]?.id, { gsapUrl: '/vendor/gsap.min.js' });
    expect(themed).toContain('__gsapOrigText');
    expect(themed).toContain('delete copy.drawSVG');

    // 3. H5 Quality Gate catches JS syntax errors & shadowed const MathViz mocks, passes clean H5
    const pad = '<!-- padding-comment-for-min-doc-length-verification-1234567890-1234567890-1234567890 -->';
    const badJs = auditH5SceneQuality(`<!DOCTYPE html><html><body>${pad}<svg viewBox="0 0 520 390"></svg><script>window.__seek = function(p) { const x = ; };</script></body></html>`);
    expect(badJs.ok).toBe(false);
    expect(badJs.errors.some((e) => e.includes('Lỗi cú pháp JS'))).toBe(true);

    const badMock = auditH5SceneQuality(`<!DOCTYPE html><html><body>${pad}<svg viewBox="0 0 520 390"></svg><script>const MathViz = { a: 1 }; window.__seek = function(p) {};</script></body></html>`);
    expect(badMock.ok).toBe(false);
    expect(badMock.errors.some((e) => e.includes('tự khai báo đè'))).toBe(true);

    const goodH5 = auditH5SceneQuality(healed);
    expect(goodH5.ok).toBe(true);
  });

  it('strips outer LaTeX delimiters and safely replaces KaTeX formulas inside h5Html', () => {
    expect(stripOuterLatexDelimiters('$$\\frac{a}{b}$$')).toBe('\\frac{a}{b}');
    expect(stripOuterLatexDelimiters('\\[E = mc^2\\]')).toBe('E = mc^2');

    const sampleHtml = `<div id="formula-box"></div><script>MathViz.renderTex("#formula-box", "BIC = L(\\\\hat{\\\\theta}) - \\\\frac{k}{2} \\\\ln(n)");</script>`;
    const res = replaceLatexInH5Html(
      sampleHtml,
      'BIC = L(\\hat{\\theta}) - \\frac{k}{2} \\ln(n)',
      '$$AIC = 2k - 2\\ln(\\hat{L})$$',
      'formula-box',
    );
    expect(res.replaced).toBe(true);
    expect(res.html).toContain('"AIC = 2k - 2\\\\ln(\\\\hat{L})"');
  });

  it('computes dual-layer overlapping cinema transitions and 60fps smooth audio clock without flicker or backward steps', () => {
    const proj = createStarterReelProject();
    const beats = proj.beats.slice(0, 3).map((b, i) => ({ ...b, id: `b_${i}`, durationMs: 6000 }));

    // 1. Pre-seek upcoming slide during final 1.6s of beat 0
    const nearEnd = computeSceneTransitionState(beats, 5100, 'crossfade');
    expect(nearEnd?.inTransition).toBe(false);
    expect(nearEnd?.outgoing).toBeNull();
    expect(nearEnd?.preloadNextBeatId).toBe('b_1');

    // 2. Mid-transition on Beat 1 (crossfade): outgoing stays opaque underneath while active dissolves over it
    const midCross = computeSceneTransitionState(beats, 6280, 'crossfade');
    expect(midCross?.inTransition).toBe(true);
    expect(midCross?.active.beatId).toBe('b_1');
    expect(midCross?.active.zIndex).toBe(3);
    expect(midCross?.active.opacity).toBeGreaterThan(0.5);
    expect(midCross?.active.opacity).toBeLessThan(1);
    expect(midCross?.outgoing?.beatId).toBe('b_0');
    expect(midCross?.outgoing?.opacity).toBe(1);
    expect(midCross?.outgoing?.seekFrac).toBe(1);

    // 3. Slide-fade moves incoming from +X -> 0 while outgoing drifts to -X
    const midSlide = computeSceneTransitionState(beats, 6200, 'slide-fade');
    expect(midSlide?.active.translateXPct).toBeGreaterThan(0);
    expect(midSlide?.outgoing?.translateXPct).toBeLessThan(0);
    expect(formatLayerTransformCss(midSlide!.active)).toContain('translate3d(');

    // 4. Cut mode has no outgoing layer
    const cutState = computeSceneTransitionState(beats, 6100, 'cut');
    expect(cutState?.inTransition).toBe(false);
    expect(cutState?.outgoing).toBeNull();
    expect(cutState?.active.opacity).toBe(1);

    // 5. 60fps smooth audio PLL clock never steps backward when audio.currentTime stalls or jitters
    const t1 = advanceSmoothAudioClock({ prevMs: 2000, dtMs: 16.6, audioMs: 1990, beatStartMs: 0, beatEndMs: 6000 });
    expect(t1).toBeGreaterThanOrEqual(2000);
    expect(t1).toBeLessThan(2025);
  });

  it('lazy-injects ChartViz, HanziViz, GeoViz, and DomainIcons ONLY when referenced by H5 scenes', () => {
    const baseOpts = { gsapUrl: '/vendor/gsap.min.js', mathVendorBaseUrl: 'http://localhost:3100/vendor' };
    const plain = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><div class="h5-stage"></div></body></html>', 'cream-editorial', baseOpts);
    expect(plain).not.toContain('chart-viz.js');
    expect(plain).not.toContain('hanzi-viz.js');
    expect(plain).not.toContain('geo-viz.js');
    expect(plain).not.toContain('domain-icons.js');

    const finance = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><script>ChartViz.waterfall("#c",{});DomainIcons.mount("#i","bank");</script></body></html>', 'cream-editorial', baseOpts);
    expect(finance).toContain('chart.umd.min.js');
    expect(finance).toContain('chart-viz.js');
    expect(finance).toContain('domain-icons.js');
    expect(finance).not.toContain('hanzi-viz.js');

    const chinese = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><script>HanziViz.mount("#h","好");</script></body></html>', 'cream-editorial', baseOpts);
    expect(chinese).toContain('hanzi-viz.js');
    expect(chinese).toContain('__STUDIO_API_ORIGIN__="http://localhost:3100"');

    const tourism = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><script>GeoViz.mount("#m",{region:"vietnam"});</script></body></html>', 'cream-editorial', baseOpts);
    expect(tourism).toContain('geo-viz.js');
  });

  it('rejects downward-overflowing SVG bar animations (attr.height without attr.y) in auditH5SceneQuality', () => {
    const brokenSvgBar = `<!DOCTYPE html><html><body><div class="h5-stage"><svg viewBox="0 0 400 260"><rect id="bar1" x="80" y="200" width="40" height="0" fill="#2563EB"/></svg></div><script>const tl=gsap.timeline({paused:true});tl.to("#bar1",{attr:{height:130},duration:0.8});window.__seek=function(p){tl.progress(p);};</script></body></html>`;
    const badRes = auditH5SceneQuality(brokenSvgBar);
    expect(badRes.ok).toBe(false);
    expect(badRes.errors.some((e) => e.includes('mọc ngược'))).toBe(true);

    const fixedSvgBar = `<!DOCTYPE html><html><body><div class="h5-stage"><svg viewBox="0 0 400 260"><rect id="bar1" x="80" y="200" width="40" height="0" fill="#2563EB"/></svg></div><script>const tl=gsap.timeline({paused:true});tl.to("#bar1",{attr:{y:70,height:130},duration:0.8});window.__seek=function(p){tl.progress(p);};</script></body></html>`;
    expect(auditH5SceneQuality(fixedSvgBar).ok).toBe(true);

    const chartVizBar = `<!DOCTYPE html><html><body><div class="h5-stage"><div id="ch" style="width:100%;height:260px"></div><canvas></canvas></div><script>const ch=ChartViz.waterfall("#ch",{labels:["N0","N1"],values:[-100,54.5]});window.__seek=function(p){ch.setProgress(p);};</script></body></html>`;
    expect(auditH5SceneQuality(chartVizBar).ok).toBe(true);
  });

  it('lazy-injects the 5 new offline domain toolkits (AlgoViz, PhysicsViz, ChemViz, BioMedViz, EditorialViz) ONLY when used and audits them cleanly', () => {
    const baseOpts = { gsapUrl: '/vendor/gsap.min.js', mathVendorBaseUrl: 'http://localhost:3100/vendor' };
    const plain = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><div class="h5-stage"></div></body></html>', 'midnight-tech', baseOpts);
    expect(plain).not.toContain('algo-viz.js');
    expect(plain).not.toContain('physics-viz.js');
    expect(plain).not.toContain('chem-viz.js');
    expect(plain).not.toContain('biomed-viz.js');
    expect(plain).not.toContain('editorial-viz.js');

    const algo = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><div id="a"></div><script>const nn=AlgoViz.neuralNet("#a",{});window.__seek=p=>nn.setProgress(p);</script></body></html>', 'midnight-tech', baseOpts);
    expect(algo).toContain('algo-viz.js');
    expect(algo).not.toContain('chem-viz.js');
    expect(auditH5SceneQuality(algo).ok).toBe(true);

    const phys = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><div id="p"></div><script>const c=PhysicsViz.circuit("#p",{});window.__seek=p=>c.setProgress(p);</script></body></html>', 'midnight-tech', baseOpts);
    expect(phys).toContain('physics-viz.js');

    const chem = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><div id="c"></div><script>const m=ChemViz.molecule("#c",{preset:"benzene"});window.__seek=p=>m.setProgress(p);</script></body></html>', 'cream-editorial', baseOpts);
    expect(chem).toContain('chem-viz.js');

    const bio = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><div id="b"></div><script>const e=BioMedViz.ecgMonitor("#b",{bpm:72});window.__seek=p=>e.setProgress(p);</script></body></html>', 'emerald-science', baseOpts);
    expect(bio).toContain('biomed-viz.js');

    const ed = applyThemeToH5Html('<!DOCTYPE html><html><head></head><body><div id="e"></div><script>const t=EditorialViz.timeline("#e",{});window.__seek=p=>t.setProgress(p);</script></body></html>', 'cream-editorial', baseOpts);
    expect(ed).toContain('editorial-viz.js');

    // Rejects AI redefining offline toolkits
    const badOverwrite = '<!DOCTYPE html><html><body><div class="h5-stage"><div id="a"></div></div><script>const AlgoViz = {}; window.__seek=function(){};</script></body></html>';
    expect(auditH5SceneQuality(badOverwrite).ok).toBe(false);

    // sanitizeBeats preserves sceneKind and alternates layoutRhythm automatically
    const beats = sanitizeBeats([
      { title: 'Cảnh 1', narration: 'Giới thiệu thuật toán.', sceneKind: 'algo-code' },
      { title: 'Cảnh 2', narration: 'Mạch điện RLC.', sceneKind: 'circuit-physics' },
      { title: 'Cảnh 3', narration: 'Phân tử Benzen.', sceneKind: 'chem-molecule' },
    ]);
    expect(beats[0].sceneKind).toBe('algo-code');
    expect(beats[0].layoutRhythm).toBe('hero-hook');
    expect(beats[1].layoutRhythm).not.toBe(beats[2].layoutRhythm);

    // Anti-squeeze 16:9 3-child Grid rescue + reveal floor guard are always injected by applyThemeToH5Html
    expect(algo).toContain('grid-template-columns: 1.28fr 1fr');
    expect(algo).toContain('enforceRevealFloorAt');

    // Rejects hand-wired MOSFET circuits via TechIcons.mountSvg("mosfet") without PhysicsViz, accepts PhysicsViz.mosfetSwitch
    const badHandMosfet = '<!DOCTYPE html><html><body><div class="h5-stage"><svg viewBox="0 0 400 260"><g id="m"></g></svg></div><script>TechIcons.mountSvg("#m","mosfet",{x:100,y:100});window.__seek=function(){};</script></body></html>';
    expect(auditH5SceneQuality(badHandMosfet).ok).toBe(false);
    const goodMosfet = '<!DOCTYPE html><html><body><div class="h5-stage"><div id="m"></div></div><script>const mos=PhysicsViz.mosfetSwitch("#m",{});window.__seek=function(p){mos.setProgress(p);};</script></body></html>';
    expect(auditH5SceneQuality(goodMosfet).ok).toBe(true);

    // Rejects window.PhysicsViz mockup clobber AND hand-drawn H-Bridge without real PhysicsViz.hBridge() call
    const badWindowMock = '<!DOCTYPE html><html><body><div class="h5-stage"><div id="hb"></div></div><script>window.PhysicsViz = { hBridge: function(){} }; PhysicsViz.hBridge("#hb",{}); window.__seek=function(){};</script></body></html>';
    expect(auditH5SceneQuality(badWindowMock).ok).toBe(false);
    const badFakeHBridge = '<!DOCTYPE html><html><body><div class="h5-stage"><h1>Mạch Cầu H</h1><svg><text>Q1</text><text>Q4</text></svg></div><script>/* PhysicsViz.hBridge */ window.__seek=function(){};</script></body></html>';
    expect(auditH5SceneQuality(badFakeHBridge).ok).toBe(false);
    const goodHBridge = '<!DOCTYPE html><html><body><div class="h5-stage"><h1>Mạch Cầu H</h1><div id="hb"></div></div><script>const hb=PhysicsViz.hBridge("#hb",{mode:"forward"});window.__seek=function(p){hb.setProgress(p);};</script></body></html>';
    expect(auditH5SceneQuality(goodHBridge).ok).toBe(true);
    expect(sanitizeH5Html('<svg preserveAspectRatio="xMidYMidMeet"></svg>')).toContain('preserveAspectRatio="xMidYMid meet"');

    // FlowLayout.archDiagram auto-injects both flow-layout.js and tech-icons.js, and FlowLayout mockups are rejected
    const archScene = applyThemeToH5Html(
      '<!DOCTYPE html><html><head></head><body><div class="h5-stage"><div id="a"></div></div><script>const g=FlowLayout.archDiagram("#a",{nodes:[],edges:[]});window.__seek=p=>g.setProgress(p);</script></body></html>',
      'midnight-tech',
      baseOpts,
    );
    expect(archScene).toContain('flow-layout.js');
    expect(archScene).toContain('tech-icons.js');
    const badFlowMock = '<!DOCTYPE html><html><body><div class="h5-stage"><div id="a"></div></div><script>window.FlowLayout = { archDiagram: function(){} }; window.__seek=function(){};</script></body></html>';
    expect(auditH5SceneQuality(badFlowMock).ok).toBe(false);

    // GeoViz & HanziViz scenes without raw <svg> tags must pass auditH5SceneQuality cleanly
    const goodGeo = '<!DOCTYPE html><html><body><div class="h5-stage"><div id="map"></div></div><script>const m=GeoViz.mount("#map",{region:"vietnam",stops:["hanoi","hcmc"]});window.__seek=function(p){m.setProgress(p);};</script></body></html>';
    expect(auditH5SceneQuality(goodGeo)).toEqual({ ok: true, errors: [] });
    const goodHanzi = '<!DOCTYPE html><html><body><div class="h5-stage"><div id="hz"></div></div><script>const h=HanziViz.mount("#hz","好",{size:160});window.__seek=function(p){h.setProgress(p);};</script></body></html>';
    expect(auditH5SceneQuality(goodHanzi)).toEqual({ ok: true, errors: [] });

    // Raw `new Chart(...)` scenes auto-inject offline chart.umd.min.js so Chart is never undefined at runtime
    const rawChartScene = applyThemeToH5Html(
      '<!DOCTYPE html><html><head></head><body><canvas id="c"></canvas><script>const ch = new Chart(document.getElementById("c"), { type: "bar", data: {} }); window.__seek = () => {};</script></body></html>',
      'cream-editorial',
      baseOpts,
    );
    expect(rawChartScene).toContain('chart.umd.min.js');

    // DesignViz, InteriorViz (+ three.min.js for lighting3d), WaveViz & ProjectViz auto-inject cleanly and pass audit
    const designScene = applyThemeToH5Html(
      '<!DOCTYPE html><html><head></head><body><div class="h5-stage"><div id="d"></div></div><script>const w=DesignViz.wcagContrast("#d",{});window.__seek=p=>w.setProgress(p);</script></body></html>',
      'cream-editorial',
      baseOpts,
    );
    expect(designScene).toContain('design-viz.js');
    expect(auditH5SceneQuality(designScene)).toEqual({ ok: true, errors: [] });

    const interior3d = applyThemeToH5Html(
      '<!DOCTYPE html><html><head></head><body><div class="h5-stage"><div id="r"></div></div><script>const lt=InteriorViz.lighting3d("#r",{kelvinStart:2700,kelvinEnd:6500});window.__seek=p=>lt.setProgress(p);</script></body></html>',
      'cream-editorial',
      baseOpts,
    );
    expect(interior3d).toContain('interior-viz.js');
    expect(interior3d).toContain('three.min.js');
    expect(auditH5SceneQuality(interior3d)).toEqual({ ok: true, errors: [] });

    const waveScene = applyThemeToH5Html(
      '<!DOCTYPE html><html><head></head><body><div class="h5-stage"><div id="w"></div></div><script>const wv=WaveViz.timing("#w",{});window.__seek=p=>wv.setProgress(p);</script></body></html>',
      'midnight-tech',
      baseOpts,
    );
    expect(waveScene).toContain('wavedrom-viz.js');
    expect(auditH5SceneQuality(waveScene)).toEqual({ ok: true, errors: [] });

    const cpmScene = applyThemeToH5Html(
      '<!DOCTYPE html><html><head></head><body><div class="h5-stage"><div id="p"></div></div><script>const g=ProjectViz.cpmGantt("#p",{});window.__seek=p=>g.setProgress(p);</script></body></html>',
      'cream-editorial',
      baseOpts,
    );
    expect(cpmScene).toContain('project-viz.js');
    expect(auditH5SceneQuality(cpmScene)).toEqual({ ok: true, errors: [] });

    const badDesignMock = '<!DOCTYPE html><html><body><div class="h5-stage"><div id="d"></div></div><script>const DesignViz = { wcagContrast: () => {} }; window.__seek = () => {};</script></body></html>';
    expect(auditH5SceneQuality(badDesignMock).ok).toBe(false);
  });

  it('synchronizes artStyleId surface polarity, StageKit --st-* tokens, WCAG brand accents, and light-theme DSL skins', () => {
    // 1. All 7 Core Visual Backgrounds must match toneTagVi ('Nền Tối' vs 'Nền Sáng') in resolveEffectiveVideoTheme
    for (const bg of CORE_VISUAL_BACKGROUNDS) {
      const eff = resolveEffectiveVideoTheme(bg.themeId, 'style-default', bg.artStyleId);
      expect(eff.isDark).toBe(bg.toneTagVi === 'Nền Tối');
      const skinCss = buildVisualArtStyleSkinCss(bg.artStyleId);
      expect(skinCss).toContain('--st-ink:');
      expect(skinCss).toContain('html:not([data-dsl-skin])');
      expect(skinCss).toContain('html[data-dsl-skin]');
    }

    // 2. Dark brand palette (e.g. deep-navy #0A2540 or ink-mono #111827) on dark artStyle must auto-lift accent for contrast
    const darkWithNavy = resolveEffectiveVideoTheme('midnight-tech', 'deep-navy', 'edu-dark-keynote');
    expect(darkWithNavy.isDark).toBe(true);
    expect(darkWithNavy.accent.toUpperCase()).not.toBe('#0A2540');

    // 3. Cross-skin switch (cream-editorial project switched to edu-dark-keynote or edu-chalkboard) must flip IS_DARK to true
    const switchedDark = applyThemeToH5Html(
      '<!DOCTYPE html><html><head></head><body><div class="h5-stage"><h1 class="h5-title">Test</h1></div></body></html>',
      'cream-editorial',
      { artStyleId: 'edu-chalkboard' },
    );
    expect(switchedDark).toContain('var IS_DARK = true;');
    expect(switchedDark).toContain('#1B342B');

    // 4. compileSceneDslToH5 must NEVER hijack a light-themed lecture into dark tech-cyber skin even under tech-canvas DNA
    const lightTakeaway = compileSceneDslToH5(
      {
        template: 'takeaway-bridge',
        title: 'Vẻ đẹp của Giải tích',
        coreRule: { headline: 'Giải tích là Ngôn ngữ của Chuyển động', detail: 'Đạo hàm và tích phân là hai phép toán ngược.' },
      },
      { themeId: 'cream-editorial', channelDnaId: 'tech-canvas', domain: 'Toán học', beatIndex: 11 },
    );
    expect(lightTakeaway).not.toContain('data-dsl-skin="tech-cyber"');
    expect(lightTakeaway).toContain('data-dsl-skin="universal-clean"');
  });
});
