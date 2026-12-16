import { CORE_VISUAL_BACKGROUNDS, type BrandPaletteId } from './style-palettes';

export interface AppearanceContext {
  domain?: string;
  title?: string;
  prompt?: string;
}

/**
 * Zero-token, deterministic selection mapped strictly onto the 4 Canonical Light/Dark Themes
 * (`classic-clean` [Trắng Studio], `editorial-flat-vector` [Giấy Kem Học thuật],
 * `edu-dark-keynote` [Tối Obsidian], `edu-blueprint` [Xanh Đêm Kỹ thuật])
 * with `brandPaletteId: 'style-default'` to prevent arbitrary CSS clashes on H5 simulations.
 */
export function resolveAutomaticAppearance(context: AppearanceContext) {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .toLowerCase();
  const text = normalize([context.domain, context.title, context.prompt?.slice(0, 2000)].filter(Boolean).join(' '));
  const choose = (style: string, reason: string) => {
    const bg = CORE_VISUAL_BACKGROUNDS.find((b) => b.artStyleId === style) ?? CORE_VISUAL_BACKGROUNDS[0];
    return {
      ...bg,
      brandPaletteId: 'style-default' as BrandPaletteId,
      appearanceMode: 'auto' as const,
      reason,
    };
  };

  if (/\b(python|javascript|typescript|lap trinh|ma nguon|terminal|sql|thien van|vu tru|cybersecurity|an ninh mang)\b/.test(text)) {
    return choose('edu-dark-keynote', 'Tối Obsidian: nền đen hiện đại làm nổi bật mã lệnh, sơ đồ AI hoặc không gian.');
  }
  if (/\b(kien truc|ket cau|xay dung|ban ve|co khi|mach dien|ky thuat dien|mang may tinh)\b/.test(text)) {
    return choose('edu-blueprint', 'Xanh Đêm Kỹ thuật: nền xanh sâu sắc nét cho bản vẽ, mạch điện và hệ thống.');
  }
  if (/\b(y hoc|y duoc|giai phau|sinh hoc|sinh ly|duoc ly|benh hoc|suc khoe|moi truong|luat|phap ly|hop dong|toan|giai tich|dai so|vat ly|hoa hoc)\b/.test(text)) {
    return choose('classic-clean', 'Trắng Studio: nền trắng tinh gọn, tương phản cao chuẩn bài giảng khoa học & pháp lý.');
  }
  return choose('editorial-flat-vector', 'Giấy Kem Học thuật: nền giấy ấm dịu mắt, dễ đọc cho ngoại ngữ, kinh tế và bài giảng lớp học.');
}
