import { computeWcagContrast, parseHexColor } from './domain-validators';

export function contrastPairs(text: string | undefined) {
  // Match only an explicitly ordered text/background pair, never two unrelated swatches.
  const labelled = /(?:màu\s+chữ|chữ|foreground|text\s+colou?r)\s*[:=]?\s*(#[\da-f]{6}|#[\da-f]{3})(?![\da-f])\s*(?:[,;/·–-]|trên|on)?\s*(?:màu\s+nền|nền|background)\s*[:=]?\s*(#[\da-f]{6}|#[\da-f]{3})(?![\da-f])/giu;
  const css = (hex: string) => {
    const rgb = parseHexColor(hex)!;
    return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  };
  return Array.from((text || '').normalize('NFC').matchAll(labelled), ([, fg, bg]) => {
    const { ratio, grade } = computeWcagContrast(fg, bg);
    const rounded = ratio.toFixed(2);
    const below = [3, 4.5, 7].some(limit => ratio < limit && Number(rounded) === limit);
    return { foreground: css(fg), background: css(bg), grade, displayed: (below ? '< ' : '') + rounded + ':1' };
  });
}

/** A page may cover several scenes. Select the cited pairs, preserving the page as the authority. */
export function citedContrastPairs(excerpt: string | undefined, page?: string) {
  const cited = contrastPairs(excerpt);
  const original = contrastPairs(page);
  if (!original.length) return cited;
  if (!cited.length) return original.length === 1 ? original : [];
  return cited.every(pair => original.some(item => item.foreground === pair.foreground && item.background === pair.background))
    ? cited : original;
}
