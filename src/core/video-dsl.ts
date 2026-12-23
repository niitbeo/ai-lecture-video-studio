import { lectureMotionScript } from './lecture-motion';
import { h5NarrationTimingScript, usesNarrationTiming } from './h5-narration-timing';
import { h5FrameBridgeScript } from '@/core/h5-frame-bridge';
import {
  CHANNEL_DNA_SPECS,
  type ChannelDnaId,
} from '@/core/channel-dna';
import type { BeatVisualPlan } from '@/core/skill-packs';
import { ALL_VENDOR_GLOBAL_NAMES, VENDOR_GLOBAL_RE, buildVendorHeadTags } from '@/core/vendor-registry';
import {
  BRAND_COLOR_PALETTES,
  CORE_VISUAL_BACKGROUNDS,
  REVEAL_ANIMATION_OPTIONS,
  SUBTITLE_PRESET_OPTIONS,
  UNIVERSITY_FACULTY_PRESETS,
  VISUAL_ART_STYLES,
  buildVisualArtStyleSkinCss,
  getArtStyleSurfaceTokens,
  getBrandPalette,
  getUniversityFacultyPreset,
  getVisualArtStyle,
  normalizeLectureTheme,
  resolveSmartDefaultBackground,
  type BrandPaletteId,
  type BrandPaletteSpec,
  type CoreVisualBackgroundSpec,
  type RevealAnimationPreset,
  type SubtitlePresetSpec,
  type UniversityFacultyId,
  type UniversityFacultyPreset,
  type VisualArtStyleCategory,
  type VisualArtStyleId,
  type VisualArtStyleSpec,
} from '@/core/style-palettes';

export {
  BRAND_COLOR_PALETTES,
  CORE_VISUAL_BACKGROUNDS,
  REVEAL_ANIMATION_OPTIONS,
  SUBTITLE_PRESET_OPTIONS,
  UNIVERSITY_FACULTY_PRESETS,
  VISUAL_ART_STYLES,
  buildVisualArtStyleSkinCss,
  getArtStyleSurfaceTokens,
  getBrandPalette,
  getUniversityFacultyPreset,
  getVisualArtStyle,
  normalizeLectureTheme,
  resolveSmartDefaultBackground,
  type BrandPaletteId,
  type BrandPaletteSpec,
  type CoreVisualBackgroundSpec,
  type RevealAnimationPreset,
  type SubtitlePresetSpec,
  type UniversityFacultyId,
  type UniversityFacultyPreset,
  type VisualArtStyleCategory,
  type VisualArtStyleId,
  type VisualArtStyleSpec,
};

export type AspectRatio = '9:16' | '16:9';
export type SubtitlePreset =
  | 'reel-beige'
  | 'karaoke-gold'
  | 'academic-dark'
  | 'classic'
  | 'bold-pop'
  | 'word-box'
  | 'film-subtitle'
  | 'light-box'
  | 'pill'
  | 'handwritten';
export type SubtitleLanguageMode =
  | 'vi'
  | 'en'
  | 'ja'
  | 'zh'
  | 'bilingual'
  | 'bilingual-ja'
  | 'bilingual-zh';

export const SUBTITLE_LANGUAGE_OPTIONS: ReadonlyArray<{
  id: SubtitleLanguageMode;
  labelVi: string;
  shortLabel: string;
}> = [
  { id: 'vi', labelVi: 'Tiếng Việt (Mặc định)', shortLabel: 'VI' },
  { id: 'en', labelVi: 'Tiếng Anh (English)', shortLabel: 'EN' },
  { id: 'zh', labelVi: 'Tiếng Trung (中文)', shortLabel: 'ZH' },
  { id: 'ja', labelVi: 'Tiếng Nhật (日本語)', shortLabel: 'JA' },
  { id: 'bilingual', labelVi: 'Song ngữ Việt + Anh', shortLabel: 'VI+EN' },
  { id: 'bilingual-zh', labelVi: 'Song ngữ Việt + Trung', shortLabel: 'VI+ZH' },
  { id: 'bilingual-ja', labelVi: 'Song ngữ Việt + Nhật', shortLabel: 'VI+JA' },
] as const;
export type VideoThemeId =
  | 'cream-editorial'
  | 'amber-gold'
  | 'midnight-tech'
  | 'obsidian-dark'
  | 'emerald-science'
  | 'crimson-alert'
  | 'slate-academic';

export type SimulationSurfaceId = 'white' | 'cream' | 'dark' | 'navy';

export interface SimulationSurfaceOption {
  id: SimulationSurfaceId;
  mode: 'light' | 'dark';
  label: string;
  shortLabel: string;
  themeId: VideoThemeId;
  dot: string;
  border: string;
  bgCss: string;
}

export const SIMULATION_SURFACE_OPTIONS: readonly SimulationSurfaceOption[] = [
  {
    id: 'white',
    mode: 'light',
    label: 'Trắng Studio (Sạch)',
    shortLabel: 'Trắng Studio',
    themeId: 'slate-academic',
    dot: '#FFFFFF',
    border: '#CBD5E1',
    bgCss: 'radial-gradient(ellipse 88% 82% at 50% 45%, #ffffff 0%, #f8fafc 60%, #f1f5f9 100%)',
  },
  {
    id: 'cream',
    mode: 'light',
    label: 'Giấy Kem Học thuật',
    shortLabel: 'Giấy Kem',
    themeId: 'cream-editorial',
    dot: '#F6F5F0',
    border: '#D6C7B2',
    bgCss: 'radial-gradient(ellipse 88% 82% at 50% 45%, #faf9f5 0%, #f6f5f0 58%, #ecebe4 100%)',
  },
  {
    id: 'dark',
    mode: 'dark',
    label: 'Tối Obsidian',
    shortLabel: 'Tối Obsidian',
    themeId: 'obsidian-dark',
    dot: '#111317',
    border: '#475569',
    bgCss: 'radial-gradient(ellipse 88% 82% at 50% 45%, #191d24 0%, #111317 58%, #0b0d10 100%)',
  },
  {
    id: 'navy',
    mode: 'dark',
    label: 'Xanh Đêm Kỹ thuật',
    shortLabel: 'Xanh Đêm',
    themeId: 'midnight-tech',
    dot: '#0B1222',
    border: '#38BDF8',
    bgCss: 'radial-gradient(ellipse 88% 82% at 50% 45%, #132038 0%, #0b1222 60%, #070c17 100%)',
  },
];

export function simulationSurfaceToThemeId(surface: SimulationSurfaceId): VideoThemeId {
  switch (surface) {
    case 'white':
      return 'slate-academic';
    case 'cream':
      return 'cream-editorial';
    case 'dark':
      return 'obsidian-dark';
    case 'navy':
      return 'midnight-tech';
  }
}

export function themeIdToSimulationSurface(themeId?: VideoThemeId | string | null): SimulationSurfaceId {
  if (themeId === 'obsidian-dark' || themeId === 'dark') return 'dark';
  if (themeId === 'midnight-tech' || themeId === 'navy') return 'navy';
  if (themeId === 'cream-editorial' || themeId === 'amber-gold' || themeId === 'cream') return 'cream';
  return 'white';
}
export type VoiceId =
  | 'vi-VN-HoaiMyNeural'
  | 'vi-VN-HoaiMyYoung'
  | 'vi-VN-NamMinhNeural'
  | 'vi-VN-NamMinhDynamic'
  | 'en-US-AvaNeural'
  | 'en-US-AndrewNeural'
  | 'zh-CN-XiaoxiaoNeural'
  | 'zh-CN-YunxiNeural'
  | 'vieneu:Hải Đăng'
  | 'vieneu:Thiện Minh'
  | 'vieneu:Minh Đức'
  | 'vieneu:Minh Triết'
  | 'vieneu:Quang Sơn'
  | 'vieneu:Mai Anh'
  | 'vieneu:Trúc Ly'
  | 'vieneu:Ngọc Huyền'
  | 'vieneu:Thùy Dung'
  | 'vieneu:Ngọc Trân';

export interface VoiceOptionSpec {
  id: VoiceId;
  labelVi: string;
  gender: 'female' | 'male';
  lang: 'vi' | 'en' | 'zh';
  engine?: 'edge' | 'local-vieneu';
  vieneuVoice?: string;
  edgeVoice: string;
  pitch: string;
  rateOffset: number;
  sampleText: string;
}

export const VOICE_OPTIONS: readonly VoiceOptionSpec[] = [
  {
    id: 'vi-VN-HoaiMyNeural',
    labelVi: 'Nữ — Hoài Mỹ (Truyền cảm, chuẩn bài giảng)',
    gender: 'female',
    lang: 'vi',
    edgeVoice: 'vi-VN-HoaiMyNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nữ Hoài Mỹ truyền cảm dành cho bài giảng video.',
  },
  {
    id: 'vi-VN-HoaiMyYoung',
    labelVi: 'Nữ — Trẻ trung (Năng động cho Reels/TikTok)',
    gender: 'female',
    lang: 'vi',
    edgeVoice: 'vi-VN-HoaiMyNeural',
    pitch: '+6Hz',
    rateOffset: 0.06,
    sampleText: 'Xin chào, đây là giọng nữ trẻ trung năng động, rất hợp cho video ngắn.',
  },
  {
    id: 'vi-VN-NamMinhNeural',
    labelVi: 'Nam — Nam Minh (Trầm ấm, chuyên gia)',
    gender: 'male',
    lang: 'vi',
    edgeVoice: 'vi-VN-NamMinhNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nam Minh trầm ấm dành cho bài giảng chuyên sâu.',
  },
  {
    id: 'vi-VN-NamMinhDynamic',
    labelVi: 'Nam — Năng động (Nhịp nhanh, cuốn hút)',
    gender: 'male',
    lang: 'vi',
    edgeVoice: 'vi-VN-NamMinhNeural',
    pitch: '+5Hz',
    rateOffset: 0.06,
    sampleText: 'Xin chào, đây là giọng nam năng động giúp giữ nhịp video luôn sôi nổi.',
  },
  {
    id: 'en-US-AvaNeural',
    labelVi: 'English Female — Ava (Tự nhiên)',
    gender: 'female',
    lang: 'en',
    edgeVoice: 'en-US-AvaNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Hello, this is Ava speaking clearly for bilingual lecture videos.',
  },
  {
    id: 'en-US-AndrewNeural',
    labelVi: 'English Male — Andrew (Học thuật)',
    gender: 'male',
    lang: 'en',
    edgeVoice: 'en-US-AndrewNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Hello, this is Andrew delivering an academic explainer lesson.',
  },
  {
    id: 'zh-CN-XiaoxiaoNeural',
    labelVi: 'Tiếng Trung Nữ — Xiaoxiao (Phổ thông chuẩn)',
    gender: 'female',
    lang: 'zh',
    edgeVoice: 'zh-CN-XiaoxiaoNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: '你好，欢迎来到中文互动视频课程。',
  },
  {
    id: 'zh-CN-YunxiNeural',
    labelVi: 'Tiếng Trung Nam — Yunxi (Trầm ấm, rõ nét)',
    gender: 'male',
    lang: 'zh',
    edgeVoice: 'zh-CN-YunxiNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: '大家好，今天我们一起学习实用汉语语法。',
  },
  {
    id: 'vieneu:Hải Đăng',
    labelVi: 'VieNeu · Hải Đăng (Nam Bắc · Tự nhiên · Offline 48kHz)',
    gender: 'male',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Hải Đăng',
    edgeVoice: 'vi-VN-NamMinhNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nam Hải Đăng từ VieNeu-TTS chạy cục bộ trên máy.',
  },
  {
    id: 'vieneu:Thiện Minh',
    labelVi: 'VieNeu · Thiện Minh (Nam Bắc · Kể chuyện · Offline)',
    gender: 'male',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Thiện Minh',
    edgeVoice: 'vi-VN-NamMinhNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nam Thiện Minh kể chuyện ấm áp trên máy cục bộ.',
  },
  {
    id: 'vieneu:Minh Đức',
    labelVi: 'VieNeu · Minh Đức (Nam Bắc · Tin tức · Offline)',
    gender: 'male',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Minh Đức',
    edgeVoice: 'vi-VN-NamMinhNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nam Minh Đức rõ ràng chuẩn bản tin bài giảng.',
  },
  {
    id: 'vieneu:Minh Triết',
    labelVi: 'VieNeu · Minh Triết (Nam Nam · Tin tức · Offline)',
    gender: 'male',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Minh Triết',
    edgeVoice: 'vi-VN-NamMinhNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nam miền Nam Minh Triết đọc bài giảng trực quan.',
  },
  {
    id: 'vieneu:Quang Sơn',
    labelVi: 'VieNeu · Quang Sơn (Nam Trung · Tự nhiên · Offline)',
    gender: 'male',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Quang Sơn',
    edgeVoice: 'vi-VN-NamMinhNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nam miền Trung Quang Sơn chạy offline trên máy.',
  },
  {
    id: 'vieneu:Mai Anh',
    labelVi: 'VieNeu · Mai Anh (Nữ Bắc · Tin tức · Offline 48kHz)',
    gender: 'female',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Mai Anh',
    edgeVoice: 'vi-VN-HoaiMyNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nữ Mai Anh trong trẻo từ VieNeu-TTS cục bộ.',
  },
  {
    id: 'vieneu:Trúc Ly',
    labelVi: 'VieNeu · Trúc Ly (Nữ Bắc · Tự nhiên · Offline)',
    gender: 'female',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Trúc Ly',
    edgeVoice: 'vi-VN-HoaiMyNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nữ Trúc Ly tự nhiên cho bài giảng học thuật.',
  },
  {
    id: 'vieneu:Ngọc Huyền',
    labelVi: 'VieNeu · Ngọc Huyền (Nữ Bắc · Tự nhiên · Offline)',
    gender: 'female',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Ngọc Huyền',
    edgeVoice: 'vi-VN-HoaiMyNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nữ Ngọc Huyền chạy 100 phần trăm offline trên máy.',
  },
  {
    id: 'vieneu:Thùy Dung',
    labelVi: 'VieNeu · Thùy Dung (Nữ Nam · Tin tức · Offline)',
    gender: 'female',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Thùy Dung',
    edgeVoice: 'vi-VN-HoaiMyNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nữ miền Nam Thùy Dung từ VieNeu-TTS cục bộ.',
  },
  {
    id: 'vieneu:Ngọc Trân',
    labelVi: 'VieNeu · Ngọc Trân (Nữ Trung · Tự nhiên · Offline)',
    gender: 'female',
    lang: 'vi',
    engine: 'local-vieneu',
    vieneuVoice: 'Ngọc Trân',
    edgeVoice: 'vi-VN-HoaiMyNeural',
    pitch: '+0Hz',
    rateOffset: 0,
    sampleText: 'Xin chào, đây là giọng nữ miền Trung Ngọc Trân chạy cục bộ trên máy.',
  },
];

export function getVoiceOption(id?: string): VoiceOptionSpec {
  return VOICE_OPTIONS.find((v) => v.id === id) ?? VOICE_OPTIONS[0];
}

export function narrationForVoice(beat: VideoBeat, voiceId: VoiceId): string {
  const language = getVoiceOption(voiceId).lang;
  const translation = language === 'en' ? beat.narrationEn
    : language === 'zh' ? beat.narrationZh : undefined;
  return translation?.trim() || beat.narration;
}

export type VideoStylePreset = 'reel-explainer' | 'slide-lecture' | 'photo-breakdown';

export interface VideoThemeSpec {
  id: VideoThemeId;
  nameVi: string;
  swatchHex: string;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  gridColor: string;
  inkPrimary: string;
  inkSecondary: string;
  accent: string;
  secondaryAccent: string;
  subBg: string;
  subBorder: string;
  subText: string;
  isDark: boolean;
}

export const VIDEO_THEMES: readonly VideoThemeSpec[] = [
  {
    id: 'cream-editorial',
    nameVi: 'Giấy Kem Học thuật',
    swatchHex: '#E8DAC2',
    bgTop: '#F8F3E8',
    bgMid: '#F3ECE0',
    bgBottom: '#EBE1D0',
    gridColor: 'rgba(130, 114, 90, 0.065)',
    inkPrimary: '#1C1917',
    inkSecondary: '#57534E',
    accent: '#C2410C',
    secondaryAccent: '#0F766E',
    subBg: '#EAE0CE',
    subBorder: 'rgba(120, 102, 78, 0.30)',
    subText: '#1E1B18',
    isDark: false,
  },
  {
    id: 'amber-gold',
    nameVi: 'Vàng Hổ Phách Nổi bật',
    swatchHex: '#F59E0B',
    bgTop: '#FEF9C3',
    bgMid: '#FEF08A',
    bgBottom: '#FDE047',
    gridColor: 'rgba(161, 98, 7, 0.09)',
    inkPrimary: '#1C1917',
    inkSecondary: '#713F12',
    accent: '#B45309',
    secondaryAccent: '#9A3412',
    subBg: '#1C1917',
    subBorder: '#F59E0B',
    subText: '#FEF08A',
    isDark: false,
  },
  {
    id: 'midnight-tech',
    nameVi: 'Xanh Đen 3Blue1Brown',
    swatchHex: '#0F172A',
    bgTop: '#0B1120',
    bgMid: '#111C33',
    bgBottom: '#172540',
    gridColor: 'rgba(148, 163, 184, 0.09)',
    inkPrimary: '#F8FAFC',
    inkSecondary: '#CBD5E1',
    accent: '#38BDF8',
    secondaryAccent: '#F59E0B',
    subBg: 'rgba(15, 23, 42, 0.92)',
    subBorder: '#38BDF8',
    subText: '#F8FAFC',
    isDark: true,
  },
  {
    id: 'emerald-science',
    nameVi: 'Xanh Ngọc Khoa học',
    swatchHex: '#10B981',
    bgTop: '#ECFDF5',
    bgMid: '#D1FAE5',
    bgBottom: '#A7F3D0',
    gridColor: 'rgba(6, 95, 70, 0.07)',
    inkPrimary: '#064E3B',
    inkSecondary: '#047857',
    accent: '#047857',
    secondaryAccent: '#0284C7',
    subBg: '#064E3B',
    subBorder: '#34D399',
    subText: '#ECFDF5',
    isDark: false,
  },
  {
    id: 'crimson-alert',
    nameVi: 'Đỏ Báo chí Nổi bật',
    swatchHex: '#E11D48',
    bgTop: '#FFF1F2',
    bgMid: '#FFE4E6',
    bgBottom: '#FECDD3',
    gridColor: 'rgba(159, 18, 57, 0.07)',
    inkPrimary: '#4C0519',
    inkSecondary: '#881337',
    accent: '#BE123C',
    secondaryAccent: '#1D4ED8',
    subBg: '#881337',
    subBorder: '#FB7185',
    subText: '#FFF1F2',
    isDark: false,
  },
  {
    id: 'obsidian-dark',
    nameVi: 'Tối Obsidian Studio',
    swatchHex: '#111317',
    bgTop: '#191D24',
    bgMid: '#111317',
    bgBottom: '#0B0D10',
    gridColor: 'rgba(148, 163, 184, 0.08)',
    inkPrimary: '#F2F2EF',
    inkSecondary: '#A0A4AD',
    accent: '#F06D42',
    secondaryAccent: '#38BDF8',
    subBg: 'rgba(17, 19, 23, 0.92)',
    subBorder: 'rgba(242, 242, 239, 0.22)',
    subText: '#F2F2EF',
    isDark: true,
  },
  {
    id: 'slate-academic',
    nameVi: 'Trắng Xanh Giảng đường',
    swatchHex: '#2563EB',
    bgTop: '#F8FAFC',
    bgMid: '#F1F5F9',
    bgBottom: '#E2E8F0',
    gridColor: 'rgba(51, 65, 85, 0.065)',
    inkPrimary: '#0F172A',
    inkSecondary: '#475569',
    accent: '#1D4ED8',
    secondaryAccent: '#0F766E',
    subBg: '#0F172A',
    subBorder: '#3B82F6',
    subText: '#F8FAFC',
    isDark: false,
  },
];

export function getVideoTheme(id?: VideoThemeId): VideoThemeSpec {
  return VIDEO_THEMES.find((t) => t.id === id) ?? VIDEO_THEMES[0];
}

/**
 * Merges base Slide Background Theme (light/dark) with optional 2-Color Brand Palette
 * so picking any Brand Palette visibly repaints Title Cards, Diagrams, H5 badges, Progress bars & LMS!
 */
function adjustHexForContrast(hex: string, bgHex: string, minRatio = 4.5): string {
  const parse = (h: string): [number, number, number] | null => {
    const m = String(h || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return null;
    let s = m[1];
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  };
  const lum = (rgb: [number, number, number]): number => {
    const v = rgb.map((c) => {
      const n = c / 255;
      return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const cr = (a: [number, number, number], b: [number, number, number]): number => {
    const l1 = lum(a);
    const l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const toHex = (rgb: [number, number, number]): string =>
    '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();

  const fg = parse(hex);
  const bg = parse(bgHex);
  if (!fg || !bg) return hex;
  if (cr(fg, bg) >= minRatio) return hex;
  const bgL = lum(bg);
  if (bgL < 0.35) {
    // Dark background -> lighten along hue vector toward white
    for (let step = 1; step <= 20; step++) {
      const t = step / 20;
      const cand: [number, number, number] = [
        fg[0] + (255 - fg[0]) * t,
        fg[1] + (255 - fg[1]) * t,
        fg[2] + (255 - fg[2]) * t,
      ];
      if (cr(cand, bg) >= minRatio) return toHex(cand);
    }
    return '#F8FAFC';
  }
  // Light background -> darken along hue vector toward black
  for (let step = 1; step <= 20; step++) {
    const k = 1 - (step / 20) * 0.88;
    const cand: [number, number, number] = [fg[0] * k, fg[1] * k, fg[2] * k];
    if (cr(cand, bg) >= minRatio) return toHex(cand);
  }
  return '#0F172A';
}

export function resolveEffectiveVideoTheme(
  themeId?: VideoThemeId,
  brandPaletteId?: BrandPaletteId,
  artStyleId?: VisualArtStyleId,
): VideoThemeSpec {
  const rawBase = getVideoTheme(themeId);
  const artSurface = getArtStyleSurfaceTokens(artStyleId);
  const artSpec = artStyleId ? getVisualArtStyle(artStyleId) : undefined;
  let base: VideoThemeSpec = rawBase;
  if (artSurface) {
    const polarityChanged = artSurface.isDark !== rawBase.isDark;
    const nextAccent = polarityChanged && artSpec ? artSpec.previewPrimary : rawBase.accent;
    const nextSecondary = polarityChanged && artSpec ? artSpec.previewAccent : rawBase.secondaryAccent;
    base = {
      ...rawBase,
      isDark: artSurface.isDark,
      bgTop: artSurface.bgTop,
      bgMid: artSurface.bgMid,
      bgBottom: artSurface.bgBottom,
      inkPrimary: artSurface.inkPrimary,
      inkSecondary: artSurface.inkSecondary,
      accent: adjustHexForContrast(nextAccent, artSurface.bgMid, 4.3),
      secondaryAccent: adjustHexForContrast(nextSecondary, artSurface.bgMid, 4.1),
    };
  }
  if (!brandPaletteId || brandPaletteId === 'style-default') return base;
  const pal = getBrandPalette(brandPaletteId);
  const safePrimary = adjustHexForContrast(pal.primary, base.bgMid, 2.0);
  const safeSecondary = adjustHexForContrast(pal.accent, base.bgMid, 2.0);
  return {
    ...base,
    accent: safePrimary,
    secondaryAccent: safeSecondary,
    subBorder: safePrimary,
  };
}
export type BeatVisualMode = 'image-focus' | 'diagram-2d' | 'h5-scene' | 'title-card';
export type DiagramPreset =
  | 'pile-group-stress'
  | 'cause-effect-flow'
  | 'layered-cutaway'
  | 'step-timeline'
  | 'comparison-split';

export function hasNativePileDiagram(beat: Pick<VideoBeat, 'diagramPreset' | 'visualMode' | 'h5TemplateId'>): boolean {
  return beat.visualMode === 'diagram-2d' && beat.diagramPreset === 'pile-group-stress' && !beat.h5TemplateId?.startsWith('error:');
}

export function isSceneVisualPending(beat: VideoBeat): boolean {
  if (beat.h5TemplateId?.startsWith('error:')) return true;
  if (beat.visualMode === 'diagram-2d') return !hasNativePileDiagram(beat);
  return beat.visualMode === 'h5-scene' && !beat.h5Html?.trim() && !beat.hasH5;
}

export type AnnotationType =
  | 'arrow'
  | 'spotlight'
  | 'dashedBox'
  | 'callout'
  | 'stressBulb'
  | 'laserCursor';

export interface VectorAnnotation {
  id: string;
  type: AnnotationType;
  /** Normalized 0..1 coordinates on the stage canvas */
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  w?: number;
  h?: number;
  radius?: number;
  label?: string;
  color?: string;
}

export type VisualMixMode = 'auto-hybrid' | 'pure-h5' | 'photo-canva' | 'ai-infographic';

export type PhotoOverlayMode =
  | 'clean-editorial'
  | 'canva-split'
  | 'canva-split-right'
  | 'vox-spotlight'
  | 'magazine-hero'
  | 'polaroid-collage'
  | 'cinema-letterbox'
  | 'blueprint-callout'
  | 'infographic-reveal'
  | 'golden-ratio'
  | 'sun-wind-analysis'
  | 'color-palette-60-30-10'
  | 'before-after-split'
  | 'landmark-hud'
  | 'technical-scan';

export const PHOTO_OVERLAY_OPTIONS: readonly {
  id: PhotoOverlayMode;
  labelVi: string;
  hintVi: string;
}[] = [
  { id: 'canva-split', labelVi: 'Canva Tách đôi · Ảnh Trái + 3 Ý Phải', hintVi: 'Ảnh thật bo góc bên trái + Thẻ kiến thức Canva động bên phải (0 token)' },
  { id: 'canva-split-right', labelVi: 'Canva Đảo chiều · 3 Ý Trái + Ảnh Phải', hintVi: 'Đảo vị trí thẻ kiến thức sang trái, ảnh sang phải để xen kẽ nhịp điệu như Keynote' },
  { id: 'vox-spotlight', labelVi: 'Kính lúp Tiêu điểm · Phong cách Vox / Johnny Harris', hintVi: 'Làm tối nền ảnh, soi sáng & phóng to 1.45× vùng trọng tâm kèm dây chỉ dẫn nổi bật' },
  { id: 'magazine-hero', labelVi: 'Bìa Tạp chí Toàn cảnh · Apple Keynote / Bloomberg', hintVi: 'Ảnh tràn viền điện ảnh + dải chuyển sắc sang trọng + tiêu đề lớn & thẻ ý kính mờ' },
  { id: 'polaroid-collage', labelVi: 'Khung Ảnh Polaroid & Sổ tay · TED-Ed / Nghiên cứu', hintVi: 'Bức ảnh đóng khung Polaroid nghiêng tinh tế dán băng keo giấy kèm ghi chú từng bước' },
  { id: 'cinema-letterbox', labelVi: 'Tư liệu Điện ảnh 2.39:1 · Netflix Documentary', hintVi: 'Hai thanh viền điện ảnh trên/dưới + khung ngắm REC + thẻ chú thích Lower-Third tinh tế' },
  { id: 'blueprint-callout', labelVi: 'Bản vẽ Kỹ thuật · 3 Mũi tên Chỉ điểm (Apple / Y-KT)', hintVi: 'Khung ảnh trên lưới kỹ thuật kèm 3 đường dẫn chỉ điểm tự động ra 3 thẻ thông số' },
  { id: 'clean-editorial', labelVi: 'Ảnh chuẩn Tạp chí (Sạch đẹp toàn khung)', hintVi: 'Lia camera Ken Burns mượt, không che chi tiết ảnh' },
  { id: 'before-after-split', labelVi: 'Trượt So sánh Trước – Sau (Nội thất / Cải tạo)', hintVi: 'Thanh trượt so sánh 2 ảnh hoặc ánh sáng trước – sau mượt mà' },
  { id: 'landmark-hud', labelVi: 'Thẻ Địa danh & Điểm nhấn (Du lịch · NatGeo)', hintVi: 'Phong cách National Geographic tinh tế' },
  { id: 'technical-scan', labelVi: 'Quét Kỹ thuật & Tâm ngắm (Kỹ thuật / Y khoa)', hintVi: 'Tia quét & vòng ngắm định vị chi tiết' },
];

export type ProOpeningPreset =
  | 'fireship-terminal'
  | 'vox-editorial-split'
  | 'apple-keynote-kinetic'
  | 'teded-story-poster'
  | 'netflix-cinema-239'
  | 'arch-blueprint-sheet'
  | 'swiss-bauhaus-grid'
  | 'chalkboard-3b1b';

export type LegacyTitleMotionPreset =
  | 'finance-wave'
  | 'circuit-matrix'
  | 'arch-blueprint'
  | 'sine-interference'
  | 'editorial-ribbon'
  | 'polyhedron-orbit';

export type ResolvedTitleMotionPreset = ProOpeningPreset | LegacyTitleMotionPreset;

export type TitleMotionPreset = 'auto' | ResolvedTitleMotionPreset;

export type OpeningTopicMotif =
  | 'terminal-code'
  | 'network-radar'
  | 'neural-mesh'
  | 'ecg-heartbeat'
  | 'dna-helix'
  | 'finance-candles'
  | 'cad-blueprint'
  | 'math-waves';

export const TITLE_MOTION_OPTIONS: readonly {
  id: TitleMotionPreset;
  labelVi: string;
  hintVi: string;
}[] = [
  {
    id: 'auto',
    labelVi: 'Tự động theo chủ đề (Không trùng lặp)',
    hintVi: 'Tự chọn bố cục Ông lớn & đồ họa động khớp từng đề tài kể cả trong cùng 1 ngành',
  },
  {
    id: 'fireship-terminal',
    labelVi: 'Terminal Khởi động · Fireship / Stripe Dev',
    hintVi: 'Cửa sổ Terminal gõ lệnh khởi chạy + thẻ module sáng dần (CNTT, Lập trình, Hệ thống)',
  },
  {
    id: 'vox-editorial-split',
    labelVi: 'Tạp chí Chia đôi + Highlight · Vox / Bloomberg',
    hintVi: 'Tiêu đề cực lớn căn trái có bút dạ quang quét màu + đồ họa dữ liệu động bên phải',
  },
  {
    id: 'apple-keynote-kinetic',
    labelVi: 'Keynote Trượt Chữ & Thẻ Kính · Apple / Linear',
    hintVi: 'Vầng sáng cực quang mềm + chữ trượt qua mặt nạ + 3 thẻ kính nổi bật từng nhịp',
  },
  {
    id: 'teded-story-poster',
    labelVi: 'Poster Kể chuyện & Nhịp Động · TED-Ed / Kurzgesagt',
    hintVi: 'Thẻ tiêu đề tạp chí bên trái + mảng minh họa động (ECG tim mạch, DNA, quỹ đạo) bên phải',
  },
  {
    id: 'netflix-cinema-239',
    labelVi: 'Điện ảnh 2.39:1 · Netflix Documentary / NatGeo',
    hintVi: 'Hai thanh viền điện ảnh trên/dưới + hiệu ứng giãn chữ mượt + thẻ tư liệu',
  },
  {
    id: 'arch-blueprint-sheet',
    labelVi: 'Tờ Bản vẽ Kỹ thuật CAD · ArchDaily / Revit',
    hintVi: 'Thước chia tọa độ, đường gióng trục tự vẽ & khung tên bản vẽ góc dưới phải',
  },
  {
    id: 'swiss-bauhaus-grid',
    labelVi: 'Lưới Thụy Sĩ 01–02–03 · Swiss / Bauhaus',
    hintVi: 'Chia lưới 2/3 – 1/3 sắc sảo, khối màu hình học & 3 mục đánh số xếp cột phải',
  },
  {
    id: 'chalkboard-3b1b',
    labelVi: 'Sân khấu Toán & Sóng Giao thoa · 3Blue1Brown',
    hintVi: 'Hệ trục, đường cong giải tích & chuỗi xoắn tự vẽ nét mượt quanh tiêu đề học thuật',
  },
];

export const CONCRETE_TITLE_MOTION_PRESETS: readonly ProOpeningPreset[] = [
  'fireship-terminal',
  'vox-editorial-split',
  'apple-keynote-kinetic',
  'teded-story-poster',
  'netflix-cinema-239',
  'arch-blueprint-sheet',
  'swiss-bauhaus-grid',
  'chalkboard-3b1b',
];

const ALL_KNOWN_TITLE_MOTION_PRESETS: readonly ResolvedTitleMotionPreset[] = [
  ...CONCRETE_TITLE_MOTION_PRESETS,
  'finance-wave',
  'circuit-matrix',
  'arch-blueprint',
  'sine-interference',
  'editorial-ribbon',
  'polyhedron-orbit',
];

export function normalizeOpeningPreset(preset: ResolvedTitleMotionPreset): ProOpeningPreset {
  switch (preset) {
    case 'finance-wave':
      return 'vox-editorial-split';
    case 'circuit-matrix':
      return 'fireship-terminal';
    case 'arch-blueprint':
      return 'arch-blueprint-sheet';
    case 'sine-interference':
      return 'chalkboard-3b1b';
    case 'editorial-ribbon':
      return 'teded-story-poster';
    case 'polyhedron-orbit':
      return 'apple-keynote-kinetic';
    default:
      return preset;
  }
}

export function resolveOpeningTopicMotif(domain = '', title = ''): OpeningTopicMotif {
  const hay = `${domain} ${title}`.toLowerCase();
  if (/quả tim|tim mạch|tuần hoàn|huyết áp|nhịp tim|ecg|điện tâm đồ|phổi|hô hấp|y khoa|y dược/.test(hay)) {
    return 'ecg-heartbeat';
  }
  if (/adn|dna|gen\b|di truyền|tế bào|sinh học|protein|vi sinh|enzyme|hóa học|phân tử/.test(hay)) {
    return 'dna-helix';
  }
  if (/xâm nhập|an ninh mạng|bảo mật|ids\b|firewall|bitcoin|blockchain|mật mã|rsa\b|network|mạng máy tính|phi tập trung/.test(hay)) {
    return 'network-radar';
  }
  if (/llm|unsloth|machine learning|deep learning|trí tuệ nhân tạo|neural|transformer|mạng nơ-ron|ai\b|lượng tử/.test(hay)) {
    return 'neural-mesh';
  }
  if (/node\.?js|rust|python|java|c\+\+|android|sql|database|csdl|lập trình|code|coding|docker|git|react|linux|terminal|hệ điều hành|repo|infisical/.test(hay)) {
    return 'terminal-code';
  }
  if (/kinh tế|tiền tệ|tài chính|lạm phát|chứng khoán|ngân hàng|quản trị|marketing|thị trường|gdp|cpi|đầu tư|kinh doanh/.test(hay)) {
    return 'finance-candles';
  }
  if (/kiến trúc|xây dựng|nền móng|nội thất|quy hoạch|công trình|mặt đứng|kết cấu|cơ khí|cầu\b|lrfd|hình học họa hình|phác thảo/.test(hay)) {
    return 'cad-blueprint';
  }
  return 'math-waves';
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministic, topic-aware opening title-card resolver (0 tokens, 100% consistent across Studio, MP4 & LMS HTML).
 * - Honors any explicit non-'auto' preset chosen by the teacher.
 * - In 'auto' mode, matches FINE-GRAINED topic keywords FIRST (so 4 different CS topics or 3 different Medical topics
 *   automatically get totally different "big-studio" opening layouts!), with deterministic seed rotation as tie-breaker.
 */
export function resolveTitleMotionPreset(params: {
  preset?: TitleMotionPreset;
  domain?: string;
  title?: string;
  seed?: string;
}): ResolvedTitleMotionPreset {
  if (
    params.preset &&
    params.preset !== 'auto' &&
    ALL_KNOWN_TITLE_MOTION_PRESETS.includes(params.preset)
  ) {
    return params.preset;
  }

  const hay = `${params.domain ?? ''} ${params.title ?? ''}`.toLowerCase();
  const seedKey = `${params.seed ?? ''}|${params.title ?? ''}`;
  const hash = deterministicHash(seedKey);

  // Fine-grained sub-topic routing so sibling lectures inside the SAME faculty open with distinct archetypes!
  if (/node\.?js|rust|python|c\+\+|java\b|android|docker|linux|terminal|git|infisical|repo/.test(hay)) {
    return 'fireship-terminal';
  }
  if (/sql|cơ sở dữ liệu|csdl|database|hệ quản trị|sư phạm|quản trị|pdca|chất lượng|đại học|đào tạo|giảng dạy|chiến lược|vận hành/.test(hay)) {
    return 'swiss-bauhaus-grid';
  }
  if (/xâm nhập|an ninh mạng|ids\b|bitcoin|blockchain|tiền tệ|lạm phát|chứng khoán|ngân hàng|kinh tế|tài chính|gdp|cpi/.test(hay)) {
    return 'vox-editorial-split';
  }
  if (/llm|unsloth|trí tuệ nhân tạo|machine learning|deep learning|neural|marketing|khởi nghiệp|sản phẩm/.test(hay)) {
    return 'apple-keynote-kinetic';
  }
  if (/quả tim|tim mạch|tuần hoàn|y khoa|y dược|ngoại ngữ|tiếng anh|tiếng nhật|giáo dục|màu sắc/.test(hay)) {
    return 'teded-story-poster';
  }
  if (/kiến trúc|xây dựng|nền móng|cầu\b|lrfd|nội thất|quy hoạch|công trình|mặt đứng|kết cấu|cơ khí|phác thảo/.test(hay)) {
    return 'arch-blueprint-sheet';
  }
  if (/luật|hiến pháp|hợp đồng|tòa án|du lịch|lịch sử|văn hóa|di sản|hội an|xã hội/.test(hay)) {
    return hash % 2 === 0 ? 'netflix-cinema-239' : 'swiss-bauhaus-grid';
  }
  if (/toán|tích phân|đạo hàm|hình học|vật lý|hóa học|adn|dna|gen\b|sinh học|lượng tử|rsa\b|quỹ đạo|orbit/.test(hay)) {
    return 'chalkboard-3b1b';
  }

  // Reserve 'arch-blueprint-sheet' strictly for architecture/engineering topics; never pick it randomly for other domains.
  const genericPool = CONCRETE_TITLE_MOTION_PRESETS.filter((p) => p !== 'arch-blueprint-sheet');
  return genericPool[hash % genericPool.length];
}

export type BeatSceneKind =
  | 'concept-diagram'
  | 'data-chart'
  | 'architecture-flow'
  | 'comparison-vs'
  | 'simulation-math'
  | 'simulation-3d'
  | 'algo-code'
  | 'circuit-physics'
  | 'chem-molecule'
  | 'biomed-anatomy'
  | 'chart-finance'
  | 'geo-map'
  | 't-account'
  | 'matrix-2x2'
  | 'language-studio'
  | 'editorial-timeline'
  | 'swimlane-process';

export type BeatLayoutRhythm =
  | 'hero-hook'
  | 'full-simulation'
  | 'split-left'
  | 'split-right'
  | 'code-live-graph'
  | 'before-after'
  | 'dark-spotlight';

/** 8 distinct visual simulation & diagram families so chapters never repeat the same 3-box flowchart */
export type BeatSimulationFamily =
  | 'physical-metaphor'
  | 'layered-cutaway'
  | 'live-flow-sankey'
  | 'metric-chart-gauge'
  | 'dramatic-split-contrast'
  | 'causal-timeline'
  | 'interactive-workbench'
  | 'editorial-hero-poster';

/** 7 Cinematic Stage Archetypes that break out of the repetitive "White Box + 3 Bullets" slide mold */
export type CinematicSceneArchetype =
  | 'frameless-canvas'
  | 'hero-stat-spotlight'
  | 'triptych-story-strip'
  | 'split-arena-contrast'
  | 'teaching-workbench'
  | 'journey-timeline'
  | 'editorial-takeaway';

/** Responsive stage shells & cinematic scene archetypes across 16:9 <-> 9:16 */
export type BeatStageShell =
  | 'frameless-canvas'
  | 'hero-stat-spotlight'
  | 'triptych-story-strip'
  | 'journey-timeline'
  | 'editorial-takeaway'
  | 'sim-right-notes-left'
  | 'sim-left-notes-right'
  | 'sim-top-notes-bottom'
  | 'notes-top-sim-bottom'
  | 'split-contrast-arena';

export type ResolvedPhotoSource = 'wikimedia' | 'pexels' | 'pixabay' | 'openverse' | 'ai-generated';

// Older caches labelled all stock photos as Wikimedia. Only correct known resolver IDs.
export function photoSourceFromId(assetId: unknown, source: unknown): 'upload' | ResolvedPhotoSource | undefined {
  if (source === 'wikimedia' && typeof assetId === 'string') {
    const provider = assetId.split('_')[0];
    if (provider === 'pexels' || provider === 'pixabay' || provider === 'openverse') return provider;
  }
  return source === 'upload' || source === 'wikimedia' || source === 'ai-generated' ||
    source === 'pexels' || source === 'pixabay' || source === 'openverse' ? source : undefined;
}

export interface VideoBeat {
  /** Explicit pedagogical reuse of a prior visual model; included in teacher-review hash. */
  visualContinuity?: { fromBeatId: string; reason: string };
  id: string;
  title: string;
  visualMode: BeatVisualMode;
  assetId?: string;
  /** Optional second image for Before–After split comparison on real photos */
  compareAssetId?: string;
  /** Professional 2D analytical overlay rendered directly over real photography (0đ) */
  photoOverlay?: PhotoOverlayMode;
  /** Opening title-card procedural Canvas 2D backdrop animation (0đ) */
  titleMotionPreset?: TitleMotionPreset;
  diagramPreset?: DiagramPreset;
  diagramLabels?: string[];
  diagramStage?: number; // 0..3 progression inside diagram
  /** Self-contained HTML5 + SVG + Canvas scene exposing window.__seek(progress: 0..1) */
  h5Html?: string;
  /** Lightweight summary flag populated by ?summary=1 when non-hero h5Html is omitted */
  hasH5?: boolean;
  h5TemplateId?: string;
  /** Real-world photo search query (English/Vietnamese) proposed by AI for Architecture/Interior/Tourism scenes */
  imageQuery?: string;
  /** Origin of resolved image asset */
  imageSource?: 'upload' | ResolvedPhotoSource;
  /** Preferred visual archetype hint */
  archetypeId?: string;
  /** Visual Director semantic scene classification chosen by Storyboard AI to pick exact offline toolkit */
  sceneKind?: BeatSceneKind;
  /** Anti-monotony visual layout rhythm alternating across beats */
  layoutRhythm?: BeatLayoutRhythm;
  /** Distinct simulation/visualization family assigned by Storyboard Art Director */
  simulationFamily?: BeatSimulationFamily;
  /** Responsive teaching layout shell pairing simulation + explanatory notes cleanly on 16:9 & 9:16 */
  stageShell?: BeatStageShell;
  /** Concrete 1-2 sentence scene visual concept describing what simulation/diagram appears */
  visualConcept?: string;
  /** Specific teaching state-change animation synced to narration progress */
  animationAction?: string;
  /** Optional semantic simulation engine hint chosen by Storyboard AI ("custom-svg-metaphor" or "<VendorViz.method>") */
  engineHint?: string;
  /** Semantic Visual Plan emitted by Storyboard Scene Director, scoped to the active Domain Skill Pack */
  visualPlan?: BeatVisualPlan;
  /** Source page/slide/section citation when grounded in an uploaded document (e.g. "Trang 11–12") */
  sourceRef?: string;
  /** Short verbatim keyword/formula/table anchor from the source document */
  sourceAnchor?: string;
  /** Compact verbatim excerpt passed to H5 generator to keep diagrams 100% faithful to source */
  sourceExcerpt?: string;
  /** Camera focal point & Ken Burns zoom */
  focusX: number;
  focusY: number;
  zoomFrom: number;
  zoomTo: number;
  /** Vietnamese voice narration read aloud */
  narration: string;
  /** Optional English subtitle/narration line for EN or Bilingual subtitles */
  narrationEn?: string;
  /** Optional Japanese subtitle line for JA or Bilingual VI+JA subtitles */
  narrationJa?: string;
  /** Optional Simplified Chinese subtitle/narration line for ZH or Bilingual VI+ZH subtitles */
  narrationZh?: string;
  /** Exact duration in milliseconds (probed by ffprobe or estimated from words) */
  durationMs: number;
  audioUrl?: string;
  audioId?: string;
  annotations: VectorAnnotation[];
}

export interface IngestCompressionStats {
  originalChars: number;
  finalChars: number;
  savedPct: number;
  totalUnits: number;
  removedBoilerplateLines: number;
  extractedImages: number;
  droppedNoiseImages: number;
  speakerNotesCount?: number;
}

export interface IngestedAsset {
  id: string;
  name: string;
  kind: 'image' | 'slide' | 'document';
  mimeType: string;
  dataUrl?: string;
  extractedText?: string;
  width?: number;
  height?: number;
  sizeBytes: number;
  savedVisionPct?: number;
  compressionStats?: IngestCompressionStats;
  sourceCoverage?: { totalPages: number; textPages: number[]; unreadPages: number[] };
  sourceUrl?: string;
  attribution?: string;
  license?: string;
}

export interface TokenUsageRecord {
  eventId?: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  /** Input tokens served from provider prompt cache (e.g. Google Implicit Cache -75%) */
  cachedInputTokens?: number;
  /** Hidden reasoning tokens billed at output rate (Gemini 2.5 / 3.x) */
  thinkingTokens?: number;
  totalTokens: number;
  costUsd: number;
  costVnd: number;
  stage?: 'storyboard' | 'h5' | 'rewrite' | 'suggest' | 'other';
  createdAt: string;
  note?: string;
}

export interface ProjectTokenSummary {
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
  costUsd: number;
  costVnd: number;
  callCount: number;
  storyboardVnd: number;
  h5Vnd: number;
  otherVnd: number;
}

export function summarizeProjectTokenUsage(
  project?: Pick<LectureVideoProject, 'tokenHistory' | 'lastTokenUsage'> | null,
): ProjectTokenSummary {
  const empty: ProjectTokenSummary = {
    totalTokens: 0,
    inputTokens: 0,
    outputTokens: 0,
    cachedInputTokens: 0,
    thinkingTokens: 0,
    costUsd: 0,
    costVnd: 0,
    callCount: 0,
    storyboardVnd: 0,
    h5Vnd: 0,
    otherVnd: 0,
  };
  if (!project) return empty;
  const records: TokenUsageRecord[] =
    Array.isArray(project.tokenHistory) && project.tokenHistory.length > 0
      ? project.tokenHistory
      : project.lastTokenUsage
        ? [project.lastTokenUsage]
        : [];
  for (const r of records) {
    empty.totalTokens += r.totalTokens || 0;
    empty.inputTokens += r.inputTokens || 0;
    empty.outputTokens += r.outputTokens || 0;
    empty.cachedInputTokens += r.cachedInputTokens || 0;
    empty.thinkingTokens += r.thinkingTokens || 0;
    empty.costUsd = Number((empty.costUsd + (r.costUsd || 0)).toFixed(5));
    empty.costVnd += r.costVnd || 0;
    empty.callCount += 1;
    const noteLower = (r.note || '').toLowerCase();
    const stage =
      r.stage ||
      (noteLower.includes('h5')
        ? 'h5'
        : noteLower.includes('kịch bản') || noteLower.includes('storyboard')
          ? 'storyboard'
          : 'other');
    if (stage === 'storyboard') empty.storyboardVnd += r.costVnd || 0;
    else if (stage === 'h5') empty.h5Vnd += r.costVnd || 0;
    else empty.otherVnd += r.costVnd || 0;
  }
  return empty;
}

export type BgmTrackId = 'none' | 'ambient-piano' | 'tech-pulse' | 'travel-acoustic';
export type TransitionStyle = 'crossfade' | 'slide-fade' | 'zoom-fade' | 'cut';

export const SCENE_TRANSITION_DURATION_MS = 560;
export const BEAT_BREATHING_PAUSE_MS = 650;

export interface SceneLayerTransform {
  beatId: string;
  beatIndex: number;
  opacity: number;
  translateXPct: number;
  scale: number;
  /** Subtle HyperFrames blur-swap transition polish in pixels (0 outside seam) */
  blurPx?: number;
  zIndex: number;
  seekFrac: number;
}

export interface SceneTransitionState {
  active: SceneLayerTransform;
  outgoing: SceneLayerTransform | null;
  inTransition: boolean;
  transitionProgress: number;
  preloadNextBeatId: string | null;
}

/**
 * Computes true dual-layer overlapping cinema transitions (zero dip-to-blank flicker)
 * shared identically by Studio Preview, Embed Player, and Headless MP4 Export.
 */
export function computeSceneTransitionState(
  beats: VideoBeat[],
  globalMs: number,
  transitionStyle: TransitionStyle = 'crossfade',
  transitionDurationMs: number = SCENE_TRANSITION_DURATION_MS,
): SceneTransitionState | null {
  if (!beats || beats.length === 0) return null;

  const safeMs = Math.max(0, globalMs);
  let cursor = 0;
  let activeIndex = beats.length - 1;
  let activeStartMs = 0;

  for (let i = 0; i < beats.length; i++) {
    const dur = Math.max(1000, beats[i].durationMs || 4000);
    if (safeMs < cursor + dur || i === beats.length - 1) {
      activeIndex = i;
      activeStartMs = cursor;
      break;
    }
    cursor += dur;
  }

  const activeBeat = beats[activeIndex];
  const activeDur = Math.max(1000, activeBeat.durationMs || 4000);
  const localMs = Math.max(0, Math.min(activeDur, safeMs - activeStartMs));
  const localFrac = Math.max(0, Math.min(1, localMs / activeDur));
  const preloadNextBeatId =
    activeIndex + 1 < beats.length && activeDur - localMs <= 1600
      ? beats[activeIndex + 1].id
      : null;

  const effectiveTransMs =
    transitionStyle === 'cut' || activeIndex === 0
      ? 0
      : Math.min(transitionDurationMs, Math.round(activeDur * 0.35));

  if (effectiveTransMs <= 0 || localMs >= effectiveTransMs) {
    return {
      active: {
        beatId: activeBeat.id,
        beatIndex: activeIndex,
        opacity: 1,
        translateXPct: 0,
        scale: 1,
        zIndex: 3,
        seekFrac: localFrac,
      },
      outgoing: null,
      inTransition: false,
      transitionProgress: 1,
      preloadNextBeatId,
    };
  }

  const prevBeat = beats[activeIndex - 1];
  const raw = Math.max(0, Math.min(1, localMs / effectiveTransMs));
  // Smooth easeOutCubic curve — crisp start, gentle effortless settle
  const eased = 1 - Math.pow(1 - raw, 3);

  if (transitionStyle === 'slide-fade') {
    return {
      active: {
        beatId: activeBeat.id,
        beatIndex: activeIndex,
        opacity: Math.min(1, eased * 1.18),
        translateXPct: Number((6.0 * (1 - eased)).toFixed(3)),
        scale: 1,
        zIndex: 3,
        seekFrac: localFrac,
      },
      outgoing: {
        beatId: prevBeat.id,
        beatIndex: activeIndex - 1,
        opacity: Number((1 - 0.35 * eased).toFixed(4)),
        translateXPct: Number((-4.0 * eased).toFixed(3)),
        scale: Number((1 - 0.015 * eased).toFixed(4)),
        zIndex: 2,
        seekFrac: 1,
      },
      inTransition: true,
      transitionProgress: eased,
      preloadNextBeatId,
    };
  }

  if (transitionStyle === 'zoom-fade') {
    return {
      active: {
        beatId: activeBeat.id,
        beatIndex: activeIndex,
        opacity: Number(eased.toFixed(4)),
        translateXPct: 0,
        scale: Number((0.965 + 0.035 * eased).toFixed(4)),
        blurPx: Number(((1 - eased) * 4.5).toFixed(2)),
        zIndex: 3,
        seekFrac: localFrac,
      },
      outgoing: {
        beatId: prevBeat.id,
        beatIndex: activeIndex - 1,
        opacity: Number((1 - 0.45 * eased).toFixed(4)),
        translateXPct: 0,
        scale: Number((1 + 0.03 * eased).toFixed(4)),
        blurPx: Number((eased * 5).toFixed(2)),
        zIndex: 2,
        seekFrac: 1,
      },
      inTransition: true,
      transitionProgress: eased,
      preloadNextBeatId,
    };
  }

  // Default: 'crossfade' — HyperFrames blur-swap + opaque-underlay dissolve (ZERO background bleed!)
  return {
    active: {
      beatId: activeBeat.id,
      beatIndex: activeIndex,
      opacity: Number(eased.toFixed(4)),
      translateXPct: 0,
      scale: Number((1.016 - 0.016 * eased).toFixed(4)),
      blurPx: Number(((1 - eased) * 4).toFixed(2)),
      zIndex: 3,
      seekFrac: localFrac,
    },
    outgoing: {
      beatId: prevBeat.id,
      beatIndex: activeIndex - 1,
      opacity: 1,
      translateXPct: 0,
      scale: Number((1 - 0.012 * eased).toFixed(4)),
      blurPx: Number((eased * 4.5).toFixed(2)),
      zIndex: 2,
      seekFrac: 1,
    },
    inTransition: true,
    transitionProgress: eased,
    preloadNextBeatId,
  };
}

export function formatLayerTransformCss(layer: Pick<SceneLayerTransform, 'translateXPct' | 'scale'>): string {
  if (Math.abs(layer.translateXPct) < 0.005 && Math.abs(layer.scale - 1) < 0.0005) {
    return 'translate3d(0, 0, 0) scale(1)';
  }
  return `translate3d(${layer.translateXPct}%, 0, 0) scale(${layer.scale})`;
}

/**
 * 60fps Audio-Locked Smooth Clock (Phase-Locked Loop):
 * Eliminates HTMLAudioElement.currentTime 25Hz staircase jitter that makes GSAP animations stutter,
 * while staying tightly synchronized with spoken narration and never stepping backward.
 */
export function advanceSmoothAudioClock(params: {
  prevMs: number;
  dtMs: number;
  audioMs: number;
  beatStartMs: number;
  beatEndMs: number;
}): number {
  const { prevMs, dtMs, audioMs, beatStartMs, beatEndMs } = params;
  const maxAllowed = Math.max(beatStartMs, beatEndMs - 16);
  const predicted = prevMs + Math.max(0, Math.min(100, dtMs));
  const drift = audioMs - predicted;
  // Large jump (e.g. seek or tab wakeup) -> converge quickly; tiny step jitter -> smooth low-pass blend
  const gain = Math.abs(drift) > 220 ? 0.42 : 0.14;
  const blended = predicted + drift * gain;
  // Monotonic clamp within current beat: never step backward during normal forward playback
  const monotonic = Math.max(prevMs, Math.max(beatStartMs, blended));
  return Math.min(maxAllowed, monotonic);
}

export interface StudioBrandKit {
  enabled: boolean;
  schoolName: string;
  facultyName: string;
  lecturerName: string;
  logoDataUrl?: string;
  logoPosition: 'top-left' | 'top-right';
  outroTagline: string;
}

export const DEFAULT_BRAND_KIT: StudioBrandKit = {
  enabled: false,
  schoolName: 'Đại học Kiến trúc & Công nghệ',
  facultyName: '',
  lecturerName: '',
  logoDataUrl: undefined,
  logoPosition: 'top-right',
  outroTagline: 'Cảm ơn các bạn đã theo dõi bài giảng!',
};

export type LectureDepthPreset =
  | 'summary'
  | 'balanced'
  | 'in-depth'
  | 'comprehensive';

export interface LectureDepthSpec {
  id: LectureDepthPreset;
  labelVi: string;
  rangeVi: string;
  shortTagVi: string;
  descriptionVi: string;
  defaultDurationSec: number;
  beatRange: [number, number];
  isAutoBadge?: boolean;
  pedagogyDirectiveVi: string;
}

export const LECTURE_DEPTH_PRESETS: LectureDepthSpec[] = [
  {
    id: 'summary',
    labelVi: 'Tóm tắt',
    rangeVi: '~ 1–3 phút',
    shortTagVi: 'Tóm tắt · 1–3p',
    descriptionVi: 'Cô đọng ý chính, nhịp nhanh (6–10 cảnh)',
    defaultDurationSec: 120,
    beatRange: [6, 10],
    pedagogyDirectiveVi:
      'MỨC ĐỘ TÓM TẮT (1–3 phút): Đi thẳng vào khái niệm cốt lõi, 1 ví dụ đắt giá và kết luận ghi nhớ. Mỗi cảnh súc tích 20–30 từ, nhịp nhanh gọn.',
  },
  {
    id: 'balanced',
    labelVi: 'Cân bằng',
    rangeVi: '~ 3–5 phút',
    shortTagVi: 'Cân bằng · 3–5p',
    descriptionVi: 'Chuẩn bài giảng LMS: lý thuyết + ví dụ (12–16 cảnh)',
    defaultDurationSec: 225,
    beatRange: [12, 16],
    pedagogyDirectiveVi:
      'MỨC ĐỘ CÂN BẰNG (3–5 phút — Chuẩn micro-learning): Cấu trúc đủ 4 chặng: (1) Đặt vấn đề hấp dẫn, (2) Giải thích bản chất trực quan từng bước, (3) Ví dụ thực tế/số liệu, (4) So sánh & Tổng kết ứng dụng.',
  },
  {
    id: 'in-depth',
    labelVi: 'Chuyên sâu',
    rangeVi: '~ 5–7 phút',
    shortTagVi: 'Chuyên sâu · 5–7p',
    descriptionVi: 'Phân tích sâu công thức, so sánh & lỗi sai (16–22 cảnh)',
    defaultDurationSec: 360,
    beatRange: [16, 22],
    pedagogyDirectiveVi:
      'MỨC ĐỘ CHUYÊN SÂU (5–7 phút): Mổ xẻ chi tiết nguyên lý, cơ chế nội tại, công thức/thông số chuẩn, so sánh đa phương án, chỉ rõ các lỗi sai sinh viên hay mắc và bài học áp dụng vào đồ án/thực tế.',
  },
  {
    id: 'comprehensive',
    labelVi: 'Toàn diện',
    rangeVi: '~ tự động',
    shortTagVi: 'Toàn diện',
    descriptionVi: 'AI tự co giãn theo độ dài tài liệu/slide tải lên',
    defaultDurationSec: 300,
    beatRange: [10, 26],
    isAutoBadge: true,
    pedagogyDirectiveVi:
      'MỨC ĐỘ TOÀN DIỆN (Tự động theo tài liệu): Bao quát đầy đủ MỌI chương mục, slide, hình ảnh và luận điểm quan trọng mà giảng viên cung cấp — không cắt xén kiến thức cốt lõi, chia cảnh mạch lạc theo từng ý lớn.',
  },
];

export function inferDepthPresetFromDuration(durationSec: number): LectureDepthPreset {
  if (durationSec <= 165) return 'summary';
  if (durationSec <= 285) return 'balanced';
  return 'in-depth';
}

export function resolveLectureDepthPlan(params: {
  depthPreset?: LectureDepthPreset;
  targetDurationSec?: number;
  docChars?: number;
  imageCount?: number;
  promptChars?: number;
}): {
  preset: LectureDepthSpec;
  effectiveDurationSec: number;
  targetBeats: number;
  targetWords: number;
  pedagogyDirectiveVi: string;
} {
  const depthId: LectureDepthPreset =
    params.depthPreset ??
    inferDepthPresetFromDuration(params.targetDurationSec ?? 150);
  const preset =
    LECTURE_DEPTH_PRESETS.find((p) => p.id === depthId) ?? LECTURE_DEPTH_PRESETS[1];

  let effectiveDurationSec: number;
  if (depthId === 'comprehensive') {
    // Dynamically scale duration from uploaded document chars + images + prompt richness (3–9.5 min)
    const docChars = Math.max(0, params.docChars ?? 0);
    const imageCount = Math.max(0, params.imageCount ?? 0);
    const promptChars = Math.max(0, params.promptChars ?? 0);
    const fromDocs = Math.round((docChars / 1000) * 48); // ~48s per 1,000 chars of slide/PDF text
    const fromImages = imageCount * 32; // ~32s deep analysis per real photo
    const fromPrompt = promptChars > 180 ? 60 : 0;
    effectiveDurationSec = Math.max(180, Math.min(570, 150 + fromDocs + fromImages + fromPrompt));
  } else if (typeof params.targetDurationSec === 'number' && params.targetDurationSec > 0) {
    effectiveDurationSec = Math.max(45, Math.min(600, params.targetDurationSec));
  } else {
    effectiveDurationSec = preset.defaultDurationSec;
  }

  const [minBeats, maxBeats] = preset.beatRange;
  const rawBeats = Math.round(effectiveDurationSec / 16);
  let targetBeats = Math.max(minBeats, Math.min(maxBeats, rawBeats));
  // Anti-Padding Guard for short uploaded textbook sections (e.g. a 180-word intro like C6.1):
  // Never stretch 3 short paragraphs into 11-12 repetitive slides with duplicated visual metaphors!
  const docChars = Math.max(0, params.docChars ?? 0);
  const imageCount = Math.max(0, params.imageCount ?? 0);
  if (docChars > 0 && imageCount === 0 && docChars < 2200) {
    const docBeatCap =
      docChars < 1200
        ? Math.max(5, Math.min(7, Math.round(docChars / 155) + 2))
        : 9;
    if (targetBeats > docBeatCap) {
      targetBeats = docBeatCap;
      effectiveDurationSec = Math.min(effectiveDurationSec, targetBeats * 16);
    }
  }
  const targetWords = Math.round(effectiveDurationSec * 2.55);

  return {
    preset,
    effectiveDurationSec,
    targetBeats,
    targetWords,
    pedagogyDirectiveVi: preset.pedagogyDirectiveVi,
  };
}

export type StudioProjectMode = 'lecture' | 'simulation';

export interface LectureVideoProject {
  /** Optimistic concurrency version supplied by the repository. */
  revision?: number;
  id: string;
  title: string;
  domain: string;
  prompt: string;
  /** 'lecture' (multi-scene lecture video, default) vs 'simulation' (single continuous interactive stage across narrated chapters) */
  projectMode?: StudioProjectMode;
  /** Single persistent HTML5/WebGL/SVG stage shared across all narrated chapters when projectMode === 'simulation' */
  sharedStageHtml?: string;
  aspectRatio: AspectRatio;
  stylePreset: VideoStylePreset;
  themeId?: VideoThemeId;
  /** Optional University Faculty preset for multidisciplinary schools */
  facultyId?: UniversityFacultyId;
  /** Visual Art Style preset (14 curated styles across Education, Business, Tech & Creative) */
  artStyleId?: VisualArtStyleId;
  /** 2-color Brand Palette overriding primary/accent across H5, Infographic & Embed */
  brandPaletteId?: BrandPaletteId;
  /** Absent on legacy projects: retain their stored appearance until explicitly changed. */
  appearanceMode?: 'auto' | 'manual';
  /** Default reveal animation style for scenes */
  revealAnimation?: RevealAnimationPreset;
  subtitlePreset: SubtitlePreset;
  subtitleMode?: SubtitleLanguageMode;
  /** Distance from bottom edge in % (default 3 — crisp & non-obstructive!) */
  subtitleBottomPct?: number;
  voiceId: VoiceId;
  speechRate: number;
  targetDurationSec: number;
  /** Pedagogical depth & duration tier (Summary / Balanced / In-depth / Comprehensive) */
  depthPreset?: LectureDepthPreset;
  /** Hybrid visual strategy: auto-hybrid (Canva + Real Photo + H5), pure-h5, or photo-canva */
  visualMixMode?: VisualMixMode;
  /** Optional royalty-free local BGM mixed with FFmpeg auto-ducking */
  bgmTrack?: BgmTrackId;
  /** Subtle transition whoosh/chime SFX between scenes (default true) */
  sfxEnabled?: boolean;
  /** Beat-to-beat MP4 transition style */
  transitionStyle?: TransitionStyle;
  /** Optional faculty/lecturer Brand Kit watermark & intro/outro */
  brandKit?: StudioBrandKit;
  assets: IngestedAsset[];
  beats: VideoBeat[];
  reviewedByTeacher: boolean;
  teacherReview?: { contentHash: string; reviewedAt: string };
  lastTokenUsage?: TokenUsageRecord;
  /** Cumulative per-project AI token/VND ledger across storyboard + H5 + rewrites */
  tokenHistory?: TokenUsageRecord[];
  /** Source faithfulness mode: open-knowledge (no file) vs strict-source / guided-expand (with file) */
  groundingMode?: 'open-knowledge' | 'strict-source' | 'guided-expand';
  /** Zero-token fidelity check report against uploaded source text */
  groundingReport?: {
    mode: 'open-knowledge' | 'strict-source' | 'guided-expand';
    overallScore: number;
    groundedBeats: number;
    reviewBeats: number;
    totalCheckedBeats: number;
    sourceSummaryVi: string;
    beats: Array<{
      beatId: string;
      beatTitle: string;
      sourceRef?: string;
      score: number;
      status: 'grounded' | 'review' | 'unverified';
      unmatchedEntities: string[];
      matchedAnchors: string[];
    }>;
  };
  /** Optional link to a multi-chapter TextbookSeries */
  seriesId?: string;
  seriesSectionId?: string;
  episodeCode?: string;
  updatedAt: string;
}

export type ProviderId =
  | 'demo'
  | 'gemini'
  | 'antigravity-cli'
  | 'deepseek'
  | 'openai'
  | 'openrouter'
  | 'ollama-local'
  | 'lmstudio-local'
  | 'vllm-local';

export interface ProviderPresetMeta {
  id: ProviderId;
  label: string;
  category: 'cloud' | 'localhost' | 'demo';
  supportsVision: boolean;
  defaultBaseUrl: string;
  defaultModel: string;
  recommendedModels: string[];
  inputUsdPer1M: number;
  outputUsdPer1M: number;
  descriptionVi: string;
}

export const PROVIDER_PRESETS: readonly ProviderPresetMeta[] = [
  {
    id: 'gemini',
    label: 'Google Gemini / Vertex Express (Khuyên dùng Cloud)',
    category: 'cloud',
    supportsVision: true,
    defaultBaseUrl: 'https://aiplatform.googleapis.com/v1/publishers/google',
    defaultModel: 'gemini-3.5-flash',
    recommendedModels: [
      'gemini-3.5-flash',
      'gemini-3.1-pro-preview',
      'gemini-3-flash-preview',
      'gemini-2.5-flash',
    ],
    inputUsdPer1M: 0.3,
    outputUsdPer1M: 2.5,
    descriptionVi: 'Đọc ảnh + viết tiếng Việt xuất sắc, chỉ ~150-230 VNĐ cho mỗi video 2-3 phút.',
  },
  {
    id: 'antigravity-cli',
    label: 'Antigravity CLI (agy — Dùng thẳng tài khoản trên máy)',
    category: 'localhost',
    supportsVision: true,
    defaultBaseUrl: 'agy',
    defaultModel: 'gemini-4-neon-medium',
    recommendedModels: [
      'gemini-helium-high',
      'gemini-helium-medium',
      'gemini-helium-low',
      'gemini-helium-xhigh',
      'gemini-4-hydrogen-low',
      'gemini-4-neon-low',
      'gemini-4-neon-medium',
      'gemini-4-neon-high',
      'gemini-4-carbon-low',
    ],
    inputUsdPer1M: 0,
    outputUsdPer1M: 0,
    descriptionVi:
      'Gọi trực tiếp Antigravity CLI (agy) đã đăng nhập trên máy local — không cần API Key rời, hỗ trợ cả đọc ảnh tải lên.',
  },
  {
    id: 'ollama-local',
    label: 'Ollama Localhost (0đ — Chạy Offline trên máy)',
    category: 'localhost',
    supportsVision: true,
    defaultBaseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: 'qwen3.5:9b',
    recommendedModels: [
      'qwen3.5:9b',
      'qwen2.5-coder:7b',
      'qwen3.5:4b',
      'qwen2.5vl:7b',
      'qwen3-coder:30b',
    ],
    inputUsdPer1M: 0,
    outputUsdPer1M: 0,
    descriptionVi:
      'Chạy Offline 0đ bằng Alibaba Qwen3.5-9B (đời mới 2026: Vision + vẽ H5 SVG/GSAP) vừa đẹp 100% GPU Mac M2 16GB.',
  },
  {
    id: 'lmstudio-local',
    label: 'LM Studio Localhost (0đ — Giao diện đồ họa)',
    category: 'localhost',
    supportsVision: true,
    defaultBaseUrl: 'http://127.0.0.1:1234/v1',
    defaultModel: 'qwen2.5-vl-7b-instruct',
    recommendedModels: [
      'qwen2.5-vl-7b-instruct',
      'internvl2.5-8b',
      'minicpm-v-2_6',
      'deepseek-r1-distill-qwen-14b',
    ],
    inputUsdPer1M: 0,
    outputUsdPer1M: 0,
    descriptionVi: 'Tải model Qwen2.5-VL / InternVL 1 click trên Mac/Windows và bật Local Server cổng 1234.',
  },
  {
    id: 'vllm-local',
    label: 'vLLM / SGLang Server Nội bộ (0đ — GPU trường/lab)',
    category: 'localhost',
    supportsVision: true,
    defaultBaseUrl: 'http://127.0.0.1:8000/v1',
    defaultModel: 'Qwen/Qwen2.5-VL-7B-Instruct',
    recommendedModels: [
      'Qwen/Qwen2.5-VL-7B-Instruct',
      'OpenGVLab/InternVL2_5-8B',
      'Qwen/Qwen2.5-VL-72B-Instruct',
    ],
    inputUsdPer1M: 0,
    outputUsdPer1M: 0,
    descriptionVi: 'Chuẩn triển khai server trường đại học Trung Quốc (GPU RTX 4090 / A100), tốc độ cao.',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek API (Siêu rẻ cho Slide/Tài liệu text)',
    category: 'cloud',
    supportsVision: false,
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    recommendedModels: ['deepseek-chat', 'deepseek-reasoner'],
    inputUsdPer1M: 0.27,
    outputUsdPer1M: 1.1,
    descriptionVi: 'Viết kịch bản giảng dạy sâu từ PDF/PPTX/DOCX cực rẻ (~100 VNĐ/video).',
  },
  {
    id: 'openai',
    label: 'OpenAI API (GPT-4.1-mini / GPT-4o-mini)',
    category: 'cloud',
    supportsVision: true,
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4.1-mini',
    recommendedModels: ['gpt-4.1-mini', 'gpt-4o-mini', 'gpt-4.1'],
    inputUsdPer1M: 0.4,
    outputUsdPer1M: 1.6,
    descriptionVi: 'Đọc ảnh + xuất JSON chặt chẽ, ổn định cao.',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (Gọi Qwen2.5-VL / Gemini / DeepSeek qua 1 key)',
    category: 'cloud',
    supportsVision: true,
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'qwen/qwen2.5-vl-72b-instruct',
    recommendedModels: [
      'qwen/qwen2.5-vl-72b-instruct',
      'google/gemini-2.5-flash',
      'deepseek/deepseek-chat',
    ],
    inputUsdPer1M: 0.4,
    outputUsdPer1M: 1.2,
    descriptionVi: 'Thử ngay Qwen2.5-VL-72B của Alibaba trên cloud mà không cần GPU cục bộ.',
  },
  {
    id: 'demo',
    label: 'Chế độ Demo Không cần API Key (0 token)',
    category: 'demo',
    supportsVision: true,
    defaultBaseUrl: '',
    defaultModel: 'local-storyboard-engine',
    recommendedModels: ['local-storyboard-engine'],
    inputUsdPer1M: 0,
    outputUsdPer1M: 0,
    descriptionVi: 'Sinh khung kịch bản mẫu trực tiếp bằng thuật toán cục bộ để thử quy trình 3 bước & xuất MP4.',
  },
];

export interface ChineseLocalModelGuide {
  name: string;
  org: string;
  role: 'Vision + Kịch bản' | 'Viết kịch bản sâu' | 'Giọng nói (TTS Local)';
  vramOrRam: string;
  pullCommand: string;
  strengthVi: string;
}

export const CHINESE_LOCAL_MODELS_GUIDE: readonly ChineseLocalModelGuide[] = [
  {
    name: 'Qwen3.5-9B (Alibaba 2026 — Mạnh nhất trên M2 16GB)',
    org: 'Alibaba Qwen',
    role: 'Vision + Kịch bản',
    vramOrRam: 'RAM 16GB (Mac M1–M4 · ~7GB GPU) • Tích hợp Vision + SVG',
    pullCommand: 'ollama pull qwen3.5:9b',
    strengthVi: 'Đời Qwen mới nhất 2026 vừa khít Mac 16GB: đọc được ảnh slide + tự viết mã đồ họa H5 SVG/GSAP mượt và tiếng Việt chuẩn.',
  },
  {
    name: 'Qwen2.5-Coder-7B / Qwen3-Coder-30B (Server 24GB+)',
    org: 'Alibaba Qwen',
    role: 'Viết kịch bản sâu',
    vramOrRam: '7B: RAM 16GB (~4,7GB) • 30B/32B: GPU Server 24GB+',
    pullCommand: 'ollama pull qwen2.5-coder:7b',
    strengthVi: 'Chuyên thuần viết code HTML/SVG/JS cực chắc cú pháp; bản 30B-A3B / 32B dùng khi triển khai Server GPU 24GB+ cho 400 giáo viên.',
  },
  {
    name: 'Qwen2.5-VL-7B (Alibaba)',
    org: 'Alibaba Qwen',
    role: 'Vision + Kịch bản',
    vramOrRam: 'RAM 16GB (Mac M1-M4) hoặc GPU 8GB',
    pullCommand: 'ollama pull qwen2.5vl:7b',
    strengthVi: 'Số 1 Trung Quốc về đọc ảnh/slide/bản vẽ + định vị tọa độ [x,y] để tự bắn mũi tên & zoom.',
  },
  {
    name: 'MiniCPM-V 2.6 (8B)',
    org: 'Tsinghua OpenBMB',
    role: 'Vision + Kịch bản',
    vramOrRam: 'RAM 8–16GB (siêu nhẹ)',
    pullCommand: 'ollama pull minicpm-v:8b',
    strengthVi: 'Phát triển bởi đội ngũ Đại học Thanh Hoa, OCR công thức & ảnh chụp rất nhẹ và nhanh.',
  },
  {
    name: 'InternVL2.5-8B',
    org: 'Shanghai AI Lab',
    role: 'Vision + Kịch bản',
    vramOrRam: 'GPU 8–12GB (LM Studio / vLLM)',
    pullCommand: 'OpenGVLab/InternVL2_5-8B',
    strengthVi: 'Mạnh nhất về sơ đồ kỹ thuật, đồ thị khoa học và bài toán STEM.',
  },
  {
    name: 'DeepSeek-R1-Distill-14B / Qwen2.5-14B',
    org: 'DeepSeek / Alibaba',
    role: 'Viết kịch bản sâu',
    vramOrRam: 'RAM 16–24GB',
    pullCommand: 'ollama pull qwen2.5:14b',
    strengthVi: 'Chuyển tài liệu PDF/Slide dài thành kịch bản giảng dạy logic, chia nhịp 2–3 phút cực mượt.',
  },
  {
    name: 'CosyVoice 2 / F5-TTS (Bổ trợ giọng)',
    org: 'Alibaba Tongyi / SWivid',
    role: 'Giọng nói (TTS Local)',
    vramOrRam: 'GPU 4–6GB (hoặc dùng Edge-TTS 0đ có sẵn)',
    pullCommand: 'github.com/FunAudioLLM/CosyVoice',
    strengthVi: 'Nhân bản giọng thật của giảng viên từ 5–10 giây ghi âm mẫu; chạy hoàn toàn offline.',
  },
];

export interface FinOpsEstimate {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costUsd: number;
  costVnd: number;
  manimComparisonVnd: number;
  pixelVideoComparisonVnd: number;
  isFreeLocal: boolean;
}

const VND_PER_USD = 25_500;

export function estimateVideoFinOps(params: {
  durationSec: number;
  imageCount: number;
  docChars: number;
  providerId: ProviderId;
}): FinOpsEstimate {
  const preset =
    PROVIDER_PRESETS.find((p) => p.id === params.providerId) ?? PROVIDER_PRESETS[0];
  const clampedSec = Math.max(45, Math.min(600, params.durationSec));
  const beatCount = Math.max(6, Math.min(28, Math.round(clampedSec / 14)));

  // Compressed <=1024px image averages ~650 tokens on Gemini/Qwen-VL
  const visionTokens = Math.min(params.imageCount, 6) * 650;
  // Truncated/condensed local document text (~4 chars/token, capped at 1,800 tokens)
  const docTokens = Math.min(1_800, Math.round(params.docChars / 4));
  const systemAndPromptTokens = 950;
  const inputTokens = systemAndPromptTokens + visionTokens + docTokens;

  // Each beat outputs ~145 tokens (Vietnamese narration + compact JSON motion primitives)
  const outputTokens = beatCount * 145;
  const totalTokens = inputTokens + outputTokens;

  const isFreeLocal = preset.category === 'localhost' || preset.category === 'demo';
  const costUsd = isFreeLocal
    ? 0
    : (inputTokens / 1_000_000) * preset.inputUsdPer1M +
      (outputTokens / 1_000_000) * preset.outputUsdPer1M;
  const costVnd = Math.round(costUsd * VND_PER_USD);

  // Benchmark baselines for a 2.5 min video
  const scale = clampedSec / 150;
  const manimComparisonVnd = Math.round(2_800 * scale);
  const pixelVideoComparisonVnd = Math.round(240_000 * scale);

  return {
    inputTokens,
    outputTokens,
    totalTokens,
    costUsd: Number(costUsd.toFixed(5)),
    costVnd,
    manimComparisonVnd,
    pixelVideoComparisonVnd,
    isFreeLocal,
  };
}

export interface CaptionCue {
  index: number;
  beatId: string;
  startMs: number;
  endMs: number;
  text: string;
}

export function estimateVietnameseDurationMs(text: string, rate = 1.0): number {
  const words = text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  if (words === 0) return 3500;
  // Vietnamese instructional narration averages ~2.65 words/sec at 1.0x
  const wps = 2.65 * Math.max(0.65, Math.min(1.6, rate));
  return Math.max(2400, Math.round((words / wps) * 1000) + 450);
}

/** Keep an operator with its operands, and a reported quantity with its unit. */
function captionClauseChunks(clause: string, limit: number): string[] {
  const words = clause.split(/\s+/);
  const operator = /^(?:[=+−*/×÷<>≤≥≈≠±^→-]|<=|>=|!=|==)$/;
  const unit = /^(?:%|°[CF]|USD|VND|VNĐ|đồng|nghìn|ngàn|triệu|tỷ|tỉ|kg|g|mg|µg|mm|cm|m|km|s|ms|Hz|kHz|MHz|GHz|N|kN|Pa|kPa|MPa|V|mV|A|mA|W|kW|kWh|J|kJ|Ω|mol|byte|KB|MB|GB)(?:[²³]|[·/][\p{L}²³]+)?[.,;:!?]?$/u;
  const canBreak = (i: number) => {
    const left = words[i-1], right = words[i];
    if (operator.test(left) || operator.test(right)) return false;
    if (/[\d²³]$/.test(left) && unit.test(right)) return false;
    return !(/^(?:nghìn|ngàn|triệu|tỷ|tỉ)$/.test(left) && /^(?:đồng|USD|VND|VNĐ)[.,;:!?]?$/.test(right));
  };
  const chunks: string[] = [];
  for (let start = 0; start < words.length;) {
    const ideal = Math.min(start + limit, words.length);
    let end = ideal;
    if (words.length - end === 1) end++;
    if (end < words.length && !canBreak(end)) {
      while (end > start && !canBreak(end)) end--;
      if (end === start) {
        // The expression itself fills a cue. A long chain can continue at the
        // next operator, with its operand, to fit the phone caption area.
        end = ideal;
        while (end < words.length && !canBreak(end) &&
               !(end >= ideal + 2 && operator.test(words[end]))) end++;
      }
    }
    chunks.push(words.slice(start,end).join(' '));
    start = end;
  }
  return chunks;
}

export function splitVietnameseCaptions(
  beatId: string,
  narration: string,
  beatStartMs: number,
  durationMs: number,
  maxWordsPerCue = 6,
): CaptionCue[] {
  const clean = narration.replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  // Smart CJK / Japanese cue splitter (Japanese sentences have no spaces between words!)
  const hasCjk = /[\u3040-\u30ff\u3400-\u9fff]/.test(clean);
  const chunks: string[] = [];
  if (hasCjk && clean.split(/\s+/).length <= Math.max(2, Math.floor(clean.length / 10))) {
    const maxCharsPerCue = Math.max(10, Math.min(20, maxWordsPerCue * 2 + 2));
    const jpClauses = clean
      .split(/(?<=[。！？、・，；：])/)
      .map((c) => c.trim())
      .filter(Boolean);
    for (const clause of jpClauses) {
      if (clause.length <= maxCharsPerCue) {
        chunks.push(clause);
      } else {
        for (let i = 0; i < clause.length; i += maxCharsPerCue) {
          let part = clause.slice(i, i + maxCharsPerCue);
          if (clause.length - (i + maxCharsPerCue) > 0 && clause.length - (i + maxCharsPerCue) <= 3) {
            part = clause.slice(i);
            i = clause.length;
          }
          chunks.push(part);
        }
      }
    }
  } else {
    // Prefer natural Vietnamese / English clause breaks first, then wrap to maxWordsPerCue
    const clauses = clean
      .split(/(?<=[.,!?;:—])\s+/)
      .map((c) => c.trim())
      .filter(Boolean);

    for (const clause of clauses) {
      for (const chunk of captionClauseChunks(clause, Math.max(1, Math.floor(maxWordsPerCue) || 6))) chunks.push(chunk);
    }
  }

  if (!Number.isFinite(durationMs) || durationMs <= 0) return [];
  const span = Math.max(1, Math.round(durationMs));
  // Merge overflow chunks rather than creating invisible zero-length cues.
  while (chunks.length > span) chunks.splice(chunks.length - 2, 2, chunks.slice(-2).join(' '));
  const totalWeight = chunks.reduce((sum, c) => sum + Math.max(2, c.length), 0) || 1;
  let cursor = beatStartMs;
  let consumed = 0;
  return chunks.map((text, idx) => {
    consumed += Math.max(2, text.length);
    const endMs = idx === chunks.length - 1 ? beatStartMs + span
      : Math.min(beatStartMs + span - (chunks.length - idx - 1), Math.max(cursor + 1, beatStartMs + Math.round(consumed / totalWeight * span)));
    const cue = { index: idx + 1, beatId, startMs: cursor, endMs, text };
    cursor = endMs;
    return cue;
  });
}

export function formatSrtTime(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const hours = Math.floor(clamped / 3_600_000);
  const minutes = Math.floor((clamped % 3_600_000) / 60_000);
  const seconds = Math.floor((clamped % 60_000) / 1000);
  const millis = clamped % 1000;
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(n).padStart(3, '0');
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)},${pad3(millis)}`;
}

export function resolveActiveCaption(
  beat: VideoBeat,
  localMs: number,
  subtitleMode: SubtitleLanguageMode = 'vi',
  maxWordsPerCue = 6,
): { primary: string; secondary?: string } {
  const viCues = splitVietnameseCaptions(beat.id, beat.narration, 0, beat.durationMs, maxWordsPerCue);
  const viActive =
    viCues.find((c) => localMs >= c.startMs && localMs <= c.endMs)?.text ??
    viCues[viCues.length - 1]?.text ??
    beat.narration;

  if (subtitleMode === 'vi') {
    return { primary: viActive };
  }

  if (subtitleMode === 'ja' || subtitleMode === 'bilingual-ja') {
    if (!beat.narrationJa?.trim()) {
      return { primary: viActive };
    }
    const jaCues = splitVietnameseCaptions(
      `${beat.id}_ja`,
      beat.narrationJa,
      0,
      beat.durationMs,
      maxWordsPerCue,
    );
    const jaActive =
      jaCues.find((c) => localMs >= c.startMs && localMs <= c.endMs)?.text ??
      jaCues[jaCues.length - 1]?.text ??
      beat.narrationJa;
    if (subtitleMode === 'ja') {
      return { primary: jaActive };
    }
    return { primary: viActive, secondary: jaActive };
  }

  if (subtitleMode === 'zh' || subtitleMode === 'bilingual-zh') {
    if (!beat.narrationZh?.trim()) {
      return { primary: viActive };
    }
    const zhCues = splitVietnameseCaptions(
      `${beat.id}_zh`,
      beat.narrationZh,
      0,
      beat.durationMs,
      maxWordsPerCue,
    );
    const zhActive =
      zhCues.find((c) => localMs >= c.startMs && localMs <= c.endMs)?.text ??
      zhCues[zhCues.length - 1]?.text ??
      beat.narrationZh;
    if (subtitleMode === 'zh') {
      return { primary: zhActive };
    }
    return { primary: viActive, secondary: zhActive };
  }

  if (!beat.narrationEn?.trim()) {
    return { primary: viActive };
  }

  const enCues = splitVietnameseCaptions(
    `${beat.id}_en`,
    beat.narrationEn,
    0,
    beat.durationMs,
    maxWordsPerCue + 2,
  );
  const enActive =
    enCues.find((c) => localMs >= c.startMs && localMs <= c.endMs)?.text ??
    enCues[enCues.length - 1]?.text ??
    beat.narrationEn;

  if (subtitleMode === 'en') {
    return { primary: enActive };
  }
  return { primary: viActive, secondary: enActive };
}

export function isSingleStageSimulation(
  project?: Pick<LectureVideoProject, 'projectMode' | 'sharedStageHtml'> | null,
): boolean {
  return Boolean(
    project &&
      project.projectMode === 'simulation' &&
      typeof project.sharedStageHtml === 'string' &&
      project.sharedStageHtml.trim().length > 40,
  );
}

/**
 * Computes exact normalized phase start timestamps `[0, t1/T, t2/T, ...]` from real beat MP3 durations
 * so a Single-Stage Simulation's camera moves, Dim & Illuminate, callouts, and rail steps stay 0ms synced with voiceover!
 */
export function computeSimulationPhaseStarts(
  beats: ReadonlyArray<Pick<VideoBeat, 'durationMs'>>,
): number[] {
  if (!Array.isArray(beats) || beats.length === 0) return [0];
  const durs = beats.map((b) => Math.max(800, Number(b?.durationMs) || 4000));
  const total = durs.reduce((sum, d) => sum + d, 0);
  if (total <= 0) return beats.map((_, i) => i / Math.max(1, beats.length));
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < durs.length; i += 1) {
    out.push(Number((acc / total).toFixed(5)));
    acc += durs[i];
  }
  return out;
}

/** Converts `(beatIndex, localFrac)` into continuous `[0..1]` timeline progress across the entire single-stage simulation. */
export function resolveSimulationGlobalFrac(
  beats: ReadonlyArray<Pick<VideoBeat, 'durationMs'>>,
  beatIndex: number,
  localFrac: number,
): number {
  if (!Array.isArray(beats) || beats.length === 0) return Math.max(0, Math.min(1, localFrac));
  const durs = beats.map((b) => Math.max(800, Number(b?.durationMs) || 4000));
  const total = durs.reduce((sum, d) => sum + d, 0);
  if (total <= 0) return 0;
  const clampedIdx = Math.max(0, Math.min(durs.length - 1, beatIndex));
  let before = 0;
  for (let i = 0; i < clampedIdx; i += 1) before += durs[i];
  const curMs = before + durs[clampedIdx] * Math.max(0, Math.min(1, localFrac));
  return Math.max(0, Math.min(1, curMs / total));
}

// Draw the reading frame before the worked step. Only the compiler's own
// coordinate space is safe here. Never preview plugin answers, numerical
// bar lengths, arrow directions, or the last conclusion of a proof.
const readingFrameScript=String.raw`<style>
#lesson-board #drawing > [data-reading-frame] :is(line,rect,circle){
  stroke-dasharray:6 6!important; stroke-dashoffset:0!important; opacity:.75!important;
}
#lesson-board #drawing > [data-layer="0"] > [data-sketch-len]{
  stroke-dashoffset:0!important; opacity:1!important;
}
</style><script id="alv-reading-frame">
(function(){
 const board=document.getElementById('lesson-board'),seek=window.__seek;
 if(!board||typeof seek!=='function')return;
 const svg=board.querySelector('.board-art > svg#drawing');
 const first=svg?.querySelector(':scope > g[data-layer="0"]');
 const next=svg?.querySelector(':scope > g[data-layer="1"]');
 const samples=board.querySelector('.proof-samples');
 const pair=samples&&Array.from(samples.children).filter(el=>el.hasAttribute('data-layer')&&el.querySelector('[data-wcag-specimen]'));
 const sentence=board.querySelector('#model .lv-lego-track');
 if(!next&&!sentence&&pair?.length!==2)return;
 let frame,key;
 function build(){
   if(!first||!next||!svg.clientWidth||!svg.clientHeight)return;
   // Uppercase data items in a trace are future state, not vertex labels.
   if(/^(?:queue-|fifo-|deque-)/.test(document.body.dataset.projection||''))return;
   const size=svg.clientWidth+'-'+svg.clientHeight;
   if(size===key)return;
   key=size;
   frame?.remove();
   frame=null;
   const base=first.getBoundingClientRect(),art=svg.getBoundingClientRect();
   // Keep a complete starting illustration intact. Supply context only
   // when a single datum or strip sits alone in an otherwise empty pane.
   if(first.childElementCount>=3&&base.width>art.width*.58&&
       base.height>art.height*(innerHeight>innerWidth ? .47 : .34))return;
   const fragment=document.createElementNS(svg.namespaceURI,'g');
   fragment.setAttribute('data-reading-frame','');
   fragment.setAttribute('fill','var(--st-ink,#112944)');
   const texts=Array.from(next.querySelectorAll(':scope > text'));
   const lines=Array.from(next.querySelectorAll(':scope > line:not([marker-end])'));
   // A point, its leader and caption belong to one cue. Previewing just
   // the line can invent a dangling branch in a diagram or circuit.
   if(next.querySelector(':scope > circle')&&lines.length&&texts.length&&
      !first.querySelector('circle'))return;
   // A single capital can also mean a pronoun, a variable or a queue
   // item. Only preview vertex names when the geometry is present.
   const pointNames=texts.map(el=>el.textContent.trim()).filter(t=>/^[A-Z][′']?$/.test(t));
   const vertices=lines.length>0&&pointNames.length>=2;
   // Comparing a second representation of the same points must not
   // detach its vertex labels or extension lines from their segments.
   if(vertices&&Array.from(first.querySelectorAll('text')).some(t=>pointNames.includes(t.textContent.trim())))return;
   const axisOrigin=first.querySelector('rect')&&Array.from(first.querySelectorAll('text')).some(el=>el.textContent==='0');
   const arithmetic=texts.some(el=>/[+×/−-].*=/.test(el.textContent));
   const fraction=texts.length===2&&lines.length===1&&texts.some(el=>/^\d+$/.test(el.textContent));
   const series=texts.filter(el=>/^\d+$/.test(el.textContent));
   const indexed=series.length>=3&&series.every((el,i)=>Number(el.textContent)===i);
   const bounded=texts.some(el=>/^\[\d+\]$/.test(el.textContent));
   const sequence=first.querySelector('circle')&&next.querySelector('circle')&&
     texts.some(el=>el.textContent==='2')&&Array.from(first.querySelectorAll('text')).some(el=>el.textContent==='1');
   const dimension=first.querySelector('rect')&&lines.length===3&&texts.length===1;
   const balance=first.querySelector('circle')&&lines.length===6&&texts.length===4;
   const guides=lines.filter(el=>Number(el.getAttribute('stroke-width'))<=4||balance);
   if(dimension)guides.push(...svg.querySelectorAll('g[data-layer="2"]>line:not([marker-end])'));
   if(sequence)guides.push(next.querySelector('circle'));
   if(bounded&&next.querySelector('rect'))guides.push(next.querySelector('rect'));
   // Preview the next operation's construction lines (not a bar, arrow
   // shaft or filled region). The foreground is drawn by the original cue.
   for(const el of guides){
     const line=el.cloneNode(false);
     line.removeAttribute('style');
     line.setAttribute('stroke','var(--st-ink,#112944)');
     line.setAttribute('fill','none');
     line.setAttribute('opacity','.60');
     line.setAttribute('stroke-dasharray','6 6');
     fragment.appendChild(line);
   }
   for(const el of texts){
     const value=el.textContent.trim();
     // The student may see the position of an operand without seeing
     // the value. Never guess a quantity, unit, or arithmetic operator.
     const unit=value.match(/\s+(cm|mm|m|V|kN|Ω|đ|%|A|km|km\/h)$/u)?.[1];
     const split=value.split('=');
     let label='';
     if(indexed&&(/^\d+$/.test(value)||value==='Chỉ số')||bounded&&/^\[\d+\]$/.test(value)||
        sequence&&value==='2'||balance&&/^[A-Za-z]$/.test(value)||
        fraction&&/^[\p{L} ]+$/u.test(value)||arithmetic&&/^[A-Za-z₀-₉ ×+/]+$/.test(value)&&/[₀-₉]/.test(value))label=value;
     else if(indexed||bounded||sequence||balance)continue;
     else if(vertices&&/^[A-Z]$/.test(value))label=value;
     else if(/^[^\d]+ → \d/.test(value))label=value.split(' → ')[0]+' → ?';
     else if(/^[^\d]+ · [^\d]+$/.test(value)&&texts.length===1)label=value.split(' · ')[0]+' · ?';
     else if(split.length===2&&/^[\d., +()×/−-]+$/.test(split[0]))label=split[0]+'= ?';
     else if(/^[A-Z] · \d/.test(value))label=value.slice(0,4)+'? '+(unit||'');
     else if(/^\d[\d.,]* [^\s]+$/.test(value)&&unit)label='? '+unit;
     else if(/^[+−-]\s*\d+$/.test(value))label=value[0]+' ?';
     else if(/^\d+$/.test(value))label=value==='0'&&axisOrigin?'0':'?';
     else if(/^\?(?:\s*\/\s*[0-9.,]+)?$/.test(value))label=value;
     else if(/^[^\d]+ · \d/.test(value))label=value.split(' · ')[0]+' · ?';
     if(!label)continue;
     const prompt=el.cloneNode(false);
     prompt.setAttribute('fill','var(--st-ink,#112944)');
     prompt.textContent=label;
     fragment.appendChild(prompt);
   }
   if(!fragment.childElementCount)return;
   frame=fragment;
   svg.insertBefore(frame,first);
 }
 window.__seek=function(p){
   // Present the whole source sentence as one phrase before revealing
   // the transformed sentence. Preserve the plugin's second half exactly.
   const phase=sentence&&p>=0&&p<.5 ? (p<.16 ? p*2.1 : .336+(p-.16)*(.164/.34)) : p;
   seek.call(this,phase);
   if(pair?.length===2){
     // Both specimens must be visible together for visual comparison.
     // Their computed contrast ratings keep their narration cues.
     const target=pair[1],opacity=target.style.opacity;
     target.style.opacity='1';
     for(const rating of target.querySelectorAll('strong'))rating.style.opacity=opacity;
   }
   if(!next)return;
   // Placeholder and answer occupy identical coordinates. Never crossfade
   // the two, including on a seek into the first few percent of a reveal.
   build();
   if(frame){
     // Keep a readable operation throughout the transition. The clock
     // still animates strokes, while the notation swaps atomically.
     const answered=Number(next.style.opacity)>0;
     frame.style.display=answered?'none':'';
     next.style.opacity=answered?'1':'0';
   }
 };
 window.__seek(0);
})();
</script>`;

export function applyThemeToH5Html(
  h5Html: string,
  themeId?: VideoThemeId,
  opts?: {
    narration?: string;
    beatDurationMs?: number;
    gsapUrl?: string;
    mathVendorBaseUrl?: string;
    forceMath?: boolean;
    forceSketch?: boolean;
    forceThree?: boolean;
    aspectRatio?: AspectRatio;
    subtitleBottomPct?: number;
    brandPaletteId?: BrandPaletteId;
    channelDnaId?: ChannelDnaId;
    artStyleId?: VisualArtStyleId;
    /** Exact normalized phase starts `[0, ...]` injected as `window.__SIM_PHASE_STARTS__` for Single-Stage Simulation mode */
    simPhaseStarts?: number[];
    /** When true, strips duplicate inside-iframe chrome & makes the simulation full-bleed 100vw x 100vh for Frameless Cinema Presentation mode */
    cinemaShell?: boolean;
  },
): string {
  let safeHtml = sanitizeH5Html(h5Html);
  if(safeHtml.includes('data-lesson-compiler="1"')&&!safeHtml.includes('id="alv-reading-frame"')){
    safeHtml=safeHtml.replace(/<\/body>/i,()=>readingFrameScript+'</body>');
  }
  // LangViz chooses its column count and coordinate system at mount. The
  // offline player reuses the iframe when rotating. Keep at most one real
  // timeline per orientation and replay the current phase on the active one.
  const timelineCall='LangViz.tenseTimeline("#model",';
  // Single-point lessons, including saved ones, also append a leader and a
  // highlighted word. Bind those to the newly mounted axis on every rotation.
  let pointOverlay='';
  if(safeHtml.includes('data-lesson-compiler="1"')&&safeHtml.includes('const clock='+timelineCall)){
    safeHtml=safeHtml.replace(/const clock=LangViz\.tenseTimeline\("#model",(\{[^\n]*\})\);\s*const axis=document\.querySelector\('#model svg'\);([^<]*?axis\.append\(lead,word\);)\s*views\.push\(clock\);/u,
      (_,options:string,overlay:string)=>{
        pointOverlay="const axis=element.querySelector('svg');"+overlay;
        return 'views.push('+timelineCall+options+'));';
      });
  }
  if(safeHtml.includes('data-lesson-compiler="1"') && safeHtml.includes('views.push('+timelineCall)){
    safeHtml=safeHtml.replace('views.push('+timelineCall,()=>`
      function mountResponsiveTimeline(options){
        const host=document.getElementById('model');
        const modes=new Map();
        let phase=0,active;
        function update(){
          const portrait=innerHeight>innerWidth;
          if(!active||active.portrait!==portrait){
            // LangViz counts all connected roots when sizing its examples,
            // including display:none nodes. Park the other layout off DOM.
            if(active)active.element.remove();
            if(!modes.has(portrait)){
              const element=document.createElement('div');
              element.style.cssText='width:100%;min-width:0';
              host.appendChild(element);
              const view=LangViz.tenseTimeline(element,options);
              ${pointOverlay}
              modes.set(portrait,{element,view,portrait});
            }
            active=modes.get(portrait);
            if(!active.element.isConnected)host.appendChild(active.element);
          }
          active.view.setProgress(phase);
        }
        update();
        window.addEventListener('resize',update,true);
        return {setProgress(t){phase=t;update()}};
      }
      views.push(mountResponsiveTimeline(`);
  }
  // Saved and freshly compiled colour exercises share the same renderer.
  // Keep the foreground/background and relative type weights intact. The
  // proof grid used to leave two empty tracks below its full-width heading.
  if (safeHtml.includes('data-lesson-compiler="1"') && safeHtml.includes('class="proof-samples ') &&
      !safeHtml.includes('id="alv-specimen-fit"')) {
    safeHtml = safeHtml.replace(/<\/head>/i, `<style id="alv-specimen-fit">
      #lesson-board .proof-samples.sample-5>div {align-items:stretch;gap:2vmin}
      #lesson-board .proof-samples.sample-5 [data-wcag-specimen] {font-size:6vmin;padding-block:4vmin}
      @media (orientation:portrait) {
        #lesson-board .proof-samples.sample-5 {grid-template-columns:repeat(2,minmax(0,1fr));gap:4vmin}
        #lesson-board .proof-samples.sample-5>div:first-child:nth-last-child(even) {grid-column:auto}
        #lesson-board .proof-samples.sample-5>div {align-items:stretch;justify-content:space-evenly}
        #lesson-board .proof-samples.sample-5 [data-wcag-specimen] {padding-block:5vmin}
        #lesson-board .proof-samples.sample-4 {grid-template-columns:1fr;gap:4vmin}
        #lesson-board .proof-samples.sample-4>div:nth-child(n) {transform:none;width:84%;justify-self:start}
        #lesson-board .proof-samples.sample-4>div:nth-child(even) {justify-self:end}
        #lesson-board .proof-samples.hierarchy {gap:10vmin;padding-block:8vmin}
        #lesson-board .proof-samples.hierarchy>div {grid-template-columns:1fr;gap:2vmin}
      }
    </style></head>`);
  }
  // A two-row illustration with its own question above it must not inherit
  // StageKit's default pair of columns. Keep the rule in its original media
  // scope and leave explicit column/grid declarations alone.
  safeHtml = safeHtml.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, style =>
    style.replace(/(\.st-arena\s*\{)([^{}]*)(\})/g, (rule, start, css, end) => {
      if (!/grid-template-rows\s*:\s*auto\s+minmax\(\s*0\s*,\s*1fr\s*\)/i.test(css) ||
          /(?:^|;)\s*grid(?:-template(?:-columns)?)?\s*:/i.test(css)) return rule;
      return start + 'grid-template-columns:minmax(0,1fr);' + css + end;
    }));
  safeHtml = safeHtml.replace(/<script\b[^>]*id=["']alv-frame-bridge["'][^>]*>[\s\S]*?<\/script>/gi, '');
  // Old saved scenes include a delayed marker pass. It must not reset
  // the reference point of a marker after its matching shaft was trimmed.
  safeHtml = safeHtml.replace('polishArrowMarkers(); autoFitSvgNodeBoxes();', 'autoFitSvgNodeBoxes();');
  const rawHtmlForVendorDetect = safeHtml;
  safeHtml = /<\/body>/i.test(safeHtml) ? safeHtml.replace(/<\/body>/i, h5FrameBridgeScript() + '</body>') : safeHtml + h5FrameBridgeScript();
  if (Array.isArray(opts?.simPhaseStarts) && opts.simPhaseStarts.length > 0) {
    const cleanStarts = opts.simPhaseStarts.map((v) =>
      Number.isFinite(v) ? Number(Math.max(0, Math.min(0.9999, v)).toFixed(5)) : 0,
    );
    const phaseScript = `<script id="alv-sim-phases">window.__SIM_PHASE_STARTS__=${JSON.stringify(cleanStarts)};</script>`;
    safeHtml = safeHtml.replace(/<script\b[^>]*id=["']alv-sim-phases["'][^>]*>[\s\S]*?<\/script>/gi, '');
    safeHtml = /<head\b[^>]*>/i.test(safeHtml)
      ? safeHtml.replace(/<head\b[^>]*>/i, (tag) => tag + phaseScript)
      : safeHtml.replace(
          /^(\s*(?:<!doctype\s+html[^>]*>\s*)?(?:<html\b[^>]*>\s*)?)/i,
          (opening) => opening + '<head>' + phaseScript + '</head>',
        );
  }
  if (opts?.cinemaShell) {
    const cinemaBootScript = `<script id="alv-cinema-shell">window.__CINEMA_SHELL__=true;(function(){window.addEventListener("keydown",function(e){var tag=e.target&&e.target.tagName?e.target.tagName.toLowerCase():"";if(tag==="input"||tag==="textarea"||tag==="select")return;if(e.code==="Space"||e.key==="ArrowRight"||e.key==="ArrowLeft"||(e.key>="1"&&e.key<="9")||/^[ctrf]$/i.test(e.key)||e.key==="Escape"){e.preventDefault();try{window.parent.postMessage({type:"sim:keydown",key:e.key,code:e.code},"*");}catch(err){}}});function parseRgb(c){if(!c||c==="none"||c==="transparent")return null;var s=String(c).trim().toLowerCase();var h=s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);if(h){var x=h[1];if(x.length===3)x=x[0]+x[0]+x[1]+x[1]+x[2]+x[2];return[parseInt(x.slice(0,2),16),parseInt(x.slice(2,4),16),parseInt(x.slice(4,6),16),1];}var m=s.match(/^rgba?\\((\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)(?:\\s*,\\s*([\\d.]+))?\\)/);if(m)return[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]];return null;}function isDarkInk(c){var rgb=parseRgb(c);if(!rgb||rgb[3]<0.3)return false;var lum=(0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2])/255;var sat=Math.max(rgb[0],rgb[1],rgb[2])-Math.min(rgb[0],rgb[1],rgb[2]);return lum<0.32&&(sat<65||lum<0.18);}function isLightFill(c){var rgb=parseRgb(c);if(!rgb||rgb[3]<0.5)return false;var lum=(0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2])/255;return lum>0.68;}function hasLightBackdrop(svg){var p=svg;while(p&&p!==document.documentElement){var bg=parseRgb(getComputedStyle(p).backgroundColor);if(bg&&bg[3]>0.5&&((0.2126*bg[0]+0.7152*bg[1]+0.0722*bg[2])/255)>0.62)return true;p=p.parentElement;}var vb=(svg.getAttribute("viewBox")||"").trim().split(/[\\s,]+/).map(Number);var vw=vb.length===4&&vb[2]>0?vb[2]:600,vh=vb.length===4&&vb[3]>0?vb[3]:350;var rects=svg.querySelectorAll("rect");for(var i=0;i<rects.length;i++){var r=rects[i];var rw=parseFloat(r.getAttribute("width")||"0"),rh=parseFloat(r.getAttribute("height")||"0");if(rw>=vw*0.65&&rh>=vh*0.65){var f=getComputedStyle(r).fill||r.getAttribute("fill")||"";if(f&&f!=="none"&&f!=="transparent"&&!f.startsWith("url("))return true;}}return false;}function insideLightPill(el){var prev=el.previousElementSibling;if(prev&&prev.tagName&&prev.tagName.toLowerCase()==="rect"){var f=getComputedStyle(prev).fill||prev.getAttribute("fill")||"";if(isLightFill(f))return true;}return false;}function sync2DSvgTheme(dark){document.querySelectorAll("svg").forEach(function(svg){if(svg.getAttribute("data-tactileviz-el")==="1"||svg.getAttribute("data-threeviz-overlay")==="1")return;if(hasLightBackdrop(svg))return;svg.querySelectorAll("text,tspan").forEach(function(el){if(dark){if(insideLightPill(el))return;var cf=getComputedStyle(el).fill||el.getAttribute("fill")||"";if(isDarkInk(cf)){if(!el.hasAttribute("data-cs-orig-fill"))el.setAttribute("data-cs-orig-fill",el.style.fill||"");el.style.setProperty("fill","#F1F5F9","important");}}else{if(el.hasAttribute("data-cs-orig-fill")){var orig=el.getAttribute("data-cs-orig-fill");if(orig)el.style.fill=orig;else el.style.removeProperty("fill");el.removeAttribute("data-cs-orig-fill");}}});});}window.addEventListener("message",function(ev){var m=ev&&ev.data;if(!m||typeof m!=="object")return;if(m.type==="sim:setTheme"&&(m.theme==="light"||m.theme==="dark"||m.theme==="white"||m.theme==="navy"||m.theme==="cream")){var dark=m.theme==="dark"||m.theme==="navy";var mode=dark?"dark":"light";document.documentElement.dataset.cinemaTheme=mode;if(document.body)document.body.dataset.cinemaTheme=mode;if(window.__SIM_CTRL__&&typeof window.__SIM_CTRL__.setTheme==="function")return;var bgMap={white:"#f8fafc",light:"#f8fafc",cream:"#f6f5f0",dark:"#111317",navy:"#0b1222"};document.documentElement.style.setProperty("--bg",bgMap[m.theme]||(dark?"#111317":"#f8fafc"));document.documentElement.style.setProperty("--surface",dark?"rgba(24,28,35,0.86)":"rgba(255,255,255,0.94)");document.documentElement.style.setProperty("--ink",dark?"#f2f2ef":"#0f172a");document.documentElement.style.setProperty("--muted",dark?"#a0a4ad":"#475569");document.documentElement.style.setProperty("--border",dark?"rgba(242,242,239,0.14)":"rgba(15,23,42,0.12)");sync2DSvgTheme(dark);}});})();</script>`;
    safeHtml = safeHtml.replace(/<script\b[^>]*id=["']alv-cinema-shell["'][^>]*>[\s\S]*?<\/script>/gi, '');
    safeHtml = /<head\b[^>]*>/i.test(safeHtml)
      ? safeHtml.replace(/<head\b[^>]*>/i, (tag) => tag + cinemaBootScript)
      : safeHtml.replace(
          /^(\s*(?:<!doctype\s+html[^>]*>\s*)?(?:<html\b[^>]*>\s*)?)/i,
          (opening) => opening + '<head>' + cinemaBootScript + '</head>',
        );
  }
  // Rewrite any stale __LMS_VENDOR__/ placeholders OR root-relative /vendor/* references to the active vendor base URL
  // so opaque sandbox="allow-scripts" srcDoc iframes, offline LMS exports, and headless Chromium verifier resolve 100% deterministically!
  if (opts?.mathVendorBaseUrl) {
    const cleanBase = opts.mathVendorBaseUrl.replace(/\/+$/, '');
    if (safeHtml.includes('__LMS_VENDOR__/')) {
      safeHtml = safeHtml.split('__LMS_VENDOR__/').join(`${cleanBase}/`);
    }
    if (safeHtml.includes('/vendor/')) {
      safeHtml = safeHtml.replace(/(["'(])\/vendor\//g, `$1${cleanBase}/`);
    }
  }
  if (usesNarrationTiming(safeHtml) || /data-lecture-shot=/.test(safeHtml) && /data-cue=/.test(safeHtml)) {
    const duration = opts?.beatDurationMs || 10000;
    const cues = splitVietnameseCaptions('h5', opts?.narration || '', 0, duration);
    const timing = h5NarrationTimingScript(cues,duration);
    safeHtml = safeHtml.replace(/<script\b[^>]*id=["']alv-narration-timing["'][^>]*>[\s\S]*?<\/script>/gi, '');
    safeHtml = /<head\b[^>]*>/i.test(safeHtml)
      ? safeHtml.replace(/<head\b[^>]*>/i, tag => tag + timing)
      : safeHtml.replace(/^(\s*(?:<!doctype\s+html[^>]*>\s*)?(?:<html\b[^>]*>\s*)?)/i, opening => opening + '<head>' + timing + '</head>');
  }
  const vendorContractGuardScript = `<script id="alv-vendor-contract-guard">
(function(){
  if (window.__alvVendorContractInstalled) return;
  window.__alvVendorContractInstalled = true;
  window.__H5_CONTRACT_ERRORS__ = window.__H5_CONTRACT_ERRORS__ || [];

  function reportContractError(msg) {
    if (window.__H5_CONTRACT_ERRORS__.indexOf(msg) === -1) {
      window.__H5_CONTRACT_ERRORS__.push(msg);
    }
  }

  function isPlainObj(v) {
    return Boolean(v && typeof v === 'object' && !Array.isArray(v) && !v.nodeType);
  }

  function syncItemAliases(obj) {
    if (!isPlainObj(obj)) return;
    var mainLbl = obj.label || obj.title || obj.name || obj.heading;
    if (typeof mainLbl === 'string' && mainLbl.trim()) {
      if (!obj.label) obj.label = mainLbl;
      if (!obj.title) obj.title = mainLbl;
      if (!obj.name) obj.name = mainLbl;
    }
    var subLbl = obj.sub || obj.desc || obj.note || obj.detail || obj.body || obj.sublabel || obj.subtitle;
    if (typeof subLbl === 'string' && subLbl.trim()) {
      if (!obj.sub) obj.sub = subLbl;
      if (!obj.desc) obj.desc = subLbl;
      if (!obj.note) obj.note = subLbl;
      if (!obj.detail) obj.detail = subLbl;
    }
    var colVal = obj.color || obj.tone;
    if (typeof colVal === 'string' && colVal.trim()) {
      if (!obj.color) obj.color = colVal;
      if (!obj.tone) obj.tone = colVal;
    }
    var badgeVal = obj.badge || obj.year || obj.step || obj.phase || obj.tag;
    if ((typeof badgeVal === 'string' || typeof badgeVal === 'number') && String(badgeVal).trim()) {
      if (!obj.badge) obj.badge = String(badgeVal);
      if (!obj.year) obj.year = String(badgeVal);
    }
    var pts = Array.isArray(obj.points) ? obj.points : Array.isArray(obj.items) ? obj.items : Array.isArray(obj.bullets) ? obj.bullets : null;
    if (pts) {
      if (!Array.isArray(obj.points)) obj.points = pts;
      if (!Array.isArray(obj.items)) obj.items = pts;
    }
  }

  function normalizeVendorPayload(engName, method, opts) {
    if (!isPlainObj(opts)) return;
    if (isPlainObj(opts.left)) syncItemAliases(opts.left);
    if (isPlainObj(opts.right)) syncItemAliases(opts.right);
    if (isPlainObj(opts.center)) syncItemAliases(opts.center);
    if (isPlainObj(opts.boundary)) syncItemAliases(opts.boundary);

    if (engName === 'MetaphorViz' && method === 'splitArena') {
      if (!opts.centerLabel && typeof opts.vsLabel === 'string') opts.centerLabel = opts.vsLabel;
      [opts.left, opts.right].forEach(function(side) {
        if (!isPlainObj(side) || !Array.isArray(side.points)) return;
        side.points = side.points.map(function(point) {
          if (typeof point === 'string' || typeof point === 'number') return String(point);
          if (isPlainObj(point)) {
            syncItemAliases(point);
            var parts = [point.label, point.detail].filter(function(v) { return typeof v === 'string' && v.trim(); });
            if (parts.length) return parts.filter(function(v, i) { return parts.indexOf(v) === i; }).join(': ');
          }
          reportContractError('MetaphorViz.splitArena: mục không có nhãn/nội dung đọc được!');
          return '';
        });
      });
    }

    var arrKeys = ['nodes','edges','steps','items','events','stages','layers','branches','callouts','slices','milestones','levels','rings'];
    for (var ki = 0; ki < arrKeys.length; ki++) {
      var k = arrKeys[ki];
      if (Array.isArray(opts[k])) {
        for (var j = 0; j < opts[k].length; j++) syncItemAliases(opts[k][j]);
      }
    }

    if ((engName === 'EChartsViz' || engName === 'ChartViz') && (method === 'bar' || method === 'stackedBar' || method === 'horizontalBar' || method === 'line')) {
      if (opts.stacked && opts.stack === undefined) opts.stack = true;
      if (!Array.isArray(opts.datasets) && Array.isArray(opts.series)) opts.datasets = opts.series;
      if (!Array.isArray(opts.series) && Array.isArray(opts.datasets)) opts.series = opts.datasets;
      if (!Array.isArray(opts.labels) && Array.isArray(opts.categories)) opts.labels = opts.categories;
      var dsList = opts.datasets || opts.series;
      if (Array.isArray(dsList)) {
        for (var di = 0; di < dsList.length; di++) {
          var ds = dsList[di];
          if (isPlainObj(ds)) {
            if (!ds.label && ds.name) ds.label = ds.name;
            if (!ds.name && ds.label) ds.name = ds.label;
            if (!Array.isArray(ds.data) && Array.isArray(ds.values)) ds.data = ds.values;
          }
        }
      }
    }
    if (engName === 'FinanceViz' && method === 'candlestick') {
      if (!Array.isArray(opts.candles)) opts.candles = opts.data || opts.items || opts.ohlc;
      if (!Array.isArray(opts.candles) || opts.candles.length === 0) {
        reportContractError('FinanceViz.candlestick: thiếu mảng dữ liệu "candles: [{ t, o, h, l, c }, ...]" (ít nhất một phiên) khớp nội dung bài giảng!');
      }
    }
    if (engName === 'FinanceViz' && method === 'sankey' && !Array.isArray(opts.flows)) {
      opts.flows = opts.links || opts.edges || opts.items || opts.data;
      if (Array.isArray(opts.flows)) {
        for (var fi = 0; fi < opts.flows.length; fi++) {
          var fl = opts.flows[fi];
          if (isPlainObj(fl)) {
            if (!fl.from && fl.source) fl.from = fl.source;
            if (!fl.to && (fl.target || fl.label || fl.name)) fl.to = fl.target || fl.label || fl.name;
          }
        }
      }
    }
    if (engName === 'FinanceViz' && method === 'npvCashflow') {
      if (!Array.isArray(opts.cashflows)) opts.cashflows = opts.cfs || opts.values || opts.data;
      if (opts.ratePct === undefined && (opts.wacc !== undefined || opts.discountRate !== undefined)) {
        opts.ratePct = opts.wacc !== undefined ? opts.wacc : opts.discountRate;
      }
      if (!Array.isArray(opts.cashflows) || opts.cashflows.length < 2) {
        reportContractError('FinanceViz.npvCashflow: cần dòng tiền kỳ 0 và ít nhất một kỳ tiếp theo từ nguồn.');
      }
      if (opts.ratePct == null && opts.rate == null) {
        reportContractError('FinanceViz.npvCashflow: cần tỷ lệ chiết khấu theo % từ nguồn, kể cả khi tỷ lệ bằng 0.');
      }
    }
    if (engName === 'ProjectViz' && method === 'cpmGantt' && !Array.isArray(opts.tasks)) {
      opts.tasks = opts.items || opts.activities || opts.steps;
    }
    if (engName === 'ProjectViz' && method === 'evmCurve' && !Array.isArray(opts.periods)) {
      opts.periods = opts.labels || opts.months || opts.categories;
    }
    if (engName === 'EditorialViz' && method === 'venn' && !Array.isArray(opts.sets)) {
      opts.sets = opts.items || opts.circles || opts.groups;
    }
    if (engName === 'EChartsViz' && method === 'funnel' && !Array.isArray(opts.stages)) {
      opts.stages = opts.items || opts.steps || opts.layers || (Array.isArray(opts.data) && isPlainObj(opts.data[0]) ? opts.data : undefined);
    }
    if ((engName === 'EChartsViz' || engName === 'ChartViz') && (method === 'pie' || method === 'donut')) {
      if (!Array.isArray(opts.items)) {
        if (Array.isArray(opts.slices)) opts.items = opts.slices;
        else if (Array.isArray(opts.data) && isPlainObj(opts.data[0])) opts.items = opts.data;
      }
      if (Array.isArray(opts.items)) {
        for (var pi = 0; pi < opts.items.length; pi++) syncItemAliases(opts.items[pi]);
      }
    }
    if (engName === 'EChartsViz' && method === 'scatter' && !Array.isArray(opts.points) && Array.isArray(opts.data)) {
      opts.points = opts.data;
    }
    if (engName === 'WhiteboardViz' && (method === 'sketchFlow' || method === 'board') && !Array.isArray(opts.steps)) {
      opts.steps = opts.items || opts.nodes || opts.stages;
    }
    if (engName === 'WhiteboardViz' && method === 'conceptPin' && !Array.isArray(opts.callouts)) {
      opts.callouts = opts.branches || opts.items || opts.nodes;
    }
    if (engName === 'EditorialViz' && method === 'timeline' && !Array.isArray(opts.events)) {
      opts.events = opts.items || opts.steps || opts.milestones;
    }
    if (engName === 'MetaphorViz' && method === 'nestedLayers' && !Array.isArray(opts.layers)) {
      opts.layers = opts.items || opts.levels || opts.rings;
    }
    if (engName === 'SimViz' && method === 'isoDiorama') {
      if (!Array.isArray(opts.nodes) && !Array.isArray(opts.blocks)) {
        opts.nodes = opts.zones || opts.items || opts.buildings || opts.parts || opts.stages || opts.steps || opts.layers;
      }
      if (!Array.isArray(opts.edges)) {
        opts.edges = opts.links || opts.flows || opts.routes || opts.connections;
      }
    }
    if (engName === 'AlgoViz' && method === 'treeGraph') {
      if (!Array.isArray(opts.edges)) {
        opts.edges = opts.links || opts.connections || opts.branches;
      }
      if (Array.isArray(opts.edges)) {
        opts.edges = opts.edges.map(function(e) {
          if (Array.isArray(e)) return { from: String(e[0]), to: String(e[1]), weight: e[2] };
          if (isPlainObj(e)) {
            return {
              from: String(e.from !== undefined ? e.from : (e.source !== undefined ? e.source : (e.u !== undefined ? e.u : e.parent))),
              to: String(e.to !== undefined ? e.to : (e.target !== undefined ? e.target : (e.v !== undefined ? e.v : e.child))),
              weight: e.weight !== undefined ? e.weight : e.label
            };
          }
          return e;
        });
      }
    }
  }

  function validateContractBeforeMount(engName, method, args) {
    var target = args[0];
    var host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host || !host.nodeType) {
      reportContractError(engName + '.' + method + '("' + String(target) + '"): thẻ HTML đích không tồn tại trong DOM!');
      return null;
    }

    if ((engName === 'DiagramKit' && method === 'connectBoxes') || (engName === 'FlowLayout' && method === 'connect')) {
      var links = args[1];
      if (!Array.isArray(links) || links.length === 0) {
        reportContractError(engName + '.' + method + ': mảng kết nối mũi tên đang rỗng!');
      } else {
        for (var li = 0; li < links.length; li++) {
          var lk = links[li] || {};
          var fEl = typeof lk.from === 'string' ? (host.querySelector(lk.from) || document.querySelector(lk.from)) : lk.from;
          var tEl = typeof lk.to === 'string' ? (host.querySelector(lk.to) || document.querySelector(lk.to)) : lk.to;
          if (!fEl || !tEl) {
            reportContractError(engName + '.' + method + ': selector mũi tên "' + String(!fEl ? lk.from : lk.to) + '" không khớp thẻ nào trong DOM!');
            break;
          }
        }
      }
      return host;
    }

    var opts = args[1];
    normalizeVendorPayload(engName, method, opts);
    if (isPlainObj(opts)) {
      var capChecks = [
        [engName === 'MetaphorViz' && method === 'splitArena', opts.left && opts.left.points, 4, 'mục bên trái'],
        [engName === 'MetaphorViz' && method === 'splitArena', opts.right && opts.right.points, 4, 'mục bên phải'],
        [engName === 'WhiteboardViz' && (method === 'sketchFlow' || method === 'board'), opts.steps, 6, 'bước'],
        [engName === 'WhiteboardViz' && method === 'conceptPin', opts.callouts, 4, 'nhánh'],
        [engName === 'MetaphorViz' && method === 'entityFlow', opts.nodes, 4, 'thực thể (dùng MetaphorViz.flowGraph cho 5-6 nút)'],
        [engName === 'MetaphorViz' && method === 'flowGraph', opts.nodes, 6, 'nút'],
        [engName === 'EditorialViz' && method === 'timeline', opts.events, 8, 'mốc thời gian']
      ];
      for (var ci = 0; ci < capChecks.length; ci++) {
        var rule = capChecks[ci];
        if (rule[0] && Array.isArray(rule[1]) && rule[1].length > rule[2]) {
          reportContractError(engName + '.' + method + ': truyền ' + rule[1].length + ' mục vượt giới hạn ' + rule[2] + ' ' + rule[3] + ' (sẽ làm rớt mất nội dung)!');
        }
      }
      var reqLabelLists = [
        [engName === 'MetaphorViz' && (method === 'entityFlow' || method === 'flowGraph'), opts.nodes],
        [engName === 'EditorialViz' && method === 'timeline', opts.events]
      ];
      for (var ri = 0; ri < reqLabelLists.length; ri++) {
        var rl = reqLabelLists[ri];
        if (rl[0] && Array.isArray(rl[1]) && rl[1].length > 0) {
          for (var k = 0; k < rl[1].length; k++) {
            var item = rl[1][k];
            if (isPlainObj(item) && !String(item.label || item.title || item.name || '').trim()) {
              reportContractError(engName + '.' + method + ': phần tử thứ ' + (k + 1) + ' bị thiếu tiêu đề (label/title rỗng)!');
              break;
            }
          }
        }
      }
      var nonEmptyChartRules = [
        [(engName === 'EChartsViz' || engName === 'ChartViz') && (method === 'bar' || method === 'stackedBar' || method === 'horizontalBar' || method === 'line'), opts.datasets || opts.series || opts.data || opts.values, 'dữ liệu chuỗi biểu đồ'],
        [engName === 'EChartsViz' && method === 'funnel', opts.stages || opts.labels, 'các tầng phễu'],
        [engName === 'EChartsViz' && method === 'scatter', opts.points || (Array.isArray(opts.series) && opts.series[0] && opts.series[0].data), 'tọa độ điểm phân tán'],
        [engName === 'EChartsViz' && method === 'radar', opts.axes || opts.indicators, 'các trục radar'],
        [(engName === 'EChartsViz' || engName === 'ChartViz') && (method === 'pie' || method === 'donut'), opts.items || opts.labels || opts.values, 'tỷ trọng biểu đồ tròn']
      ];
      for (var nci = 0; nci < nonEmptyChartRules.length; nci++) {
        var ncr = nonEmptyChartRules[nci];
        if (ncr[0] && (!Array.isArray(ncr[1]) || ncr[1].length === 0)) {
          reportContractError(engName + '.' + method + ': thiếu ' + ncr[2] + ' (mảng rỗng sẽ sinh biểu đồ trắng)!');
        }
      }
    }
    return host;
  }

  // MathViz creates a 640 × 380 host even when fitCamera3D projected to
  // another size. Keep the camera's own coordinates and its label padding.
  // Never change explicit SVGs, shared canvases, or user-defined cameras.
  var math = window.MathViz;
  if (math && typeof math.fitCamera3D === 'function' && typeof math.drawPolyhedron === 'function') {
    var cameraFrames = new WeakMap();
    ${/\bdrawPolyhedron\b/.test(rawHtmlForVendorDetect) ? `
    // Authors often append measurements *after* the plugin places vertex
    // labels. Only move these annotations, never vertices or projected lines.
    var observedSolids = new WeakSet();
    function keepEdgeLabelsClear(svg) {
      if (observedSolids.has(svg)) return;
      observedSolids.add(svg);
      var settle = function() {
        var notes = svg.querySelectorAll('g[data-layer*="label"] text, g[data-layer*="measure"] text');
        if (!notes.length || notes.length > 40) return;
        var bounds = svg.viewBox.baseVal;
        var used = Array.from(svg.querySelectorAll(':scope > rect')).map(function(r){return r.getBBox();});
        notes.forEach(function(t) {
          if (!used.length || t.closest('[transform],[data-camera="locked"]') || t.style.translate) return;
          var box = t.getBBox(), anchor = t.getAttribute('text-anchor');
          if (!box.width || !box.height || anchor === 'middle') return;
          var dir = anchor === 'end' ? -1 : 1;
          var shift = 0;
          for (var i=0;i<=used.length;i++) {
            var x = box.x + shift;
            var hit = used.find(function(b) {
              return x < b.x+b.width+5 && x+box.width+5 > b.x &&
                box.y < b.y+b.height+3 && box.y+box.height+3 > b.y;
            });
            if (!hit) break;
            shift = dir < 0 ? hit.x-6-box.width-box.x : hit.x+hit.width+6-box.x;
          }
          if (shift && box.x+shift >= 3 && box.x+shift+box.width <= bounds.width-3)
            t.style.translate = shift+'px 0';
          else shift = 0;
          used.push({x:box.x+shift,y:box.y,width:box.width,height:box.height});
        });
      };
      new MutationObserver(settle).observe(svg,{childList:true,subtree:true});
    }
    ` : ''}
    var fitCamera = math.fitCamera3D, drawSolid = math.drawPolyhedron;
    math.fitCamera3D = function(points, options) {
      var camera = fitCamera.apply(this, arguments);
      var w = Number(options && options.width || 520);
      var h = Number(options && options.height || 380);
      if (camera && w > 0 && h > 0 && isFinite(w) && isFinite(h))
        cameraFrames.set(camera, '0 0 '+w+' '+h);
      return camera;
    };
    math.drawPolyhedron = function(target, camera) {
      var view = cameraFrames.get(camera);
      var host = view && (typeof target === 'string' ? document.querySelector(target) : target);
      var sync = function() {
        if (!host || !host.querySelector || host.namespaceURI === 'http://www.w3.org/2000/svg') return;
        var svg = host.querySelector(':scope > svg.mathviz-auto-svg:only-child');
        if (!svg || svg.closest('[data-camera="locked"]')) return;
        var curr = svg.getAttribute('viewBox');
        if (curr !== '0 0 640 380' && curr !== svg.dataset.cameraFrame) return;
        if (curr !== view) svg.setAttribute('viewBox', view);
        svg.dataset.cameraFrame = view;
        if (typeof keepEdgeLabelsClear === 'function') keepEdgeLabelsClear(svg);
      };
      sync();
      var result = drawSolid.apply(this, arguments);
      sync();
      return result;
    };
  }

  var wrappedSpecs = {
    EChartsViz: ['gauge','radar','bar','stackedBar','horizontalBar','waterfall','line','pie','donut','funnel','scatter'],
    ChartViz: ['bar','stackedBar','horizontalBar','waterfall','line','donut','pie'],
    WhiteboardViz: ['sketchFlow','conceptPin','board'],
    MetaphorViz: ['flowGraph','xrayDiff','documentErosion','anchorDrift','prismFilter','balanceScale','nestedLayers','gaugeMeter','splitArena','entityFlow'],
    EditorialViz: ['timeline','venn','syntaxTree','englishIntonation'],
    LangViz: ['sentenceSurgery','legoSentence','dialogueStage','jpPitchSkyline','radicalBreakdown','tenseTimeline','conjugationBoard'],
    DiagramKit: ['connectBoxes'],
    FlowLayout: ['connect','archDiagram','erdDiagram'],
    ThreeViz: ['createStage']
  };

  Object.keys(wrappedSpecs).forEach(function(engName) {
    var eng = window[engName];
    if (!eng || typeof eng !== 'object') return;
    wrappedSpecs[engName].forEach(function(m) {
      var orig = eng[m];
      if (typeof orig !== 'function' || orig.__alvContractWrapped) return;
      var wrapped = function() {
        var args = Array.prototype.slice.call(arguments);
        validateContractBeforeMount(engName, m, args);
        // Match the built-in LangViz NOW tick only for explicit present
        // points. Keep date ranges, other points and source payload intact.
        if (engName === 'LangViz' && m === 'tenseTimeline' && args[1] && Array.isArray(args[1].tenses)) {
          args[1] = Object.assign({}, args[1], {tenses:args[1].tenses.map(function(t) {
            if (!t || t.type !== 'point' || !/^(now|present *[(]now[)]|hiện tại|bây giờ)$/i.test(String(t.label).trim())) return t;
            return Object.assign({}, t, {start:0.54,end:0.54});
          })});
        }
        return orig.apply(this, args);
      };
      wrapped.__alvContractWrapped = true;
      eng[m] = wrapped;
    });
  });

  // The default unit grid puts a tick at every integer, even on a
  // 100 km axis. Only supply missing steps, never change a declared scale.
  var math = window.MathViz;
  if (math && typeof math.createAxes2D === 'function') {
    var axes = math.createAxes2D;
    math.createAxes2D = function(host, opts) {
      if (!isPlainObj(opts) || opts.showTicks === false) return axes.apply(this, arguments);
      var options = Object.assign({},opts);
      ['X','Y'].forEach(function(axis) {
        var key = 'gridStep'+axis, prefix=axis.toLowerCase();
        var domain=opts[prefix+'Range'] || opts[prefix+'Domain'];
        if (opts[key] !== undefined || !Array.isArray(domain)) return;
        var size=axis==='X'?(opts.width||520):(opts.height||320);
        var step=(domain[1]-domain[0])/Math.max(2,Math.floor(size/(axis==='X'?58:40)));
        if (!(step>1 && Number.isFinite(step))) return;
        var unit=Math.pow(10,Math.floor(Math.log10(step)));
        options[key]=[1,2,5,10].find(function(f){return f*unit>=step;})*unit;
      });
      return axes.call(this,host,options);
    };
  }

  ['SimViz','PhysicsViz','FinanceViz','CivilViz','InteriorViz','GeoViz','AlgoViz','ProjectViz'].forEach(function(engName) {
    var eng = window[engName];
    if (!eng || typeof eng !== 'object') return;
    Object.keys(eng).forEach(function(m) {
      var orig = eng[m];
      if (typeof orig !== 'function' || orig.__alvContractWrapped) return;
      var wrapped = function() {
        var args = Array.prototype.slice.call(arguments);
        if (args.length >= 1 && (typeof args[0] === 'string' || (args[0] && args[0].nodeType === 1))) {
          var h = typeof args[0] === 'string' ? document.querySelector(args[0]) : args[0];
          if (!h) reportContractError(engName + '.' + m + '("' + String(args[0]) + '"): thẻ HTML đích không tồn tại trong DOM!');
          if (isPlainObj(args[1])) {
            normalizeVendorPayload(engName, m, args[1]);
            if (engName === 'SimViz' && m === 'isoDiorama' && Object.keys(args[1]).length > 0 && !Array.isArray(args[1].nodes) && !Array.isArray(args[1].blocks)) {
              reportContractError('SimViz.isoDiorama: thiếu mảng dữ liệu khối "nodes: [{ id, label, sub }]" (sẽ làm rơi về 3 khối mẫu mặc định)!');
            }
            if (engName === 'AlgoViz' && m === 'treeGraph' && Array.isArray(args[1].nodes) && args[1].nodes.length >= 3) {
              var hasNodeHierarchy = args[1].nodes.some(function(nd) { return nd && (nd.parent !== undefined || nd.left !== undefined || nd.right !== undefined || Array.isArray(nd.children)); });
              if (!Array.isArray(args[1].edges) && !hasNodeHierarchy) {
                reportContractError('AlgoViz.treeGraph: có ' + args[1].nodes.length + ' nút nhưng thiếu mảng cạnh nối "edges: [{ from, to }]" (sẽ làm cây bị xếp phẳng 1 hàng ngang)!');
              }
            }
          }
        }
        var result = orig.apply(this, args);
        // A narration track already maps speech to the simulation clock.
        // The rail's default clock compresses all steps into 76% of a scene.
        // Scope the override to a single synchronous seek, including nested rails.
        if (engName === 'AlgoViz' && m === 'tactileRail' && window.LectureTiming &&
            args[1] && Array.isArray(args[1].steps) && args[1].steps.length && result && typeof result.setProgress === 'function') {
          var starts = args[1].steps.map(function(_, i, steps) { return i / steps.length; });
          var seekRail = result.setProgress;
          result.setProgress = function() {
            var existing = window.__SIM_PHASE_STARTS__;
            if (Array.isArray(existing) && existing.length === starts.length) return seekRail.apply(this, arguments);
            var owned = Object.prototype.hasOwnProperty.call(window, '__SIM_PHASE_STARTS__');
            window.__SIM_PHASE_STARTS__ = starts;
            try { return seekRail.apply(this, arguments); }
            finally {
              if (owned) window.__SIM_PHASE_STARTS__ = existing;
              else delete window.__SIM_PHASE_STARTS__;
            }
          };
        }
        if (engName === 'PhysicsViz' && m === 'vectorDiagram' && h && h.querySelector) {
          var vectors = h.querySelector('svg');
          if (vectors) vectors.setAttribute('data-physics-vectors','true');
        }
        return result;
      };
      wrapped.__alvContractWrapped = true;
      eng[m] = wrapped;
    });
  });
})();
</script>`;
  // Auto-inject every required offline H5 plugin from the single VENDOR_REGISTRY source of truth (0 external CDN!)
  // IMPORTANT: scan rawHtmlForVendorDetect (BEFORE h5FrameBridgeScript injection, which mentions window.katex!)
  // so non-math slides do not needlessly load 966KB of KaTeX + MathEngine!
  if (opts?.mathVendorBaseUrl) {
    const vendorTags = buildVendorHeadTags(rawHtmlForVendorDetect, opts.mathVendorBaseUrl, {
      forceMath: opts.forceMath,
      forceSketch: opts.forceSketch,
      forceThree: opts.forceThree,
    });
    const vendorWithGuard = vendorTags ? `${vendorTags}${vendorContractGuardScript}` : vendorContractGuardScript;
    safeHtml = /<head[^>]*>/i.test(safeHtml)
      ? safeHtml.replace(/<head([^>]*)>/i, `<head$1>${vendorWithGuard}`)
      : /<body[^>]*>/i.test(safeHtml)
        ? safeHtml.replace(/<body([^>]*)>/i, `<head>${vendorWithGuard}</head><body$1>`)
        : `${vendorWithGuard}${safeHtml}`;
  }
  // Inject local offline GSAP bundle + GSAP repeat:-1, motionPath strip, SVG rect attr & translate-anchor safety shim
  if (opts?.gsapUrl && !safeHtml.includes('gsap.min.js')) {
    // Only a translation supplied in the SVG markup is a static anchor.
    // A script-driven point already includes the plot origin in each translate().
    safeHtml = safeHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<(?:svg|g|path|line|polyline|polygon|rect|circle|ellipse|text|image|use|foreignObject)\b[^<>]*?\stransform\s*=\s*(["'])(translate\s*\([^"']*\)[^"']*)\1/gi,
      (match, quote, transform) => transform ? match + ' data-static-svg-anchor=' + quote + transform + quote : match);
    const gsapShim = `<script>(function(){
  if (!window.gsap || window.__gsapSeekShim) return;
  window.__gsapSeekShim = true;
  // A hidden transform target may be moved to <html> for measurement.
  // GSAP restores nextElementSibling, losing a trailing *text* sibling.
  // Restore only that exact round trip, never ordinary authored reordering.
  new MutationObserver(function(records) {
    var moved = new Map();
    records.forEach(function(r) {
      if (r.removedNodes.length === 1 && r.nextSibling && r.nextSibling.nodeType === 3 &&
          r.nextSibling.nodeValue.trim() && r.removedNodes[0] instanceof HTMLElement) {
        moved.set(r.removedNodes[0], {parent:r.target, next:r.nextSibling});
      }
      if (!moved.size || r.addedNodes.length !== 1) return;
      var el = r.addedNodes[0], old = moved.get(el);
      if (!old) return;
      if (r.target === document.documentElement) old.measured = true;
      if (old.measured && r.target === old.parent && el.parentNode === old.parent &&
          old.next.parentNode === old.parent && el.nextSibling !== old.next) {
        old.parent.insertBefore(el, old.next);
        moved.delete(el);
      }
    });
  }).observe(document.documentElement,{subtree:true,childList:true});

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var rawGsapSet = typeof window.gsap.set === 'function' ? window.gsap.set.bind(window.gsap) : null;
  function moveElAlongPath(el, pathInfo, ratio) {
    if (!el || !pathInfo) return;
    var r = Math.max(0, Math.min(1, Number(ratio) || 0));
    var pt = null;
    try {
      if (typeof pathInfo.getTotalLength === 'function' && typeof pathInfo.getPointAtLength === 'function') {
        var total = pathInfo.getTotalLength();
        if (total > 0) pt = pathInfo.getPointAtLength(total * r);
      } else if (Array.isArray(pathInfo) && pathInfo.length >= 2) {
        var scaled = r * (pathInfo.length - 1);
        var idx = Math.min(pathInfo.length - 2, Math.floor(scaled));
        var frac = scaled - idx;
        var a = pathInfo[idx], b = pathInfo[idx + 1];
        pt = { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac };
      }
    } catch (_) {}
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
    // Clear any inline CSS offset-path so Chrome never double-offsets cx/cy on top of offset-path!
    try { if (el.style) { el.style.offsetPath = 'none'; el.style.offsetDistance = ''; } } catch (_) {}
    var tn = String(el.tagName || '').toLowerCase();
    if (tn === 'circle' || tn === 'ellipse') {
      el.setAttribute('cx', pt.x.toFixed(1));
      el.setAttribute('cy', pt.y.toFixed(1));
    } else {
      el.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ')');
    }
  }
  // SVG marker-end / marker-start draw-sync + riding-tip arrowhead:
  // In SVG, stroke-dashoffset ONLY hides the stroke, NEVER marker-end!
  // This guard: (1) assigns each path its OWN exact dash length (so short arrows never finish 4x early),
  // (2) suppresses native marker-end while drawing, and (3) smoothly rides a spec-accurate cloned arrowhead
  // along getPointAtLength(drawnLen) right at the growing tip of the line until seamless handoff at the destination!
  var trackedMarkerEls = [];
  function readCurrentDashOffset(el) {
    try {
      var s = el.style && el.style.strokeDashoffset;
      if (s !== undefined && s !== '') {
        var n = parseFloat(s);
        if (Number.isFinite(n)) return Math.abs(n);
      }
      var a = el.getAttribute && el.getAttribute('stroke-dashoffset');
      if (a !== null && a !== '') {
        var na = parseFloat(a);
        if (Number.isFinite(na)) return Math.abs(na);
      }
      if (window.getComputedStyle) {
        var cs = window.getComputedStyle(el);
        if (cs && cs.strokeDashoffset) {
          var nc = parseFloat(cs.strokeDashoffset);
          if (Number.isFinite(nc)) return Math.abs(nc);
        }
      }
    } catch (_) {}
    return 0;
  }
  var rawSvgGetTotalLength = (typeof SVGGeometryElement !== 'undefined' && SVGGeometryElement.prototype && typeof SVGGeometryElement.prototype.getTotalLength === 'function')
    ? SVGGeometryElement.prototype.getTotalLength
    : null;
  function parseMarkerFilledXSpan(markerEl) {
    try {
      var shapes = markerEl.querySelectorAll('path, polygon, polyline');
      var minX = Infinity, maxX = -Infinity, found = false;
      for (var si = 0; si < shapes.length; si++) {
        var sh = shapes[si];
        var fillAttr = (sh.getAttribute('fill') || '').trim().toLowerCase();
        var fillStyle = (sh.style && sh.style.fill || '').trim().toLowerCase();
        if (fillAttr === 'none' || fillAttr === 'transparent' || fillStyle === 'none' || fillStyle === 'transparent') continue;
        var tag = (sh.tagName || '').toLowerCase();
        if (tag === 'polygon' || tag === 'polyline') {
          var nums = (sh.getAttribute('points') || '').match(/-?[\\d.]+(?:e[+-]?\\d+)?/gi);
          if (nums && nums.length >= 4) {
            for (var pi = 0; pi + 1 < nums.length; pi += 2) {
              var px = parseFloat(nums[pi]);
              if (Number.isFinite(px)) { if (px < minX) minX = px; if (px > maxX) maxX = px; found = true; }
            }
          }
        } else if (tag === 'path') {
          var dStr = sh.getAttribute('d') || '';
          var tokens = dStr.match(/[a-zA-Z]|-?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?/gi);
          if (!tokens) continue;
          var cx = 0, cy = 0, sx = 0, sy = 0, cmd = '', ti = 0;
          var recX = function(xv) { if (Number.isFinite(xv)) { if (xv < minX) minX = xv; if (xv > maxX) maxX = xv; found = true; } };
          while (ti < tokens.length) {
            if (/^[a-zA-Z]$/.test(tokens[ti])) { cmd = tokens[ti++]; if (cmd === 'Z' || cmd === 'z') { cx = sx; cy = sy; continue; } }
            var up = cmd.toUpperCase();
            var rel = cmd !== up;
            if (up === 'M' || up === 'L' || up === 'T') {
              var x1 = parseFloat(tokens[ti++]), y1 = parseFloat(tokens[ti++]);
              cx = rel ? cx + x1 : x1; cy = rel ? cy + y1 : y1;
              if (up === 'M') { sx = cx; sy = cy; cmd = rel ? 'l' : 'L'; }
              recX(cx);
            } else if (up === 'H') {
              var hx = parseFloat(tokens[ti++]); cx = rel ? cx + hx : hx; recX(cx);
            } else if (up === 'V') {
              var vy = parseFloat(tokens[ti++]); cy = rel ? cy + vy : vy;
            } else if (up === 'Q' || up === 'S') {
              var qx1 = parseFloat(tokens[ti++]), qy1 = parseFloat(tokens[ti++]);
              var qx = parseFloat(tokens[ti++]), qy = parseFloat(tokens[ti++]);
              recX(rel ? cx + qx1 : qx1);
              cx = rel ? cx + qx : qx; cy = rel ? cy + qy : qy; recX(cx);
            } else if (up === 'C') {
              var cx1 = parseFloat(tokens[ti++]), cy1 = parseFloat(tokens[ti++]);
              var cx2 = parseFloat(tokens[ti++]), cy2 = parseFloat(tokens[ti++]);
              var cx3 = parseFloat(tokens[ti++]), cy3 = parseFloat(tokens[ti++]);
              recX(rel ? cx + cx1 : cx1); recX(rel ? cx + cx2 : cx2);
              cx = rel ? cx + cx3 : cx3; cy = rel ? cy + cy3 : cy3; recX(cx);
            } else if (up === 'A') {
              ti += 5;
              var ax = parseFloat(tokens[ti++]), ay = parseFloat(tokens[ti++]);
              cx = rel ? cx + ax : ax; cy = rel ? cy + ay : ay; recX(cx);
            } else { ti++; }
          }
        }
      }
      if (!found || !Number.isFinite(minX) || !Number.isFinite(maxX) || (maxX - minX) < 2) return null;
      return { minX: minX, maxX: maxX, width: maxX - minX };
    } catch (_) { return null; }
  }
  function normalizeSvgArrowheadEl(el) {
    try {
      if (!el || !el.ownerSVGElement || !el.isConnected) return false;
      if (el.__alvArrowNormalized || (el.hasAttribute && el.hasAttribute('data-alv-arrow-norm'))) return false;
      var tag = String(el.tagName || '').toLowerCase();
      if (tag !== 'path' && tag !== 'line' && tag !== 'polyline') return false;
      if (el.closest && el.closest('defs, marker, clipPath, mask')) return false;
      var attrEnd = (el.getAttribute('marker-end') || '').trim();
      var styleEnd = (el.style && el.style.markerEnd || '').trim();
      var compEnd = (!attrEnd && !styleEnd && window.getComputedStyle) ? (window.getComputedStyle(el).markerEnd || '').trim() : '';
      var endRef = (attrEnd && attrEnd !== 'none') ? attrEnd : ((styleEnd && styleEnd !== 'none') ? styleEnd : ((compEnd && compEnd !== 'none') ? compEnd : ''));
      if (!endRef) return false;
      var mMatch = endRef.match(/url\\(\\s*['"]?#([^'")\\s]+)['"]?\\s*\\)/i);
      if (!mMatch || !mMatch[1]) return false;
      var origId = mMatch[1];
      var svg = el.ownerSVGElement;
      var markerEl = (typeof svg.getElementById === 'function' ? svg.getElementById(origId) : null) || document.getElementById(origId);
      if (!markerEl || markerEl.getAttribute('data-alv-base-marker') === '1') {
        el.__alvArrowNormalized = true;
        return false;
      }
      var span = parseMarkerFilledXSpan(markerEl);
      if (!span) { el.__alvArrowNormalized = true; return false; }
      var oldRefX = parseFloat(markerEl.getAttribute('refX') || '0') || 0;
      if (oldRefX <= span.minX + span.width * 0.45) {
        el.__alvArrowNormalized = true;
        return false;
      }
      var origLen = rawSvgGetTotalLength ? rawSvgGetTotalLength.call(el) : (typeof el.getTotalLength === 'function' ? el.getTotalLength() : 0);
      if (!Number.isFinite(origLen) || origLen < 10) {
        el.__alvArrowNormalized = true;
        return false;
      }
      var units = (markerEl.getAttribute('markerUnits') || 'strokeWidth').trim();
      var swAttr = parseFloat(el.getAttribute('stroke-width') || '');
      var swComp = window.getComputedStyle ? parseFloat(window.getComputedStyle(el).strokeWidth || '') : NaN;
      var sw = Number.isFinite(swComp) && swComp > 0 ? swComp : (Number.isFinite(swAttr) && swAttr > 0 ? swAttr : 2);
      var unitScale = units === 'userSpaceOnUse' ? 1 : sw;
      var mw = (parseFloat(markerEl.getAttribute('markerWidth') || '3') || 3) * unitScale;
      var mh = (parseFloat(markerEl.getAttribute('markerHeight') || '3') || 3) * unitScale;
      var vbStr = (markerEl.getAttribute('viewBox') || '').trim();
      var vbW = mw, vbH = mh;
      if (vbStr) {
        var parts = vbStr.split(/[\\s,]+/).map(Number);
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) { vbW = parts[2]; vbH = parts[3]; }
      }
      var uniScale = Math.min(mw / vbW, mh / vbH);
      if (!Number.isFinite(uniScale) || uniScale <= 0) { el.__alvArrowNormalized = true; return false; }
      var desiredNewRefX = span.minX + span.width * 0.25;
      var desiredTrim = (oldRefX - desiredNewRefX) * uniScale;
      var pEnd = el.getPointAtLength(origLen);
      var pPrev = el.getPointAtLength(Math.max(0, origLen - 1.5));
      var endAngle = Math.atan2(pEnd.y - pPrev.y, pEnd.x - pPrev.x);
      var tailLen = origLen;
      var maxProbe = Math.min(origLen - 2, desiredTrim + 8);
      for (var s = 2; s <= maxProbe; s += 2) {
        var q1 = el.getPointAtLength(Math.max(0, origLen - s));
        var q2 = el.getPointAtLength(Math.max(0, origLen - s + 1.5));
        var ang = Math.atan2(q2.y - q1.y, q2.x - q1.x);
        var dAng = Math.abs(Math.atan2(Math.sin(ang - endAngle), Math.cos(ang - endAngle)));
        if (dAng > 0.24) { tailLen = s - 2; break; }
      }
      var maxTrim = Math.max(0, Math.min(origLen - 4, tailLen - 1.5));
      var trimDist = Math.min(desiredTrim, maxTrim);
      // Give a single Bézier connector a straight landing. Preserve the
      // original endpoint tangent and the visible tip, even on sharp bends.
      // Never resample compound paths, data plots or animated path geometry here.
      var cubic = tag === 'path' && (markerEl.getAttribute('orient') || '').startsWith('auto') &&
        !el.hasAttribute('marker-mid') && !el.querySelector('animate') &&
        (el.getAttribute('d') || '').trim().match(/^[Mm]([-+0-9eE.,\\s]+)([CcQq])([-+0-9eE.,\\s]+)$/);
      var landing = '';
      if (cubic) {
        var startXY = cubic[1].trim().split(/[\\s,]+/).map(Number);
        var ctrl = cubic[3].trim().split(/[\\s,]+/).map(Number);
        if (cubic[2] === 'c' || cubic[2] === 'q') {
          ctrl = ctrl.map(function(n, i) { return n + startXY[i % 2]; });
        }
        if (cubic[2].toUpperCase() === 'Q' && ctrl.length === 4) {
          // Exact quadratic-to-cubic conversion before shortening the last handle.
          ctrl = [(startXY[0]+2*ctrl[0])/3, (startXY[1]+2*ctrl[1])/3,
            (ctrl[2]+2*ctrl[0])/3, (ctrl[3]+2*ctrl[1])/3, ctrl[2], ctrl[3]];
        } else if (cubic[2].toUpperCase() !== 'C') {
          ctrl = [];
        }
        if (startXY.length === 2 && ctrl.length === 6 && ctrl.concat(startXY).every(Number.isFinite)) {
          var ux = ctrl[4] - ctrl[2], uy = ctrl[5] - ctrl[3];
          var lever = Math.hypot(ux, uy);
          if (lever > 0.01) {
            ux /= lever; uy /= lever;
            var room = (ctrl[4]-startXY[0])*ux + (ctrl[5]-startXY[1])*uy;
            var stem = Math.min(span.width*uniScale*0.48, room*0.18);
            if (room > desiredTrim + stem * 2 && stem > 1 && desiredTrim > 0) {
              trimDist = desiredTrim;
              var pos = function(dist) {return (ctrl[4]-ux*dist).toFixed(3)+' '+(ctrl[5]-uy*dist).toFixed(3);};
              var join = trimDist + stem;
              var handle = Math.min(lever, (room - join)*0.46);
              landing = 'M '+startXY.join(' ')+' C '+ctrl[0]+' '+ctrl[1]+' '+pos(join+handle)+' '+pos(join)+' L '+pos(trimDist);
            }
          }
        }
      }
      if (trimDist < 1.0) { el.__alvArrowNormalized = true; return false; }
      var actualNewRefX = oldRefX - (trimDist / uniScale);
      var targetLen = origLen - trimDist;
      var pBack = el.getPointAtLength(targetLen);
      var trimmed = false;
      if (landing) {
        el.setAttribute('d', landing);
        trimmed = true;
      } else if (tag === 'line') {
        el.setAttribute('x2', pBack.x.toFixed(2));
        el.setAttribute('y2', pBack.y.toFixed(2));
        trimmed = true;
      } else if (tag === 'polyline') {
        var pNums = (el.getAttribute('points') || '').match(/-?[\\d.]+(?:e[+-]?\\d+)?/gi);
        if (pNums && pNums.length >= 4) {
          var pts = [];
          for (var pi2 = 0; pi2 + 1 < pNums.length; pi2 += 2) pts.push([parseFloat(pNums[pi2]), parseFloat(pNums[pi2 + 1])]);
          var rem = trimDist;
          while (pts.length > 2) {
            var a = pts[pts.length - 2], b = pts[pts.length - 1];
            var seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (rem >= seg - 0.5) { rem -= seg; pts.pop(); } else break;
          }
          pts[pts.length - 1] = [pBack.x, pBack.y];
          el.setAttribute('points', pts.map(function(pt) { return pt[0].toFixed(2) + ',' + pt[1].toFixed(2); }).join(' '));
          trimmed = true;
        }
      } else if (tag === 'path') {
        var dRaw = (el.getAttribute('d') || '').trim();
        var pMid = el.getPointAtLength(origLen - trimDist * 0.5);
        var midErr = Math.hypot(pMid.x - (pEnd.x + pBack.x) * 0.5, pMid.y - (pEnd.y + pBack.y) * 0.5);
        var endStraightRe = /(?:([Ll])\\s*(-?[\\d.eE+-]+)[\\s,]+(-?[\\d.eE+-]+)|([HhVv])\\s*(-?[\\d.eE+-]+))\\s*$/;
        if (midErr < 0.12 && endStraightRe.test(dRaw) && !/[Zz]\\s*$/.test(dRaw)) {
          el.setAttribute('d', dRaw.replace(endStraightRe, 'L ' + pBack.x.toFixed(2) + ' ' + pBack.y.toFixed(2)));
          trimmed = true;
        } else if (dRaw && !/[Zz]\\s*$/.test(dRaw)) {
          var steps = Math.max(18, Math.min(72, Math.ceil(targetLen / 3.5)));
          var dOut = [];
          for (var k = 0; k <= steps; k++) {
            var sp = el.getPointAtLength((targetLen * k) / steps);
            dOut.push((k === 0 ? 'M' : 'L') + sp.x.toFixed(2) + ' ' + sp.y.toFixed(2));
          }
          // Remember whether these 3.5px samples were a curve, not elbows.
          el.__studioSampledCurve = /[cqast]/i.test(dRaw);
          el.setAttribute('d', dOut.join(' '));
          trimmed = true;
        }
      }
      if (!trimmed) { el.__alvArrowNormalized = true; return false; }
      // Preserve single-number draw-on dash scale if already hardcoded before normalization
      var existingDa = (el.style && el.style.strokeDasharray) || el.getAttribute('stroke-dasharray') || '';
      var existingDaTrim = String(existingDa).trim();
      if (existingDaTrim && existingDaTrim !== 'none' && !/[\\s,]/.test(existingDaTrim)) {
        var exNum = parseFloat(existingDaTrim);
        if (Number.isFinite(exNum) && exNum >= origLen * 0.85 && !el.hasAttribute('pathLength')) {
          el.setAttribute('pathLength', origLen.toFixed(2));
        }
      }
      // A short solid stem inside a dashed marker keeps its base attached
      // throughout marching-dash animation. Do not change draw-on dashes.
      var dashPair = existingDaTrim.split(/[\\s,]+/).map(Number);
      var bridge = dashPair.length === 2 && dashPair.every(Number.isFinite) &&
        dashPair[0] > 0 && dashPair[0] < origLen/2 && dashPair[1] > 0 && dashPair[1] < origLen/2;
      var baseId = origId + '__alvr' + Math.round(actualNewRefX * 100);
      if (bridge) baseId += '_dash' + Math.round(100*dashPair[1]/uniScale) + '_' + Math.round(100*sw/uniScale);
      var clonedMarker = (typeof svg.getElementById === 'function' ? svg.getElementById(baseId) : null) || document.getElementById(baseId);
      if (!clonedMarker && markerEl.parentNode) {
        clonedMarker = markerEl.cloneNode(true);
        clonedMarker.setAttribute('id', baseId);
        clonedMarker.setAttribute('refX', actualNewRefX.toFixed(2));
        clonedMarker.setAttribute('data-alv-base-marker', '1');
        if (bridge) {
          var stemNode = document.createElementNS('http://www.w3.org/2000/svg','line');
          var head = clonedMarker.querySelector('path,polygon');
          stemNode.setAttribute('x1', String(actualNewRefX - Math.min(dashPair[1]+sw*0.25, origLen/4)/uniScale));
          stemNode.setAttribute('x2', String(actualNewRefX));
          stemNode.setAttribute('y1', clonedMarker.getAttribute('refY') || '0');
          stemNode.setAttribute('y2', clonedMarker.getAttribute('refY') || '0');
          stemNode.setAttribute('stroke', head && head.getAttribute('fill') || 'currentColor');
          stemNode.setAttribute('stroke-width', String(sw/uniScale));
          stemNode.setAttribute('stroke-dasharray','none');
          clonedMarker.style.overflow = 'visible';
          clonedMarker.insertBefore(stemNode,clonedMarker.firstChild);
        }
        markerEl.parentNode.insertBefore(clonedMarker, markerEl.nextSibling);
      }
      var newRef = 'url(#' + baseId + ')';
      if (attrEnd && attrEnd !== 'none') el.setAttribute('marker-end', newRef);
      if (styleEnd && styleEnd !== 'none') el.style.markerEnd = newRef;
      else if (!attrEnd) el.style.markerEnd = newRef;
      if (actualNewRefX > span.minX + span.width * 0.35) {
        el.style.strokeLinecap = 'butt';
      }
      el.__alvArrowNormalized = true;
      el.setAttribute('data-alv-arrow-norm', '1');
      return true;
    } catch (_) { return false; }
  }
  function normalizeAllSvgArrowheads() {
    try {
      var els = document.querySelectorAll('svg path, svg line, svg polyline');
      for (var i = 0; i < els.length; i++) normalizeSvgArrowheadEl(els[i]);
    } catch (_) {}
  }
  window.__alvNormalizeArrowheads = normalizeAllSvgArrowheads;
  if (rawSvgGetTotalLength && !SVGGeometryElement.prototype.__alvGetLenHooked) {
    SVGGeometryElement.prototype.__alvGetLenHooked = true;
    SVGGeometryElement.prototype.getTotalLength = function() {
      if (this && !this.__alvArrowNormalized && this.ownerSVGElement && this.isConnected) {
        normalizeSvgArrowheadEl(this);
      }
      return rawSvgGetTotalLength.call(this);
    };
  }
  function readCurrentDashArray(el, fallbackLen) {
    try {
      var s = (el.style && el.style.strokeDasharray) || (el.getAttribute && el.getAttribute('stroke-dasharray')) || '';
      var trimmed = String(s).trim();
      if (trimmed && trimmed !== 'none') {
        var n = parseFloat(trimmed);
        if (Number.isFinite(n) && n > 0) {
          if (!/[\\s,]/.test(trimmed) || n >= fallbackLen * 0.85) return n;
        }
      }
    } catch (_) {}
    return el.__alvOwnDashLen || fallbackLen;
  }
  function buildTipMarkerGroup(el, markerRefStr) {
    try {
      var mMatch = String(markerRefStr || '').match(/url\\(\\s*['"]?#([^'")\\s]+)['"]?\\s*\\)/i);
      if (!mMatch || !mMatch[1]) return null;
      var svg = el.ownerSVGElement;
      if (!svg || !el.parentNode) return null;
      var markerEl = (typeof svg.getElementById === 'function' ? svg.getElementById(mMatch[1]) : null) || document.getElementById(mMatch[1]);
      if (!markerEl || !markerEl.childNodes || markerEl.childNodes.length === 0) return null;
      var units = (markerEl.getAttribute('markerUnits') || 'strokeWidth').trim();
      var swAttr = parseFloat(el.getAttribute('stroke-width') || '');
      var swComp = window.getComputedStyle ? parseFloat(window.getComputedStyle(el).strokeWidth || '') : NaN;
      var sw = Number.isFinite(swComp) && swComp > 0 ? swComp : (Number.isFinite(swAttr) && swAttr > 0 ? swAttr : 2);
      var unitScale = units === 'userSpaceOnUse' ? 1 : sw;
      var mw = (parseFloat(markerEl.getAttribute('markerWidth') || '3') || 3) * unitScale;
      var mh = (parseFloat(markerEl.getAttribute('markerHeight') || '3') || 3) * unitScale;
      var refX = parseFloat(markerEl.getAttribute('refX') || '0') || 0;
      var refY = parseFloat(markerEl.getAttribute('refY') || '0') || 0;
      var vbStr = (markerEl.getAttribute('viewBox') || '').trim();
      var vbW = mw, vbH = mh;
      if (vbStr) {
        var parts = vbStr.split(/[\\s,]+/).map(Number);
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
          vbW = parts[2];
          vbH = parts[3];
        }
      }
      var uniScale = Math.min(mw / vbW, mh / vbH);
      if (!Number.isFinite(uniScale) || uniScale <= 0) return null;
      var orientRaw = (markerEl.getAttribute('orient') || '0').trim();
      var isAutoOrient = orientRaw === 'auto' || orientRaw === 'auto-start-reverse';
      var fixedAngle = isAutoOrient ? 0 : (parseFloat(orientRaw) || 0);
      var tipG = document.createElementNS(SVG_NS, 'g');
      tipG.setAttribute('data-alv-tip-head', '1');
      tipG.setAttribute('pointer-events', 'none');
      tipG.style.display = 'none';
      var strokeColor = (window.getComputedStyle && window.getComputedStyle(el).stroke) || el.getAttribute('stroke') || 'currentColor';
      for (var ci = 0; ci < markerEl.childNodes.length; ci++) {
        var clone = markerEl.childNodes[ci].cloneNode(true);
        if (clone && clone.nodeType === 1) {
          if ((clone.getAttribute('fill') || '') === 'context-stroke') clone.setAttribute('fill', strokeColor);
          if ((clone.getAttribute('stroke') || '') === 'context-stroke') clone.setAttribute('stroke', strokeColor);
        }
        tipG.appendChild(clone);
      }
      el.parentNode.insertBefore(tipG, el.nextSibling);
      return {
        node: tipG,
        scale: uniScale,
        refX: refX,
        refY: refY,
        isAutoOrient: isAutoOrient,
        fixedAngle: fixedAngle,
      };
    } catch (_) {
      return null;
    }
  }
  function initSvgMarkerSync(el) {
    if (!el || !el.ownerSVGElement || typeof el.getTotalLength !== 'function') return false;
    if (el.__alvMarkerSyncReady) return Boolean(el.__alvHasAnyMarker);
    el.__alvMarkerSyncReady = true;
    el.__alvHasAnyMarker = false;
    try {
      normalizeSvgArrowheadEl(el);
      var tlLen = el.getTotalLength();
      if (!Number.isFinite(tlLen) || tlLen <= 4) return false;
      el.__alvTotalLen = tlLen;
      var attrEnd = (el.getAttribute('marker-end') || '').trim();
      var styleEnd = (el.style && el.style.markerEnd || '').trim();
      var compEnd = (!attrEnd && !styleEnd && window.getComputedStyle) ? (window.getComputedStyle(el).markerEnd || '').trim() : '';
      var endRef = (attrEnd && attrEnd !== 'none') ? attrEnd : ((styleEnd && styleEnd !== 'none') ? styleEnd : ((compEnd && compEnd !== 'none') ? compEnd : ''));
      var hasEnd = Boolean(endRef);
      var attrStart = (el.getAttribute('marker-start') || '').trim();
      var styleStart = (el.style && el.style.markerStart || '').trim();
      var compStart = (!attrStart && !styleStart && window.getComputedStyle) ? (window.getComputedStyle(el).markerStart || '').trim() : '';
      var hasStart = Boolean((attrStart && attrStart !== 'none') || (styleStart && styleStart !== 'none') || (compStart && compStart !== 'none'));
      if (!hasEnd && !hasStart) return false;
      el.__alvHasMarkerEnd = hasEnd;
      el.__alvOrigStyleMarkerEnd = styleEnd;
      el.__alvTipMarker = hasEnd ? buildTipMarkerGroup(el, endRef) : null;
      el.__alvHasMarkerStart = hasStart;
      el.__alvOrigStyleMarkerStart = styleStart;
      el.__alvHasAnyMarker = true;
      trackedMarkerEls.push(el);
      return true;
    } catch (_) {
      return false;
    }
  }
  function syncSvgMarkers(el, explicitOffset) {
    if (!el || !el.__alvHasAnyMarker) return;
    try {
      var totalLen = el.__alvTotalLen || 0;
      if (totalLen <= 4) return;
      // Do not interfere with genuine repeating-dash (marching-ants) paths; always restore native marker-end so dashed arrows NEVER stay permanently hidden!
      var da = (el.style && el.style.strokeDasharray) || (el.getAttribute && el.getAttribute('stroke-dasharray')) || '';
      var daTrim = String(da).trim();
      var firstDash = parseFloat(daTrim);
      var isRepeatingDash = /[\\s,]/.test(daTrim) && !(Number.isFinite(firstDash) && firstDash >= totalLen * 0.85);
      if (isRepeatingDash) {
        if (el.__alvTipMarker && el.__alvTipMarker.node) el.__alvTipMarker.node.style.display = 'none';
        if (el.__alvHasMarkerEnd) {
          var restEnd = el.__alvOrigStyleMarkerEnd || '';
          if (el.style.markerEnd !== restEnd) el.style.markerEnd = restEnd;
        }
        if (el.__alvHasMarkerStart) {
          var restStart = el.__alvOrigStyleMarkerStart || '';
          if (el.style.markerStart !== restStart) el.style.markerStart = restStart;
        }
        return;
      }
      var daNum = readCurrentDashArray(el, totalLen);
      var curOffset = typeof explicitOffset === 'number' ? Math.abs(explicitOffset) : readCurrentDashOffset(el);
      // Exact SVG geometry: visible drawn portion is clamp(0, totalLen, daNum - curOffset)
      var drawnLen = Math.max(0, Math.min(totalLen, daNum - curOffset));
      var remaining = Math.max(0, totalLen - drawnLen);
      if (el.__alvHasMarkerEnd) {
        var tip = el.__alvTipMarker;
        if (remaining <= 0.75) {
          // Arrived at destination: hand off seamlessly to native SVG marker-end
          if (tip && tip.node && tip.node.style.display !== 'none') tip.node.style.display = 'none';
          var targetEnd = el.__alvOrigStyleMarkerEnd || '';
          if (el.style.markerEnd !== targetEnd) el.style.markerEnd = targetEnd;
        } else {
          // Not yet at destination: suppress native marker-end so it NEVER floats ahead of the line
          if (el.style.markerEnd !== 'none') el.style.markerEnd = 'none';
          if (tip && tip.node) {
            if (drawnLen <= 1.5 || el.style.opacity === '0' || el.style.visibility === 'hidden') {
              if (tip.node.style.display !== 'none') tip.node.style.display = 'none';
            } else {
              var pt = el.getPointAtLength(drawnLen);
              var angle = tip.fixedAngle;
              if (tip.isAutoOrient) {
                var pA = el.getPointAtLength(Math.max(0, drawnLen - 0.6));
                var pB = el.getPointAtLength(Math.min(totalLen, drawnLen + 0.6));
                angle = Math.atan2(pB.y - pA.y, pB.x - pA.x) * (180 / Math.PI);
              }
              tip.node.setAttribute(
                'transform',
                'translate(' + pt.x.toFixed(2) + ',' + pt.y.toFixed(2) + ') rotate(' + angle.toFixed(2) + ') scale(' + tip.scale.toFixed(4) + ') translate(' + (-tip.refX).toFixed(2) + ',' + (-tip.refY).toFixed(2) + ')'
              );
              if (el.style && el.style.opacity !== '') tip.node.style.opacity = el.style.opacity;
              if (tip.node.style.display !== '') tip.node.style.display = '';
            }
          }
        }
      }
      if (el.__alvHasMarkerStart) {
        if (drawnLen <= 1.5) {
          if (el.style.markerStart !== 'none') el.style.markerStart = 'none';
        } else {
          var targetStart = el.__alvOrigStyleMarkerStart || '';
          if (el.style.markerStart !== targetStart) el.style.markerStart = targetStart;
        }
      }
    } catch (_) {}
  }
  function sweepTrackedMarkers() {
    for (var i = 0; i < trackedMarkerEls.length; i++) {
      syncSvgMarkers(trackedMarkerEls[i]);
    }
  }
  function sanitizeTweenVars(target, v, fnName) {
    if (!v || typeof v !== 'object') return v;
    var copy = Object.assign({}, v);
    if (copy.repeat === -1 || copy.repeat > 6) copy.repeat = 3;
    // Heal rare multilingual LLM key typos like "延stagger" -> "stagger"
    Object.keys(copy).forEach(function(k) {
      if (/[^\\x00-\\x7F]/.test(k)) {
        var cleanKey = k.replace(/[^\\x00-\\x7F]+/g, '');
        if (cleanKey && copy[cleanKey] === undefined) copy[cleanKey] = copy[k];
        delete copy[k];
      }
    });
    // Strip unsupported paid GSAP plugin properties, SVG className getter crashes & known typos cleanly
    if (copy.drawSVG !== undefined) delete copy.drawSVG;
    if (copy.morphSVG !== undefined) delete copy.morphSVG;
    if (copy.className !== undefined) delete copy.className;
    if (copy.yinter !== undefined) delete copy.yinter;

    // Polyfill GSAP MotionPathPlugin (prevents orphan dots frozen at (0,0) and animates sparks cleanly along SVG paths!)
    if (copy.motionPath !== undefined) {
      var mpRaw = typeof copy.motionPath === 'object' && copy.motionPath !== null ? copy.motionPath.path : copy.motionPath;
      delete copy.motionPath;
      var pathInfo = null;
      if (typeof mpRaw === 'string') {
        try { pathInfo = document.querySelector(mpRaw) || document.getElementById(mpRaw.replace(/^#/, '')); } catch (_) {}
      } else if (Array.isArray(mpRaw) && mpRaw.length >= 2) {
        pathInfo = mpRaw;
      }
      try {
        var mpEls = window.gsap.utils.toArray(target);
        if (pathInfo) {
          mpEls.forEach(function(el) {
            if (!el) return;
            el.__motionPathInfo = pathInfo;
            moveElAlongPath(el, pathInfo, 0);
          });
          if (fnName !== 'set') {
            var prevMpUpdate = copy.onUpdate;
            copy.onUpdate = function() {
              var ratio = typeof this.ratio === 'number' ? this.ratio : (typeof this.progress === 'function' ? this.progress() : 0);
              mpEls.forEach(function(el) { moveElAlongPath(el, pathInfo, ratio); });
              if (typeof prevMpUpdate === 'function') prevMpUpdate.apply(this, arguments);
            };
          }
        } else {
          // No valid path found: hide orphan particle so it never sits at (0,0)
          copy.opacity = 0;
        }
      } catch (_) {}
    }
    // Polyfill gsap.set(el, { style: "offset-distance: 50%" }) paired with motionPath!
    if (typeof copy.style === 'string') {
      var odMatch = copy.style.match(/offset-distance\\s*:\\s*([\\d.]+)%/i);
      delete copy.style;
      if (odMatch) {
        var odPct = parseFloat(odMatch[1]) / 100;
        try {
          window.gsap.utils.toArray(target).forEach(function(el) {
            if (el && el.__motionPathInfo) moveElAlongPath(el, el.__motionPathInfo, odPct);
          });
        } catch (_) {}
      }
    }
    // Polyfill GSAP TextPlugin ({ text: "..." }) natively with reversible scrub support!
    if (copy.text !== undefined) {
      var targetTxt = typeof copy.text === 'object' && copy.text !== null && 'value' in copy.text
        ? String(copy.text.value)
        : String(copy.text);
      delete copy.text;
      var prevOnStart = copy.onStart;
      var prevOnRev = copy.onReverseComplete;
      copy.onStart = function() {
        try {
          var tEls = window.gsap.utils.toArray(target);
          tEls.forEach(function(el) {
            if (!el) return;
            if (el.__gsapOrigText === undefined) el.__gsapOrigText = el.textContent;
            el.textContent = targetTxt;
          });
        } catch (_) {}
        if (typeof prevOnStart === 'function') prevOnStart.apply(this, arguments);
      };
      copy.onReverseComplete = function() {
        try {
          var tEls = window.gsap.utils.toArray(target);
          tEls.forEach(function(el) {
            if (el && el.__gsapOrigText !== undefined) el.textContent = el.__gsapOrigText;
          });
        } catch (_) {}
        if (typeof prevOnRev === 'function') prevOnRev.apply(this, arguments);
      };
    }
    // If animating SVG <rect> with height/width/y/x directly, map them to SVG attr so bars grow UPWARD inside chart instead of translateY downward!
    try {
      var els = window.gsap.utils && typeof window.gsap.utils.toArray === 'function'
        ? window.gsap.utils.toArray(target)
        : [];
      var hasSvg = els.length > 0 && els.some(function(el) { return Boolean(el && el.ownerSVGElement); });
      if (hasSvg) {
        // Fix premature stub lines & prematurely visible dashed arrows:
        // 1) Solid lines with under-guessed strokeDashoffset (e.g. 100 for 135px path) -> upgrade to true getTotalLength()+6
        // 2) Dashed lines (stroke-dasharray="6,6") cannot be hidden by strokeDashoffset -> auto-add opacity:0 in fromVars!
        if (copy.strokeDashoffset !== undefined && Number(copy.strokeDashoffset) > 0) {
          var maxPathLen = 0;
          var solidEls = [];
          var dashedEls = [];
          els.forEach(function(el) {
            if (!el) return;
            var existingDash = (el.getAttribute && el.getAttribute('stroke-dasharray')) || '';
            var trimmedDash = existingDash.trim();
            if (/[\\s,]/.test(trimmedDash)) {
              dashedEls.push(el);
            } else {
              solidEls.push(el);
            }
            if (typeof el.getTotalLength === 'function') {
              try {
                var ownLen = Math.ceil(el.getTotalLength()) + 1;
                if (!/[\\s,]/.test(trimmedDash)) {
                  el.__alvOwnDashLen = ownLen;
                }
                if (ownLen > maxPathLen) maxPathLen = ownLen;
              } catch (_) {}
            }
          });
          if (dashedEls.length > 0 && solidEls.length === 0) {
            // Pure repeating-dash batch: hide with opacity:0 until drawn
            if (copy.opacity === undefined) copy.opacity = 0;
          } else {
            // Solid-only OR mixed solid+dashed batch (e.g. beat_7 flowchart, beat_2 dual arrows, beat_6 CBDC):
            // NEVER set el.style.opacity = '0' before a GSAP from tween (otherwise GSAP reads 0 as the target end opacity,
            // leaving dashed arrows permanently invisible at progress=1!). Only pre-hide on set/fromToFrom.
            if (fnName === 'set' || fnName === 'fromToFrom') {
              dashedEls.forEach(function(el) {
                try {
                  el.style.opacity = '0';
                  el.setAttribute('data-shim-hid-dash', '1');
                } catch (_) {}
              });
            }
            if (maxPathLen > 0) {
              var fallbackOffset = Math.max(maxPathLen, Number(copy.strokeDashoffset) || 0);
              solidEls.forEach(function(el) {
                if (!el || typeof el.getAttribute !== 'function') return;
                var ownDa = el.__alvOwnDashLen || fallbackOffset;
                el.setAttribute('stroke-dasharray', String(ownDa));
                if (el.style && el.style.strokeDasharray) {
                  el.style.strokeDasharray = String(ownDa);
                }
              });
              copy.strokeDashoffset = function(_idx, targetEl) {
                return (targetEl && targetEl.__alvOwnDashLen) ? targetEl.__alvOwnDashLen : fallbackOffset;
              };
              if (copy.strokeDasharray !== undefined && !/[\\s,]/.test(String(copy.strokeDasharray).trim())) {
                copy.strokeDasharray = function(_idx, targetEl) {
                  return (targetEl && targetEl.__alvOwnDashLen) ? targetEl.__alvOwnDashLen : fallbackOffset;
                };
              }
              // Immediately suppress marker-end/marker-start while each line is retracted (drawnLen = 0)
              solidEls.forEach(function(el) {
                if (initSvgMarkerSync(el)) syncSvgMarkers(el, el.__alvOwnDashLen || fallbackOffset);
              });
            }
          }
        }
        // Whenever animating ANY SVG path to fully drawn (strokeDashoffset === 0), always ensure opacity reaches 1
        // so neither dashed-shim lines nor LLM gsap.set('path', { opacity: 0 }) ever strand flowchart arrows invisible!
        if (copy.strokeDashoffset !== undefined && typeof copy.strokeDashoffset !== 'function' && Number(copy.strokeDashoffset) === 0 && copy.opacity === undefined) {
          copy.opacity = 1;
        }
        // Keep marker-end / marker-start synchronized with actual drawn stroke length across forward play, reverse, and scrubbing!
        var touchesDashOffset = copy.strokeDashoffset !== undefined
          || (copy.attr && (copy.attr['stroke-dashoffset'] !== undefined || copy.attr.strokeDashoffset !== undefined));
        if (touchesDashOffset) {
          var markerEls = [];
          els.forEach(function(el) {
            if (initSvgMarkerSync(el)) markerEls.push(el);
          });
          if (markerEls.length > 0) {
            if (fnName === 'set' || fnName === 'fromToFrom') {
              markerEls.forEach(function(mEl) {
                var explicitOff = typeof copy.strokeDashoffset === 'function'
                  ? mEl.__alvOwnDashLen
                  : (copy.strokeDashoffset !== undefined ? Number(copy.strokeDashoffset) : undefined);
                syncSvgMarkers(mEl, Number.isFinite(explicitOff) ? explicitOff : undefined);
              });
            } else {
              // Immediately sync initial state (catches HTML attribute stroke-dashoffset without prior gsap.set)
              markerEls.forEach(function(mEl) { syncSvgMarkers(mEl); });
              var syncBatch = function() {
                for (var mi = 0; mi < markerEls.length; mi++) syncSvgMarkers(markerEls[mi]);
              };
              ['onStart', 'onUpdate', 'onComplete', 'onReverseComplete'].forEach(function(cbName) {
                var prevCb = copy[cbName];
                copy[cbName] = function() {
                  syncBatch();
                  if (typeof prevCb === 'function') prevCb.apply(this, arguments);
                };
              });
            }
          }
        }
        // Fix infamous GSAP+SVG bug: LLM writes pixel coords like transformOrigin:"250px 260px" thinking of svgOrigin.
        // - For ROTATION (gauge needles, clock hands, compass pointers): convert to true svgOrigin "250 260" and
        //   normalize any raw SVG transform="rotate(A, cx, cy)" attribute into clean GSAP state so the pivot NEVER flies away!
        // - For pure SCALE without rotation: normalize to element center "50% 50%"!
        if (typeof copy.transformOrigin === 'string') {
          var toStr = copy.transformOrigin.trim();
          var pxPair = toStr.match(/^(-?\\d+(?:\\.\\d+)?)\\s*(?:px)?\\s+(-?\\d+(?:\\.\\d+)?)\\s*(?:px)?$/i);
          var hasLargePx = /\\d+(?:\\.\\d+)?\\s*px/i.test(toStr) || Boolean(pxPair);
          if (hasLargePx) {
            if (pxPair && copy.rotation !== undefined) {
              var ox = pxPair[1];
              var oy = pxPair[2];
              copy.svgOrigin = ox + ' ' + oy;
              delete copy.transformOrigin;
              els.forEach(function(el) {
                try {
                  if (!el || !el.ownerSVGElement || el.__alvSvgRotFixed) return;
                  var rawTf = (el.getAttribute('transform') || '').trim();
                  var rotM = rawTf.match(/^rotate\\(\\s*(-?[\\d.]+)(?:[\\s,]+(-?[\\d.]+)[\\s,]+(-?[\\d.]+))?\\s*\\)$/i);
                  if (rotM) {
                    el.__alvSvgRotFixed = true;
                    el.removeAttribute('transform');
                    var initAngle = parseFloat(rotM[1]) || 0;
                    var initOrigin = (rotM[2] !== undefined && rotM[3] !== undefined) ? (rotM[2] + ' ' + rotM[3]) : copy.svgOrigin;
                    if (rawGsapSet) rawGsapSet(el, { rotation: initAngle, svgOrigin: initOrigin });
                  }
                } catch (_) {}
              });
            } else {
              copy.transformOrigin = '50% 50%';
            }
          }
        }
        // Also normalize raw SVG transform="rotate(A, cx, cy)" when author explicitly used svgOrigin + rotation
        if (copy.svgOrigin && copy.rotation !== undefined) {
          els.forEach(function(el) {
            try {
              if (!el || !el.ownerSVGElement || el.__alvSvgRotFixed) return;
              var rawTf = (el.getAttribute('transform') || '').trim();
              var rotM = rawTf.match(/^rotate\\(\\s*(-?[\\d.]+)(?:[\\s,]+(-?[\\d.]+)[\\s,]+(-?[\\d.]+))?\\s*\\)$/i);
              if (rotM) {
                el.__alvSvgRotFixed = true;
                el.removeAttribute('transform');
                var initAngle = parseFloat(rotM[1]) || 0;
                var initOrigin = (rotM[2] !== undefined && rotM[3] !== undefined) ? (rotM[2] + ' ' + rotM[3]) : copy.svgOrigin;
                if (rawGsapSet) rawGsapSet(el, { rotation: initAngle, svgOrigin: initOrigin });
              }
            } catch (_) {}
          });
        }
        // Also ensure scale/rotation on SVG elements ALWAYS anchors cleanly when neither transformOrigin nor svgOrigin is provided
        if ((copy.scale !== undefined || copy.scaleX !== undefined || copy.scaleY !== undefined || copy.rotation !== undefined) && !copy.transformOrigin && !copy.svgOrigin) {
          copy.transformOrigin = '50% 50%';
        }
      }
      var allSvgGeom = els.length > 0 && els.every(function(el) {
        var tn = el && el.ownerSVGElement ? String(el.tagName || '').toLowerCase() : '';
        return tn === 'rect' || tn === 'line' || tn === 'circle' || tn === 'ellipse';
      });
      if (allSvgGeom) {
        var svgAttrKeys = ['x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry'];
        var needsGeomAttr = svgAttrKeys.some(function(k) { return typeof copy[k] === 'number'; });
        var allRects = els.every(function(el) { return String(el.tagName || '').toLowerCase() === 'rect'; });
        if (needsGeomAttr || (allRects && (copy.height !== undefined || copy.width !== undefined))) {
          var nextAttr = Object.assign({}, copy.attr || {});
          svgAttrKeys.forEach(function(k) {
            if (typeof copy[k] === 'number') { nextAttr[k] = copy[k]; delete copy[k]; }
          });
          if (allRects && (copy.height !== undefined || copy.width !== undefined)) {
            if (typeof copy.height === 'number') { nextAttr.height = copy.height; delete copy.height; }
            if (typeof copy.width === 'number') { nextAttr.width = copy.width; delete copy.width; }
            if (typeof copy.y === 'number') { nextAttr.y = copy.y; delete copy.y; }
            if (typeof copy.x === 'number') { nextAttr.x = copy.x; delete copy.x; }
          }
          copy.attr = nextAttr;
        }
      }
    } catch (e) {}
    return copy;
  }
  function hasTransformProps(v) {
    if (!v || typeof v !== 'object') return false;
    return v.x !== undefined || v.y !== undefined || v.scale !== undefined || v.scaleX !== undefined || v.scaleY !== undefined || v.rotation !== undefined;
  }
  // Only hoist static translate(tx,ty) onto a wrapper when tween uses relative deltas (not large absolute SVG coords that already include tx/ty!)
  function usesLargeAbsoluteCoord(v) {
    if (!v || typeof v !== 'object') return false;
    var ax = typeof v.x === 'number' ? Math.abs(v.x) : 0;
    var ay = typeof v.y === 'number' ? Math.abs(v.y) : 0;
    return ax > 120 || ay > 120;
  }
  function anchorSvgTargets(target, vars1, vars2) {
    if (!hasTransformProps(vars1) && !hasTransformProps(vars2)) return;
    if (usesLargeAbsoluteCoord(vars1) || usesLargeAbsoluteCoord(vars2)) return;
    try {
      var els = window.gsap.utils && typeof window.gsap.utils.toArray === 'function'
        ? window.gsap.utils.toArray(target)
        : [];
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (!el || !el.ownerSVGElement || !el.parentNode) continue;
        if (el.getAttribute('data-gsap-anchored') === '1') continue;
        var tf = (el.getAttribute('transform') || '').trim();
        if (!tf || !/^translate\\s*\\(/i.test(tf)) continue;
        if ((el.getAttribute('data-static-svg-anchor') || '').trim() !== tf) continue;
        var wrapper = document.createElementNS(SVG_NS, 'g');
        wrapper.setAttribute('transform', tf);
        wrapper.setAttribute('data-gsap-anchor-wrap', '1');
        el.parentNode.insertBefore(wrapper, el);
        wrapper.appendChild(el);
        el.removeAttribute('transform');
        el.setAttribute('data-gsap-anchored', '1');
      }
    } catch (e) {}
  }
  function sanitizeFromTo(args) {
    args[1] = sanitizeTweenVars(args[0], args[1], 'fromToFrom');
    // A default centre on the destination must not override the start pivot.
    var start = args[1], end = args[2];
    if (start && end && !end.svgOrigin && !end.transformOrigin && (start.svgOrigin || start.transformOrigin)) {
      end = Object.assign({}, end, start.svgOrigin ? {svgOrigin:start.svgOrigin} : {transformOrigin:start.transformOrigin});
    }
    args[2] = sanitizeTweenVars(args[0], end, 'fromTo');
    anchorSvgTargets(args[0], args[1], args[2]);
  }
  ['set', 'to', 'from', 'fromTo'].forEach(function(fnName) {
    if (typeof window.gsap[fnName] !== 'function') return;
    var orig = window.gsap[fnName].bind(window.gsap);
    window.gsap[fnName] = function() {
      var args = Array.prototype.slice.call(arguments);
      if (fnName === 'fromTo') {
        sanitizeFromTo(args);
      } else {
        args[1] = sanitizeTweenVars(args[0], args[1], fnName);
        anchorSvgTargets(args[0], args[1], null);
      }
      return orig.apply(window.gsap, args);
    };
  });
  var origTl = window.gsap.timeline.bind(window.gsap);
  window.gsap.timeline = function(vars) {
    var tl = origTl(vars);
    ['set', 'to', 'from', 'fromTo'].forEach(function(fnName) {
      if (typeof tl[fnName] !== 'function') return;
      var origFn = tl[fnName].bind(tl);
      tl[fnName] = function() {
        var args = Array.prototype.slice.call(arguments);
        if (fnName === 'fromTo') {
          sanitizeFromTo(args);
        } else {
          args[1] = sanitizeTweenVars(args[0], args[1], fnName);
          anchorSvgTargets(args[0], args[1], null);
        }
        return origFn.apply(tl, args);
      };
    });
    // Guarantee marker-end draw-sync stays exact even when scrubbing with suppressEvents=true
    ['progress', 'time', 'seek', 'totalProgress'].forEach(function(seekFn) {
      if (typeof tl[seekFn] !== 'function') return;
      var origTlMethod = tl[seekFn].bind(tl);
      tl[seekFn] = function() {
        var res = origTlMethod.apply(tl, arguments);
        if (arguments.length > 0 && trackedMarkerEls.length > 0) sweepTrackedMarkers();
        return res;
      };
    });
    // GSAP 3 Timeline safety polyfill: prevent TypeError crashes if legacy scenes call jQuery/GSAP2-style
    // addClass / removeClass / toggleClass / addClassOpacity on a timeline!
    if (typeof tl['addClass'] !== 'function') {
      tl['addClass'] = function(target, cls, position) {
        var clsList = String(cls || 'active').trim().split(/\\s+/).filter(Boolean);
        return tl.to({}, {
          duration: 0.01,
          onStart: function() {
            window.gsap.utils.toArray(target).forEach(function(el) {
              if (el && el.classList) clsList.forEach(function(c) { el.classList.add(c); });
            });
          },
          onReverseComplete: function() {
            window.gsap.utils.toArray(target).forEach(function(el) {
              if (el && el.classList) clsList.forEach(function(c) { el.classList.remove(c); });
            });
          }
        }, position);
      };
    }
    if (typeof tl['removeClass'] !== 'function') {
      tl['removeClass'] = function(target, cls, position) {
        var clsList = String(cls || 'active').trim().split(/\\s+/).filter(Boolean);
        return tl.to({}, {
          duration: 0.01,
          onStart: function() {
            window.gsap.utils.toArray(target).forEach(function(el) {
              if (el && el.classList) clsList.forEach(function(c) { el.classList.remove(c); });
            });
          },
          onReverseComplete: function() {
            window.gsap.utils.toArray(target).forEach(function(el) {
              if (el && el.classList) clsList.forEach(function(c) { el.classList.add(c); });
            });
          }
        }, position);
      };
    }
    if (typeof tl['toggleClass'] !== 'function') {
      tl['toggleClass'] = function(target, cls, position) {
        return tl['addClass'](target, cls, position);
      };
    }
    if (typeof tl['addClassOpacity'] !== 'function') {
      tl['addClassOpacity'] = function(target, durOrPos) {
        var dur = typeof durOrPos === 'number' && durOrPos > 0 ? durOrPos : 0.3;
        return tl.to(target, {
          opacity: 1,
          duration: dur,
          onStart: function() {
            window.gsap.utils.toArray(target).forEach(function(el) {
              if (el && el.classList) el.classList.add('active');
            });
          },
          onReverseComplete: function() {
            window.gsap.utils.toArray(target).forEach(function(el) {
              if (el && el.classList) el.classList.remove('active');
            });
          }
        });
      };
    }
    return tl;
  };
  // Pre-timeline DOM sweep: auto-sync any single-number stroke-dasharray/stroke-dashoffset < getTotalLength()
  // (or dashoffset > dasharray) so legacy or AI-generated paths NEVER expose a floating stub before drawing begins!
  function syncShortSvgDashArrays() {
    try {
      var els = document.querySelectorAll('svg path[stroke-dasharray], svg line[stroke-dasharray], svg polyline[stroke-dasharray]');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.__alvOwnDashLen) continue;
        var da = (el.getAttribute('stroke-dasharray') || '').trim();
        var dof = (el.getAttribute('stroke-dashoffset') || '').trim();
        if (!da || /[\\s,]/.test(da)) continue;
        var numDa = parseFloat(da);
        var numDof = parseFloat(dof);
        if (!Number.isFinite(numDa) || typeof el.getTotalLength !== 'function') continue;
        var realLen = Math.ceil(el.getTotalLength() + 6);
        var safeLen = Math.max(realLen, numDa, Number.isFinite(numDof) ? numDof : 0);
        if (safeLen > numDa) {
          el.setAttribute('stroke-dasharray', String(safeLen));
        }
        if (Number.isFinite(numDof) && numDof > 0 && safeLen > numDof) {
          el.setAttribute('stroke-dashoffset', String(safeLen));
        }
      }
    } catch (_) {}
  }
  // Universal Orphan-Arrow Guard: hides static connector arrows (<path>/<line> with marker-end)
  // whenever an adjacent SVG node box (<g> containing shape + text) is still hidden (opacity < 0.2),
  // preventing arrows from pointing into empty space before their source/target boxes appear!
  function isSvgNodeClippedHidden(node, stopAt) {
    var cur = node;
    while (cur && cur !== stopAt && cur.nodeType === 1) {
      var cs = window.getComputedStyle ? window.getComputedStyle(cur) : null;
      if (cs && cs.clipPath && cs.clipPath !== 'none') {
        var cp = String(cs.clipPath);
        // Any inset with a side still >= 12% clipped OR circle reveal < 65% means box is still mid-wipe
        var insetM = cp.match(/inset\\(([^)]+)\\)/i);
        if (insetM) {
          var nums = insetM[1].match(/[\\d.]+/g) || [];
          for (var k = 0; k < nums.length; k++) {
            if (parseFloat(nums[k]) >= 12) return true;
          }
        }
        var circM = cp.match(/circle\\(([\\d.]+)%/i);
        if (circM && parseFloat(circM[1]) < 62) return true;
      }
      cur = cur.parentNode;
    }
    return false;
  }
  function getEffectiveSvgOpacity(node, stopAt) {
    var op = 1;
    var cur = node;
    while (cur && cur !== stopAt && cur.nodeType === 1) {
      var cs = window.getComputedStyle ? window.getComputedStyle(cur) : null;
      if (cs) {
        if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
        var v = parseFloat(cs.opacity);
        if (Number.isFinite(v)) op *= v;
      }
      cur = cur.parentNode;
    }
    return op;
  }
  function pointToRectDist(px, py, r) {
    var dx = px < r.left ? r.left - px : (px > r.right ? px - r.right : 0);
    var dy = py < r.top ? r.top - py : (py > r.bottom ? py - r.bottom : 0);
    return Math.hypot(dx, dy);
  }
  function syncOrphanSvgConnectors() {
    try {
      if (document.body && document.body.hasAttribute('data-dsl-skin')) return;
      var svgs = document.querySelectorAll('svg');
      for (var s = 0; s < svgs.length; s++) {
        var svg = svgs[s];
        var svgRect = svg.getBoundingClientRect();
        if (!svgRect || svgRect.width < 40 || svgRect.height < 40) continue;
        var svgArea = svgRect.width * svgRect.height;
        var groups = svg.querySelectorAll('g');
        var nodeBoxes = [];
        for (var gi = 0; gi < groups.length; gi++) {
          var g = groups[gi];
          if (g.closest && g.closest('defs')) continue;
          if (!g.querySelector('text')) continue;
          if (!g.querySelector('rect, circle, ellipse, polygon')) continue;
          var gr = g.getBoundingClientRect();
          if (!gr || gr.width < 18 || gr.height < 14) continue;
          if (gr.width * gr.height > svgArea * 0.55) continue;
          // Prefer leaf-level node boxes (skip outer wrapper <g> containing multiple child node boxes)
          if (g.querySelector('g rect') && g.querySelectorAll('g').length >= 2) continue;
          nodeBoxes.push({
            el: g,
            rect: gr,
            opacity: getEffectiveSvgOpacity(g, svg),
            clipped: isSvgNodeClippedHidden(g, svg),
          });
        }
        if (nodeBoxes.length < 2) continue;
        var tol = Math.max(24, Math.min(54, svgRect.width * 0.095));
        var connectors = svg.querySelectorAll('path[marker-end], line[marker-end], polyline[marker-end], path[id*="path"], path[id*="arrow"], path[id*="conn"], path[id*="edge"]');
        for (var ci = 0; ci < connectors.length; ci++) {
          var conn = connectors[ci];
          if (conn.closest && conn.closest('defs, marker')) continue;
          if (typeof conn.getTotalLength !== 'function' || typeof conn.getPointAtLength !== 'function') continue;
          var cLen = conn.getTotalLength();
          if (!Number.isFinite(cLen) || cLen < 10) continue;
          var ctm = typeof conn.getScreenCTM === 'function' ? conn.getScreenCTM() : null;
          if (!ctm) continue;
          var sp = conn.getPointAtLength(0);
          var ep = conn.getPointAtLength(cLen);
          var sx = sp.x * ctm.a + sp.y * ctm.c + ctm.e;
          var sy = sp.x * ctm.b + sp.y * ctm.d + ctm.f;
          var ex = ep.x * ctm.a + ep.y * ctm.c + ctm.e;
          var ey = ep.x * ctm.b + ep.y * ctm.d + ctm.f;
          var startNode = null, startDist = tol;
          var endNode = null, endDist = tol;
          for (var ni = 0; ni < nodeBoxes.length; ni++) {
            var nb = nodeBoxes[ni];
            var ds = pointToRectDist(sx, sy, nb.rect);
            if (ds < startDist) { startDist = ds; startNode = nb; }
            var de = pointToRectDist(ex, ey, nb.rect);
            if (de < endDist) { endDist = de; endNode = nb; }
          }
          if (!startNode && !endNode) continue;
          // Causal draw-on arrows (animated via strokeDashoffset) MUST be visible as soon as their SOURCE box appears
          // so the shaft + riding arrowhead smoothly glide out from source toward target before target fades in!
          // Only static (non-draw-on) arrows need both endpoints visible to prevent orphan floating connectors.
          var isCausalDrawArrow = Boolean(conn.__alvHasAnyMarker || conn.__alvOwnDashLen);
          var startHidden = Boolean(startNode && (startNode.opacity < 0.25 || startNode.clipped));
          var endHidden = Boolean(endNode && (endNode.opacity < 0.25 || endNode.clipped));
          var hiddenEndpoint = isCausalDrawArrow
            ? (startNode ? startHidden : endHidden)
            : (startHidden || endHidden);
          conn.style.visibility = hiddenEndpoint ? 'hidden' : '';
          if (conn.__alvTipMarker && conn.__alvTipMarker.node) {
            conn.__alvTipMarker.node.style.visibility = hiddenEndpoint ? 'hidden' : '';
          }
          if (conn.__alvPacketOrb && hiddenEndpoint) {
            conn.__alvPacketOrb.setAttribute('opacity', '0');
          }
        }
      }
    } catch (_) {}
  }
  function attachOrphanConnectorSeekHook() {
    if (typeof window.__seek === 'function' && !window.__seek.__orphanConnWrapped) {
      var prevSeek = window.__seek;
      var wrappedSeek = function(p) {
        prevSeek(p);
        syncOrphanSvgConnectors();
      };
      wrappedSeek.__orphanConnWrapped = true;
      window.__seek = wrappedSeek;
      syncOrphanSvgConnectors();
      return true;
    }
    return false;
  }
  window.addEventListener('message', function(e) {
    if (e && e.data && e.data.type === 'seek') {
      requestAnimationFrame(syncOrphanSvgConnectors);
    }
  });
  var orphanPoll = setInterval(function() {
    if (attachOrphanConnectorSeekHook()) clearInterval(orphanPoll);
  }, 25);
  setTimeout(function() { clearInterval(orphanPoll); syncOrphanSvgConnectors(); }, 3000);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      normalizeAllSvgArrowheads();
      syncShortSvgDashArrays();
      setTimeout(function() { normalizeAllSvgArrowheads(); syncOrphanSvgConnectors(); }, 40);
    });
  } else {
    normalizeAllSvgArrowheads();
    syncShortSvgDashArrays();
    setTimeout(function() { normalizeAllSvgArrowheads(); syncOrphanSvgConnectors(); }, 40);
  }
  window.addEventListener('load', function() { normalizeAllSvgArrowheads(); });
})();</script>`;
    const gsapTag = `<script src="${opts.gsapUrl}"></script>${gsapShim}`;
    safeHtml = /<head[^>]*>/i.test(safeHtml)
      ? safeHtml.replace(/<head([^>]*)>/i, `<head$1>${gsapTag}`)
      : `${gsapTag}${safeHtml}`;
  }

  const theme = resolveEffectiveVideoTheme(themeId, opts?.brandPaletteId, opts?.artStyleId);
  const hasCustomPalette = Boolean(opts?.brandPaletteId && opts.brandPaletteId !== 'style-default');
  const effAccent = theme.accent;
  const effAccent2 = theme.secondaryAccent;

  // Universal WCAG 2.1 Contrast Guard + Dark/Light Surface Harmonizer (prevents white-on-white / dark-on-dark forever!)
  const contrastGuardScript = `
<script id="studio-contrast-guard">
(function(){
  var IS_DARK = ${theme.isDark ? 'true' : 'false'};
  var THEME_BG = ${JSON.stringify(theme.bgMid)};
  function parseRgb(str) {
    if (!str || str === 'none' || str === 'transparent') return null;
    str = String(str).trim().toLowerCase();
    var m = str.match(/^rgba?\\((\\d+\\.?\\d*)[,\\s]+(\\d+\\.?\\d*)[,\\s]+(\\d+\\.?\\d*)(?:[,\\s/]+(\\d*\\.?\\d*))?\\)/);
    if (m) {
      var a = m[4] === undefined ? 1 : parseFloat(m[4]);
      return a < 0.06 ? null : [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), a];
    }
    var h = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
    if (h) {
      var hex = h[1];
      if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
      return [parseInt(hex.slice(0,2),16), parseInt(hex.slice(2,4),16), parseInt(hex.slice(4,6),16), 1];
    }
    return null;
  }
  function toCssRgb(rgb) {
    return 'rgb(' + Math.max(0, Math.min(255, Math.round(rgb[0]))) + ', ' + Math.max(0, Math.min(255, Math.round(rgb[1]))) + ', ' + Math.max(0, Math.min(255, Math.round(rgb[2]))) + ')';
  }
  function blendOver(fg, bg) {
    var a = fg[3] === undefined ? 1 : fg[3];
    if (a >= 0.99) return [fg[0], fg[1], fg[2], 1];
    return [
      fg[0]*a + bg[0]*(1-a),
      fg[1]*a + bg[1]*(1-a),
      fg[2]*a + bg[2]*(1-a),
      1
    ];
  }
  function lum(rgb) {
    var v = [rgb[0]/255, rgb[1]/255, rgb[2]/255].map(function(c){
      return c <= 0.04045 ? c/12.92 : Math.pow((c+0.055)/1.055, 2.4);
    });
    return 0.2126*v[0] + 0.7152*v[1] + 0.0722*v[2];
  }
  function ratio(l1, l2) {
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  var BASE_BG_RGB = parseRgb(THEME_BG) || (IS_DARK ? [15, 23, 42, 1] : [245, 240, 230, 1]);
  function refreshRootBgState() {
    try {
      var base = parseRgb(THEME_BG) || (IS_DARK ? [15, 23, 42, 1] : [245, 240, 230, 1]);
      var htmlBg = document.documentElement ? parseRgb(getComputedStyle(document.documentElement).backgroundColor) : null;
      var bodyBg = document.body ? parseRgb(getComputedStyle(document.body).backgroundColor) : null;
      if (htmlBg) base = blendOver(htmlBg, base);
      if (bodyBg) base = blendOver(bodyBg, base);
      else if (document.body) {
        var bi = getComputedStyle(document.body).backgroundImage || '';
        var gm = bi.match(/rgba?\\([^)]+\\)/g);
        if (gm && gm.length) {
          var lastC = parseRgb(gm[gm.length - 1]);
          if (lastC && lastC[3] >= 0.75) base = blendOver(lastC, base);
        }
      }
      BASE_BG_RGB = base;
      IS_DARK = lum(BASE_BG_RGB) < 0.42;
    } catch (_) {}
  }
  function adjustInkHuePreserving(fgRgb, bgRgb, minCr, isSecondary) {
    var bgL = lum(bgRgb);
    var fgL = lum(fgRgb);
    if (ratio(fgL, bgL) >= minCr) return null;
    var r = fgRgb[0], g = fgRgb[1], b = fgRgb[2];
    var sat = Math.max(r, g, b) - Math.min(r, g, b);
    var target = minCr + 0.28;
    if (sat >= 24 && bgL >= 0.42) {
      for (var s1 = 1; s1 <= 22; s1++) {
        var k = 1 - (s1 / 22) * 0.88;
        var cand1 = [r * k, g * k, b * k, 1];
        if (ratio(lum(cand1), bgL) >= target) return toCssRgb(cand1);
      }
    }
    if (sat >= 24 && bgL < 0.28) {
      for (var s2 = 1; s2 <= 22; s2++) {
        var t = (s2 / 22) * 0.92;
        var cand2 = [r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t, 1];
        if (ratio(lum(cand2), bgL) >= target) return toCssRgb(cand2);
      }
    }
    var crWhite = ratio(0.97, bgL);
    var crDark = ratio(0.012, bgL);
    if (crDark >= crWhite) {
      return isSecondary && ratio(0.10, bgL) >= minCr ? '#334155' : '#0F172A';
    }
    return isSecondary && ratio(0.68, bgL) >= minCr ? '#CBD5E1' : '#F8FAFC';
  }
  function harmonizeDarkSurfaces() {
    if (!IS_DARK) return;
    // 1. Convert bright white/light HTML card wrappers, pills, badges & chips into dark slate surfaces
    var blocks = document.querySelectorAll('div, section, main, article, span, li, p, a, button, header, footer, label, td, th');
    for (var i = 0; i < blocks.length; i++) {
      var el = blocks[i];
      if (el === document.body || el === document.documentElement || el.closest('svg, .katex, [data-wcag-specimen="1"]')) continue;
      if (el.dataset && el.dataset.cgDarkDone) continue;
      var cs = getComputedStyle(el);
      var bg = parseRgb(cs.backgroundColor);
      var hasLightGrad = false;
      if ((!bg || lum(bg) <= 0.72) && cs.backgroundImage && cs.backgroundImage !== 'none') {
        var gMatches = cs.backgroundImage.match(/rgba?\\([^)]+\\)|#[0-9a-f]{3,6}/gi);
        if (gMatches) {
          for (var gi = 0; gi < gMatches.length; gi++) {
            var gp = parseRgb(gMatches[gi]);
            if (gp && gp[3] >= 0.38 && lum(gp) > 0.68) {
              hasLightGrad = true;
              break;
            }
          }
        }
      }
      if ((bg && lum(bg) > 0.72) || hasLightGrad) {
        var boxEl = el.getBoundingClientRect();
        if (boxEl.width < 18 && boxEl.height < 18) continue; // keep tiny white dots/bullets intact
        var r = bg ? bg[0] : 255, g = bg ? bg[1] : 255, b = bg ? bg[2] : 255;
        var sat = bg ? (Math.max(r, g, b) - Math.min(r, g, b)) : 0;
        var nextHtmlBg = 'rgba(15, 23, 42, 0.86)';
        var nextHtmlBorder = 'rgba(148,163,184,0.28)';
        if (sat >= 28) {
          if (r >= g && r >= b && g < r - 18) { nextHtmlBg = 'rgba(69, 26, 34, 0.92)'; nextHtmlBorder = 'rgba(248,113,113,0.45)'; }
          else if (g >= r && g >= b) { nextHtmlBg = 'rgba(16, 53, 42, 0.92)'; nextHtmlBorder = 'rgba(52,211,153,0.45)'; }
          else if (b >= r && b >= g) { nextHtmlBg = 'rgba(23, 46, 82, 0.92)'; nextHtmlBorder = 'rgba(56,189,248,0.45)'; }
          else { nextHtmlBg = 'rgba(61, 46, 16, 0.92)'; nextHtmlBorder = 'rgba(251,191,36,0.45)'; }
        } else if (boxEl.height <= 42 && boxEl.width <= 360) {
          nextHtmlBg = 'rgba(30, 41, 59, 0.92)';
        }
        el.style.setProperty('background', nextHtmlBg, 'important');
        el.style.setProperty('background-image', 'none', 'important');
        el.style.setProperty('border-color', nextHtmlBorder, 'important');
        if (el.dataset) el.dataset.cgDarkDone = '1';
      }
    }
    // 1.5. Convert light SVG linearGradient/radialGradient card stops to dark slate stops
    var grads = document.querySelectorAll('svg linearGradient, svg radialGradient');
    for (var gIdx = 0; gIdx < grads.length; gIdx++) {
      var grad = grads[gIdx];
      var stops = grad.querySelectorAll('stop');
      if (!stops.length) continue;
      var allLight = true;
      for (var sIdx = 0; sIdx < stops.length; sIdx++) {
        var sc = stops[sIdx].getAttribute('stop-color') || getComputedStyle(stops[sIdx]).stopColor;
        var sRgb = parseRgb(sc);
        if (!sRgb || lum(sRgb) <= 0.72) { allLight = false; break; }
      }
      if (allLight) {
        for (var sIdx2 = 0; sIdx2 < stops.length; sIdx2++) {
          stops[sIdx2].setAttribute('stop-color', sIdx2 === 0 ? '#1E293B' : '#0F172A');
          stops[sIdx2].style.stopColor = sIdx2 === 0 ? '#1E293B' : '#0F172A';
        }
      }
    }
    // 2. Convert light SVG card/cell fills authored for light mode into rich dark-mode surfaces
    var shapes = document.querySelectorAll('svg rect, svg polygon, svg circle, svg ellipse');
    for (var j = 0; j < shapes.length; j++) {
      var sh = shapes[j];
      if (sh.dataset && sh.dataset.cgDarkDone) continue;
      var rawFill = sh.getAttribute('fill') || getComputedStyle(sh).fill;
      if (!rawFill || rawFill.indexOf('url(') === 0 || rawFill === 'none') continue;
      var rgb = parseRgb(rawFill);
      if (!rgb) continue;
      var L = lum(rgb);
      if (L > 0.76) {
        var r = rgb[0], g = rgb[1], b = rgb[2];
        var sat = Math.max(r, g, b) - Math.min(r, g, b);
        var box = sh.getBoundingClientRect();
        var area = box.width * box.height;
        if (area < 180) continue; // keep tiny white dots/icons intact
        var nextFill = '#1E293B';
        var nextStroke = '#334155';
        if (sat >= 28) {
          if (r >= g && r >= b && g < r - 18) { nextFill = '#451A22'; nextStroke = '#F87171'; }
          else if (g >= r && g >= b) { nextFill = '#10352A'; nextStroke = '#34D399'; }
          else if (b >= r && b >= g) { nextFill = '#172E52'; nextStroke = '#38BDF8'; }
          else { nextFill = '#3D2E10'; nextStroke = '#FBBF24'; }
        } else {
          nextFill = area > 65000 ? '#111827' : '#1E293B';
          nextStroke = '#334155';
        }
        sh.style.fill = nextFill;
        var st = parseRgb(sh.getAttribute('stroke') || getComputedStyle(sh).stroke);
        if (!st || lum(st) > 0.65) sh.style.stroke = nextStroke;
        if (sh.dataset) sh.dataset.cgDarkDone = '1';
      }
    }
  }
  function harmonizeLightSurfaces() {
    if (IS_DARK) return;
    // 1. Convert murky dark-mode HTML cards & visual containers into crisp white light-mode cards
    var cardNodes = document.querySelectorAll('.h5-card, .h5-panel, .tb-bridge, .h5-svg-box, .h5-card-visual, .st-panel, .card, .panel, .box, .vocab-card, .lang-bubble, .lang-tile, .t-account, [class*="card"]');
    for (var i = 0; i < cardNodes.length; i++) {
      var el = cardNodes[i];
      if (el.closest('[data-wcag-specimen="1"]')) continue;
      if (el.dataset && el.dataset.cgLightDone) continue;
      if (el.matches && el.matches('.h5-code, pre, code, .h5-badge, .h5-pill, .pill, .badge, button')) continue;
      var cs = getComputedStyle(el);
      var bg = parseRgb(cs.backgroundColor);
      var isDarkBg = bg && bg[3] > 0.08 && lum(bg) < 0.24;
      if (!isDarkBg && cs.backgroundImage && cs.backgroundImage !== 'none') {
        var gm = cs.backgroundImage.match(/rgba?\\([^)]+\\)/);
        var gRgb = gm ? parseRgb(gm[0]) : null;
        if (gRgb && gRgb[3] > 0.08 && lum(gRgb) < 0.24) isDarkBg = true;
      }
      if (!isDarkBg) continue;
      var rect = el.getBoundingClientRect();
      if (rect.width < 90 || rect.height < 38) continue;
      var isInnerSlot = (el.classList && el.classList.contains('h5-card-visual')) || Boolean(el.parentElement && el.parentElement.closest && el.parentElement.closest('[data-cg-light-done="1"]'));
      if (isInnerSlot) {
        el.style.setProperty('background', '#F1F5F9', 'important');
        el.style.setProperty('background-image', 'none', 'important');
        el.style.setProperty('border-color', 'rgba(15, 23, 42, 0.12)', 'important');
        el.style.setProperty('box-shadow', 'inset 0 1px 2px rgba(15, 23, 42, 0.04)', 'important');
      } else {
        el.style.setProperty('background', 'rgba(255, 255, 255, 0.96)', 'important');
        el.style.setProperty('background-image', 'none', 'important');
        el.style.setProperty('border-color', 'rgba(15, 23, 42, 0.13)', 'important');
        el.style.setProperty('box-shadow', '0 8px 24px rgba(15, 23, 42, 0.07)', 'important');
        el.style.setProperty('color', '#0F172A', 'important');
      }
      if (el.dataset) el.dataset.cgLightDone = '1';
    }
    // 2. Clean up dark-mode translucent icon boxes & small level pills inside lightened cards
    var subBoxes = document.querySelectorAll('[data-cg-light-done="1"] .h5-card-icon, [data-cg-light-done="1"] [class*="icon"], [data-cg-light-done="1"] [class*="badge"], [data-cg-light-done="1"] [class*="tag"], [data-cg-light-done="1"] [class*="level"]');
    for (var m = 0; m < subBoxes.length; m++) {
      var sb = subBoxes[m];
      if (sb.closest && sb.closest('svg')) continue;
      var sbCs = getComputedStyle(sb);
      var sbBg = parseRgb(sbCs.backgroundColor);
      if (sbBg && (sbBg[3] < 0.25 || (lum(sbBg) < 0.24 && (Math.max(sbBg[0], sbBg[1], sbBg[2]) - Math.min(sbBg[0], sbBg[1], sbBg[2])) < 40))) {
        sb.style.setProperty('background', 'rgba(15, 23, 42, 0.06)', 'important');
        sb.style.setProperty('border-color', 'rgba(15, 23, 42, 0.12)', 'important');
        sb.style.setProperty('color', '#334155', 'important');
      }
    }
    // 3. Convert dark neutral SVG backdrop/node boxes into clean light-mode surfaces (SVG text contrast auto-flips right after!)
    var shapes = document.querySelectorAll('svg rect, svg polygon');
    for (var j = 0; j < shapes.length; j++) {
      var sh = shapes[j];
      if (sh.dataset && sh.dataset.cgLightDone) continue;
      var rawFill = sh.getAttribute('fill') || getComputedStyle(sh).fill;
      if (!rawFill || rawFill.indexOf('url(') === 0 || rawFill === 'none') continue;
      var rgb = parseRgb(rawFill);
      if (!rgb || rgb[3] < 0.15) continue;
      var sat = Math.max(rgb[0], rgb[1], rgb[2]) - Math.min(rgb[0], rgb[1], rgb[2]);
      if (lum(rgb) < 0.18 && sat < 42) {
        var box = sh.getBoundingClientRect();
        var area = box.width * box.height;
        if (area < 1400) continue; // keep tiny icons/dots intact
        sh.style.fill = area > 45000 ? '#F8FAFC' : '#FFFFFF';
        var st = parseRgb(sh.getAttribute('stroke') || getComputedStyle(sh).stroke);
        if (!st || (lum(st) < 0.28 && (Math.max(st[0], st[1], st[2]) - Math.min(st[0], st[1], st[2])) < 35)) {
          sh.style.stroke = '#CBD5E1';
        }
        if (sh.dataset) sh.dataset.cgLightDone = '1';
      }
    }
  }
  function getHtmlBgRgb(el) {
    var layers = [];
    var cur = el;
    while (cur && cur.nodeType === 1) {
      if (cur === document.body || cur === document.documentElement) break;
      var curCs = getComputedStyle(cur);
      var bg = parseRgb(curCs.backgroundColor);
      if (!bg && curCs.backgroundImage && curCs.backgroundImage !== 'none') {
        var gm = curCs.backgroundImage.match(/rgba?\\([^)]+\\)/);
        if (gm) bg = parseRgb(gm[0]);
      }
      if (bg) {
        layers.push(bg);
        if (bg[3] >= 0.99) break;
      }
      cur = cur.parentElement;
    }
    var acc = BASE_BG_RGB;
    for (var i = layers.length - 1; i >= 0; i--) {
      acc = blendOver(layers[i], acc);
    }
    return acc;
  }
  function getHtmlBgLum(el) {
    return lum(getHtmlBgRgb(el));
  }
  function getEffectiveChainOpacity(el, stopAt) {
    var op = 1;
    var cur = el;
    while (cur && cur !== stopAt && cur.nodeType === 1) {
      var o = parseFloat(getComputedStyle(cur).opacity);
      if (Number.isFinite(o)) op *= o;
      cur = cur.parentElement;
    }
    return op;
  }
  function enforceSvgTextContrast() {
    var svgs = document.querySelectorAll('svg');
    for (var s = 0; s < svgs.length; s++) {
      var svg = svgs[s];
      var svgBgRgb = getHtmlBgRgb(svg);
      var shapeNodes = Array.prototype.slice.call(
        svg.querySelectorAll('rect, circle, ellipse, polygon, path')
      );
      var shapes = [];
      for (var i = 0; i < shapeNodes.length; i++) {
        var el = shapeNodes[i];
        if (el.closest && el.closest('defs, marker, clipPath, mask')) continue;
        var cs = getComputedStyle(el);
        var fillOpacity = parseFloat(cs.fillOpacity);
        var chainOp = getEffectiveChainOpacity(el, svg);
        if (!Number.isFinite(fillOpacity)) fillOpacity = 1;
        if (cs.display === 'none' || cs.visibility === 'hidden' || fillOpacity < 0.05) continue;
        var rawFillAttr = el.getAttribute('fill') || '';
        if (rawFillAttr === 'none' || cs.fill === 'none') continue;
        var fillStr = rawFillAttr.indexOf('url(') !== -1 ? rawFillAttr : (cs.fill || rawFillAttr);
        var fillRgb = parseRgb(fillStr);
        var layerRgba = null;
        // Include same-group backing rects even while group entrance opacity is 0 at t=0!
        var effOpForLayer = chainOp < 0.08 ? 1 : chainOp;
        if (fillRgb) {
          var effA = Math.min(1, fillRgb[3] * fillOpacity * effOpForLayer);
          if (effA >= 0.06) layerRgba = [fillRgb[0], fillRgb[1], fillRgb[2], effA];
        } else if (fillStr.indexOf('url(') !== -1 && fillStr.indexOf('#') !== -1) {
          var gid = fillStr.match(/#([^)"'\\s]+)/);
          var gEl = gid ? document.getElementById(gid[1]) : null;
          var firstStop = gEl ? gEl.querySelector('stop') : null;
          var stopRgb = firstStop ? parseRgb(firstStop.getAttribute('stop-color') || getComputedStyle(firstStop).stopColor) : null;
          if (stopRgb) {
            var rawStopOp = firstStop.getAttribute('stop-opacity');
            var stopOp = rawStopOp !== null ? parseFloat(rawStopOp) : parseFloat(getComputedStyle(firstStop).stopOpacity);
            if (!Number.isFinite(stopOp)) stopOp = 1;
            var gradA = Math.min(1, stopRgb[3] * stopOp * fillOpacity * effOpForLayer);
            if (gradA >= 0.06) layerRgba = [stopRgb[0], stopRgb[1], stopRgb[2], gradA];
          }
        }
        if (!layerRgba) continue;
        var rect = el.getBoundingClientRect();
        if (rect.width < 8 || rect.height < 8) continue;
        shapes.push({ el: el, rect: rect, rgba: layerRgba, chainOp: chainOp });
      }
      var texts = svg.querySelectorAll('text, tspan');
      // A color explicitly demonstrated by a matching hex caption is lesson data.
      // Limit implicit specimens to text in the same SVG group with that fill.
      var samples = new Map();
      if (/(?:tương phản|contrast|wcag)/i.test(svg.textContent || '') || /#[0-9a-f]{6}[^#]{0,80}[0-9][,.][0-9]+:1/i.test(svg.textContent || '')) {
        for (var ti = 0; ti < texts.length; ti++) {
          var specimen = texts[ti];
          var paint = (specimen.getAttribute('fill') || '').toLowerCase();
          if (!/^#[a-f0-9]{6}$/.test(paint) || !(specimen.textContent || '').toLowerCase().includes(paint)) continue;
          if (!samples.has(specimen.parentNode)) samples.set(specimen.parentNode, new Set());
          samples.get(specimen.parentNode).add(paint);
        }
      }
      for (var t = 0; t < texts.length; t++) {
        var tx = texts[t];
        if (tx.closest && tx.closest('defs, clipPath, mask, [data-wcag-specimen="1"]')) continue;
        // A cue that names the authored paint is evidence, not muted UI text.
        var authored = (tx.getAttribute('fill') || '').toLowerCase();
        if (/^#[0-9a-f]{6}$/.test(authored) && (tx.getAttribute('data-cue') || '').toLowerCase().includes(authored)) continue;
        var groupSamples = samples.get(tx.parentNode);
        if (groupSamples && groupSamples.has((tx.getAttribute('fill') || '').toLowerCase())) continue;
        var tcs = getComputedStyle(tx);
        if (tcs.display === 'none' || tcs.visibility === 'hidden') continue;
        var txOp = getEffectiveChainOpacity(tx, svg);
        // If text itself is still hidden at t=0 (waiting for GSAP reveal), defer until reveal checkpoint!
        if (txOp < 0.10) continue;
        var tRect = tx.getBoundingClientRect();
        if (tRect.width < 1 || tRect.height < 1) continue;
        if (tx.dataset && tx.dataset.cgOrigFill) {
          tx.style.setProperty('fill', tx.dataset.cgOrigFill);
          tcs = getComputedStyle(tx);
        }
        var cx = tRect.left + tRect.width / 2;
        var cy = tRect.top + tRect.height / 2;
        var accBg = svgBgRgb;
        var topCompactPill = null;
        for (var k = 0; k < shapes.length; k++) {
          var sh = shapes[k];
          if (sh.chainOp < 0.08 && !(sh.el.parentElement && sh.el.parentElement === tx.parentElement)) continue;
          if (cx >= sh.rect.left - 1 && cx <= sh.rect.right + 1 && cy >= sh.rect.top - 1 && cy <= sh.rect.bottom + 1) {
            // Disjoint arrows and hollow paths often surround text in their
            // bounding box without painting any background behind that text.
            if (typeof sh.el.isPointInFill === 'function' && typeof DOMPoint === 'function') {
              try {
                var shapeTransform = sh.el.getScreenCTM();
                if (shapeTransform) {
                  var localCenter = new DOMPoint(cx, cy).matrixTransform(shapeTransform.inverse());
                  if (Number.isFinite(localCenter.x) && Number.isFinite(localCenter.y) &&
                      !sh.el.isPointInFill(localCenter)) continue;
                }
              } catch (_) { /* Older SVG implementations retain the box check. */ }
            }
            if (tx.compareDocumentPosition(sh.el) & Node.DOCUMENT_POSITION_PRECEDING) {
              accBg = blendOver(sh.rgba, accBg);
              if (sh.el.tagName && sh.el.tagName.toLowerCase() === 'rect' && sh.rect.width <= 190 && sh.rect.height <= 46 && sh.rgba[3] >= 0.85) {
                topCompactPill = sh;
              }
            }
          }
        }
        var bgL = lum(accBg);
        var tRgb = parseRgb(tcs.fill);
        if (!tRgb) continue;
        var tL = lum(tRgb);
        if (ratio(tL, bgL) < 4.5) {
          if (tx.dataset && !tx.dataset.cgOrigFill) {
            tx.dataset.cgOrigFill = tcs.fill;
          }
          // If white text sits inside a mid-tone colored badge rect (e.g. #EA580C / #0D9488 / #D97706), deepen the pill fill slightly so white text stays crisp!
          if (topCompactPill && tL > 0.78 && bgL >= 0.16 && bgL <= 0.36) {
            var pr = topCompactPill.rgba;
            var deepPill = toCssRgb([pr[0] * 0.74, pr[1] * 0.74, pr[2] * 0.74]);
            topCompactPill.el.style.setProperty('fill', deepPill, 'important');
            topCompactPill.rgba = [pr[0] * 0.74, pr[1] * 0.74, pr[2] * 0.74, 1];
            tx.style.setProperty('fill', '#FFFFFF', 'important');
          } else {
            var nextSvgFill = adjustInkHuePreserving(tRgb, accBg, 4.5, false);
            if (nextSvgFill) tx.style.setProperty('fill', nextSvgFill, 'important');
          }
        }
      }
    }
  }
  function enforceHtmlTextContrast() {
    var skipTags = { SCRIPT: 1, STYLE: 1, SVG: 1, DEFS: 1, PATH: 1, RECT: 1, CIRCLE: 1, LINE: 1, POLYGON: 1, POLYLINE: 1, ELLIPSE: 1, G: 1, TEXT: 1, TSPAN: 1, MARKER: 1, BR: 1, HR: 1, CANVAS: 1, IMG: 1 };
    var nodes = document.body ? document.body.querySelectorAll('*') : [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var tag = (el.tagName || '').toUpperCase();
      if (skipTags[tag]) continue;
      if (el.closest('svg, .katex-mathml, [data-wcag-specimen="1"]')) continue;
      var isKatexRoot = el.classList && el.classList.contains('katex');
      if (!isKatexRoot && el.closest && el.closest('.katex')) continue;
      var hasDirectText = isKatexRoot;
      if (!hasDirectText) {
        for (var cn = 0; cn < el.childNodes.length; cn++) {
          if (el.childNodes[cn].nodeType === 3 && el.childNodes[cn].nodeValue && el.childNodes[cn].nodeValue.trim()) {
            hasDirectText = true;
            break;
          }
        }
      }
      if (!hasDirectText) continue;
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      var bgRgb = getHtmlBgRgb(el);
      var bgL = lum(bgRgb);
      var isClippedText = cs.webkitBackgroundClip === 'text' || cs.backgroundClip === 'text';
      if (isClippedText && bgL > 0.5) {
        el.style.setProperty('background', 'none', 'important');
        el.style.setProperty('-webkit-background-clip', 'border-box', 'important');
        el.style.setProperty('background-clip', 'border-box', 'important');
        el.style.setProperty('-webkit-text-fill-color', '#0F172A', 'important');
        el.style.setProperty('color', '#0F172A', 'important');
        continue;
      }
      var cRgb = parseRgb(cs.color);
      if (!cRgb) continue;
      var fs = parseFloat(cs.fontSize || '14');
      var minCr = IS_DARK ? 4.8 : (fs >= 22 ? 3.5 : 4.5);
      // Factor element's own translucent opacity (e.g. muted/strikethrough text opacity:0.65) into perceived contrast
      var elOp = parseFloat(cs.opacity || '1');
      var effCRgb = (Number.isFinite(elOp) && elOp >= 0.35 && elOp < 0.92) ? blendOver([cRgb[0], cRgb[1], cRgb[2], elOp], bgRgb) : cRgb;
      if (ratio(lum(effCRgb), bgL) < minCr) {
        var ownBg = parseRgb(cs.backgroundColor);
        var elRect = el.getBoundingClientRect();
        // If white text sits inside a compact colored pill/badge (e.g. #0284C7 / #059669 / #D97706), deepen pill bg to keep white text sleek!
        if (ownBg && ownBg[3] >= 0.8 && elRect.width <= 260 && elRect.height <= 54 && lum(cRgb) > 0.78 && bgL >= 0.15 && bgL <= 0.36) {
          var darkerBg = toCssRgb([ownBg[0] * 0.75, ownBg[1] * 0.75, ownBg[2] * 0.75]);
          el.style.setProperty('background-color', darkerBg, 'important');
          el.style.setProperty('color', '#FFFFFF', 'important');
          el.style.setProperty('-webkit-text-fill-color', '#FFFFFF', 'important');
          continue;
        }
        var isSecondary = Boolean(el.matches && el.matches('.h5-card-sub, .h5-card-desc, .sub, .subtitle, .st-caption, .st-note-sub, .st-panel-sub, .st-anchor-sub, .tb-rule-detail, .tb-pillar-desc'));
        // Never stamp muted grey !important onto interactive buttons/badges on dark mode — keep them crisp white/high-contrast!
        var fixedInk = (IS_DARK && el.matches && el.matches('button, .ex2-opt, .ctrl-btn, .h5-badge, .h5-pill'))
          ? (bgL < 0.36 ? '#F8FAFC' : '#0F172A')
          : adjustInkHuePreserving(cRgb, bgRgb, minCr, isSecondary);
        if (fixedInk) {
          el.style.setProperty('transition', 'none', 'important');
          el.style.setProperty('color', fixedInk, 'important');
          el.style.setProperty('-webkit-text-fill-color', fixedInk, 'important');
        }
      }
    }
  }
  function fitSvgTextInsideBoxes() {
    var svgs = document.querySelectorAll('svg');
    for (var s = 0; s < svgs.length; s++) {
      var texts = svgs[s].querySelectorAll('text');
      var rects = svgs[s].querySelectorAll('rect');
      if (!texts.length || !rects.length) continue;
      var boxList = [];
      for (var rIdx = 0; rIdx < rects.length; rIdx++) {
        var rEl = rects[rIdx];
        if (rEl.closest && rEl.closest('defs, clipPath, mask, pattern')) continue;
        var rb = rEl.getBoundingClientRect();
        // Only treat compact tiles/pills/cubes (< 260px wide, >= 22px tall) as text boxes
        if (rb.width >= 24 && rb.width <= 260 && rb.height >= 20 && rb.height <= 160) {
          boxList.push({ el: rEl, rect: rb });
        }
      }
      for (var tIdx = 0; tIdx < texts.length; tIdx++) {
        var tEl = texts[tIdx];
        if (!tEl.textContent || !tEl.textContent.trim()) continue;
        var tb = tEl.getBoundingClientRect();
        if (tb.width < 12 || tb.height < 6) continue;
        var tcx = tb.left + tb.width * 0.5;
        var tcy = tb.top + tb.height * 0.5;
        // Find tightest enclosing compact box whose vertical span contains this text
        var bestBox = null;
        for (var bIdx = 0; bIdx < boxList.length; bIdx++) {
          var cand = boxList[bIdx];
          if (cand.el.compareDocumentPosition(tEl) & Node.DOCUMENT_POSITION_PRECEDING) continue;
          var br = cand.rect;
          if (tcy >= br.top + 1 && tcy <= br.bottom - 1 && Math.abs(tcx - (br.left + br.width * 0.5)) <= br.width * 0.38) {
            if (!bestBox || br.width * br.height < bestBox.rect.width * bestBox.rect.height) {
              bestBox = cand;
            }
          }
        }
        if (bestBox && tb.width > bestBox.rect.width - 8) {
          var csT = getComputedStyle(tEl);
          var curFs = parseFloat(csT.fontSize) || 14;
          var ratioFit = Math.max(0.55, (bestBox.rect.width - 10) / tb.width);
          var nextFs = Math.max(9.5, Number((curFs * ratioFit).toFixed(1)));
          tEl.style.setProperty('font-size', nextFs + 'px', 'important');
        }
        // Prevent SVG text labels from being clipped past the SVG's own right or left viewport edge!
        var svgR = svgs[s].getBoundingClientRect();
        if (svgR.width > 80) {
          var tbNow = tEl.getBoundingClientRect();
          if (tbNow.right > svgR.right - 3 && tbNow.width < svgR.width * 0.7) {
            var overPx = tbNow.right - (svgR.right - 6);
            var vb = svgs[s].viewBox && svgs[s].viewBox.baseVal;
            var scaleX = vb && vb.width > 0 ? vb.width / svgR.width : 1;
            var curX = parseFloat(tEl.getAttribute('x') || '');
            if (Number.isFinite(curX)) {
              tEl.setAttribute('x', String((curX - overPx * scaleX).toFixed(1)));
            }
          }
        }
      }
    }
  }
  function applyBrandPaletteAccent() {
    if (!${hasCustomPalette ? 'true' : 'false'}) return;
    var P1 = ${JSON.stringify(effAccent)};
    var P2 = ${JSON.stringify(effAccent2)};
    // Only explicitly branded elements may be repainted. Hex values alone do not
    // distinguish decoration from correct/incorrect states or chart categories.
    var primarySwaps = ['#38bdf8','#0ea5e9','#2563eb','#1d4ed8','#c2410c','#be123c','#047857','#b45309'];
    var secondarySwaps = ['#f59e0b','#fbbf24','#0f766e','#0284c7','#9a3412','#34d399','#a78bfa'];
    var els = document.querySelectorAll('[data-color-role="primary"], [data-color-role="accent"], [data-color-role="primary"] *, [data-color-role="accent"] *');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest('[data-wcag-specimen="1"], [data-semantic-color], [data-color-role="positive"], [data-color-role="negative"], [data-color-role="warning"], [data-color-role="data"]')) continue;
      var owner = el.closest('[data-color-role]');
      var paint = owner && owner.getAttribute('data-color-role') === 'accent' ? P2 : P1;
      var explicit = owner === el;
      var st = (el.getAttribute && el.getAttribute('stroke') || '').toLowerCase();
      if (st && st !== 'none' && st !== 'transparent' && (explicit || primarySwaps.indexOf(st) !== -1 || secondarySwaps.indexOf(st) !== -1)) el.setAttribute('stroke', paint);
      var fl = (el.getAttribute && el.getAttribute('fill') || '').toLowerCase();
      if (fl && fl !== 'none' && fl !== 'transparent' && (explicit || primarySwaps.indexOf(fl) !== -1 || secondarySwaps.indexOf(fl) !== -1)) el.setAttribute('fill', paint);
    }
  }
  function fixSvgParticleZOrderAndContrast() {
    // Ensure small moving particle/coin <circle> elements NEVER paint ON TOP of arrow label pills (<g> with <rect>+<text>),
    // and darken ultra-pale connector strokes (#CBD5E1/#E2E8F0) on light themes so dashed arrows stay crisp & legible!
    var allSvgs = document.querySelectorAll('svg');
    for (var si = 0; si < allSvgs.length; si++) {
      var sEl = allSvgs[si];
      if (sEl.getAttribute('data-vendor-viz')) continue;
      // 3a. Lift pill labels / drop small moving dot circles behind label <g>
      var firstLabelG = null;
      for (var ci = 0; ci < sEl.children.length; ci++) {
        var ch = sEl.children[ci];
        if (ch.tagName && ch.tagName.toLowerCase() === 'g' && ch.querySelector('rect') && ch.querySelector('text')) {
          var gb = ch.getBoundingClientRect();
          if (gb.height > 8 && gb.height < 42) {
            firstLabelG = ch;
            break;
          }
        }
      }
      if (firstLabelG) {
        var directCircles = Array.prototype.slice.call(sEl.children).filter(function(el) {
          if (!el.tagName || el.tagName.toLowerCase() !== 'circle') return false;
          var rAttr = parseFloat(el.getAttribute('r') || '0');
          return rAttr > 0 && rAttr <= 10;
        });
        for (var dci = 0; dci < directCircles.length; dci++) {
          var dc = directCircles[dci];
          if (firstLabelG.compareDocumentPosition(dc) & Node.DOCUMENT_POSITION_FOLLOWING) {
            sEl.insertBefore(dc, firstLabelG);
          }
        }
      }
      // 3b. Boost near-invisible connector/diagram strokes AND matching <marker> arrowheads on BOTH light and dark themes!
      var sBgRgb = getHtmlBgRgb(sEl);
      var sBgL = lum(sBgRgb);
      var minStrokeCr = IS_DARK ? 3.8 : 2.35;
      var targetStrokeCr = IS_DARK ? 4.4 : 2.95;
      var connPaths = sEl.querySelectorAll('path, line, polyline');
      for (var pi = 0; pi < connPaths.length; pi++) {
        var cp = connPaths[pi];
        if (cp.closest && cp.closest('defs, marker, clipPath, mask')) continue;
        var cpCs = getComputedStyle(cp);
        var fillV = (cp.getAttribute('fill') || cpCs.fill || 'none').trim().toLowerCase();
        if (fillV !== 'none' && fillV !== 'transparent' && fillV !== 'rgba(0, 0, 0, 0)') continue;
        var sOp = parseFloat(cpCs.strokeOpacity || cp.getAttribute('stroke-opacity') || '1');
        var eOp = parseFloat(cpCs.opacity || '1');
        if ((Number.isFinite(sOp) && sOp <= 0.36) || (Number.isFinite(eOp) && eOp <= 0.36)) continue;
        var cpCls = ((cp.getAttribute('class') || '') + ' ' + (cp.id || '')).toLowerCase();
        if (/grid|guide|tick-bg|bg-ring|halo|glow|decor/.test(cpCls)) continue;
        var stRgb = parseRgb(cpCs.stroke || cp.getAttribute('stroke'));
        if (!stRgb) continue;
        if (ratio(lum(stRgb), sBgL) < minStrokeCr) {
          var boostedStroke = adjustInkHuePreserving(stRgb, sBgRgb, targetStrokeCr, true);
          if (boostedStroke) cp.style.setProperty('stroke', boostedStroke, 'important');
        }
      }
      // Keep <marker> arrowhead shapes AND cloned riding tip heads matched to the same luminous dark/light contrast!
      var markerShapes = sEl.querySelectorAll('marker path, marker polygon, marker polyline, g[data-alv-tip-head="1"] path, g[data-alv-tip-head="1"] polygon');
      for (var mi = 0; mi < markerShapes.length; mi++) {
        var ms = markerShapes[mi];
        var msFillRaw = ms.style.fill || ms.getAttribute('fill') || getComputedStyle(ms).fill;
        if (msFillRaw && msFillRaw !== 'none' && msFillRaw !== 'transparent' && msFillRaw !== 'context-stroke') {
          var msRgb = parseRgb(msFillRaw);
          if (msRgb && ratio(lum(msRgb), sBgL) < minStrokeCr) {
            var boostedFill = adjustInkHuePreserving(msRgb, sBgRgb, targetStrokeCr, true);
            if (boostedFill) ms.style.setProperty('fill', boostedFill, 'important');
          }
        }
        var msStrokeRaw = ms.style.stroke || ms.getAttribute('stroke');
        if (msStrokeRaw && msStrokeRaw !== 'none' && msStrokeRaw !== 'transparent' && msStrokeRaw !== 'context-stroke') {
          var msSRgb = parseRgb(msStrokeRaw);
          if (msSRgb && ratio(lum(msSRgb), sBgL) < minStrokeCr) {
            var boostedMS = adjustInkHuePreserving(msSRgb, sBgRgb, targetStrokeCr, true);
            if (boostedMS) ms.style.setProperty('stroke', boostedMS, 'important');
          }
        }
      }
    }
  }
  function runContrastGuard() {
    try {
      refreshRootBgState();
      // Anti-Blank Rescue: if an inline animation script crashed before registering window.__seek,
      // immediately reveal all cards/SVGs so a slide NEVER renders as a blank screen!
      if (typeof window.__seek !== 'function') {
        var hiddenEls = document.querySelectorAll('.h5-stage, .h5-hdr, .h5-body, .h5-card, .h5-split, .h5-grid-2, .h5-grid-3, svg');
        for (var hIdx = 0; hIdx < hiddenEls.length; hIdx++) {
          hiddenEls[hIdx].style.setProperty('opacity', '1', 'important');
        }
      }
      applyBrandPaletteAccent();
      if (typeof window.__alvNormalizeArrowheads === 'function') window.__alvNormalizeArrowheads();
      harmonizeDarkSurfaces();
      harmonizeLightSurfaces();
      fixSvgParticleZOrderAndContrast();
      enforceSvgTextContrast();
      enforceHtmlTextContrast();
      fitSvgTextInsideBoxes();
    } catch (e) {}
  }
  function enforceRevealFloorAt(p) {
    if (document.body && document.body.hasAttribute('data-dsl-skin')) return;
    if (typeof p !== 'number' || p < 0.62) return;
    var floor = Math.min(1, (p - 0.50) / 0.24);
    var els = document.querySelectorAll('.h5-card, .vs-col, .vs-col > *, .step-card, .h5-right-stack > *, .h5-right-pane > *');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      var op = parseFloat(cs.opacity);
      if (Number.isFinite(op) && op < floor) {
        el.style.opacity = String(floor.toFixed(2));
      }
    }
  }
  var svgContrastDoneMid = false;
  var svgContrastDoneLate = false;
  function attachSeekRevealFloor() {
    if (typeof window.__seek !== 'function' || window.__seek.__revealFloorAttached) return;
    var baseSeek = window.__seek;
    var wrapped = function(p) {
      baseSeek(p);
      var numP = Number(p);
      enforceRevealFloorAt(numP);
      if (!svgContrastDoneMid && numP >= 0.45) {
        svgContrastDoneMid = true;
        try { refreshRootBgState(); harmonizeDarkSurfaces(); harmonizeLightSurfaces(); fixSvgParticleZOrderAndContrast(); enforceSvgTextContrast(); enforceHtmlTextContrast(); } catch (e) {}
      }
      if (!svgContrastDoneLate && numP >= 0.70) {
        svgContrastDoneLate = true;
        try { refreshRootBgState(); harmonizeDarkSurfaces(); harmonizeLightSurfaces(); fixSvgParticleZOrderAndContrast(); enforceSvgTextContrast(); enforceHtmlTextContrast(); } catch (e) {}
      }
    };
    wrapped.__revealFloorAttached = true;
    window.__seek = wrapped;
  }
  // Run contrast guard ONCE after initial render (NEVER inside 60fps __seek loop — zero layout thrash!)
  var guarded = false;
  function runOnce() {
    if (guarded) return;
    guarded = true;
    runContrastGuard();
    attachSeekRevealFloor();
    setTimeout(attachSeekRevealFloor, 180);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() { attachSeekRevealFloor(); setTimeout(runOnce, 15); });
  } else {
    attachSeekRevealFloor();
    setTimeout(runOnce, 15);
  }
})();
</script>`;

  const targetAspect: AspectRatio = opts?.aspectRatio ?? '16:9';
  const subBottomPct = Math.max(1.5, Math.min(20, opts?.subtitleBottomPct ?? 3));

  // Universal Zero-Clip, Zero-Distortion Responsive Stage Fit Engine (16:9 & 9:16)
  // 1) In 9:16 portrait, smoothly stacks wide multi-column HTML containers vertically while preserving SVG aspect ratio.
  // 2) On BOTH 16:9 and 9:16, measures the true painted union bounding box of all children against the subtitle-safe zone
  //    and applies a seamless uniform scale(s) + translate(tx, ty) if anything overflows — mathematically ZERO distortion & ZERO clipping!
  const responsiveFitScript = `
<script id="studio-responsive-fit">
(function(){
  if (window.__CINEMA_SHELL__) return;
  var SUB_BOTTOM_PCT = ${subBottomPct};
  var origInlineMap = new WeakMap();
  var origViewBoxMap = new WeakMap();

  // Only undo properties owned by the fitter. Restoring cssText also rewound
  // opacity, GSAP transforms and custom variables on every seek or resize.
  function fitStyle(el, name, value, priority) {
    var saved = origInlineMap.get(el);
    if (!saved) origInlineMap.set(el, saved = new Map());
    if (!saved.has(name)) saved.set(name, [el.style.getPropertyValue(name), el.style.getPropertyPriority(name)]);
    el.style.setProperty(name, value, priority);
  }
  function undoFit(el, fontOnly) {
    var saved = origInlineMap.get(el);
    if (!saved) return;
    Array.from(saved.keys()).reverse().forEach(function(name) {
      if (fontOnly && name !== 'font-size') return;
      var orig = saved.get(name);
      if (orig[0]) el.style.setProperty(name, orig[0], orig[1]);
      else el.style.removeProperty(name);
      saved.delete(name);
    });
    if (!saved.size) origInlineMap.delete(el);
  }

  function restorePortraitFontFloor(root) {
    var boosted = root.querySelectorAll('[data-studio-font-boost="1"]');
    for (var i = 0; i < boosted.length; i++) {
      var el = boosted[i];
      undoFit(el, true);
      el.removeAttribute('data-studio-font-boost');
    }
  }

  function restorePortraitReflow(root) {
    restorePortraitFontFloor(root);
    var reflowed = root.querySelectorAll('[data-studio-reflow="1"]');
    for (var i = 0; i < reflowed.length; i++) {
      var el = reflowed[i];
      undoFit(el, false);
      if (origViewBoxMap.has(el)) {
        var origVb = origViewBoxMap.get(el);
        if (origVb) el.setAttribute('viewBox', origVb);
      }
      el.removeAttribute('data-studio-reflow');
    }
    if (root && root.getAttribute && root.getAttribute('data-studio-reflow') === '1') {
      undoFit(root, false);
      root.removeAttribute('data-studio-reflow');
    }
  }

  function collectPortraitFontTargets(root) {
    var inlineTags = { SPAN: 1, B: 1, STRONG: 1, EM: 1, I: 1, U: 1, CODE: 1, MARK: 1, A: 1, SUB: 1, SUP: 1 };
    var skipClosest = 'svg, .katex, [data-av-code], .h5-title, .h5-badge, .h5-kicker, .mk-code-win, .mk-tbl-wrap';
    var all = root.querySelectorAll('*');
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var tag = (el.tagName || '').toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'SVG' || tag === 'CANVAS' || tag === 'IMG' || tag === 'BR' || tag === 'HR') continue;
      if (el.closest && el.closest(skipClosest)) continue;
      var hasDirectTxt = false;
      for (var c = 0; c < el.childNodes.length; c++) {
        var cn = el.childNodes[c];
        if (cn.nodeType === 3 && (cn.nodeValue || '').trim().length > 0) {
          hasDirectTxt = true;
          break;
        }
      }
      if (!hasDirectTxt) continue;
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      var fs = parseFloat(cs.fontSize || '0');
      if (!Number.isFinite(fs) || fs <= 0 || fs >= 19.5) continue;
      if (inlineTags[tag] && el.parentElement) {
        var pFs = parseFloat(getComputedStyle(el.parentElement).fontSize || '0');
        if (Number.isFinite(pFs) && Math.abs(fs - pFs) < 0.45) continue;
      }
      out.push({ el: el, origFs: fs });
    }
    return out;
  }

  function applyPortraitFontFloor(root, targets, level) {
    restorePortraitFontFloor(root);
    if (!level || level <= 0 || !targets || !targets.length) return;
    for (var i = 0; i < targets.length; i++) {
      var item = targets[i];
      var fs = item.origFs;
      var nextFs = fs;
      if (level >= 2) {
        if (fs < 12) nextFs = Math.min(15.0, Math.max(13.5, fs * 1.26));
        else if (fs < 15.5) nextFs = Math.min(18.0, Math.max(16.0, fs * 1.24));
        else if (fs < 19.5) nextFs = Math.min(21.5, Math.max(18.0, fs * 1.12));
      } else {
        if (fs < 12) nextFs = Math.min(13.6, Math.max(12.6, fs * 1.16));
        else if (fs < 15.0) nextFs = Math.min(16.0, Math.max(14.5, fs * 1.14));
      }
      if (nextFs > fs + 0.35) {
        item.el.setAttribute('data-studio-font-boost', '1');
        fitStyle(item.el, 'font-size', nextFs.toFixed(1) + 'px', 'important');
      }
    }
  }

  function keepDataGrid(el, cols, children) {
    if (cols < 2) return false;
    if (el.matches('[role="table"],[role="grid"],[data-keep-columns]')) return true;
    // Reflow panels, never turn a header row and its aligned values into a list.
    return children.length >= 2*cols && children.length % cols === 0 &&
      children.every(function(child) {
        return !child.querySelector('canvas,svg,img,table') && child.textContent.trim().length <= 32;
      }) && el.scrollWidth <= el.clientWidth + 3;
  }

  function polishPortraitHybrid(root, baseW) {
    // The lesson compiler owns this grid, including responsive plugin SVGs.
    // Rewriting viewBox/height from the previous frame clips stacked charts.
    if (root.querySelector('#lesson-board[data-responsive-board="2"]')) return;
    // 1) Lock crisp aspect-ratio on all diagram SVGs + tightly crop wasted horizontal whitespace on wide SVGs
    // treeGraph allocates a separate grid row for its visit order and distances.
    var svgs = root.querySelectorAll('svg[viewBox]:not([data-graph-algorithm]):not([data-erd-schema]):not([data-market-plot]):not([data-cashflow-plot]):not([data-threeviz-overlay]):not([data-tactileviz-el]):not(.ec-svg)');
    for (var sIdx = 0; sIdx < svgs.length; sIdx++) {
      var svg = svgs[sIdx];
      var attrW = parseFloat(svg.getAttribute('width') || '');
      var attrH = parseFloat(svg.getAttribute('height') || '');
      var curR = svg.getBoundingClientRect();
      var rawVb = (svg.getAttribute('viewBox') || '').trim();
      var vbParts = rawVb.split(/[\\s,]+/).map(Number);
      var isSmallConnector =
        (vbParts.length === 4 && vbParts[2] > 0 && vbParts[2] <= 180 && vbParts[3] > 0 && vbParts[3] <= 72) ||
        (curR.width > 0 && curR.width <= 180 && curR.height > 0 && curR.height <= 64);
      var isTinyIcon =
        (svg.closest && Boolean(svg.closest('.h5-card-head, .h5-card-icon, .ico, .icon-box, .icon, .badge, .pill, .h5-pill, .mk-code-win, .mk-tbl-wrap'))) ||
        (Number.isFinite(attrW) && attrW > 0 && attrW <= 76 && Number.isFinite(attrH) && attrH > 0 && attrH <= 76) ||
        (curR.width > 0 && curR.width <= 76 && curR.height > 0 && curR.height <= 76);
      if (isTinyIcon) continue;
      if (isSmallConnector) {
        svg.setAttribute('data-studio-reflow', '1');
        var isHorizontalArrowOnly =
          vbParts.length === 4 &&
          vbParts[2] > vbParts[3] * 1.5 &&
          !svg.querySelector('text, rect, circle, ellipse') &&
          Boolean(svg.querySelector('path, line, polyline'));
        if (isHorizontalArrowOnly) {
          fitStyle(svg, 'width', '46px', 'important');
          fitStyle(svg, 'height', 'auto', 'important');
          fitStyle(svg, 'transform', 'rotate(90deg)', 'important');
          fitStyle(svg, 'margin', '6px 0', 'important');
        }
        continue;
      }
      svg.setAttribute('data-studio-reflow', '1');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      if (vbParts.length === 4 && vbParts[2] > 0 && vbParts[3] > 0) {
        var vbX = vbParts[0], vbY = vbParts[1], vbW = vbParts[2], vbH = vbParts[3];
        if (!origViewBoxMap.has(svg)) origViewBoxMap.set(svg, rawVb);
        // On ultra-wide SVGs (e.g. 880x260 / 880x330), trim unused side margins so SVG text renders larger!
        if (vbW >= 460 && vbW / vbH >= 1.35 && typeof svg.getBBox === 'function') {
          try {
            var bb = svg.getBBox();
            if (bb && bb.width > vbW * 0.30 && vbW - bb.width >= 28 && bb.height > 20) {
              var cropX = Math.max(vbX, bb.x - 10);
              var cropW = Math.min(vbW, bb.width + 20);
              var cropY = Math.max(vbY, bb.y - 8);
              var cropH = Math.min(vbH, Math.max(bb.height + 16, vbH * 0.78));
              svg.setAttribute('viewBox', cropX.toFixed(1) + ' ' + cropY.toFixed(1) + ' ' + cropW.toFixed(1) + ' ' + cropH.toFixed(1));
              vbW = cropW;
              vbH = cropH;
            }
          } catch (_) {}
        }
        fitStyle(svg, 'width', '100%', 'important');
        fitStyle(svg, 'max-width', '100%', 'important');
        fitStyle(svg, 'height', 'auto', 'important');
        fitStyle(svg, 'flex', '0 0 auto', 'important');
        fitStyle(svg, 'aspect-ratio', vbW.toFixed(1) + ' / ' + vbH.toFixed(1), 'important');
        // A dedicated portrait drawing uses its full aspect ratio. The stage
        // still measures it together with the title, caption and subtitle space.
        var usesPortraitViewBox = svg.hasAttribute('data-studio-portrait-layout') && vbH > vbW;
        var portraitLimit = root.querySelector('.h5-notes-pane') ? 605 : 705;
        if (usesPortraitViewBox) {
          fitStyle(svg, 'max-width', (portraitLimit * vbW / vbH) + 'px', 'important');
          fitStyle(svg, 'margin-inline','auto','important');
        }
        // Legacy scenes were authored with a 460 px slot. Only the newer
        // director or an explicit portrait viewBox may claim more height.
        var regularLimit = document.body.dataset.directorVersion === '2' ? '600px' : '460px';
        fitStyle(svg, 'max-height', usesPortraitViewBox ? portraitLimit + 'px' : (vbW / vbH > 1.35 ? '400px' : regularLimit), 'important');
        if (svg.parentElement && svg.parentElement !== root) {
          var pcs = getComputedStyle(svg.parentElement);
          var parentFlexCol = pcs.display === 'flex' && pcs.flexDirection === 'column';
          if (parentFlexCol) {
            svg.parentElement.setAttribute('data-studio-reflow', '1');
            fitStyle(svg.parentElement, 'height', 'auto', 'important');
            fitStyle(svg.parentElement, 'flex', '0 0 auto', 'important');
          }
          if (vbW / vbH >= 2.0 && (parseFloat(pcs.paddingLeft || '0') > 10 || parseFloat(pcs.paddingRight || '0') > 10)) {
            svg.parentElement.setAttribute('data-studio-reflow', '1');
            fitStyle(svg.parentElement, 'padding-left', '8px', 'important');
            fitStyle(svg.parentElement, 'padding-right', '8px', 'important');
          }
        }
      }
    }

    // 2) Auto-stack any custom multi-column Grids or major horizontal panel rows inside .h5-body
    var bodyHost = root.querySelector('.h5-body') || root;
    var skipRowSel = '.h5-hdr, .h5-header, .h5-card-head, .st-panel, .param-bar, .col-head, .panel-hdr, .cell-top, .perm-item, .dec-row, .mini-diag, .mid-action, .mk-code-win, .mk-tbl-wrap, .mk-code-hdr, .mk-code-watch, .mk-tbl-hdr, .t-cols, .t-account-cols, [data-keep-columns]';
    var boxes = bodyHost.querySelectorAll('div, section, main, article');
    for (var i = 0; i < boxes.length; i++) {
      var el = boxes[i];
      if (el.hasAttribute && (el.hasAttribute('data-threeviz-el') || el.hasAttribute('data-vendor-viz') || el.hasAttribute('data-keep-columns'))) continue;
      if (el.closest && (el.closest('svg') || el.closest('.katex') || el.closest('.mk-code-win') || el.closest('.mk-tbl-wrap') || el.closest('[data-threeviz-el]') || el.closest('[data-vendor-viz]'))) continue;
      if (el.matches && el.matches(skipRowSel)) continue;
      var cs = getComputedStyle(el);
      var isMultiGrid = cs.display === 'grid' && cs.gridTemplateColumns && cs.gridTemplateColumns.trim().split(/\\s+/).length >= 2;
      var isRowFlex = (cs.display === 'flex' || cs.display === 'inline-flex') && cs.flexDirection.indexOf('row') === 0;
      if (!isMultiGrid && !isRowFlex) continue;
      var kids = [];
      for (var k = 0; k < el.children.length; k++) {
        var kc = el.children[k];
        if (getComputedStyle(kc).display !== 'none') kids.push(kc);
      }
      if (kids.length < 2) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 220) continue;
      var avgW = r.width / kids.length;
      if (isMultiGrid) {
        var colsCount = cs.gridTemplateColumns.trim().split(/\\s+/).length;
        if (keepDataGrid(el, colsCount, kids)) continue;
        var compactInlineRow = r.height < 74 && kids.length <= 2 && !el.querySelector('table, .mk-code-win, .mk-tbl-wrap');
        if (!compactInlineRow && (colsCount >= 3 || avgW < 275 || el.scrollWidth > baseW - 12)) {
          el.setAttribute('data-studio-reflow', '1');
          fitStyle(el, 'grid-template-columns', '1fr', 'important');
          fitStyle(el, 'grid-template-rows', 'auto', 'important');
          fitStyle(el, 'width', '100%', 'important');
          fitStyle(el, 'max-width', '100%', 'important');
          fitStyle(el, 'height', 'auto', 'important');
          fitStyle(el, 'gap', '12px', 'important');
        }
      } else if (isRowFlex && r.height >= 115 && avgW < 275) {
        var tallKids = 0;
        for (var tk = 0; tk < kids.length; tk++) {
          if (kids[tk].getBoundingClientRect().height >= 72) tallKids++;
        }
        if (tallKids >= 2) {
          el.setAttribute('data-studio-reflow', '1');
          fitStyle(el, 'flex-direction', 'column', 'important');
          fitStyle(el, 'align-items', 'stretch', 'important');
          fitStyle(el, 'width', '100%', 'important');
          fitStyle(el, 'max-width', '100%', 'important');
          fitStyle(el, 'height', 'auto', 'important');
          fitStyle(el, 'gap', '12px', 'important');
          for (var fk = 0; fk < kids.length; fk++) {
            kids[fk].setAttribute('data-studio-reflow', '1');
            fitStyle(kids[fk], 'width', '100%', 'important');
            fitStyle(kids[fk], 'max-width', '100%', 'important');
            if (kids[fk].matches && kids[fk].matches('#sim, .st-canvas') && document.getElementById('alv-seamless-sim-canvas')) {
            continue;
          }
          fitStyle(kids[fk], 'flex', '0 0 auto', 'important');
          }
        }
      }
    }

    // Size monospace text against the real column and longest source line.
    // A viewport-based font alone splits short statements at their last token.
    bodyHost.querySelectorAll('[data-av-code]').forEach(function(code) {
      var line = code.querySelector('[data-av-line]');
      if (!line || !code.clientWidth) return;
      var longest = 1;
      code.querySelectorAll('[data-av-line]').forEach(function(row) {
        longest = Math.max(longest, Array.from(row.textContent.replace(/\\t/g,'    ')).length);
      });
      var style = getComputedStyle(line);
      var ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) return;
      ctx.font = '100px ' + style.fontFamily;
      var width = ctx.measureText('0').width / 100;
      var available = code.clientWidth - 60;
      var ideal = Math.floor(available / Math.max(.55, width) / longest);
      if (ideal > 0 && ideal < parseFloat(style.fontSize)) {
        code.setAttribute('data-studio-reflow','1');
        fitStyle(code,'--av-replay-font', Math.max(16,ideal) + 'px','important');
      }
    });

    // For a single panoramic illustration make room for a readable explanation
    // below it. Never stretch coordinate axes or break a sequence into rows.
    var mainSvg = bodyHost.querySelector(':scope > .st-canvas > svg[viewBox]');
    if (mainSvg && mainSvg.viewBox.baseVal.width > 1.65 * mainSvg.viewBox.baseVal.height) {
      var canvas = mainSvg.parentElement;
      var note = canvas.querySelector(':scope > .st-caption') || bodyHost.querySelector(':scope > .st-caption');
      if (note && note.textContent.trim().length < 150 &&
          !bodyHost.querySelector('table,canvas,img,button,input') &&
          bodyHost.querySelectorAll('svg[viewBox]').length===1 &&
          bodyHost.children.length + canvas.children.length === 3) {
        note.setAttribute('data-studio-reflow','1');
        fitStyle(note,'font-size','24px','important');
        fitStyle(note,'line-height','1.45','important');
        fitStyle(note,'text-wrap','balance','important');
        fitStyle(note,'padding','18px 12px','important');
        fitStyle(note,'margin-top','40px','important');
      }
    }

    // 3) De-collide absolute-positioned HTML overlays/headers inside auto-height portrait containers
    decollidePortraitAbsoluteOverlays(bodyHost);
  }

  function decollidePortraitAbsoluteOverlays(bodyHost) {
    if (!bodyHost) return;
    var absCandidates = bodyHost.querySelectorAll('div, header, section, ul, p, span');
    for (var ai = 0; ai < absCandidates.length; ai++) {
      var aEl = absCandidates[ai];
      if (aEl.hasAttribute && (aEl.hasAttribute('data-threeviz-el') || aEl.hasAttribute('data-vendor-viz'))) continue;
      if (aEl.closest && (aEl.closest('svg') || aEl.closest('.katex') || aEl.closest('.flow-overlay') || aEl.closest('[data-threeviz-el]') || aEl.closest('[data-vendor-viz]'))) continue;
      if (aEl.classList && aEl.classList.contains('flow-overlay')) continue;
      var aCs = getComputedStyle(aEl);
      if (aCs.position !== 'absolute' || aCs.display === 'none' || aCs.visibility === 'hidden') continue;
      if (!(aEl.textContent || '').trim()) continue;
      var aRect = aEl.getBoundingClientRect();
      if (aRect.width < 16 || aRect.height < 10) continue;
      var wasReflowed = aEl.getAttribute('data-studio-reflow') === '1';
      var isTopCardHeader = aEl.classList && (aEl.classList.contains('viz-header') || aEl.classList.contains('panel-header'));
      var collidesSibling = false;
      var parentEl = aEl.parentElement;
      if (!wasReflowed && !isTopCardHeader && parentEl) {
        for (var si = 0; si < parentEl.children.length; si++) {
          var sib = parentEl.children[si];
          if (sib === aEl) continue;
          var sibCs = getComputedStyle(sib);
          if (sibCs.display === 'none' || sibCs.visibility === 'hidden') continue;
          var sRect = sib.getBoundingClientRect();
          if (sRect.width < 8 || sRect.height < 8) continue;
          var ix = Math.min(aRect.right, sRect.right) - Math.max(aRect.left, sRect.left);
          var iy = Math.min(aRect.bottom, sRect.bottom) - Math.max(aRect.top, sRect.top);
          if (ix > 8 && iy > -3) {
            var sibTag = (sib.tagName || '').toUpperCase();
            if (sibTag === 'SVG' || sibTag === 'TABLE' || sibTag === 'CANVAS' || (sib.textContent || '').trim().length > 0) {
              collidesSibling = true;
              break;
            }
          }
        }
      }
      if (wasReflowed || isTopCardHeader || collidesSibling) {
        aEl.setAttribute('data-studio-reflow', '1');
        fitStyle(aEl, 'position', 'relative', 'important');
        fitStyle(aEl, 'top', 'auto', 'important');
        fitStyle(aEl, 'bottom', 'auto', 'important');
        fitStyle(aEl, 'left', 'auto', 'important');
        fitStyle(aEl, 'right', 'auto', 'important');
        fitStyle(aEl, 'width', '100%', 'important');
        fitStyle(aEl, 'align-self', 'flex-start', 'important');
        fitStyle(aEl, 'padding-left', isTopCardHeader ? '12px' : '0px', 'important');
        fitStyle(aEl, 'padding-top', isTopCardHeader ? '10px' : '0px', 'important');
        fitStyle(aEl, 'margin-bottom', '6px', 'important');
        if (parentEl) {
          var pCs2 = getComputedStyle(parentEl);
          if (pCs2.display === 'flex' && pCs2.flexDirection.indexOf('row') === 0) {
            parentEl.setAttribute('data-studio-reflow', '1');
            fitStyle(parentEl, 'flex-direction', 'column', 'important');
          }
        }
      }
    }
  }

  function ensureFitRoot() {
    var stage = document.querySelector('.h5-stage, .stage');
    if (stage && stage.parentElement === document.body) {
      return stage;
    }
    var existing = document.getElementById('studio-fit-wrap');
    if (existing) return existing;
    var wrap = document.createElement('div');
    wrap.id = 'studio-fit-wrap';
    wrap.style.width = '100%';
    wrap.style.minHeight = '100%';
    var kids = Array.prototype.slice.call(document.body.children);
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      var tag = (k.tagName || '').toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK') continue;
      wrap.appendChild(k);
    }
    document.body.insertBefore(wrap, document.body.firstChild);
    return wrap;
  }

  function applyPortraitReflow(root, vpW) {
    root.setAttribute('data-studio-reflow', '1');
    fitStyle(root, 'width', '100%', 'important');
    fitStyle(root, 'max-width', '100%', 'important');
    fitStyle(root, 'height', 'auto', 'important');
    fitStyle(root, 'min-height', '0', 'important');
    fitStyle(root, 'overflow', 'visible', 'important');
    fitStyle(root, 'padding', '18px 16px 14px 16px', 'important');
    fitStyle(root, 'justify-content', 'flex-start', 'important');
    fitStyle(root, 'align-items', 'stretch', 'important');
    fitStyle(root, 'gap', '12px', 'important');

    // Lock explicit aspect-ratio on large diagram <svg viewBox> elements BEFORE collapsing parent heights
    // NEVER stretch tiny inline icon SVGs (<= 76px, e.g. TechIcons logos inside card headers)!
    // treeGraph allocates a separate grid row for its visit order and distances.
    var svgs = root.querySelectorAll('svg[viewBox]:not([data-graph-algorithm]):not([data-erd-schema]):not([data-market-plot]):not([data-cashflow-plot]):not([data-threeviz-overlay]):not([data-tactileviz-el]):not(.ec-svg)');
    for (var sIdx = 0; sIdx < svgs.length; sIdx++) {
      var svg = svgs[sIdx];
      var attrW = parseFloat(svg.getAttribute('width') || '');
      var attrH = parseFloat(svg.getAttribute('height') || '');
      var curR = svg.getBoundingClientRect();
      var vbParts = (svg.getAttribute('viewBox') || '').trim().split(/[\\s,]+/).map(Number);
      var isSmallConnector =
        (vbParts.length === 4 && vbParts[2] > 0 && vbParts[2] <= 180 && vbParts[3] > 0 && vbParts[3] <= 72) ||
        (curR.width > 0 && curR.width <= 180 && curR.height > 0 && curR.height <= 64);
      var isTinyIcon =
        (svg.closest && Boolean(svg.closest('.h5-card-head, .h5-card-icon, .icon, .badge, .pill, .h5-pill'))) ||
        (Number.isFinite(attrW) && attrW > 0 && attrW <= 76 && Number.isFinite(attrH) && attrH > 0 && attrH <= 76) ||
        (curR.width > 0 && curR.width <= 76 && curR.height > 0 && curR.height <= 76);
      if (isTinyIcon) continue;
      if (isSmallConnector) {
        svg.setAttribute('data-studio-reflow', '1');
        var isHorizontalArrowOnly =
          vbParts.length === 4 &&
          vbParts[2] > vbParts[3] * 1.5 &&
          !svg.querySelector('text, rect, circle, ellipse') &&
          Boolean(svg.querySelector('path, line, polyline'));
        if (isHorizontalArrowOnly) {
          fitStyle(svg, 'width', '44px', 'important');
          fitStyle(svg, 'height', 'auto', 'important');
          fitStyle(svg, 'transform', 'rotate(90deg)', 'important');
          fitStyle(svg, 'margin', '4px 0', 'important');
        }
        continue;
      }
      svg.setAttribute('data-studio-reflow', '1');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      if (vbParts.length === 4 && vbParts[2] > 0 && vbParts[3] > 0) {
        var ar = vbParts[2] / vbParts[3];
        fitStyle(svg, 'width', '100%', 'important');
        fitStyle(svg, 'max-width', '100%', 'important');
        fitStyle(svg, 'height', 'auto', 'important');
        fitStyle(svg, 'aspect-ratio', vbParts[2] + ' / ' + vbParts[3], 'important');
        if (ar > 1.15) {
          fitStyle(svg, 'max-height', '400px', 'important');
        } else {
          fitStyle(svg, 'max-height', '480px', 'important');
        }
      }
    }

    // Reflow major side-by-side HTML flex/grid layouts into clean portrait columns
    var containers = root.querySelectorAll('div, main, section, article');
    for (var i = 0; i < containers.length; i++) {
      var el = containers[i];
      if (el.closest && el.closest('svg')) continue;
      if (el.closest && el.closest('.katex')) continue;
      if (el.hasAttribute && (el.hasAttribute('data-threeviz-el') || el.hasAttribute('data-vendor-viz') || el.hasAttribute('data-keep-columns'))) continue;
      if (el.matches && el.matches('.t-cols, .t-account-cols')) continue;
      if (el.closest && (el.closest('[data-threeviz-el]') || el.closest('[data-vendor-viz]'))) continue;
      if (el.querySelector && el.querySelector(':scope > [data-threeviz-el]')) continue;
      var cs = getComputedStyle(el);
      var isRowFlex = (cs.display === 'flex' || cs.display === 'inline-flex') && cs.flexDirection.indexOf('row') === 0;
      var gridCols = cs.display === 'grid' && cs.gridTemplateColumns ? cs.gridTemplateColumns.trim().split(/\\s+/).length : 0;
      var isMultiGrid = gridCols >= 2;
      if (!isRowFlex && !isMultiGrid) continue;

      var elemKids = [];
      for (var c = 0; c < el.children.length; c++) {
        var kc = el.children[c];
        if (getComputedStyle(kc).display !== 'none') elemKids.push(kc);
      }
      if (elemKids.length < 2 || keepDataGrid(el, gridCols, elemKids)) continue;

      var r = el.getBoundingClientRect();
      var hasMajorMedia = Boolean(el.querySelector('svg, canvas, .katex'));
      var looksLikeCompactStatRow = !hasMajorMedia && r.height < 68 && elemKids.length <= 2;
      if (looksLikeCompactStatRow) continue;

      var avgKidW = r.width / elemKids.length;
      if (avgKidW < 235 || el.scrollWidth > vpW - 10 || gridCols >= 3 || hasMajorMedia) {
        el.setAttribute('data-studio-reflow', '1');
        if (isRowFlex) {
          fitStyle(el, 'flex-direction', 'column', 'important');
        }
        if (isMultiGrid) {
          fitStyle(el, 'grid-template-columns', '1fr', 'important');
        }
        fitStyle(el, 'align-items', 'stretch', 'important');
        fitStyle(el, 'justify-content', 'flex-start', 'important');
        fitStyle(el, 'width', '100%', 'important');
        fitStyle(el, 'max-width', '100%', 'important');
        fitStyle(el, 'height', 'auto', 'important');
        fitStyle(el, 'max-height', 'none', 'important');
        fitStyle(el, 'gap', '12px', 'important');
        for (var kIdx = 0; kIdx < elemKids.length; kIdx++) {
          var child = elemKids[kIdx];
          if (child.matches && child.matches('#sim, .st-canvas') && document.getElementById('alv-seamless-sim-canvas')) {
            continue;
          }
          child.setAttribute('data-studio-reflow', '1');
          fitStyle(child, 'width', '100%', 'important');
          fitStyle(child, 'max-width', '100%', 'important');
          fitStyle(child, 'min-width', '0', 'important');
          fitStyle(child, 'flex', '0 0 auto', 'important');
          fitStyle(child, 'height', 'auto', 'important');
          fitStyle(child, 'max-height', 'none', 'important');
        }
      }
    }
  }

  function measureContentUnion(root) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    var count = 0;
    // A scrollable panel contributes its viewport. Its offscreen history must
    // not make the whole lesson shrink or jump when the active line changes.
    var scrollPanels = new Set();
    var nodes = root.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (scrollPanels.has(el.parentElement)) {
        scrollPanels.add(el);
        continue;
      }
      var tag = (el.tagName || '').toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'DEFS' || tag === 'CLIPPATH' || tag === 'MASK' || tag === 'PATTERN' || tag === 'LINEARGRADIENT' || tag === 'RADIALGRADIENT' || tag === 'STOP') continue;
      if (el.closest && el.closest('svg') && tag !== 'SVG') continue; // measure <svg> as a whole (preserveAspectRatio keeps all inner geometry inside!)
      var cs = getComputedStyle(el);
      if (cs.display === 'none') continue;
      var scrolling = /^(auto|scroll)$/.test(cs.overflowY) && /^(auto|scroll)$/.test(cs.overflowX) &&
        (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
      // ECharts keeps the previous bitmap size until its ResizeObserver runs.
      // The host clips the bitmap. Counting it as content during a 960 → 540
      // switch would shrink the entire stage to the old landscape chart.
      var chartViewport = el.hasAttribute('_echarts_instance_') &&
        /^(hidden|clip)$/.test(cs.overflowX) && el.clientWidth > 0;
      // KaTeX's clipped MathML copy is for screen readers. Its descendants
      // retain large layout boxes, while the visible HTML stays in bounds.
      var hiddenMath = el.classList && el.classList.contains('katex-mathml') &&
        /^(hidden|clip)$/.test(cs.overflowX) && el.clientWidth <= 1;
      if (scrolling || chartViewport || hiddenMath) scrollPanels.add(el);
      var hasDirectContent =
        scrolling || chartViewport ||
        tag === 'SVG' || tag === 'CANVAS' || tag === 'IMG' || tag === 'TABLE' ||
        (el.classList && el.classList.contains('katex')) ||
        (el.children.length === 0 && (el.textContent || '').trim().length > 0) ||
        (cs.borderWidth && parseFloat(cs.borderWidth) > 0 && el.getBoundingClientRect().height > 16) ||
        (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent');
      if (!hasDirectContent) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.left < minX) minX = r.left;
      if (r.top < minY) minY = r.top;
      if (r.right > maxX) maxX = r.right;
      if (r.bottom > maxY) maxY = r.bottom;
      count++;
    }
    if (count === 0) {
      var rr = root.getBoundingClientRect();
      return { minX: rr.left, minY: rr.top, maxX: rr.right, maxY: rr.bottom };
    }
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  }

  // Some models paint beyond their flex box (axis labels or plugin footers).
  // Fit the complete model above its caption without changing its coordinates.
  function clearCaption(root) {
    var caption = root.querySelector('.h5-body > .st-caption:last-child');
    var art = caption && caption.previousElementSibling;
    if (!art || !art.matches('.st-canvas,.st-arena,#sim,.st-timeline') ||
        art.matches('[data-directed-art]') || getComputedStyle(art).scale !== 'none') return;
    var area = art.getBoundingClientRect(), label = caption.getBoundingClientRect();
    if (!label.height || label.top < area.top + 90 || label.left >= area.right || label.right <= area.left) return;
    var bottom = measureContentUnion(art).maxY;
    if (bottom <= label.top - 4) return;
    var scale = (label.top - area.top - 8) / (bottom - area.top);
    if (scale < .6 || scale >= 1) return;
    art.setAttribute('data-studio-reflow','1');
    fitStyle(art, 'transform-origin', 'center top', 'important');
    fitStyle(art, 'scale', scale.toFixed(4), 'important');
  }

  // A row of independent figures has no .h5-body. Size each drawing
  // inside its own row instead of fitting three full-width heights as one.
  function stackPortraitFigures(root, height) {
    var panels=Array.from(root.children).filter(function(el){ return el.clientHeight>0; });
    if (panels.length<2 || panels.length>4 || root.querySelector('.h5-body') ||
        !panels.every(function(el){return el.children.length===1 && el.firstElementChild.matches('svg[viewBox]');})) return;
    root.setAttribute('data-studio-reflow','1');
    fitStyle(root,'display','grid','important');
    fitStyle(root,'grid-template-columns','minmax(0,1fr)','important');
    fitStyle(root,'grid-template-rows','repeat('+panels.length+',minmax(0,1fr))','important');
    fitStyle(root,'height',Math.round(height*.88)+'px','important');
    fitStyle(root,'min-height','0','important');
    fitStyle(root,'padding','12px','important');
    panels.forEach(function(panel){
      [panel,panel.firstElementChild].forEach(function(el){
        el.setAttribute('data-studio-reflow','1');
        fitStyle(el,'height','100%','important');
        fitStyle(el,'min-height','0','important');
        fitStyle(el,'max-height','100%','important');
        fitStyle(el,'width','100%','important');
      });
    });
  }

  // Use actual SVG text scale. Increase a short label only if the larger
  // glyphs still fit the drawing and do not meet a neighbouring label.
  function fitPortraitLabels(root) {
    root.querySelectorAll('.h5-body svg[viewBox]').forEach(function(svg){
      var frame=svg.getBoundingClientRect();
      if (frame.width<335 || frame.width<frame.height*1.4 || svg.closest('defs,.katex,[data-vendor-viz]')) return;
      // Auto-sized illustrations and simulation panes can reflow. A
      // coordinate-locked diagram or arrow label has no spare routing lane.
      if ((!svg.matches('[data-autofit="1"]') && !svg.closest('.h5-sim-pane')) ||
          svg.querySelector('[marker-end],[marker-start],[data-relation-edge]')) return;
      var labels=Array.from(svg.querySelectorAll('text')).filter(function(e){return !e.closest('defs,marker,clipPath,[data-scene-asset]');});
      if (labels.length<3 || labels.length>48) return;
      var boxes=labels.map(function(t){return t.getBoundingClientRect();});
      labels.forEach(function(t,i){
        var m=t.getScreenCTM(), fs=parseFloat(getComputedStyle(t).fontSize);
        if (!m || t.children.length || !fs || t.hasAttribute('textLength') || t.textContent.length>40 || Math.abs(m.b)+Math.abs(m.c)>.01) return;
        var px=Math.abs(m.d)*fs;
        if (px<7 || px>=13 || boxes[i].height<2) return;
        var factor=Math.min(1.4,13/px);
        fitStyle(t,'font-size',(fs*factor).toFixed(2)+'px','important');
        var b=t.getBoundingClientRect();
        var collision=boxes.some(function(r,j){
          return j!==i && r.right>b.left-1 && r.left<b.right+1 && r.top<b.bottom+1 && r.bottom>b.top-1;
        });
        if (collision || b.left<frame.left || b.right>frame.right || b.top<frame.top || b.bottom>frame.bottom) {
          undoFit(t,true); return;
        }
        t.setAttribute('data-studio-reflow','1');
        boxes[i]=b;
      });
    });
  }

  function fitStage() {
    try {
      var vpW = window.innerWidth || 960;
      var vpH = window.innerHeight || 540;
      if (vpW < 60 || vpH < 60) return;
      var isPortrait = vpH > vpW * 1.15;
      var root = ensureFitRoot();
      if (!root) return;

      // Reset previous transform & compact density attribute before re-measuring
      root.style.removeProperty('transform');
      root.style.removeProperty('transform-origin');
      root.removeAttribute('data-studio-compact');
      restorePortraitReflow(root);

      var isFixedStage169 = Boolean(
        !isPortrait &&
        document.body &&
        document.body.getAttribute('data-stage-mode') === 'fixed'
      );
      if (isFixedStage169) {
        // OpenMAIC / Remotion-style Fixed Logical Canvas (960x540 -> uniform scale into any 16:9 viewport!)
        // Remember original inline styles + tag data-studio-reflow="1" so live 16:9 -> 9:16 switches cleanly restore portrait reflow!
        root.setAttribute('data-studio-reflow', '1');
        var baseW = 960;
        var baseH = 540;
        fitStyle(root, 'width', baseW + 'px', 'important');
        fitStyle(root, 'height', baseH + 'px', 'important');
        fitStyle(root, 'min-width', '0', 'important');
        fitStyle(root, 'min-height', '0', 'important');
        fitStyle(root, 'max-width', 'none', 'important');
        fitStyle(root, 'max-height', baseH + 'px', 'important');
        fitStyle(root, 'overflow', 'hidden', 'important');
        refreshDynamicCharts();
        // Protect bottom 10.8% subtitle pill zone if any bottom quote/footer reaches past y = 482px on the 960x540 canvas!
        var safeBottomLimit = baseH * 0.892;
        clearCaption(root);
        var fixedBox = measureContentUnion(root);
        var fixedRootRect = root.getBoundingClientRect();
        var rawBottomInStage = fixedBox.maxY - fixedRootRect.top;
        if (rawBottomInStage > safeBottomLimit + 4) {
          root.setAttribute('data-studio-compact', '1');
          fixedBox = measureContentUnion(root);
          fixedRootRect = root.getBoundingClientRect();
          rawBottomInStage = fixedBox.maxY - fixedRootRect.top;
          if (rawBottomInStage > safeBottomLimit + 4) {
            root.setAttribute('data-studio-compact', '2');
            fixedBox = measureContentUnion(root);
            fixedRootRect = root.getBoundingClientRect();
            rawBottomInStage = fixedBox.maxY - fixedRootRect.top;
          }
        }
        var subGuardRatio = rawBottomInStage > safeBottomLimit
          ? Math.max(0.84, safeBottomLimit / rawBottomInStage)
          : 1;
        var fixedScale = Math.min(vpW / baseW, vpH / baseH) * subGuardRatio;
        var ox = (vpW - baseW * fixedScale) / 2;
        var oy = subGuardRatio < 0.995
          ? Math.max(4, (vpH - baseH * fixedScale) * 0.16)
          : (vpH - baseH * fixedScale) / 2;
        fitStyle(root, 'transform-origin', '0 0', 'important');
        fitStyle(root, 'transform', 'translate(' + ox.toFixed(1) + 'px, ' + oy.toFixed(1) + 'px) scale(' + fixedScale.toFixed(4) + ')', 'important');
        if (window.FlowLayout && typeof window.FlowLayout.refresh === 'function') {
          window.FlowLayout.refresh();
        }
        return;
      }

      // Allow overflowing children (e.g. cut-off bottom formula cards) to report true bounds
      fitStyle(root, 'overflow', 'visible', 'important');

      var hasNativeHybrid = Boolean(
        (root.matches && root.matches('.h5-stage')) ||
        (root.querySelector && root.querySelector('.h5-stage, .h5-grid-2, .h5-grid-3, .h5-split, .h5-flow-row'))
      );

      // Canonical 540x960 Portrait Logical Canvas:
      // Ensures 350x622 EmbedPlayer, 540x960 Studio Preview, and 1080x1920 MP4 export produce 100% identical portrait layouts!
      var useCanonicalPortrait = Boolean(isPortrait && (vpW < 490 || vpW > 600));
      var baseW = useCanonicalPortrait ? 540 : vpW;
      var baseH = useCanonicalPortrait ? Math.max(760, Math.round(540 * vpH / Math.max(1, vpW))) : vpH;
      var vpScale = useCanonicalPortrait ? (vpW / baseW) : 1;
      if (useCanonicalPortrait) {
        root.setAttribute('data-studio-reflow', '1');
        fitStyle(root, 'width', baseW + 'px', 'important');
        fitStyle(root, 'max-width', baseW + 'px', 'important');
        fitStyle(root, 'min-height', baseH + 'px', 'important');
      }

      var portraitFontTargets = [];
      if (isPortrait && !hasNativeHybrid) {
        applyPortraitReflow(root, baseW);
      } else if (isPortrait && hasNativeHybrid) {
        polishPortraitHybrid(root, baseW);
        stackPortraitFigures(root,baseH);
        fitPortraitLabels(root);
        portraitFontTargets = collectPortraitFontTargets(root);
        applyPortraitFontFloor(root, portraitFontTargets, 2);
        decollidePortraitAbsoluteOverlays(root.querySelector('.h5-body') || root);
        refreshDynamicCharts();
      } else {
        // Ensure SVGs always preserve aspect ratio cleanly in landscape
        var svgsL = root.querySelectorAll('svg[viewBox]');
        for (var j = 0; j < svgsL.length; j++) {
          svgsL[j].setAttribute('preserveAspectRatio', 'xMidYMid meet');
        }
      }

      var padX = isPortrait ? 10 : 16;
      var padTop = isPortrait ? 22 : 10;
      var extraSub = Math.max(0, (SUB_BOTTOM_PCT - 3) * baseH / 100);
      var subtitleReserve = Math.round(baseH * (isPortrait ? 0.118 : 0.122)) + extraSub;
      var safeW = Math.max(100, baseW - padX * 2);
      var safeH = Math.max(100, baseH - padTop - subtitleReserve);

      clearCaption(root);
      // Measure true rendered union bounding box of content
      var box = measureContentUnion(root);
      var contentW = Math.max(1, box.maxX - box.minX);
      var contentH = Math.max(1, box.maxY - box.minY);

      // Widescreen 16:9 Anti-Shrink Pass:
      // Before uniformly scaling down the entire stage (which shrinks width too!),
      // gently compact vertical spacing/padding when only height overflows so 16:9 stays 92-96% wide!
      if (!isPortrait && hasNativeHybrid && contentH > safeH + 4) {
        root.setAttribute('data-studio-compact', '1');
        box = measureContentUnion(root);
        contentW = Math.max(1, box.maxX - box.minX);
        contentH = Math.max(1, box.maxY - box.minY);
        if (contentH > safeH + 4) {
          root.setAttribute('data-studio-compact', '2');
          box = measureContentUnion(root);
          contentW = Math.max(1, box.maxX - box.minX);
          contentH = Math.max(1, box.maxY - box.minY);
        }
      }

      // Portrait 9:16 Adaptive Readability & Anti-Shrink Pass:
      // Starts at generous phone-native font floor (level 2), then gracefully steps down density ONLY if vertical height overflows safeH!
      if (isPortrait && hasNativeHybrid && contentH > safeH + 4) {
        applyPortraitFontFloor(root, portraitFontTargets, 1);
        decollidePortraitAbsoluteOverlays(root.querySelector('.h5-body') || root);
        box = measureContentUnion(root);
        contentW = Math.max(1, box.maxX - box.minX);
        contentH = Math.max(1, box.maxY - box.minY);
        if (contentH > safeH + 4) {
          root.setAttribute('data-studio-compact', 'p1');
          box = measureContentUnion(root);
          contentW = Math.max(1, box.maxX - box.minX);
          contentH = Math.max(1, box.maxY - box.minY);
        }
        if (contentH > safeH + 4) {
          applyPortraitFontFloor(root, portraitFontTargets, 0);
          decollidePortraitAbsoluteOverlays(root.querySelector('.h5-body') || root);
          box = measureContentUnion(root);
          contentW = Math.max(1, box.maxX - box.minX);
          contentH = Math.max(1, box.maxY - box.minY);
        }
        if (contentH > safeH + 4) {
          root.setAttribute('data-studio-compact', 'p2');
          box = measureContentUnion(root);
          contentW = Math.max(1, box.maxX - box.minX);
          contentH = Math.max(1, box.maxY - box.minY);
        }
      }

      var portraitUndersized =
        isPortrait &&
        contentW > 40 &&
        contentH > 40 &&
        contentW < safeW * 0.90 &&
        contentH < safeH * 0.74;

      var needsFit =
        useCanonicalPortrait ||
        (!hasNativeHybrid && isPortrait) ||
        portraitUndersized ||
        box.minX < padX - 2 ||
        box.maxX > baseW - padX + 2 ||
        box.minY < padTop - 2 ||
        box.maxY > baseH - subtitleReserve + 2 ||
        contentW > safeW ||
        contentH > safeH;

      if (!needsFit) {
        if (window.FlowLayout && typeof window.FlowLayout.refresh === 'function') {
          window.FlowLayout.refresh();
        }
        return;
      }

      var maxScale = portraitUndersized ? 1.22 : 1;
      var fitScale = Math.min(maxScale, safeW / contentW, safeH / contentH);
      fitScale = Math.max(0.42, fitScale);
      var finalScale = fitScale * vpScale;

      var rr = root.getBoundingClientRect();
      var scaledW = contentW * fitScale;
      var scaledH = contentH * fitScale;
      var targetLeft = (padX + (safeW - scaledW) / 2) * vpScale;
      // On 9:16 hybrid stages, keep .h5-hdr anchored near top while .h5-body centers & breathes in the middle.
      // Only add top cushion from leftover vertical slack so dense slides never get pushed down into the subtitle pill,
      // and clamp transient GSAP negative-y offsets so entrance animations never shove the whole header downward!
      var portraitSlack = Math.max(0, safeH - scaledH);
      var targetTop = (isPortrait && hasNativeHybrid)
        ? (padTop + Math.min(22, portraitSlack * 0.35)) * vpScale
        : (padTop + Math.max(0, (safeH - scaledH) * (isPortrait ? 0.30 : 0.38))) * vpScale;
      var fitMinX = (isPortrait && hasNativeHybrid) ? Math.max(rr.left, box.minX) : box.minX;
      var fitMinY = (isPortrait && hasNativeHybrid) ? Math.max(rr.top + 8, box.minY) : box.minY;
      var tx = targetLeft - rr.left - (fitMinX - rr.left) * finalScale;
      var ty = targetTop - rr.top - (fitMinY - rr.top) * finalScale;

      // Make root background transparent so full-bleed theme gradient+grid on body stays 100% seamless!
      root.style.setProperty('background', 'transparent', 'important');
      root.style.setProperty('background-image', 'none', 'important');
      root.style.setProperty('transform-origin', '0 0', 'important');
      root.style.setProperty('transform', 'translate(' + tx.toFixed(1) + 'px, ' + ty.toFixed(1) + 'px) scale(' + finalScale.toFixed(4) + ')', 'important');
      if (window.FlowLayout && typeof window.FlowLayout.refresh === 'function') {
        window.FlowLayout.refresh();
      }
      refreshDynamicCharts();
    } catch (e) {}
  }

  function refreshDynamicCharts() {
    try {
      if (window.echarts && typeof window.echarts.getInstanceByDom === 'function') {
        var ecNodes = document.querySelectorAll('[_echarts_instance_], .chart-container, [id*="chart"]');
        for (var i = 0; i < ecNodes.length; i++) {
          var inst = window.echarts.getInstanceByDom(ecNodes[i]);
          if (inst && typeof inst.resize === 'function') {
            inst.resize();
          }
        }
      }
      if (window.Chart && window.Chart.instances) {
        var cInsts = window.Chart.instances;
        Object.keys(cInsts).forEach(function(k) {
          if (cInsts[k] && typeof cInsts[k].resize === 'function') cInsts[k].resize();
        });
      }
      var simCanvases = document.querySelectorAll('.h5-sim-pane canvas, .h5-body canvas');
      for (var c = 0; c < simCanvases.length; c++) {
        var cv = simCanvases[c];
        if (cv.classList && cv.classList.contains('sv-canvas')) continue;
        var pEl = cv.parentElement;
        if (!pEl || pEl.clientWidth < 80) continue;
        var wMismatch = Math.abs(cv.clientWidth - pEl.clientWidth) > 16;
        if ((cv.height < 20 || wMismatch) && pEl.clientHeight >= 80 && !window.__studioResizingCanvas) {
          window.__studioResizingCanvas = true;
          cv.style.maxWidth = '100%';
          try { window.dispatchEvent(new Event('resize')); } catch (_) {}
          window.__studioResizingCanvas = false;
          break;
        }
      }
    } catch (_) {}
  }

  var _autoFitObserved = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
  var _SVG_SHAPES_SEL = 'circle, ellipse, foreignObject, image, line, path, polygon, polyline, rect, text, use';
  var _SVG_DEFS_SEL = 'clipPath, defs, marker, mask, pattern, symbol';

  // Separate a simple, static SVG label from a mounted illustration. Keep
  // coordinates and transforms on the drawing intact, including during seeking.
  function clearSpriteLabels(svg) {
    var assets = Array.from(svg.querySelectorAll('[data-scene-asset]'));
    if (!assets.length || assets.length > 64) return;
    var labels = Array.from(svg.querySelectorAll('text')).filter(function(e) {
      return !e.closest('defs,marker,clipPath,[data-scene-asset]') && e.ownerSVGElement===svg;
    });
    if (labels.length > 120) return;
    var sprites = assets.map(function(e){return e.getBoundingClientRect();});
    var frame = svg.getBoundingClientRect();
    labels.forEach(function(e) {
      if (e.children.length || e.hasAttribute('dy') || e.hasAttribute('transform') || e.style.transform) return;
      var m=e.getScreenCTM(), r=e.getBoundingClientRect();
      if (!m || m.d<=0 || Math.abs(m.b)+Math.abs(m.c)>.001 || r.height<2) return;
      function near(b) {
        return b.width && b.height && Math.min(b.right,r.right)-Math.max(b.left,r.left)>2;
      }
      var hits=sprites.filter(function(b){
        return near(b) && b.height<frame.height*.45 && Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>r.height*.25;
      });
      if (!hits.length) return;
      var obstacles=sprites.concat(labels.filter(function(l){return l!==e;}).map(function(l){return l.getBoundingClientRect();})).filter(near);
      var gap=r.height*.23;
      var offsets=[];
      hits.forEach(function(b){offsets.push(b.top-r.bottom-gap,b.bottom-r.top+gap);});
      offsets.sort(function(a,b){return Math.abs(a)-Math.abs(b);});
      var shift=offsets.find(function(d){
        return Math.abs(d)<r.height*3 && r.top+d>=frame.top && r.bottom+d<=frame.bottom &&
          !obstacles.some(function(b){return b.top<r.bottom+d+gap*.8 && b.bottom>r.top+d-gap*.8;});
      });
      if (shift) e.setAttribute('dy',(shift/m.d).toFixed(3));
    });
  }
  function autoFitSvg(svgEl, opts) {
    try {
      if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') return false;
      if (svgEl.hasAttribute('data-vendor-viz') || (svgEl.classList && (svgEl.classList.contains('mathviz-auto-svg') || svgEl.classList.contains('sketchviz-auto-svg')))) {
        return false;
      }
      if (!svgEl.hasAttribute('data-orig-viewbox')) {
        svgEl.setAttribute('data-orig-viewbox', svgEl.getAttribute('viewBox') || '');
      }
      if (svgEl.style.overflow !== 'visible') {
        svgEl.style.setProperty('overflow', 'visible', 'important');
      }
      var shapes = svgEl.querySelectorAll(_SVG_SHAPES_SEL);
      if (!shapes.length || shapes.length > 2048) return false;
      var rootCtm = svgEl.getScreenCTM && svgEl.getScreenCTM();
      if (!rootCtm) return false;
      var invCtm;
      try { invCtm = rootCtm.inverse(); } catch (_) { return false; }

      clearSpriteLabels(svgEl);
      // A bar may enter from far outside its clip. Its offscreen animation
      // must not shrink the illustration. Reserve the full clip throughout
      // playback, including when the revealed area is still zero.
      var clipBounds = new Map();
      function clipFrame(group) {
        if (clipBounds.has(group)) return clipBounds.get(group);
        clipBounds.set(group, null);
        var ref = group.getAttribute('clip-path') || '';
        if (ref.indexOf('url(#') !== 0 || !ref.endsWith(')')) return null;
        var clip = svgEl.ownerDocument.getElementById(ref.slice(5,-1));
        if (!clip || clip.localName !== 'clipPath' || clip.getAttribute('clipPathUnits') === 'objectBoundingBox'
            || clip.hasAttribute('transform') || clip.childElementCount !== 1) return null;
        var r = clip.firstElementChild;
        if (r.localName !== 'rect' || r.hasAttribute('transform')) return null;
        var m = group.getScreenCTM();
        if (!m || m.b || m.c || m.a<=0 || m.d<=0) return null;
        var width = r.width.baseVal.value*m.a, height = r.height.baseVal.value*m.d;
        if (!width || !height) return null;
        var left = r.x.baseVal.value*m.a+m.e, top = r.y.baseVal.value*m.d+m.f;
        var bounds = {left:left, top:top, right:left+width, bottom:top+height, width:width, height:height};
        clipBounds.set(group,bounds);
        return bounds;
      }
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      var counted = 0;
      for (var i = 0; i < shapes.length; i++) {
        var sh = shapes[i];
        if (sh.closest && sh.closest(_SVG_DEFS_SEL)) continue;
        var cs = getComputedStyle(sh);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        var clipped = sh.closest('g[clip-path]');
        var rect = (clipped && clipFrame(clipped)) || sh.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        var stroke = cs.stroke === 'none' ? 0 : (parseFloat(cs.strokeWidth) || 0) / 2;
        var shCtm = stroke && cs.vectorEffect !== 'non-scaling-stroke' && sh.getScreenCTM ? sh.getScreenCTM() : null;
        var tagL = (sh.localName || sh.tagName || '').toLowerCase();
        var miter = cs.strokeLinejoin === 'miter' && /^(path|polygon|polyline)$/.test(tagL)
          ? Math.max(1, Math.min(4, parseFloat(cs.strokeMiterlimit) || 1))
          : Math.SQRT2;
        var padScreenX = stroke * miter * (shCtm ? Math.hypot(shCtm.a, shCtm.c) : 1);
        var padScreenY = stroke * miter * (shCtm ? Math.hypot(shCtm.b, shCtm.d) : 1);
        var sMinX = rect.left - padScreenX;
        var sMinY = rect.top - padScreenY;
        var sMaxX = rect.right + padScreenX;
        var sMaxY = rect.bottom + padScreenY;
        var corners = [
          [sMinX, sMinY],
          [sMaxX, sMinY],
          [sMinX, sMaxY],
          [sMaxX, sMaxY],
        ];
        for (var ci = 0; ci < 4; ci++) {
          var ux = invCtm.a * corners[ci][0] + invCtm.c * corners[ci][1] + invCtm.e;
          var uy = invCtm.b * corners[ci][0] + invCtm.d * corners[ci][1] + invCtm.f;
          if (Number.isFinite(ux) && Number.isFinite(uy)) {
            if (ux < minX) minX = ux;
            if (uy < minY) minY = uy;
            if (ux > maxX) maxX = ux;
            if (uy > maxY) maxY = uy;
          }
        }
        counted++;
      }
      if (!counted || !Number.isFinite(minX) || maxX <= minX || maxY <= minY) return false;
      // Reserve the authored animation range for repeated movable objects
      // (counting pieces, moving bars). Fitting the first frame alone can
      // send the last pieces outside the portrait viewport after a seek.
      if (window.innerHeight > window.innerWidth && counted >= 5) {
        var orig = (svgEl.getAttribute('data-orig-viewbox') || '').trim().split(/[ ,]+/).map(Number);
        if (orig.length === 4 && orig[2] > 0 && orig[2] <= (maxX-minX) * 1.45 &&
            svgEl.querySelectorAll('rect[x],circle[cx]').length >= 5) {
          // Aligned tracks already bound every value on a horizontal scale.
          // Reserving their authored outer gutter again shrinks portrait charts.
          var tracks=Array.from(svgEl.querySelectorAll('rect[x][width][height]')).filter(function(e){
            var w=Number(e.getAttribute('width')), h=Number(e.getAttribute('height'));
            return !e.closest('defs,clipPath,mask') && w>=orig[2]*.6 && h>0 && w>4*h;
          });
          var aligned=tracks.some(function(a,i){
            return tracks.slice(i+1).some(function(b){
              return a.getAttribute('x')===b.getAttribute('x') && a.getAttribute('width')===b.getAttribute('width')
                && a.getAttribute('y')!==b.getAttribute('y');
            });
          });
          if (!aligned || svgEl.querySelector('animateMotion,animateTransform,animate[attributeName="x"]')) {
            minX = Math.min(minX, orig[0]);
            maxX = Math.max(maxX, orig[0]+orig[2]);
          }
        }
      }
      var rawW = maxX - minX;
      var rawH = maxY - minY;
      var pad = (opts && typeof opts.padding === 'number')
        ? opts.padding
        : Math.max(10, Math.min(28, Math.min(rawW, rawH) * 0.045));
      var vbX = (minX - pad).toFixed(1);
      var vbY = (minY - pad).toFixed(1);
      var vbW = (rawW + pad * 2).toFixed(1);
      var vbH = (rawH + pad * 2).toFixed(1);
      var nextVb = vbX + ' ' + vbY + ' ' + vbW + ' ' + vbH;
      if (svgEl.getAttribute('viewBox') !== nextVb) {
        svgEl.setAttribute('viewBox', nextVb);
      }
      if (svgEl.getAttribute('preserveAspectRatio') !== 'xMidYMid meet') {
        svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      }
      if (svgEl.getAttribute('data-autofit-ready') !== '1') {
        svgEl.setAttribute('data-autofit-ready', '1');
      }

      if (_autoFitObserved && !_autoFitObserved.has(svgEl) && typeof MutationObserver !== 'undefined') {
        _autoFitObserved.add(svgEl);
        var refitTimer = null;
        var obs = new MutationObserver(function() {
          if (!svgEl.isConnected) return;
          // Continuous GSAP x/y updates must not postpone fitting until
          // playback stops. Coalesce mutations without starving refits.
          if (refitTimer) return;
          refitTimer = setTimeout(function() {
            refitTimer = null;
            if (svgEl.isConnected) autoFitSvg(svgEl, opts);
          }, 24);
        });
        // Observe ONLY geometry/DOM-content changes — never viewBox/style/opacity/transform/dash animations
        obs.observe(svgEl, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: ['d', 'points', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2'],
        });
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function autoFitAllSvgs() {
    try {
      var list = document.querySelectorAll('svg[data-autofit="1"]');
      for (var i = 0; i < list.length; i++) {
        autoFitSvg(list[i]);
      }
    } catch (_) {}
  }

  window.StageKit = window.StageKit || {};
  window.StageKit.autoFitSvg = autoFitSvg;
  window.StageKit.autoFitAll = autoFitAllSvgs;

  window.__studioRefit = fitStage;
  function scheduleFit() {
    setTimeout(function() { autoFitAllSvgs(); fitStage(); }, 45);
    setTimeout(function() { autoFitAllSvgs(); fitStage(); }, 180);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function() { autoFitAllSvgs(); fitStage(); }).catch(function() {});
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleFit);
  } else {
    scheduleFit();
  }
  var resizeTimer = null, fitFrame = 0;
  function onViewportChange() {
    clearTimeout(resizeTimer);
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(function() {
      fitStage();
      // The first pass may have restacked chart panels and changed their size.
      resizeTimer = setTimeout(function(){ autoFitAllSvgs(); fitStage(); }, 80);
    });
  }
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('message', function(e) {
    if (e && e.data && e.data.type === 'studio-refit') onViewportChange();
  });
})();
</script>`;

  let themedHtml = safeHtml;
  const hasSeamlessCanvasEngine = /\b(?:Cad3DViz|Cyber3DViz|ThreeViz|TactileViz)\s*\./.test(safeHtml);
  const isSeamlessSimCanvas =
    Boolean(opts?.simPhaseStarts && opts.simPhaseStarts.length > 0) || hasSeamlessCanvasEngine;
  const seamlessStudioBg = theme.isDark
    ? theme.id === 'midnight-tech'
      ? '#0B1222'
      : '#111317'
    : theme.id === 'cream-editorial'
      ? '#F6F5F0'
      : '#F8FAFC';
  const dnaSpec = opts?.channelDnaId ? CHANNEL_DNA_SPECS[opts.channelDnaId] : undefined;
  const surfaceMode = dnaSpec?.surfaceMode ?? 'tech-grid';
  const surfaceBgImage = isSeamlessSimCanvas
    ? 'none'
    : surfaceMode === 'clean-paper' || surfaceMode === 'editorial-rules'
      ? `radial-gradient(circle at 82% 16%, ${effAccent}14 0%, transparent 48%), linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 58%, ${theme.bgBottom} 100%)`
      : surfaceMode === 'dot-lab'
        ? `radial-gradient(${theme.gridColor} 1.25px, transparent 1.25px), linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 58%, ${theme.bgBottom} 100%)`
        : `linear-gradient(${theme.gridColor} 1px, transparent 1px), linear-gradient(90deg, ${theme.gridColor} 1px, transparent 1px), linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 58%, ${theme.bgBottom} 100%)`;
  const surfaceBgSize = isSeamlessSimCanvas
    ? 'auto'
    : surfaceMode === 'clean-paper' || surfaceMode === 'editorial-rules'
      ? '100% 100%, 100% 100%'
      : surfaceMode === 'dot-lab'
        ? '26px 26px, 100% 100%'
        : '36px 36px, 36px 36px, 100% 100%';
  const stageBodyFont = dnaSpec?.bodyFont ?? '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const stageHeadingFont = dnaSpec?.headingFont ?? stageBodyFont;
  const dnaShellCss =
    dnaSpec?.headerStyle === 'editorial-economist'
      ? `
  /* Channel DNA: The Economist / Bloomberg Editorial Finance (clean single-divider header, no redundant top bars) */
  .h5-hdr { width: 100%; max-width: 920px; align-items: flex-start !important; text-align: left !important; border-top: none !important; padding-top: 0; border-bottom: 1px solid ${theme.isDark ? 'rgba(148,163,184,0.20)' : 'rgba(15,23,42,0.13)'}; padding-bottom: 10px; gap: 4px; }
  .h5-badge { border-radius: 3px !important; border: none !important; background: transparent !important; padding: 0 !important; color: ${effAccent} !important; letter-spacing: 0.12em !important; }
  .h5-title { font-family: ${stageHeadingFont} !important; font-weight: 800 !important; letter-spacing: -0.02em !important; }
  .h5-card { border-radius: 8px !important; box-shadow: none !important; }`
      : dnaSpec?.headerStyle === 'language-friendly'
        ? `
  /* Channel DNA: Duolingo / HelloChinese Language Studio */
  body, .h5-stage, .h5-hdr, .h5-badge, .h5-card, .h5-card-head, .h5-card-sub, .lang-tile, .lang-bubble, .vocab-card, .vs-split { font-family: ${stageBodyFont} !important; }
  .hanzi-char { font-family: "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", "PingFang SC", "Microsoft YaHei", serif !important; }
  .h5-hdr { width: 100%; max-width: 920px; align-items: flex-start !important; text-align: left !important; gap: 6px; }
  .h5-badge { border-radius: 10px !important; padding: 5px 14px !important; background: ${effAccent}1F !important; border: 1.5px solid ${effAccent}55 !important; font-weight: 800 !important; }
  .h5-title { font-family: ${stageHeadingFont} !important; font-weight: 800 !important; }
  .h5-card { border-radius: 18px !important; border-width: 1.5px !important; overflow: hidden !important; background-clip: padding-box; }`
        : dnaSpec?.headerStyle === 'design-gallery'
          ? `
  /* Channel DNA: Behance / Bauhaus Design Atelier */
  .h5-hdr { width: 100%; max-width: 920px; align-items: flex-start !important; text-align: left !important; border-bottom: 1.5px solid ${theme.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.18)'}; padding-bottom: 10px; gap: 4px; }
  .h5-badge { border-radius: 2px !important; padding: 3px 9px !important; letter-spacing: 0.14em !important; }
  .h5-card { border-radius: 8px !important; }`
          : dnaSpec?.headerStyle === 'tourism-postcard'
            ? `
  /* Channel DNA: NatGeo / Condé Nast Traveler */
  .h5-hdr { width: 100%; max-width: 920px; align-items: center !important; border-bottom: 1px solid ${effAccent}44; padding-bottom: 10px; }
  .h5-title { font-family: ${stageHeadingFont} !important; font-weight: 800 !important; }
  .h5-card { border-radius: 18px !important; }`
            : dnaSpec?.headerStyle === 'law-statute'
              ? `
  /* Channel DNA: Vox History / Legal Statute */
  .h5-hdr { width: 100%; max-width: 920px; align-items: flex-start !important; text-align: left !important; border-left: 5px solid ${effAccent}; padding-left: 14px; }
  .h5-badge { border-radius: 2px !important; background: transparent !important; border: none !important; padding: 0 !important; }
  .h5-title { font-family: ${stageHeadingFont} !important; }
  .h5-card { border-radius: 6px !important; }`
              : dnaSpec?.headerStyle === 'medical-stripe'
                ? `
  /* Channel DNA: Osmosis / BioRender Medical Lab */
  .h5-hdr { width: 100%; max-width: 920px; align-items: flex-start !important; text-align: left !important; border-left: 4px solid ${effAccent}; padding-left: 14px; }
  .h5-card { border-radius: 18px !important; }`
                : dnaSpec?.headerStyle === 'civil-titleblock'
                  ? `
  /* Channel DNA: ArchDaily / Civil Drafting */
  .h5-hdr { width: 100%; max-width: 920px; align-items: flex-start !important; text-align: left !important; border-bottom: 2px solid ${effAccent}66; padding-bottom: 8px; }
  .h5-badge { border-radius: 3px !important; font-family: ui-monospace, SFMono-Regular, monospace !important; }
  .h5-card { border-radius: 6px !important; }`
                  : '';

  // Universal layout safety-net CSS + full-bleed seamless body background (for ALL themes including cream-editorial!)
  const layoutSafetyCss = `<style id="studio-layout-safety">
  @layer studio-reset, studio-stagekit, scene-custom;
  :root {
    --st-bg: ${theme.bgMid};
    --st-bg-top: ${theme.bgTop};
    --st-bg-bottom: ${theme.bgBottom};
    --st-surface: ${theme.isDark ? 'rgba(15,23,42,0.82)' : '#FFFFFF'};
    --st-surface-soft: ${theme.isDark ? 'rgba(30,41,59,0.48)' : 'rgba(255,255,255,0.58)'};
    --st-surface-elevated: ${theme.isDark ? 'rgba(30,41,59,0.92)' : '#FFFDF9'};
    --st-ink: ${theme.inkPrimary};
    --st-muted: ${theme.inkSecondary};
    --st-border: ${theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.13)'};
    --st-accent: ${effAccent};
    --st-accent-2: ${effAccent2};
    --st-good: ${theme.isDark ? '#34D399' : '#059669'};
    --st-warn: ${theme.isDark ? '#FBBF24' : '#D97706'};
    --st-bad: ${theme.isDark ? '#F87171' : '#DC2626'};
    --st-font-head: ${stageHeadingFont};
    --st-font-body: ${stageBodyFont};
  }
  /* A generated caption can carry ink from the theme used during authoring. */
  .h5-stage .h5-body > .st-caption {
    color: ${theme.inkSecondary};
    background-color: ${theme.bgMid};
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    --accent: ${effAccent};
    --accent2: ${effAccent2};
    --primary: ${effAccent};
    --secondary: ${effAccent2};
    width: 100vw;
    height: 100vh;
    margin: 0;
    padding: 0;
    overflow: hidden !important;
  }
  html:not([data-dsl-skin]), body:not([data-dsl-skin]) {
    background-color: ${opts?.cinemaShell ? 'transparent' : theme.bgMid} !important;
    color: ${theme.inkPrimary};
    background-image: ${opts?.cinemaShell ? 'none' : surfaceBgImage} !important;
    background-size: ${opts?.cinemaShell ? 'auto' : surfaceBgSize} !important;
  }
  /* A fallback must not override the author's own size budget for labels and captions. */
  :where(svg[viewBox]) { max-width: 100%; max-height: 100%; }
  .w-full { width: 100%; } .h-full { height: 100%; }
  .max-w-5xl { max-width: 1024px; } .max-w-4xl { max-width: 896px; }
  .flex { display: flex; } .flex-col { flex-direction: column; }
  .flex-1 { flex: 1 1 0%; min-height: 0; min-width: 0; }
  .grid { display: grid; }
  .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }
  .col-span-4 { grid-column: span 4 / span 4; }
  .col-span-5 { grid-column: span 5 / span 5; }
  .col-span-6 { grid-column: span 6 / span 6; }
  .col-span-7 { grid-column: span 7 / span 7; }
  .col-span-8 { grid-column: span 8 / span 8; }
  .gap-6 { gap: 20px; } .p-6 { padding: 20px; } .mt-2 { margin-top: 8px; } .text-right { text-align: right; }
  .items-center { align-items: center; } .items-start { align-items: flex-start; }
  .justify-center { justify-content: center; } .justify-between { justify-content: space-between; }
  .gap-1 { gap: 4px; } .gap-2 { gap: 8px; } .gap-3 { gap: 12px; } .gap-4 { gap: 16px; }
  .p-3 { padding: 12px; } .p-4 { padding: 16px; } .p-5 { padding: 20px; }
  .px-3 { padding-left: 12px; padding-right: 12px; } .py-1 { padding-top: 4px; padding-bottom: 4px; } .py-3 { padding-top: 12px; padding-bottom: 12px; }
  .my-2 { margin-top: 8px; margin-bottom: 8px; } .mt-4 { margin-top: 16px; } .mb-2 { margin-bottom: 8px; } .pb-2 { padding-bottom: 8px; }
  .space-y-2 > * + * { margin-top: 8px; } .space-y-3 > * + * { margin-top: 12px; }
  .rounded-lg { border-radius: 8px; } .rounded-xl { border-radius: 12px; } .rounded-full { border-radius: 9999px; }
  .text-xs { font-size: 12px; } .text-sm { font-size: 14px; } .text-lg { font-size: 18px; } .text-2xl { font-size: 24px; }
  .font-medium { font-weight: 500; } .font-semibold { font-weight: 600; } .font-bold { font-weight: 700; }
  .uppercase { text-transform: uppercase; } .tracking-wider { letter-spacing: 0.05em; }
  .katex { color: inherit; font-size: 1.04em; }

  /* === UNIVERSAL HYBRID RESPONSIVE KIT (16:9 Landscape <-> 9:16 Portrait Native Reflow!) === */
  .h5-stage {
    position: relative;
    width: 100vw;
    height: 100vh;
    padding: 22px 38px 78px 38px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    font-family: ${stageBodyFont};
    color: ${theme.inkPrimary};
  }
  .h5-hdr {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .h5-badge {
    display: inline-flex;
    align-items: center;
    padding: 4px 14px;
    border-radius: 999px;
    font-size: clamp(10px, 1.3vmin, 12px);
    font-weight: 800;
    letter-spacing: 0.07em;
    text-transform: none;
    border: 1px solid ${theme.accent}66;
    background: ${theme.accent}20;
    color: ${theme.accent};
  }
  .h5-title {
    margin: 0;
    font-size: clamp(20px, 3.1vmin, 28px);
    font-weight: 800;
    line-height: 1.2;
    letter-spacing: -0.015em;
    color: ${theme.inkPrimary};
  }
  :where(.h5-body) {
    position: relative;
    width: 100%;
    max-width: 920px;
    flex: 1 1 0%;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: safe center;
    gap: 14px;
  }
  .h5-grid-2 {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
    align-items: stretch;
  }
  .h5-grid-3 {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
    align-items: stretch;
  }
  .h5-split {
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    gap: 20px;
    align-items: safe center;
  }
  .h5-flow-row {
    width: 100%;
    display: flex;
    flex-direction: row;
    align-items: stretch;
    justify-content: center;
    gap: 14px;
  }
  .h5-flow-row > .h5-card { flex: 1 1 0%; min-width: 0; }
  .h5-arrow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    font-size: 22px;
    font-weight: 800;
    color: ${theme.accent};
    transition: transform 180ms ease;
  }
  .h5-card {
    position: relative;
    border-radius: 16px;
    padding: 16px 18px;
    border: 1px solid ${theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)'};
    background: ${theme.isDark ? 'rgba(15,23,42,0.78)' : 'rgba(255,255,255,0.92)'};
    box-shadow: ${theme.isDark ? '0 10px 28px rgba(0,0,0,0.34)' : '0 8px 24px rgba(15,23,42,0.08)'};
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow: hidden;
    min-width: 0;
  }
  .h5-card-head {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: clamp(14px, 2.0vmin, 17px);
    font-weight: 800;
    color: ${theme.inkPrimary};
  }
  .h5-card-sub {
    font-size: clamp(11px, 1.5vmin, 13px);
    line-height: 1.4;
    color: ${theme.inkSecondary};
  }
  .h5-code {
    margin: 0;
    padding: 9px 12px;
    border-radius: 10px;
    background: ${theme.isDark ? 'rgba(2,6,23,0.78)' : '#0F172A'};
    border: 1px solid rgba(148,163,184,0.18);
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: clamp(11px, 1.45vmin, 13px);
    line-height: 1.45;
    color: #E2E8F0;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .h5-code:has(br, div, p) {
    white-space: normal !important;
  }
  .h5-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    border-radius: 999px;
    font-size: clamp(11px, 1.45vmin, 13px);
    font-weight: 700;
  }
  .h5-svg-box {
    width: 100%;
    aspect-ratio: 4 / 3;
    max-height: 360px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .h5-svg-box > svg { width: 100%; height: 100%; display: block; }
  .flow-overlay {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    overflow: visible;
    z-index: 4;
  }
  /* === DOMAIN-NATIVE RESPONSIVE COMPONENT KITS (Language / Finance / Design / Tourism / Law) === */
  .lang-chat { width: 100%; max-width: 780px; display: flex; flex-direction: column; gap: 12px; }
  .lang-bubble { max-width: 78%; padding: 14px 18px; border-radius: 20px; border: 1.5px solid ${theme.isDark ? 'rgba(148,163,184,0.24)' : 'rgba(15,23,42,0.12)'}; background: ${theme.isDark ? 'rgba(30,41,59,0.88)' : '#FFFFFF'}; box-shadow: 0 6px 18px rgba(15,23,42,0.06); display: flex; flex-direction: column; gap: 4px; }
  .lang-bubble.left { align-self: flex-start; border-bottom-left-radius: 6px; }
  .lang-bubble.right { align-self: flex-end; border-bottom-right-radius: 6px; background: ${effAccent}18; border-color: ${effAccent}55; }
  .lang-lego-row { width: 100%; display: flex; flex-wrap: wrap; align-items: stretch; justify-content: center; gap: 12px; }
  .lang-tile { min-width: 110px; padding: 14px 20px; border-radius: 18px; border: 2px solid ${effAccent}44; background: ${theme.isDark ? 'rgba(30,41,59,0.86)' : '#FFFFFF'}; box-shadow: 0 6px 0 ${effAccent}28; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; text-align: center; }
  .hanzi-grid { position: relative; width: 220px; height: 220px; margin: 0 auto; border: 2.5px solid #DC2626; border-radius: 12px; background: ${theme.isDark ? 'rgba(30,41,59,0.85)' : '#FFFDF7'}; background-image: linear-gradient(to right, transparent 49.5%, rgba(220,38,38,0.32) 49.5%, rgba(220,38,38,0.32) 50.5%, transparent 50.5%), linear-gradient(to bottom, transparent 49.5%, rgba(220,38,38,0.32) 49.5%, rgba(220,38,38,0.32) 50.5%, transparent 50.5%); display: flex; align-items: center; justify-content: center; }
  .hanzi-char { font-family: "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", "PingFang SC", "Microsoft YaHei", serif !important; font-weight: 400; line-height: 1; }
  .vs-split { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; align-items: stretch; }
  .vocab-card { border-radius: 22px; padding: 18px; border: 1.5px solid ${theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)'}; background: ${theme.isDark ? 'rgba(15,23,42,0.82)' : '#FFFFFF'}; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px; }
  .t-account { width: 100%; max-width: 780px; border: 1.5px solid ${theme.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.2)'}; border-radius: 6px; overflow: hidden; background: ${theme.isDark ? 'rgba(15,23,42,0.82)' : '#FFFFFF'}; }
  .t-account-head { padding: 10px 16px; text-align: center; font-weight: 800; border-bottom: 2.5px solid ${effAccent}; font-family: ${stageHeadingFont}; }
  .t-account-cols { display: grid; grid-template-columns: 1fr 1fr; }
  .t-account-col { padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; }
  .t-account-col:first-child { border-right: 2px solid ${theme.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.22)'}; }
  .econ-kpi-grid { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
  .econ-matrix { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  .econ-ledger { width: 100%; border-collapse: collapse; font-size: clamp(12px, 1.6vmin, 14px); }
  .econ-ledger th, .econ-ledger td { padding: 10px 14px; border-bottom: 1px solid ${theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)'}; text-align: left; }
  .swatch-grid { width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  .itinerary-strip { width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
  .editorial-quote { width: 100%; padding: 18px 22px; border-left: 5px solid ${effAccent}; background: ${theme.isDark ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.88)'}; border-radius: 4px; }
  ${dnaShellCss}
  /* === CINEMATIC STAGEKIT (@layer studio-stagekit — ZERO !important Layout War!) === */
  @layer studio-stagekit {
    /* 1. frameless-canvas: Open-air 3Blue1Brown / Kurzgesagt stage — NO outer white box, NO 3-bullet side column! */
    .st-canvas {
      position: relative;
      width: 100%;
      flex: 1 1 0%;
      min-height: 0;
      background: transparent;
      border: none;
      box-shadow: none;
      padding: 2px 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: safe center;
      gap: 10px;
    }
    .st-canvas > svg {
      width: 100%;
      max-height: 365px;
      height: auto;
      display: block;
    }
    /* === 9-RAMP SEMANTIC SVG THEME (Auto Light/Dark WCAG Contrast + Guaranteed Vertical Centering!) === */
    svg[data-semantic-svg] text {
      dominant-baseline: central;
      font-family: var(--st-font-body);
    }
    svg text.st-t, svg text.st-th {
      font-size: 14px;
      fill: var(--st-ink);
    }
    svg text.st-th { font-weight: 700; }
    svg text.st-ts {
      font-size: 12px;
      fill: var(--st-muted);
    }
    svg .st-box {
      fill: var(--st-surface);
      stroke: var(--st-border);
      stroke-width: 1.25;
    }
    svg .st-arr {
      stroke: ${theme.isDark ? '#94A3B8' : '#475569'};
      stroke-width: 1.8;
      fill: none;
    }
    svg .st-leader {
      stroke: ${theme.isDark ? '#94A3B8' : '#64748B'};
      stroke-width: 1;
      stroke-dasharray: 4 3;
      fill: none;
    }
    svg .c-gray   { --c-fill: ${theme.isDark ? '#334155' : '#F1EFE8'}; --c-stroke: ${theme.isDark ? '#CBD5E1' : '#5F5E5A'}; --c-text: ${theme.isDark ? '#F1F5F9' : '#2C2C2A'}; }
    svg .c-blue   { --c-fill: ${theme.isDark ? '#1E3A5F' : '#E6F1FB'}; --c-stroke: ${theme.isDark ? '#7DD3FC' : '#185FA5'}; --c-text: ${theme.isDark ? '#E0F2FE' : '#0C447C'}; }
    svg .c-teal   { --c-fill: ${theme.isDark ? '#114B46' : '#E1F5EE'}; --c-stroke: ${theme.isDark ? '#5EEAD4' : '#0F6E56'}; --c-text: ${theme.isDark ? '#CCFBF1' : '#085041'}; }
    svg .c-coral  { --c-fill: ${theme.isDark ? '#5C2412' : '#FAECE7'}; --c-stroke: ${theme.isDark ? '#FDBA74' : '#993C1D'}; --c-text: ${theme.isDark ? '#FFEDD5' : '#712B13'}; }
    svg .c-pink   { --c-fill: ${theme.isDark ? '#601E38' : '#FBEAF0'}; --c-stroke: ${theme.isDark ? '#F9A8D4' : '#993556'}; --c-text: ${theme.isDark ? '#FCE7F3' : '#72243E'}; }
    svg .c-purple { --c-fill: ${theme.isDark ? '#352B75' : '#EEEDFE'}; --c-stroke: ${theme.isDark ? '#C4B5FD' : '#534AB7'}; --c-text: ${theme.isDark ? '#EDE9FE' : '#3C3489'}; }
    svg .c-green  { --c-fill: ${theme.isDark ? '#1E4620' : '#EAF3DE'}; --c-stroke: ${theme.isDark ? '#86EFAC' : '#3B6D11'}; --c-text: ${theme.isDark ? '#DCFCE7' : '#27500A'}; }
    svg .c-amber  { --c-fill: ${theme.isDark ? '#59330A' : '#FAEEDA'}; --c-stroke: ${theme.isDark ? '#FCD34D' : '#854F0B'}; --c-text: ${theme.isDark ? '#FEF3C7' : '#633806'}; }
    svg .c-red    { --c-fill: ${theme.isDark ? '#631D1D' : '#FCEBEB'}; --c-stroke: ${theme.isDark ? '#FCA5A5' : '#A32D2D'}; --c-text: ${theme.isDark ? '#FEE2E2' : '#791F1F'}; }
    svg :is(.c-gray,.c-blue,.c-teal,.c-coral,.c-pink,.c-purple,.c-green,.c-amber,.c-red) > :is(rect,circle,ellipse,polygon),
    svg :is(rect,circle,ellipse,polygon):is(.c-gray,.c-blue,.c-teal,.c-coral,.c-pink,.c-purple,.c-green,.c-amber,.c-red) {
      fill: var(--c-fill);
      stroke: var(--c-stroke);
    }
    svg :is(.c-gray,.c-blue,.c-teal,.c-coral,.c-pink,.c-purple,.c-green,.c-amber,.c-red) text {
      fill: var(--c-text);
    }
    .st-callouts,
    .st-float-tags {
      width: 100%;
      flex: 0 0 auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 18px;
      padding-top: 2px;
    }
    .st-tag {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 4px 12px;
      border-left: 3px solid var(--st-accent);
      background: var(--st-surface-soft);
      border-radius: 0 8px 8px 0;
      font-size: clamp(12.5px, 1.55vmin, 14px);
      font-weight: 600;
      color: var(--st-ink);
    }
    .st-caption {
      width: 100%;
      flex: 0 0 auto;
      text-align: center;
      font-size: clamp(13.5px, 1.68vmin, 15px);
      font-weight: 600;
      line-height: 1.38;
      color: var(--st-muted);
      padding-top: 2px;
    }

    /* 2. hero-stat-spotlight: Giant kinetic number / formula + live visual proof */
    .st-hero-grid {
      width: 100%;
      flex: 1 1 0%;
      min-height: 0;
      display: grid;
      grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
      gap: 28px;
      align-items: safe center;
    }
    .st-hero-focus {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: safe center;
      gap: 10px;
      padding: 6px 4px;
    }
    .st-hero-num {
      font-family: var(--st-font-head);
      font-size: clamp(44px, 7.4vmin, 72px);
      font-weight: 900;
      line-height: 1.04;
      letter-spacing: -0.03em;
      color: var(--st-accent);
      margin: 0;
    }
    .st-hero-unit {
      font-size: clamp(16px, 2.15vmin, 20px);
      font-weight: 800;
      line-height: 1.25;
      color: var(--st-ink);
      margin: 0;
    }
    .st-hero-thesis {
      font-size: clamp(13.5px, 1.7vmin, 15px);
      line-height: 1.44;
      color: var(--st-muted);
      border-left: 3.5px solid var(--st-accent);
      padding-left: 13px;
      margin: 2px 0 0;
    }
    .st-hero-proof {
      width: 100%;
      min-height: 290px;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: safe center;
    }

    /* 3. triptych-story-strip: 3 sequential visual story frames (01 -> 02 -> 03) */
    .st-triptych {
      width: 100%;
      flex: 1 1 0%;
      min-height: 0;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 18px;
      align-items: stretch;
    }
    .st-panel {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 9px;
      padding: 15px 16px 14px;
      border-radius: 16px;
      background: var(--st-surface-soft);
      border: 1px solid var(--st-border);
      min-width: 0;
    }
    .st-panel-step {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--st-accent);
    }
    .st-panel-viz {
      width: 100%;
      flex: 1 1 auto;
      min-height: 150px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .st-panel-viz > svg {
      width: 100%;
      max-height: 180px;
      height: auto;
      display: block;
    }
    .st-panel-title {
      font-size: clamp(15px, 1.95vmin, 17px);
      font-weight: 800;
      line-height: 1.25;
      color: var(--st-ink);
      margin: 0;
    }
    .st-panel-sub {
      font-size: clamp(12.5px, 1.55vmin, 14px);
      line-height: 1.38;
      color: var(--st-muted);
      margin: 0;
    }

    /* 4. split-arena-contrast: 50/50 direct visual confrontation */
    .st-arena {
      width: 100%;
      flex: 1 1 0%;
      min-height: 295px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
      align-items: stretch;
    }
    .st-arena:not(:has(> :nth-child(2))) {
      display: flex;
      flex-direction: column;
      justify-content: safe center;
    }

    /* 5. journey-timeline: Open horizontal causal progression / cycle */
    .st-timeline {
      width: 100%;
      flex: 1 1 0%;
      min-height: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: safe center;
      gap: 14px;
      background: transparent;
    }
    .st-timeline > svg,
    .st-canvas > svg {
      max-height: 100%;
      max-width: 100%;
      flex: 1 1 0%;
      min-height: 0;
    }

    /* 6. editorial-takeaway: Closing core maxim + 3 clean unboxed anchors */
    .st-takeaway {
      width: 100%;
      flex: 1 1 0%;
      display: flex;
      flex-direction: column;
      justify-content: safe center;
      gap: 22px;
    }
    .st-maxim {
      width: 100%;
      padding: 16px 22px;
      border-left: 5px solid var(--st-accent);
      background: var(--st-surface-soft);
      border-radius: 0 14px 14px 0;
      font-family: var(--st-font-head);
      font-size: clamp(18.5px, 2.6vmin, 24px);
      font-weight: 800;
      line-height: 1.34;
      color: var(--st-ink);
    }
    .st-anchors {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
      align-items: start;
    }
    .st-anchor-item {
      padding-top: 12px;
      border-top: 2.5px solid var(--st-accent);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .st-anchor-title {
      font-size: clamp(15px, 1.95vmin, 17px);
      font-weight: 800;
      color: var(--st-ink);
      margin: 0;
    }
    .st-anchor-sub {
      font-size: clamp(13px, 1.6vmin, 14.5px);
      line-height: 1.4;
      color: var(--st-muted);
      margin: 0;
    }

    /* 7. teaching-workbench open notes (zero heavy card borders) */
    .st-workbench {
      width: 100%;
      flex: 1 1 0%;
      min-height: 0;
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
      gap: 22px;
      align-items: safe center;
    }
    .st-note {
      padding-left: 13px;
      border-left: 3px solid var(--st-accent);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .st-note-title {
      font-size: clamp(14.5px, 1.9vmin, 16.5px);
      font-weight: 800;
      color: var(--st-ink);
      margin: 0;
    }
    .st-note-sub {
      font-size: clamp(13px, 1.6vmin, 14.2px);
      line-height: 1.42;
      color: var(--st-muted);
      margin: 0;
    }

    @media (max-aspect-ratio: 1 / 1) {
      .st-canvas {
        flex: 0 0 auto;
        min-height: 280px;
      }
      .st-canvas:has(> [data-threeviz-el]) {
        min-height: 360px;
      }
      .st-canvas > svg {
        max-height: 410px;
      }
      .st-callouts,
      .st-float-tags {
        flex-direction: column;
        align-items: stretch;
        gap: 10px;
      }
      .st-tag {
        font-size: 15px;
        padding: 7px 13px;
      }
      .st-caption {
        font-size: 15.5px;
      }
      .st-hero-grid,
      .st-workbench,
      .st-anchors {
        grid-template-columns: 1fr;
        gap: 16px;
      }
      .st-arena:has(> :nth-child(2)) {
        grid-template-columns: 1fr;
        gap: 14px;
      }
      .st-hero-num {
        font-size: 52px;
      }
      .st-hero-unit {
        font-size: 19px;
      }
      .st-hero-thesis {
        font-size: 15.5px;
      }
      .st-triptych {
        display: grid;
        grid-template-columns: 1fr;
        flex-direction: column;
        gap: 12px;
        width: 100%;
      }
      .st-triptych > .st-panel {
        width: 100%;
        min-width: 0;
        padding: 12px 14px;
      }
      .st-triptych > .st-panel svg {
        max-height: 112px;
        width: auto;
        max-width: 100%;
      }
      .st-panel:has(.st-panel-viz) {
        display: grid;
        grid-template-columns: 148px minmax(0, 1fr);
        grid-template-rows: auto auto auto;
        column-gap: 14px;
        row-gap: 4px;
        align-items: center;
        padding: 13px 14px;
      }
      .st-panel:has(.st-panel-viz) .st-panel-viz {
        grid-column: 1;
        grid-row: 1 / span 3;
        min-height: 98px;
        margin-bottom: 0;
      }
      .st-panel:has(.st-panel-viz) .st-panel-step {
        position: static;
        top: auto;
        right: auto;
        left: auto;
        justify-self: start;
      }
      .st-panel:has(.st-panel-viz) .st-panel-step,
      .st-panel:has(.st-panel-viz) .st-panel-title,
      .st-panel:has(.st-panel-viz) .st-panel-sub {
        grid-column: 2;
      }
      .st-panel-title,
      .st-anchor-title,
      .st-note-title {
        font-size: 18px;
      }
      .st-panel-sub,
      .st-anchor-sub,
      .st-note-sub {
        font-size: 15px;
      }
      .st-maxim {
        font-size: 20px;
      }
    }
  }
  @media (max-aspect-ratio: 1 / 1) {
    .vs-split, .econ-kpi-grid, .econ-matrix, .swatch-grid, .itinerary-strip { grid-template-columns: 1fr !important; }
    .lang-bubble { max-width: 92%; }
    .h5-stage {
      padding: 46px 22px 132px 22px;
      gap: 18px;
      justify-content: center;
    }
    .h5-title {
      font-size: clamp(22px, 4.4vw, 30px);
    }
    .h5-badge {
      font-size: 12px;
    }
    .h5-grid-2,
    .h5-grid-3,
    .h5-split {
      grid-template-columns: 1fr !important;
      gap: 16px;
    }
    .h5-stage pre,
    .h5-stage code {
      max-width: 100% !important;
      white-space: pre-wrap !important;
      word-break: break-word !important;
      overflow-x: hidden !important;
    }
    .h5-body > *,
    .h5-split > *,
    .h5-grid-2 > * {
      min-width: 0 !important;
      max-width: 100% !important;
    }
    .h5-flow-row {
      flex-direction: column !important;
      gap: 12px;
    }
    .h5-arrow {
      transform: rotate(90deg);
      margin: -2px 0;
    }
    .h5-card {
      padding: 16px 18px;
      gap: 10px;
    }
    .h5-card-head {
      font-size: 17px;
    }
    .h5-card-sub {
      font-size: 13.5px;
    }
    .h5-code {
      font-size: 13.5px;
      padding: 11px 13px;
    }
    .h5-pill {
      font-size: 13px;
    }
    .h5-svg-box {
      max-height: 380px;
    }
  }
</style>`;
  themedHtml = /<head[^>]*>/i.test(themedHtml)
    ? themedHtml.replace(/<head([^>]*)>/i, `<head$1>${layoutSafetyCss}`)
    : `${layoutSafetyCss}${themedHtml}`;

  if (theme.id !== 'cream-editorial' && !opts?.cinemaShell) {
    const overrideCss = `
<style id="studio-theme-override">
  html, body {
    background: linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 58%, ${theme.bgBottom} 100%) !important;
    background-image: ${surfaceBgImage} !important;
    background-size: ${surfaceBgSize} !important;
    color: ${theme.inkPrimary} !important;
  }
  .stage, .h5-stage {
    background: transparent !important;
    color: ${theme.inkPrimary} !important;
  }
  .h-title, .title, h1, h2 {
    color: ${theme.inkPrimary} !important;
    -webkit-text-fill-color: ${theme.inkPrimary} !important;
    background-image: none !important;
    -webkit-background-clip: border-box !important;
  }
  .katex { color: inherit; font-size: 1.04em; }
  .pill { background: ${theme.accent}; color: ${theme.isDark ? '#0B1120' : '#FFFFFF'}; }
</style>`;

    if (/<\/head>/i.test(themedHtml)) {
      themedHtml = themedHtml.replace(/<\/head>/i, `${overrideCss}</head>`);
    } else {
      themedHtml = `${overrideCss}${themedHtml}`;
    }
  }

  // Late-cascade Hybrid Responsive lock: placed at the VERY END of <head> so LLM inline <style>
  // cannot accidentally break 16:9<->9:16 reflow, clip tall cards under .h5-hdr, or blow up card icons!
  const hybridLockCss = `
<style id="studio-hybrid-lock">
  /* Scale the complete model viewport so dimension lines and canvas text
     use the same coordinate system. Keep KaTeX script proportions intact. */
  .h5-body [data-three-model-status] { zoom: 1.3; }
  .h5-body [data-three-model-status] > div[data-threeviz-el] > div { font-size: 15px !important; }
  .h5-body .katex-display > .katex { font-size: max(1.21em, 24px) !important; }
  body:has(.h5-stage) {
    display: block !important;
  }
  .h5-stage {
    position: relative !important;
    inset: auto !important;
    top: auto !important;
    left: auto !important;
    right: auto !important;
    bottom: auto !important;
    transform: none !important;
    width: 100% !important;
    max-width: none !important;
    min-height: 100vh !important;
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    opacity: 1 !important;
    background: transparent !important;
    border: none !important;
    box-shadow: none !important;
    justify-content: safe center !important;
    padding: 14px 20px 84px 20px !important;
    gap: 11px !important;
  }
  /* Prevent ANY stage shell container from overflowing upward onto .h5-hdr when content is tall */
  .h5-body, .st-canvas, .st-arena:not(:has(> :nth-child(2))), .st-timeline, .st-takeaway, .st-hero-proof, .st-hero-focus {
    justify-content: safe center !important;
  }
  .st-hero-grid, .st-workbench {
    align-items: safe center !important;
  }
  /* A return shot answers the opening question. If it pairs a standalone
     illustration with a worked panel, read the illustration first. Never
     reorder steps, controls or two sides of a like-for-like comparison. */
  body[data-director-version="2"][data-lecture-shot$=" return"]
    .st-canvas > div:first-child:is(:only-child,:has(+ .st-caption:last-child)):has(> div:first-child > [data-cue]:not(:first-child)):not(:has(button,input,select,[data-step],[data-learning-phase]))
    > div:nth-child(2):last-child:has(> svg[viewBox]:only-child) {
      order: -1;
  }
  /* A compact rule under a demo tends to make two narrow, centred
     slides in succession. Let the takeaway occupy its own column on wide
     screens and retain the reading order in a single column on phones. */
  @media (min-aspect-ratio: 4/3) {
    body[data-director-version="2"][data-lecture-shot$=" return"]
      .st-canvas:has(> [data-cue]:first-child + [data-cue]:last-child > span[data-color-role]):not(:has(input,button,select)) {
      display: grid !important;
      grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr) !important;
      align-items: safe center !important;
      gap: 24px !important;
    }
  }
  /* Generated two-panel layouts can set a centred auto row with higher
     specificity. Reserve the calculation's height before sizing its plot,
     even when an animated SVG changes its intrinsic ratio during seek. */
  @media (min-aspect-ratio: 1/1) {
    html body .h5-stage[data-shell] .h5-body > .st-hero-grid:has(> .st-hero-proof > :not(:first-child):last-child > svg[viewBox]:only-child) {
      grid-template-rows: minmax(0,1fr) !important;
      align-items: safe center !important;
    }
    .st-hero-grid > .st-hero-proof:has(> :not(:first-child):last-child > svg[viewBox]:only-child) {
      align-self: stretch;
      min-height: 0;
    }
    .st-hero-proof > :not(:first-child):last-child:has(> svg[viewBox]:only-child) {
      min-height: 0;
      flex: 0 1 auto;
    }
    .st-hero-proof > :not(:first-child):last-child > svg[viewBox]:only-child {
      max-height: 100% !important;
    }
  }
  .st-arena {
    min-height: 0 !important;
  }
  /* A wrapped diagram can retain its intrinsic height after the main
     region shrinks for the caption. Constrain the single artwork wrapper
     rather than scaling down the whole stage or clipping its label. */
  .h5-body:has(> .st-caption) > .st-canvas:has(> div:only-child > svg[viewBox]:only-child) {
    padding-block: 0 !important;
  }
  .h5-body:has(> .st-caption) > .st-canvas > div:only-child:has(> svg[viewBox]:only-child),
  .h5-body:has(> .st-caption) > .st-canvas > div:only-child > svg[viewBox]:only-child {
    height: 100% !important;
    min-height: 0 !important;
    max-height: 100% !important;
  }
  /* A centred flex column can shrink to the chart's intrinsic canvas width
     when the split stacks on phones. Stretch its panel, leaving the plot's
     own max-width, aspect and ResizeObserver in control. */
  @media (orientation: portrait) {
    /* An old landscape canvas sets a grid item's automatic minimum to
       the previous pixel width. Let the grid shrink before chart.resize(). */
    .h5-body :is(div,section,article,aside):has([_echarts_instance_]),
    .h5-body [_echarts_instance_] {
      min-width: 0 !important;
    }
    .h5-body div:has(> div:only-child > [_echarts_instance_]) {
      align-self: stretch;
    }
  }
  /* A caption in the adjacent column is not a bottom boundary.
     A short conjugation board has space for examples on their own row. */
  @media (min-aspect-ratio: 1 / 1) {
    .h5-sim-pane:has(.lv-conj-list) > div:has(> .lv-root) {
      display:flex !important; flex-direction:column; justify-content:center;
    }
    .h5-sim-pane .lv-root:has(.lv-conj-list):not(:has(.lv-conj-row:nth-child(4))) {
      zoom: 1 !important;
    }
    .h5-sim-pane .lv-root:not(:has(.lv-conj-row:nth-child(4))) .lv-conj-row {
      grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) !important;
      gap:6px !important; padding:9px 12px !important;
    }
    .h5-sim-pane .lv-root:not(:has(.lv-conj-row:nth-child(4))) .lv-conj-ex {
      grid-column:1/-1; font-size:16px !important; text-align:center;
    }
  }
  /* The legend and the plot share the space above the caption. Reserve
     the legend's natural height, then fit the SVG into what remains. */
  @media (min-aspect-ratio: 1 / 1) {
    .h5-body:has(> .st-caption) > .st-canvas > div:only-child:has(> div:first-child + svg[viewBox]:last-child) {
      display: flex !important;
      flex-direction: column !important;
      min-height: 0 !important;
      height: 100% !important;
    }
    .h5-body:has(> .st-caption) > .st-canvas > div:only-child > div:first-child + svg[viewBox]:last-child {
      flex: 1 1 0% !important;
      min-height: 0 !important;
      height: 0 !important;
    }
  }
  /* Keep bottom .st-caption breathing cleanly below tall split-contrast-arena SVGs */
  .h5-body:has(> .st-caption) > .st-arena > svg,
  .h5-body:has(> .st-caption) > svg[viewBox] {
    max-height: 332px !important;
    width: auto !important;
    max-width: 100% !important;
    margin-inline: auto !important;
  }
  /* If an AI inline style puts flex row align-items:center on .st-canvas or .st-hero-proof, safe-center prevents upward bleed over .h5-hdr */
  .st-canvas, .st-hero-proof {
    align-items: safe center !important;
  }
  /* Never allow LLM-invented absolute bottom bars (.h5-caption, .h5-footer, .footer-caption) to collide with the live player subtitle pill! */
  .h5-stage > .h5-caption,
  .h5-stage > .h5-footer,
  .h5-stage > .footer-caption,
  .h5-stage > .bottom-caption {
    position: relative !important;
    bottom: auto !important;
    left: auto !important;
    right: auto !important;
    width: 100% !important;
    flex-shrink: 0 !important;
  }
  /* Remove stacked top horizontal bars (player already has top progress bar) */
  .h5-stage::before, .h5-stage::after,
  .h5-hdr::before, .h5-hdr::after,
  .h5-svg-box::before, .viz-box::before, .chart-box::before {
    display: none !important;
    content: none !important;
  }
  .h5-hdr,
  .h5-header {
    width: 100% !important;
    max-width: 100% !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    overflow: visible !important;
    flex-shrink: 0;
    border-top: none !important;
    padding-top: 0 !important;
    margin-bottom: 0 !important;
  }
  .h5-stage .h5-header,
  .h5-stage .h5-hdr,
  .h5-hdr, .h5-header,
  .h5-stage[data-header-style="clean"] .h5-hdr,
  .h5-stage[data-shell="split-contrast-arena"] .h5-hdr,
  .h5-stage[data-shell="frameless-canvas"] .h5-hdr,
  .h5-stage[data-shell="hero-stat-spotlight"] .h5-hdr,
  .h5-stage[data-shell="triptych-story-strip"] .h5-hdr,
  .h5-stage[data-shell="journey-timeline"] .h5-hdr,
  .h5-stage[data-shell="editorial-takeaway"] .h5-hdr,
  .h5-stage[data-archetype="frameless-canvas"] .h5-hdr,
  .h5-stage[data-archetype="hero-stat-spotlight"] .h5-hdr,
  .h5-stage[data-archetype="triptych-story-strip"] .h5-hdr,
  .h5-stage[data-archetype="split-arena-contrast"] .h5-hdr,
  .h5-stage[data-archetype="journey-timeline"] .h5-hdr,
  .h5-stage[data-archetype="editorial-takeaway"] .h5-hdr {
    border-bottom: none !important;
    padding-bottom: 3px !important;
  }
  .h5-hdr .h5-title,
  .h5-header .h5-title {
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: unset !important;
  }
  .h5-svg-box, .viz-box, .chart-box {
    border-top: 1px solid ${theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)'} !important;
  }
  /* Prevent GSAP stroke/strokeWidth animations on parent <g> from turning SVG <text> into blurry neon blobs */
  svg text:not(.stroked-text), svg tspan:not(.stroked-text) {
    stroke: none !important;
    paint-order: stroke fill;
  }
  /* NEVER let gsap.set("path", { opacity: 0 }) erase <marker> arrowheads inside <defs>! */
  svg defs path, svg marker path, svg marker polygon {
    opacity: 1 !important;
    transform: none !important;
  }
  /* Compact 4+ card stacks cleanly inside 16:9 so zero vertical overflow happens */
  .h5-right-stack:has(> :nth-child(4)) {
    gap: 8px !important;
  }
  .h5-right-stack:has(> :nth-child(4)) > .h5-card {
    padding: 8px 13px !important;
  }
  .h5-right-stack:has(> :nth-child(4)) .h5-card-sub {
    font-size: 12px !important;
    line-height: 1.32 !important;
  }
  /* Letter case carries meaning in units, symbols and genotypes. */
  .h5-stage .h5-badge { text-transform: none !important; }
  :where(.h5-badge) {
    font-size: clamp(10px, 1.35vmin, 12px);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: none;
  }
  :where(.h5-title) {
    font-size: clamp(23px, 3.3vmin, 29px);
    font-weight: 800;
    line-height: 1.18;
    letter-spacing: -0.015em;
  }
  :where(.h5-card-head) {
    font-size: clamp(14.5px, 1.95vmin, 17px);
    font-weight: 800;
    line-height: 1.28;
  }
  :where(.h5-card-sub) {
    font-size: clamp(13px, 1.65vmin, 14.5px);
    line-height: 1.42;
  }
  body:not([data-stage-mode="fixed"]) .h5-body {
    flex: 0 1 auto !important;
    min-height: auto !important;
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    max-width: 100% !important;
    width: 100% !important;
    padding-left: 0 !important;
    padding-right: 0 !important;
  }
  @media (min-aspect-ratio: 1 / 1) {
    /* Widescreen 16:9 Full-Width Enforcement: never allow narrow LLM max-width caps to shrink 16:9 slides into a skinny centered strip! */
    body:not([data-dsl-skin]):not([data-stage-mode="fixed"]) .h5-split,
    body:not([data-dsl-skin]):not([data-stage-mode="fixed"]) .h5-grid-2,
    body:not([data-dsl-skin]):not([data-stage-mode="fixed"]) .h5-grid-3,
    body:not([data-dsl-skin]):not([data-stage-mode="fixed"]) .vs-split,
    body:not([data-dsl-skin]):not([data-stage-mode="fixed"]) .h5-flow-row {
      width: 100% !important;
      max-width: none !important;
    }
    /* Progressive 16:9 Vertical-Compact Tiers (triggered by fitStage before uniform scale-down so width stays ~94-96%!) */
    .h5-stage[data-studio-compact="1"] {
      padding: 10px 18px 76px 18px !important;
      gap: 8px !important;
    }
    .h5-stage[data-studio-compact="1"] .h5-hdr {
      padding-bottom: 6px !important;
    }
    .h5-stage[data-studio-compact="1"] .h5-right-stack,
    .h5-stage[data-studio-compact="1"] .h5-split-right,
    .h5-stage[data-studio-compact="1"] .left-col,
    .h5-stage[data-studio-compact="1"] .right-col {
      gap: 9px !important;
    }
    .h5-stage[data-studio-compact="1"] .h5-card {
      padding: 10px 14px !important;
      gap: 6px !important;
    }
    .h5-stage[data-studio-compact="1"] .h5-code,
    .h5-stage[data-studio-compact="1"] .h5-code-box {
      padding: 6px 10px !important;
      margin-top: 5px !important;
      font-size: 12px !important;
      line-height: 1.35 !important;
    }
    .h5-stage[data-studio-compact="2"] {
      padding: 8px 16px 72px 16px !important;
      gap: 6px !important;
    }
    .h5-stage[data-studio-compact="2"] .h5-hdr {
      padding-bottom: 5px !important;
    }
    .h5-stage[data-studio-compact="2"] .h5-title {
      font-size: 21px !important;
    }
    .h5-stage[data-studio-compact="2"] .h5-right-stack,
    .h5-stage[data-studio-compact="2"] .h5-split-right,
    .h5-stage[data-studio-compact="2"] .left-col,
    .h5-stage[data-studio-compact="2"] .right-col {
      gap: 7px !important;
    }
    .h5-stage[data-studio-compact="2"] .h5-card {
      padding: 8px 12px !important;
      gap: 4px !important;
    }
    .h5-stage[data-studio-compact="2"] .h5-card-head {
      font-size: 13.5px !important;
      margin-bottom: 3px !important;
    }
    .h5-stage[data-studio-compact="2"] .h5-card-sub {
      font-size: 12px !important;
      line-height: 1.32 !important;
    }
    .h5-stage[data-studio-compact="2"] .h5-code,
    .h5-stage[data-studio-compact="2"] .h5-code-box {
      padding: 5px 9px !important;
      margin-top: 4px !important;
      font-size: 11.5px !important;
      line-height: 1.3 !important;
    }
    .h5-stage[data-studio-compact="2"] .h5-svg-box {
      max-height: 310px !important;
      min-height: 240px !important;
    }
    /* Rescue 2-column Raw H5 .h5-body layouts (e.g. .left-col + .right-col or .h5-svg-box + .h5-right-stack)
       that omitted flex-direction: row and got vertically stacked by :where(.h5-body) { flex-direction: column }!
       CRITICAL: NEVER hijack data-stage-mode="fixed", vertical center-diagram + footer, or top/bottom pipeline layouts! */
    body:not([data-dsl-skin]):not([data-stage-mode="fixed"]) .h5-stage:not([data-archetype]) .h5-body:has(> :nth-child(2)):not(:has(> :nth-child(3))):not(:has(> .h5-split, > .h5-grid-2, > .h5-grid-3, > .vs-split, > .st-canvas, > .st-caption, > .st-callouts, > .st-float-tags, > .st-hero-grid, > .st-triptych, > .st-arena, > .st-timeline, > .st-takeaway, > .h5-footer, > footer, > .footer, > .footnote, > .h5-footnote, > .canvas-container, > .top-flow, > .bottom-tables, > .top-pipeline, > .bottom-trace, > .pipeline-top, > .trace-bottom, > .note-bar)) {
      display: flex !important;
      flex-direction: row !important;
      align-items: stretch !important;
      justify-content: center !important;
      gap: 20px !important;
    }
    body:not([data-dsl-skin]):not([data-stage-mode="fixed"]) .h5-stage:not([data-archetype]) .h5-body:has(> :nth-child(2)):not(:has(> :nth-child(3))):not(:has(> .h5-split, > .h5-grid-2, > .h5-grid-3, > .vs-split, > .st-canvas, > .st-caption, > .st-callouts, > .st-float-tags, > .st-hero-grid, > .st-triptych, > .st-arena, > .st-timeline, > .st-takeaway, > .h5-footer, > footer, > .footer, > .footnote, > .h5-footnote, > .canvas-container, > .top-flow, > .bottom-tables, > .top-pipeline, > .bottom-trace, > .pipeline-top, > .trace-bottom, > .note-bar)) > :first-child {
      flex: 1.08 1 0% !important;
      min-width: 0 !important;
      width: auto !important;
    }
    body:not([data-dsl-skin]):not([data-stage-mode="fixed"]) .h5-stage:not([data-archetype]) .h5-body:has(> :nth-child(2)):not(:has(> :nth-child(3))):not(:has(> .h5-split, > .h5-grid-2, > .h5-grid-3, > .vs-split, > .st-canvas, > .st-caption, > .st-callouts, > .st-float-tags, > .st-hero-grid, > .st-triptych, > .st-arena, > .st-timeline, > .st-takeaway, > .h5-footer, > footer, > .footer, > .footnote, > .h5-footnote, > .canvas-container, > .top-flow, > .bottom-tables, > .top-pipeline, > .bottom-trace, > .pipeline-top, > .trace-bottom, > .note-bar)) > :nth-child(2) {
      flex: 1 1 0% !important;
      min-width: 0 !important;
      width: auto !important;
    }
    /* When child 1 is specifically a visual/diagram pane, give it generous widescreen proportion */
    body:not([data-dsl-skin]):not([data-stage-mode="fixed"]) .h5-stage:not([data-archetype]) .h5-body:has(> :nth-child(2)):not(:has(> :nth-child(3))):not(:has(> .st-canvas, > .st-caption, > .st-callouts, > .st-float-tags, > .h5-footer, > footer, > .footer, > .footnote, > .h5-footnote, > .canvas-container, > .top-flow, > .bottom-tables, > .top-pipeline, > .bottom-trace, > .pipeline-top, > .trace-bottom, > .note-bar)):has(> .h5-svg-box, > .chart-container, > .h5-left-pane, > .h5-split-left, > .h5-left-visual, > .h5-svg-container, > :first-child svg, > :first-child canvas) > :first-child {
      flex: 1.24 1 0% !important;
      min-height: 300px !important;
    }
    /* Anti-Squeeze Rescue: if AI placed 1 visual box (.h5-svg-box or .chart-container) + 2..4 loose cards directly inside .h5-body,
       auto-compose a crisp 2-column grid (visual spanning left col, cards stacked vertically in right col — NEVER 3 skinny squeezed columns!) */
    .h5-body:has(> .h5-svg-box):has(> :nth-child(3)),
    .h5-body:has(> .chart-container):has(> :nth-child(3)) {
      display: grid !important;
      grid-template-columns: 1.28fr 1fr !important;
      align-items: center !important;
      column-gap: 20px !important;
      row-gap: 12px !important;
    }
    .h5-body:has(> .h5-svg-box):has(> :nth-child(3)) > .h5-svg-box,
    .h5-body:has(> .chart-container):has(> :nth-child(3)) > .chart-container {
      grid-column: 1 !important;
      grid-row: 1 / span 5 !important;
      width: 100% !important;
      min-width: 0 !important;
      min-height: 280px !important;
      align-self: stretch !important;
    }
    .h5-body:has(> .h5-svg-box):has(> :nth-child(3)) > :not(.h5-svg-box),
    .h5-body:has(> .chart-container):has(> :nth-child(3)) > :not(.chart-container) {
      grid-column: 2 !important;
      width: 100% !important;
      min-width: 0 !important;
    }
    .h5-split > .h5-svg-box {
      min-height: 300px !important;
    }
    /* Auto-rescue skinny vertical 3-card stacks in 16:9 if AI placed 3 .h5-card directly inside .h5-body */
    .h5-body:not(:has(> .h5-svg-box)):not(:has(> .chart-container)):has(> .h5-card:nth-child(3)):not(:has(> .h5-card:nth-child(4))) {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      align-items: stretch !important;
      gap: 18px !important;
    }
    /* Fixed-stage & DSL landscape stretch lock: NEVER let .h5-stage { align-items: center } shrink ELK/LiveSim/Comparison/Fixed-H5 grids to min-content! */
    body[data-stage-mode="fixed"] .h5-stage {
      min-height: 0 !important;
      height: 100vh !important;
      max-height: 100vh !important;
      align-items: stretch !important;
      justify-content: flex-start !important;
      overflow: hidden !important;
    }
    body[data-stage-mode="fixed"] .h5-body {
      width: 100% !important;
      max-width: 100% !important;
      align-items: stretch !important;
    }
    html[data-dsl-skin] .h5-stage,
    body[data-dsl-skin] .h5-stage {
      align-items: stretch !important;
    }
    html[data-dsl-skin] .h5-body,
    body[data-dsl-skin] .h5-body {
      width: 100% !important;
      max-width: 100% !important;
      align-items: stretch !important;
    }
  }
  .h5-split, .h5-grid-2, .h5-grid-3 {
    height: auto !important;
    max-height: none !important;
  }
  .h5-right-stack {
    height: auto !important;
    max-height: none !important;
  }
  .h5-right-stack > .h5-card {
    flex: 0 0 auto !important;
  }
  .osc-screen {
    min-height: 170px;
  }
  .h5-card, .vocab-card, .lang-tile, .t-account {
    height: auto !important;
    max-height: none !important;
    overflow: hidden !important;
    background-clip: padding-box;
  }
  .h5-body > .h5-split,
  .h5-body > .h5-grid-2,
  .h5-body > .h5-grid-3,
  .h5-body > .vs-split,
  .h5-body > .vs-grid,
  .h5-body > .vs-table-wrap,
  .h5-body > .h5-panel,
  .h5-body > .mx-wrap,
  .h5-body > .econ-kpi-grid,
  .h5-body > .econ-matrix,
  .h5-body > .econ-ledger {
    width: 100%;
  }
  .h5-card-head {
    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    flex-wrap: nowrap !important;
  }
  .h5-card-head > svg,
  .h5-card-icon > svg {
    flex-shrink: 0 !important;
    max-width: 44px !important;
    max-height: 44px !important;
  }
  @media (max-aspect-ratio: 1 / 1) {
    /* Portrait 9:16 phone-first layout: Header anchored cleanly at top, content centered & evenly spaced through the middle zone above subtitle pill! */
    body[data-stage-mode="fixed"] .h5-stage {
      width: 100% !important;
      height: auto !important;
      min-height: 100vh !important;
      max-height: none !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
      justify-content: flex-start !important;
      overflow: visible !important;
      padding: 36px 18px 112px !important;
      gap: 20px !important;
    }
    body[data-stage-mode="fixed"] .h5-body {
      width: 100% !important;
      max-width: 100% !important;
      flex: 1 1 auto !important;
      min-height: 0 !important;
      height: auto !important;
      max-height: none !important;
      grid-template-columns: 1fr !important;
      grid-template-rows: auto !important;
      flex-direction: column !important;
      align-items: stretch !important;
      justify-content: safe center !important;
      gap: 20px !important;
    }
    body[data-stage-mode="fixed"] .h5-body > * {
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      flex: 0 0 auto !important;
      height: auto !important;
      max-height: none !important;
    }
    body[data-stage-mode="fixed"] .h5-body .viz-container,
    body[data-stage-mode="fixed"] .h5-body .svg-box,
    body[data-stage-mode="fixed"] .h5-body .svg-wrap,
    body[data-stage-mode="fixed"] .h5-body .h5-svg-box {
      height: auto !important;
      flex: 0 0 auto !important;
    }
    body[data-stage-mode="fixed"] .h5-body svg[viewBox] {
      flex: 0 0 auto !important;
    }
  }
  @media (min-aspect-ratio: 1 / 1) {
    body[data-stage-mode="fixed"] .h5-body svg[viewBox]:not([data-threeviz-overlay="1"]) {
      max-height: 390px;
    }
    /* 4 Responsive Teaching Stage Shells (always pair Simulation + Concise Notes cleanly in 16:9 — works both with .h5-body wrapper AND direct .h5-stage > .h5-sim-pane children!) */
    .h5-stage[data-shell="sim-right-notes-left"] .h5-body,
    .h5-stage[data-shell="sim-right-notes-left"]:has(> .h5-sim-pane) {
      display: grid !important;
      grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.15fr) !important;
      align-items: safe center !important;
      gap: 20px !important;
      flex: 1 1 auto !important;
      min-height: 0 !important;
    }
    .h5-stage[data-shell="sim-right-notes-left"] .h5-notes-pane {
      order: 1 !important;
    }
    .h5-stage[data-shell="sim-right-notes-left"] .h5-sim-pane {
      order: 2 !important;
    }
    .h5-stage[data-shell="sim-left-notes-right"] .h5-body,
    .h5-stage[data-shell="sim-left-notes-right"]:has(> .h5-sim-pane) {
      display: grid !important;
      grid-template-columns: minmax(0, 1.18fr) minmax(0, 0.76fr) !important;
      align-items: safe center !important;
      gap: 20px !important;
      flex: 1 1 auto !important;
      min-height: 0 !important;
    }
    .h5-stage[data-shell="sim-left-notes-right"] .h5-sim-pane {
      order: 1 !important;
    }
    .h5-stage[data-shell="sim-left-notes-right"] .h5-notes-pane {
      order: 2 !important;
    }
    .h5-stage[data-shell="sim-top-notes-bottom"] .h5-body,
    .h5-stage[data-shell="sim-top-notes-bottom"]:has(> .h5-sim-pane) {
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
      justify-content: safe center !important;
      gap: 12px !important;
      flex: 1 1 auto !important;
      min-height: 0 !important;
    }
    :where(.h5-sim-pane) {
      gap: 16px;
    }
    .h5-stage[data-shell="sim-top-notes-bottom"] .h5-sim-pane {
      order: 1 !important;
      flex: 1 1 auto !important;
      min-height: 220px !important;
      max-height: 285px !important;
      width: 100% !important;
    }
    :where(.h5-stage[data-shell="sim-top-notes-bottom"] .h5-sim-pane) {
      display: flex;
      align-items: safe center;
      justify-content: safe center;
      gap: 18px;
    }
    .h5-stage[data-shell="sim-top-notes-bottom"] .h5-notes-pane {
      order: 2 !important;
      flex: 0 0 auto !important;
      display: grid !important;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)) !important;
      gap: 14px !important;
      width: 100% !important;
    }
    .h5-stage[data-shell="notes-top-sim-bottom"] .h5-body,
    .h5-stage[data-shell="notes-top-sim-bottom"]:has(> .h5-sim-pane) {
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
      justify-content: safe center !important;
      gap: 12px !important;
      flex: 1 1 auto !important;
      min-height: 0 !important;
    }
    .h5-stage[data-shell="notes-top-sim-bottom"] .h5-notes-pane {
      order: 1 !important;
      flex: 0 0 auto !important;
      display: grid !important;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)) !important;
      gap: 14px !important;
      width: 100% !important;
    }
    .h5-stage[data-shell="notes-top-sim-bottom"] .h5-sim-pane {
      order: 2 !important;
      flex: 1 1 auto !important;
      min-height: 220px !important;
      max-height: 295px !important;
      width: 100% !important;
    }
    :where(.h5-stage[data-shell="notes-top-sim-bottom"] .h5-sim-pane) {
      display: flex;
      align-items: safe center;
      justify-content: safe center;
      gap: 18px;
    }
    /* A single composition can stack an SVG and a decision row. Reserve
       room for its siblings before measuring the outer stage. */
    .st-arena > div:only-child:has(> svg[data-autofit] ~ div) {
      min-height:0;
      max-height:100%;
    }
    .st-arena > div:only-child > svg[data-autofit]:has(~ div) {
      min-height:0;
      flex-shrink:1;
    }
    .st-arena > div:only-child > svg[data-autofit] ~ div { flex-shrink:0; }
    .st-timeline:has(> div > .lv-card) > div:has(> .lv-card) { min-height:0 !important; flex:1 1 0%; }
    .st-timeline > div > .lv-card { max-height:100%; }
    .h5-stage[data-shell="split-contrast-arena"] .h5-body {
      display: flex !important;
      flex-direction: column !important;
      justify-content: safe center !important;
      gap: 12px !important;
      flex: 1 1 auto !important;
      min-height: 0 !important;
    }
    .h5-stage[data-shell="sim-right-notes-left"] .h5-sim-pane,
    .h5-stage[data-shell="sim-left-notes-right"] .h5-sim-pane {
      align-self: stretch !important;
      min-height: 300px !important;
    }
    :where(.h5-stage[data-shell="sim-right-notes-left"] .h5-sim-pane:not(:has(> :nth-child(2)))),
    :where(.h5-stage[data-shell="sim-left-notes-right"] .h5-sim-pane:not(:has(> :nth-child(2)))) {
      display: flex;
      flex-direction: column;
      justify-content: safe center;
      gap: 16px;
    }
    .h5-stage:not([data-shell="sim-top-notes-bottom"]):not([data-shell="notes-top-sim-bottom"]) .h5-sim-pane > .chart-container,
    .h5-stage:not([data-shell="sim-top-notes-bottom"]):not([data-shell="notes-top-sim-bottom"]) .h5-sim-pane > [id*="chart"],
    .h5-stage:not([data-shell="sim-top-notes-bottom"]):not([data-shell="notes-top-sim-bottom"]) .h5-sim-pane > [_echarts_instance_],
    .h5-stage:not([data-shell="sim-top-notes-bottom"]):not([data-shell="notes-top-sim-bottom"]) .h5-sim-pane > :has(> [data-threeviz-el="1"]),
    .h5-stage:not([data-shell="sim-top-notes-bottom"]):not([data-shell="notes-top-sim-bottom"]) .h5-sim-pane:has(> [data-threeviz-el="1"]),
    .st-canvas[_echarts_instance_],
    .st-canvas > [_echarts_instance_],
    .st-canvas:has(> [data-threeviz-el="1"]),
    .st-hero-proof[_echarts_instance_],
    .st-hero-proof:has(> [data-threeviz-el="1"]) {
      min-height: 270px !important;
      width: 100% !important;
      flex: 1 1 auto !important;
    }
    .h5-stage[data-shell="sim-top-notes-bottom"] .h5-sim-pane > [_echarts_instance_],
    .h5-stage[data-shell="notes-top-sim-bottom"] .h5-sim-pane > [_echarts_instance_],
    .h5-sim-pane > div > [_echarts_instance_],
    .st-hero-proof > div > [_echarts_instance_] {
      min-height: 0 !important;
      max-height: 100% !important;
      width: 100% !important;
      flex: 1 1 0% !important;
    }
    .h5-sim-pane {
      min-width: 0;
      width: 100%;
    }
    .h5-notes-pane {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
  }
  @media (max-aspect-ratio: 1 / 1) {
    /* Portrait 9:16 Stage Shells: visual simulation always renders FIRST (full width), crisp large notes stack directly below! */
    .h5-stage[data-shell] .h5-body,
    .h5-stage[data-shell]:has(> .h5-sim-pane) {
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 14px !important;
    }
    .h5-stage[data-shell] .h5-sim-pane {
      order: 1 !important;
    }
    .h5-stage[data-shell] .h5-notes-pane {
      order: 2 !important;
    }
    :where(.h5-stage[data-shell] .h5-sim-pane) {
      gap: 14px;
    }
    .h5-stage[data-shell] .h5-sim-pane {
      width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      max-height: none !important;
      aspect-ratio: auto !important;
      flex: 0 0 auto !important;
    }
    .h5-stage[data-shell] .h5-sim-pane > div:not(.chart-container):not([id*="chart"]):not([id*="canvas"]):not([_echarts_instance_]):not([id*="stage3d"]):not([id*="three"]):not(.sv-wrap):not(:has(> [data-threeviz-el="1"])):not(:has(> canvas)) {
      height: auto !important;
      aspect-ratio: auto !important;
    }
    .h5-stage[data-shell] .h5-sim-pane:has([data-threeviz-el="1"]),
    .h5-stage[data-shell] .h5-sim-pane:has(canvas:not(.sv-canvas)),
    .st-canvas:has([data-threeviz-el="1"]),
    .st-canvas:has(canvas:not(.sv-canvas)),
    .st-hero-proof:has([data-threeviz-el="1"]),
    .st-hero-proof:has(canvas:not(.sv-canvas)) {
      min-height: 255px !important;
      height: auto !important;
      width: 100% !important;
      position: relative !important;
    }
    .h5-stage[data-shell] .h5-sim-pane > .chart-container,
    .h5-stage[data-shell] .h5-sim-pane > [id*="chart"],
    .h5-stage[data-shell] .h5-sim-pane > [id*="canvas"],
    .h5-stage[data-shell] .h5-sim-pane > [_echarts_instance_],
    .h5-stage[data-shell] .h5-sim-pane > :has(> [data-threeviz-el="1"]),
    .h5-stage[data-shell] .h5-sim-pane > div:not(.sv-wrap):has(> canvas),
    .h5-stage[data-shell] .h5-sim-pane > div:has(> [_echarts_instance_]),
    .st-canvas[_echarts_instance_],
    .st-canvas > [_echarts_instance_],
    .st-hero-proof[_echarts_instance_],
    .st-hero-proof > [_echarts_instance_],
    .st-hero-proof > div:has(> [_echarts_instance_]),
    .st-timeline[_echarts_instance_],
    .st-timeline > [_echarts_instance_],
    .st-arena[_echarts_instance_],
    .st-arena > [_echarts_instance_] {
      min-height: 235px !important;
      height: 245px;
      width: 100% !important;
      position: relative !important;
    }
    /* A single measurement chart can use the space between heading and captions. */
    .h5-stage .h5-body:not(:has(> :not([data-metric-chart], .st-caption))):not(:has(> [data-metric-chart] ~ [data-metric-chart])) > [data-metric-chart] {
      height: clamp(300px, 51vh, 560px) !important;
      min-height: 0 !important;
      max-height: none !important;
      flex: 0 0 auto !important;
    }
    .h5-stage[data-shell] .h5-notes-pane {
      width: 100% !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 14px !important;
      flex: 0 0 auto !important;
    }
    body[data-stage-mode="fixed"] .h5-stage[data-studio-compact="p1"] {
      padding: 24px 16px 112px !important;
      gap: 14px !important;
    }
    body[data-stage-mode="fixed"] .h5-stage[data-studio-compact="p1"] .h5-body {
      gap: 12px !important;
    }
    body[data-stage-mode="fixed"] .h5-stage[data-studio-compact="p2"] {
      padding: 18px 14px 112px !important;
      gap: 10px !important;
    }
    body[data-stage-mode="fixed"] .h5-stage[data-studio-compact="p2"] .h5-body {
      gap: 9px !important;
    }
    /* Portrait 9:16 Phone-First Typography & Full-Width Stage System (canonical 540x960 logical canvas) */
    .h5-stage {
      padding: 36px 18px 112px 18px !important;
      gap: 20px !important;
      justify-content: flex-start !important;
    }
    .h5-stage > .h5-body {
      flex: 1 1 auto !important;
      justify-content: safe center !important;
      gap: 20px !important;
    }
    /* Plain worked examples place their heading and steps directly in the stage. */
    .h5-stage:has(> :is(h1,h2):first-child):has(> p ~ p):not(:has(> :not(h1,h2,p,script,style))) {
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-evenly !important;
      align-items: stretch !important;
      padding-inline: clamp(18px, 6vw, 40px) !important;
    }
    .h5-header,
    .h5-hdr {
      gap: 6px !important;
      padding-bottom: 10px !important;
    }
    .h5-badge {
      font-size: 13px !important;
      padding: 4px 12px !important;
    }
    .h5-kicker {
      font-size: 13.5px !important;
      letter-spacing: 0.07em !important;
    }
    .h5-title {
      font-size: 28px !important;
      line-height: 1.18 !important;
    }
    .h5-grid-2,
    .h5-grid-3,
    .h5-split,
    .vs-grid {
      grid-template-columns: 1fr !important;
      gap: 13px !important;
      width: 100% !important;
      max-width: 100% !important;
    }
    .h5-body:has(> .h5-svg-box):has(> :nth-child(2)) {
      flex-direction: column !important;
    }
    /* Portrait 9:16 anti-squash & anti-squeeze locks: never clip fixed-height intro cards or squash 3 side-cards horizontally */
    .h5-body > div:not(.h5-svg-box),
    .h5-split > div:not(.h5-svg-box) {
      height: auto !important;
      max-height: none !important;
    }
    .h5-right-stack,
    .h5-split > :not(.h5-svg-box):has(> .h5-card:nth-child(2)) {
      display: flex !important;
      flex-direction: column !important;
      gap: 12px !important;
      width: 100% !important;
    }
    .h5-flow-row,
    .h5-right-stack {
      flex-direction: column !important;
      gap: 12px !important;
      width: 100% !important;
      max-width: 100% !important;
    }
    .h5-grid-2 > *,
    .h5-grid-3 > *,
    .h5-split > *,
    .h5-flow-row > *,
    .h5-right-stack > *,
    .vs-grid > * {
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
    }
    .h5-arrow {
      transform: rotate(90deg) !important;
      margin: -2px 0 !important;
    }
    .h5-panel,
    .h5-card {
      padding: 15px 16px !important;
      gap: 8px !important;
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      border-radius: 14px !important;
    }
    .h5-panel-head,
    .h5-card-top {
      margin-bottom: 6px !important;
      gap: 8px !important;
    }
    .h5-panel-title,
    .h5-card-head,
    .h5-card-title {
      font-size: 19.5px !important;
      line-height: 1.24 !important;
    }
    .h5-pill,
    .h5-card-badge {
      font-size: 13px !important;
      padding: 3px 10px !important;
    }
    .h5-card-sub,
    .h5-card-body,
    .vs-list li,
    .h5-card p,
    .h5-card li,
    .h5-panel p,
    .h5-panel li {
      font-size: 16px !important;
      line-height: 1.44 !important;
    }
    .vs-list {
      gap: 6px !important;
    }
    .h5-ledger,
    .vs-table,
    .h5-panel table,
    .h5-card table {
      font-size: 15px !important;
    }
    .h5-ledger th,
    .vs-table th,
    .h5-panel table th,
    .h5-card table th {
      font-size: 14.5px !important;
      padding: 8px 6px !important;
    }
    .h5-ledger td,
    .vs-table td,
    .h5-panel table td,
    .h5-card table td {
      font-size: 15px !important;
      padding: 8px 6px !important;
      line-height: 1.38 !important;
    }
    .h5-code,
    .h5-code-box,
    .h5-stage pre {
      font-size: 15px !important;
      line-height: 1.44 !important;
      padding: 10px 12px !important;
    }
    .h5-card-val {
      font-size: 26px !important;
    }
    .h5-hero-kpi {
      padding: 16px 18px !important;
      gap: 6px !important;
    }
    .h5-hero-kpi .kpi-lbl {
      font-size: 13.5px !important;
    }
    .h5-hero-kpi .kpi-val {
      font-size: 38px !important;
    }
    .h5-hero-kpi .kpi-desc,
    .h5-hero-kpi .kpi-delta {
      font-size: 15.5px !important;
    }
    .t-cols { grid-template-columns: 1fr 1fr !important; min-height: 88px !important; }
    .t-head { font-size: 13.5px !important; }
    .t-item { font-size: 13.5px !important; gap: 6px !important; }
    .t-foot, .eq-row { font-size: 14.5px !important; }
    .dsl-takeaway span { font-size: 15.5px !important; }
    .dsl-tex-box { font-size: 18px !important; padding: 10px 8px !important; }
    .h5-svg-box {
      width: 100% !important;
      min-height: 280px !important;
      max-height: 430px !important;
      height: auto !important;
    }
    .h5-chart-wrap {
      min-height: 270px !important;
      max-height: 400px !important;
    }

    /* Portrait Anti-Overflow Compact Tier 1 (p1): keeps ~95% width & clean readability on dense scenes */
    .h5-stage[data-studio-compact="p1"] {
      padding: 14px 12px 90px 12px !important;
      gap: 10px !important;
    }
    .h5-stage[data-studio-compact="p1"] .h5-title { font-size: 25px !important; }
    .h5-stage[data-studio-compact="p1"] .h5-kicker { font-size: 12.5px !important; }
    .h5-stage[data-studio-compact="p1"] .h5-panel,
    .h5-stage[data-studio-compact="p1"] .h5-card { padding: 12px 13px !important; gap: 6px !important; }
    .h5-stage[data-studio-compact="p1"] .h5-panel-title,
    .h5-stage[data-studio-compact="p1"] .h5-card-head,
    .h5-stage[data-studio-compact="p1"] .h5-card-title { font-size: 17.5px !important; }
    .h5-stage[data-studio-compact="p1"] .h5-card-sub,
    .h5-stage[data-studio-compact="p1"] .h5-card-body,
    .h5-stage[data-studio-compact="p1"] .vs-list li,
    .h5-stage[data-studio-compact="p1"] .h5-card p,
    .h5-stage[data-studio-compact="p1"] .h5-card li,
    .h5-stage[data-studio-compact="p1"] .h5-panel p,
    .h5-stage[data-studio-compact="p1"] .h5-panel li { font-size: 14.5px !important; line-height: 1.38 !important; }
    .h5-stage[data-studio-compact="p1"] table th,
    .h5-stage[data-studio-compact="p1"] table td { font-size: 13.8px !important; padding: 6px 5px !important; }
    .h5-stage[data-studio-compact="p1"] .h5-code,
    .h5-stage[data-studio-compact="p1"] .h5-code-box { font-size: 13.8px !important; padding: 8px 10px !important; }
    .h5-stage[data-studio-compact="p1"] .h5-svg-box { min-height: 220px !important; max-height: 330px !important; }
    .h5-stage[data-studio-compact="p1"] .h5-chart-wrap { min-height: 220px !important; max-height: 310px !important; }

    /* Portrait Anti-Overflow Compact Tier 2 (p2): extra dense portrait scenes stay full-width without clipping */
    .h5-stage[data-studio-compact="p2"] {
      padding: 10px 12px 86px 12px !important;
      gap: 7px !important;
    }
    .h5-stage[data-studio-compact="p2"] .h5-title { font-size: 22px !important; }
    .h5-stage[data-studio-compact="p2"] .h5-kicker { font-size: 11.5px !important; }
    .h5-stage[data-studio-compact="p2"] .h5-panel,
    .h5-stage[data-studio-compact="p2"] .h5-card { padding: 9px 11px !important; gap: 4px !important; }
    .h5-stage[data-studio-compact="p2"] .h5-panel-title,
    .h5-stage[data-studio-compact="p2"] .h5-card-head,
    .h5-stage[data-studio-compact="p2"] .h5-card-title { font-size: 16px !important; }
    .h5-stage[data-studio-compact="p2"] .h5-card-sub,
    .h5-stage[data-studio-compact="p2"] .h5-card-body,
    .h5-stage[data-studio-compact="p2"] .vs-list li,
    .h5-stage[data-studio-compact="p2"] .h5-card p,
    .h5-stage[data-studio-compact="p2"] .h5-card li,
    .h5-stage[data-studio-compact="p2"] .h5-panel p,
    .h5-stage[data-studio-compact="p2"] .h5-panel li { font-size: 13.5px !important; line-height: 1.32 !important; }
    .h5-stage[data-studio-compact="p2"] table th,
    .h5-stage[data-studio-compact="p2"] table td { font-size: 13px !important; padding: 5px 4px !important; }
    .h5-stage[data-studio-compact="p2"] .h5-code,
    .h5-stage[data-studio-compact="p2"] .h5-code-box { font-size: 13px !important; padding: 6px 8px !important; }
    .h5-stage[data-studio-compact="p2"] .h5-svg-box { min-height: 185px !important; max-height: 270px !important; }
    .h5-stage[data-studio-compact="p2"] .h5-chart-wrap { min-height: 185px !important; max-height: 260px !important; }
  }
</style>`;
  const artSkinCss = buildVisualArtStyleSkinCss(opts?.artStyleId);
  const artSkinTag = artSkinCss
    ? `<style id="art-style-skin" data-art-style="${opts?.artStyleId ?? ''}">${artSkinCss}\n</style>`
    : '';
  // Strict in-document Content-Security-Policy: blocks external internet exfiltration & internal admin API access
  // while permitting local /vendor/* scripts/fonts, /api/assets-3d 3D models, /api/vendor/hanzi/* strokes, data:, and blob:.
  const rawBase = opts?.mathVendorBaseUrl || opts?.gsapUrl || '';
  const originMatch = rawBase.match(/^(https?:\/\/[^/]+)/i);
  const studioOrigin = originMatch ? originMatch[1] : '';
  const isLmsOfflineBundle = rawBase.includes('__LMS_VENDOR__');
  const allowedScriptOrigins = studioOrigin ? `${studioOrigin}/vendor/` : '';
  const allowedConnectOrigins = studioOrigin
    ? `${studioOrigin}/api/assets-3d ${studioOrigin}/api/vendor/hanzi/`
    : '';
  const cspMetaTag =
    (studioOrigin || isLmsOfflineBundle) && !themedHtml.includes('http-equiv="Content-Security-Policy"')
      ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' ${allowedScriptOrigins} blob: data:; style-src 'unsafe-inline' ${allowedScriptOrigins} data:; font-src ${allowedScriptOrigins} data:; img-src 'self' ${studioOrigin} data: blob:; media-src 'self' ${studioOrigin} data: blob:; connect-src ${allowedConnectOrigins} data: blob:; worker-src blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';" />`
      : '';
  const cinemaShellCss = opts?.cinemaShell
    ? `<style id="alv-cinema-shell-css">
  html, body, html:not([data-dsl-skin]), body:not([data-dsl-skin]) {
    width: 100vw !important;
    height: 100vh !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
    background: transparent !important;
    background-color: transparent !important;
    background-image: none !important;
  }
  .h5-stage > :not(.h5-body):not(#sim):not(.st-canvas),
  .h5-header, .h5-hdr, .h5-head, .h5-top, .h5-topbar, .h5-badge, .h5-kicker, .h5-title, .h5-subtitle,
  .st-header, .st-hdr, .st-caption, .h5-caption, .h5-footer,
  .h5-stage > header, .h5-stage > h1, .h5-stage > h2 {
    display: none !important;
  }
  .h5-stage {
    position: fixed !important;
    inset: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    max-width: none !important;
    max-height: none !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    background: transparent !important;
    background-image: none !important;
    display: flex !important;
    flex-direction: column !important;
  }
  .h5-stage > .h5-body {
    position: fixed !important;
    inset: 0 !important;
    box-sizing: border-box !important;
    width: 100vw !important;
    height: 100vh !important;
    margin: 0 !important;
    padding: 88px 32px 148px !important;
    border: 0 !important;
    border-radius: 0 !important;
    background: transparent !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    overflow: hidden !important;
  }
  .h5-stage > .h5-body:has(canvas[data-cad3dviz="1"]),
  .h5-stage > .h5-body:has(canvas[data-cyber3dviz="1"]),
  .h5-stage > .h5-body:has(canvas[data-threeviz-el="1"]) {
    padding: 0 !important;
  }
  .h5-stage > .h5-body > #sim,
  .h5-stage > .h5-body > .st-canvas {
    position: relative !important;
    flex: 1 1 auto !important;
    width: 100% !important;
    height: 100% !important;
    max-width: 1120px !important;
    max-height: 100% !important;
    min-height: 320px !important;
    margin: 0 auto !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    background: transparent !important;
  }
  .h5-stage > .h5-body:has(canvas[data-cad3dviz="1"]) > #sim,
  .h5-stage > .h5-body:has(canvas[data-cad3dviz="1"]) > .st-canvas,
  .h5-stage > .h5-body:has(canvas[data-cyber3dviz="1"]) > #sim,
  .h5-stage > .h5-body:has(canvas[data-cyber3dviz="1"]) > .st-canvas,
  .h5-stage > .h5-body:has(canvas[data-threeviz-el="1"]) > #sim,
  .h5-stage > .h5-body:has(canvas[data-threeviz-el="1"]) > .st-canvas {
    position: fixed !important;
    inset: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    max-width: none !important;
    max-height: none !important;
    min-height: 100vh !important;
  }
  .h5-stage > .h5-body svg[data-threeviz-overlay="1"] {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    max-height: none !important;
  }
  .h5-stage > .h5-body svg[viewBox]:not([data-threeviz-overlay="1"]) {
    max-height: none !important;
  }
  html[data-cinema-theme="dark"] .ec-svg,
  html[data-cinema-theme="dark"] svg {
    filter: drop-shadow(0 6px 24px rgba(0, 0, 0, 0.35));
  }
  @media (max-width: 680px) {
    .h5-stage > .h5-body {
      padding: 112px 12px 150px !important;
    }
    .h5-stage > .h5-body:has(canvas[data-cad3dviz="1"]),
    .h5-stage > .h5-body:has(canvas[data-cyber3dviz="1"]),
    .h5-stage > .h5-body:has(canvas[data-threeviz-el="1"]) {
      padding: 0 !important;
    }
  }
</style>`
    : '';
  const seamlessSimCss =
    isSeamlessSimCanvas && !opts?.cinemaShell
      ? `<style id="alv-seamless-sim-canvas">
  html, body, html:not([data-dsl-skin]), body:not([data-dsl-skin]) {
    background: ${seamlessStudioBg} !important;
    background-color: ${seamlessStudioBg} !important;
    background-image: none !important;
  }
  html body .h5-stage {
    display: flex !important;
    flex-direction: column !important;
    height: 100vh !important;
    min-height: 100vh !important;
    max-height: 100vh !important;
    justify-content: flex-start !important;
    padding: 14px 24px 64px 24px !important;
    gap: 6px !important;
    background: transparent !important;
    background-image: none !important;
  }
  html body .h5-stage > .h5-header,
  html body .h5-stage > .h5-hdr {
    border-bottom: none !important;
    padding-bottom: 0 !important;
    margin-bottom: 0 !important;
    flex-shrink: 0 !important;
  }
  html body:not([data-stage-mode="fixed"]) .h5-stage > .h5-body,
  html body .h5-stage > .h5-body {
    flex: 1 1 0% !important;
    min-height: 0 !important;
    height: 100% !important;
    width: 100% !important;
    display: flex !important;
    flex-direction: column !important;
    gap: 6px !important;
    padding: 0 !important;
    background: transparent !important;
  }
  html body .h5-stage > .h5-body > #sim,
  html body .h5-stage > .h5-body > .st-canvas {
    flex: 1 1 0% !important;
    min-height: 260px !important;
    height: 100% !important;
    width: 100% !important;
    background: transparent !important;
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
  }
  html body .h5-stage > .h5-body svg[data-threeviz-overlay="1"] {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    max-height: none !important;
  }
  html body .h5-stage > .h5-body > .st-caption {
    flex-shrink: 0 !important;
    background: transparent !important;
    background-color: transparent !important;
    border: none !important;
    box-shadow: none !important;
    padding: 2px 12px !important;
    margin: 0 !important;
  }
  @media (max-aspect-ratio: 1/1) {
    html body .h5-stage,
    html body[data-stage-mode="fixed"] .h5-stage {
      height: 100vh !important;
      min-height: 100vh !important;
      max-height: 100vh !important;
      justify-content: flex-start !important;
      padding: 18px 18px 88px 18px !important;
    }
    html body .h5-stage > .h5-body,
    html body[data-stage-mode="fixed"] .h5-stage > .h5-body {
      flex: 1 1 0% !important;
      min-height: 0 !important;
      height: 100% !important;
      justify-content: flex-start !important;
    }
    html body .h5-stage > .h5-body > #sim,
    html body .h5-stage > .h5-body > .st-canvas,
    html body[data-stage-mode="fixed"] .h5-stage > .h5-body > #sim,
    html body[data-stage-mode="fixed"] .h5-stage > .h5-body > .st-canvas {
      flex: 1 1 0% !important;
      min-height: 360px !important;
      height: 100% !important;
    }
  }
</style>`
      : '';
  const combinedHeadCss = `${cspMetaTag}${hybridLockCss}${artSkinTag}${seamlessSimCss}${cinemaShellCss}`;
  if (/<\/head>/i.test(themedHtml)) {
    themedHtml = themedHtml.replace(/<\/head>/i, `${combinedHeadCss}</head>`);
  } else {
    themedHtml = `${themedHtml}${combinedHeadCss}`;
  }

  const motion = opts?.cinemaShell ? '' : lectureMotionScript(safeHtml,opts?.beatDurationMs);
  const endScripts = `${contrastGuardScript}${responsiveFitScript}${motion}`;
  // Tag aspect ratio & art style attributes for diagnostics/tests
  const artAttr = opts?.artStyleId ? ` data-art-style="${opts.artStyleId}"` : '';
  themedHtml = themedHtml.replace(
    /<html([^>]*)>/i,
    `<html$1 data-studio-aspect="${targetAspect}"${artAttr}>`,
  );
  // Legacy H5 fragments can put a shim before the document's doctype. Chrome
  // then uses quirks mode and KaTeX silently falls back to raw LaTeX text.
  if (!/^<!doctype html\s*>/i.test(themedHtml)) {
    themedHtml = '<!doctype html>\n' + themedHtml.replace(/<!doctype html\s*>(?=\s*<html[\s>])/i, '');
  }
  if (/<\/body>/i.test(themedHtml)) {
    return themedHtml.replace(/<\/body>/i, `${endScripts}</body>`);
  }
  return `${themedHtml}${endScripts}`;
}

/** Merge both cue timelines so a longer translation remains visible in full. */
export function beatSubtitleEntries(beat: VideoBeat, startMs: number, durationMs: number, mode: SubtitleLanguageMode, maxWords = 6) {
  const bilingual = mode.startsWith('bilingual');
  const translation = mode.endsWith('ja') ? beat.narrationJa : mode.endsWith('zh') ? beat.narrationZh : beat.narrationEn;
  const english = mode === 'en' || mode === 'bilingual';
  const vi = splitVietnameseCaptions(beat.id, beat.narration, startMs, durationMs, maxWords);
  if (mode === 'vi' || !translation?.trim()) return vi;
  const translated = splitVietnameseCaptions(beat.id, translation, startMs, durationMs, maxWords + (english ? 2 : 0));
  if (!bilingual || !vi.length) return translated;
  const entries: {startMs:number; endMs:number; text:string}[] = [];
  let i = 0, j = 0, cursor = startMs;
  while (i < vi.length && j < translated.length) {
    const first = vi[i], second = translated[j];
    const endMs = Math.min(first.endMs, second.endMs);
    entries.push({startMs:cursor, endMs, text:first.text + '\n' + second.text});
    if (first.endMs === endMs) i++;
    if (second.endMs === endMs) j++;
    cursor = endMs;
  }
  return entries;
}

export function compileProjectSrt(
  beats: VideoBeat[],
  maxWordsPerCue = 6,
  subtitleMode: SubtitleLanguageMode = 'vi',
): string {
  let cursor = 0;
  const entries: Array<{ startMs: number; endMs: number; text: string }> = [];
  for (const beat of beats) {
    for (const entry of beatSubtitleEntries(beat, cursor, beat.durationMs, subtitleMode, maxWordsPerCue)) entries.push(entry);
    cursor += beat.durationMs;
  }
  return entries
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.startMs)} --> ${formatSrtTime(cue.endMs)}\n${cue.text}\n`,
    )
    .join('\n');
}

export function getTotalDurationMs(beats: VideoBeat[]): number {
  return beats.reduce((sum, b) => sum + Math.max(1000, b.durationMs || 4000), 0);
}

export function clamp01(val: unknown, fallback = 0.5): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(0.04, Math.min(0.96, n));
}

function resolveValidImageAssetId(
  rawId: unknown,
  beatIndex: number,
  fallbackAssetId?: string,
  validImages?: Array<{ id: string; name?: string }>,
): string | undefined {
  const raw = typeof rawId === 'string' ? rawId.trim() : '';
  if (!validImages || validImages.length === 0) {
    return raw || fallbackAssetId;
  }
  if (raw) {
    const exact = validImages.find((img) => img.id === raw);
    if (exact) return exact.id;

    // Match index-style AI references like "img_1", "Ảnh 1", "image 2", "1"
    const idxMatch = raw.match(/^(?:ảnh|anh|image|img|asset|hình|hinh|photo|slide)?[\s_#-]*(\d+)$/i);
    if (idxMatch) {
      const oneBased = Number(idxMatch[1]);
      if (oneBased >= 1 && oneBased <= validImages.length) {
        return validImages[oneBased - 1].id;
      }
    }

    // Match by filename substring (case-insensitive)
    const low = raw.toLowerCase();
    const byName = validImages.find((img) => {
      const n = (img.name ?? '').toLowerCase();
      return n && (n === low || n.includes(low) || low.includes(n));
    });
    if (byName) return byName.id;
  }

  if (fallbackAssetId && validImages.some((img) => img.id === fallbackAssetId)) {
    return validImages[beatIndex % validImages.length]?.id ?? fallbackAssetId;
  }
  return validImages[beatIndex % validImages.length]?.id;
}

export function sanitizeBeats(
  rawBeats: Array<Partial<VideoBeat>>,
  fallbackAssetId?: string,
  speechRate = 1.0,
  validImages?: Array<{ id: string; name?: string }>,
  allowPendingPhotoQuery = false,
): VideoBeat[] {
  let prevImageAssetId: string | undefined;
  let prevImageLabels = new Set<string>();

  const filteredBeats = rawBeats
    .filter((b) => typeof b.narration === 'string' && b.narration.trim().length > 0);
  if (filteredBeats.length !== rawBeats.length) throw new Error('Kịch bản có cảnh thiếu lời giảng. Hãy sửa cảnh lỗi; không tự bỏ cảnh.');
  return filteredBeats
    .map((b, idx) => {
      const narration = (b.narration ?? '').replace(/\s+/g, ' ').trim();
      const hasPendingQuery =
        allowPendingPhotoQuery && typeof b.imageQuery === 'string' && b.imageQuery.trim().length >= 3;
      const rawMode: BeatVisualMode =
        b.visualMode === 'diagram-2d' ||
        b.visualMode === 'h5-scene' ||
        b.visualMode === 'title-card' ||
        b.visualMode === 'image-focus'
          ? b.visualMode
          : fallbackAssetId || (validImages && validImages.length > 0)
            ? 'image-focus'
            : 'diagram-2d';
      // Never leave an orphan or hallucinated assetId on an image-focus beat (unless pending 0-token photo query resolution)!
      const resolvedAssetId =
        rawMode === 'image-focus'
          ? resolveValidImageAssetId(b.assetId, idx, fallbackAssetId, validImages)
          : undefined;
      // Retire static non-AI Canvas title-card & legacy diagram-2d on newly parsed storyboards:
      // every non-photo scene (including Opening #1 & Closing) defaults to bespoke AI `h5-scene`!
      const visualMode: BeatVisualMode =
        rawMode === 'image-focus' && (resolvedAssetId || hasPendingQuery)
          ? 'image-focus'
          : 'h5-scene';

      const rawAnns: VectorAnnotation[] = Array.isArray(b.annotations)
        ? b.annotations.slice(0, 4).map((a, aIdx) => {
            const annType =
              a.type === 'arrow' ||
              a.type === 'spotlight' ||
              a.type === 'dashedBox' ||
              a.type === 'callout' ||
              a.type === 'stressBulb' ||
              a.type === 'laserCursor'
                ? a.type
                : 'callout';
            const boxW = a.w !== undefined ? Math.max(0.08, Math.min(0.84, a.w)) : undefined;
            const boxH = a.h !== undefined ? Math.max(0.06, Math.min(0.7, a.h)) : undefined;
            let ax = clamp01(a.x, 0.5);
            let ay = clamp01(a.y, 0.45);
            if (annType === 'dashedBox') {
              const effW = boxW ?? 0.36;
              const effH = boxH ?? 0.24;
              ax = Math.max(0.03, Math.min(Math.max(0.04, 0.96 - effW), ax));
              ay = Math.max(0.05, Math.min(Math.max(0.06, 0.88 - effH), ay));
            }
            return {
              id: a.id || `ann_${idx}_${aIdx}`,
              type: annType,
              x: ax,
              y: ay,
              x2: a.x2 !== undefined ? clamp01(a.x2, 0.65) : undefined,
              y2: a.y2 !== undefined ? clamp01(a.y2, 0.55) : undefined,
              w: boxW,
              h: boxH,
              radius: a.radius !== undefined ? Math.max(0.03, Math.min(0.35, a.radius)) : undefined,
              label: typeof a.label === 'string' ? a.label.slice(0, 48).trim() : undefined,
              color: typeof a.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(a.color) ? a.color : '#C2410C',
            };
          })
        : [];

      // Deduplicate repeated labels or overlapping coordinates inside the beat (and avoid repeating labels on same photo across adjacent beats!)
      const seenLabels = new Set<string>();
      const placedCoords: Array<{ x: number; y: number }> = [];
      const annotations: VectorAnnotation[] = [];
      const maxAnns = visualMode === 'image-focus' ? 2 : 3;
      for (const ann of rawAnns) {
        const normLabel = (ann.label ?? '').toLowerCase().trim();
        if (normLabel && seenLabels.has(normLabel)) continue;
        if (
          visualMode === 'image-focus' &&
          normLabel &&
          resolvedAssetId &&
          resolvedAssetId === prevImageAssetId &&
          prevImageLabels.has(normLabel)
        ) {
          continue;
        }
        const overlapsExisting = placedCoords.some(
          (pt) => Math.hypot(pt.x - ann.x, pt.y - ann.y) < 0.065,
        );
        if (overlapsExisting) continue;
        if (normLabel) seenLabels.add(normLabel);
        placedCoords.push({ x: ann.x, y: ann.y });
        annotations.push(ann);
        if (annotations.length >= maxAnns) break;
      }

      if (visualMode === 'image-focus' && resolvedAssetId) {
        prevImageAssetId = resolvedAssetId;
        prevImageLabels = new Set(
          annotations.map((a) => (a.label ?? '').toLowerCase().trim()).filter(Boolean),
        );
      } else {
        prevImageAssetId = undefined;
        prevImageLabels = new Set();
      }

      const zoomFrom = typeof b.zoomFrom === 'number' && Number.isFinite(b.zoomFrom) ? Math.max(1, Math.min(2.6, b.zoomFrom)) : 1.0;
      const zoomTo = typeof b.zoomTo === 'number' && Number.isFinite(b.zoomTo) ? Math.max(1, Math.min(2.8, b.zoomTo)) : 1.15;

      const validOverlay = (v: unknown): PhotoOverlayMode | undefined =>
        v === 'clean-editorial' ||
        v === 'canva-split' ||
        v === 'golden-ratio' ||
        v === 'sun-wind-analysis' ||
        v === 'color-palette-60-30-10' ||
        v === 'before-after-split' ||
        v === 'landmark-hud' ||
        v === 'technical-scan'
          ? v
          : undefined;

      const validSceneKind = (v: unknown): BeatSceneKind | undefined =>
        v === 'concept-diagram' ||
        v === 'data-chart' ||
        v === 'architecture-flow' ||
        v === 'comparison-vs' ||
        v === 'simulation-math' ||
        v === 'simulation-3d' ||
        v === 'algo-code' ||
        v === 'circuit-physics' ||
        v === 'chem-molecule' ||
        v === 'biomed-anatomy' ||
        v === 'chart-finance' ||
        v === 'geo-map' ||
        v === 't-account' ||
        v === 'matrix-2x2' ||
        v === 'language-studio' ||
        v === 'editorial-timeline' ||
        v === 'swimlane-process'
          ? v
          : undefined;

      const validLayoutRhythm = (v: unknown): BeatLayoutRhythm | undefined =>
        v === 'hero-hook' ||
        v === 'full-simulation' ||
        v === 'split-left' ||
        v === 'split-right' ||
        v === 'code-live-graph' ||
        v === 'before-after' ||
        v === 'dark-spotlight'
          ? v
          : undefined;

      const validSimulationFamily = (v: unknown): BeatSimulationFamily | undefined =>
        v === 'physical-metaphor' ||
        v === 'layered-cutaway' ||
        v === 'live-flow-sankey' ||
        v === 'metric-chart-gauge' ||
        v === 'dramatic-split-contrast' ||
        v === 'causal-timeline' ||
        v === 'interactive-workbench' ||
        v === 'editorial-hero-poster'
          ? v
          : undefined;

      const validStageShell = (v: unknown): BeatStageShell | undefined => {
        if (v === 'split-arena-contrast') return 'split-contrast-arena';
        if (v === 'teaching-workbench') return 'sim-left-notes-right';
        return v === 'frameless-canvas' ||
          v === 'hero-stat-spotlight' ||
          v === 'triptych-story-strip' ||
          v === 'journey-timeline' ||
          v === 'editorial-takeaway' ||
          v === 'sim-right-notes-left' ||
          v === 'sim-left-notes-right' ||
          v === 'sim-top-notes-bottom' ||
          v === 'notes-top-sim-bottom' ||
          v === 'split-contrast-arena'
          ? v
          : undefined;
      };

      const RHYTHM_CYCLE: BeatLayoutRhythm[] = [
        'split-left',
        'full-simulation',
        'split-right',
        'before-after',
        'dark-spotlight',
      ];
      const sceneKind = validSceneKind(b.sceneKind);
      const layoutRhythm =
        validLayoutRhythm(b.layoutRhythm) ??
        (idx === 0 ? 'hero-hook' : RHYTHM_CYCLE[(idx - 1) % RHYTHM_CYCLE.length]);
      const simulationFamily = validSimulationFamily(b.simulationFamily);
      const stageShell = validStageShell(b.stageShell);
      const visualConcept =
        typeof b.visualConcept === 'string' && b.visualConcept.trim()
          ? b.visualConcept.replace(/\s+/g, ' ').trim()
          : undefined;
      const animationAction =
        typeof b.animationAction === 'string' && b.animationAction.trim()
          ? b.animationAction.replace(/\s+/g, ' ').trim()
          : undefined;
      const rawEngineHint =
        typeof b.engineHint === 'string' ? b.engineHint.trim().slice(0, 64) : '';
      const engineHint =
        /^(?:custom-svg-metaphor|decision-tree|echarts-compare|elk-diagram|live-code-sim|comparison-split|timeline-steps|[A-Z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)?)$/.test(rawEngineHint)
          ? rawEngineHint
          : undefined;

      return {
        id: b.id || `beat_${idx + 1}`,
        title: (b.title || `Cảnh ${idx + 1}`).slice(0, 64),
        visualMode,
        assetId: visualMode === 'image-focus' ? resolvedAssetId : undefined,
        compareAssetId:
          typeof b.compareAssetId === 'string' &&
          (!validImages || validImages.length === 0 || validImages.some((img) => img.id === b.compareAssetId))
            ? b.compareAssetId
            : undefined,
        photoOverlay: validOverlay(b.photoOverlay),
        diagramPreset: b.diagramPreset,
        diagramLabels: Array.isArray(b.diagramLabels)
          ? b.diagramLabels.filter((x): x is string => typeof x === 'string').slice(0, 6)
          : undefined,
        diagramStage:
          typeof b.diagramStage === 'number' ? Math.max(0, Math.min(3, Math.round(b.diagramStage))) : idx % 4,
        h5Html: typeof b.h5Html === 'string' && b.h5Html.trim() ? sanitizeH5Html(b.h5Html) : undefined,
        h5TemplateId: typeof b.h5TemplateId === 'string' ? b.h5TemplateId : undefined,
        imageQuery: typeof b.imageQuery === 'string' && b.imageQuery.trim() ? b.imageQuery.trim().slice(0, 140) : undefined,
        imageSource: photoSourceFromId(b.assetId, b.imageSource),
        archetypeId: typeof b.archetypeId === 'string' ? b.archetypeId : undefined,
        sceneKind,
        layoutRhythm,
        simulationFamily,
        stageShell,
        visualConcept,
        animationAction,
        engineHint,
        visualPlan: b.visualPlan,
        sourceRef:
          typeof b.sourceRef === 'string' && b.sourceRef.trim()
            ? b.sourceRef.trim()
            : undefined,
        sourceAnchor:
          typeof b.sourceAnchor === 'string' && b.sourceAnchor.trim()
            ? b.sourceAnchor.trim().slice(0, 140)
            : undefined,
        sourceExcerpt:
          typeof b.sourceExcerpt === 'string' && b.sourceExcerpt.trim()
            ? b.sourceExcerpt.trim()
            : undefined,
        focusX: clamp01(b.focusX, 0.5),
        focusY: clamp01(b.focusY, 0.45),
        zoomFrom,
        zoomTo,
        narration,
        narrationEn:
          typeof b.narrationEn === 'string' && b.narrationEn.trim()
            ? b.narrationEn.replace(/\s+/g, ' ').trim()
            : undefined,
        narrationJa:
          typeof b.narrationJa === 'string' && b.narrationJa.trim()
            ? b.narrationJa.replace(/\s+/g, ' ').trim()
            : undefined,
        narrationZh:
          typeof b.narrationZh === 'string' && b.narrationZh.trim()
            ? b.narrationZh.replace(/\s+/g, ' ').trim()
            : undefined,
        durationMs:
          typeof b.durationMs === 'number' && b.durationMs >= 1800
            ? Math.round(b.durationMs)
            : estimateVietnameseDurationMs(narration, speechRate),
        audioUrl: b.audioUrl,
        audioId: b.audioId,
        annotations,
      };
    });
}

export function createStarterReelProject(): LectureVideoProject {
  const now = new Date().toISOString();
  const beats: VideoBeat[] = [
    {
      id: 'beat_1',
      title: '1. Hiện tượng mở đầu (Hook)',
      visualMode: 'title-card',
      diagramPreset: 'pile-group-stress',
      diagramLabels: ['Tương tác ứng suất', 'Nhóm cọc & Móng ảo'],
      diagramStage: 0,
      focusX: 0.5,
      focusY: 0.45,
      zoomFrom: 1.0,
      zoomTo: 1.08,
      narration:
        'Vì sao một tòa nhà ép hàng chục cây cọc bê tông cốt thép vẫn bị lún nghiêng và nứt toác phần tường góc?',
      durationMs: 7400,
      annotations: [
        {
          id: 'ann_1',
          type: 'callout',
          x: 0.5,
          y: 0.63,
          label: 'Cảnh báo: Hiệu ứng nhóm cọc',
          color: '#B91C1C',
        },
      ],
    },
    {
      id: 'beat_2',
      title: '2. Cơ chế cọc đơn độc lập',
      visualMode: 'diagram-2d',
      diagramPreset: 'pile-group-stress',
      diagramLabels: ['Đáy tầng hầm', 'Vùng ứng suất', 'Tầng đất nền'],
      diagramStage: 1,
      focusX: 0.5,
      focusY: 0.5,
      zoomFrom: 1.0,
      zoomTo: 1.05,
      narration:
        'Khi chỉ có một cây cọc đơn làm việc, tải trọng từ đáy tầng hầm truyền dọc thân cọc xuống mũi và tỏa ra vùng ứng suất hình củ hành xung quanh.',
      durationMs: 9200,
      annotations: [
        {
          id: 'ann_2',
          type: 'arrow',
          x: 0.5,
          y: 0.24,
          x2: 0.5,
          y2: 0.34,
          label: 'Tải trọng P',
          color: '#B91C1C',
        },
        {
          id: 'ann_3',
          type: 'callout',
          x: 0.74,
          y: 0.62,
          label: 'Vùng ứng suất',
          color: '#B45309',
        },
      ],
    },
    {
      id: 'beat_3',
      title: '3. Vùng ứng suất của các cọc ở gần nhau',
      visualMode: 'diagram-2d',
      diagramPreset: 'pile-group-stress',
      diagramLabels: ['Đáy tầng hầm', 'Các cọc ở gần nhau', 'Chồng lấn ứng suất'],
      diagramStage: 2,
      focusX: 0.5,
      focusY: 0.5,
      zoomFrom: 1.0,
      zoomTo: 1.06,
      narration:
        'Khi các cọc ở gần nhau, vùng đất chịu ảnh hưởng của các cọc có thể chồng lấn. Hình tô màu minh họa phần giao nhau của các vùng này.',
      durationMs: 9400,
      annotations: [
        {
          id: 'ann_4',
          type: 'callout',
          x: 0.5,
          y: 0.31,
          label: 'Các cọc ở gần nhau',
          color: '#C2410C',
        },
      ],
    },
    {
      id: 'beat_4',
      title: '4. Hình thành Móng ảo & Lún nền đất',
      visualMode: 'diagram-2d',
      diagramPreset: 'pile-group-stress',
      diagramLabels: ['Đáy tầng hầm', 'Móng ảo', 'Đè võng tầng đất yếu'],
      diagramStage: 3,
      focusX: 0.5,
      focusY: 0.52,
      zoomFrom: 1.0,
      zoomTo: 1.08,
      narration:
        'Mô hình móng ảo, hay móng tương đương, cho phép xét tải của nhóm cọc truyền xuống từng lớp đất để ước tính độ lún. Đường cong trong hình được phóng đại để thấy biến dạng.',
      durationMs: 9600,
      annotations: [
        {
          id: 'ann_5',
          type: 'dashedBox',
          x: 0.24,
          y: 0.33,
          w: 0.52,
          h: 0.4,
          label: 'Phạm vi nhóm cọc',
          color: '#B91C1C',
        },
      ],
    },
    {
      id: 'beat_5',
      title: '5. Cần dữ liệu gì để ước tính độ lún?',
      visualMode: 'diagram-2d',
      diagramPreset: 'pile-group-stress',
      diagramLabels: ['Tải truyền xuống nhóm cọc', 'Lớp đất chịu tải', 'Móng tương đương'],
      diagramStage: 3,
      focusX: 0.5,
      focusY: 0.5,
      zoomFrom: 1.0,
      zoomTo: 1.04,
      narration:
        'Muốn ước tính độ lún, cần biết tải trọng tác dụng, kích thước nhóm cọc và đặc trưng của các lớp đất. Riêng khoảng cách giữa hai cọc chưa đủ để kết luận.',
      durationMs: 9500,
      annotations: [
        {
          id: 'ann_6',
          type: 'callout',
          x: 0.5,
          y: 0.25,
          label: 'Tải trọng và địa tầng',
          color: '#0F766E',
        },
      ],
    },
  ];

  return {
    id: 'proj_starter_reel',
    title: 'Mẫu chuẩn Reels 9:16 — Tương tác ứng suất nhóm cọc (Móng ảo)',
    domain: 'Xây dựng & Nền móng',
    prompt:
      'Minh họa tương tác của nhóm cọc và giải thích các dữ liệu cần có để ước tính độ lún.',
    aspectRatio: '9:16',
    stylePreset: 'reel-explainer',
    themeId: 'cream-editorial',
    subtitlePreset: 'reel-beige',
    subtitleMode: 'vi',
    subtitleBottomPct: 3,
    voiceId: 'vi-VN-NamMinhNeural',
    speechRate: 1.0,
    targetDurationSec: 150,
    assets: [],
    beats,
    reviewedByTeacher: false,
    updatedAt: now,
  };
}

/**
 * Sanitizes an AI-generated or teacher-edited H5 animation document so it runs 100% offline
 * inside a sandboxed iframe (`sandbox="allow-scripts"`) and strictly implements the
 * `window.__seek(progress)` + `postMessage({ type: 'seek', progress })` contract.
 */
/**
 * Strips harmless defensive fallback polyfills (`window.X = window.X || { ... }` / `const X = window.X || { ... }`)
 * that LLMs instinctively write when `<head>` vendor tags haven't been injected yet, while leaving genuine
 * unconditional mock overrides (`const X = { ... }` / `window.X = { ... }`) untouched so `auditH5SceneQuality` catches them!
 */
function scanBalancedBraceBlock(src: string, braceStart: number): number {
  if (src[braceStart] !== '{') return -1;
  let depth = 1;
  let i = braceStart + 1;
  let quote: string | null = null;
  let inRegex = false;
  let inRegexCharClass = false;
  while (i < src.length && depth > 0) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
    } else if (inRegex) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '[') inRegexCharClass = true;
      else if (ch === ']') inRegexCharClass = false;
      else if (ch === '/' && !inRegexCharClass) inRegex = false;
      else if (ch === '\n') {
        inRegex = false;
        inRegexCharClass = false;
      }
    } else if (ch === '/' && src[i + 1] === '/') {
      const nl = src.indexOf('\n', i + 2);
      i = nl === -1 ? src.length : nl + 1;
      continue;
    } else if (ch === '/' && src[i + 1] === '*') {
      const endComment = src.indexOf('*/', i + 2);
      i = endComment === -1 ? src.length : endComment + 2;
      continue;
    } else if (ch === '/') {
      let prevIdx = i - 1;
      while (prevIdx >= braceStart && /\s/.test(src[prevIdx])) prevIdx--;
      const prevCh = prevIdx >= braceStart ? src[prevIdx] : '';
      if ('(=:[,!&|?{;~+-*%^<>'.includes(prevCh)) {
        inRegex = true;
        inRegexCharClass = false;
      }
    } else if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
    }
    i++;
  }
  return depth === 0 ? i : -1;
}

function replaceGuardedBraceBlocks(
  src: string,
  headRe: RegExp,
  renderReplacement: (m: RegExpExecArray) => string,
): string {
  let out = '';
  let cursor = 0;
  let m: RegExpExecArray | null;
  headRe.lastIndex = 0;
  while ((m = headRe.exec(src)) !== null) {
    const braceStart = m.index + m[0].length - 1;
    const endIdx = scanBalancedBraceBlock(src, braceStart);
    if (endIdx < 0) continue;
    out += src.slice(cursor, m.index) + renderReplacement(m);
    cursor = endIdx;
    headRe.lastIndex = endIdx;
  }
  return cursor === 0 ? src : out + src.slice(cursor);
}

function scanBalancedParenBlock(src: string, parenStart: number): number {
  if (src[parenStart] !== '(') return -1;
  let depth = 1;
  let i = parenStart + 1;
  let quote: string | null = null;
  while (i < src.length && depth > 0) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth--;
    }
    i++;
  }
  return depth === 0 ? i : -1;
}

function stripBalancedVendorIfGuards(src: string, vendorRe: RegExp): string {
  const ifTokenRe = /\bif\s*\(/g;
  let out = '';
  let cursor = 0;
  let m: RegExpExecArray | null;
  while ((m = ifTokenRe.exec(src)) !== null) {
    const parenIdx = m.index + m[0].length - 1;
    const condEnd = scanBalancedParenBlock(src, parenIdx);
    if (condEnd < 0) continue;
    const cond = src.slice(parenIdx + 1, condEnd - 1);
    if (!vendorRe.test(cond)) continue;
    // Only strip defensive existence checks (!window.X, typeof X === 'undefined', X == null, !('X' in window))
    if (!/!|undefined|null|\bin\s+(?:window|globalThis|self)\b/.test(cond)) continue;
    let afterCond = condEnd;
    while (afterCond < src.length && /\s/.test(src[afterCond])) afterCond++;
    if (src[afterCond] === '{') {
      const blockEnd = scanBalancedBraceBlock(src, afterCond);
      if (blockEnd < 0) continue;
      const bodySlice = src.slice(afterCond, blockEnd);
      // Only strip if the body actually mocks/assigns a vendor object (don't strip legitimate `if (!viz) return;`)
      if (!/(?:window|globalThis|self|\bvar|\blet|\bconst|\b[A-Z][A-Za-z0-9]*(?:Viz|Icons|Kit|Layout))\b[\s\S]{0,180}=\s*\{/.test(bodySlice)) continue;
      out += src.slice(cursor, m.index) + 'void(0);';
      cursor = blockEnd;
      ifTokenRe.lastIndex = blockEnd;
    } else {
      // Single-statement braceless guard: `if (!window.X) window.X = { ... };`
      const singleAssignM = src
        .slice(afterCond, afterCond + 120)
        .match(/^(?:(?:window|globalThis|self)\.|(?:var|let|const)\s+)?[A-Z][A-Za-z0-9]*(?:Viz|Icons|Kit|Layout|Loaders)\s*=\s*\{/);
      if (singleAssignM) {
        const braceIdx = afterCond + singleAssignM[0].length - 1;
        const blockEnd = scanBalancedBraceBlock(src, braceIdx);
        if (blockEnd < 0) continue;
        let endWithSemi = blockEnd;
        while (endWithSemi < src.length && /[\s;]/.test(src[endWithSemi])) endWithSemi++;
        out += src.slice(cursor, m.index) + 'void(0);';
        cursor = endWithSemi;
        ifTokenRe.lastIndex = endWithSemi;
      }
    }
  }
  return cursor === 0 ? src : out + src.slice(cursor);
}

function stripDefensiveVendorFallbackGuards(scriptBody: string): string {
  const vendorAlt = ALL_VENDOR_GLOBAL_NAMES.join('|');
  const singleVendorRe = new RegExp(`\\b(?:${vendorAlt})\\b`);

  // 0. Strip any balanced `if (...!window.X / typeof ... undefined / !('X' in window)...) { window.X = { ... }; }`
  let cleaned = stripBalancedVendorIfGuards(scriptBody, singleVendorRe);

  // 1. Strip single-statement `if (!window.X) window.X = { ... }` / `if (typeof window.X === 'undefined') var X = { ... }`
  const ifGuardRe = new RegExp(
    `\\bif\\s*\\(\\s*(?:!\\s*(?:(?:window|globalThis|self)\\.)?(?:${vendorAlt})(?:\\.\\w+)?(?:\\s*(?:\\|\\||&&)\\s*[^{)]+)?|typeof\\s+(?:(?:window|globalThis|self)\\.)?(?:${vendorAlt})(?:\\.\\w+)?\\s*===?\\s*['"]undefined['"](?:\\s*(?:\\|\\||&&)\\s*[^{)]+)?)\\s*\\)\\s*(?:(?=\\{)|(?:(?:window|globalThis|self)\\.|(?:var|let|const)\\s+)(?:${vendorAlt})(?:\\.\\w+)?\\s*=\\s*(?=\\{))\\{`,
    'g',
  );
  cleaned = replaceGuardedBraceBlocks(cleaned, ifGuardRe, () => 'void(0);');

  // 1b. Strip method-level defensive polyfills `window.X.fn = window.X.fn || function(...) { ... }`
  const methodGuardRe = new RegExp(
    `\\b(?:(?:window|globalThis|self)\\.)?(${vendorAlt})\\.(\\w+)\\s*=\\s*(?:(?:window|globalThis|self)\\.)?\\1\\.\\2\\s*(?:\\|\\||\\?\\?)\\s*(?:function\\s*\\([^)]*\\)|\\([^)]*\\)\\s*=>)\\s*\\{`,
    'g',
  );
  cleaned = replaceGuardedBraceBlocks(cleaned, methodGuardRe, () => 'void(0);');

  // 2. Strip `window.X = window.X || { ... }`, `const X = (typeof window !== 'undefined' && window.X) || { ... }`, `var X = X || { ... }`
  const orGuardRe = new RegExp(
    `\\b(?:(const|let|var)\\s+(${vendorAlt})\\s*=\\s*\\(?(?:typeof\\s+[^|?{;]+&&\\s*)?(?:(?:window|globalThis|self)\\.)?\\2\\)?\\s*(?:\\|\\||\\?\\?)|(?:window|globalThis|self)\\.(${vendorAlt})\\s*(?:=\\s*\\(?(?:typeof\\s+[^|?{;]+&&\\s*)?(?:(?:window|globalThis|self)\\.)?\\3\\)?\\s*(?:\\|\\||\\?\\?)|\\|\\|=|\\?\\?=))\\s*\\{`,
    'g',
  );
  cleaned = replaceGuardedBraceBlocks(cleaned, orGuardRe, (m) => {
    const declKind = m[1];
    const declName = m[2];
    const winName = m[3];
    if (declKind && declName) return `${declKind} ${declName} = window.${declName}`;
    return `void(window.${winName})`;
  });

  // 3. Strip ternary defensive guards `const X = typeof X !== 'undefined' ? X : { ... }` / `window.X = window.X ? window.X : { ... }`
  const ternaryGuardRe = new RegExp(
    `\\b(?:(const|let|var)\\s+(${vendorAlt})|(?:window|globalThis|self)\\.(${vendorAlt}))\\s*=\\s*\\(?(?:typeof\\s+(?:window\\s*!==?\\s*['"]undefined['"]\\s*&&\\s*)?(?:(?:window|globalThis|self)\\.)?(?:${vendorAlt})\\s*(?:!==?\\s*['"]undefined['"])?|(?:(?:window|globalThis|self)\\.)?(?:${vendorAlt}))\\)?\\s*\\?\\s*(?:(?:window|globalThis|self)\\.)?(?:${vendorAlt})\\s*:\\s*\\{`,
    'g',
  );
  cleaned = replaceGuardedBraceBlocks(cleaned, ternaryGuardRe, (m) => {
    const declKind = m[1];
    const declName = m[2];
    const winName = m[3];
    if (declKind && declName) return `${declKind} ${declName} = window.${declName}`;
    return `void(window.${winName})`;
  });

  return cleaned;
}

export function sanitizeH5Html(rawHtml: string): string {
  let html = rawHtml
    .replace(/^```(?:html)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();

  // Strip external script/stylesheet CDN tags & block iframe sandbox-escape / secret-API access patterns
  html = html
    .replace(/<script\b[^>]*\bsrc\s*=\s*['"][^'"]+['"][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b[^>]*\bhref\s*=\s*['"]https?:\/\/[^'"]+['"][^>]*>/gi, '')
    .replace(/\bwindow\.open\s*\(/gi, 'void(')
    .replace(/\bnavigator\.sendBeacon\s*\(/gi, 'void(')
    .replace(/\b(?:window\s*\.\s*)?(?:parent|top)\s*\.\s*(?:document|eval|Function|fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB|caches)\b/g, '(void 0)')
    .replace(/\b(?:window\s*\.\s*)?frameElement\b/g, '(null)')
    .replace(/\bdocument\s*\.\s*cookie\b/g, '""')
    .replace(/(['"`])\/api\/(?:settings|keys|projects|series|generate|generate-h5|export-mp4)\b/gi, '$1about:blank#blocked');

  // Normalize harmless `if (!window.X) {...}` / `window.X = window.X || {...}` defensive guards inside inline <script> blocks
  html = html.replace(/<script(\b[^>]*)>([\s\S]*?)<\/script>/gi, (full, attrs: string, body: string) => {
    if (!body || !VENDOR_GLOBAL_RE.test(body)) return full;
    return `<script${attrs}>${stripDefensiveVendorFallbackGuards(body)}</script>`;
  });

  // Auto-heal infamous LLM SVG hallucination: <drop-shadow .../> instead of <feDropShadow .../>
  // (In Chrome/Blink, ANY invalid <filter> makes every SVG element referencing filter="url(#id)" 100% INVISIBLE!)
  // Also strip invalid SVG transform="origin(x y)" hallucinations that crash GSAP's baseVal.consolidate().matrix!
  html = html
    .replace(/<drop-shadow\b/gi, '<feDropShadow')
    .replace(/<\/drop-shadow>/gi, '</feDropShadow>')
    .replace(/\s+transform\s*=\s*(['"])\s*origin\([^)]*\)\s*\1/gi, '')
    .replace(/\bpreserveAspectRatio\s*=\s*(['"])xMidYMid(Meet|Slice)\1/gi, (_m, q: string, mode: string) => `preserveAspectRatio=${q}xMidYMid ${mode.toLowerCase()}${q}`);

  // Verify every filter="url(#id)" points to a real <filter> containing at least one valid <fe*> primitive;
  // if missing or empty, strip the broken filter reference so SVG diagrams never turn invisible!
  const validFilterIds = new Set<string>();
  const filterDefRe = /<filter\b[^>]*\bid\s*=\s*['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/filter>/gi;
  let fm: RegExpExecArray | null;
  while ((fm = filterDefRe.exec(html)) !== null) {
    if (/<fe[A-Z][a-zA-Z]*\b/.test(fm[2])) {
      validFilterIds.add(fm[1]);
    }
  }
  html = html.replace(/\s+filter\s*=\s*(['"])url\(#([^)'"]+)\)\1/gi, (full, _q, id: string) =>
    validFilterIds.has(id) ? full : '',
  );

  // Auto-heal <circle> tags missing cx/cy attributes so GSAP attr:{cx,cy} never throws empty-length SVG console errors
  html = html.replace(/<circle\b([^>]*)>/gi, (full, attrs: string) => {
    let next = attrs;
    if (!/\bcx\s*=/.test(next)) next = ` cx="0"${next}`;
    if (!/\bcy\s*=/.test(next)) next = ` cy="0"${next}`;
    return next === attrs ? full : `<circle${next}>`;
  });

  // Auto-normalize single-number draw-in `stroke-dasharray="N" stroke-dashoffset="N"` on <path>/<line>/<polyline>
  // by adding SVG2 `pathLength="N"` (ONLY when no exposed `marker-end`/`marker-start` arrowhead is sitting at opacity 1!)
  // so 100% of pure curves/lines/rings start cleanly hidden regardless of pixel length without floating tail bars!
  if (!/\.getTotalLength\s*\(/.test(html)) {
    html = html.replace(/<(path|line|polyline)\b([^>]*)>/gi, (full, tag: string, attrs: string) => {
      if (/\bpathLength\s*=/i.test(attrs)) return full;
      const hasExposedMarker =
        /\bmarker-(?:end|start)\s*=/i.test(attrs) &&
        !/\bopacity\s*=\s*['"]0(?:\.0+)?['"]|opacity\s*:\s*0(?:\.0+)?\b/i.test(attrs);
      if (hasExposedMarker) return full;
      const daM = attrs.match(/\bstroke-dasharray\s*=\s*['"]\s*(\d+(?:\.\d+)?)\s*['"]/i);
      const doM = attrs.match(/\bstroke-dashoffset\s*=\s*['"]\s*(\d+(?:\.\d+)?)\s*['"]/i);
      if (!daM || !doM) return full;
      const da = parseFloat(daM[1]);
      const dof = parseFloat(doM[1]);
      if (!Number.isFinite(da) || !Number.isFinite(dof) || da < 20 || Math.abs(da - dof) > da * 0.25) {
        return full;
      }
      return `<${tag} pathLength="${daM[1]}"${attrs}>`;
    });
  }

  // Auto-heal SMIL <animateMotion> particles: SMIL runs on wall-clock from t=0 (floating in empty space before charts appear!)
  // Convert <circle ...><animateMotion ... path="D" .../></circle> into data-smil-path="D" synced cleanly to window.__seek!
  html = html.replace(
    /<circle\b([^>]*)>\s*<animateMotion\b[^>]*\bpath\s*=\s*(['"])([^'"]+)\2[^>]*\/?>\s*(?:<\/animateMotion>\s*)?<\/circle>/gi,
    (_m, attrs: string, _q: string, pathD: string) =>
      `<circle${attrs} data-smil-path="${pathD.replace(/"/g, '&quot;')}" opacity="0" />`,
  );

  // Auto-sync paused GSAP timeline `tl` inside window.__seek if AI forgot to call tl.progress(progress)
  if (
    /\b(?:const|let|var)\s+tl\s*=\s*gsap\.timeline\b/.test(html) &&
    /window\.__seek\s*=\s*function\s*\(\s*([a-zA-Z_$][\w$]*)\s*\)\s*\{/.test(html) &&
    !/window\.__seek\s*=\s*function[\s\S]{0,1600}\btl\.progress\s*\(/.test(html)
  ) {
    html = html.replace(
      /(window\.__seek\s*=\s*function\s*\(\s*([a-zA-Z_$][\w$]*)\s*\)\s*\{)/,
      '$1\n      if (typeof tl !== "undefined" && tl && typeof tl.progress === "function") tl.progress($2);',
    );
  }

  if (!/<html[\s>]/i.test(html)) {
    html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body style="margin:0;overflow:hidden;background:#0F172A;">${html}</body></html>`;
  }

  // Inject bulletproof Canvas2D safety shim so 3D particle radii <= 0 never throw IndexSizeError
  if (!/__canvas3dSafetyShim/.test(html)) {
    const safetyShim = `<script>
(function(){
  if (window.__canvas3dSafetyShim || typeof CanvasRenderingContext2D === 'undefined') return;
  window.__canvas3dSafetyShim = true;
  var origArc = CanvasRenderingContext2D.prototype.arc;
  CanvasRenderingContext2D.prototype.arc = function(x, y, r, s, e, ccw) {
    if (!Number.isFinite(r) || r <= 0) r = 0.01;
    return origArc.call(this, x, y, r, s, e, ccw);
  };
  var origEllipse = CanvasRenderingContext2D.prototype.ellipse;
  if (origEllipse) {
    CanvasRenderingContext2D.prototype.ellipse = function(x, y, rx, ry, rot, s, e, ccw) {
      if (!Number.isFinite(rx) || rx <= 0) rx = 0.01;
      if (!Number.isFinite(ry) || ry <= 0) ry = 0.01;
      return origEllipse.call(this, x, y, rx, ry, rot, s, e, ccw);
    };
  }
})();
</script>`;
    html = /<head[^>]*>/i.test(html)
      ? html.replace(/<head([^>]*)>/i, `<head$1>${safetyShim}`)
      : `${safetyShim}${html}`;
  }

  // Independent SVGPathElement arc-flag sanitizer + SMIL-to-__seek particle sync (heals already-saved H5 scenes too!)
  // Upgrade any previously baked older __svgArcFlagShim (missing hasCompositeSiblings guard) in-place!
  if (/__svgArcFlagShim/.test(html) && (!/hasCompositeSiblings/.test(html) || !/lengthAdjust/.test(html))) {
    html = html.replace(/<script>[\s\S]*?__svgArcFlagShim[\s\S]*?<\/script>/i, '');
  }
  if (!/__svgArcFlagShim/.test(html)) {
    const arcShim = `<script>
(function(){
  if (window.__svgArcFlagShim || typeof SVGPathElement === 'undefined') return;
  window.__svgArcFlagShim = true;
  var origSetAttr = Element.prototype.setAttribute;
  SVGPathElement.prototype.setAttribute = function(name, value) {
    if (name === 'd' && typeof value === 'string' && /[aA]\\s/.test(value)) {
      value = value.replace(
        /([aA])\\s*(-?[\\d.eE+-]+)[\\s,]+(-?[\\d.eE+-]+)[\\s,]+(-?[\\d.eE+-]+)[\\s,]+(-?[\\d.eE+-]+)[\\s,]+(-?[\\d.eE+-]+)([\\s,]+-?[\\d.eE+-]+[\\s,]+-?[\\d.eE+-]+)/g,
        function(_, cmd, rx, ry, rot, f1, f2, xy) {
          return cmd + ' ' + rx + ' ' + ry + ' ' + rot + ' ' + (parseFloat(f1) >= 0.5 ? '1' : '0') + ' ' + (parseFloat(f2) >= 0.5 ? '1' : '0') + xy;
        }
      );
    }
    return origSetAttr.call(this, name, value);
  };
  function syncSmilParticles(progress) {
    var els = document.querySelectorAll('[data-smil-path]');
    if (!els.length) return;
    var p = Math.max(0, Math.min(1, Number(progress) || 0));
    els.forEach(function(el) {
      if (p < 0.55) {
        el.setAttribute('opacity', '0');
        return;
      }
      var d = el.getAttribute('data-smil-path');
      if (!d) return;
      if (!el.__smilHelper) {
        var helper = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        helper.setAttribute('d', d);
        el.__smilHelper = helper;
      }
      try {
        var len = el.__smilHelper.getTotalLength();
        var t = ((p - 0.55) / 0.45 * 1.5) % 1;
        var pt = el.__smilHelper.getPointAtLength(len * t);
        el.setAttribute('cx', pt.x.toFixed(1));
        el.setAttribute('cy', pt.y.toFixed(1));
        el.setAttribute('opacity', '0.95');
      } catch (_) {}
    });
  }
  function autoFitSvgNodeBoxes() {
    if (document.body && document.body.hasAttribute('data-dsl-skin')) return;
    document.querySelectorAll('svg g').forEach(function(g) {
      try {
        var rects = [];
        var polygons = [];
        var texts = [];
        var hasCompositeSiblings = false;
        for (var i = 0; i < g.children.length; i++) {
          var ch = g.children[i];
          var tag = (ch.tagName || '').toLowerCase();
          if (tag === 'rect') rects.push(ch);
          else if (tag === 'polygon') polygons.push(ch);
          else if (tag === 'text') texts.push(ch);
          else if (tag === 'path' || tag === 'line' || tag === 'polyline' || tag === 'circle' || tag === 'ellipse') {
            hasCompositeSiblings = true;
          }
        }
        // Auto-fit centered labels inside triangle/trapezoid <polygon> tiers (e.g. Maslow / Bloom / Testing pyramid apex!)
        if (polygons.length === 1 && texts.length > 0) {
          var rawPts = (polygons[0].getAttribute('points') || '').trim().split(/[\\s,]+/).map(Number);
          var pts = [];
          for (var pi = 0; pi + 1 < rawPts.length; pi += 2) {
            if (Number.isFinite(rawPts[pi]) && Number.isFinite(rawPts[pi + 1])) pts.push([rawPts[pi], rawPts[pi + 1]]);
          }
          if (pts.length >= 3) {
            texts.forEach(function(t) {
              if (!(t.textContent || '').trim()) return;
              var tb = t.getBBox();
              if (!tb || tb.width <= 4) return;
              var tcx = tb.x + tb.width * 0.5;
              // Sample horizontal chord at the upper 35% of the text box (narrowest part of an upward triangle apex!)
              var sampleY = tb.y + tb.height * 0.35;
              var xs = [];
              for (var ei = 0; ei < pts.length; ei++) {
                var a = pts[ei], b = pts[(ei + 1) % pts.length];
                if ((a[1] <= sampleY && b[1] > sampleY) || (b[1] <= sampleY && a[1] > sampleY)) {
                  xs.push(a[0] + ((sampleY - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
                }
              }
              if (xs.length >= 2) {
                xs.sort(function(u, v) { return u - v; });
                var chordL = xs[0], chordR = xs[xs.length - 1];
                if (tcx >= chordL - 4 && tcx <= chordR + 4) {
                  var availW = Math.max(24, chordR - chordL - 10);
                  if (tb.width > availW + 1.5) {
                    t.setAttribute('textLength', availW.toFixed(1));
                    t.setAttribute('lengthAdjust', 'spacingAndGlyphs');
                  }
                }
              }
            });
          }
        }
        // NEVER stretch a <rect> inside a composite group that also contains arrows/paths/circles
        // (stretching the rect rightward swallows the attached arrow and collides with sibling circles!)
        if (hasCompositeSiblings || rects.length !== 1 || texts.length === 0) return;
        var rect = rects[0];
        var rb = rect.getBBox();
        if (!rb || rb.width < 36 || rb.width > 240 || rb.height < 18 || rb.height > 120) return;
        var minL = rb.x + 4;
        var maxR = rb.x + rb.width - 4;
        var needL = 0;
        var needR = 0;
        texts.forEach(function(t) {
          if (!(t.textContent || '').trim()) return;
          var tb = t.getBBox();
          if (!tb || tb.width <= 0) return;
          // Only measure labels whose center actually belongs INSIDE this rect (never distant annotations!)
          var tcx = tb.x + tb.width * 0.5;
          var tcy = tb.y + tb.height * 0.5;
          if (tcy < rb.y - 4 || tcy > rb.y + rb.height + 4) return;
          if (tcx < rb.x - 8 || tcx > rb.x + rb.width + 8) return;
          if (tb.x < minL) needL = Math.max(needL, minL - tb.x);
          if (tb.x + tb.width > maxR) needR = Math.max(needR, tb.x + tb.width - maxR);
        });
        if (needL > 1.5 || needR > 1.5) {
          var padL = Math.min(20, Math.ceil(needL + 3));
          var padR = Math.min(20, Math.ceil(needR + 3));
          var rx = parseFloat(rect.getAttribute('x') || '0');
          var rw = parseFloat(rect.getAttribute('width') || String(rb.width));
          rect.setAttribute('x', (rx - padL).toFixed(1));
          rect.setAttribute('width', (rw + padL + padR).toFixed(1));
        }
      } catch (_) {}
    });
  }
  function autoFitPortraitStage() {
    try {
      // The Studio renderer already fits the logical stage. A second CSS
      // zoom changes its measured width and shrinks every label twice.
      if (window.innerWidth >= window.innerHeight || window.__studioRefit) return;
      var stage = document.querySelector('.h5-stage');
      if (!stage) return;
      stage.style.zoom = '';
      var safeH = window.innerHeight - 10;
      if (stage.scrollHeight > safeH + 10) {
        var ratio = Math.max(0.58, Math.min(0.98, safeH / stage.scrollHeight));
        stage.style.zoom = ratio.toFixed(3);
      }
    } catch (_) {}
  }
  window.addEventListener('DOMContentLoaded', function() {
    setTimeout(function() { autoFitSvgNodeBoxes(); autoFitPortraitStage(); }, 60);
  });
  window.addEventListener('load', function() {
    setTimeout(function() { autoFitSvgNodeBoxes(); autoFitPortraitStage(); }, 140);
  });
  window.addEventListener('resize', function() {
    setTimeout(autoFitPortraitStage, 80);
  });
  window.__svgAutoFitShim = true;
  window.addEventListener('message', function(e) {
    if (e && e.data && e.data.type === 'seek') syncSmilParticles(e.data.progress);
  });
  var origDefine = setInterval(function() {
    if (typeof window.__seek === 'function' && !window.__seek.__smilWrapped) {
      var origSeek = window.__seek;
      var wrapped = function(p) {
        origSeek(p);
        syncSmilParticles(p);
      };
      wrapped.__smilWrapped = true;
      window.__seek = wrapped;
      clearInterval(origDefine);
    }
  }, 30);
  setTimeout(function() { clearInterval(origDefine); }, 3000);
})();
</script>`;
    html = /<head[^>]*>/i.test(html)
      ? html.replace(/<head([^>]*)>/i, `<head$1>${arcShim}`)
      : `${arcShim}${html}`;
  }

  // The SVG compatibility shim listens for seek to update its particles only.
  // Stored scenes may already include that shim from an earlier save.
  const hasSceneSeekListener = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi), ([, body]) => body)
    .some(body => !body.includes('window.__svgArcFlagShim = true') &&
      /(?:addEventListener\s*\(\s*['"]message['"]|\bonmessage\s*=)/.test(body) &&
      /(?:\.type\s*={2,3}\s*['"]seek['"]|['"]seek['"]\s*={2,3}\s*[\w.]+\.type)/.test(body));
  if (!hasSceneSeekListener) {
    const bridge = `
<script>
(function(){
  if (!window.__h5SeekBridgeInstalled) {
    window.__h5SeekBridgeInstalled = true;
    window.addEventListener('message', function(e) {
      if (e && e.data && e.data.type === 'seek' && typeof window.__seek === 'function') {
        var p = Number(e.data.progress);
        if (!Number.isFinite(p)) p = 0;
        try { window.__seek(Math.max(0, Math.min(1, p))); } catch (_) {}
      }
    });
  }
})();
</script>`;
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${bridge}</body>`) : `${html}${bridge}`;
  }

  return html;
}

export {replaceLatexInH5Html, stripOuterLatexDelimiters} from './h5-formula-source';
