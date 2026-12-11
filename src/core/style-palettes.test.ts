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

  it('provides 22 curated art styles (8 featured University + 14 classic) and 12 valid 2-color hex brand palettes', () => {
    expect(VISUAL_ART_STYLES.length).toBe(22);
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
      ['edu-blueprint', '#0D2448'],
      ['edu-data-story', '#F5F4F0'],
      ['edu-dark-keynote', '#090B10'],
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
});
