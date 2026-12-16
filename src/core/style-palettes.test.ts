import { describe, expect, it } from 'vitest';
import {
  BRAND_COLOR_PALETTES,
  SUBTITLE_PRESET_OPTIONS,
  UNIVERSITY_FACULTY_PRESETS,
  VISUAL_ART_STYLES,
  applyThemeToH5Html,
  getBrandPalette,
  getVisualArtStyle,
  resolveEffectiveVideoTheme,
} from '@/core/video-dsl';

describe('University Faculties, 14 Art Styles, 12 Brand Palettes & 8+ Subtitles', () => {
  it('provides 8 multidisciplinary university faculty presets mapped to valid styles & palettes', () => {
    expect(UNIVERSITY_FACULTY_PRESETS.length).toBe(8);
    for (const fac of UNIVERSITY_FACULTY_PRESETS) {
      expect(getVisualArtStyle(fac.recommendedArtStyle).id).toBe(fac.recommendedArtStyle);
      expect(getBrandPalette(fac.recommendedPalette).id).toBe(fac.recommendedPalette);
      expect(SUBTITLE_PRESET_OPTIONS.some((s) => s.id === fac.recommendedSubtitlePreset)).toBe(true);
    }
  });

  it('provides 26 curated art styles (8 featured University + 4 anti-glare lecture backgrounds + 14 classic) and 12 valid 2-color hex brand palettes', () => {
    expect(VISUAL_ART_STYLES.length).toBe(26);
    const featuredUni = VISUAL_ART_STYLES.filter((s) => s.featuredUniversity);
    expect(featuredUni.length).toBe(8);
    expect(BRAND_COLOR_PALETTES.length).toBe(12);
    const hexRe = /^#[0-9a-f]{6}$/i;
    for (const st of VISUAL_ART_STYLES) {
      expect(st.previewBg).toMatch(hexRe);
      expect(st.previewPrimary).toMatch(hexRe);
      expect(st.previewAccent).toMatch(hexRe);
      expect(st.h5DirectiveEn.length).toBeGreaterThan(20);
      expect(st.infographicPromptEn.length).toBeGreaterThan(20);
    }
    for (const pal of BRAND_COLOR_PALETTES) {
      expect(pal.primary).toMatch(hexRe);
      expect(pal.accent).toMatch(hexRe);
    }
  });

  it('injects deterministic Visual Art Style Skin CSS for all 8 University styles + isometric-3d in applyThemeToH5Html', () => {
    const html = '<!doctype html><html><head></head><body><div class="h5-stage">Hi</div></body></html>';
    const expectedTokens: Array<[string, string]> = [
      ['edu-whiteboard', '#F7F7F5'],
      ['edu-blueprint', '#1E3A5F'],
      ['edu-data-story', '#F5F4F0'],
      ['edu-dark-keynote', '#0F172A'],
      ['edu-charcoal-matte', '#18181B'],
      ['edu-light-grid', '#F8FAFC'],
      ['edu-mesh-sky', '#E0F2FE'],
      ['edu-mesh-mint', '#ECFDF5'],
      ['edu-swiss-academic', '#F2F2EF'],
      ['edu-arch-massing', '#0B0D12'],
      ['edu-chalkboard', '#1B342B'],
      ['edu-case-dossier', '#0B0C0E'],
      ['isometric-3d', '#F2ECE0'],
    ];
    for (const [styleId, bgToken] of expectedTokens) {
      const styled = applyThemeToH5Html(html, 'cream-editorial', {
        artStyleId: styleId as Parameters<typeof applyThemeToH5Html>[2] extends { artStyleId?: infer T } ? T : never,
      });
      expect(styled).toContain(`id="art-style-skin" data-art-style="${styleId}"`);
      expect(styled).toContain(bgToken);
      expect(styled).toContain(`data-art-style="${styleId}"`);
    }
  });

  it('injects active brand palette CSS variables into H5 HTML via applyThemeToH5Html', () => {
    const html = '<!doctype html><html><head></head><body><div class="h5-stage">Hi</div></body></html>';
    const repainted = applyThemeToH5Html(html, 'midnight-tech', {
      brandPaletteId: 'tech-purple',
    });
    expect(repainted).toContain('--accent: #7C3AED;');
    expect(repainted).toContain('--accent2: #06B6D4;');
  });

  it('merges brand palette colors cleanly via resolveEffectiveVideoTheme', () => {
    const eff = resolveEffectiveVideoTheme('cream-editorial', 'growth-green');
    expect(eff.bgTop).toBe('#F8F3E8');
    expect(eff.accent).toBe('#16A34A');
    expect(eff.secondaryAccent).toBe('#1E3A8A');
    expect(eff.subBorder).toBe('#16A34A');
  });

  it('normalizes legacy themes onto the 8 canonical anti-glare Light/Dark backgrounds and keeps Opening Intro free of rigid templates', async () => {
    const { CORE_VISUAL_BACKGROUNDS, normalizeLectureTheme } = await import('@/core/style-palettes');
    const { buildOpeningIntroDirective } = await import('@/core/h5-scene-blueprints');
    expect(CORE_VISUAL_BACKGROUNDS).toHaveLength(8);
    expect(CORE_VISUAL_BACKGROUNDS.filter((b) => b.toneTagVi === 'Nền Sáng')).toHaveLength(5);
    expect(CORE_VISUAL_BACKGROUNDS.filter((b) => b.toneTagVi === 'Nền Tối')).toHaveLength(3);
    expect(normalizeLectureTheme({ artStyleId: 'edu-whiteboard' }).artStyleId).toBe('editorial-flat-vector');
    expect(normalizeLectureTheme({ artStyleId: 'edu-swiss-academic' }).artStyleId).toBe('classic-clean');
    expect(normalizeLectureTheme({ artStyleId: 'edu-chalkboard' }).artStyleId).toBe('edu-dark-keynote');
    expect(normalizeLectureTheme({ themeId: 'midnight-tech' }).artStyleId).toBe('edu-blueprint');
    expect(normalizeLectureTheme({ artStyleId: 'edu-light-grid' }).artStyleId).toBe('edu-light-grid');
    expect(normalizeLectureTheme({ artStyleId: 'edu-mesh-sky' }).artStyleId).toBe('edu-mesh-sky');
    expect(normalizeLectureTheme({ artStyleId: 'edu-mesh-mint' }).artStyleId).toBe('edu-mesh-mint');
    expect(normalizeLectureTheme({ artStyleId: 'edu-charcoal-matte' }).artStyleId).toBe('edu-charcoal-matte');

    const englishIntro = buildOpeningIntroDirective({
      domain: 'Ngoại ngữ',
      projectTitle: 'Tiếng Anh Giao Tiếp Thực Hành: Gọi Món Tại Nhà Hàng',
      beat: { title: 'Mở đầu', narration: 'Học cách gọi món tại nhà hàng nước ngoài.', diagramLabels: [] },
    });
    expect(englishIntro.directiveVi).not.toContain('BẮT BUỘC DÙNG BỐ CỤC `.h5-split`');
    expect(englishIntro.directiveVi).toContain('KHÔNG GÒ BÓ KHUÔN MẪU');
    expect(englishIntro.directiveVi).toContain('sóng sin');
  });
});
