// Apply the same threshold as the Chrome reading-time check in each viewport.
// Round up to a tenth of a second, allowing for the initial reveal.
export function readingFloorMs(characters: number, requiredSeconds: number, bilingual: boolean, visual: boolean) {
  if (characters < (bilingual ? 360 : 210)) return 0;
  const fraction = bilingual ? 0.52 : visual ? 0.56 : 0.72;
  return Math.ceil(requiredSeconds * fraction * 10 / 0.85) * 100;
}

// Keep the measured minimum with the HTML that it describes. Existing scenes
// without a measurement retain their original timing behaviour.
export function withReadingFloor(html: string, ms?: number) {
  if (!ms || !Number.isFinite(ms) || ms <= 0 || ms > 120000) return html;
  return '<!--studio-read-ms=' + Math.ceil(ms) + '-->' + html.replace(/^<!--studio-read-ms=\d+-->/, '');
}

export function sceneDurationMs(audioMs: number, html?: string) {
  const floor = Number(html?.match(/^<!--studio-read-ms=(\d{1,6})-->/)?.[1] ?? 0);
  return floor > 0 && floor <= 120000 ? Math.max(audioMs, floor) : audioMs;
}
