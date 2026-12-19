import { gunzipSync } from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  VENDOR_REGISTRY,
  collectLmsVendorBundle,
  resolveRequiredVendorSpecs,
} from '@/core/vendor-registry';
import { applyThemeToH5Html, type LectureVideoProject } from '@/core/video-dsl';
import { buildStandaloneLmsHtml } from '@/server/lms-html-exporter';
import { auditH5SceneQuality } from '@/server/h5-generator';

const VENDOR_DIR = path.join(process.cwd(), 'public', 'vendor');

describe('VENDOR_REGISTRY Single Source of Truth (Zero LMS HTML 404 Guarantee)', () => {
  it('keeps stroke data beyond the 36th distinct character, in attributes and Unicode escapes', () => {
    const chars = Array.from({length: 40}, (_, i) => String.fromCodePoint(0x4e00 + i)).join('');
    const lesson = '<div data-word="' + chars + '&#x6797;"></div><script>HanziViz . mount("#sim", "\\u597d\\u{20000}")</script>';
    expect([...collectLmsVendorBundle([lesson]).hanziCharsUsed]).toEqual([...chars, '林', '好', '𠀀']);
  });

  it('ensures every registered JS and CSS vendor file physically exists in public/vendor/', () => {
    for (const spec of VENDOR_REGISTRY) {
      for (const jsFile of spec.jsFiles) {
        const full = path.join(VENDOR_DIR, jsFile);
        expect(fs.existsSync(full), `Missing vendor JS: ${jsFile}`).toBe(true);
      }
      for (const cssFile of spec.cssFiles ?? []) {
        const full = path.join(VENDOR_DIR, cssFile);
        expect(fs.existsSync(full), `Missing vendor CSS: ${cssFile}`).toBe(true);
      }
    }
  });

  it('bundles both icon libraries for architecture diagrams, including indirect calls with whitespace', () => {
    for (const source of ['FlowLayout.archDiagram(host, opts)', 'FlowLayout . archDiagram(host, opts)']) {
      const bundle = collectLmsVendorBundle([source]);
      expect(bundle.jsFiles).toEqual(expect.arrayContaining(['flow-layout.js', 'domain-icons.js', 'tech-icons.js']));
    }
    expect(collectLmsVendorBundle(['FlowLayout.connect(host, opts)']).jsFiles).not.toContain('domain-icons.js');
  });

  it('auto-injects every registered plugin in applyThemeToH5Html AND bundles it inline in buildStandaloneLmsHtml', async () => {
    for (const spec of VENDOR_REGISTRY) {
      const sampleHtml = `<!DOCTYPE html><html><head></head><body><div id="stage"></div><script>
        const inst = ${spec.globalName};
        window.__seek = function(p) { void(inst); void(p); };
      </script></body></html>`;

      // 1. Recognized as valid graphic & not rejected by auditH5SceneQuality
      const audit = auditH5SceneQuality(sampleHtml);
      expect(audit.ok, `auditH5SceneQuality failed for ${spec.globalName}: ${audit.errors.join('; ')}`).toBe(true);

      // 2. Mockup override is rejected for every registered plugin
      const fakeMockHtml = `<!DOCTYPE html><html><head></head><body><div id="stage"></div><script>
        const ${spec.globalName} = {};
        window.__seek = function(p) { void(p); };
      </script></body></html>`;
      expect(auditH5SceneQuality(fakeMockHtml).ok).toBe(false);

      // 3. applyThemeToH5Html injects every jsFile
      const themed = applyThemeToH5Html(sampleHtml, 'cream-editorial', {
        mathVendorBaseUrl: '__LMS_VENDOR__',
      });
      for (const jsFile of spec.jsFiles) {
        expect(themed, `applyThemeToH5Html omitted ${jsFile}`).toContain(`__LMS_VENDOR__/${jsFile}`);
      }

      // 4. collectLmsVendorBundle collects every jsFile referenced by themed HTML
      const bundle = collectLmsVendorBundle([themed]);
      for (const jsFile of spec.jsFiles) {
        expect(bundle.jsFiles, `collectLmsVendorBundle omitted ${jsFile}`).toContain(jsFile);
      }
    }

    // 5. End-to-end buildStandaloneLmsHtml embeds CivilViz + ProjectViz + DesignViz + InteriorViz (with Three.js) inline
    const project: LectureVideoProject = {
      id: 'proj_registry_e2e',
      title: 'Kiểm thử Đóng gói LMS Độc lập',
      domain: 'Xây dựng & Cầu đường',
      prompt: 'Test',
      aspectRatio: '16:9',
      stylePreset: 'reel-explainer',
      themeId: 'cream-editorial',
      subtitlePreset: 'reel-beige',
      voiceId: 'vi-VN-NamMinhNeural',
      speechRate: 1.0,
      targetDurationSec: 20,
      assets: [],
      beats: [
        {
          id: 'b1',
          title: 'Civil & BOQ',
          visualMode: 'h5-scene',
          narration: 'Kiểm tra CivilViz và ProjectViz.',
          durationMs: 4000,
          focusX: 0.5,
          focusY: 0.5,
          zoomFrom: 1,
          zoomTo: 1,
          annotations: [],
          h5Html:
            '<!DOCTYPE html><html><head></head><body><div id="a"></div><div id="b"></div><script>const r = CivilViz.roadSection("#a"); const q = ProjectViz.boqTable("#b"); window.__seek=function(p){r.setProgress(p);q.setProgress(p);};</script></body></html>',
        },
        {
          id: 'b2',
          title: 'Interior 3D & Design',
          visualMode: 'h5-scene',
          narration: 'Kiểm tra InteriorViz 3D và DesignViz.',
          durationMs: 4000,
          focusX: 0.5,
          focusY: 0.5,
          zoomFrom: 1,
          zoomTo: 1,
          annotations: [],
          h5Html:
            '<!DOCTYPE html><html><head></head><body><div id="c"></div><div id="d"></div><script>const l = InteriorViz.lighting3d("#c"); const w = DesignViz.wcagContrast("#d"); window.__seek=function(p){l.setProgress(p);w.setProgress(p);};</script></body></html>',
        },
        {
          id: 'b3',
          title: 'Finance & Hospitality',
          visualMode: 'h5-scene',
          narration: 'Kiểm tra FinanceViz và HospitalityViz.',
          durationMs: 4000,
          focusX: 0.5,
          focusY: 0.5,
          zoomFrom: 1,
          zoomTo: 1,
          annotations: [],
          h5Html:
            '<!DOCTYPE html><html><head></head><body><div id="e"></div><div id="f"></div><script>const n = FinanceViz.npvCashflow("#e"); const h = HospitalityViz.revparKpi("#f"); window.__seek=function(p){n.setProgress(p);h.setProgress(p);};</script></body></html>',
        },
      ],
      reviewedByTeacher: false,
      updatedAt: new Date().toISOString(),
    };

    const exported = await buildStandaloneLmsHtml(project);
    const compressed = exported.html.match(/var BUNDLE_GZ = "([A-Za-z0-9+/=]+)"/)?.[1];
    expect(compressed).toBeTruthy();
    const {vendors} = JSON.parse(gunzipSync(Buffer.from(compressed!, 'base64')).toString('utf8'));
    for (const expectedFile of [
      'civil-viz.js',
      'project-viz.js',
      'finance-viz.js',
      'hospitality-viz.js',
      'interior-viz.js',
      'three.min.js',
      'design-viz.js',
      'gsap.min.js',
    ]) {
      expect(vendors[expectedFile], expectedFile).toBeTruthy();
      expect(vendors[expectedFile].length, expectedFile).toBeGreaterThan(100);
    }
  });

  it('auto-pulls three.min.js whenever InteriorViz.lighting3d is used', () => {
    const specs = resolveRequiredVendorSpecs('InteriorViz.lighting3d("#room", { kelvinStart: 2700 })');
    const files = specs.flatMap((s) => s.jsFiles);
    expect(files).toContain('three.min.js');
    expect(files).toContain('interior-viz.js');
    expect(files.indexOf('three.min.js')).toBeLessThan(files.indexOf('interior-viz.js'));
  });

  it('auto-pulls lang-viz.js whenever LangViz.* is used', () => {
    const specs = resolveRequiredVendorSpecs('LangViz.sentenceSurgery("#sim", { before: "The student with extra credit will win." })');
    const files = specs.flatMap((s) => s.jsFiles);
    expect(files).toContain('lang-viz.js');
  });
});
