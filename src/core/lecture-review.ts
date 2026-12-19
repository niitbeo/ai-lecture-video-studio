import {RELATION_CALL} from './relation-flow-source';
import {CASHFLOW_CALL} from './cashflow-source';
import {MARKET_CALL} from './market-source';
import {hasH5DelimitedMath} from './h5-formula-source';
import {STEP_CALL} from './step-response-source';
import {BODE_CALL} from './bode-source';
import { ERD_CALL } from './erd-source';
import { usesNarrationTiming } from './h5-narration-timing';
import type { LectureVideoProject } from '@/core/video-dsl';

/** Stable content snapshot shared by UI invalidation and server approval hashing. */
export function lectureReviewContent(project: LectureVideoProject): string {
  const { revision, updatedAt, reviewedByTeacher, teacherReview, groundingReport, tokenHistory, lastTokenUsage, ...content } = project;
  void revision; void updatedAt; void reviewedByTeacher; void teacherReview; void groundingReport; void tokenHistory; void lastTokenUsage;
  let snapshot = JSON.stringify(canonicalLectureValue(content));
  const rendererChanged = (html?:string) => /\b(?:EChartsViz|InteriorViz|MetaphorViz|WhiteboardViz)\b|<\w+\b[^>]*\btransform=["']translate\(/i.test(html || '');
  if (rendererChanged(project.sharedStageHtml) || project.beats.some(b => rendererChanged(b.h5Html))) {
    snapshot = 'svg-position-chart-precision-v2\n' + snapshot;
  }
  if(project.beats.some(beat=>beat.visualMode==='h5-scene' && RELATION_CALL.test(beat.h5Html??''))) snapshot='relation-topology-v2\n'+snapshot;
  if(project.beats.some(beat=>beat.visualMode==='h5-scene' && CASHFLOW_CALL.test(beat.h5Html??''))) snapshot='cashflow-source-v2\n'+snapshot;
  if(project.beats.some(beat=>beat.visualMode==='h5-scene' && MARKET_CALL.test(beat.h5Html??''))) snapshot='market-policy-v2\n'+snapshot;
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bWhiteboardViz\s*\.\s*(?:board|sketchFlow|conceptPin)\s*\(/.test(beat.h5Html ?? ''))) {
    snapshot = 'whiteboard-source-geometry-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && beat.h5Html &&
      (/\b(?:renderTex|autoRenderInlineMath)\s*\(/.test(beat.h5Html) || hasH5DelimitedMath(beat.h5Html)))) {
    snapshot = 'typeset-formulas-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bMathViz\s*\.\s*drawSurface3D\b/.test(beat.h5Html ?? ''))) {
    snapshot = 'math-surface-domain-v2\n' + snapshot;
  }
  if (project.beats.some(beat => /\bProjectViz\s*\.\s*boqTable\s*\(/u.test(beat.h5Html ?? ''))) snapshot = 'boq-values-v2\n' + snapshot;
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && STEP_CALL.test(beat.h5Html || ''))) {
    snapshot = 'step-response-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && BODE_CALL.test(beat.h5Html || ''))) {
    snapshot = 'bode-response-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && ERD_CALL.test(beat.h5Html || ''))) {
    snapshot = 'erd-schema-v3\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bWaveViz\s*\.\s*timing\b/.test(beat.h5Html || ''))) {
    snapshot = 'digital-timing-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bFinanceViz\s*\.\s*candlestick\b/.test(beat.h5Html || ''))) {
    snapshot = 'ohlc-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bFinanceViz\s*\.\s*sankey\b/.test(beat.h5Html || ''))) {
    snapshot = 'sankey-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\b(?:EChartsViz\s*\.\s*(?:gauge|radar|funnel)|MetaphorViz\s*\.\s*gaugeMeter)\b/.test(beat.h5Html || ''))) {
    snapshot = 'metrics-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bMathViz\s*\.\s*(?:drawMatrixGrid|createAxes2D|plotFunction|plotTangent|plotRiemannSum)\b/.test(beat.h5Html || ''))) {
    snapshot = 'math-plot-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bMathViz\s*\.\s*drawPolyhedron\b/.test(beat.h5Html || ''))) {
    snapshot = 'solid-geometry-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bAlgoViz\s*\.\s*treeGraph\b/.test(beat.h5Html || ''))) {
    snapshot = 'graph-traversal-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bDesignViz\s*\.\s*(?:wcagContrast|wcagRatio|palette603010|hexToRgb)\b/.test(beat.h5Html || ''))) {
    snapshot = 'design-contrast-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bDesignViz\s*\.\s*bezierLab\b/.test(beat.h5Html || ''))) {
    snapshot = 'bezier-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\b(?:ThreeViz\s*\.\s*loadModel|ThreeLoaders\s*\.\s*(?:parseOBJ|loadUrl|normalizeToPlinth))\b/.test(beat.h5Html || ''))) {
    snapshot = 'cad-geometry-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' &&
    /\b(?:ThreeLoaders\s*\.\s*parseSTL|stlText|model\/stl)\b|\.stl\b|['"]stl['"]/i.test(beat.h5Html || ''))) {
    snapshot = 'stl-mesh-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' &&
    /\bThreeLoaders\s*\.\s*parseGLB\b|model\/gltf-binary|\.glb\b|['"]glb['"]/i.test(beat.h5Html || ''))) {
    snapshot = 'glb-geometry-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bChartViz\s*\./.test(beat.h5Html || ''))) {
    snapshot = 'chart-observations-v2\n' + snapshot;
  }
  if (project.beats.some(beat => beat.visualMode === 'h5-scene' && /\bAlgoViz\s*\.\s*(?:codeStepper|terminal)\b/.test(beat.h5Html || ''))) {
    snapshot = 'code-replay-v2\n' + snapshot;
  }
  if (project.beats.some(beat => /\bPhysicsViz\s*\.\s*circuit\s*\(/u.test(beat.h5Html ?? ''))) {
    snapshot = 'circuit-components-v2\n' + snapshot;
  }
  // A re-render of these scenes now changes which state the learner sees during speech.
  if (project.beats.some(beat => /\b(?:InteriorViz\s*\.\s*lotSetback|GeoViz\s*\.\s*urbanZoning)\s*\(/u.test(beat.h5Html ?? ''))) {
    snapshot = 'parcel-dimensions-v2\n' + snapshot;
  }
  if (project.beats.some(beat => /\bGeoViz\s*\.\s*(?:mount|urbanZoning)\s*\(/u.test(beat.h5Html ?? ''))) {
    snapshot = 'geo-cartography-v2\n' + snapshot;
  }
  return project.beats.some(beat => beat.visualMode === 'h5-scene' && usesNarrationTiming(beat.h5Html || ''))
    ? 'narration-timing-v1\n' + snapshot
    : snapshot;
}

export function canonicalLectureValue(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(canonicalLectureValue);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([key, v]) => v !== undefined && key !== 'audioUrl').sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => [key, canonicalLectureValue(v)]));
    return value;
}
