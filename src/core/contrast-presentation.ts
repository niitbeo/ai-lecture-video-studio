/** Readability is demonstrated on glyphs. A ratio is a label, not a dataset. */
export function needsTypeSpecimens(brief: string, scene = ''): boolean {
  const text = (brief + ' ' + scene).normalize('NFC');
  if (/60\s*[-/:–]\s*30\s*[-/:–]\s*10/.test(text)) return false;
  // Only a request from the author may opt in, never the model's own visual concept.
  if (/(?:vẽ|dựng|tạo|dùng|bằng|draw|plot|use)\s+(?:một |a )?(?:biểu đồ|đồ thị|(?:bar |line )?chart)/i.test(
    brief.replace(/(?:không|đừng|tránh)\s+(?:vẽ|dựng|tạo|dùng)/gi, ''))) return false;
  return /tương phản|\bcontrast\b|\bwcag\b/i.test(text) &&
    /chữ|chú thích|khả năng đọc|typograph|font|poster|text color|readability|#[\da-f]{6}\b/i.test(text);
}

export const specimenDirection = 'Thử độ tương phản trực tiếp trên chữ. Không dùng biểu đồ, cột, trục, gauge hay đồ thị thay mẫu chữ. Không đưa lưới Swiss, thang cỡ chữ, tỷ lệ vàng hoặc DesignViz.typeGrid nếu đề chỉ yêu cầu so màu. Khi so màu, lặp đúng một dòng ngắn 2–3 từ, hiển thị trọn, không ellipsis, trên cùng nền, cùng cỡ, kiểu và độ đậm, chỉ đổi màu chữ. Dùng DesignViz.wcagContrast với sample giống nhau hoặc HTML có data-wcag-specimen="1" trên chữ mẫu, color và background cụ thể. Đặt mã màu, tỷ lệ và kết luận dễ đọc bên ngoài mẫu. Nếu dạy WCAG, tính tỷ lệ từ sRGB thực, xét ngưỡng trước làm tròn, phân biệt chữ thường và chữ lớn. Tách nhãn “Tỷ lệ đo được” cho giá trị thay đổi với màu và dòng tĩnh “AA chữ thường ≥ 4,5:1” nếu dạy ngưỡng này. Không gắn nhãn ngưỡng cho số đo. Luân phiên soi chú thích trên poster, đặt các dòng chữ sát nhau và thử đổi màu tại chỗ.';

export function unrelatedContrastTool(engine?: string, brief = '') {
  if (engine === 'DesignViz.typeGrid') return !/lưới|swiss grid|thang (?:cỡ|tỷ lệ) chữ|giải phẫu chữ|modular scale/i.test(brief);
  return /^(?:EChartsViz\b|Chart(?:JS|\.js)?\b|(?:bar|line|pie)[-_ ]?chart|chart-)/i.test(engine || '');
}

export function typeSpecimenIssue(brief: string, title: string, html: string) {
  if (!needsTypeSpecimens(brief, title)) return;
  const chart = /\b(?:EChartsViz\.\w+|echarts\.init|new\s+Chart|Plotly\.newPlot)\s*\(|\bdata-(?:engine|template|chart-type)=["'](?:chart-|bar|line|pie|EChartsViz)|\bclass=["'][^"']*\b(?:bar-chart|chart-bar|pie-chart)\b/i.test(html);
  const measurement = /wcag|ngưỡng (?:đọc|tương phản)|t[ỷỉ] lệ tương phản|đo (?:độ )?tương phản/i.test(title);
  const sample = /\bdata-wcag-specimen\s*=\s*["']1["']|\bDesignViz\.wcagContrast\s*\(/i.test(html);
  const grid = /\bDesignViz\.typeGrid\s*\(/.test(html) && unrelatedContrastTool('DesignViz.typeGrid', brief);
  if (chart || grid || (measurement && !sample)) return specimenDirection;
  const content = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  // A score shown as the AA minimum must be the fixed normal-text threshold.
  const caption = content.match(/(\d+(?:[.,]\d+)?)\s*:\s*1\s*(?:[·—–-]\s*)?ngưỡng (?:đạt )?(?:chuẩn )?AA (?:cho )?chữ thường/iu);
  if (caption && (Number(caption[1].replace(',', '.')) !== 4.5 || /\.textContent\s*=\s*\w+\s*\[/.test(html))) {
    return 'Không đặt số đo thay đổi bên cạnh nhãn ngưỡng AA. Dùng nhãn “Tỷ lệ đo được” và ghi riêng mức tối thiểu cố định 4,5:1 cho chữ thường.';
  }
}
