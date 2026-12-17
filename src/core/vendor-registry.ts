import {hasH5DelimitedMath} from './h5-formula-source';
/**
 * Single Source of Truth for Offline H5 Visualization & Simulation Plugins.
 *
 * Shared by:
 * 1. `src/core/video-dsl.ts` (`applyThemeToH5Html`) — lazy `<script>`/`<link>` injection
 * 2. `src/server/lms-html-exporter.ts` (`buildStandaloneLmsHtml`) — offline inline bundling
 * 3. `src/server/h5-generator.ts` (`auditH5SceneQuality`) — valid engine recognition & anti-mockup guard
 *
 * Adding a new plugin here automatically wires it across Studio, Render, MP4, Embed, and Standalone LMS HTML.
 */

export interface VendorPluginSpec {
  id: string;
  globalName: string;
  /** Ordered JS files relative to `public/vendor/` (dependencies first, e.g. `three.min.js` before `three-viz.js`). */
  jsFiles: readonly string[];
  /** Optional CSS files relative to `public/vendor/` (e.g. `katex/katex.min.css`). */
  cssFiles?: readonly string[];
  /** Matches raw or themed H5 HTML that uses this plugin (or its underlying engine). */
  detectRe: RegExp;
  /** Marker filename checked to avoid duplicate injection when already present in `<head>`. */
  injectedMarker: string;
  /** Optional force-injection flag name supported by `applyThemeToH5Html`. */
  forceKey?: 'forceMath' | 'forceSketch' | 'forceThree';
  /** Whether to inject `window.__STUDIO_API_ORIGIN__` before loading (used by HanziViz live API stroke lookup). */
  injectStudioOrigin?: boolean;
}

/**
 * Dependency-ordered list of every offline H5 plugin in `public/vendor/`.
 * Core dependency libraries (katex, rough, chart.js, three.js, tech-icons) come first so
 * higher-level domain engines (e.g. `InteriorViz.lighting3d` using `THREE`, `FlowLayout.archDiagram` using `TechIcons`)
 * always find their dependencies already loaded.
 */
export const VENDOR_REGISTRY: readonly VendorPluginSpec[] = [
  {
    id: 'sim-motion',
    globalName: 'SimMotion',
    jsFiles: ['sim-motion.js'],
    detectRe: /\bSimMotion\b|sim-motion\.js|data-(?:shell|archetype)=["']frameless-canvas["']/,
    injectedMarker: 'sim-motion.js',
  },
  {
    id: 'math',
    globalName: 'MathViz',
    cssFiles: ['katex/katex.min.css'],
    jsFiles: ['katex/katex.min.js', 'math-engine.js'],
    detectRe: /\b(?:MathViz|katex|renderTex|createAxes2D|createCamera3D|drawPolyhedron|drawSurface3D)\b|data-alv-latex|math-engine\.js|katex\.min\.js/,
    injectedMarker: 'math-engine.js',
    forceKey: 'forceMath',
  },
  {
    id: 'sketch',
    globalName: 'SketchViz',
    jsFiles: ['rough.js', 'sketch-engine.js'],
    detectRe: /\b(?:SketchViz|rough\.svg|rough\.canvas|drawPerspectiveGrid|drawPerspectiveBox|drawGoldenRatio|drawDimensionLine|drawSketchTree|drawHumanScale)\b|sketch-engine\.js|rough\.js/,
    injectedMarker: 'sketch-engine.js',
    forceKey: 'forceSketch',
  },
  {
    id: 'chart',
    globalName: 'ChartViz',
    jsFiles: ['chart.umd.min.js', 'chart-viz.js'],
    detectRe: /\bChartViz\b|\bnew\s+Chart\b|\bChart\.register\b|chart-viz\.js|chart\.umd\.min\.js/,
    injectedMarker: 'chart.umd.min.js',
  },
  {
    id: 'echarts',
    globalName: 'EChartsViz',
    jsFiles: ['echarts.min.js', 'echarts-viz.js'],
    detectRe: /\bEChartsViz\b|\becharts\.init\b|echarts-viz\.js|echarts\.min\.js/,
    injectedMarker: 'echarts.min.js',
  },
  {
    id: 'tech-icons',
    globalName: 'TechIcons',
    jsFiles: ['tech-icons.js', 'tech-icons-lucide.js'],
    detectRe: /\bTechIcons\b|FlowLayout\s*\.\s*archDiagram\b|MetaphorViz\s*\.\s*entityFlow\b|tech-icons\.js/,
    injectedMarker: 'tech-icons.js',
  },
  {
    id: 'domain-icons',
    globalName: 'DomainIcons',
    jsFiles: ['domain-icons.js'],
    detectRe: /\bDomainIcons\b|FlowLayout\s*\.\s*archDiagram\b|MetaphorViz\s*\.\s*entityFlow\b|domain-icons\.js/,
    injectedMarker: 'domain-icons.js',
  },
  {
    id: 'scene-assets',
    globalName: 'SceneAssets',
    jsFiles: ['scene-assets.js'],
    detectRe: /\bSceneAssets\b|scene-assets\.js/,
    injectedMarker: 'scene-assets.js',
  },
  {
    id: 'metaphor',
    globalName: 'MetaphorViz',
    jsFiles: ['metaphor-viz.js'],
    detectRe: /\bMetaphorViz\b|metaphor-viz\.js/,
    injectedMarker: 'metaphor-viz.js',
  },
  {
    id: 'sim',
    globalName: 'SimViz',
    jsFiles: ['sim-viz.js'],
    detectRe: /\bSimViz\b|sim-viz\.js/,
    injectedMarker: 'sim-viz.js',
  },
  {
    id: 'three',
    globalName: 'ThreeViz',
    jsFiles: ['sim-motion.js', 'three.min.js', 'three-viz.js'],
    detectRe: /\b(?:ThreeViz|THREE\.|WebGLRenderer|InteriorViz\.lighting3d)\b|three-viz\.js|three\.min\.js/,
    injectedMarker: 'three-viz.js',
    forceKey: 'forceThree',
  },
  {
    id: 'cad3d',
    globalName: 'Cad3DViz',
    jsFiles: ['three.min.js', 'cad3d-viz.js'],
    detectRe: /\bCad3DViz\b|cad3d-viz\.js/,
    injectedMarker: 'cad3d-viz.js',
  },
  {
    id: 'cyber3d',
    globalName: 'Cyber3DViz',
    jsFiles: ['three.min.js', 'cyber3d-viz.js'],
    detectRe: /\bCyber3DViz\b|cyber3d-viz\.js/,
    injectedMarker: 'cyber3d-viz.js',
  },
  {
    id: 'three-loaders',
    globalName: 'ThreeLoaders',
    jsFiles: ['three.min.js', 'three-loaders.js'],
    detectRe: /\b(?:ThreeLoaders|ThreeViz\.loadModel)\b|three-loaders\.js/,
    injectedMarker: 'three-loaders.js',
    injectStudioOrigin: true,
  },
  {
    id: 'flow-layout',
    globalName: 'FlowLayout',
    jsFiles: ['flow-layout.js'],
    detectRe: /\bFlowLayout\b|flow-layout\.js/,
    injectedMarker: 'flow-layout.js',
  },
  {
    id: 'diagram-kit',
    globalName: 'DiagramKit',
    jsFiles: ['diagram-kit.js'],
    detectRe: /\bDiagramKit\b|diagram-kit\.js/,
    injectedMarker: 'diagram-kit.js',
  },
  {
    id: 'motion-kit',
    globalName: 'MotionKit',
    jsFiles: ['motion-kit.js'],
    detectRe: /\bMotionKit\b|motion-kit\.js/,
    injectedMarker: 'motion-kit.js',
  },
  {
    id: 'hanzi',
    globalName: 'HanziViz',
    jsFiles: ['hanzi-viz.js'],
    detectRe: /\bHanziViz\b|hanzi-viz\.js/,
    injectedMarker: 'hanzi-viz.js',
    injectStudioOrigin: true,
  },
  {
    id: 'lang',
    globalName: 'LangViz',
    jsFiles: ['lang-viz.js'],
    detectRe: /\bLangViz\b|lang-viz\.js/,
    injectedMarker: 'lang-viz.js',
  },
  {
    id: 'geo',
    globalName: 'GeoViz',
    jsFiles: ['sim-motion.js', 'geo-viz.js'],
    detectRe: /\bGeoViz\b|geo-viz\.js/,
    injectedMarker: 'geo-viz.js',
  },
  {
    id: 'algo',
    globalName: 'AlgoViz',
    jsFiles: ['algo-viz.js'],
    detectRe: /\bAlgoViz\b|algo-viz\.js/,
    injectedMarker: 'algo-viz.js',
  },
  {
    id: 'tactile',
    globalName: 'TactileViz',
    jsFiles: ['tactile-viz.js'],
    detectRe: /\bTactileViz\b|tactile-viz\.js/,
    injectedMarker: 'tactile-viz.js',
  },
  {
    id: 'python-lab',
    globalName: 'PythonLab',
    jsFiles: ['python-lab-worker.js', 'python-lab.js'],
    detectRe: /\bdata-python-lab\b|\bPythonLab\b|python-lab\.js/,
    injectedMarker: 'python-lab.js',
  },
  {
    id: 'physics',
    globalName: 'PhysicsViz',
    jsFiles: ['physics-viz.js'],
    detectRe: /\bPhysicsViz\b|physics-viz\.js/,
    injectedMarker: 'physics-viz.js',
  },
  {
    id: 'chem',
    globalName: 'ChemViz',
    jsFiles: ['chem-viz.js'],
    detectRe: /\bChemViz\b|chem-viz\.js/,
    injectedMarker: 'chem-viz.js',
  },
  {
    id: 'biomed',
    globalName: 'BioMedViz',
    jsFiles: ['biomed-viz.js'],
    detectRe: /\bBioMedViz\b|biomed-viz\.js/,
    injectedMarker: 'biomed-viz.js',
  },
  {
    id: 'editorial',
    globalName: 'EditorialViz',
    jsFiles: ['editorial-viz.js'],
    detectRe: /\bEditorialViz\b|editorial-viz\.js/,
    injectedMarker: 'editorial-viz.js',
  },
  {
    id: 'design',
    globalName: 'DesignViz',
    jsFiles: ['design-viz.js'],
    detectRe: /\bDesignViz\b|design-viz\.js/,
    injectedMarker: 'design-viz.js',
  },
  {
    id: 'interior',
    globalName: 'InteriorViz',
    jsFiles: ['sim-motion.js', 'interior-viz.js'],
    detectRe: /\bInteriorViz\b|interior-viz\.js|\bGeoViz\s*\.\s*urbanZoning\s*\(/,
    injectedMarker: 'interior-viz.js',
  },
  {
    id: 'wave',
    globalName: 'WaveViz',
    jsFiles: ['wavedrom-viz.js'],
    detectRe: /\bWaveViz\b|wavedrom-viz\.js/,
    injectedMarker: 'wavedrom-viz.js',
  },
  {
    id: 'project',
    globalName: 'ProjectViz',
    jsFiles: ['project-viz.js'],
    detectRe: /\bProjectViz\b|project-viz\.js/,
    injectedMarker: 'project-viz.js',
  },
  {
    id: 'civil',
    globalName: 'CivilViz',
    jsFiles: ['civil-viz.js'],
    detectRe: /\bCivilViz\b|civil-viz\.js/,
    injectedMarker: 'civil-viz.js',
  },
  {
    id: 'finance',
    globalName: 'FinanceViz',
    jsFiles: ['sim-motion.js', 'finance-viz.js'],
    detectRe: /\bFinanceViz\b|finance-viz\.js/,
    injectedMarker: 'finance-viz.js',
  },
  {
    id: 'hospitality',
    globalName: 'HospitalityViz',
    jsFiles: ['hospitality-viz.js'],
    detectRe: /\bHospitalityViz\b|hospitality-viz\.js/,
    injectedMarker: 'hospitality-viz.js',
  },
  {
    id: 'whiteboard',
    globalName: 'WhiteboardViz',
    jsFiles: ['whiteboard-viz.js'],
    detectRe: /\bWhiteboardViz\b|whiteboard-viz\.js/,
    injectedMarker: 'whiteboard-viz.js',
  },
] as const;

export const ALL_VENDOR_GLOBAL_NAMES: readonly string[] = VENDOR_REGISTRY.map((v) => v.globalName);

const GLOBAL_ALT = ALL_VENDOR_GLOBAL_NAMES.join('|');

/** Recognizes any registered offline engine global inside H5 HTML. */
export const VENDOR_GLOBAL_RE = new RegExp(`\\b(?:${GLOBAL_ALT})\\b`);

/** Detects AI overwriting a local vendor global with `const/let/var X = {`. */
export const VENDOR_MOCKUP_DECL_RE = new RegExp(
  `\\b(?:const|let|var)\\s+(?:${GLOBAL_ALT})\\s*=\\s*\\{`,
);

/** Detects AI overwriting OR writing deceptive fallback polyfills (`window.X = {` OR `window.X = window.X || {` / `?? {`) that hide real data inside dead mock code while passing `{}` to the preloaded engine! */
export const VENDOR_MOCKUP_WINDOW_RE = new RegExp(
  `\\b(?:window|globalThis|self)\\.(?:${GLOBAL_ALT})\\s*=\\s*(?:(?:(?:window|globalThis|self)\\.)?(?:${GLOBAL_ALT})\\s*(?:\\|\\||\\?\\?)\\s*)?\\{`,
);

export function resolveRequiredVendorSpecs(
  html: string,
  opts?: { forceMath?: boolean; forceSketch?: boolean; forceThree?: boolean },
): VendorPluginSpec[] {
  const matched: VendorPluginSpec[] = [];
  for (const spec of VENDOR_REGISTRY) {
    const forced =
      (spec.forceKey === 'forceMath' && Boolean(opts?.forceMath)) ||
      (spec.forceKey === 'forceSketch' && Boolean(opts?.forceSketch)) ||
      (spec.forceKey === 'forceThree' && Boolean(opts?.forceThree));
    if (forced || spec.detectRe.test(html) || (spec.id === 'math' && hasH5DelimitedMath(html))) {
      matched.push(spec);
    }
  }
  return matched;
}

export const VENDOR_BUNDLE_VERSION = '20261217v5';

/**
 * Builds ordered `<link>` and `<script>` tags for every vendor plugin needed by `html`
 * that is not already injected.
 */
export function buildVendorHeadTags(
  html: string,
  vendorBaseUrl: string,
  opts?: { forceMath?: boolean; forceSketch?: boolean; forceThree?: boolean },
): string {
  const base = vendorBaseUrl.replace(/\/+$/, '');
  const isHttpOrRelative = /^https?:\/\//i.test(base) || base.startsWith('/');
  const versionSuffix = isHttpOrRelative ? `?v=${VENDOR_BUNDLE_VERSION}` : '';
  const specs = resolveRequiredVendorSpecs(html, opts);
  const tags: string[] = [];
  const emittedFiles = new Set<string>();
  const originMatch = base.match(/^(https?:\/\/[^/]+)/i);
  let studioOriginInjected = html.includes('__STUDIO_API_ORIGIN__');

  for (const spec of specs) {
    if (spec.injectStudioOrigin && originMatch && !studioOriginInjected) {
      studioOriginInjected = true;
      tags.push(`<script>window.__STUDIO_API_ORIGIN__=${JSON.stringify(originMatch[1])};</script>`);
    }
    if (html.includes(spec.injectedMarker)) continue;
    if (spec.cssFiles) {
      for (const cssFile of spec.cssFiles) {
        if (!emittedFiles.has(cssFile)) {
          emittedFiles.add(cssFile);
          tags.push(`<link rel="stylesheet" href="${base}/${cssFile}${versionSuffix}" />`);
        }
      }
    }
    for (const jsFile of spec.jsFiles) {
      if (!emittedFiles.has(jsFile)) {
        emittedFiles.add(jsFile);
        tags.push(`<script src="${base}/${jsFile}${versionSuffix}"></script>`);
      }
    }
  }
  return tags.join('');
}

export interface LmsVendorCollection {
  includesMath: boolean;
  includesSketch: boolean;
  includesHanzi: boolean;
  jsFiles: string[];
  hanziCharsUsed: Set<string>;
}

// Include scene data in HTML attributes and JSON as well as inline script literals.
export function hanziStrokeCharacters(html: string): string[] {
  if (!/\bHanziViz\b/.test(html)) return [];
  const decoded = html.replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})|&#x([0-9a-f]+);|&#(\d+);/gi,
    (original, braced, short, entity, decimal) => {
      const value = decimal ? Number(decimal) : parseInt(braced || short || entity, 16);
      return value <= 0x10ffff ? String.fromCodePoint(value) : original;
    });
  return [...new Set(decoded.match(/\p{Script=Han}/gu) ?? [])];
}

/**
 * Scans all themed beat HTML documents and returns the exact deduplicated set of vendor JS files
 * (plus KaTeX CSS & inline Hanzi character data flags) required by `buildStandaloneLmsHtml`.
 */
export function collectLmsVendorBundle(themedHtmls: readonly string[]): LmsVendorCollection {
  let includesMath = false;
  let includesSketch = false;
  let includesHanzi = false;
  const jsFilesSet = new Set<string>();
  const hanziCharsUsed = new Set<string>();

  for (const html of themedHtmls) {
    if (!html) continue;
    const specs = resolveRequiredVendorSpecs(html);
    for (const spec of specs) {
      if (spec.id === 'math') includesMath = true;
      if (spec.id === 'sketch') includesSketch = true;
      if (spec.id === 'hanzi') {
        includesHanzi = true;
        for (const ch of hanziStrokeCharacters(html)) hanziCharsUsed.add(ch);
      }
      for (const jsFile of spec.jsFiles) {
        jsFilesSet.add(jsFile);
      }
    }
  }

  return {
    includesMath,
    includesSketch,
    includesHanzi,
    jsFiles: Array.from(jsFilesSet),
    hanziCharsUsed,
  };
}
