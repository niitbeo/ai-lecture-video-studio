import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { createStarterReelProject } from '@/core/video-dsl';
import { buildStandaloneLmsHtml } from './lms-html-exporter';

describe('Standalone LMS HTML bundle size & vendor tree-shaking', () => {
  it('excludes unused heavy libraries (Three, KaTeX, Interior, Lang) and deduplicates shared runtime blocks', async () => {
    const base = createStarterReelProject();
    const makeFinanceBeat = (idx: number) => ({
      ...base.beats[0],
      id: `beat_${idx}`,
      title: `Cảnh ${idx}: Dòng tiền NPV`,
      narration: `Phân tích dòng tiền chiết khấu bước ${idx}.`,
      visualMode: 'h5-scene' as const,
      audioId: undefined,
      audioUrl: undefined,
      durationMs: 12000,
      h5Html: `<!DOCTYPE html><html><body><div class="h5-stage"><div class="h5-hdr"><h1>NPV ${idx}</h1></div><div class="h5-body"><div id="sim"></div></div></div><script>const viz = FinanceViz.npvTimeline('#sim', { title: 'NPV ${idx}', rate: 10, flows: [-100, 45, 50, 55] }); window.__seek = function(p){ viz.setProgress(p); }; window.__seek(0.8);</script></body></html>`,
    });
    const project = {
      ...base,
      title: 'Thẩm định dự án NPV',
      domain: 'kinh-te',
      assets: [],
      beats: Array.from({ length: 9 }, (_, i) => makeFinanceBeat(i + 1)),
    };

    const result = await buildStandaloneLmsHtml(project, { requireAudio: false });
    const gzMatch = result.html.match(/var BUNDLE_GZ = "([^"]+)";/);
    expect(gzMatch).toBeTruthy();

    const bundle = JSON.parse(
      zlib.gunzipSync(Buffer.from(gzMatch![1], 'base64')).toString('utf8'),
    ) as { sharedBlocks: Record<string, string>; vendors: Record<string, string> };

    const bundledKeys = Object.keys(bundle.vendors);
    expect(bundledKeys).toContain('gsap.min.js');
    expect(bundledKeys).toContain('finance-viz.js');
    // Must NEVER bundle unused libraries via vendorContractGuardScript or h5FrameBridgeScript false matches
    expect(bundledKeys).not.toContain('three.min.js');
    expect(bundledKeys).not.toContain('katex/katex.min.js');
    expect(bundledKeys).not.toContain('katex/katex.min.css');
    expect(bundledKeys).not.toContain('math-engine.js');
    expect(bundledKeys).not.toContain('interior-viz.js');
    expect(bundledKeys).not.toContain('lang-viz.js');
    expect(bundledKeys).not.toContain('algo-viz.js');
    expect(bundledKeys).not.toContain('echarts.min.js');

    // Shared Theme/StageKit/fitStage blocks must be deduplicated across the 9 beats
    expect(Object.keys(bundle.sharedBlocks).length).toBeGreaterThanOrEqual(3);

    // 9-beat Finance lecture without audio must stay ultra-lightweight (< 400 KB!)
    expect(result.sizeBytes).toBeLessThan(400 * 1024);
  });
});
