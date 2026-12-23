import {staleLesson} from './lesson-lineage';
import { lessonIssues, narrationIssues } from '@/core/lesson-contract';
import {RELATION_CALL,RELATION_TOPIC,citedRelations} from '@/core/relation-flow-source';
import {CASHFLOW_TOPIC,CASHFLOW_CALL,citedCashflow} from '@/core/cashflow-source';
import {MARKET_TOPIC,MARKET_CALL,citedMarket} from '@/core/market-source';
import {WHITEBOARD_CALL,citedWhiteboard} from '@/core/whiteboard-source';
import {citedBoq,isBoqScene} from '@/core/boq-source';
import {planEpisodeVisualVariety} from '@/core/episode-visual-variety';
import {citedParcel,parcelEngine,parcelScene} from '@/core/parcel-source';
import {citedZoning,zoningScene} from '@/core/zoning-source';
import { usesGeographicRoute, citedRouteTable } from '@/core/geo-route-source';
import { BOHR_CALL, citedBohrAtom } from '@/core/bohr-source';
import { groupedQuantitySource, groupEngineForScene } from '@/core/grouped-quantity-source';
import { neuronReference } from '../core/neuron-source';
import {tourCostForScene, TOUR_COST_CALL} from '@/core/tour-cost-source';
import {STEP_CALL,expectedStepForScene} from '@/core/step-response-source';
import {BODE_CALL,citedBodeReference} from '@/core/bode-source';
import {citedErdSchema, ERD_CALL, ERD_TOPIC} from '@/core/erd-source';
import {citedTimingReference,SHOW_TIMING_DIAGRAM} from '@/core/wave-timing-source';
import {replaySource} from '@/core/code-replay-source';
import {citedChartObservations, usesObservationChart} from '@/core/chart-observations';
import {glbAreaExpectation} from '@/core/glb-source';
import {stlVolumeExpectation} from '@/core/stl-source';
import {declaresBezierControls} from '@/core/h5-learning-controls';
import {citedBezier} from '@/core/bezier-source';
import { citedContrastPairs } from '@/core/contrast-source';
import {graphSource} from '@/core/graph-source';
import { oscilloscopeSource } from '@/core/oscilloscope-source';
import { citedMathPlot } from '@/core/math-plot-source';
import { scopedMetricChart } from '@/core/metric-chart-source';
import { sankeySource } from '@/core/sankey-source';
import { sourceCpmTable } from '@/core/cpm-source';
import { sourceEvmTable } from '@/core/evm-source';
import { candleExpectation } from '@/core/ohlc-source';
import { auditEpisodeCompositions, continuityGroup } from '@/core/visual-composition';
import { buildProjectTruthAudit } from '@/core/truth-audit';
import {findRenderedPresentationRepeat} from './presentation-render-audit';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs/promises';
import os from 'node:os';
import { representationIssues } from '@/core/visual-semantics';
import { computeSimulationPhaseStarts, isSceneVisualPending, isSingleStageSimulation, type LectureVideoProject } from '@/core/video-dsl';
import { lectureReviewContent } from '@/core/lecture-review';
import { sourceCoverageIssues } from '@/core/source-coverage';
import { auditH5Grounding, resolveBeatSource, verifyStoryboardGrounding, isGroundingDocument, resolveEffectiveGroundingMode } from '@/core/source-grounding';
import { scopeSourceAssets } from '@/core/source-validation';
import { resolveChannelDna } from '@/core/channel-dna';
import {subjectModels} from '@/core/subject-models';
import { lessonProgram } from '@/core/lesson-program';
import { observeTeachingOutput, sortModelExpectation, hasExplicitSurfaceEquation, interactionRequirement, isPrecisionSubjectEngine, requiredTeachingEngine, teachingSceneContent } from '@/core/teaching-design';
import { readAudioBufferStorage } from '@/server/cloud-storage';
import { probeAudioDurationMs, TTS_CACHE_DIR } from '@/server/tts-ffmpeg';
import { verifyH5InBrowser } from './browser-h5-verifier';
import { inlineLocal3dModelsInHtml } from './lms-html-exporter';

export const lectureContentHash = (project: LectureVideoProject) => crypto.createHash('sha256').update(lectureReviewContent(project)).digest('hex');
export function hasCurrentApproval(project: LectureVideoProject): boolean {
  return Boolean(project.reviewedByTeacher && project.teacherReview?.contentHash === lectureContentHash(project));
}

export interface ReadinessIssue { code: string; message: string; beatId?: string }
export class LectureNotReadyError extends Error {
  constructor(public issues: ReadinessIssue[]) { super(issues.map(i => i.message).join('\n')); }
}
/** A delayed export must be tied to the version that passed its request-time review. */
export function assertExportRevision(project: LectureVideoProject, requested: number | undefined): void {
  if (!Number.isInteger(requested) || requested !== (project.revision ?? 0)) {
    throw new Error('Phiên bản yêu cầu xuất MP4 đã thay đổi hoặc thiếu trong job cũ. Hãy gửi lại yêu cầu từ phiên bản hiện tại.');
  }
}

export function inspectLectureContent(project: LectureVideoProject, requireReview = true): ReadinessIssue[] {
  const issues: ReadinessIssue[] = sourceCoverageIssues(project.assets ?? []).map(message => ({code:'SOURCE_COVERAGE', message}));
  const mode = resolveEffectiveGroundingMode({
    requestedMode: project.groundingMode,
    hasTextDocs: project.assets?.some(isGroundingDocument) ?? false,
  });
  if (mode !== 'open-knowledge') {
    const report = verifyStoryboardGrounding({mode, beats:project.beats, assets:project.assets});
    for (const check of report.beats) if (check.status !== 'grounded') issues.push({code:'SOURCE_REVIEW',beatId:check.beatId,message:`${check.beatTitle}: cần đối chiếu nguồn (${check.unmatchedEntities.join('; ') || (check.status === 'unverified' ? 'chưa có nguồn xác minh' : `mức khớp từ ngữ với nguồn còn thấp: ${check.score}/100; cần kiểm tra cách diễn đạt`)}).`});
    const source = project.assets.filter(isGroundingDocument).map(a => a.extractedText ?? '').filter(Boolean);
    const sourceStages = isSingleStageSimulation(project) && project.beats.length
      ? [{...project.beats[0],visualMode:'h5-scene',h5Html:project.sharedStageHtml,sourceRef:undefined}]
      : project.beats;
    for (const beat of sourceStages) if (beat.visualMode === 'h5-scene' && beat.h5Html) {
      const sourceScope = scopeSourceAssets(project.assets.filter(isGroundingDocument), beat.sourceRef);
      const audit = auditH5Grounding({mode:'strict-source',sourceText:sourceScope.text,fullDocumentText:source.join('\n\n'),html:beat.h5Html});
      for (const v of audit.violations) {
        const ref = beat.sourceRef ? ` (${beat.sourceRef})` : '';
        issues.push({code:v.code,beatId:beat.id,message:`${beat.title}${ref}: ${v.detail}${v.offendingValue && !v.detail.includes(v.offendingValue) ? ` [${v.offendingValue}]` : ''}`});
      }
    }
  }
  if (!project.beats.length) issues.push({code:'EMPTY',message:'Bài giảng chưa có cảnh.'});
  const ids = new Set<string>();
  for (const beat of project.beats) {
    if (mode === 'open-knowledge') {
      for (const message of narrationIssues(project.prompt ?? '', [beat.narration ?? ''])) {
        issues.push({code:'SOURCE_REVIEW',beatId:beat.id,message:beat.title+' — '+message});
      }
    }
    if (ids.has(beat.id)) issues.push({code:'DUPLICATE_BEAT',beatId:beat.id,message:`Trùng mã cảnh ${beat.id}.`});
    ids.add(beat.id);
    if (!beat.narration?.trim() || !Number.isFinite(beat.durationMs) || beat.durationMs <= 0) issues.push({code:'INCOMPLETE_BEAT',beatId:beat.id,message:`${beat.title}: thiếu lời giảng hoặc thời lượng không hợp lệ.`});
    if (!isSingleStageSimulation(project) && isSceneVisualPending(beat)) issues.push({code:'VISUAL_MISSING',beatId:beat.id,message:`${beat.title}: hình ảnh chưa hoàn tất.`});
    if (!isSingleStageSimulation(project) && beat.visualMode === 'h5-scene' && beat.h5Html) {
      const brief = mode === 'open-knowledge' ? project.prompt : beat.sourceExcerpt ?? project.prompt;
      if(staleLesson(beat.h5Html,beat,mode==='open-knowledge'?project.prompt:resolveBeatSource(project.assets??[],beat).fullSourceText))
        issues.push({code:'VISUAL_SEMANTICS',beatId:beat.id,message:beat.title+' — Lời, tiêu đề, nhãn hoặc nguồn đã thay đổi sau khi dựng hình. Hãy dựng lại cảnh này.'});
      for (const detail of [...representationIssues(beat, beat.h5Html),
        ...lessonIssues(brief ?? '', project.title+' '+project.domain+' '+beat.title, beat.h5Html)]) {
        issues.push({code:'VISUAL_SEMANTICS',beatId:beat.id,message:beat.title+' — '+detail});
      }
    }
    if (beat.visualMode === 'image-focus' && !project.assets.some(a => a.id === beat.assetId && a.dataUrl)) issues.push({code:'IMAGE_MISSING',beatId:beat.id,message:`${beat.title}: thiếu ảnh gốc.`});
  }
  if (!isSingleStageSimulation(project)) {
    for (const r of auditEpisodeCompositions(project.beats).repeats) {
      if (!r.intentional && r.kind !== 'html-structure') {
        issues.push({
          code: 'PRESENTATION_REPEAT',
          beatId: r.beatId,
          message: `Cảnh ${r.beatId} lặp cấu trúc của ${r.previousBeatId}; cần đổi cách biểu diễn hoặc ghi rõ lý do tiếp nối cùng mô hình.`,
        });
      }
    }
  }
  const truthAudit = buildProjectTruthAudit(project);
  for (const bAudit of truthAudit.beats) {
    for (const ti of bAudit.issues) {
      if (ti.severity === 'error') {
        issues.push({
          code: ti.code,
          beatId: bAudit.beatId,
          message: `${bAudit.beatTitle}: ${ti.messageVi}`,
        });
      }
    }
  }
  if (requireReview && !hasCurrentApproval(project)) {
    issues.push({code:'TEACHER_REVIEW_REQUIRED',message:'Phiên bản hiện tại chưa được đánh dấu đã duyệt.'});
  }
  return issues;
}

export async function inspectLectureReadiness(project: LectureVideoProject, requireReview = false): Promise<ReadinessIssue[]> {
  const issues = inspectLectureContent(project, requireReview);
  // Verify actual bytes and playable duration, including blob-backed audio; never trust audioId alone.
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'lecture-preflight-'));
  try {
    for (const [index, beat] of project.beats.entries()) {
      const fail = (detail: string) => issues.push({code:'AUDIO_MISSING',beatId:beat.id,message:`${beat.title}: ${detail}`});
      if (!beat.audioId || !/^[a-zA-Z0-9_-]{1,160}$/.test(beat.audioId)) { fail('chưa có giọng đọc hợp lệ.'); continue; }
      const buffer = await readAudioBufferStorage(TTS_CACHE_DIR, beat.audioId);
      if (!buffer?.length) { fail('không tìm thấy tệp giọng đọc.'); continue; }
      const local = path.join(tmp, `${index}.mp3`);
      await fs.writeFile(local, buffer);
      const duration = await probeAudioDurationMs(local);
      if (!duration || duration <= 0) fail('không xác minh được âm thanh; hãy kiểm tra tệp và ffprobe.');
      else if (duration > beat.durationMs + 500) fail('thời lượng cảnh ngắn hơn giọng đọc, có nguy cơ cắt mất lời.');
    }
  } finally { await fs.rm(tmp, {recursive:true,force:true}); }
  // Audio and visual diagnostics are independent. Keep reporting both on drafts.
  if (!issues.some(issue => issue.code === 'TEACHER_REVIEW_REQUIRED')) {
    issues.push(...await inspectLectureVisuals(project));
  }
  return issues;
}

async function inspectLectureVisuals(project: LectureVideoProject): Promise<ReadinessIssue[]> {
  const issues: ReadinessIssue[] = [];
  const rendered: { beatId: string; html: string }[] = [];
  const singleStageSim = isSingleStageSimulation(project);
  const stages = singleStageSim && project.beats.length ? [{
    ...project.beats[0], visualMode: 'h5-scene' as const, h5Html: project.sharedStageHtml,
    narration: project.beats.map(b => b.narration).join(' '),
    durationMs: project.beats.reduce((sum, b) => sum + Math.max(800, b.durationMs), 0),
  }] : project.beats;
  // A compiler projection has a concrete renderer. Reuse it only if its
  // lesson plan, saved scene and observed method agree. A generic Studio
  // hint (for example live-code-sim) can otherwise select another plugin.
  const shots = !singleStageSim && project.beats.some(b=>b.h5Html?.includes('data-lesson-compiler="1"'))
    ? lessonProgram(project.prompt || '',project.beats).shots : [];
  const plans = !singleStageSim && project.beats.some(beat=>beat.visualConcept || beat.animationAction)
    ? planEpisodeVisualVariety(project.beats, [], {domain:project.domain, projectTitle:project.title, lessonPrompt: project.prompt}) : [];
  const channelDnaId = resolveChannelDna(project.domain, project.title, project.beats.map(beat => beat.title).join(' ')).id;
  for (const [index, beat] of stages.entries()) {
    if (beat.visualMode !== 'h5-scene' || !beat.h5Html) continue;
    const html = await inlineLocal3dModelsInHtml(beat.h5Html);
    if (html.includes('/api/assets-3d?')) {
      issues.push({code:'MODEL_3D_MISSING',beatId:beat.id,message:`${beat.title}: thiếu tệp mô hình 3D hoặc chưa thể nhúng mô hình vào bài giảng.`});
      continue;
    }
    const usesStudioSimEngine = singleStageSim && /\b(?:Cad3DViz|Cyber3DViz|TactileViz|ThreeViz)\s*\./.test(html);
    // The authoring contract marks interactive results. Describing a click in
    // the narration alone does not turn a process illustration into a lab.
    const marked = /\bdata-learning-(?:state|choice|answer)\b/.test(html);
    const requested = interactionRequirement(beat);
    const teachingInteraction = declaresBezierControls(html) ? (requested === 'none' ? 'parameter' : requested) : marked ? (requested === 'none' ? 'state-controls' : requested) : undefined;
    const checkSurface = /\bThreeViz\s*\.\s*surfacePlot3D\s*\(/.test(html) &&
      hasExplicitSurfaceEquation([beat.title,beat.narration].join(' '));
    const usesSort = /\bAlgoViz\s*\.\s*arraySort\s*\(/.test(html);
    const scopeLesson = /máy hiện sóng|dao động ký|oscilloscope|\bpwm\b/i.test([beat.title,beat.narration].join(' '));
    const usesScope = /\bPhysicsViz\s*\.\s*oscilloscope\s*\(/.test(html);
    const usesCpm = /\bProjectViz\s*\.\s*cpmGantt\s*\(/.test(html);
    const usesEvm = /\bProjectViz\s*\.\s*evmCurve\s*\(/.test(html);
    const usesCandles = /\bFinanceViz\s*\.\s*candlestick\s*\(/.test(html);
    const usesSankey = /\bFinanceViz\s*\.\s*sankey\s*\(/.test(html);
    const usesMetric = /\bEChartsViz\s*\.\s*(?:funnel|gauge|radar)\s*\(/.test(html);
    const projectionLesson=/hình chiếu|chân chiếu|chân đường vuông góc/.test([beat.title,beat.narration].join(' ').toLowerCase());
    const usesMath = /\bMathViz\s*\.\s*(?:drawSurface3D|drawPlane3D|drawPolyhedron|drawMatrixGrid|plotFunction|plotTangent|plotRiemannSum)\s*\(/.test(html);
    const usesSvgSurface = /\bMathViz\s*\.\s*drawSurface3D\s*\(/.test(html);
    const usesSolid = /\bMathViz\s*\.\s*drawPolyhedron\s*\(/.test(html);
    const usesSyntax = /\bEditorialViz\s*\.\s*syntaxTree\s*\(/.test(html);
    const graphTopic=[beat.title,beat.narration].join(' ');
    const graphLesson=/\b(?:bfs|dfs|dijkstra)\b/i.test(graphTopic);
    const bezierLesson = /b[ée]zier|de casteljau/i.test(beat.title+' '+beat.narration) || /DesignViz\.bezierLab/.test(html);
    const contrastLesson = /\bDesignViz\s*\.\s*wcagContrast\s*\(/.test(html) || /(?:kiểm|đo|tính|audit).{0,30}(?:độ tương phản|tỷ lệ tương phản|wcag)/iu.test(beat.title);
    const stlLesson = /thể tích|\bvolume\b/iu.test(graphTopic) && /\bstl\b/i.test(graphTopic+' '+(beat.sourceExcerpt ?? '')+' '+html);
    const glbLesson = /tổng diện tích/iu.test(graphTopic);
    const observationChart = usesObservationChart(html);
    const replay = /\bAlgoViz\s*\.\s*(?:codeStepper|terminal)\s*\(/.test(html);
    const usesTiming = /\bWaveViz\s*\.\s*timing\s*\(/.test(html);
    const checkTiming = usesTiming || (SHOW_TIMING_DIAGRAM.test(graphTopic) && Boolean(citedTimingReference(beat.sourceExcerpt)));
    const checkErd = ERD_CALL.test(html) || ERD_TOPIC.test(graphTopic);
    const usesBode=BODE_CALL.test(html);
    const checkBode=usesBode || /\bbode\b/i.test(graphTopic);
    const checkStep = STEP_CALL.test(html) || (Boolean(expectedStepForScene(graphTopic,beat.sourceExcerpt)));
    const checkTour = TOUR_COST_CALL.test(html) || /giá tour|chi phí tour|chiết tính tour|tour costing/i.test(beat.title);
    const neuronLesson = /nơ.?ron|neuron|perceptron|relu|sigmoid|tanh/i.test(graphTopic) || /AlgoViz\.singleNeuron/.test(html);
    const groupLesson = /SimViz\s*\.\s*(?:isotypeGrid|agentSim)/.test(html) || Boolean(groupEngineForScene(graphTopic,'',groupedQuantitySource(beat.sourceExcerpt)));
    const usesBohr = BOHR_CALL.test(html);
    const checkParcel=parcelScene([beat.title,beat.visualConcept,beat.animationAction].join(' '),html);
    const checkZoning=zoningScene([beat.title,beat.visualConcept,beat.animationAction].join(' '),html);
    const usesRoute = usesGeographicRoute([beat.title,beat.visualConcept,beat.animationAction].join(' '),html);
    const checkBoq=isBoqScene([beat.title,beat.visualConcept,beat.animationAction].join(' '),html);
    const checkCashflow=CASHFLOW_CALL.test(html) || CASHFLOW_TOPIC.test(graphTopic);
    const checkRelations=RELATION_CALL.test(html) || RELATION_TOPIC.test(graphTopic);
    const checkMarket=MARKET_CALL.test(html) || MARKET_TOPIC.test(graphTopic);
    const page = (checkRelations || checkCashflow || checkMarket || WHITEBOARD_CALL.test(html) || checkBoq || checkParcel || checkZoning || usesRoute || usesBohr || groupLesson || neuronLesson || checkTour || checkStep || checkBode || checkErd || checkTiming || replay || observationChart || glbLesson || stlLesson || bezierLesson || contrastLesson || graphLesson || projectionLesson || scopeLesson || usesScope || usesCpm || usesEvm || usesSort || usesSyntax || usesMath || usesCandles || usesSankey || usesMetric) && beat.sourceRef ? scopeSourceAssets(project.assets.filter(isGroundingDocument),beat.sourceRef).text : undefined;
    const expectedGroupedQuantity = groupLesson ? groupedQuantitySource(page ?? beat.sourceExcerpt) ??
      (beat.sourceExcerpt && page?.includes(beat.sourceExcerpt) ? groupedQuantitySource(beat.sourceExcerpt) : undefined) : undefined;
    const expectedCashflow=checkCashflow ? citedCashflow(beat.sourceExcerpt,page) : undefined;
    const expectedMarket=checkMarket ? citedMarket(beat.sourceExcerpt,page) : undefined;
    const expectedBoq=checkBoq ? citedBoq(beat.sourceExcerpt,page) : undefined;
    const expectedParcel=checkParcel ? citedParcel(beat.sourceExcerpt,page) : undefined;
    const expectedZoning=checkZoning ? citedZoning(beat.sourceExcerpt,page) : undefined;
    const expectedRoute = usesRoute ? citedRouteTable(beat.sourceExcerpt,page) : undefined;
    const expectedBohr = usesBohr ? citedBohrAtom(beat.sourceExcerpt,page) : undefined;
    const groupEngine = groupEngineForScene(graphTopic,html,expectedGroupedQuantity);
    const expectedNeuron = neuronLesson ? neuronReference(page ?? beat.sourceExcerpt) ?? (page?.includes(beat.sourceExcerpt || '') ? neuronReference(beat.sourceExcerpt) : undefined) : undefined;
    const scopeExpectation = usesScope || scopeLesson ? oscilloscopeSource(page ?? beat.sourceExcerpt) : undefined;
    const expectedMath = usesMath || projectionLesson ? citedMathPlot(beat.sourceExcerpt || beat.narration,page) : undefined;
    const expectedGraph=graphLesson ? graphSource(page,graphTopic) ?? graphSource(beat.sourceExcerpt,graphTopic) : undefined;
    const expectedBezier = bezierLesson ? citedBezier(beat.sourceExcerpt,page) : undefined;
    const expectedContrast = contrastLesson ? citedContrastPairs(beat.sourceExcerpt, page) : [];
    const hanziSource = /\bHanziViz\b/.test(html) && project.groundingMode !== 'open-knowledge'
      ? (beat.sourceRef ? scopeSourceAssets(project.assets.filter(isGroundingDocument), beat.sourceRef).text : beat.sourceExcerpt) : undefined;
    const topic = teachingSceneContent(beat);
    // A newer planner can suggest a different library. Honour a saved
    // specialist choice only when called by the scene and relevant to it.
    // The verifier still requires a visible result and source-specific checks.
    const observed = observeTeachingOutput(html).engines;
    const shot = shots[index];
    const compiled = shot?.engine && observed.includes(shot.engine) &&
      html.includes('data-lesson-compiler="1"') && html.includes('data-projection="'+shot.view+'"')
      ? shot.engine : undefined;
    const saved = compiled ?? beat.engineHint;
    const matched = saved && (compiled || isPrecisionSubjectEngine(saved,topic)) && observed.includes(saved);
    // Studio requests a free-form opening, without the body scene's planned
    // widget. Do not invent an absent required plugin on the export path.
    // Explicit expectations for source data and actual plugin calls still run.
    const freeOpening = index === 0 && project.beats.length > 1 && !singleStageSim &&
      beat.h5TemplateId === 'ai-generated' && beat.visualPlan?.visualPrimitive === 'custom-svg-metaphor' &&
      !beat.sourceExcerpt && project.groundingMode === 'open-knowledge';
    const selected = matched ? saved : freeOpening ? undefined : requiredTeachingEngine(plans[index]?.teachingDesign);
    // Re-evaluating a legacy lesson must not invent a new API requirement.
    // New models are enforced on generation and checked again when present.
    const applies = !selected || !(selected in subjectModels) || observed.includes(selected);
    const directedEngine = applies && selected && (matched || selected.startsWith('WhiteboardViz.') || ((beat.visualConcept || beat.animationAction) && isPrecisionSubjectEngine(selected,teachingSceneContent(beat)))) ? selected : undefined;
    const audit = await verifyH5InBrowser({
      hanziSource,
      expectedRelations:checkRelations?citedRelations(beat.sourceExcerpt,page):undefined,
      expectedCashflow,expectedMarket,
      expectedWhiteboard: citedWhiteboard(html,beat.sourceExcerpt,page),
      expectedBoq, expectedParcel, expectedZoning, expectedRoute, expectedBohr, expectedNeuron, expectedGroupedQuantity,
      expectedTourCost: checkTour ? tourCostForScene(beat.title, beat.sourceExcerpt, html, page) : undefined,
      expectedStep: checkStep ? expectedStepForScene(graphTopic,beat.sourceExcerpt,html,page) : undefined,
      expectedBode: checkBode ? citedBodeReference(beat.sourceExcerpt,page,usesBode) : undefined,
      expectedErd: checkErd ? citedErdSchema(beat.sourceExcerpt,page) : undefined,
      expectedTiming: checkTiming ? citedTimingReference(beat.sourceExcerpt,page) : undefined,
      expectedReplay: replay ? replaySource(html,beat.sourceExcerpt,page) : undefined,
      expectedObservations: observationChart ? citedChartObservations(beat.sourceExcerpt, page) : undefined,
      expectedGlbArea: glbLesson ? glbAreaExpectation(graphTopic,page || beat.sourceExcerpt,html) : undefined,
      expectedStl: stlLesson ? stlVolumeExpectation(graphTopic, page || beat.sourceExcerpt, html) : undefined,
      expectedBezier,
      expectedContrast,
      expectedGraph,
      syntaxSource: usesSyntax ? page ?? beat.sourceExcerpt : undefined,
      expectedMath,
      expectedMetric: usesMetric ? scopedMetricChart(beat.sourceExcerpt || beat.narration, page) : undefined,
      expectedFlows: usesSankey ? sankeySource(beat.sourceExcerpt || beat.narration,page) : undefined,
      expectedScope: scopeExpectation,
      expectedCpm: usesCpm ? sourceCpmTable(page ?? beat.sourceExcerpt) : undefined,
      expectedEvm: usesEvm ? sourceEvmTable(page ?? beat.sourceExcerpt) : undefined,
      expectedCandles: usesCandles ? candleExpectation(beat.sourceExcerpt || beat.narration,page) : undefined,
      requiredVendorMethod: usesStudioSimEngine
        ? undefined
        : ((expectedCashflow?'FinanceViz.npvCashflow':undefined) ?? (expectedMarket ? (/FinanceViz\s*\.\s*marketEquilibrium\s*\(/.test(html)?'FinanceViz.marketEquilibrium':'FinanceViz.supplyDemand') : undefined) ?? (expectedBoq?'ProjectViz.boqTable':undefined) ?? (expectedParcel?parcelEngine(html):undefined) ?? (expectedZoning?'GeoViz.urbanZoning':undefined) ?? (expectedRoute ? 'GeoViz.mount' : undefined) ?? (expectedBohr ? 'ChemViz.bohrAtom' : undefined) ?? groupEngine ?? (expectedNeuron ? 'AlgoViz.singleNeuron' : expectedBezier ? 'DesignViz.bezierLab' : expectedContrast.length ? 'DesignViz.wcagContrast' : expectedGraph ? 'AlgoViz.treeGraph' : expectedMath?.projection ? 'MathViz.drawPlane3D' : usesScope || scopeExpectation ? 'PhysicsViz.oscilloscope' : usesCpm ? 'ProjectViz.cpmGantt' : usesEvm ? 'ProjectViz.evmCurve' : usesSyntax ? 'EditorialViz.syntaxTree' : usesSolid ? 'MathViz.drawPolyhedron' : usesSvgSurface ? 'MathViz.drawSurface3D' : checkSurface ? 'ThreeViz.surfacePlot3D' : usesSort ? 'AlgoViz.arraySort' : usesCandles ? 'FinanceViz.candlestick' : usesSankey ? 'FinanceViz.sankey' : directedEngine)),
      expectedSort: usesSort ? sortModelExpectation(beat,page) : undefined,
      requireFunctionSurface: checkSurface,
      html,
      themeId: project.themeId,
      brandPaletteId: project.brandPaletteId,
      artStyleId: project.artStyleId,
      aspectRatio: project.aspectRatio,
      subtitleBottomPct: project.subtitleBottomPct,
      channelDnaId,
      beatDurationMs: beat.durationMs, narration: beat.narration,
      simPhaseStarts: singleStageSim ? computeSimulationPhaseStarts(project.beats) : undefined,
      checkBothAspectRatios: true, checkPortraitFill: true,
      teachingInteraction,
      forceRun: true,
    });
    if (audit.skipped || audit.issues.some(issue => issue.code === 'VERIFIER_UNAVAILABLE')) {
      issues.push({code:'VISUAL_REVIEW_UNAVAILABLE',beatId:beat.id,message:`${beat.title}: Chrome chưa kiểm tra được cảnh này. Hãy kiểm tra trình dựng trước khi duyệt hoặc xuất.`});
      break;
    }
    if (!audit.ok) {
      issues.push(...audit.issues.map(issue => ({code:issue.code,beatId:beat.id,message:`${beat.title}: ${issue.messageVi}`})));
      continue;
    }
    const group = continuityGroup(project.beats, index);
    const prior = rendered.filter(previous => !group.has(previous.beatId));
    if (prior.length) {
      try {
        const repeated = await findRenderedPresentationRepeat(html, prior, project);
        if (repeated) issues.push({code:'PRESENTATION_REPEAT',beatId:beat.id,message:`${beat.title}: hình dựng thực tế trùng bố cục cảnh ${repeated.beatId}; cần sửa trước khi duyệt hoặc xuất.`});
      } catch {
        issues.push({code:'VISUAL_REVIEW_UNAVAILABLE',beatId:beat.id,message:`${beat.title}: Chrome chưa đối chiếu được bố cục với các cảnh trước.`});
        break;
      }
    }
    rendered.push({beatId:beat.id,html});
  }
  return issues;
}

export async function assertLectureReady(project: LectureVideoProject): Promise<void> {
  const issues = await inspectLectureReadiness(project);
  if (issues.length) throw new LectureNotReadyError(issues);
}
