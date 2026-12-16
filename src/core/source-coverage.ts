import type { IngestedAsset } from '@/core/video-dsl';

export function sourceCoverageIssues(assets: IngestedAsset[]): string[] {
  const issues: string[] = [];
  for (const asset of assets) {
    if (asset.sourceCoverage?.unreadPages.length) {
      issues.push(`${asset.name}: chưa có văn bản đã đọc ở trang ${asset.sourceCoverage.unreadPages.join(', ')}. Cần OCR/đối chiếu hoặc chọn phần tài liệu có văn bản trước khi tạo bài.`);
    } else if (asset.kind === 'document' && /pdf/i.test(asset.mimeType) && !asset.sourceCoverage &&
      (!asset.extractedText?.trim() || /\(Hình ảnh \/ Biểu đồ trong trang PDF\)/.test(asset.extractedText))) {
      issues.push(`${asset.name}: tài liệu scan cũ chưa có thông tin bao phủ. Hãy nhập lại tài liệu có text/OCR.`);
    }
  }
  return issues;
}

export function assertSourceCoverage(assets: IngestedAsset[]): void {
  const issues = sourceCoverageIssues(assets);
  if (issues.length) throw new Error(issues.join('\n'));
}
