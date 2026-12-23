import {observeCanvasText,visibleCanvasLabels} from './canvas-labels';
import {mountedGridCounts,gridMismatch,contradictsUncertainty} from '@/core/lesson-checks';
import {visibleSvgLabels,visibleHtmlLabels} from './lesson-labels';
import {sampleMotionEvidence,motionConflicts} from './motion-evidence';
import { readingFloorMs } from '@/core/lesson-timing';
import {visualClaimDrift} from '@/core/lesson-claims';
import {inspectTeachingEvidence} from './teaching-evidence';
import {measureArtwork,type ArtworkSize} from './artwork-size';
import type {RelationSource} from '@/core/relation-flow-source';
import {relationsMatch} from './relation-flow-proof';
import type {CashflowReference} from '@/core/cashflow-source';
import {cashflowMatches} from './cashflow-proof';
import type {MarketSource} from '@/core/market-source';
import {marketMatches} from './market-proof';
import {whiteboardMatches} from './whiteboard-proof';
import type {WhiteboardReference} from '@/core/whiteboard-source';
import {rootSurfaceProofScript} from './root-surface-proof';
import type {BoqSource} from '@/core/boq-source';
import {renderedBoqMatches} from './boq-proof';
import {renderedParcelMatches} from './parcel-proof';
import type {ParcelReference} from '@/core/parcel-source';
import {zoningTimeAnchors} from '@/core/zoning-source';
import {renderedZoningMatches,zoningCursorFollowsSpeech} from './zoning-proof';
import type {ZoningReference} from '@/core/zoning-source';
import type { RouteTable } from '@/core/geo-route-source';
import { renderedRouteMatches } from './geo-route-proof';
import type { BohrReference } from '@/core/bohr-source';
import { renderedBohrMatches } from './bohr-proof';
import type { GroupedQuantity } from '@/core/grouped-quantity-source';
import type { neuronReference } from '../core/neuron-source';
import { hanziStrokeCharacters } from '@/core/vendor-registry';
import {tourCostDisplay, type TourCostReference} from '@/core/tour-cost-source';
import {openVerifierContext,VerifierBrowserLeases} from './verifier-context';
import type {StepReference} from '@/core/step-response-source';
import {renderedStepMatches} from './step-response-proof';
import type {BodeReference} from '@/core/bode-source';
import {bodeCursorMatchesSpeech,renderedBodeMatches} from './bode-proof';
import type {ErdReference} from '@/core/erd-source';
import {renderedErdMatches} from './erd-proof';
import type {TimingReference} from '@/core/wave-timing-source';
import {renderedTimingMatches} from './wave-timing-proof';
import type {ReplaySource} from '@/core/code-replay-source';
import {matchesRenderedReplay} from './code-replay-proof';
import {renderedChartMatches} from './chart-observation-proof';
import type {ChartObservations} from '@/core/chart-observations';
import {statedGlbAreas} from '@/core/glb-source';
import {statedStlVolumes} from '@/core/stl-source';
import {bezierRenderMatches,checkBezierSpeech} from './bezier-render-check';
import type {BezierExercise} from '@/core/bezier-source';
import type { contrastPairs } from '@/core/contrast-source';
import type {SourceGraph} from '@/core/graph-source';
import {oscilloscopeClaimIssues,type ScopeTable} from '@/core/oscilloscope-source';
import type { MathPlotSource } from '@/core/math-plot-source';
import type { MetricChartTable } from '@/core/metric-chart-source';
import type { SankeyRow } from '@/core/sankey-source';
import type {CpmTable} from '@/core/cpm-source';
import type { EvmTable } from '@/core/evm-source';
import type { CandleExpectation } from '@/core/ohlc-source';
import { checkPythonLab, checkTeachingInteraction } from './teaching-interaction-check';
import type { LearningInteraction } from '@/core/teaching-design';
/**
 * Real Headless Chromium DOM & Pixel Geometry Verifier (Pillar 2 — 0 AI tokens, ~250ms/scene)
 *
 * Instead of relying solely on fragile regexes to guess whether LLM-written SVG/CSS overflows
 * or collides, this module renders the actual themed H5 scene in a warm persistent local
 * Chromium instance (via playwright-core), seeks to key timeline checkpoints (20% & 90%),
 * and inspects real `getBoundingClientRect()` geometry at both 16:9 and 9:16!
 *
 * Checks for:
 *  - Uncaught JS runtime errors (TypeError / GSAP crash)
 *  - SVG <text> overflowing its enclosing <rect> box
 *  - SVG <circle> colliding with a sibling <rect> edge
 *  - Separate visible SVG <text> labels colliding with each other
 *  - Cards / SVG node boxes stuck invisible (opacity < 0.25) at progress = 0.90
 *  - Severe stage clipping / overflow in 16:9 or 9:16
 */

import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { chromium, type Browser, type Page } from 'playwright-core';
import { applyThemeToH5Html, type AspectRatio, type BrandPaletteId, type VideoThemeId, type VisualArtStyleId } from '@/core/video-dsl';
import type { ChannelDnaId } from '@/core/channel-dna';
import { VENDOR_REGISTRY } from '@/core/vendor-registry';
import { auditH5TruthChecks } from '@/core/truth-audit';
import { inlineLocal3dModelsInHtml } from './lms-html-exporter';

export type BrowserH5IssueCode =
  | 'VERIFIER_UNAVAILABLE'
  | 'JS_RUNTIME_ERROR'
  | 'MATH_RENDER_ERROR'
  | 'MODEL_3D_RENDER_ERROR'
  | 'VENDOR_CONTRACT_ERROR'
  | 'VENDOR_NOT_RENDERED'
  | 'INTERACTION_MISSING'
  | 'INTERACTION_STATE_ERROR'
  | 'SVG_TEXT_OVERFLOW'
  | 'SVG_SHAPE_COLLISION'
  | 'SVG_TEXT_COLLISION'
  | 'SVG_CONNECTOR_COLLISION'
  | 'SVG_DANGLING_ARROW'
  | 'PORTRAIT_READABILITY'
  | 'ARTWORK_TOO_SMALL'
  | 'READING_TIME_TIGHT'
  | 'BLANK_CANVAS'
  | 'LAYOUT_IMBALANCE'
  | 'GLUED_SIBLING_CARDS'
  | 'STUCK_INVISIBLE'
  | 'STAGE_CLIP'
  | 'OPAQUE_BOX_COVERING_TEXT'
  | 'STROKE_IN_CAPTION_BAND'
  | 'LOW_COLOR_CONTRAST'
  | 'SOURCE_CONFLICT'
  | 'MATH_MISMATCH'
  | 'PERCENTAGE_SUM_MISMATCH'
  | 'LEDGER_IMBALANCE'
  | 'QUIZ_ANSWER_MISMATCH'
  | 'NARRATION_VISUAL_MISMATCH'
  | 'STATIC_SIMULATION'
  | 'CALLOUT_OCCLUDES_DIM_LINE';

export interface BrowserH5Issue {
  code: BrowserH5IssueCode;
  viewport: '16:9' | '9:16';
  progress: number;
  messageVi: string;
}

export interface ReadingTimeCheckResult {
  minimumMs?: number;
  totalChars: number;
  requiredReadSec: number;
  availableHoldSec: number;
  tight: boolean;
}

export interface BrowserH5VerifyResult {
  countedSticks?:string[];
  ok: boolean;
  skipped?: boolean;
  durationMs: number;
  issues: BrowserH5Issue[];
  /** Optional 16:9 JPEG screenshot (base64, without data: prefix) captured at progress=0.92 for VLM QA */
  screenshot169Base64?: string;
  /** Optional 2x2 multi-frame filmstrip JPEG (p=0.15, 0.40, 0.68, 0.92 + 6x6 Visual Anchor Grid on F4) */
  filmstrip169Base64?: string;
  visibleFrameLabels?:string[][];
  /** Real pixel-change percentage (0-100) across the 4 timeline keyframes (detects frozen/dead animations) */
  motionDeltaPct?: number;
  /** Viewer reading-time hold check (ported from lemo-opuscar readcheck.mjs) */
  readingTimeCheck?: ReadingTimeCheckResult;
}

export interface VerifyH5InBrowserOptions {
  html: string;
  /** Product requirement for an explicitly requested parameter-slider experiment. */
  requireInteractiveControls?: boolean;
  teachingInteraction?: LearningInteraction;
  themeId?: VideoThemeId;
  aspectRatio?: AspectRatio;
  brandPaletteId?: BrandPaletteId;
  channelDnaId?: ChannelDnaId;
  artStyleId?: VisualArtStyleId;
  subtitleBottomPct?: number;
  requiredVendorMethod?: string;
  expectedSticks?: number[];
  checkPortraitFill?: boolean;
  expectedCashflow?: CashflowReference;
  expectedMarket?: MarketSource;
  expectedRelations?: RelationSource;
  expectedWhiteboard?: WhiteboardReference;
  syntaxSource?: string;
  expectedFlows?: SankeyRow[];
  expectedStep?: StepReference;
  expectedBode?: BodeReference;
  expectedErd?: ErdReference;
  expectedTiming?: TimingReference;
  expectedReplay?: ReplaySource;
  expectedObservations?: ChartObservations;
  expectedMetric?: MetricChartTable;
  expectedTourCost?: TourCostReference;
  expectedMath?: MathPlotSource;
  expectedCandles?: CandleExpectation;
  expectedEvm?: EvmTable;
  expectedCpm?: CpmTable;
  expectedScope?: ScopeTable;
  expectedGraph?:SourceGraph;
  expectedGlbArea?: number;
  expectedStl?: {volume?: number};
  hanziSource?: string;
  expectedBezier?: BezierExercise;
  expectedContrast?: ReturnType<typeof contrastPairs>;
  expectedRoute?: RouteTable;
  expectedZoning?: ZoningReference;
  expectedBoq?: BoqSource;
  expectedParcel?: ParcelReference;
  expectedBohr?: BohrReference;
  expectedGroupedQuantity?: GroupedQuantity;
  expectedNeuron?: ReturnType<typeof neuronReference>;
  expectedSort?: { algorithm?: string; conflictingAlgorithm?: boolean; input?: number[]; order?: 'asc' | 'desc' };
  requireFunctionSurface?: boolean;
  /** Optional beat duration in milliseconds for readcheck.mjs hold-time audit */
  beatDurationMs?: number;
  simPhaseStarts?: number[];
  narration?: string;
  /** Default true: checks both 16:9 (960x540) and 9:16 (540x960) */
  checkBothAspectRatios?: boolean;
  /** Capture compact 16:9 JPEG screenshot at progress=0.9 for OpenMAIC-style VLM visual audit */
  captureScreenshot169?: boolean;
  /** Force running even inside test harnesses (e.g. verify:visual script) */
  forceRun?: boolean;
}

const VENDOR_DIR = path.join(process.cwd(), 'public', 'vendor');
const LOCAL_VENDOR_ORIGIN = 'http://h5-verifier.local';

function syntaxProofScript(source: string): string {
  return `;(function(source) {
    const original = window.EditorialViz.syntaxTree;
    const words = value => (String(value).normalize('NFC').toLowerCase().match(/[\\p{L}\\p{M}\\p{N}]+(?:['’][\\p{L}]+)*/gu) || []).join(' ');
    window.EditorialViz.syntaxTree = function(target, options) {
      const model = original.apply(this, arguments);
      const host = typeof target === 'string' ? document.querySelector(target) : target;
      const leaves = Array.from(host?.querySelectorAll('[data-syntax-leaf]') || [])
        .sort((a,b) => Number(a.dataset.syntaxLeaf) - Number(b.dataset.syntaxLeaf));
      const leafTexts = leaves.map(el => el.textContent || '');
      const rawLeafText = leafTexts.join(' ');
      const hasSubstitutionSlot = /[\\[\\]<>\\/]|___|\\.\\.\\.|…/.test(rawLeafText);
      const isGrammarRuleTree = /(?:subject|verb|object|clause|mệnh đề|chủ ngữ|động từ|tân ngữ|từ phụ thuộc|dependent word|preposition|gerund|infinitive|fragment|run-on|cụm giới từ)/i.test(rawLeafText);
      const sentence = words(rawLeafText);
      const cleanSource = String(source || '').replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F]+/g, ' ');
      const cited = ' ' + words(cleanSource) + ' ';
      const examples = Array.from(cleanSource.matchAll(/(?:câu (?:tiếng anh|gốc|cần phân tích)|source sentence)\\s*[:：]\\s*[“"]([^"“”]+)[”"]/giu), match => words(match[1]));
      const isBranchingPhraseTree = !examples.length && /thay (?:một |1 )?khối|biến hóa|nhánh thực tế|ví dụ minh họa|hoặc\\b/i.test(cleanSource) && leafTexts.filter(t => { const w = words(t); return w && cited.includes(' ' + w + ' '); }).length >= 1;
      if (!sentence || (examples.length ? !examples.includes(sentence) : (!hasSubstitutionSlot && !isGrammarRuleTree && !isBranchingPhraseTree && !cited.includes(' ' + sentence + ' ')))) {
        (window.__H5_CONTRACT_ERRORS__ ||= []).push('Các từ trên lá cây cú pháp phải ghép lại đúng thứ tự trong câu nguồn.');
      }
      return model;
    };
  })(${JSON.stringify(source)});
`;
}

/** Probe the final state through the same MathViz calls used to produce the SVG. */
function mathProofScript(source: MathPlotSource): string {
  return `;(function(ref) {
    var api=window.MathViz, checks=new Map();
    var close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-8+1e-6*Math.abs(b);
    var value=(coeff,x)=>coeff.reduceRight((y,c)=>y*x+c,0);
    if(ref.projection){
      var projection=ref.projection, planes=new Map(), segments=new Map(), cameras=new WeakMap();
      var xyz=p=>Array.isArray(p)?p:[p?.x,p?.y,p?.z];
      var sub=(a,b)=>a.map((v,i)=>v-b[i]);
      var dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
      var nodes=projection.corners;
      var u=sub(nodes[1],nodes[0]),v=sub(nodes[2],nodes[0]);
      var span=Math.max(Math.hypot(...u),Math.hypot(...v));
      var tangent1=u.map(x=>x/span),tangent2=v.map(x=>x/span);
      var normal=tangent1.map((_,i)=>tangent1[(i+1)%3]*tangent2[(i+2)%3]-tangent1[(i+2)%3]*tangent2[(i+1)%3]);
      var norm=Math.hypot(...normal);
      var near=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<=span*2e-9+16*Number.EPSILON*Math.max(Math.abs(x),Math.abs(b[i])));
      var screen=(a,b)=>Math.abs(a.x-b.x)<=.1 && Math.abs(a.y-b.y)<=.1;
      function checkAtEnd(method,seen,valid){
        var original=api[method];
        api[method]=function(...args){
          var element=original.apply(this,args);
          for(var node of seen.keys())if(!node.isConnected)seen.delete(node);
          if(element){seen.set(element,()=>valid(element,args));cameras.set(element,args[1]);}
          return element;
        };
      }
      checkAtEnd('drawPlane3D',planes,(poly,args)=>{
        var corners=args[2];
        return corners.length===poly.points.length && corners.every((corner,i)=>{
          var p=xyz(corner), expected=args[1].project(...p);
          return Math.abs(dot(sub(p,nodes[0]),normal))<=span*norm*2e-9 && screen(poly.points[i],expected);
        });
      });
      checkAtEnd('drawSegment3D',segments,(line,args)=>{
        var a=xyz(args[2]),b=xyz(args[3]);
        if(!(near(a,projection.point)&&near(b,projection.foot) || near(b,projection.point)&&near(a,projection.foot)))return false;
        var start={x:line.x1.baseVal.value,y:line.y1.baseVal.value},end={x:line.x2.baseVal.value,y:line.y2.baseVal.value};
        return screen(start,args[1].project(...a)) && screen(end,args[1].project(...b));
      });
      function visible(node){
        if(!node.isConnected || !node.getClientRects().length)return false;
        for(var el=node;el;el=el.parentElement){
          var st=getComputedStyle(el);
          if(st.display==='none' || st.visibility==='hidden' || Number(st.opacity)<.01)return false;
        }
        return true;
      }
      // Compare the painted diagram in viewport coordinates, including any nested SVG transforms.
      function onScreen(node,projected){
        return new DOMPoint(projected.x,projected.y).matrixTransform(node.getScreenCTM());
      }
      function hasLabel(plane,name,world){
        var center=onScreen(plane,cameras.get(plane).project(...world));
        return Array.from(plane.ownerSVGElement.querySelectorAll('text')).some(label=>{
          var text=label.textContent.trim();
          if(!visible(label) || !(text===name || text.startsWith(name+'(') || text.startsWith(name+' (')))return false;
          var r=label.getBoundingClientRect();
          var gap=Math.hypot(Math.max(0,r.left-center.x,center.x-r.right),Math.max(0,r.top-center.y,center.y-r.bottom));
          if(gap<=Math.max(8,2.5*r.height))return true;
          return Array.from(plane.ownerSVGElement.querySelectorAll('line')).some(leader=>{
            if(!visible(leader) || getComputedStyle(leader).stroke==='none')return false;
            var start=onScreen(leader,{x:leader.x1.baseVal.value,y:leader.y1.baseVal.value});
            var end=onScreen(leader,{x:leader.x2.baseVal.value,y:leader.y2.baseVal.value});
            var links=(p,q)=>Math.hypot(p.x-center.x,p.y-center.y)<=4 &&
              Math.hypot(Math.max(0,r.left-q.x,q.x-r.right),Math.max(0,r.top-q.y,q.y-r.bottom))<=r.height;
            return links(start,end)||links(end,start);
          });
        });
      }
      checks.set('MathViz.drawPlane3D / đoạn chiếu',()=>{
        if(projection.issue || ref.conflict)return false;
        var positions=[projection.foot,projection.point,...nodes];
        return Array.from(planes).some(([plane,valid])=>visible(plane) && valid() &&
          projection.names.every((name,i)=>hasLabel(plane,name,positions[i])) &&
          Array.from(segments).some(([line,validLine])=>line.ownerSVGElement===plane.ownerSVGElement && visible(line) &&
            getComputedStyle(line).stroke!=='none' && parseFloat(getComputedStyle(line).strokeWidth)>0 && validLine() &&
            nodes.concat([projection.point]).every(p=>screen(onScreen(plane,cameras.get(plane).project(...p)),onScreen(line,cameras.get(line).project(...p))))));
      });
    }
    if(ref.conflict)checks.set('MathViz / trang nguồn',()=>false);
    var solidDraws=[];
    function matchesSolid(source, vertices, faces, labels) {
      if (!Array.isArray(vertices)||!Array.isArray(faces)||!Array.isArray(labels) ||
          vertices.length!==source.labels.length||labels.length!==vertices.length) return false;
      const index=source.labels.map(name=>labels.indexOf(name));
      if(index.some(v=>v<0)) return false;
      const points=index.map(i=>{
        const point=vertices[i];
        return Array.isArray(point)?point:[point?.x,point?.y,point?.z];
      });
      if(points.some(p=>p.length!==3 || !p.every(Number.isFinite))) return false;
      if(source.metricOnly){
        // A drawing may change world units and camera pose. All pairwise distances
        // must scale together, including face and body diagonals.
        const dist=(p,q)=>Math.hypot(...p.map((n,i)=>n-q[i]));
        const ratio=dist(points[0],points[1])/dist(source.vertices[0],source.vertices[1]);
        if(!Number.isFinite(ratio)||ratio<=0) return false;
        for(let i=0;i<points.length;i++)for(let j=0;j<i;j++){
          const expected=dist(source.vertices[i],source.vertices[j])*ratio;
          if(Math.abs(dist(points[i],points[j])-expected)>1e-7*expected) return false;
        }
      } else if(points.some((p,i)=>p.some((x,j)=>Math.abs(x-source.vertices[i][j])>1e-8))) return false;
      // Compare face boundaries independent of starting corner and winding.
      const key=(f)=>f.map((v,i)=>[v,f[(i+1)%f.length]].sort((a,b)=>a-b).join('-')).sort().join(',');
      const actual=faces.map(f=>{
        const ids=Array.isArray(f)?f:f?.indices;
        if(!Array.isArray(ids)) return '';
        const boundary=ids.length>=4 && ids[0]===ids[ids.length-1]?ids.slice(0,-1):ids;
        return key(boundary.map(i=>index.indexOf(i)));
      });
      return JSON.stringify(actual.sort())===JSON.stringify(source.faces.map(key).sort());
    }
    ['plotFunction','plotTangent','plotRiemannSum','drawMatrixGrid','drawPolyhedron'].forEach(method=>{
      var original=api[method];
      api[method]=function(...args) {
        var target=method==='drawPolyhedron' && ref.solid && (typeof args[0]==='string'?document.querySelector(args[0]):args[0]);
        var oldFaces=target ? new Set(target.querySelectorAll('polygon')) : null;
        var drawn=original.apply(this,args);
        if(target) {
          solidDraws=solidDraws.filter(d=>d.faces.some(f=>f.isConnected));
          var faces=Array.from(target.querySelectorAll('polygon')).filter(f=>!oldFaces.has(f));
          if(faces.length>=4) solidDraws.push({faces,ok:matchesSolid(ref.solid,args[2],args[3],args[4]?.vertexLabels)});
        }
        checks.set(method,()=>{
          if (ref.conflict) return false;
          if (method==='drawPolyhedron') {
            if (!ref.solid) return true;
            var models=solidDraws.filter(d=>d.faces.some(f=>f.isConnected && f.getBoundingClientRect().width>1 && f.checkVisibility({opacityProperty:true,visibilityProperty:true})));
            return models.length>0 && models.every(d=>d.ok && d.faces.every(f=>f.isConnected));
          }
          if (method==='drawMatrixGrid') {
            if (!ref.matrix) return true;
            var hasBox=args[1] && !Array.isArray(args[1]) && typeof args[1].width==='number';
            var matrix=args[hasBox?2:1], t=args[hasBox?3:2] ?? 1;
            return JSON.stringify(matrix)===JSON.stringify(ref.matrix) && close(t,1);
          }
          if (!ref.coefficients) return true;
          var k=typeof args[0]?.toX==='function'?0:1;
          var axes=args[k],fn=args[k+1],left=ref.interval?.[0] ?? axes.options.xRange[0],right=ref.interval?.[1] ?? axes.options.xRange[1];
          for(var i=0;i<=10;i++) {
            var x=left+(right-left)*i/10;
            if(!close(fn(x),value(ref.coefficients,x))) return false;
          }
          if (method==='plotTangent' && ref.point!==undefined) {
            var x0=args[k+2],derivative=ref.coefficients.slice(1).map((c,i)=>c*(i+1));
            var exact=value(derivative,ref.point);
            return close(x0,ref.point)&&close(drawn.y0,value(ref.coefficients,ref.point))&&
              Number.isFinite(drawn.slope)&&Math.abs(drawn.slope-exact)<=1e-4*(1+Math.abs(exact));
          }
          if (method==='plotRiemannSum') {
            var opts=typeof args[k+2]==='number'?{a:args[k+2],b:args[k+3],n:args[k+4],...args[k+5]}:args[k+2] || {};
            var a=opts.a ?? 0,b=opts.b ?? 3,n=opts.n ?? 10,rule=opts.mode || opts.method || 'mid';
            if(rule==='middle'||rule==='midpoint') rule='mid';
            if((ref.interval&&(!close(a,left)||!close(b,right))) || (ref.slices!==undefined&&ref.slices!==n) || (ref.rule&&rule!==ref.rule))return false;
            var dx=(b-a)/n,shift=rule==='left'?0:rule==='right'?1:.5,area=0;
            for(var j=0;j<n;j++) area+=dx*value(ref.coefficients,a+(j+shift)*dx);
            return close(drawn.area,area)&&drawn.group.querySelectorAll('rect').length===n;
          }
          return true;
        });
        return drawn;
      };
    });
    window.__lectureCheckMath=()=>Array.from(checks).filter(([method,check])=>!check()).map(([method])=>method);
  })(${JSON.stringify(source)});`;
}

/** Inspect the data handed to the actual ECharts instance after mounting and before scene code resumes. */
function metricProofScript(table: MetricChartTable): string {
  return `;(function(source) {
    var engine = window.EChartsViz;
    var method = source.method, original = engine && engine[method];
    if (typeof original !== 'function') return;
    engine[method] = function(target, options) {
      var result = original.apply(this, arguments);
      var rendered = result.chart && result.chart.getOption();
      var series = rendered && rendered.series[0], rows = source.rows;
      var same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
      var label = v => String(v).normalize('NFC').replace(/\\s+/g, ' ').trim().toLowerCase();
      var ok = rows.length > 0 && series && String(options?.unit || '').trim() === source.unit;
      if (ok && method === 'funnel') {
        ok = same(series.data.map(d => [label(d.name), d.value]), rows.map(r => [label(r.name),r.value]));
      } else if (ok && method === 'radar') {
        var axes = rendered.radar[0].indicator;
        ok = series.data.length === 1 && same(series.data[0].value, rows.map(r=>r.value)) &&
          same(axes.map(a=>[label(a.name),a.min,a.max]), rows.map(r=>[label(r.name),r.min,r.max]));
      } else if (ok && method === 'gauge') {
        ok = series.data[0].value === rows[0].value && series.min === rows[0].min && series.max === rows[0].max;
      }
      if (!ok) (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Biểu đồ ' + method + ' không khớp giá trị, đơn vị hoặc miền đo của bảng nguồn.');
      return result;
    };
  })(${JSON.stringify(table)});`;
}

function groupedQuantityProofScript(table: GroupedQuantity): string {
  return `;(function(ref) {
    const render = SimViz[ref.method];
    SimViz[ref.method] = function(target, options) {
      const controller = render.apply(this, arguments);
      const host = typeof target === 'string' ? document.querySelector(target) : target;
      let ok;
      if (ref.method === 'isotypeGrid') {
        const grid = host?.querySelector('svg[data-units-per-icon]');
        const rows = Array.from(grid?.querySelectorAll('[data-isotype-row]') || []);
        const scale = Number(grid?.dataset.unitsPerIcon);
        ok = scale > 0 && rows.length === ref.groups.length && rows.every((row,i)=>{
          const g = ref.groups[i], icons = Array.from(row.querySelectorAll('[data-icon-fraction]'));
          const quantity = icons.reduce((n,ic)=>n+Number(ic.dataset.iconFraction)*scale,0);
          const label = g.count === null ? 'Chưa có số liệu' : String(g.count)+(g.unit ? ' '+g.unit : '');
          return row.dataset.isotypeRow === g.label && row.dataset.unit === g.unit &&
            row.querySelector('[data-isotype-value]')?.textContent === label &&
            (g.count === null ? icons.length === 0 : Math.abs(quantity-g.count) <= Math.abs(g.count)*1e-12);
        });
      } else {
        const rows = options?.groups;
        ok = Array.isArray(rows) && rows.length === ref.groups.length && rows.every((r,i)=>
          (r.label || r.name) === ref.groups[i].label && Number(String(r.startPct ?? r.start).replace(',','.')) === ref.groups[i].startPct &&
          Number(String(r.endPct ?? r.end).replace(',','.')) === ref.groups[i].endPct);
      }
      if (!ok) (window.__H5_CONTRACT_ERRORS__ ||= []).push('Nhóm, số lượng, đơn vị hoặc tỷ lệ hiển thị khác bảng của học liệu.');
      return controller;
    };
  })(${JSON.stringify(table)});`;
}

function neuronProofScript(source: NonNullable<ReturnType<typeof neuronReference>>): string {
  return `;(function(ref) {
    const original = window.AlgoViz.singleNeuron;
    window.AlgoViz.singleNeuron = function(target, options) {
      const viz = original.apply(this, arguments);
      const inputs = options?.inputs;
      function equalNumber(v, n) {
        return (typeof v === 'number' || (typeof v === 'string' && v.trim().length > 0)) && Number(v) === n;
      }
      const matches = Array.isArray(inputs) && inputs.length === ref.x.length &&
        inputs.every((input, i) => equalNumber(input.val, ref.x[i]) && equalNumber(input.w, ref.w[i])) &&
        equalNumber(options.bias, ref.bias) && String(options.activation).trim().toLowerCase() === ref.activation;
      if (!matches) (window.__H5_CONTRACT_ERRORS__ ||= []).push('Đầu vào, trọng số, độ lệch hoặc hàm kích hoạt trên mô hình nơ-ron khác học liệu.');
      return viz;
    };
  })(${JSON.stringify(source)});`;
}

function vendorProofScript(globalName: string, method: string, requireFunctionSurface = false, expectedSort?: VerifyH5InBrowserOptions['expectedSort'], expectedCandles?: CandleExpectation, expectedFlows?: SankeyRow[], expectedEvm?: EvmTable, expectedCpm?: CpmTable, expectedScope?: ScopeTable): string {
  return `\n;(function(g, m) {
    var engine = window[g];
    if (!engine || typeof engine[m] !== 'function') return;
    var original = engine[m];
    var calls = [];
    var visualTags = 'svg,canvas,path,rect,line,circle,polyline,polygon,ellipse,text,table,[data-vendor-viz]';
    engine[m] = function(target) {
      var host = target;
      if (typeof target === 'string') {
        try { host = document.querySelector(target) || document.getElementById(target); }
        catch (_) { host = null; }
      }
      if (${JSON.stringify(requireFunctionSurface)} && g === 'ThreeViz' && m === 'surfacePlot3D' && typeof arguments[1]?.fn !== 'function') {
        (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Bài có phương trình z cụ thể. Bề mặt cần dựng từ fn(x,y) theo nguồn.');
      }
      if (g === 'MathViz' && target?.group instanceof Element) host = target.group;
      var tracked = host instanceof Element;
      var before = tracked ? new Set(host.querySelectorAll(visualTags)) : null;
      var text = tracked ? host.textContent.trim() : '';
      var result = original.apply(this, arguments);
      var expected = ${JSON.stringify(expectedSort?.algorithm ?? null)};
      if (expected && tracked && g === 'AlgoViz' && m === 'arraySort' &&
          host.querySelector('svg[data-sort-algorithm]')?.getAttribute('data-sort-algorithm') !== expected) {
        (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Diễn tiến sắp xếp không khớp thuật toán ' + expected + ' trong bài.');
      }
      if (${Boolean(expectedSort?.conflictingAlgorithm)} && g === 'AlgoViz' && m === 'arraySort') {
        (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Thuật toán trong lời giảng mâu thuẫn với thuật toán của nguồn.');
      }
      var scope = ${JSON.stringify(expectedScope ?? null)};
      if(scope && tracked && g==='PhysicsViz' && m==='oscilloscope'){
        if(result && typeof result.setProgress==='function')result.setProgress(1);
        var graph=host.querySelector('svg[data-scope-scale]');
        var grid=graph?.querySelector('[data-scope-grid]');
        var duration=Number(graph?.dataset.windowSeconds), peak=Number(graph?.dataset.scopeScale);
        var traces=Array.from(graph?.querySelectorAll('path[data-scope-channel]') || []);
        var consistent=grid && !scope.issue && duration>0 && peak>0 && graph.dataset.scopeUnit==='V' &&
          (scope.seconds===undefined || Math.abs(scope.seconds-duration)<=1e-9*duration) && traces.length===scope.signals.length;
        if(consistent){
          var rect=grid.getBBox(), mid=rect.y+rect.height/2, scale=rect.height*.44/peak;
          consistent=scope.signals.every(function(ch){
            var trace=traces.find(t=>t.dataset.scopeChannel===ch.name);
            if(!trace || !host.textContent.includes(ch.name))return false;
            var coords=(trace.getAttribute('d').match(/-?[0-9.]+/g)||[]).map(Number);
            if(coords.length<4)return false;
            var phase=ch.degrees*Math.PI/180, cycles=ch.hz*duration;
            function correct(u){
              var x=u*cycles+phase/(2*Math.PI),a=x*2*Math.PI;
              return ch.offset+ch.amplitude*(ch.shape==='sin'?Math.sin(a):ch.shape==='cos'?Math.cos(a):(x-Math.floor(x)<ch.duty/100?1:0));
            }
            var prevU=-1, prevV=0, last=0;
            for(var k=0;k<coords.length;k+=2){
              var u=(coords[k]-rect.x)/rect.width,v=(mid-coords[k+1])/scale;
              if(u<prevU-1e-6 || !Number.isFinite(v))return false;
              if(prevU>=0 && u>prevU){
                var t=(prevU+u)/2;
                var absTol=.003/scale+Math.abs(ch.amplitude)*.006;
                if(Math.abs((prevV+v)/2-correct(t))>absTol)return false;
                if(ch.shape==='pwm' && cycles>0 && u-prevU>0 && ch.duty>0 && ch.duty<100){
                  // A constant segment must end at the next transition, even for a narrow pulse.
                  var phaseCycles=phase/(2*Math.PI), pos=prevU*cycles+phaseCycles;
                  var err=cycles*.0015/rect.width;
                  var nextHigh=(Math.floor(pos+err)+1-phaseCycles)/cycles;
                  var nextLow=(Math.floor(pos-ch.duty/100+err)+1+ch.duty/100-phaseCycles)/cycles;
                  if(Math.min(nextHigh,nextLow)<u-.0015/rect.width)return false;
                }
              }
              prevU=u;prevV=v;last=u;
            }
            return Math.abs((coords[0]-rect.x)/rect.width)<.00001 && Math.abs(1-last)<.00001;
          });
        }
        if(result && typeof result.setProgress==='function')result.setProgress(.85);
        if(!consistent)(window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__=[])).push(scope.issue || 'Dạng sóng, đơn vị hoặc giá trị đường vẽ không khớp bảng tín hiệu nguồn.');
      }
      var cpm = ${JSON.stringify(expectedCpm ?? null)};
      if (cpm && tracked && g === 'ProjectViz' && m === 'cpmGantt') {
        var plot = host.querySelector('svg[data-cpm-duration]');
        var rows = plot ? Array.from(plot.querySelectorAll('[data-cpm-task]')) : [];
        var close = (a,b) => Math.abs(a-b)<=Number.EPSILON*cpm.totalDuration*8;
        var matches = !cpm.issue && plot && (!cpm.unit || plot.dataset.cpmUnit===cpm.unit) &&
          close(Number(plot.dataset.cpmDuration),cpm.totalDuration) && rows.length===cpm.tasks.length &&
          cpm.tasks.every(function(task){
            var row=rows.find(el=>el.dataset.cpmTask===task.id);
            return row && (!task.name || task.name===task.id || row.dataset.cpmName===task.name) &&
              Number(row.dataset.cpmDur)===task.dur && close(Number(row.dataset.cpmEs),task.es) &&
              close(Number(row.dataset.cpmFloat),task.float) &&
              JSON.stringify(JSON.parse(row.dataset.cpmDeps).sort())===JSON.stringify(task.deps.slice().sort());
          });
        if (!matches) (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push(cpm.issue || 'Công việc, tiền nhiệm, mốc hoặc thời lượng Gantt không khớp bảng CPM trong nguồn.');
      }
      var evm = ${JSON.stringify(expectedEvm ?? null)};
      if (evm && tracked && g === 'ProjectViz' && m === 'evmCurve') {
        var plot = host.querySelector('svg[data-evm-periods]');
        var periods = plot && JSON.parse(plot.dataset.evmPeriods);
        var matches = plot && JSON.stringify(periods) === JSON.stringify(evm.periods) &&
          (!evm.unit || plot.dataset.evmUnit === evm.unit);
        ['pv','ac','ev'].forEach(function(key) {
          var expectedPoints = evm[key].flatMap(function(value,i){return value===null ? [] : [[evm.periods[i],value]];});
          var points = plot && Array.from(plot.querySelectorAll('circle[data-evm-series="'+key+'"]'),
            el => [el.dataset.evmPeriod, Number(el.dataset.evmValue)]);
          if (JSON.stringify(points) !== JSON.stringify(expectedPoints)) matches=false;
        });
        if (!matches) (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Kỳ, số liệu PV/AC/EV hoặc đơn vị của đồ thị EVM không khớp bảng nguồn.');
      }
      var referenceFlows = ${JSON.stringify(expectedFlows ?? null)};
      if (referenceFlows && tracked && g === 'FinanceViz' && m === 'sankey') {
        var svg = host.querySelector('svg[data-sankey-unit]');
        var label = s => String(s).normalize('NFC').trim().replace(/\\s+/g,' ').toLowerCase();
        var key = r => JSON.stringify([label(r.from),label(r.to),r.value]);
        var keys = svg && Array.from(svg.querySelectorAll('[data-flow-value]'), el => key({
          from:el.dataset.flowFrom,to:el.dataset.flowTo,value:Number(el.dataset.flowValue)
        })).sort();
        if (!svg || JSON.stringify(keys) !== JSON.stringify(referenceFlows.map(key).sort()) ||
            referenceFlows.some(r => r.unit && r.unit !== svg.getAttribute('data-sankey-unit'))) {
          (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Luồng Sankey, giá trị hoặc đơn vị trên hình không khớp bảng nguồn.');
        }
      }
      var candleRows = ${JSON.stringify(expectedCandles?.rows ?? null)};
      if (candleRows && tracked && g === 'FinanceViz' && m === 'candlestick') {
        var observed = Array.from(host.querySelectorAll('svg g[data-ohlc-session]'), el => ({
          session:el.getAttribute('data-ohlc-session').trim().toLowerCase().replace(/^(?:phiên|session)\\s+/,'').trim(),
          prices:JSON.parse(el.getAttribute('data-ohlc-prices'))
        }));
        if (JSON.stringify(observed) !== JSON.stringify(candleRows)) {
          (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Các phiên OHLC hoặc giá mở, cao, thấp, đóng trên hình không khớp thứ tự và số liệu của nguồn.');
        }
      }
      var maPeriod = ${JSON.stringify(expectedCandles?.maPeriod ?? null)};
      if (maPeriod && tracked && g === 'FinanceViz' && m === 'candlestick' &&
          host.querySelector('svg')?.getAttribute('data-ma-period') !== String(maPeriod)) {
        (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Biểu đồ nến cần trung bình động ' + maPeriod + ' phiên theo nguồn.');
      }
      var sourceArray = ${JSON.stringify(expectedSort?.input ?? null)};
      if (sourceArray && tracked && g === 'AlgoViz' && m === 'arraySort') {
        var shown = host.querySelector('svg[data-sort-algorithm]');
        var renderedValues = shown && Array.from(shown.querySelectorAll('rect[data-value]'), el => Number(el.getAttribute('data-value')));
        if (!shown || JSON.stringify(sourceArray) !== JSON.stringify(renderedValues)) {
          (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Mảng ban đầu của mô phỏng không khớp dữ liệu nguồn.');
        }
      }
      var order = ${JSON.stringify(expectedSort?.order ?? null)};
      if (order && tracked && g === 'AlgoViz' && m === 'arraySort') {
        var bars = () => Array.from(host.querySelectorAll('svg[data-sort-algorithm] rect[data-value]'), el => Number(el.getAttribute('data-value')));
        var sorted = bars().sort((a,b) => order === 'desc' ? b-a : a-b);
        result.setProgress(1);
        if (JSON.stringify(sorted) !== JSON.stringify(bars())) {
          (window.__H5_CONTRACT_ERRORS__ || (window.__H5_CONTRACT_ERRORS__ = [])).push('Kết quả sắp xếp sai thứ tự hoặc số phần tử so với học liệu.');
        }
        result.setProgress(0);
      }
      if (tracked && calls.length < 32) calls.push({host:host,before:before,text:text});
      return result;
    };
    window.__lectureVendorMounted = function() {
      function visible(el) {
        var r = el.getBoundingClientRect(), opacity = 1;
        for (var p = el; p; p = p.parentElement) {
          var c = getComputedStyle(p);
          if (c.display === 'none' || c.visibility === 'hidden') return false;
          opacity *= Number(c.opacity);
        }
        return opacity >= .4 && r.width >= 4 && r.height >= 4 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
      }
      return calls.some(function(call) {
        var h = call.host;
        if (!h.isConnected || !visible(h)) return false;
        return h.matches('canvas') || Array.from(h.querySelectorAll(visualTags)).some(function(child) {
          return !call.before.has(child) && visible(child);
        }) || Boolean(h.textContent.trim() && h.textContent.trim() !== call.text);
      });
    };
  })(${JSON.stringify(globalName)}, ${JSON.stringify(method)});`;
}

function findLocalChromiumExecutable(): string | undefined {
  const home = os.homedir();
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    path.join(home, 'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'),
    path.join(home, 'Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'),
    path.join(home, 'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-x64/chrome-headless-shell'),
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean) as string[];
  for (const p of candidates) {
    if (fsSync.existsSync(p)) return p;
  }
  return undefined;
}

function mimeForVendorFile(filePath: string): string {
  if (filePath.endsWith('.js')) return 'application/javascript; charset=utf-8';
  if (filePath.endsWith('.css')) return 'text/css; charset=utf-8';
  if (filePath.endsWith('.woff2')) return 'font/woff2';
  if (filePath.endsWith('.woff')) return 'font/woff';
  if (filePath.endsWith('.ttf')) return 'font/ttf';
  if (filePath.endsWith('.svg')) return 'image/svg+xml';
  if (filePath.endsWith('.json')) return 'application/json; charset=utf-8';
  return 'application/octet-stream';
}

// Warm persistent browser pool stored on globalThis (survives Next.js hot reloads cleanly)
interface VerifierPoolState {
  browserPromise: Promise<Browser> | null;
  idleTimer: ReturnType<typeof setTimeout> | null;
  activeChecks: number;
  completedChecks: number;
  leases?: VerifierBrowserLeases;
}

const MAX_CHECKS_BEFORE_RECYCLE = 80;

const globalPool = globalThis as unknown as { __h5VerifierPool?: VerifierPoolState };
function getPool(): VerifierPoolState {
  if (!globalPool.__h5VerifierPool) {
    globalPool.__h5VerifierPool = {
      browserPromise: null,
      idleTimer: null,
      activeChecks: 0,
      completedChecks: 0,
    };
  }
  return globalPool.__h5VerifierPool;
}

function scheduleIdleClose() {
  const pool = getPool();
  if (pool.idleTimer) clearTimeout(pool.idleTimer);
  pool.idleTimer = setTimeout(async () => {
    if (pool.activeChecks > 0) return;
    const p = pool.browserPromise;
    pool.browserPromise = null;
    pool.idleTimer = null;
    if (p) {
      try {
        const b = await p;
        await b.close();
      } catch {
        // ignore close race
      }
    }
  }, 5 * 60_000);
  if (typeof pool.idleTimer.unref === 'function') {
    pool.idleTimer.unref();
  }
}

async function getWarmBrowser(): Promise<Browser | null> {
  const executablePath = findLocalChromiumExecutable();
  if (!executablePath) return null;
  const pool = getPool();
  if (pool.browserPromise) {
    const pending = pool.browserPromise;
    try {
      const existing = await pending;
      if (existing.isConnected() && pool.browserPromise === pending) return existing;
    } catch { /* Retry a disconnected launch. */ }
    if (pool.browserPromise !== pending) return getWarmBrowser();
    pool.browserPromise = null;
  }
  pool.browserPromise = chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
    ],
  });
  const launched = pool.browserPromise;
  try {
    return await launched;
  } catch {
    if (pool.browserPromise === launched) pool.browserPromise = null;
    return null;
  }
}

export async function closeBrowserH5Verifier(): Promise<void> {
  const pool = getPool();
  if (pool.idleTimer) {
    clearTimeout(pool.idleTimer);
    pool.idleTimer = null;
  }
  const p = pool.browserPromise;
  pool.browserPromise = null;
  if (p) {
    try {
      const b = await p;
      await b.close();
    } catch {
      // ignore
    }
  }
}

async function inspectPageGeometryAtProgress(
  page: Page,
  viewportLabel: '16:9' | '9:16',
  progress: number,
  checkCompletion: boolean,
  requireInteractiveControls = false,
): Promise<BrowserH5Issue[]> {
  const seekError = await page.evaluate((p) => {
    try {
      const w = window as unknown as { __seek?: (v: number) => void };
      if (w.__seek) w.__seek(p);
      else window.postMessage({ type: 'seek', progress: p }, '*');
      return '';
    } catch (err) {
      return String(err);
    }
  }, progress);
  if (seekError) return [{code:'JS_RUNTIME_ERROR',viewport:viewportLabel,progress,messageVi:`[${viewportLabel}] Lỗi JavaScript khi tua cảnh: ${seekError.slice(0, 140)}`}];
  // Allow 1 animation frame for GSAP + runtime shims to flush styles
  await page.waitForTimeout(45);

  const rawIssues = await page.evaluate(
    ({ vp, prog, checkComplete, requireInteractiveControls }) => {
      const out: Array<{ code: string; messageVi: string }> = [];

      const getEffOpacity = (el: Element): number => {
        let op = 1;
        let cur: Element | null = el;
        while (cur && cur.nodeType === 1) {
          const cs = window.getComputedStyle(cur);
          if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
          const v = parseFloat(cs.opacity);
          if (Number.isFinite(v)) op *= v;
          cur = cur.parentElement;
        }
        return op;
      };

      const isDisplayedInFlow = (el: Element): boolean => {
        const hostSvg = el.closest('svg');
        if (hostSvg) {
          const sr = hostSvg.getBoundingClientRect();
          if (sr.width <= 4 || sr.height <= 4) return false;
        }
        let cur: Element | null = el;
        while (cur && cur.nodeType === 1) {
          if (window.getComputedStyle(cur).display === 'none') return false;
          cur = cur.parentElement;
        }
        return true;
      };

      const stage = document.querySelector('.h5-stage') || document.body;
      const stageRect = stage.getBoundingClientRect();
      const katex = (window as unknown as { katex?: { render: (latex: string, container: HTMLElement, options: { throwOnError: boolean; displayMode: boolean }) => void } }).katex;
      const brokenMath = [...stage.querySelectorAll('.katex-error, [data-alv-latex]')].find(el => {
        if (getEffOpacity(el) < 0.4) return false;
        if (el.classList.contains('katex-error') || !el.querySelector('.katex') || !katex) return true;
        try {
          const declared = el.getAttribute('data-alv-latex') ?? '';
          const reference = document.createElement('span');
          // Use the same DOM path: KaTeX serializes some math spacing as extra mtext nodes.
          katex.render(declared, reference, {throwOnError:true, displayMode:!!el.querySelector('.katex-display')});
          // Catch post-render changes to operands, fractions and what the student actually sees.
          const annotation = el.querySelector('annotation[encoding="application/x-tex"]');
          if (annotation && annotation.textContent !== declared) return true;
          const actualTree = el.querySelector('math semantics > :first-child');
          const expectedTree = reference.querySelector('math semantics > :first-child');
          if (actualTree && expectedTree && !actualTree.isEqualNode(expectedTree)) return true;
          const visible = el.querySelector('.katex-html');
          return !!visible && visible.textContent !== reference.querySelector('.katex-html')?.textContent;
        } catch { return true; }
      });
      if (brokenMath) {
        const formula = brokenMath.getAttribute('data-alv-latex') ?? brokenMath.textContent ?? '';
        out.push({code:'MATH_RENDER_ERROR',messageVi:`[${vp}] Không dựng được công thức: ${formula.trim().slice(0, 100)}`});
      }

      // 1. Stuck invisible stage / cards / SVG nodes + VendorContract violations at end of scene (progress >= 0.75)
      if (checkComplete) {
        if (stage.querySelector('[data-three-model-status]:not([data-three-model-status="ready"])')) {
          out.push({code:'MODEL_3D_RENDER_ERROR',messageVi:`[${vp}] Khung 3D chưa nạp được hình học của mô hình.`});
        }
        if (requireInteractiveControls) {
          const visible = (el: Element) => { const r=el.getBoundingClientRect(); return r.width>0 && r.height>0 && getEffOpacity(el)>=0.4; };
          const slider = Array.from(document.querySelectorAll('input[type="range"]')).some(visible);
          const reset = Array.from(document.querySelectorAll('button,input[type="button"],[role="button"]')).some(el => visible(el) && /đặt lại|reset/i.test(el.textContent || (el as HTMLInputElement).value || el.getAttribute('aria-label') || ''));
          if (!slider || !reset) out.push({code:'INTERACTION_MISSING',messageVi:`[${vp}] Cảnh được yêu cầu có thanh trượt và nút Đặt lại nhưng thiếu điều khiển hiển thị; hoạt hình dự phòng không thay thế thí nghiệm tương tác.`});
        }
        // For a slot named after an exact catalog entry, compare the glyph actually mounted.
        const packs = window as unknown as {DomainIcons?: {keys: string[]}; TechIcons?: {keys: string[]}};
        const keys = new Set([...(packs.DomainIcons?.keys ?? []), ...(packs.TechIcons?.keys ?? [])]);
        for (const icon of stage.querySelectorAll('svg[data-icon-key]')) {
          const slot = icon.parentElement;
          const expected = slot?.getAttribute('data-expected-icon') || slot?.id.match(/^icon-(.+)$/)?.[1];
          if (!expected || !keys.has(expected) || getEffOpacity(icon) < 0.4) continue;
          const actual = icon.getAttribute('data-icon-key');
          if (actual !== expected) {
            out.push({code:'VENDOR_CONTRACT_ERROR',messageVi:`[${vp}] Vị trí biểu tượng "${expected}" đang vẽ "${actual || 'trống'}". Dùng khóa "${expected}" khi gọi thư viện.`});
          }
        }
        const brokenVendor = Array.from(document.querySelectorAll('[data-vendor-viz]')).find(el =>
          (el as HTMLElement).innerText?.includes('[object Object]') && getEffOpacity(el) >= 0.4);
        if (brokenVendor) out.push({code:'VENDOR_CONTRACT_ERROR',messageVi:`[${vp}] Thư viện hiển thị [object Object] thay cho nội dung; hãy giữ đủ nhãn và chi tiết khi chuyển cấu trúc dữ liệu.`});
        const fallbackDemoVendor = document.querySelector('[data-vendor-fallback-demo="1"]');
        if (fallbackDemoVendor) {
          out.push({
            code: 'VENDOR_CONTRACT_ERROR',
            messageVi: `[${vp}] Widget LangViz nhận sai tên khóa dữ liệu nên bị rơi về câu ví dụ mẫu mặc định — hãy truyền đúng trường dữ liệu (rows/groups/items/segments/blocks/turns/tenses) chứa nội dung thật của cảnh này!`,
          });
        }
        const contractErrs = (window as unknown as { __H5_CONTRACT_ERRORS__?: unknown }).__H5_CONTRACT_ERRORS__;
        if (Array.isArray(contractErrs) && contractErrs.length > 0) {
          for (const rawMsg of contractErrs.slice(0, 2)) {
            out.push({
              code: 'VENDOR_CONTRACT_ERROR',
              messageVi: `[${vp}] Lỗi hợp đồng dữ liệu thư viện: ${String(rawMsg)}`,
            });
          }
        }
        if (getEffOpacity(stage) < 0.5) {
          out.push({
            code: 'STUCK_INVISIBLE',
            messageVi: `[${vp}] Khung chính .h5-stage bị ẩn (opacity < 0.5) ở mốc ${Math.round(prog * 100)}%!`,
          });
        }
        const cards = Array.from(document.querySelectorAll('.h5-card, .dsl-card, .dsl-step-card')).filter(
          isDisplayedInFlow,
        );
        if (cards.length >= 2) {
          const seenStates=(window as unknown as {__h5ObservedLearningStates?:WeakSet<Element>}).__h5ObservedLearningStates;
          const invisibleCards = cards.filter((c) => getEffOpacity(c) < 0.25 && !(c.closest('[data-learning-model]') && seenStates?.has(c)));
          if (invisibleCards.length > 0) {
            out.push({
              code: 'STUCK_INVISIBLE',
              messageVi: `[${vp}] Ở mốc ${Math.round(prog * 100)}%, còn ${invisibleCards.length}/${cards.length} thẻ nội dung bị kẹt ẩn (opacity < 0.25) — hãy đảm bảo toàn bộ thẻ hiện 100% trước progress = 0.65!`,
            });
          }
        }
        // Also detect SVG flowchart/diagram node groups (<g> containing both box shape and text) stuck invisible at 75%+
        // (Ignore @media display:none alternate-aspect-ratio SVGs like .elk-svg-portrait / .dsl-track-portrait!)
        const svgNodeGroups = Array.from(document.querySelectorAll('svg g')).filter((g) => {
          if (g.closest('defs, marker, svg.ec-svg, [data-tactileviz-el], [data-vendor-viz]')) return false;
          if (!isDisplayedInFlow(g)) return false;
          const hasShape = Boolean(g.querySelector(':scope > rect, :scope > polygon, :scope > circle'));
          const hasLabel = Boolean(g.querySelector(':scope > text'));
          return hasShape && hasLabel;
        });
        // Engine C (TactileViz) uses intentional Dim & Illuminate on focus[]; only flag if the ENTIRE instrument is invisible!
        const tactileSvg = document.querySelector('svg.ec-svg');
        if (tactileSvg && isDisplayedInFlow(tactileSvg)) {
          const ecItems = Array.from(tactileSvg.querySelectorAll('g.ec-strip, g.ec-track, g.ec-stage-node')).filter(isDisplayedInFlow);
          if (ecItems.length > 0 && ecItems.every((g) => getEffOpacity(g) < 0.35)) {
            out.push({
              code: 'STUCK_INVISIBLE',
              messageVi: `[${vp}] Toàn bộ bảng nhạc cụ TactileViz bị ẩn ở mốc ${Math.round(prog * 100)}% — kiểm tra reveal/focus trong TactileViz.assemble!`,
            });
          }
        }
        if (svgNodeGroups.length >= 2) {
          const seenStates=(window as unknown as {__h5ObservedLearningStates?:WeakSet<Element>}).__h5ObservedLearningStates;
          const hiddenNodes = svgNodeGroups.filter((g) => getEffOpacity(g) < 0.35 && !(g.closest('[data-learning-model]') && seenStates?.has(g)));
          if (hiddenNodes.length > 0) {
            out.push({
              code: 'STUCK_INVISIBLE',
              messageVi: `[${vp}] Ở mốc ${Math.round(prog * 100)}%, còn ${hiddenNodes.length}/${svgNodeGroups.length} nhánh/nút sơ đồ SVG vẫn đang ẩn (opacity < 0.35) — hãy dùng \`tl.progress(Math.min(1, t * 1.45))\` để mọi nhánh hiện rõ 100% trước p = 0.65!`,
            });
          }
        }
      }

      // 2. Real SVG Geometry Checks (only on visible elements)
      const svgs = Array.from(document.querySelectorAll('svg'));
      let textOverflowCount = 0;
      let shapeCollisionCount = 0;
      let textCollisionCount = 0;

      for (const svg of svgs) {
        if (svg.closest('defs, marker')) continue;
        const svgRect = svg.getBoundingClientRect();
        if (svgRect.width < 60 || svgRect.height < 50) continue;

        // 2a. SVG <text> overflowing its enclosing sibling <rect>
        const groups = Array.from(svg.querySelectorAll('g'));
        for (const g of groups) {
          if (g.closest('defs, marker')) continue;
          if (getEffOpacity(g) < 0.35) continue;
          const directRects: Element[] = [];
          const directTexts: Element[] = [];
          const directCircles: Element[] = [];
          for (let i = 0; i < g.children.length; i += 1) {
            const ch = g.children[i];
            const tag = ch.tagName.toLowerCase();
            if (tag === 'rect') directRects.push(ch);
            else if (tag === 'text') directTexts.push(ch);
            else if (tag === 'circle') directCircles.push(ch);
          }

          // Check text vs rect inside single-rect node groups (supports wide prompt boxes up to 900px too!)
          if (directRects.length === 1 && directTexts.length > 0) {
            const rb = directRects[0].getBoundingClientRect();
            if (rb.width >= 36 && rb.width <= 900 && rb.height >= 18 && rb.height <= 260) {
              for (const t of directTexts) {
                if (textOverflowCount >= 2) break;
                const txt = (t.textContent || '').trim();
                if (txt.length < 3 || getEffOpacity(t) < 0.35) continue;
                const tb = t.getBoundingClientRect();
                if (tb.width < 6 || tb.height < 4) continue;
                const tcx = tb.left + tb.width * 0.5;
                const tcy = tb.top + tb.height * 0.5;
                const belongsInside =
                  tcy >= rb.top - 4 &&
                  tcy <= rb.bottom + 4 &&
                  tcx >= rb.left - 16 &&
                  tcx <= rb.right + 16;
                if (!belongsInside) continue;
                const overRight = tb.right - (rb.right + 4);
                const overLeft = rb.left - 4 - tb.left;
                const over = Math.max(overRight, overLeft);
                if (over > 9) {
                  textOverflowCount += 1;
                  out.push({
                    code: 'SVG_TEXT_OVERFLOW',
                    messageVi: `[${vp}] Chữ SVG "${txt.slice(0, 30)}" tràn ngang khỏi mép hộp <rect> ~${Math.round(over)}px — hãy rút gọn chữ, xuống dòng hoặc mở rộng hộp!`,
                  });
                  continue;
                }
                // Also detect vertical border slicing (e.g. bottom text line cutting across rect bottom/top edge!)
                const cutsBottomBorder =
                  rb.bottom > tb.top + 2.5 && rb.bottom < tb.bottom - 2.5 && tb.bottom - rb.bottom > 3;
                const cutsTopBorder =
                  rb.top > tb.top + 2.5 && rb.top < tb.bottom - 2.5 && rb.top - tb.top > 3;
                if (cutsBottomBorder || cutsTopBorder) {
                  const vOver = Math.round(cutsBottomBorder ? tb.bottom - rb.bottom : rb.top - tb.top);
                  textOverflowCount += 1;
                  out.push({
                    code: 'SVG_TEXT_OVERFLOW',
                    messageVi: `[${vp}] Chữ SVG "${txt.slice(0, 30)}" tràn cắt ngang đường viền ${cutsBottomBorder ? 'dưới' : 'trên'} của hộp <rect> (~${vOver}px) — hãy tăng chiều cao hộp hoặc dịch tọa độ y của chữ vào trong!`,
                  });
                }
              }
            }
          }

          // 2b. Sibling <circle> crashing into text-bearing <rect> card edge (not cleanly nested inside rect,
          // and exempt anatomical/illustrated figures such as a human head <circle> attached to a torso <rect>!)
          if (directRects.length >= 1 && directCircles.length >= 1 && shapeCollisionCount < 2) {
            const visibleDirectTexts = directTexts.filter(
              (c) => (c.textContent || '').trim().length >= 2 && getEffOpacity(c) >= 0.35,
            );
            for (const rEl of directRects) {
              const rb = rEl.getBoundingClientRect();
              if (rb.width < 45 || rb.width > 340 || rb.height < 22 || rb.height > 150) continue;
              // Only enforce box-vs-circle spacing when the <rect> actually encloses visible <text> (a diagram card/box),
              // NOT an unlabelled silhouette/torso/mechanical bar inside an illustration!
              const rectHasTextInside = visibleDirectTexts.some((tEl) => {
                const tb = tEl.getBoundingClientRect();
                const tcx = (tb.left + tb.right) * 0.5;
                const tcy = (tb.top + tb.bottom) * 0.5;
                return tcx >= rb.left - 2 && tcx <= rb.right + 2 && tcy >= rb.top - 2 && tcy <= rb.bottom + 2;
              });
              if (!rectHasTextInside) continue;
              for (const cEl of directCircles) {
                if (getEffOpacity(cEl) < 0.35) continue;
                const cb = cEl.getBoundingClientRect();
                if (cb.width < 16 || cb.height < 16) continue;
                const fullyInside =
                  cb.left >= rb.left - 1 &&
                  cb.right <= rb.right + 1 &&
                  cb.top >= rb.top - 1 &&
                  cb.bottom <= rb.bottom + 1;
                if (fullyInside) continue;
                const ox = Math.min(rb.right, cb.right) - Math.max(rb.left, cb.left);
                const oy = Math.min(rb.bottom, cb.bottom) - Math.max(rb.top, cb.top);
                if (ox > 4 && oy > 6) {
                  shapeCollisionCount += 1;
                  out.push({
                    code: 'SVG_SHAPE_COLLISION',
                    messageVi: `[${vp}] Hình tròn <circle> đè chồng lên cạnh hộp <rect> (${Math.round(ox)}×${Math.round(oy)}px) — hãy dãn khoảng cách ngang giữa hộp và vòng tròn ít nhất 24px!`,
                  });
                  break;
                }
              }
            }
          }
        }

        // 2c. Visible SVG <text> vs <text> collision + SVG text clipping outside SVG bounds
        //     + foreign badge <rect> / icon <circle> colliding on top of unrelated <text>!
        if (checkComplete) {
          const visTexts = Array.from(svg.querySelectorAll('text'))
            .filter((t) => !t.closest('defs, marker') && (t.textContent || '').trim().length >= 2 && getEffOpacity(t) >= 0.4)
            .map((t) => ({ el: t, txt: (t.textContent || '').trim(), rect: t.getBoundingClientRect() }))
            .filter((item) => item.rect.width >= 10 && item.rect.height >= 7);

          // Check text clipped outside SVG viewBox/frame (ALL 4 sides: left, right, top, bottom), clipped outside viewport border, OR truncated mid-parenthesis via .slice()
          // Compute viewBox screen bounds directly from svgRect + viewBox + preserveAspectRatio (100% immune to Chromium getScreenCTM() bugs under ancestor CSS transform!)
          let vbScreenLeft = svgRect.left;
          let vbScreenRight = svgRect.right;
          let vbScreenTop = svgRect.top;
          let vbScreenBottom = svgRect.bottom;
          try {
            const vb = (svg as SVGSVGElement).viewBox?.baseVal;
            if (vb && vb.width > 0 && vb.height > 0 && svgRect.width > 0 && svgRect.height > 0) {
              const parAttr = (svg.getAttribute('preserveAspectRatio') || 'xMidYMid meet').trim();
              if (/^none$/i.test(parAttr)) {
                vbScreenLeft = svgRect.left;
                vbScreenRight = svgRect.right;
                vbScreenTop = svgRect.top;
                vbScreenBottom = svgRect.bottom;
              } else if (/\bslice\b/i.test(parAttr)) {
                vbScreenLeft = svgRect.left;
                vbScreenRight = svgRect.right;
                vbScreenTop = svgRect.top;
                vbScreenBottom = svgRect.bottom;
              } else {
                const scale = Math.min(svgRect.width / vb.width, svgRect.height / vb.height);
                const drawnW = vb.width * scale;
                const drawnH = vb.height * scale;
                const remW = Math.max(0, svgRect.width - drawnW);
                const remH = Math.max(0, svgRect.height - drawnH);
                const alignX = /xMin/i.test(parAttr) ? 0 : /xMax/i.test(parAttr) ? 1 : 0.5;
                const alignY = /YMin/.test(parAttr) ? 0 : /YMax/.test(parAttr) ? 1 : 0.5;
                vbScreenLeft = svgRect.left + remW * alignX;
                vbScreenRight = vbScreenLeft + drawnW;
                vbScreenTop = svgRect.top + remH * alignY;
                vbScreenBottom = vbScreenTop + drawnH;
              }
            }
          } catch {
            // fallback to svgRect bounds
          }
          for (const item of visTexts) {
            if (textOverflowCount >= 2) break;
            const hasUnclosedParen =
              item.txt.length >= 8 &&
              /\([^)]*$/.test(item.txt) &&
              !/^\[[^,]+,\s*[^)]+\)$/.test(item.txt);
            if (hasUnclosedParen) {
              textOverflowCount += 1;
              out.push({
                code: 'SVG_TEXT_OVERFLOW',
                messageVi: `[${vp}] Nhãn chữ SVG "${item.txt}" bị cắt cụt giữa ngoặc đơn (mất dấu đóng ngoặc ')') — hãy bỏ .slice() cắt cứng hoặc rút gọn câu có nghĩa!`,
              });
              continue;
            }
            const hasDanglingMathOrArrow =
              (item.txt.length >= 5 &&
                item.txt.includes('=') &&
                /[\/×*=≈]\s*(?:…|\.\.\.)?$/.test(item.txt)) ||
              /=\s*(?:sin|cos|tan|cot|log|ln|sqrt)\s*(?:…|\.\.\.)?$/i.test(item.txt) ||
              (item.txt.length >= 8 && /(?:->\s*(?:…|\.\.\.)?|(?:→|↔)\s*(?:…|\.\.\.))$/.test(item.txt));
            if (hasDanglingMathOrArrow) {
              textOverflowCount += 1;
              out.push({
                code: 'SVG_TEXT_OVERFLOW',
                messageVi: `[${vp}] Biểu thức/nhãn SVG "${item.txt}" bị cắt cụt giữa toán tử hoặc hàm toán học — hãy hiển thị trọn vẹn vế công thức!`,
              });
              continue;
            }
            if (
              item.rect.right > vbScreenRight + 3.5 ||
              item.rect.left < vbScreenLeft - 3.5 ||
              item.rect.top < vbScreenTop - 3.5 ||
              item.rect.bottom > vbScreenBottom + 3.5 ||
              item.rect.left < 2 ||
              item.rect.right > window.innerWidth - 2
            ) {
              textOverflowCount += 1;
              out.push({
                code: 'SVG_TEXT_OVERFLOW',
                messageVi: `[${vp}] Chữ SVG "${item.txt.slice(0, 28)}" bị cắt tràn ra ngoài khung <svg>/viền màn hình — hãy thu gọn độ dài, tăng padding hoặc dùng MetaphorViz/EChartsViz!`,
              });
            }
          }

          // 2c-callout-dim. Detect opaque rounded measurement pill sitting squarely on top of a dashed dimension line!
          if (prog >= 0.7 && !svg.classList.contains('ec-svg')) {
            const dashedDims = Array.from(svg.querySelectorAll('line')).filter((ln) => {
              if (ln.closest('defs, marker') || getEffOpacity(ln) < 0.4) return false;
              const da = (ln.getAttribute('stroke-dasharray') || window.getComputedStyle(ln).strokeDasharray || '').trim();
              if (!da || da === 'none') return false;
              const daParts = da.split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
              // Ignore single-length drawStroke reveal dasharrays (e.g. "142.0") — only inspect true repeating dash patterns!
              if (daParts.length < 2 || daParts[0] > 16) return false;
              const lr = ln.getBoundingClientRect();
              return Math.hypot(lr.width, lr.height) >= 26;
            });
            if (dashedDims.length > 0) {
              const pillRects = Array.from(svg.querySelectorAll('rect')).filter((r) => {
                if (r.closest('defs, marker') || getEffOpacity(r) < 0.45) return false;
                const rxAttr = Number(r.getAttribute('rx') || 0);
                if (rxAttr < 5) return false;
                const cs = window.getComputedStyle(r);
                if (!cs.fill || cs.fill === 'none' || cs.fill === 'rgba(0, 0, 0, 0)') return false;
                const rr = r.getBoundingClientRect();
                return rr.width >= 38 && rr.width <= 260 && rr.height >= 12 && rr.height <= 30;
              });
              let dimOccludeCount = 0;
              for (const pr of pillRects) {
                if (dimOccludeCount >= 1) break;
                const pb = pr.getBoundingClientRect();
                const insideText = visTexts.find(
                  (vt) =>
                    vt.rect.left >= pb.left - 3 &&
                    vt.rect.right <= pb.right + 3 &&
                    vt.rect.top >= pb.top - 3 &&
                    vt.rect.bottom <= pb.bottom + 3 &&
                    /\d\s*(?:mm|cm|m\b|°|%|kpa|bar|hz|ms|km\/h|m\/s|\bv\b|\ba\b)/i.test(vt.txt),
                );
                if (!insideText) continue;
                for (const ln of dashedDims) {
                  const lb = ln.getBoundingClientRect();
                  const isHorizLine = lb.width >= lb.height * 2.5;
                  const isVertLine = lb.height >= lb.width * 2.5;
                  if (!isHorizLine && !isVertLine) continue;
                  const lmx = lb.left + lb.width / 2;
                  const lmy = lb.top + lb.height / 2;
                  // Midpoint lies strictly inside the pill while BOTH endpoints lie outside (true dimension occlusion, never a leader line!)
                  const midInside = lmx > pb.left + 3 && lmx < pb.right - 3 && lmy > pb.top + 2 && lmy < pb.bottom - 2;
                  const spansAcross = isVertLine
                    ? lb.top < pb.top - 2 && lb.bottom > pb.bottom + 2
                    : lb.left < pb.left - 2 && lb.right > pb.right + 2;
                  if (midInside && spansAcross) {
                    dimOccludeCount += 1;
                    out.push({
                      code: 'CALLOUT_OCCLUDES_DIM_LINE',
                      messageVi: `[${vp}] Nhãn đo "${insideText.txt.slice(0, 28)}" đang đè trực tiếp lên giữa đường đo kích thước — hãy tách nhãn ra khoảng trống và nối bằng đường gióng trỏ vào tâm đoạn đo (hoặc dùng SimMotion.drawExactDim / SimMotion.drawCalloutLeader)!`,
                    });
                    break;
                  }
                }
              }
            }
          }

          // 2c-shape-clip. Detect foreground SVG <rect> boxes/bars pushed off the left/right edge of viewBox (e.g. additive GSAP x + SVG translate!)
          if (svg.hasAttribute('viewBox') && shapeCollisionCount < 2) {
            const fgRects = Array.from(svg.querySelectorAll('rect')).filter((r) => {
              if (r.closest('defs, marker, pattern, clipPath, mask') || getEffOpacity(r) < 0.45) return false;
              const cs = window.getComputedStyle(r);
              const hasFill = cs.fill && cs.fill !== 'none' && cs.fill !== 'rgba(0, 0, 0, 0)';
              const hasStroke = cs.stroke && cs.stroke !== 'none' && cs.stroke !== 'rgba(0, 0, 0, 0)';
              return Boolean(hasFill || hasStroke);
            });
            for (const fg of fgRects) {
              const rr = fg.getBoundingClientRect();
              if (rr.width < 22 || rr.height < 18 || rr.width > svgRect.width * 0.78) continue;
              const overR = rr.right - (vbScreenRight + 8);
              const overL = vbScreenLeft - 8 - rr.left;
              if (overR > 0 || overL > 0) {
                shapeCollisionCount += 1;
                out.push({
                  code: 'STAGE_CLIP',
                  messageVi: `[${vp}] Khối hình/cột <rect> trong SVG bị đẩy tràn ra ngoài biên khung viewBox (~${Math.round(Math.max(overR, overL))}px) — kiểm tra lại tọa độ GSAP \`x\` (không cộng dồn \`transform="translate(...)"\` với \`gsap.to(..., { x })\`)!`,
                });
                break;
              }
            }
          }

          // 2c-rect. Sibling / straddling node <rect> vs <rect> collision (catches colliding tree pills, stacked bars & floating badges!)
          // Architectural cross-sections (InteriorViz.sectionCut) intentionally intersect structural shell, floor slabs & atrium shafts.
          const isArchSectionSvg = svg.getAttribute('data-vendor-viz') === 'interior-section-cut';
          if (checkComplete && !isArchSectionSvg && shapeCollisionCount < 2) {
            const nodeRects = Array.from(svg.querySelectorAll('rect'))
              .filter((r) => {
                if (r.closest('defs, marker, pattern, clipPath, mask') || getEffOpacity(r) < 0.45) return false;
                const cs = window.getComputedStyle(r);
                const hasFill = cs.fill && cs.fill !== 'none' && cs.fill !== 'rgba(0, 0, 0, 0)';
                const hasStroke = cs.stroke && cs.stroke !== 'none' && cs.stroke !== 'rgba(0, 0, 0, 0)' && parseFloat(cs.strokeWidth) >= 0.8;
                return Boolean(hasFill || hasStroke);
              })
              .map((r) => ({ el: r, rect: r.getBoundingClientRect() }))
              .filter(
                (item) =>
                  item.rect.width >= 26 &&
                  item.rect.width <= 420 &&
                  item.rect.height >= 12 &&
                  item.rect.height <= 200,
              );

            for (let ri = 0; ri < nodeRects.length && shapeCollisionCount < 2; ri += 1) {
              for (let rj = ri + 1; rj < nodeRects.length && shapeCollisionCount < 2; rj += 1) {
                const ra = nodeRects[ri];
                const rb = nodeRects[rj];
                // Skip rects inside the exact same single-card/room composite <g> (<= 4 rects, e.g. shadow + frame + body + header/floor strip)
                if (
                  ra.el.parentElement &&
                  ra.el.parentElement === rb.el.parentElement &&
                  ra.el.parentElement.tagName.toLowerCase() === 'g' &&
                  ra.el.parentElement.querySelectorAll(':scope > rect').length <= 4
                ) {
                  continue;
                }
                // Engine C (TactileViz): ceramic keycap (`ec-strip-cap > rect`) intentionally sits in its milled cavity (`ec-strip-key > rect`),
                // and a rail tile (`ec-track-tile > rect`) intentionally sits inside its recessed slot (`ec-track-slot > rect`) in the same track.
                const ecStripKeyA = ra.el.closest('g.ec-strip-key');
                const ecStripKeyB = rb.el.closest('g.ec-strip-key');
                if (ecStripKeyA && ecStripKeyA === ecStripKeyB) continue;
                const ecTrackA = ra.el.closest('g.ec-track');
                const ecTrackB = rb.el.closest('g.ec-track');
                if (
                  ecTrackA &&
                  ecTrackA === ecTrackB &&
                  ((ra.el.closest('g.ec-track-slot') && rb.el.closest('g.ec-track-tile')) ||
                    (rb.el.closest('g.ec-track-slot') && ra.el.closest('g.ec-track-tile')))
                ) {
                  continue;
                }
                const ox = Math.min(ra.rect.right, rb.rect.right) - Math.max(ra.rect.left, rb.rect.left);
                const oy = Math.min(ra.rect.bottom, rb.rect.bottom) - Math.max(ra.rect.top, rb.rect.top);
                if (ox <= 2.5 || oy <= 2.5) continue;
                const overlapArea = ox * oy;
                const areaA = ra.rect.width * ra.rect.height;
                const areaB = rb.rect.width * rb.rect.height;
                const minArea = Math.min(areaA, areaB);
                const maxArea = Math.max(areaA, areaB);
                const minH = Math.min(ra.rect.height, rb.rect.height);
                const maxW = Math.max(ra.rect.width, rb.rect.width);
                const minW = Math.min(ra.rect.width, rb.rect.width);
                const outerR = areaA >= areaB ? ra.rect : rb.rect;
                const innerR = areaA >= areaB ? rb.rect : ra.rect;
                const strictFourSideInset =
                  outerR.left <= innerR.left - 3 &&
                  outerR.right >= innerR.right + 3 &&
                  outerR.top <= innerR.top - 3 &&
                  outerR.bottom >= innerR.bottom + 3;
                // Exempt intentional containment ONLY when the outer rect strictly encloses the inner rect on all 4 sides
                // (e.g. MetaphorViz.nestedLayers onion rings / phase container cards) or is a larger wrapper / thin progress bar,
                // NEVER when two same-width sibling bars/cards stack directly on top of each other sharing edges!
                const isGenuineContainment =
                  minH <= 20 || strictFourSideInset || (maxArea >= minArea * 1.75 && maxW >= minW + 14);
                if (minArea <= 0 || (overlapArea / minArea >= 0.72 && isGenuineContainment)) continue;
                shapeCollisionCount += 1;
                out.push({
                  code: 'SVG_SHAPE_COLLISION',
                  messageVi: `[${vp}] Hai hộp/nhãn <rect> trong sơ đồ SVG đang đè chồng cạnh lên nhau (~${Math.round(ox)}×${Math.round(oy)}px) — hãy tăng khoảng cách giữa các hộp nút hoặc đặt nhãn đường nối vào khoảng trống giữa 2 hộp!`,
                });
              }
            }
          }

          // Check text vs text collision (0.2px horizontal threshold catches even touching quotes or single-letter collisions!)
          for (let i = 0; i < visTexts.length && textCollisionCount < 2; i += 1) {
            for (let j = i + 1; j < visTexts.length && textCollisionCount < 2; j += 1) {
              const a = visTexts[i];
              const b = visTexts[j];
              const ox = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
              const oy = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
              const minH = Math.min(a.rect.height, b.rect.height);
              const anchorA = (a.el.getAttribute('text-anchor') || 'start').toLowerCase();
              const anchorB = (b.el.getAttribute('text-anchor') || 'start').toLowerCase();
              const minOx = anchorA !== anchorB && a.el.parentElement !== b.el.parentElement ? -0.8 : 0.2;
              if (ox > minOx && oy > Math.max(4.5, minH * 0.5)) {
                textCollisionCount += 1;
                out.push({
                  code: 'SVG_TEXT_COLLISION',
                  messageVi: `[${vp}] Hai nhãn chữ SVG "${a.txt.slice(0, 22)}" và "${b.txt.slice(0, 22)}" đang đè lên nhau — hãy tách tọa độ (x, y) hoặc rút gọn tiêu đề!`,
                });
              }
            }
          }

          // Check mounted SVG icon badges overlapping a <text> heading inside the same SVG (e.g. side icon covering "1. Title")
          const iconGroups = Array.from(
            svg.querySelectorAll('g[id*="ico"], g[id*="icon"], [data-tech-icon]'),
          ).filter((el) => {
            if (getEffOpacity(el) < 0.25) return false;
            const r = el.getBoundingClientRect();
            return r.width >= 12 && r.width <= 56 && r.height >= 12 && r.height <= 56;
          });
          for (const ig of iconGroups) {
            if (textCollisionCount >= 2) break;
            const ir = ig.getBoundingClientRect();
            for (const vt of visTexts) {
              if (ig.contains(vt.el)) continue;
              const ox = Math.min(ir.right, vt.rect.right) - Math.max(ir.left, vt.rect.left);
              const oy = Math.min(ir.bottom, vt.rect.bottom) - Math.max(ir.top, vt.rect.top);
              if (ox > 3 && oy > 4) {
                textCollisionCount += 1;
                out.push({
                  code: 'SVG_TEXT_COLLISION',
                  messageVi: `[${vp}] Biểu tượng icon đang đè che chữ "${vt.txt.slice(0, 24)}" — hãy đặt icon căn giữa PHÍA TRÊN tiêu đề hoặc tách ngang bằng Flexbox / căn trái chữ cách icon ít nhất 10px!`,
                });
                break;
              }
            }
          }

          // Check foreign badge/pill <rect> (e.g. "-19 điểm %", "LOGIC OK") overlapping a DIFFERENT <text>
          // (only flags when the rect is a compact badge/pill <= 185x48 and overlaps text that is NOT contained inside it!)
          if (shapeCollisionCount < 2) {
            const badgeRects = Array.from(svg.querySelectorAll('rect'))
              .filter((r) => !r.closest('defs, marker') && getEffOpacity(r) >= 0.45)
              .map((r) => {
                const cs = window.getComputedStyle(r);
                return { el: r, rect: r.getBoundingClientRect(), fill: cs.fill, stroke: cs.stroke };
              })
              .filter(
                (b) =>
                  b.rect.width >= 34 &&
                  b.rect.width <= 185 &&
                  b.rect.height >= 16 &&
                  b.rect.height <= 48 &&
                  ((b.fill !== 'none' && b.fill !== 'rgba(0, 0, 0, 0)') ||
                    (b.stroke !== 'none' && b.stroke !== 'rgba(0, 0, 0, 0)')),
              );

            for (const br of badgeRects) {
              if (shapeCollisionCount >= 2) break;
              for (const vt of visTexts) {
                if (vt.el.parentElement === br.el.parentElement) continue;
                // Skip if text is cleanly centered inside this rect (acts as its own label)
                const contained =
                  vt.rect.left >= br.rect.left - 2 &&
                  vt.rect.right <= br.rect.right + 2 &&
                  vt.rect.top >= br.rect.top - 2 &&
                  vt.rect.bottom <= br.rect.bottom + 2;
                if (contained) continue;
                const ox = Math.min(br.rect.right, vt.rect.right) - Math.max(br.rect.left, vt.rect.left);
                const oy = Math.min(br.rect.bottom, vt.rect.bottom) - Math.max(br.rect.top, vt.rect.top);
                const minOy = Math.min(5, Math.max(3, vt.rect.height * 0.32));
                if (ox > 8 && oy > minOy) {
                  shapeCollisionCount += 1;
                  out.push({
                    code: 'SVG_SHAPE_COLLISION',
                    messageVi: `[${vp}] Hộp nhãn/huy hiệu <rect> đang đè chồng lên chữ SVG "${vt.txt.slice(0, 24)}" — hãy tăng khoảng cách ngang/dọc hoặc tách vị trí nhãn!`,
                  });
                  break;
                }
              }
            }
          }

          // Paint-order aware occlusion check: catch ANY opaque foreground <rect> painted AFTER
          // an earlier <text> in SVG DOM order that covers/hides that text (e.g. table block covering "Mới vận hành"!)
          if (shapeCollisionCount < 2) {
            const opaqueForegroundRects = Array.from(svg.querySelectorAll('rect'))
              .filter((r) => {
                if (r.closest('defs, marker, pattern, clipPath, mask') || getEffOpacity(r) < 0.5) return false;
                const cs = window.getComputedStyle(r);
                if (!cs.fill || cs.fill === 'none' || cs.fill === 'rgba(0, 0, 0, 0)') return false;
                const fillOp = parseFloat(cs.fillOpacity);
                if (Number.isFinite(fillOp) && fillOp < 0.55) return false;
                const rgbaM = cs.fill.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
                if (rgbaM && parseFloat(rgbaM[1]) < 0.55) return false;
                return true;
              })
              .map((r) => ({ el: r, rect: r.getBoundingClientRect() }))
              .filter(
                (item) =>
                  item.rect.width >= 18 &&
                  item.rect.width <= 380 &&
                  item.rect.height >= 16 &&
                  item.rect.height <= 240,
              );

            for (const fr of opaqueForegroundRects) {
              if (shapeCollisionCount >= 2) break;
              for (const vt of visTexts) {
                if (vt.txt.length < 3) continue;
                // Only flag when the opaque <rect> is painted AFTER the <text> (physically occluding it!)
                if (!(vt.el.compareDocumentPosition(fr.el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
                const ox = Math.min(fr.rect.right, vt.rect.right) - Math.max(fr.rect.left, vt.rect.left);
                const oy = Math.min(fr.rect.bottom, vt.rect.bottom) - Math.max(fr.rect.top, vt.rect.top);
                if (ox > 8 && oy > 5) {
                  shapeCollisionCount += 1;
                  out.push({
                    code: 'SVG_SHAPE_COLLISION',
                    messageVi: `[${vp}] Khối <rect> vẽ sau đang che khuất chữ SVG "${vt.txt.slice(0, 26)}" — hãy vẽ toàn bộ khối hình TRƯỚC chữ hoặc tách tọa độ (x, y) của nhãn ra hẳn khỏi khối!`,
                  });
                  break;
                }
              }
            }
          }

          // Check stray solid small/medium <circle> (badge / animated dot) landing on top of unrelated <text>
          // (Ignore hollow decorative rings/lenses/radar circles with fill:none or low fill-opacity!)
          if (shapeCollisionCount < 2) {
            const circles = Array.from(svg.querySelectorAll('circle'))
              .filter((c) => {
                if (c.closest('defs, marker') || getEffOpacity(c) < 0.45) return false;
                const cs = window.getComputedStyle(c);
                if (cs.fill === 'none' || cs.fill === 'rgba(0, 0, 0, 0)') return false;
                const fillOp = parseFloat(cs.fillOpacity);
                if (Number.isFinite(fillOp) && fillOp < 0.35) return false;
                const rgbaM = cs.fill.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
                if (rgbaM && parseFloat(rgbaM[1]) < 0.35) return false;
                return true;
              })
              .map((c) => ({ el: c, rect: c.getBoundingClientRect() }))
              .filter((c) => c.rect.width >= 7.5 && c.rect.width <= 48 && c.rect.height >= 7.5 && c.rect.height <= 48);

            for (const ci of circles) {
              if (shapeCollisionCount >= 2) break;
              for (const vt of visTexts) {
                // Skip short 1-3 char node badges centered inside their own circle (e.g. "BC", "1", "✓", "X")
                if (vt.txt.length <= 4 && vt.el.parentElement === ci.el.parentElement) continue;
                const ox = Math.min(ci.rect.right, vt.rect.right) - Math.max(ci.rect.left, vt.rect.left);
                const oy = Math.min(ci.rect.bottom, vt.rect.bottom) - Math.max(ci.rect.top, vt.rect.top);
                if (ox > 5 && oy > 5) {
                  shapeCollisionCount += 1;
                  out.push({
                    code: 'SVG_SHAPE_COLLISION',
                    messageVi: `[${vp}] Hình tròn/kính lúp/chấm động <circle> đang đè lên chữ "${vt.txt.slice(0, 24)}" — hãy đặt biểu tượng tách rời hẳn khỏi dòng chữ!`,
                  });
                  break;
                }
              }
            }
          }
          // Check SVG strokes (arrow connectors, visible plain <line>, and hollow <circle>/<ellipse> rings)
          // cutting directly across visible <text>!
          // Paint-order aware: a shape ONLY masks a stroke if the shape appears AFTER the stroke AND BEFORE the <text> in SVG DOM order!
          let connectorCollisionCount = 0;
          const opaqueLabelRects = Array.from(svg.querySelectorAll('rect, polygon, circle, ellipse'))
            .filter((r) => {
              if (r.closest('defs, marker, pattern') || getEffOpacity(r) < 0.6) return false;
              const cs = window.getComputedStyle(r);
              if (cs.fill === 'none' || cs.fill === 'rgba(0, 0, 0, 0)') return false;
              const fillOp = parseFloat(cs.fillOpacity);
              if (Number.isFinite(fillOp) && fillOp < 0.65) return false;
              const rgbaM = cs.fill.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
              if (rgbaM && parseFloat(rgbaM[1]) < 0.65) return false;
              return true;
            })
            .map((r) => ({ el: r, rect: r.getBoundingClientRect() }))
            .filter((item) => item.rect.width >= 24 && item.rect.width <= 320 && item.rect.height >= 11 && item.rect.height <= 200);

          const isSubtleGridColor = (strokeStr: string): boolean => {
            const m = strokeStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
            if (!m) return false;
            if (m[4] !== undefined && parseFloat(m[4]) < 0.42) return true;
            // Very dark navy gridlines (#1E293B / #0F172A) on dark themes are decorative guides, not foreground lines
            const r = Number(m[1]);
            const g = Number(m[2]);
            const b = Number(m[3]);
            return r <= 42 && g <= 52 && b <= 74;
          };

          const connectors = Array.from(svg.querySelectorAll('path, line, circle, ellipse'))
            .filter((el) => {
              if (el.closest('defs, marker, pattern')) return false;
              if (getEffOpacity(el) < 0.48) return false;
              const tag = el.tagName.toLowerCase();
              const cs = window.getComputedStyle(el);
              if (cs.stroke === 'none' || cs.stroke === 'rgba(0, 0, 0, 0)') return false;
              const strokeOp = parseFloat(cs.strokeOpacity);
              if (Number.isFinite(strokeOp) && strokeOp < 0.45) return false;
              const sw = parseFloat(cs.strokeWidth);
              if (Number.isFinite(sw) && sw < 0.9) return false;
              const hasArrow = Boolean(el.getAttribute('marker-end') || el.getAttribute('marker-start'));
              if (tag === 'path') {
                if (cs.fill !== 'none' && cs.fill !== 'rgba(0, 0, 0, 0)') return false;
                if (!hasArrow) {
                  if (isSubtleGridColor(cs.stroke)) return false;
                  if (Number.isFinite(sw) && sw < 1.2) return false;
                  const dAttr = (el.getAttribute('d') || '').trim();
                  // Closed path outlines (cards, frames, badges) end in Z; open connector wires do not!
                  if (/z\s*$/i.test(dAttr)) return false;
                }
                const rb = el.getBoundingClientRect();
                return hasArrow ? (rb.width >= 24 || rb.height >= 24) : (rb.width >= 36 || rb.height >= 36);
              }
              if (tag === 'line') {
                if (!hasArrow && isSubtleGridColor(cs.stroke)) return false;
                const rb = el.getBoundingClientRect();
                return rb.width >= 36 || rb.height >= 36;
              }
              // Hollow or stroked <circle>/<ellipse> ring (radius >= 28px) whose perimeter could cut through labels
              if (tag === 'circle' || tag === 'ellipse') {
                if (isSubtleGridColor(cs.stroke)) return false;
                const rb = el.getBoundingClientRect();
                return rb.width >= 56 && rb.height >= 56;
              }
              return false;
            });

          for (const conn of connectors) {
            if (connectorCollisionCount >= 2) break;
            const ctm = (conn as SVGGraphicsElement).getScreenCTM?.();
            if (!ctm) continue;
            const tag = conn.tagName.toLowerCase();
            const isRing = tag === 'circle' || tag === 'ellipse';
            const hasArrow = Boolean(conn.getAttribute('marker-end') || conn.getAttribute('marker-start'));
            const pts: Array<{ x: number; y: number }> = [];
            try {
              if (tag === 'path') {
                const pEl = conn as SVGPathElement;
                const totalLen = pEl.getTotalLength();
                if (!Number.isFinite(totalLen) || totalLen < 24) continue;
                const steps = Math.max(28, Math.min(120, Math.ceil(totalLen / 1.5)));
                for (let s = 1; s < steps; s += 1) {
                  const pt = pEl.getPointAtLength((totalLen * s) / steps);
                  pts.push({
                    x: ctm.a * pt.x + ctm.c * pt.y + ctm.e,
                    y: ctm.b * pt.x + ctm.d * pt.y + ctm.f,
                  });
                }
              } else if (tag === 'line') {
                const lEl = conn as SVGLineElement;
                const x1 = parseFloat(lEl.getAttribute('x1') || '0');
                const y1 = parseFloat(lEl.getAttribute('y1') || '0');
                const x2 = parseFloat(lEl.getAttribute('x2') || '0');
                const y2 = parseFloat(lEl.getAttribute('y2') || '0');
                const len = Math.hypot(x2 - x1, y2 - y1);
                if (len < 30) continue;
                const steps = Math.max(24, Math.min(110, Math.ceil(len / 1.8)));
                for (let s = 1; s < steps; s += 1) {
                  const t = s / steps;
                  const lx = x1 + (x2 - x1) * t;
                  const ly = y1 + (y2 - y1) * t;
                  pts.push({
                    x: ctm.a * lx + ctm.c * ly + ctm.e,
                    y: ctm.b * lx + ctm.d * ly + ctm.f,
                  });
                }
              } else {
                const cx = parseFloat(conn.getAttribute('cx') || '0');
                const cy = parseFloat(conn.getAttribute('cy') || '0');
                const rx = parseFloat(conn.getAttribute(tag === 'circle' ? 'r' : 'rx') || '0');
                const ry = parseFloat(conn.getAttribute(tag === 'circle' ? 'r' : 'ry') || '0');
                if (rx < 28 || ry < 28) continue;
                for (let k = 0; k < 56; k += 1) {
                  const ang = (Math.PI * 2 * k) / 56;
                  const px = cx + Math.cos(ang) * rx;
                  const py = cy + Math.sin(ang) * ry;
                  pts.push({
                    x: ctm.a * px + ctm.c * py + ctm.e,
                    y: ctm.b * px + ctm.d * py + ctm.f,
                  });
                }
              }
            } catch {
              continue;
            }
            if (pts.length === 0) continue;

            for (const vt of visTexts) {
              if (vt.txt.length < 4) continue;
              // Paint-order aware masking: a pill <rect> ONLY protects text if painted AFTER this stroke AND BEFORE the text!
              const protectedByLaterPill = opaqueLabelRects.some(
                (item) =>
                  Boolean(conn.compareDocumentPosition(item.el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
                  Boolean(item.el.compareDocumentPosition(vt.el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
                  vt.rect.left >= item.rect.left - 2 &&
                  vt.rect.right <= item.rect.right + 2 &&
                  vt.rect.top >= item.rect.top - 2 &&
                  vt.rect.bottom <= item.rect.bottom + 2,
              );
              if (protectedByLaterPill) continue;
              const padY = isRing || !hasArrow ? Math.max(2, vt.rect.height * 0.22) : 2;
              let hitCount = 0;
              for (const pt of pts) {
                if (
                  pt.x >= vt.rect.left + 1.5 &&
                  pt.x <= vt.rect.right - 1.5 &&
                  pt.y >= vt.rect.top + padY &&
                  pt.y <= vt.rect.bottom - padY
                ) {
                  hitCount += 1;
                }
              }
              const requiredHits = isRing ? 1 : 2;
              if (hitCount >= requiredHits) {
                connectorCollisionCount += 1;
                out.push({
                  code: 'SVG_CONNECTOR_COLLISION',
                  messageVi: isRing
                    ? `[${vp}] Đường viền vòng tròn <${tag}> đang cắt ngang qua chữ "${vt.txt.slice(0, 26)}" — hãy dịch nhãn chữ ra hẳn bên ngoài/bên trong vòng tròn với khoảng hở >= 12px!`
                    : `[${vp}] Đường nối/mũi tên SVG đang cắt ngang trực tiếp qua chữ "${vt.txt.slice(0, 26)}" — hãy đổi đường đi vòng qua khoảng trống (không xuất phát từ giữa hộp chữ) hoặc dùng DiagramKit.connectBoxes!`,
                });
                break;
              }
            }
          }

          // 2c-dangling. Ray-Cast Aim Check for Diagram Arrows (`SVG_DANGLING_ARROW`):
          // Catches hand-coded elbow arrows (e.g. `M 380 128 L 380 96 L 408 96`) that turn sideways
          // and point into EMPTY AIR instead of into an actual target node box, icon, or illustrated shape!
          // EXEMPTION: Mathematical/physics coordinate axes (Ox ->, Oy ^), MathViz / SketchViz / PhysicsViz vector canvases!
          const svgBox = svg.getBoundingClientRect();
          const isExemptMathOrVendorSvg =
            svg.hasAttribute('data-vendor-viz') ||
            svg.classList.contains('mathviz-auto-svg') ||
            svg.classList.contains('sketchviz-auto-svg') ||
            Boolean(svg.querySelector('.mathviz-axes-2d, .mathviz-axes, [data-vendor-viz], .pv-vector'));
          const diagramTargets = isExemptMathOrVendorSvg
            ? []
            : Array.from(
                svg.querySelectorAll('rect, circle, ellipse, polygon, path, svg, g'),
              )
            .filter((el) => {
              if (el.closest('defs, marker, pattern')) return false;
              if (getEffOpacity(el) < 0.35) return false;
              const tag = el.tagName.toLowerCase();
              if (tag === 'path') {
                // Skip open connector lines/arrows; keep closed/filled illustrated icons & silhouettes
                if (el.getAttribute('marker-end') || el.getAttribute('marker-start')) return false;
                const pcs = window.getComputedStyle(el);
                const dAttr = (el.getAttribute('d') || '').trim();
                const isClosedOrFilled =
                  /z\s*$/i.test(dAttr) || (pcs.fill !== 'none' && pcs.fill !== 'rgba(0, 0, 0, 0)');
                if (!isClosedOrFilled) return false;
              }
              if (tag === 'g') {
                // Only treat compact icon/illustration groups (e.g. DomainIcons.mountSvg bank/wallet/coin) as targets,
                // never huge wrapper layers containing arrows!
                if (el.querySelector('path[marker-end], line[marker-end]')) return false;
                const gr = el.getBoundingClientRect();
                if (gr.width < 20 || gr.height < 18 || gr.width > 280 || gr.height > 210) return false;
              }
              const r = el.getBoundingClientRect();
              if (r.width < 18 || r.height < 12) return false;
              // Skip outer full-canvas background frames
              if (svgBox.width > 100 && r.width > svgBox.width * 0.86 && r.height > svgBox.height * 0.82) return false;
              return true;
            })
            .map((el) => ({ el, rect: el.getBoundingClientRect() }));

          if (diagramTargets.length >= 2) {
            let danglingCount = 0;
            const arrowEls = Array.from(svg.querySelectorAll('path[marker-end], line[marker-end]')).filter((el) => {
              if (el.closest('defs, marker, pattern')) return false;
              // Vector endpoints encode magnitude, not links to a node.
              // Still audit any ordinary connectors overlaid on the same plot.
              if (svg.getAttribute('data-physics-vectors') === 'true' && el.localName === 'line' &&
                  /^url\(#pv-[a-z0-9]+-(?:v-\d+|res)(?:__alvr\d+)?\)$/.test(el.getAttribute('marker-end') ?? '')) return false;
              if (getEffOpacity(el) < 0.45) return false;
              return true;
            });
            for (const arr of arrowEls) {
              if (danglingCount >= 2) break;
              const ctm = (arr as SVGGraphicsElement).getScreenCTM?.();
              if (!ctm) continue;
              const tag = arr.tagName.toLowerCase();
              let sx = 0;
              let sy = 0;
              let ex = 0;
              let ey = 0;
              let px = 0;
              let py = 0;
              try {
                if (tag === 'path') {
                  const pEl = arr as SVGPathElement;
                  const len = pEl.getTotalLength();
                  if (!Number.isFinite(len) || len < 20) continue;
                  const p0 = pEl.getPointAtLength(0);
                  const pPrev = pEl.getPointAtLength(Math.max(0, len - 2.5));
                  const pEnd = pEl.getPointAtLength(len);
                  sx = ctm.a * p0.x + ctm.c * p0.y + ctm.e;
                  sy = ctm.b * p0.x + ctm.d * p0.y + ctm.f;
                  px = ctm.a * pPrev.x + ctm.c * pPrev.y + ctm.e;
                  py = ctm.b * pPrev.x + ctm.d * pPrev.y + ctm.f;
                  ex = ctm.a * pEnd.x + ctm.c * pEnd.y + ctm.e;
                  ey = ctm.b * pEnd.x + ctm.d * pEnd.y + ctm.f;
                } else {
                  const lEl = arr as SVGLineElement;
                  const x1 = parseFloat(lEl.getAttribute('x1') || '0');
                  const y1 = parseFloat(lEl.getAttribute('y1') || '0');
                  const x2 = parseFloat(lEl.getAttribute('x2') || '0');
                  const y2 = parseFloat(lEl.getAttribute('y2') || '0');
                  if (Math.hypot(x2 - x1, y2 - y1) < 20) continue;
                  sx = ctm.a * x1 + ctm.c * y1 + ctm.e;
                  sy = ctm.b * x1 + ctm.d * y1 + ctm.f;
                  px = sx;
                  py = sy;
                  ex = ctm.a * x2 + ctm.c * y2 + ctm.e;
                  ey = ctm.b * x2 + ctm.d * y2 + ctm.f;
                }
              } catch {
                continue;
              }
              const tdx = ex - px;
              const tdy = ey - py;
              const tlen = Math.hypot(tdx, tdy);
              if (tlen < 0.5) continue;
              const ux = tdx / tlen;
              const uy = tdy / tlen;

              // Exempt coordinate axes (Ox ->, Oy ^, timeline axes), angle/posture arcs (15°/30°/45°), intonation curves & math/physics vector arrows:
              // 1) Ancestor/self marked as axis/vector/angle/arc/intonation, OR strictly orthogonal straight line spanning >= 42% of the SVG canvas
              const arrClassId = `${arr.getAttribute('class') || ''} ${arr.getAttribute('id') || ''} ${arr.parentElement?.getAttribute('class') || ''} ${arr.parentElement?.getAttribute('id') || ''}`;
              if (/\b(?:axis|axes|vector|coord|number-line|ox|oy|oz|arc|angle|bow|ojigi|pitch|intonation|sweep|rotation)\b/i.test(arrClassId)) continue;
              const rawPathD = tag === 'path' ? (arr.getAttribute('d') || '') : '';
              // Curved arc/angle arrows near a degree label (15°, 30°, 45°, 90°, θ, α) indicate angular sweep rather than box-to-box flowcharts
              if (tag === 'path' && /[aAqQcC]/.test(rawPathD)) {
                const hasNearbyAngleOrMotionLabel = visTexts.some((vt) => {
                  const label = vt.txt.trim();
                  if (!label || !/(?:°|\bđộ\b|rad|[θαβγφ]|lên giọng|hạ giọng|cúi)/i.test(label)) return false;
                  const cx = (vt.rect.left + vt.rect.right) * 0.5;
                  const cy = (vt.rect.top + vt.rect.bottom) * 0.5;
                  const midX = (sx + ex) * 0.5;
                  const midY = (sy + ey) * 0.5;
                  return Math.hypot(cx - ex, cy - ey) <= 72 || Math.hypot(cx - midX, cy - midY) <= 72;
                });
                if (hasNearbyAngleOrMotionLabel) continue;
              }
              const totalSpanX = Math.abs(ex - sx);
              const totalSpanY = Math.abs(ey - sy);
              const isStraightLine =
                tag === 'line' ||
                !/[cqsCQS]/.test(tag === 'path' ? arr.getAttribute('d') || '' : '');
              const isHorizontalAxis =
                isStraightLine && totalSpanY <= 3 && svgBox.width > 80 && totalSpanX >= svgBox.width * 0.42;
              const isVerticalAxis =
                isStraightLine && totalSpanX <= 3 && svgBox.height > 80 && totalSpanY >= svgBox.height * 0.42;
              if (isHorizontalAxis || isVerticalAxis) continue;

              // 2) Short mathematical / physics / civil engineering vector label (x, y, z, F1..F9, F_b, W, E, N, G, kN, kPa, I_F...) placed near arrow tip or tail
              const hasNearbyMathTipLabel = visTexts.some((vt) => {
                const label = vt.txt.trim();
                if (!label || label.length > 14) return false;
                if (!/^(?:[xyzuvwtOFPQMNABWGEIR]|Ox|Oy|Oz|[fghu]\([xyt]\)|Δ[xyH]?|[FvaEBMIQW]_[0-9a-zA-Z]+|[FvaEBMIQW][0-9₁₂₃₄₅₆₇₈₉]+(?:\s*\(max\))?|\d+(?:[.,]\d+)?\s*(?:kN|kPa|MPa|N|V|A|Hz))$/.test(label)) {
                  return false;
                }
                const cx = (vt.rect.left + vt.rect.right) * 0.5;
                const cy = (vt.rect.top + vt.rect.bottom) * 0.5;
                return Math.hypot(cx - ex, cy - ey) <= 44 || Math.hypot(cx - sx, cy - sy) <= 44;
              });
              if (hasNearbyMathTipLabel) continue;

              // Candidate targets = any diagram node box/icon OR visible SVG <text> that does NOT strictly enclose the arrow's start point
              const targetRects = [
                ...diagramTargets.map((d) => d.rect),
                ...visTexts.map((t) => t.rect),
              ].filter((r) => !(sx > r.left + 4 && sx < r.right - 4 && sy > r.top + 4 && sy < r.bottom - 4));

              const dStr = tag === 'path' ? (arr.getAttribute('d') || '') : '';
              const isCurvedIllustrationArrow = tag === 'path' && (/[qcaQCA]/.test(dStr) ||
                (arr as SVGPathElement & {__studioSampledCurve?:boolean}).__studioSampledCurve === true);

              // Cast a forward ray from the arrow tip (0..54px along the arrowhead's pointing vector)
              const probeDists = [0, 8, 18, 28, 40, 54];
              const hitPad = isCurvedIllustrationArrow ? 14 : 7;
              let hitTarget = false;
              for (const d of probeDists) {
                const qx = ex + ux * d;
                const qy = ey + uy * d;
                for (const tr of targetRects) {
                  if (qx >= tr.left - hitPad && qx <= tr.right + hitPad && qy >= tr.top - hitPad && qy <= tr.bottom + hitPad) {
                    hitTarget = true;
                    break;
                  }
                }
                if (hitTarget) break;
              }
              // For curved storytelling/circulation arrows (e.g. money circulation arc), also accept any target within 26px around the tip
              if (!hitTarget && isCurvedIllustrationArrow) {
                for (const tr of targetRects) {
                  if (ex >= tr.left - 26 && ex <= tr.right + 26 && ey >= tr.top - 26 && ey <= tr.bottom + 26) {
                    hitTarget = true;
                    break;
                  }
                }
              }
              // Check orthogonal/polyline elbow arrows for cramped final leg (<12px) or elbow corner buried inside target box (e.g. L278 128 L278 214 L280 214 into box x=276)!
              if (hitTarget && tag === 'path' && !isCurvedIllustrationArrow && dStr) {
                const segPts: Array<[number, number]> = [];
                const cmdRe = /([MLHV])\s*([-\d.,\s]+)/gi;
                let curX = 0;
                let curY = 0;
                let cm: RegExpExecArray | null;
                while ((cm = cmdRe.exec(dStr)) !== null) {
                  const cmd = cm[1].toUpperCase();
                  const nums = (cm[2].match(/-?\d*\.?\d+/g) || []).map(Number);
                  if (cmd === 'M' || cmd === 'L') {
                    for (let k = 0; k + 1 < nums.length; k += 2) {
                      curX = nums[k];
                      curY = nums[k + 1];
                      segPts.push([curX, curY]);
                    }
                  } else if (cmd === 'H') {
                    for (const nx of nums) { curX = nx; segPts.push([curX, curY]); }
                  } else if (cmd === 'V') {
                    for (const ny of nums) { curY = ny; segPts.push([curX, curY]); }
                  }
                }
                if (segPts.length >= 3) {
                  const pPrev = segPts[segPts.length - 2];
                  const pEnd = segPts[segPts.length - 1];
                  const ctm2 = (arr as unknown as SVGGraphicsElement).getScreenCTM?.();
                  if (ctm2) {
                    const prevSx = ctm2.a * pPrev[0] + ctm2.c * pPrev[1] + ctm2.e;
                    const prevSy = ctm2.b * pPrev[0] + ctm2.d * pPrev[1] + ctm2.f;
                    const endSx = ctm2.a * pEnd[0] + ctm2.c * pEnd[1] + ctm2.e;
                    const endSy = ctm2.b * pEnd[0] + ctm2.d * pEnd[1] + ctm2.f;
                    const finalLegPx = Math.hypot(endSx - prevSx, endSy - prevSy);
                    const elbowInsideTarget = diagramTargets.some((dt) => {
                      const r = dt.rect;
                      return (
                        r.width >= 48 &&
                        r.height >= 28 &&
                        prevSx > r.left + 1 &&
                        prevSx < r.right - 1 &&
                        prevSy > r.top + 1 &&
                        prevSy < r.bottom - 1 &&
                        !(sx > r.left + 2 && sx < r.right - 2 && sy > r.top + 2 && sy < r.bottom - 2)
                      );
                    });
                    if (finalLegPx < 11 || elbowInsideTarget) {
                      danglingCount += 1;
                      out.push({
                        code: 'SVG_DANGLING_ARROW',
                        messageVi: `[${vp}] Mũi tên gấp khúc SVG có góc gấp đè vào trong hộp đích hoặc đoạn cuối quá ngắn (${finalLegPx.toFixed(0)}px < 11px) làm bẹp đầu mũi tên — hãy đặt đoạn gãy ở chính giữa khoảng trống giữa hai hộp!`,
                      });
                    }
                  }
                }
              }
              // Check if a later-painted opaque SVG pill/box (e.g. an edge-label rect) sits on top of the arrowhead tip zone!
              if (hitTarget && !isCurvedIllustrationArrow && tlen >= 24) {
                const tipProbe1X = ex - ux * 6;
                const tipProbe1Y = ey - uy * 6;
                const tipProbe2X = ex - ux * 13;
                const tipProbe2Y = ey - uy * 13;
                const svgRects = Array.from(svg.querySelectorAll('rect'));
                for (const rEl of svgRects) {
                  if (getEffOpacity(rEl) < 0.35) continue;
                  // Must be painted AFTER the arrow in DOM order to actually cover it
                  if (!(arr.compareDocumentPosition(rEl) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
                  const rStyle = window.getComputedStyle(rEl);
                  const fillVal = (rStyle.fill || rEl.getAttribute('fill') || '').trim().toLowerCase();
                  if (!fillVal || fillVal === 'none' || fillVal === 'transparent' || fillVal === 'rgba(0, 0, 0, 0)') continue;
                  const rr = rEl.getBoundingClientRect();
                  if (rr.width < 22 || rr.height < 14 || rr.width > svgBox.width * 0.6) continue;
                  // Skip the arrow's target box itself (which extends ahead of the arrow tip beyond ex + 16*ux)
                  const aheadX = ex + ux * 18;
                  const aheadY = ey + uy * 18;
                  const isTargetBox = aheadX >= rr.left && aheadX <= rr.right && aheadY >= rr.top && aheadY <= rr.bottom;
                  if (isTargetBox) continue;
                  const coversTip =
                    (tipProbe1X >= rr.left - 1 && tipProbe1X <= rr.right + 1 && tipProbe1Y >= rr.top - 1 && tipProbe1Y <= rr.bottom + 1) ||
                    (tipProbe2X >= rr.left - 1 && tipProbe2X <= rr.right + 1 && tipProbe2Y >= rr.top - 1 && tipProbe2Y <= rr.bottom + 1);
                  if (coversTip) {
                    danglingCount += 1;
                    out.push({
                      code: 'SVG_DANGLING_ARROW',
                      messageVi: `[${vp}] Hộp nhãn trên đường nối SVG đang đè che khuất đầu mũi tên — hãy đặt nhãn lệch lên trên (mũi tên ngang) hoặc sang bên cạnh (mũi tên dọc), không phủ hộp nền đặc lên đầu mũi tên!`,
                    });
                    break;
                  }
                }
              }
              if (!hitTarget) {
                danglingCount += 1;
                out.push({
                  code: 'SVG_DANGLING_ARROW',
                  messageVi: `[${vp}] Mũi tên SVG đang chỉ hụt ra khoảng trống (không trúng biên hộp đích nào theo hướng mũi tên) — hãy nối mũi tên thẳng vào biên hộp đích hoặc dùng DiagramKit.connectBoxes!`,
                });
              }
            }
          }
        }
      }

      // 2c-canvas. Detect blank/unrendered ECharts/Chart.js/Canvas2D charts at progress=0.9
      if (checkComplete) {
        let reportedBlankCanvas = false;
        const echartsGlobal = (
          window as unknown as {
            echarts?: {
              getInstanceByDom?: (
                el: HTMLElement,
              ) => { getOption?: () => Record<string, unknown> } | undefined;
            };
          }
        ).echarts;
        if (echartsGlobal && typeof echartsGlobal.getInstanceByDom === 'function') {
          const ecHosts = Array.from(document.querySelectorAll<HTMLElement>('[_echarts_instance_]'));
          for (const hostEl of ecHosts) {
            if (getEffOpacity(hostEl) < 0.35) continue;
            const hr = hostEl.getBoundingClientRect();
            if (hr.width < 100 || hr.height < 70) continue;
            try {
              const inst = echartsGlobal.getInstanceByDom(hostEl);
              const opt = inst && typeof inst.getOption === 'function' ? inst.getOption() : null;
              if (opt && opt.xAxis && opt.yAxis && hr.height < 145) {
                reportedBlankCanvas = true;
                out.push({
                  code: 'STAGE_CLIP',
                  messageVi: `[${vp}] Khung biểu đồ trục tọa độ ECharts bị ép quá dẹt (cao chỉ ${Math.round(hr.height)}px < 150px) làm chữ số đè lên nhãn trục — hãy đặt min-height >= 230px cho khung biểu đồ!`,
                });
                break;
              }
              const seriesArr =
                opt && Array.isArray(opt.series) ? (opt.series as Array<Record<string, unknown>>) : null;
              if (seriesArr) {
                let nonNullPoints = 0;
                for (const s of seriesArr) {
                  const d = Array.isArray(s.data) ? s.data : [];
                  for (const item of d) {
                    if (item === null || item === undefined) continue;
                    if (typeof item === 'object' && 'value' in (item as Record<string, unknown>)) {
                      const v = (item as Record<string, unknown>).value;
                      if (v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0)) {
                        nonNullPoints += 1;
                      }
                    } else {
                      nonNullPoints += 1;
                    }
                  }
                }
                if (seriesArr.length === 0 || nonNullPoints === 0) {
                  reportedBlankCanvas = true;
                  out.push({
                    code: 'BLANK_CANVAS',
                    messageVi: `[${vp}] Biểu đồ ECharts rỗng không có dữ liệu điểm vẽ nào ở mốc ${Math.round(prog * 100)}% (chỉ có trục trống) — hãy kiểm tra tham số datasets/series/points truyền vào EChartsViz!`,
                  });
                  break;
                }
              }
            } catch {
              // ignore echarts option inspection errors
            }
          }
        }

        // 2c-webgl. Three.js WebGL 3D Stage Audit: non-collapsed canvas, non-blank framebuffer, top-anchored HUD, & zero-overlap 3D projected pills!
        const webglCanvases = Array.from(
          document.querySelectorAll<HTMLCanvasElement>('canvas[data-threeviz-el]:not([data-threeviz-overlay])'),
        );
        for (const wcv of webglCanvases) {
          if (getEffOpacity(wcv) < 0.35) continue;
          const wcr = wcv.getBoundingClientRect();
          if (wcr.width < 160 || wcr.height < 140 || wcv.width < 160 || wcv.height < 140) {
            out.push({
              code: 'BLANK_CANVAS',
              messageVi: `[${vp}] Khung mô phỏng 3D WebGL bị sập kích thước (${Math.round(wcr.width)}×${Math.round(wcr.height)}px) — hãy đặt min-height >= 300px cho khung #sim!`,
            });
            break;
          }
          try {
            const gl =
              (wcv.getContext('webgl2') as WebGL2RenderingContext | null) ||
              (wcv.getContext('webgl') as WebGLRenderingContext | null);
            if (gl && typeof gl.readPixels === 'function') {
              const bw = gl.drawingBufferWidth || wcv.width;
              const bh = gl.drawingBufferHeight || wcv.height;
              if (bw >= 80 && bh >= 80) {
                const pxBuf = new Uint8Array(4);
                let baseR = -1;
                let baseG = -1;
                let baseB = -1;
                let baseA = -1;
                let variedPixels = 0;
                for (let gy = 1; gy <= 8 && variedPixels < 4; gy += 1) {
                  for (let gx = 1; gx <= 10 && variedPixels < 4; gx += 1) {
                    const sx = Math.floor((bw * gx) / 11);
                    const sy = Math.floor((bh * gy) / 9);
                    gl.readPixels(sx, sy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pxBuf);
                    if (baseR < 0) {
                      baseR = pxBuf[0];
                      baseG = pxBuf[1];
                      baseB = pxBuf[2];
                      baseA = pxBuf[3];
                    } else if (
                      Math.abs(pxBuf[0] - baseR) +
                        Math.abs(pxBuf[1] - baseG) +
                        Math.abs(pxBuf[2] - baseB) +
                        Math.abs(pxBuf[3] - baseA) >
                      18
                    ) {
                      variedPixels += 1;
                    }
                  }
                }
                if (variedPixels < 3) {
                  out.push({
                    code: 'BLANK_CANVAS',
                    messageVi: `[${vp}] Khung mô phỏng 3D WebGL trống trơn không có khối hình 3D nào hiển thị ở mốc ${Math.round(prog * 100)}% — kiểm tra lại tham số layers/parts/buildings truyền vào ThreeViz!`,
                  });
                  break;
                }
              }
            }
          } catch {
            // ignore WebGL readPixels restrictions if any
          }

          const stageHost = wcv.parentElement;
          if (stageHost) {
            const shr = stageHost.getBoundingClientRect();
            const hudBars = Array.from(stageHost.querySelectorAll<HTMLElement>(':scope > div[data-threeviz-el]')).filter(
              (d) => window.getComputedStyle(d).display === 'flex',
            );
            for (const hb of hudBars) {
              const hbr = hb.getBoundingClientRect();
              if (hbr.height >= 12 && hbr.top - shr.top > 30) {
                out.push({
                  code: 'SVG_TEXT_COLLISION',
                  messageVi: `[${vp}] Thanh tiêu đề HUD 3D bị trôi xuống giữa khung (cách đỉnh ${Math.round(hbr.top - shr.top)}px) đè lên mô hình 3D — phải giữ position:absolute;top:0 cho lớp [data-threeviz-el]!`,
                });
                break;
              }
            }
            const pillDivs = Array.from(
              stageHost.querySelectorAll<HTMLElement>('div[data-threeviz-el] > div'),
            ).filter((d) => {
              const dcs = window.getComputedStyle(d);
              return (
                dcs.display !== 'none' &&
                dcs.visibility !== 'hidden' &&
                dcs.position === 'absolute' &&
                (d.textContent || '').trim().length >= 2
              );
            });
            for (let pi = 0; pi < pillDivs.length; pi += 1) {
              const prA = pillDivs[pi].getBoundingClientRect();
              if (prA.left < shr.left - 5 || prA.right > shr.right + 5) {
                out.push({
                  code: 'STAGE_CLIP',
                  messageVi: `[${vp}] Nhãn 3D "${(pillDivs[pi].textContent || '').trim().slice(0, 26)}" bị tràn ra ngoài khung mô phỏng 3D!`,
                });
                break;
              }
              let foundPillOverlap = false;
              for (let pj = pi + 1; pj < pillDivs.length; pj += 1) {
                const prB = pillDivs[pj].getBoundingClientRect();
                const ox = Math.min(prA.right, prB.right) - Math.max(prA.left, prB.left);
                const oy = Math.min(prA.bottom, prB.bottom) - Math.max(prA.top, prB.top);
                if (ox > 4 && oy > 3) {
                  foundPillOverlap = true;
                  out.push({
                    code: 'SVG_TEXT_COLLISION',
                    messageVi: `[${vp}] Hai nhãn 3D "${(pillDivs[pi].textContent || '').trim().slice(0, 20)}" và "${(pillDivs[pj].textContent || '').trim().slice(0, 20)}" đang đè chồng lên nhau!`,
                  });
                  break;
                }
              }
              if (foundPillOverlap) break;
            }
          }
        }

        const canvases = reportedBlankCanvas ? [] : Array.from(document.querySelectorAll('canvas'));
        for (const cv of canvases) {
          if (cv.hasAttribute('data-threeviz-overlay') || cv.hasAttribute('data-threeviz-el')) continue;
          if (getEffOpacity(cv) < 0.35) continue;
          const cr = cv.getBoundingClientRect();
          if (cr.width < 120 || cr.height < 90) continue;
          if (cv.width < 20 || cv.height < 20) {
            out.push({
              code: 'BLANK_CANVAS',
              messageVi: `[${vp}] Khung biểu đồ <canvas> có kích thước vẽ bằng 0 (${cv.width}×${cv.height}) — hãy đặt chiều cao cụ thể cho div chứa (VD: height: 320px)!`,
            });
            break;
          }
          try {
            const ctx2d = cv.getContext('2d');
            if (ctx2d) {
              const sampleW = Math.min(cv.width, 64);
              const sampleH = Math.min(cv.height, 64);
              const stepX = Math.max(1, Math.floor(cv.width / sampleW));
              const stepY = Math.max(1, Math.floor(cv.height / sampleH));
              let nonEmptyPixels = 0;
              const img = ctx2d.getImageData(0, 0, cv.width, cv.height).data;
              for (let y = 0; y < cv.height && nonEmptyPixels < 12; y += stepY) {
                for (let x = 0; x < cv.width && nonEmptyPixels < 12; x += stepX) {
                  const idx = (y * cv.width + x) * 4;
                  if (img[idx + 3] > 20) nonEmptyPixels += 1;
                }
              }
              if (nonEmptyPixels < 8) {
                out.push({
                  code: 'BLANK_CANVAS',
                  messageVi: `[${vp}] Biểu đồ <canvas> bị trắng trơn không có nét vẽ ở mốc ${Math.round(prog * 100)}% — kiểm tra lại tham số dữ liệu EChartsViz/ChartViz!`,
                });
                break;
              }
            }
          } catch {
            // WebGL canvas or tainted context — skip 2d pixel check cleanly
          }
        }

        // 2c-clip. Detect <canvas> or <svg data-vendor-viz> clipped by an overflow:hidden parent card (e.g. fixed height: 275px chopping X-axis labels!)
        const visualTargets = Array.from(
          document.querySelectorAll<Element>('canvas:not([data-threeviz-overlay]), svg[data-vendor-viz], svg.ec-svg'),
        );
        for (const vtEl of visualTargets) {
          if (getEffOpacity(vtEl) < 0.35) continue;
          const vr = vtEl.getBoundingClientRect();
          if (vr.width < 110 || vr.height < 75) continue;
          let anc: Element | null = vtEl.parentElement;
          let clippedPx = 0;
          while (anc && anc !== document.body && anc !== document.documentElement) {
            const acs = window.getComputedStyle(anc);
            const clipsY =
              acs.overflowY === 'hidden' ||
              acs.overflowY === 'clip' ||
              acs.overflow === 'hidden' ||
              acs.overflow === 'clip';
            const clipsX =
              acs.overflowX === 'hidden' ||
              acs.overflowX === 'clip' ||
              acs.overflow === 'hidden' ||
              acs.overflow === 'clip';
            if (clipsY || clipsX) {
              const ar = anc.getBoundingClientRect();
              if (ar.width >= 90 && ar.height >= 60) {
                const overB = clipsY ? vr.bottom - ar.bottom : 0;
                const overT = clipsY ? ar.top - vr.top : 0;
                const overR = clipsX ? vr.right - ar.right : 0;
                const overL = clipsX ? ar.left - vr.left : 0;
                const maxOver = Math.max(overB, overT, overR, overL);
                if (maxOver > 12) {
                  clippedPx = Math.round(maxOver);
                  break;
                }
              }
            }
            anc = anc.parentElement;
          }
          if (clippedPx > 12) {
            out.push({
              code: 'STAGE_CLIP',
              messageVi: `[${vp}] Khung biểu đồ/mô phỏng đang bị thẻ cha (overflow:hidden) cắt khuất mất ~${clippedPx}px (dễ mất trục hoặc nhãn đáy) — hãy bỏ height cố định chèn ép thẻ chứa biểu đồ!`,
            });
            break;
          }
        }

        // 2c-stroke-ctm (ported from DeepTutor layout_check.py L174-223):
        // Sample visible SVG strokes with stroke-dashoffset awareness & strokeWidth/2 * CTM radius
        // to catch: (a) active strokes entering the bottom subtitle/caption band, and
        // (b) thick SVG strokes clipped outside overflow:hidden ancestors.
        {
          const parsePaintAlpha = (paint: string | null | undefined): number => {
            const color = (paint || '').trim().toLowerCase();
            if (!color || color === 'transparent' || color === 'none') return 0;
            const slash = color.match(/\/\s*([\d.]+%?)\s*\)$/);
            const rgba = color.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+%?)\s*\)$/);
            const alpha = slash?.[1] ?? rgba?.[1];
            if (alpha !== undefined) {
              const n = parseFloat(alpha) / (alpha.endsWith('%') ? 100 : 1);
              return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
            }
            return 1;
          };
          const captionBandTopY = window.innerHeight * 0.915;
          const strokeBandHits: Array<[number, number]> = [];
          let strokeClipPoint: [number, number] | null = null;
          const svgShapes = Array.from(
            document.querySelectorAll<SVGGeometryElement>(
              'svg path, svg line, svg polyline, svg polygon, svg circle, svg ellipse',
            ),
          );
          let inspectedShapes = 0;
          for (const g of svgShapes) {
            if (inspectedShapes >= 180) break;
            if (
              g.closest(
                'defs, marker, clipPath, mask, pattern, [data-motionkit-penmark], [data-bg-decor], [data-threeviz-el], [data-tactileviz-el], [aria-hidden="true"]',
              )
            ) {
              continue;
            }
            if (typeof g.getTotalLength !== 'function') continue;
            const op = getEffOpacity(g);
            if (op < 0.2) continue;
            const cs = window.getComputedStyle(g);
            const sw = parseFloat(cs.strokeWidth || '0');
            const hasStroke =
              cs.stroke !== 'none' &&
              sw > 0 &&
              op * (parseFloat(cs.strokeOpacity || '1') || 1) * parsePaintAlpha(cs.stroke) >= 0.2;
            if (!hasStroke) continue;
            const svg = g.ownerSVGElement;
            if (!svg) continue;
            const svgRect = svg.getBoundingClientRect();
            if (svgRect.width < 60 || svgRect.height < 40) continue;
            // Skip tiny decorative icons (<= 48px)
            if (svgRect.width <= 48 && svgRect.height <= 48) continue;
            let L = 0;
            try {
              L = g.getTotalLength();
            } catch {
              continue;
            }
            if (!Number.isFinite(L) || L < 10) continue;
            let visibleLen = L;
            const dash = (cs.strokeDasharray || 'none')
              .split(/[ ,]+/)
              .map(parseFloat)
              .filter((v) => Number.isFinite(v));
            if (dash.length && dash[0] >= L * 0.95) {
              visibleLen = Math.max(0, L - Math.abs(parseFloat(cs.strokeDashoffset || '0') || 0));
            }
            if (visibleLen < 6) continue;
            const ctm = g.getScreenCTM();
            if (!ctm) continue;
            inspectedShapes += 1;

            const halfStroke = sw / 2;
            const nonScaling = cs.vectorEffect === 'non-scaling-stroke';
            const strokeX = halfStroke * (nonScaling ? 1 : Math.hypot(ctm.a, ctm.c));
            const strokeY = halfStroke * (nonScaling ? 1 : Math.hypot(ctm.b, ctm.d));

            // Collect clipping ancestors of this SVG (skip svg itself if it doesn't clip externally, skip body/html)
            const clips: Array<{ rect: DOMRect; clipX: boolean; clipY: boolean }> = [];
            const hasSvgClipPath = Boolean(g.closest('[clip-path]'));
            const svgCs = window.getComputedStyle(svg);
            const svgClipsViewport = hasSvgClipPath || svgCs.overflow !== 'visible';
            if (!hasSvgClipPath) {
              for (let p = svg.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
                const ps = window.getComputedStyle(p);
                const clipX = ps.overflowX === 'hidden' || ps.overflowX === 'clip';
                const clipY = ps.overflowY === 'hidden' || ps.overflowY === 'clip';
                if (clipX || clipY) {
                  const pr = p.getBoundingClientRect();
                  if (pr.width >= 90 && pr.height >= 60) clips.push({ rect: pr, clipX, clipY });
                }
              }
            }

            const steps = Math.min(48, Math.max(8, Math.ceil(visibleLen / 18)));
            let hitBandForShape: [number, number] | null = null;
            for (let si = 0; si <= steps; si += 1) {
              let pt: DOMPoint;
              try {
                const rawPt = g.getPointAtLength((visibleLen * si) / steps);
                const sp = svg.createSVGPoint();
                sp.x = rawPt.x;
                sp.y = rawPt.y;
                pt = sp.matrixTransform(ctm);
              } catch {
                break;
              }
              if (
                svgClipsViewport &&
                (pt.x < svgRect.left - 1 ||
                  pt.x > svgRect.right + 1 ||
                  pt.y < svgRect.top - 1 ||
                  pt.y > svgRect.bottom + 1)
              ) {
                continue;
              }
              if (
                !strokeClipPoint &&
                clips.some(
                  ({ rect, clipX, clipY }) =>
                    (clipX && (pt.x - strokeX < rect.left - 6 || pt.x + strokeX > rect.right + 6)) ||
                    (clipY && (pt.y - strokeY < rect.top - 6 || pt.y + strokeY > rect.bottom + 6)),
                )
              ) {
                strokeClipPoint = [Math.round(pt.x), Math.round(pt.y)];
              }
              if (
                !hitBandForShape &&
                pt.y + strokeY > captionBandTopY &&
                pt.y < window.innerHeight + 2 &&
                pt.x > 0 &&
                pt.x < window.innerWidth
              ) {
                hitBandForShape = [Math.round(pt.x), Math.round(pt.y + strokeY)];
              }
            }
            if (hitBandForShape) strokeBandHits.push(hitBandForShape);
          }
          if (strokeBandHits.length > 0) {
            const maxY = Math.max(...strokeBandHits.map((p) => p[1]));
            const minX = Math.min(...strokeBandHits.map((p) => p[0]));
            const maxX = Math.max(...strokeBandHits.map((p) => p[0]));
            out.push({
              code: 'STROKE_IN_CAPTION_BAND',
              messageVi: `[${vp}] ${strokeBandHits.length} nét vẽ SVG bị tràn xuống vùng phụ đề ở đáy màn hình (x=${minX}–${maxX}, chạm y=${maxY}px > giới hạn ${Math.round(captionBandTopY)}px) — hãy thu gọn chiều cao SVG hoặc gắn data-autofit="1" để chừa trống vùng phụ đề!`,
            });
          }
          if (strokeClipPoint && !out.some((i) => i.code === 'STAGE_CLIP')) {
            out.push({
              code: 'STAGE_CLIP',
              messageVi: `[${vp}] Nét vẽ SVG (tính cả độ dày viền strokeWidth/2) bị cắt xén ngoài khung cha gần tọa độ (${strokeClipPoint[0]}, ${strokeClipPoint[1]}) — hãy gắn data-autofit="1" hoặc thêm padding cho viewBox!`,
            });
          }
        }
      }

      // 2d. Severe Layout Imbalance: giant empty boxed panel OR hollow space-between card at 16:9
      if (checkComplete && vp === '16:9' && !document.body.hasAttribute('data-dsl-skin')) {
        const panels = Array.from(
          document.querySelectorAll(
            '.h5-body > div, .h5-split > div, .h5-grid-2 > div, .h5-right-stack > div, .h5-card, .h5-body div[class*="box"], .h5-body div[class*="panel"], .h5-body div[class*="visual"]',
          ),
        );
        for (const panel of panels) {
          if (getEffOpacity(panel) < 0.5) continue;
          if (panel.querySelector('svg, canvas, table')) continue;
          const cs = window.getComputedStyle(panel);
          const hasVisibleBg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
          const hasVisibleBorder =
            (parseFloat(cs.borderTopWidth) || 0) >= 1 &&
            cs.borderTopStyle !== 'none' &&
            cs.borderTopColor !== 'rgba(0, 0, 0, 0)';
          if (!hasVisibleBg && !hasVisibleBorder) continue;
          const pr = panel.getBoundingClientRect();
          if (pr.height < 195 || pr.width < 200) continue;
          const children = Array.from(panel.querySelectorAll('*')).filter((el) => {
            if (el.children.length > 0) return false;
            const txt = (el.textContent || '').trim();
            if (!txt) return false;
            return getEffOpacity(el) >= 0.4;
          });
          if (children.length === 0) continue;
          let minTop = Infinity;
          let maxBot = -Infinity;
          let sumLeafH = 0;
          for (const ch of children) {
            const cr = ch.getBoundingClientRect();
            if (cr.height < 4) continue;
            if (cr.top < minTop) minTop = cr.top;
            if (cr.bottom > maxBot) maxBot = cr.bottom;
            sumLeafH += cr.height;
          }
          if (Number.isFinite(minTop) && Number.isFinite(maxBot)) {
            const contentH = Math.max(0, maxBot - minTop);
            const deadSpace = pr.height - contentH;
            const hollowSpace = pr.height - sumLeafH;
            const isTopHeavyVoid = pr.height >= 240 && contentH / pr.height < 0.30 && deadSpace >= 170;
            const isStretchedHollow =
              children.length <= 5 && sumLeafH / pr.height < 0.27 && hollowSpace >= 145;
            if (isTopHeavyVoid || isStretchedHollow) {
              out.push({
                code: 'LAYOUT_IMBALANCE',
                messageVi: `[${vp}] Phát hiện hộp thẻ trống bất cân xứng (cao ${Math.round(pr.height)}px nhưng nội dung chỉ chiếm ${Math.round((Math.min(contentH, sumLeafH) / pr.height) * 100)}%, khoảng trống chết ~${Math.round(Math.max(deadSpace, hollowSpace))}px) — hãy đặt height: auto, bỏ justify-content: space-between gây khoảng hở đen giữa thẻ!`,
              });
              break;
            }
          }
        }
      }

      // 2d-glued. Detect zero-gap / glued sibling bordered cards (< 5px separation) inside simulation or layout containers
      // (e.g. two ERD table boxes KHOA & SINH_VIEN touching border-to-border with 0px gap!)
      if (checkComplete) {
        const cardParents = Array.from(
          document.querySelectorAll('.h5-sim-pane, .h5-body, .h5-split, .h5-grid-2, .h5-grid-3, .h5-stage > div'),
        );
        let foundGlued = false;
        for (const parent of cardParents) {
          if (foundGlued) break;
          if (getEffOpacity(parent) < 0.5) continue;
          const kids = Array.from(parent.children).filter((ch) => {
            if (ch.closest('svg, defs, script, style')) return false;
            if (getEffOpacity(ch) < 0.5) return false;
            const cs = window.getComputedStyle(ch);
            if (cs.position === 'absolute' || cs.position === 'fixed') return false;
            const rad = parseFloat(cs.borderTopLeftRadius) || 0;
            const bw =
              (parseFloat(cs.borderTopWidth) || 0) +
              (parseFloat(cs.borderBottomWidth) || 0) +
              (parseFloat(cs.borderLeftWidth) || 0) +
              (parseFloat(cs.borderRightWidth) || 0);
            const hasBg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
            // Distinct cards have rounded corners (radius >= 4px) + visible border or fill (excludes flush internal table rows with radius=0)
            if (rad < 4 || (bw < 2 && !hasBg)) return false;
            const r = ch.getBoundingClientRect();
            return r.width >= 95 && r.height >= 58;
          });
          for (let a = 0; a < kids.length && !foundGlued; a += 1) {
            const ra = kids[a].getBoundingClientRect();
            for (let b = a + 1; b < kids.length && !foundGlued; b += 1) {
              const rb = kids[b].getBoundingClientRect();
              const overlapX = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
              const overlapY = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
              const vGap = Math.max(rb.top - ra.bottom, ra.top - rb.bottom);
              const hGap = Math.max(rb.left - ra.right, ra.left - rb.right);
              const gluedVertically = overlapX > 48 && vGap >= -2 && vGap < 5;
              const gluedHorizontally = overlapY > 48 && hGap >= -2 && hGap < 5;
              if (gluedVertically || gluedHorizontally) {
                foundGlued = true;
                out.push({
                  code: 'GLUED_SIBLING_CARDS',
                  messageVi: `[${vp}] Phát hiện 2 bảng/thẻ nội dung dính sát mép nhau (khoảng cách chỉ ${Math.max(0, Math.round(gluedVertically ? vGap : hGap))}px, không có khoảng thở) — hãy đặt \`gap: 18px\` trên khung chứa hoặc dùng \`FlowLayout.erdDiagram("#sim", { tables, relations })\`!`,
                });
              }
            }
          }
        }
      }

      // 2e. HTML position:absolute text/stamp, watermark number, OR modal/overlay container colliding on top of visible/dimmed background HTML text!
      //     (catches stacked absolute X-ray text layers, rotated stamps, watermark "01".."04" colliding behind titles, AND translucent alert overlays covering card prose!)
      if (checkComplete && !document.body.hasAttribute('data-dsl-skin')) {
        const findAbsOverlayAncestor = (el: Element): Element | null => {
          let cur: Element | null = el;
          while (cur && cur.nodeType === 1 && cur !== document.body && cur !== stage) {
            const p = window.getComputedStyle(cur).position;
            if (p === 'absolute' || p === 'fixed') return cur;
            cur = cur.parentElement;
          }
          return null;
        };

        const htmlTextEls = Array.from(document.querySelectorAll('div, p, span, h1, h2, h3, h4, li, blockquote, pre'))
          .filter((el) => {
            if (el.closest('svg, defs, script, style')) return false;
            const effOp = getEffOpacity(el);
            const cs = window.getComputedStyle(el);
            const fontSize = parseFloat(cs.fontSize) || 12;
            // Only leaf-ish text containers
            let directText = '';
            for (let k = 0; k < el.childNodes.length; k += 1) {
              if (el.childNodes[k].nodeType === 3) directText += el.childNodes[k].textContent || '';
            }
            const trimmed = directText.trim();
            const isLargeAbsWatermark =
              trimmed.length >= 1 &&
              trimmed.length <= 4 &&
              fontSize >= 18 &&
              effOp >= 0.05 &&
              Boolean(findAbsOverlayAncestor(el));
            if (!isLargeAbsWatermark && (effOp < 0.12 || trimmed.length < 4)) return false;
            const r = el.getBoundingClientRect();
            return r.width >= 14 && r.height >= 10;
          })
          .map((el) => {
            const cs = window.getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            // Previously read rows of a scrolling transcript no longer paint above
            // its scrollport. Keep checking the visible part and the leading edge.
            let top = rect.top;
            for (let ancestor = el.parentElement; ancestor && ancestor !== stage; ancestor = ancestor.parentElement) {
              if (ancestor.scrollTop > 0 && /^(auto|scroll)$/.test(getComputedStyle(ancestor).overflowY)) {
                top = Math.max(top, ancestor.getBoundingClientRect().top);
              }
            }
            return {
              el,
              effOp: getEffOpacity(el),
              fontSize: parseFloat(cs.fontSize) || 12,
              absRoot: findAbsOverlayAncestor(el),
              txt: (el.textContent || '').trim(),
              rect: new DOMRect(rect.left, top, rect.width, Math.max(0, rect.bottom-top)),
            };
          }).filter(item=>item.rect.height > 0);

        let htmlAbsOverlapCount = 0;
        for (let i = 0; i < htmlTextEls.length && htmlAbsOverlapCount < 2; i += 1) {
          const a = htmlTextEls[i];
          if (!a.absRoot) continue;
          const isWatermark = a.txt.length <= 4 && a.fontSize >= 18;
          if (!isWatermark && a.effOp < 0.45) continue;
          const cp = window.getComputedStyle(a.el).clipPath;
          if (cp && cp !== 'none') continue;
          for (let j = 0; j < htmlTextEls.length && htmlAbsOverlapCount < 2; j += 1) {
            if (i === j) continue;
            const b = htmlTextEls[j];
            if (a.absRoot === b.absRoot) continue;
            if (a.el.contains(b.el) || b.el.contains(a.el) || a.absRoot.contains(b.el)) continue;
            if (isWatermark && b.effOp < 0.5) continue;
            const ox = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
            const oy = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
            const minOx = isWatermark ? 8 : 18;
            const minOy = isWatermark ? 8 : 10;
            if (ox > minOx && oy > minOy) {
              htmlAbsOverlapCount += 1;
              out.push({
                code: 'SVG_TEXT_COLLISION',
                messageVi: isWatermark
                  ? `[${vp}] Số nền trang trí "${a.txt}" (position:absolute) đang đè chồng ngay sau dòng chữ "${b.txt.slice(0, 24)}" — hãy đặt số thứ tự nằm riêng trong flexbox hoặc bỏ số nền chồng chữ!`
                  : `[${vp}] Hộp phủ/cảnh báo position:absolute "${a.txt.slice(0, 24)}" đang đè che lên đoạn chữ phía sau "${b.txt.slice(0, 24)}" — hãy xếp tách rõ thành 2 khối riêng bằng Flex/Grid thay vì phủ overlay đè lên chữ!`,
              });
              break;
            }
          }
        }

        // 2e-2. CSS ::after / ::before position:absolute fake arrow glyphs colliding with neighboring pills/boxes (e.g. Beat 10 `.state-node::after { content: '➔'; right: -10px; }`)
        let pseudoArrowCollisionCount = 0;
        const arrowGlyphRe = /[→➔➜⇒▶↓←▸►]/;
        const containerNodes = Array.from(document.querySelectorAll('div, li, span, section')).filter(
          (el) => !el.closest('svg, defs, script, style') && getEffOpacity(el) >= 0.45,
        );
        for (const el of containerNodes) {
          if (pseudoArrowCollisionCount >= 1) break;
          for (const pseudo of ['::after', '::before'] as const) {
            if (pseudoArrowCollisionCount >= 1) break;
            const pcs = window.getComputedStyle(el, pseudo);
            if (pcs.position !== 'absolute') continue;
            const rawContent = (pcs.content || '').replace(/^["']|["']$/g, '');
            if (!arrowGlyphRe.test(rawContent)) continue;
            const er = el.getBoundingClientRect();
            if (er.width < 12 || er.height < 12) continue;
            const fs = parseFloat(pcs.fontSize) || 12;
            const pw = Math.max(10, fs * 0.9);
            const ph = Math.max(10, fs * 1.1);
            const rightPx = parseFloat(pcs.right);
            const leftPx = parseFloat(pcs.left);
            const topPx = parseFloat(pcs.top);
            const bottomPx = parseFloat(pcs.bottom);
            const px = Number.isFinite(leftPx) && pcs.left !== 'auto'
              ? er.left + leftPx
              : Number.isFinite(rightPx) && pcs.right !== 'auto'
                ? er.right - rightPx - pw
                : er.right;
            const py = Number.isFinite(topPx) && pcs.top !== 'auto'
              ? er.top + topPx
              : Number.isFinite(bottomPx) && pcs.bottom !== 'auto'
                ? er.bottom - bottomPx - ph
                : er.top + (er.height - ph) * 0.5;
            const pRect = { left: px, right: px + pw, top: py, bottom: py + ph };
            // Check collision with any visible HTML pill/text in the parent flow (own children OR sibling nodes)
            const flowParent = el.parentElement;
            if (!flowParent) continue;
            const targets = Array.from(flowParent.querySelectorAll('span, div, p, code')).filter((t) => {
              if (t === el || t === flowParent || getEffOpacity(t) < 0.45) return false;
              const txt = (t.textContent || '').trim();
              if (txt.length < 2) return false;
              // Leaf-ish text/pill only
              return t.children.length === 0 || window.getComputedStyle(t).borderWidth !== '0px';
            });
            for (const t of targets) {
              const tr = t.getBoundingClientRect();
              if (tr.width < 10 || tr.height < 10) continue;
              const ox = Math.min(pRect.right, tr.right) - Math.max(pRect.left, tr.left);
              const oy = Math.min(pRect.bottom, tr.bottom) - Math.max(pRect.top, tr.top);
              if (ox > 2 && oy > 2) {
                pseudoArrowCollisionCount += 1;
                out.push({
                  code: 'SVG_CONNECTOR_COLLISION',
                  messageVi: `[${vp}] Mũi tên giả CSS ${pseudo} ("${rawContent.slice(0, 6)}") ở position:absolute đang đè/khuất vào hộp "${(t.textContent || '').trim().slice(0, 24)}" — hãy đặt mũi tên → là một thẻ flex độc lập (flex: 0 0 auto) giữa các bước thay vì ::after position:absolute!`,
                });
                break;
              }
            }
          }
        }

        // 2f. HTML text clipped outside overflow:hidden card/viewport OR visually occluded by an unrelated opaque sibling block (e.g. CSS bar covering "-19 điểm %"!)
        const isOpaqueCover = (el: Element): boolean => {
          if (getEffOpacity(el) < 0.45) return false;
          const cs = window.getComputedStyle(el);
          if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
          const bg = cs.backgroundColor || '';
          if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') return false;
          const m = bg.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
          if (m && parseFloat(m[1]) < 0.5) return false;
          return true;
        };

        let htmlClipOrOccCount = 0;
        for (const item of htmlTextEls) {
          if (htmlClipOrOccCount >= 2) break;
          if (item.effOp < 0.5 || item.txt.length < 3) continue;
          const r = item.rect;
          if (r.width < 18 || r.height < 10) continue;

          // Skip text scrolled completely outside a scrollable viewport FIRST (e.g. long code inside
          // AlgoViz.codeStepper [data-av-code], <pre>, <code>, or [data-python-lab]), BEFORE checking
          // outer overflow:hidden wrappers so scrollable code lines never false-positive as clipped!
          const isOutsideScrollViewport = (el: Element, rect: DOMRect): boolean => {
            let cur = el.parentElement;
            while (cur && cur !== stage && cur !== document.body) {
              const ccs = window.getComputedStyle(cur);
              const scY = ccs.overflowY === 'auto' || ccs.overflowY === 'scroll';
              const scX = ccs.overflowX === 'auto' || ccs.overflowX === 'scroll';
              if (scY || scX) {
                const cr = cur.getBoundingClientRect();
                if (scY && (rect.bottom <= cr.top + 3 || rect.top >= cr.bottom - 3)) return true;
                if (scX && (rect.right <= cr.left + 3 || rect.left >= cr.right - 3)) return true;
              }
              cur = cur.parentElement;
            }
            return false;
          };
          if (isOutsideScrollViewport(item.el, r)) continue;

          // Check viewport edge clip or overflow:hidden ancestor clip (BOTH horizontal AND vertical!)
          // Respect scrollable ancestors: once an element is inside an explicit overflow:auto/scroll container
          // on an axis, outer overflow:hidden rounded cards along that axis are NOT clipping it unintentionally.
          let clippedByAnc = r.left < 1 || r.right > window.innerWidth - 1;
          if (!clippedByAnc) {
            let anc: Element | null = item.el.parentElement;
            let scrollProtectedX = false;
            let scrollProtectedY = false;
            while (anc && anc !== document.body) {
              const acs = window.getComputedStyle(anc);
              const ar = anc.getBoundingClientRect();
              if (acs.overflowX === 'auto' || acs.overflowX === 'scroll') scrollProtectedX = true;
              if (acs.overflowY === 'auto' || acs.overflowY === 'scroll') scrollProtectedY = true;
              const clipsX =
                !scrollProtectedX &&
                (acs.overflowX === 'hidden' ||
                  acs.overflowX === 'clip' ||
                  acs.overflow === 'hidden' ||
                  acs.overflow === 'clip');
              const clipsY =
                !scrollProtectedY &&
                (acs.overflowY === 'hidden' ||
                  acs.overflowY === 'clip' ||
                  acs.overflow === 'hidden' ||
                  acs.overflow === 'clip');
              if (clipsX && ar.width >= 60 && (r.right > ar.right + 5 || r.left < ar.left - 5)) {
                clippedByAnc = true;
                break;
              }
              if (clipsY && ar.height >= 40 && (r.bottom > ar.bottom + 5 || r.top < ar.top - 5)) {
                clippedByAnc = true;
                break;
              }
              anc = anc.parentElement;
            }
          }
          if (clippedByAnc) {
            htmlClipOrOccCount += 1;
            out.push({
              code: 'SVG_TEXT_OVERFLOW',
              messageVi: `[${vp}] Nhãn chữ "${item.txt.slice(0, 26)}" bị cắt tràn ra ngoài mép khung thẻ/màn hình — hãy điều chỉnh vị trí vào bên trong khung hoặc dùng EChartsViz/ChartViz!`,
            });
            continue;
          }

          // Check visual occlusion by an unrelated opaque sibling (e.g. a colored bar painting on top of a badge!)
          const midY = r.top + r.height * 0.5;
          const insetX = Math.min(8, r.width * 0.22);
          const probeXs = [r.left + insetX, r.left + r.width * 0.5, r.right - insetX];
          let occludedBy: Element | null = null;
          for (const px of probeXs) {
            if (px < 1 || px >= window.innerWidth - 1 || midY < 1 || midY >= window.innerHeight - 1) continue;
            const stack = document.elementsFromPoint(px, midY);
            for (const topEl of stack) {
              if (topEl === item.el || item.el.contains(topEl)) break;
              if (topEl.contains(item.el)) continue;
              if (topEl.tagName.toLowerCase() === 'svg') {
                const svgBg = window.getComputedStyle(topEl).backgroundColor || '';
                const bgM = svgBg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
                const hasOpaqueSvgBg = Boolean(bgM && (bgM[4] === undefined || parseFloat(bgM[4]) >= 0.7));
                if (!hasOpaqueSvgBg) continue;
              }
              if (isOpaqueCover(topEl)) {
                occludedBy = topEl;
                break;
              }
            }
            if (occludedBy) break;
          }
          if (occludedBy) {
            htmlClipOrOccCount += 1;
            out.push({
              code: 'SVG_TEXT_COLLISION',
              messageVi: `[${vp}] Nhãn chữ "${item.txt.slice(0, 26)}" đang bị một khối đồ họa/cột biểu đồ khác che khuất mất chữ — cấm đặt nhãn position:absolute đè lên cột CSS, hãy dùng EChartsViz/ChartViz hoặc xếp tách rõ bằng Flex/Grid!`,
            });
          }
        }

        // 2f. Opaque Box Covering External Text (ported from DeepTutor layout_check.py L135-152,
        // enhanced with real Chromium elementsFromPoint() paint-order verification for zero false positives!)
        {
          const isOpaqueBg = (bg: string): boolean => {
            const m = (bg || '').match(/rgba?\(([^)]+)\)/i);
            if (!m) return false;
            const parts = m[1]
              .replace(/\//g, ',')
              .split(/[,\s]+/)
              .map((v) => parseFloat(v))
              .filter((v) => Number.isFinite(v));
            if (parts.length < 3) return false;
            return parts.length < 4 || parts[3] > 0.65;
          };
          const stageArea = Math.max(1, stageRect.width * stageRect.height);
          const textBoxes: Array<{ el: Element; txt: string; rect: DOMRect }> = [];
          const tw = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
          for (let tn = tw.nextNode(); tn; tn = tw.nextNode()) {
            const rawTxt = (tn.textContent || '').replace(/\s+/g, ' ').trim();
            const pel = tn.parentElement;
            if (!rawTxt || rawTxt.length < 2 || !pel) continue;
            if (pel.closest('svg, script, style, .katex-mathml, [aria-hidden="true"], [data-threeviz-el], [data-tactileviz-el]')) continue;
            if (getEffOpacity(pel) < 0.35) continue;
            const range = document.createRange();
            range.selectNodeContents(tn);
            const rects = range.getClientRects();
            for (let ri = 0; ri < rects.length; ri += 1) {
              const r = rects[ri];
              if (r.width >= 4 && r.height >= 4) {
                let scrolledOut = false;
                let cur = pel.parentElement;
                while (cur && cur !== stage && cur !== document.body) {
                  const ccs = window.getComputedStyle(cur);
                  const scY = ccs.overflowY === 'auto' || ccs.overflowY === 'scroll';
                  const scX = ccs.overflowX === 'auto' || ccs.overflowX === 'scroll';
                  if (scY || scX) {
                    const cr = cur.getBoundingClientRect();
                    if (scY && (r.bottom <= cr.top + 3 || r.top >= cr.bottom - 3)) { scrolledOut = true; break; }
                    if (scX && (r.right <= cr.left + 3 || r.left >= cr.right - 3)) { scrolledOut = true; break; }
                  }
                  cur = cur.parentElement;
                }
                if (!scrolledOut) {
                  textBoxes.push({ el: pel, txt: rawTxt.slice(0, 36), rect: r });
                }
              }
            }
          }
          let opaqueCoverCount = 0;
          const candidateBoxes = Array.from(stage.querySelectorAll<HTMLElement>('div, section, aside'));
          for (const box of candidateBoxes) {
            if (opaqueCoverCount >= 2) break;
            if (box === stage || box.closest('[data-threeviz-el], [data-tactileviz-el], [data-motionkit-penmark], [aria-hidden="true"]')) continue;
            if (getEffOpacity(box) < 0.35) continue;
            const bcs = window.getComputedStyle(box);
            if (!isOpaqueBg(bcs.backgroundColor)) continue;
            const br = box.getBoundingClientRect();
            if (br.width < 40 || br.height < 20) continue;
            if (br.width * br.height > stageArea * 0.85) continue;
            const boxLabel = (box.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
            for (const tb of textBoxes) {
              if (box.contains(tb.el) || tb.el.contains(box)) continue;
              const ox0 = Math.max(br.left, tb.rect.left);
              const oy0 = Math.max(br.top, tb.rect.top);
              const ox1 = Math.min(br.right, tb.rect.right);
              const oy1 = Math.min(br.bottom, tb.rect.bottom);
              if (ox1 - ox0 <= 6 || oy1 - oy0 <= 6) continue;
              // Verify actual browser stacking/paint order so boxes BEHIND text never trigger false positives!
              const cx = (ox0 + ox1) / 2;
              const cy = (oy0 + oy1) / 2;
              let boxIsInFront = false;
              if (bcs.pointerEvents === 'none') {
                const bz = parseInt(bcs.zIndex, 10) || 0;
                const tz = parseInt(window.getComputedStyle(tb.el).zIndex, 10) || 0;
                const followsDom = Boolean(tb.el.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING);
                boxIsInFront = bz > tz || (bz === tz && followsDom);
              } else {
                const stack = document.elementsFromPoint(cx, cy);
                const boxIdx = stack.findIndex((el) => el === box || box.contains(el));
                const txtIdx = stack.findIndex((el) => el === tb.el || tb.el.contains(el));
                boxIsInFront = boxIdx !== -1 && (txtIdx === -1 || boxIdx < txtIdx);
              }
              if (boxIsInFront) {
                opaqueCoverCount += 1;
                out.push({
                  code: 'OPAQUE_BOX_COVERING_TEXT',
                  messageVi: `[${vp}] Hộp nền đặc "${boxLabel || 'card'}" (${Math.round(br.left)}–${Math.round(br.right)}, y=${Math.round(br.top)}–${Math.round(br.bottom)}) đang đè che khuất dòng chữ "${tb.txt}" bên ngoài — hãy tách vị trí bằng Flex/Grid thay vì xếp chồng tuyệt đối!`,
                });
                break;
              }
            }
          }
        }
      }

      // 3. Stage / Viewport clipping & off-screen shift at 16:9 or 9:16 (only at end of scene when everything is visible)
      if (checkComplete && stageRect.height > 100) {
        const offScreenShift =
          stageRect.left > 90 ||
          (vp === '16:9' && stageRect.top > 75);
        if (offScreenShift) {
          out.push({
            code: 'STAGE_CLIP',
            messageVi: `[${vp}] Khung .h5-stage bị đẩy lệch ra khỏi màn hình (left=${Math.round(stageRect.left)}px, top=${Math.round(stageRect.top)}px) — cấm đặt position:absolute/top:50%/left:50% lên .h5-stage!`,
          });
        }
        const overflowThreshold = vp === '9:16' ? 42 : 28;
        const scrollOver = stage.scrollHeight - stage.clientHeight;
        if (scrollOver > overflowThreshold) {
          out.push({
            code: 'STAGE_CLIP',
            messageVi: `[${vp}] Nội dung slide bị tràn dọc khỏi khung hình ~${Math.round(scrollOver)}px (dễ bị cắt chữ ở đáy) — hãy thu gọn padding/chiều cao để vừa khít khung!`,
          });
        }
        // 3b. Horizontal table / panel clipping inside overflow:hidden containers (catches clipped SQL columns like THOIGIA...!)
        const clipBoxes = Array.from(document.querySelectorAll('.mk-tbl-wrap, table, .mk-code-win'));
        for (const box of clipBoxes) {
          if (getEffOpacity(box) < 0.45) continue;
          const br = box.getBoundingClientRect();
          if (br.width < 110 || br.height < 30) continue;
          const bcs = window.getComputedStyle(box);
          const clipsHoriz =
            bcs.overflowX === 'hidden' ||
            bcs.overflowX === 'clip' ||
            bcs.overflow === 'hidden' ||
            bcs.overflow === 'clip';
          if (clipsHoriz && box.scrollWidth > box.clientWidth + 8) {
            out.push({
              code: 'STAGE_CLIP',
              messageVi: `[${vp}] Bảng/khung code bị cắt tràn ngang ~${Math.round(box.scrollWidth - box.clientWidth)}px bên trong khung overflow:hidden — hãy cân đối chiều rộng cột hoặc rút gọn tên cột để hiển thị trọn vẹn!`,
            });
            break;
          }
          if (box.tagName.toLowerCase() === 'table' && box.parentElement) {
            const pr = box.parentElement.getBoundingClientRect();
            const pcs = window.getComputedStyle(box.parentElement);
            const parentClips =
              pcs.overflowX === 'hidden' ||
              pcs.overflowX === 'clip' ||
              pcs.overflow === 'hidden' ||
              pcs.overflow === 'clip';
            if (parentClips && br.right > pr.right + 8) {
              out.push({
                code: 'STAGE_CLIP',
                messageVi: `[${vp}] Bảng dữ liệu <table> tràn vượt mép phải khung chứa ~${Math.round(br.right - pr.right)}px — hãy nới rộng cột chứa bảng hoặc bật table-layout: fixed + wrap gọn!`,
              });
              break;
            }
          }
        }
        // 3c. Vendor placeholder leak, invalid SVG color, and sim-pane vs notes-pane overlap gates
        const vendorRoots = Array.from(document.querySelectorAll('[data-vendor-viz]'));
        for (const vr of vendorRoots) {
          if (getEffOpacity(vr) < 0.35) continue;
          const vText = (vr.textContent || '').replace(/\s+/g, ' ').trim();
          const hasBalancePlaceholder = /\bBên trái\b/i.test(vText) && /\bBên phải\b/i.test(vText);
          const hasArenaPlaceholder = /\bTrạng thái A\b/i.test(vText) && /\bTrạng thái B\b/i.test(vText);
          const hasFlowPlaceholder = /\bChủ thể phát hành\b/i.test(vText) && /\bTrung gian lưu thông\b/i.test(vText);
          if (hasBalancePlaceholder || hasArenaPlaceholder || hasFlowPlaceholder) {
            out.push({
              code: 'BLANK_CANVAS',
              messageVi: `[${vp}] Mô phỏng MetaphorViz đang hiển thị chữ mặc định rỗng ("${vText.slice(0, 48)}") do truyền config rỗng \`{}\` hoặc viết nhầm polyfill giả \`window.MetaphorViz || {...}\` — BẮT BUỘC gọi trực tiếp MetaphorViz thật kèm đầy đủ dữ liệu bài học!`,
            });
            break;
          }
        }
        // Catch silent FinanceViz.tAccountLedger retail demo leak ("TK 112" + "TK 511" + "TK 156") when author script did NOT pass TK 511/TK 156!
        const allUserScriptTxt = Array.from(document.querySelectorAll('script:not([src])'))
          .map((s) => s.textContent || '')
          .join('\n');
        const allSvgText = Array.from(document.querySelectorAll('svg'))
          .map((s) => s.textContent || '')
          .join(' ');
        if (
          /\bTK\s*112\b/.test(allSvgText) &&
          /\bTK\s*511\b/.test(allSvgText) &&
          /\bTK\s*156\b/.test(allSvgText) &&
          !/\bTK\s*511\b/.test(allUserScriptTxt)
        ) {
          out.push({
            code: 'BLANK_CANVAS',
            messageVi: `[${vp}] FinanceViz.tAccountLedger bị rơi về dữ liệu mẫu bán hàng mặc định (TK 112 / TK 511 / TK 156 - Thông tư 200) do truyền sai tên tham số (thiếu mảng \`accounts: [{ code, name, debits, credits }]\`) — hãy truyền đúng schema \`accounts\` hoặc dùng MetaphorViz.splitArena / balanceScale!`,
          });
        }

        // Catch invalid SVG stroke/fill color strings (e.g. stroke="slate" silently turning node boxes & arrows invisible!)
        const svgColorEls = Array.from(document.querySelectorAll('svg rect[stroke], svg path[stroke], svg line[stroke], svg polygon[stroke]'));
        for (const el of svgColorEls) {
          if (el.closest('defs, marker')) continue;
          const rawStroke = (el.getAttribute('stroke') || '').trim();
          if (!rawStroke || /^(?:none|transparent|currentcolor|inherit|url\()/i.test(rawStroke)) continue;
          const compStroke = (window.getComputedStyle(el).stroke || '').trim().toLowerCase();
          if (compStroke === 'none') {
            out.push({
              code: 'BLANK_CANVAS',
              messageVi: `[${vp}] Thuộc tính SVG stroke="${rawStroke}" không phải màu hợp lệ khiến viền hộp/mũi tên bị tàng hình — hãy dùng mã màu #hex hoặc tên màu chuẩn (blue, emerald, amber, red, purple, slate)!`,
            });
            break;
          }
        }

        // Catch .h5-sim-pane / .dsl-visual-pane content overflowing onto .h5-notes-pane, .dsl-side-pane, or .h5-header!
        const simPaneEl = document.querySelector('.h5-sim-pane, .dsl-visual-pane');
        const protectedPanes = Array.from(document.querySelectorAll('.h5-notes-pane, .dsl-side-pane, .h5-header')).filter(
          (el) => getEffOpacity(el) >= 0.45,
        );
        if (simPaneEl && protectedPanes.length > 0 && getEffOpacity(simPaneEl) >= 0.45) {
          const simTargets = Array.from(simPaneEl.querySelectorAll('[data-vendor-viz], .mv-split-arena, svg')).filter(
            (el) => getEffOpacity(el) >= 0.45 && el.getBoundingClientRect().height >= 40,
          );
          let paneOverlapFound = false;
          for (const st of simTargets) {
            if (paneOverlapFound) break;
            const sr = st.getBoundingClientRect();
            for (const notesEl of protectedPanes) {
              const notesR = notesEl.getBoundingClientRect();
              const ox = Math.min(sr.right, notesR.right) - Math.max(sr.left, notesR.left);
              const oy = Math.min(sr.bottom, notesR.bottom) - Math.max(sr.top, notesR.top);
              if (ox > 24 && oy > 8) {
                paneOverlapFound = true;
                out.push({
                  code: 'SVG_TEXT_COLLISION',
                  messageVi: `[${vp}] Khung mô phỏng/bản đồ đang tràn vượt khung chứa đè lên tiêu đề hoặc cột thẻ ghi chú ~${Math.round(oy)}px — cấm đặt height cố định nhỏ hơn chiều cao thực của SVG ở chế độ 9:16, hãy để height: auto!`,
                });
                break;
              }
            }
          }
        }
      }

      // 4. Portrait 9:16 Dual-Orientation Readability Gate (catches ultra-wide 880x200 flat SVGs, collapsed 18px SVGs, shrunken stage scales & microscopic phone text!)
      if (checkComplete && vp === '9:16') {
        // 4a-collapsed: Catch ANY non-icon diagram <svg viewBox> collapsed vertically (e.g. flex: 1 1 0% crushing SVG to 18px!)
        for (const svg of Array.from(document.querySelectorAll('svg[viewBox]'))) {
          if (svg.closest('defs, marker')) continue;
          if (getEffOpacity(svg) < 0.35) continue;
          const attrW = parseFloat(svg.getAttribute('width') || '');
          const attrH = parseFloat(svg.getAttribute('height') || '');
          if (Number.isFinite(attrW) && attrW > 0 && attrW <= 76 && Number.isFinite(attrH) && attrH > 0 && attrH <= 76) continue;
          const sr = svg.getBoundingClientRect();
          if (sr.width < 160) continue;
          const vbParts = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
          if (vbParts.length === 4 && vbParts[2] > 0 && vbParts[3] > 0) {
            const expectedH = (sr.width * vbParts[3]) / vbParts[2];
            // Only flag truly collapsed diagram SVGs (never falsely reject sleek horizontal divider/accent SVGs whose viewBox itself is thin!)
            if (expectedH >= 100 && sr.height < Math.max(52, expectedH * 0.42)) {
              out.push({
                code: 'PORTRAIT_READABILITY',
                messageVi: `[9:16] Sơ đồ <svg> bị ép dẹt chỉ còn cao ${Math.round(sr.height)}px (rộng ${Math.round(sr.width)}px) — cấm đặt flex: 1; min-height: 0 lên <svg> trong hộp height: auto, hãy dùng width: 100%; height: auto; aspect-ratio; flex: 0 0 auto!`,
              });
              break;
            }
          }
        }

        const dslSkin = document.body?.getAttribute('data-dsl-skin') || document.documentElement.getAttribute('data-dsl-skin') || '';
        const isCompiledTemplate = Boolean(dslSkin && dslSkin !== 'creative-h5');
        if (!isCompiledTemplate) {
          // 4b. Check for wide SVGs whose scaled text drops below phone-readable threshold (< 11px on 540x960)
          for (const svg of Array.from(document.querySelectorAll('svg[viewBox]'))) {
            if (svg.hasAttribute('data-vendor-viz')) continue;
            const sr = svg.getBoundingClientRect();
            if (sr.width < 180 || sr.height < 40) continue;
            const vbParts = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
            if (vbParts.length !== 4 || !(vbParts[2] > 0 && vbParts[3] > 0)) continue;
            const vbW = vbParts[2];
            const vbH = vbParts[3];
            if (vbW / vbH < 1.9) continue;
            const scaleX = sr.width / vbW;
            const tinyLabels: Array<{ txt: string; px: number }> = [];
            for (const t of Array.from(svg.querySelectorAll('text'))) {
              const txt = (t.textContent || '').trim();
              if (txt.length < 4 || getEffOpacity(t) < 0.35) continue;
              const rawFs = parseFloat(window.getComputedStyle(t).fontSize || '0');
              if (!Number.isFinite(rawFs) || rawFs <= 0) continue;
              const ctm = t.getScreenCTM();
              const renderedPx = rawFs * (ctm ? Math.hypot(ctm.c, ctm.d) : scaleX);
              if (renderedPx < 11) {
                tinyLabels.push({ txt: txt.slice(0, 26), px: renderedPx });
              }
            }
            if (tinyLabels.length >= 4) {
              const minPx = Math.min(...tinyLabels.map((l) => l.px));
              const sample = tinyLabels.slice(0, 2).map((l) => `"${l.txt}"`).join(', ');
              out.push({
                code: 'PORTRAIT_READABILITY',
                messageVi: `[9:16] Sơ đồ SVG quá ngang (${Math.round(vbW)}×${Math.round(vbH)}) làm ${tinyLabels.length} nhãn chữ co nhỏ còn ~${minPx.toFixed(1)}px không đọc được trên điện thoại (VD: ${sample}) — HÃY tách các bước/cột/ghi chú sang HTML Grid/Flex (tự xếp dọc 1 cột trên 9:16) hoặc thu gọn viewBox SVG (tỉ lệ rộng/cao <= 1.85, cỡ chữ SVG >= 13px)!`,
              });
              break;
            }
          }

          // 4c. Check for overly tall or un-reflowed stages shrunk by fitStage (effective CSS scale < 0.78 OR width < 68% viewport)
          const stageOffsetW = (stage as HTMLElement).offsetWidth || window.innerWidth;
          const effStageScale = stageOffsetW > 40 ? stageRect.width / stageOffsetW : 1;
          if (effStageScale < 0.78) {
            out.push({
              code: 'PORTRAIT_READABILITY',
              messageVi: `[9:16] Toàn bộ khung slide bị co thu nhỏ còn ${Math.round(effStageScale * 100)}% làm chữ trên điện thoại rất nhỏ — hãy khai báo @media (max-aspect-ratio: 1/1) xếp 1 cột dọc tự nhiên, bỏ cố định width 960px/height 540px!`,
            });
          } else if (stageRect.width > 40 && stageRect.width < window.innerWidth * 0.68) {
            out.push({
              code: 'PORTRAIT_READABILITY',
              messageVi: `[9:16] Slide quá cao nên bị thu nhỏ chiều ngang chỉ còn ${Math.round(stageRect.width)}/${window.innerWidth}px (chữ rất nhỏ trên điện thoại) — hãy rút gọn bớt khối thừa/padding để vừa khít chiều cao 9:16 mà giữ nguyên 100% chiều ngang!`,
            });
          }

          // 4d. Check real rendered HTML body prose font size on 9:16 (fontSize * effStageScale < 11.8px)
          const bodyProseSizes: number[] = [];
          for (const el of Array.from(document.querySelectorAll('p, li, div'))) {
            if (el.closest('svg, .katex, .h5-badge, .h5-kicker, .mk-code-win, .mk-tbl-wrap, script, style')) continue;
            if (getEffOpacity(el) < 0.45) continue;
            let directTxt = '';
            for (let c = 0; c < el.childNodes.length; c += 1) {
              if (el.childNodes[c].nodeType === 3) directTxt += el.childNodes[c].nodeValue || '';
            }
            if (directTxt.trim().length < 20) continue;
            const fs = parseFloat(window.getComputedStyle(el).fontSize || '0');
            if (Number.isFinite(fs) && fs > 0) {
              bodyProseSizes.push(fs * Math.min(1, effStageScale));
            }
          }
          if (bodyProseSizes.length >= 2) {
            bodyProseSizes.sort((a, b) => a - b);
            const medianPx = bodyProseSizes[Math.floor(bodyProseSizes.length / 2)];
            if (medianPx < 11.8) {
              out.push({
                code: 'PORTRAIT_READABILITY',
                messageVi: `[9:16] Cỡ chữ nội dung hiển thị thực tế quá nhỏ (~${medianPx.toFixed(1)}px < 12px trên khung 540×960) — hãy tăng font-size nội dung >= 15px trong @media (max-aspect-ratio: 1/1) và xếp 1 cột dọc!`,
              });
            }
          }
        }
      }

      // 5. Real WCAG 2.1 Color Contrast Gate (catches low-contrast HTML/SVG text < 3.1:1 after runtime healing!)
      if (checkComplete) {
        const parseRgba = (str: string | null | undefined): [number, number, number, number] | null => {
          if (!str || str === 'none' || str === 'transparent') return null;
          const s = String(str).trim().toLowerCase();
          const m = s.match(/^rgba?\((\d+\.?\d*)[,\s]+(\d+\.?\d*)[,\s]+(\d+\.?\d*)(?:[,\s/]+(\d*\.?\d*))?\)/);
          if (m) {
            const a = m[4] === undefined ? 1 : parseFloat(m[4]);
            return a < 0.05 ? null : [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), a];
          }
          const h = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
          if (h) {
            let hx = h[1];
            if (hx.length === 3) hx = hx[0] + hx[0] + hx[1] + hx[1] + hx[2] + hx[2];
            return [parseInt(hx.slice(0, 2), 16), parseInt(hx.slice(2, 4), 16), parseInt(hx.slice(4, 6), 16), 1];
          }
          return null;
        };
        const blendC = (
          fg: [number, number, number, number],
          bg: [number, number, number, number],
        ): [number, number, number, number] => {
          const a = fg[3];
          if (a >= 0.99) return [fg[0], fg[1], fg[2], 1];
          return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
        };
        const lumC = (c: [number, number, number, number]): number => {
          const v = [c[0] / 255, c[1] / 255, c[2] / 255].map((x) =>
            x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4),
          );
          return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
        };
        const crC = (a: [number, number, number, number], b: [number, number, number, number]): number => {
          const l1 = lumC(a);
          const l2 = lumC(b);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        };
        let rootBg: [number, number, number, number] = [255, 255, 255, 1];
        const htmlBg = parseRgba(window.getComputedStyle(document.documentElement).backgroundColor);
        const bodyBg = document.body ? parseRgba(window.getComputedStyle(document.body).backgroundColor) : null;
        if (htmlBg) rootBg = blendC(htmlBg, rootBg);
        if (bodyBg) rootBg = blendC(bodyBg, rootBg);
        else if (document.body) {
          const bi = window.getComputedStyle(document.body).backgroundImage || '';
          const gm = bi.match(/rgba?\([^)]+\)/g);
          if (gm && gm.length) {
            const p = parseRgba(gm[gm.length - 1]);
            if (p && p[3] >= 0.75) rootBg = blendC(p, rootBg);
          }
        }
        const getHtmlBg = (el: Element): [number, number, number, number] => {
          const layers: Array<[number, number, number, number]> = [];
          let cur: Element | null = el;
          while (cur && cur !== document.body && cur !== document.documentElement) {
            const cs = window.getComputedStyle(cur);
            let bg = parseRgba(cs.backgroundColor);
            if (!bg && cs.backgroundImage && cs.backgroundImage !== 'none') {
              const ms = cs.backgroundImage.match(/rgba?\([^)]+\)/g);
              if (ms) {
                for (const m of ms) {
                  const p = parseRgba(m);
                  if (p && p[3] >= 0.35) {
                    bg = p;
                    break;
                  }
                }
              }
            }
            if (bg) {
              const op = parseFloat(cs.opacity || '1');
              const eff: [number, number, number, number] = [bg[0], bg[1], bg[2], bg[3] * (Number.isFinite(op) ? op : 1)];
              layers.push(eff);
              if (eff[3] >= 0.99) break;
            }
            cur = cur.parentElement;
          }
          let acc = rootBg;
          for (let k = layers.length - 1; k >= 0; k -= 1) acc = blendC(layers[k], acc);
          return acc;
        };

        const lowContrastSamples: string[] = [];
        for (const el of Array.from(document.body ? document.body.querySelectorAll('*') : [])) {
          const tag = el.tagName.toUpperCase();
          if (
            tag === 'SCRIPT' ||
            tag === 'STYLE' ||
            tag === 'SVG' ||
            tag === 'BR' ||
            tag === 'HR' ||
            tag === 'CANVAS' ||
            tag === 'IMG' ||
            el.closest('svg, .katex-mathml, [aria-hidden="true"], [data-wcag-specimen="1"]')
          ) {
            continue;
          }
          if (getEffOpacity(el) < 0.45) continue;
          let directTxt = '';
          for (let c = 0; c < el.childNodes.length; c += 1) {
            if (el.childNodes[c].nodeType === 3) directTxt += (el.childNodes[c].nodeValue || '').trim() + ' ';
          }
          directTxt = directTxt.trim();
          if (directTxt.length < 2) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4) continue;
          const cs = window.getComputedStyle(el);
          const fg = parseRgba(cs.color);
          if (!fg) continue;
          const bg = getHtmlBg(el);
          const cr = crC(blendC(fg, bg), bg);
          if (cr < 3.1) {
            lowContrastSamples.push(`"${directTxt.slice(0, 26)}" (${cr.toFixed(1)}:1)`);
            if (lowContrastSamples.length >= 3) break;
          }
        }
        if (lowContrastSamples.length > 0) {
          out.push({
            code: 'LOW_COLOR_CONTRAST',
            messageVi: `[${vp}] Màu chữ bị mờ chìm trên nền (tương phản quá thấp < 3.1:1: ${lowContrastSamples.join(', ')}) — hãy dùng biến chuẩn var(--st-ink), var(--st-muted) hoặc màu tương phản cao >= 4.5:1!`,
          });
        }
      }

      return out;
    },
    { vp: viewportLabel, prog: progress, checkComplete: checkCompletion, requireInteractiveControls },
  );

  return rawIssues.map((iss) => ({
    code: iss.code as BrowserH5IssueCode,
    viewport: viewportLabel,
    progress,
    messageVi: iss.messageVi,
  }));
}

async function captureFilmstrip2x2AndMotion(
  page: Page,
): Promise<{ screenshot169Base64?: string; filmstrip169Base64?: string; visibleFrameLabels?:string[][]; motionDeltaPct?: number }> {
  const checkpoints = [0.15, 0.4, 0.68, 0.92] as const;
  const fullBuffers: Buffer[] = [];
  const visibleFrameLabels:string[][]=[];
  for (const p of checkpoints) {
    await page.evaluate((prog) => {
      try {
        const w = window as unknown as { __seek?: (v: number) => void };
        if (typeof w.__seek === 'function') w.__seek(prog);
      } catch {
        // ignore seek errors
      }
    }, p);
    await page.waitForTimeout(35);
    // Keep observations tied to this seek and to this exact screenshot.
    // An opacity-zero parent hides even a fully opaque text child.
    visibleFrameLabels.push(await page.evaluate(()=>{
      const labels:string[]=[];
      for(const label of document.querySelectorAll('#lesson-board #drawing text, #lesson-board [data-note]')){
        if(label.closest('defs,mask,clipPath,marker'))continue;
        const box=label.getBoundingClientRect();
        if(box.width<1||box.height<1||box.right<=0||box.bottom<=0||box.top>=innerHeight||box.left>=innerWidth)continue;
        let opacity=1;
        for(let el:Element|null=label;el;el=el.parentElement){
          const style=getComputedStyle(el);
          if(style.display==='none'||style.visibility!=='visible'){opacity=0;break}
          opacity*=Number(style.opacity);
        }
        if(opacity<.15)continue;
        const text=label.textContent?.trim().slice(0,60);
        if(text){
          const x=Math.round((box.left+box.width/2)*100/innerWidth);
          const y=Math.round((box.top+box.height/2)*100/innerHeight);
          const group=label.closest('[data-layer]')?.getAttribute('data-layer');
          labels.push((group==null?'note':'L'+group)+' '+x+','+y+' '+text);
        }
        if(labels.length===15)break;
      }
      return labels;
    }));
    const shot = await page.screenshot({ type: 'jpeg', quality: 76 });
    fullBuffers.push(Buffer.from(shot));
  }

  // Compute zero-token real pixel motion delta between early (F1, F2) and final (F4) frames
  const diffFramePct = async (a: Buffer, b: Buffer): Promise<number> => {
    const [ra, rb] = await Promise.all([
      sharp(a).resize(120, 68, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
      sharp(b).resize(120, 68, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
    ]);
    const totalPx = Math.min(ra.length, rb.length) / 3;
    if (totalPx <= 0) return 0;
    let changed = 0;
    for (let i = 0; i < totalPx * 3; i += 3) {
      const dr = Math.abs(ra[i] - rb[i]);
      const dg = Math.abs(ra[i + 1] - rb[i + 1]);
      const db = Math.abs(ra[i + 2] - rb[i + 2]);
      if (Math.max(dr, dg, db) >= 18) changed += 1;
    }
    return Math.round((changed / totalPx) * 1000) / 10;
  };

  const [delta14, delta24, tiles] = await Promise.all([
    diffFramePct(fullBuffers[0], fullBuffers[3]),
    diffFramePct(fullBuffers[1], fullBuffers[3]),
    Promise.all(fullBuffers.map((buf) => sharp(buf).resize(480, 270, { fit: 'fill' }).jpeg({ quality: 80 }).toBuffer())),
  ]);
  const motionDeltaPct = Math.max(delta14, delta24);

  // Build crisp 2x2 filmstrip labels + subtle Code2Video 6x6 Visual Anchor Grid (A1..F6) on F4 (bottom-right)
  const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
  const gridLines: string[] = [];
  for (let c = 1; c < 6; c += 1) {
    const gx = 480 + c * 80;
    gridLines.push(`<line x1="${gx}" y1="270" x2="${gx}" y2="540" stroke="#38BDF8" stroke-opacity="0.22" stroke-width="0.8" stroke-dasharray="3 3"/>`);
  }
  for (let r = 1; r < 6; r += 1) {
    const gy = 270 + r * 45;
    gridLines.push(`<line x1="480" y1="${gy}" x2="960" y2="${gy}" stroke="#38BDF8" stroke-opacity="0.22" stroke-width="0.8" stroke-dasharray="3 3"/>`);
  }
  for (let c = 0; c < 6; c += 1) {
    gridLines.push(`<text x="${480 + c * 80 + 4}" y="282" fill="#38BDF8" fill-opacity="0.6" font-size="9" font-family="monospace" font-weight="700">${cols[c]}</text>`);
  }
  for (let r = 0; r < 6; r += 1) {
    gridLines.push(`<text x="484" y="${270 + r * 45 + 14}" fill="#38BDF8" fill-opacity="0.6" font-size="9" font-family="monospace" font-weight="700">${r + 1}</text>`);
  }

  const overlaySvg = Buffer.from(
    `<svg width="960" height="540" xmlns="http://www.w3.org/2000/svg">
      <line x1="480" y1="0" x2="480" y2="540" stroke="#38BDF8" stroke-opacity="0.55" stroke-width="1.5"/>
      <line x1="0" y1="270" x2="960" y2="270" stroke="#38BDF8" stroke-opacity="0.55" stroke-width="1.5"/>
      ${gridLines.join('')}
      <rect x="398" y="6" width="76" height="18" rx="4" fill="#020617" fill-opacity="0.82"/><text x="404" y="18" fill="#E2E8F0" font-size="10" font-family="monospace" font-weight="700">F1 p=0.15</text>
      <rect x="878" y="6" width="76" height="18" rx="4" fill="#020617" fill-opacity="0.82"/><text x="884" y="18" fill="#E2E8F0" font-size="10" font-family="monospace" font-weight="700">F2 p=0.40</text>
      <rect x="398" y="276" width="76" height="18" rx="4" fill="#020617" fill-opacity="0.82"/><text x="404" y="288" fill="#E2E8F0" font-size="10" font-family="monospace" font-weight="700">F3 p=0.68</text>
      <rect x="854" y="276" width="100" height="18" rx="4" fill="#020617" fill-opacity="0.86"/><text x="860" y="288" fill="#38BDF8" font-size="10" font-family="monospace" font-weight="700">F4 p=0.92 6x6</text>
    </svg>`,
  );

  const compositedRaw = await sharp({
    create: { width: 960, height: 540, channels: 4, background: { r: 11, g: 17, b: 32, alpha: 1 } },
  })
    .composite([
      { input: tiles[0], left: 0, top: 0 },
      { input: tiles[1], left: 480, top: 0 },
      { input: tiles[2], left: 0, top: 270 },
      { input: tiles[3], left: 480, top: 270 },
      { input: overlaySvg, left: 0, top: 0 },
    ])
    .raw()
    .toBuffer();

  const stitched = await sharp(compositedRaw, {
    raw: { width: 960, height: 540, channels: 4 },
  })
    .resize(800, 450, { fit: 'fill' })
    .jpeg({ quality: 72 })
    .toBuffer();

  return {
    screenshot169Base64: fullBuffers[3].toString('base64'),
    filmstrip169Base64: stitched.toString('base64'),
    visibleFrameLabels:visibleFrameLabels.some(labels=>labels.length)?visibleFrameLabels:undefined,
    motionDeltaPct,
  };
}

/**
 * Verifies a generated H5 HTML document in real headless Chromium across 16:9 and 9:16 viewports.
 * Runs in ~250–400ms using a warm persistent Chromium instance with 0 network and 0 AI tokens.
 */
export async function requireBrowserH5Verifier(): Promise<void> {
  if (process.env.VITEST) return;
  if (process.env.H5_BROWSER_VERIFY === '0' || !(await getWarmBrowser())) {
    throw new Error('Chưa thể kiểm định H5: Chromium không khả dụng. Hãy khởi động lại trình kiểm định trước khi tạo cảnh.');
  }
}

function unavailableBrowserResult(durationMs: number): BrowserH5VerifyResult {
  return { ok: false, skipped: true, durationMs, issues: [{
    code: 'VERIFIER_UNAVAILABLE', viewport: '16:9', progress: 0,
    messageVi: 'Không chạy được kiểm định Chromium; cảnh chưa được kiểm chứng.',
  }] };
}

export async function verifyH5InBrowser(
  opts: VerifyH5InBrowserOptions,
): Promise<BrowserH5VerifyResult> {
  const t0 = Date.now();

  // Skip during Vitest unit tests unless explicitly forced (keeps unit tests pure & fast)
  if (!opts.forceRun && process.env.VITEST) {
    return { ok: true, skipped: true, durationMs: 0, issues: [] };
  }

  if (process.env.H5_BROWSER_VERIFY === '0') return unavailableBrowserResult(0);

  // Reserve activeChecks BEFORE awaiting getWarmBrowser() so concurrent fibers never close the warm browser mid-acquire!
  const pool = getPool();
  pool.activeChecks += 1;

  let browser = await getWarmBrowser();
  if (!browser) {
    pool.activeChecks = Math.max(0, pool.activeChecks - 1);
    return unavailableBrowserResult(Date.now() - t0);
  }

  const leases = pool.leases ??= new VerifierBrowserLeases();
  leases.acquire(browser);
  const issues: BrowserH5Issue[] = [];
  const viewports: Array<{ label: '16:9' | '9:16'; width: number; height: number; aspectRatio: AspectRatio }> =
    opts.checkBothAspectRatios === false
      ? [
          opts.aspectRatio === '9:16'
            ? { label: '9:16', width: 540, height: 960, aspectRatio: '9:16' }
            : { label: '16:9', width: 960, height: 540, aspectRatio: '16:9' },
        ]
      : [
          { label: '16:9', width: 960, height: 540, aspectRatio: '16:9' },
          { label: '9:16', width: 540, height: 960, aspectRatio: '9:16' },
        ];

  let context: Awaited<ReturnType<Browser['newContext']>> | null = null;
  try {
    const html = await inlineLocal3dModelsInHtml(opts.html);
    const [vendorGlobal, vendorMethod] = opts.requiredVendorMethod?.split('.') ?? [];
    const vendorScript = VENDOR_REGISTRY.find(spec => spec.globalName === vendorGlobal)?.jsFiles.at(-1);
    const contextOptions = {viewport:{width:viewports[0].width,height:viewports[0].height},deviceScaleFactor:1};
    for (let attempt=0; attempt<2; attempt++) {
      try {
        context = await openVerifierContext(browser,contextOptions);
        break;
      } catch {
        const failed = browser;
        const pending = pool.browserPromise;
        if (pending && await pending.catch(()=>null) === failed && pool.browserPromise === pending) pool.browserPromise=null;
        leases.retire(failed);
        leases.release(failed);
        browser=null;
        if (attempt===1) return unavailableBrowserResult(Date.now()-t0);
        browser=await getWarmBrowser();
        if (!browser) return unavailableBrowserResult(Date.now()-t0);
        leases.acquire(browser);
      }
    }
    if (!context) return unavailableBrowserResult(Date.now()-t0);
    const page = await context.newPage();
    // Compatibility shim for esbuild/tsx `keepNames` (`__name(fn, "...")`) inside page.evaluate callbacks
    await context.addInitScript('window.__name = window.__name || function(fn){ return fn; };');

    // Serve /vendor/* directly from local public/vendor/ (0ms latency, zero external network!)
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (url.startsWith(`${LOCAL_VENDOR_ORIGIN}/vendor/`)) {
        const rel = decodeURIComponent(url.slice(`${LOCAL_VENDOR_ORIGIN}/vendor/`.length).split('?')[0]);
        const safeRel = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
        const absPath = path.join(VENDOR_DIR, safeRel);
        if (absPath.startsWith(VENDOR_DIR) && fsSync.existsSync(absPath)) {
          let body = fsSync.readFileSync(absPath);
          if (safeRel === 'three-viz.js' && (opts.expectedStl || opts.expectedGlbArea !== undefined)) {
            body = Buffer.concat([body, Buffer.from(`;(function(){
              const stages = [];
              const original = ThreeViz.loadModel;
              ThreeViz.loadModel = function(target) {
                const model = original.apply(this,arguments);
                const host = typeof target === 'string' ? document.querySelector(target) : target;
                stages.push({model,host});
                return model;
              };
              window.__readGlbAreas = () => stages.flatMap(({model,host}) => {
                if (!host?.isConnected || !host.checkVisibility({opacityProperty:true}) || host.dataset.threeModelStatus !== 'ready') return [];
                const areas=[];
                model.stage.group.traverseVisible(root=>{
                  if(!root.userData?.glbSource) return;
                  root.updateWorldMatrix(true,true);
                  const inverse=new THREE.Matrix4().copy(root.matrixWorld).invert();
                  let area=0;
                  const triangle=new THREE.Triangle();
                  root.traverseVisible(part=>{
                    if(!part.isMesh) return;
                    const matrix=new THREE.Matrix4().multiplyMatrices(inverse,part.matrixWorld);
                    const pos=part.geometry.attributes.position, indices=part.geometry.index;
                    const count=indices?indices.count:pos.count;
                    const vertex=(out,i)=>out.fromBufferAttribute(pos,indices?indices.getX(i):i).applyMatrix4(matrix);
                    for(let i=0;i<count;i+=3){
                      vertex(triangle.a,i);vertex(triangle.b,i+1);vertex(triangle.c,i+2);
                      area+=triangle.getArea();
                    }
                  });
                  areas.push(area);
                });
                return areas;
              });
              window.__readStlVolumes = () => stages.flatMap(({model,host}) => {
                if (!host?.isConnected || !host.checkVisibility({opacityProperty:true}) || host.dataset.threeModelStatus !== 'ready') return [];
                const volumes = [];
                model.stage.group.traverseVisible(obj => {
                  if (obj.isMesh && obj.geometry && 'closedStlVolume' in obj.geometry) volumes.push(obj.geometry.closedStlVolume);
                });
                return volumes;
              });
            })();`)]);
          }
          if (safeRel === 'editorial-viz.js' && opts.syntaxSource) {
            body = Buffer.concat([body, Buffer.from(syntaxProofScript(opts.syntaxSource))]);
          }
          if (safeRel === 'sim-viz.js' && opts.expectedGroupedQuantity) {
            body = Buffer.concat([body,Buffer.from(groupedQuantityProofScript(opts.expectedGroupedQuantity))]);
          }
          if (safeRel === 'algo-viz.js' && opts.expectedNeuron) {
            body = Buffer.concat([body, Buffer.from(neuronProofScript(opts.expectedNeuron))]);
          }
          if (safeRel === 'math-engine.js' && opts.expectedMath) {
            body = Buffer.concat([body,Buffer.from(mathProofScript(opts.expectedMath))]);
            if (opts.expectedMath.rootSurface && /\bMathViz\s*\.\s*drawSurface3D\s*\(/.test(opts.html)) {
              body = Buffer.concat([body,Buffer.from(rootSurfaceProofScript(opts.expectedMath.rootSurface))]);
            }
          }
          if (safeRel === 'echarts-viz.js' && opts.expectedMetric) {
            body = Buffer.concat([body,Buffer.from(metricProofScript(opts.expectedMetric))]);
          }
          if (safeRel === vendorScript && vendorMethod) {
            body = Buffer.concat([body, Buffer.from(vendorProofScript(vendorGlobal, vendorMethod, opts.requireFunctionSurface, opts.expectedSort, opts.expectedCandles, opts.expectedFlows, opts.expectedEvm, opts.expectedCpm, opts.expectedScope))]);
          }
          await route.fulfill({
            status: 200,
            contentType: mimeForVendorFile(absPath),
            body,
          });
          return;
        }
        await route.fulfill({ status: 404, body: '' });
        return;
      }
      const hanziMatch = url.match(/\/api\/vendor\/hanzi\/([^/?#]+)/);
      if (hanziMatch) {
        const decoded = decodeURIComponent(hanziMatch[1] || '').trim();
        const single = Array.from(decoded)[0];
        if (single && !/[/\\.]/.test(single)) {
          const hanziPath = path.join(process.cwd(), 'node_modules', 'hanzi-writer-data', `${single}.json`);
          if (fsSync.existsSync(hanziPath)) {
            await route.fulfill({
              status: 200,
              contentType: 'application/json; charset=utf-8',
              headers: { 'Access-Control-Allow-Origin': '*' },
              body: fsSync.readFileSync(hanziPath),
            });
            return;
          }
        }
        await route.fulfill({ status: 404, body: '{}' });
        return;
      }
      if (url.startsWith('data:') || url.startsWith('blob:') || url === 'about:blank') {
        await route.continue();
        return;
      }
      await route.abort();
    });

    let screenshot169Base64: string | undefined;
    let filmstrip169Base64: string | undefined;
    let visibleFrameLabels:string[][]|undefined;
    let motionDeltaPct: number | undefined;
    let readingTimeCheck: ReadingTimeCheckResult | undefined;
    const countedSticks:string[]=[];

    for (const vp of viewports) {
      const pageErrors: string[] = [];
      const onPageError = (err: Error) => {
        pageErrors.push(err.message || String(err));
      };
      // Reset to a clean JS realm before each viewport so top-level `const` declarations never collide!
      await page.goto('about:blank', { waitUntil: 'load' });
      page.on('pageerror', onPageError);

      await page.setViewportSize({ width: vp.width, height: vp.height });
      const themedHtml = applyThemeToH5Html(html, opts.themeId, {
        narration: opts.narration, beatDurationMs: opts.beatDurationMs, simPhaseStarts: opts.simPhaseStarts,
        gsapUrl: `${LOCAL_VENDOR_ORIGIN}/vendor/gsap.min.js`,
        mathVendorBaseUrl: `${LOCAL_VENDOR_ORIGIN}/vendor`,
        aspectRatio: vp.aspectRatio,
        brandPaletteId: opts.brandPaletteId,
        channelDnaId: opts.channelDnaId,
        artStyleId: opts.artStyleId,
        subtitleBottomPct: opts.subtitleBottomPct,
      });

      if(opts.checkPortraitFill)await page.evaluate(observeCanvasText);
      await page.setContent(themedHtml, { waitUntil: 'load', timeout: 8000 });
      // State models replace earlier states; requiring every state simultaneously
      // forces the generator back into static cards. Exempt only elements actually
      // observed on screen at another sampled time, never merely labelled as states.
      await page.evaluate(`(() => {
        if(!document.querySelector('[data-learning-model]'))return;
        const seen=new WeakSet(); window.__h5ObservedLearningStates=seen;
        for(const p of [0,.15,.35,.5,.65,.85,1]){
          try{window.__seek?.(p)}catch{continue}
          for(const el of document.querySelectorAll('[data-learning-model] svg g,[data-learning-model] .h5-card,[data-learning-model] .dsl-card,[data-learning-model] .dsl-step-card')){
            const r=el.getBoundingClientRect();let op=1;
            for(let a=el;a;a=a.parentElement){const c=getComputedStyle(a);if(c.display==='none'||c.visibility==='hidden'){op=0;break}op*=Number(c.opacity)}
            if(op>=.4&&r.width>4&&r.height>4&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight)seen.add(el);
          }
        }
        try{window.__seek?.(0)}catch{}
      })()`);
      if (vp.label === '9:16') {
        // Ensure polishPortraitHybrid + applyPortraitFontFloor have executed before measuring 9:16 readability
        // (avoids false-positive PORTRAIT_READABILITY rejections before the 180ms refit timer fires!)
        await page.evaluate(() => {
          const w = window as unknown as { __studioRefit?: () => void };
          if (typeof w.__studioRefit === 'function') w.__studioRefit();
        });
        await page.waitForTimeout(120);
      } else {
        await page.waitForTimeout(80);
      }

      const errorsAtLoad = pageErrors.length;
      if (!errorsAtLoad) {
        if (vp.label === '16:9') {
          const midIssues = await inspectPageGeometryAtProgress(page, vp.label, 0.2, false);
          issues.push(...midIssues);
          // Also check at p=0.48 that no major text/code panel is still stranded invisible (e.g. blocked behind a 2s decorative tween!)
          const lateRevealBlockers = await page.evaluate(() => {
            try {
              const w = window as unknown as { __seek?: (p: number) => void };
              if (typeof w.__seek === 'function') w.__seek(0.48);
            } catch {
              return [];
            }
            const stage = document.querySelector('.h5-stage') || document.body;
            const sr = stage.getBoundingClientRect();
            const stageArea = Math.max(1, sr.width * sr.height);
            const found: string[] = [];
            const candidates = Array.from(document.querySelectorAll('.terminal-box, .card-next, .right-panel > div, .left-panel > div, .h5-card, .code-line'));
            let hiddenTextChars = 0;
            for (const el of candidates) {
              const cs = window.getComputedStyle(el);
              const op = parseFloat(cs.opacity);
              if (!Number.isFinite(op) || op >= 0.12) continue;
              const r = el.getBoundingClientRect();
              const txt = (el.textContent || '').trim();
              if (txt.length >= 25 && r.width * r.height >= stageArea * 0.08) {
                hiddenTextChars += txt.length;
              }
            }
            if (hiddenTextChars >= 55) {
              found.push('[16:9] Một mảng nội dung/code lớn vẫn còn tàng hình (opacity ≈ 0) ở giữa video (p=0.48) làm trống nửa màn hình — hãy rút ngắn hoạt ảnh trang trí phía trước để nội dung chính hiện sớm trước p=0.40!');
            }
            return found;
          });
          for (const msg of lateRevealBlockers) {
            issues.push({
              code: 'STUCK_INVISIBLE',
              viewport: vp.label,
              progress: 0.48,
              messageVi: msg,
            });
          }
        }
        const pendingModels = page.locator('[data-three-model-status="loading"]');
        if (await pendingModels.count()) {
          await pendingModels.first().waitFor({state:'detached',timeout:2000}).catch(() => {});
        }
        // Check completion at 0.76 (matching real video playback showcase point; catches late-fading missing branches like B13!)
        const endIssues = await inspectPageGeometryAtProgress(page, vp.label, 0.76, true, opts.requireInteractiveControls);
        issues.push(...endIssues);
        if (opts.narration && !pageErrors.length) {
          for (const detail of await page.evaluate(inspectTeachingEvidence, opts.narration)) {
            issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:.76,
              messageVi:'['+vp.label+'] '+detail});
          }
        }

        // Reading-time hold audit (ported from lemo-opuscar core/render/readcheck.mjs: CJK/4.5 + Latin/15 + 1.5s)
        try {
          const textMetrics = await page.evaluate(() => {
            const root = document.querySelector('.h5-stage') || document.body;
            const opacity = new Map<Element,number>();
            function visibleOpacity(el: Element): number {
              const cached = opacity.get(el);
              if (cached !== undefined) return cached;
              const style = getComputedStyle(el);
              const ancestor = el.parentElement ? visibleOpacity(el.parentElement) : 1;
              const value = style.display === 'none' || style.contentVisibility === 'hidden'
                ? 0 : ancestor * Number(style.opacity);
              opacity.set(el,value);
              return value;
            }
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            const range = document.createRange();
            let cjk = 0;
            let latin = 0;
            let cur: Node | null;
            while ((cur = walker.nextNode())) {
              const parent = cur.parentElement;
              if (!parent || parent.closest('script,style,noscript,defs,title,desc') ||
                  visibleOpacity(parent) < 0.15 || getComputedStyle(parent).visibility !== 'visible') continue;
              range.selectNodeContents(cur);
              const box = range.getBoundingClientRect();
              if (box.width <= 0 || box.height <= 0 || box.right <= 0 || box.bottom <= 0 ||
                  box.left >= innerWidth || box.top >= innerHeight) continue;
              // Spotlighted code windows, KaTeX formulas, SVG diagram labels, numeric KPIs, UI chips & tables are scanned visually rather than read linearly like prose
              const txt = (cur.nodeValue || '').trim();
              const isPureNumericToken = /^[\d.,%+\-×÷=₫$€¥/→←↑↓·•:()–—\s]+$/.test(txt);
              const weight = isPureNumericToken
                ? 0.25
                : parent.closest('.mk-code-win,.code-diff-pane,.dsl-code-diff,pre,code,.katex')
                  ? 0.3
                  : parent.closest('svg')
                    ? 0.35
                    : parent.closest('table,.mk-tbl,button,label,[data-learning-choice],.h5-badge,.h5-pill,.st-tag,.h5-kicker,.h5-tag')
                      ? 0.45
                      : 1;
              for (const ch of txt) {
                if (/\s/.test(ch)) continue;
                if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(ch)) cjk += weight;
                else latin += weight;
              }
            }
            cjk = Math.round(cjk);
            latin = Math.round(latin);
            const hasVisualScene = Boolean(root.querySelector('svg,canvas,[_echarts_instance_],button,input,table,.h5-chat,.dialogue-card,[data-vendor-viz]'));
            return { cjk, latin, total: cjk + latin, hasVisualScene };
          });
          // Bilingual foreign-language slides (e.g. Chinese/Japanese + Pinyin/Romaji + Vietnamese gloss) display
          // phonetic transcription & translation for the SAME spoken sentence — avoid double/triple-counting them!
          const isBilingualAnnotated = textMetrics.cjk >= 10 && textMetrics.latin >= 40;
          const rawReadSec = isBilingualAnnotated
            ? Math.max(textMetrics.cjk / 5.0, textMetrics.latin / 26) * 1.15 + 1.5
            : textMetrics.cjk / 4.5 + textMetrics.latin / 22 + 1.5;
          const requiredReadSec = Number(Math.max(1.5, rawReadSec).toFixed(2));
          const beatSec = opts.beatDurationMs && opts.beatDurationMs > 0 ? opts.beatDurationMs / 1000 : 12;
          // Visible hold window accounts for initial ~15% reveal animation
          const availableHoldSec = Number((beatSec * 0.85).toFixed(2));
          const tightenRatio = isBilingualAnnotated ? 0.52 : textMetrics.hasVisualScene ? 0.56 : 0.72;
          const charThreshold = isBilingualAnnotated ? 360 : 210;
          const tight = textMetrics.total >= charThreshold && availableHoldSec < requiredReadSec * tightenRatio;
          const minimumMs = readingFloorMs(textMetrics.total, requiredReadSec, isBilingualAnnotated, textMetrics.hasVisualScene);
          if (!readingTimeCheck || minimumMs > (readingTimeCheck.minimumMs ?? 0) ||
              (minimumMs === readingTimeCheck.minimumMs && requiredReadSec > readingTimeCheck.requiredReadSec)) readingTimeCheck = {
            minimumMs,
            totalChars: textMetrics.total,
            requiredReadSec,
            availableHoldSec,
            tight,
          };
          if (opts.beatDurationMs && tight) {
            issues.push({
              code: 'READING_TIME_TIGHT',
              viewport: vp.label,
              progress: 0.76,
              messageVi: `[${vp.label}] Slide nhồi quá nhiều chữ (${textMetrics.total} ký tự, cần ~${requiredReadSec}s đọc nhưng cảnh chỉ giữ chữ ~${availableHoldSec}s) — hãy cô đọng chữ để người xem đọc kịp!`,
            });
          }
        } catch {
          // non-blocking readcheck
        }

        // Layer 2 Truth-First Audit Gate: verify real rendered DOM arithmetic, % pie totals, T-account balance,
        // quiz answer alignment, and TTS narration <-> visual numeric sync on the primary viewport pass
        if (vp.label === viewports[0].label) {
          try {
            const renderedVisibleText = await page.evaluate(() => {
              const root = (document.querySelector('.h5-stage') || document.body) as HTMLElement | null;
              if (!root) return '';
              const parts: string[] = [];
              if (root.innerText) parts.push(root.innerText);
              const svgTexts = Array.from(root.querySelectorAll('svg text'))
                .map((el) => (el.textContent || '').trim())
                .filter(Boolean);
              if (svgTexts.length > 0) parts.push(svgTexts.join(' · '));
              return parts.join('\n');
            });
            const truth = auditH5TruthChecks({
              html: opts.html,
              visibleText: renderedVisibleText,
              narration: opts.narration,
            });
            for (const ti of truth.issues) {
              issues.push({
                code: ti.code,
                viewport: vp.label,
                progress: 0.76,
                messageVi: `[KIỂM TOÁN SỐ LIỆU] ${ti.messageVi}`,
              });
            }
          } catch {
            // non-blocking DOM extract guard
          }
        }

        const isSingleStageSim = /data-(?:archetype|shell)=["']frameless-canvas["']/i.test(opts.html);
        if ((opts.captureScreenshot169 || isSingleStageSim) && vp.label === '16:9') {
          try {
            const cap = await captureFilmstrip2x2AndMotion(page);
            if (opts.captureScreenshot169) {
              screenshot169Base64 = cap.screenshot169Base64;
              filmstrip169Base64 = cap.filmstrip169Base64;
              visibleFrameLabels=cap.visibleFrameLabels;
            }
            motionDeltaPct = cap.motionDeltaPct;

            // Layer 3 — Motion Liveness Gate (for single-stage simulations):
            // If timeline motion is dead (< 0.25%), sample 420ms live ambient motion before flagging STATIC_SIMULATION.
            if (isSingleStageSim && !pageErrors.length && typeof motionDeltaPct === 'number' && motionDeltaPct < 0.25) {
              await page.evaluate(() => {
                try {
                  const w = window as unknown as { __seek?: (v: number) => void };
                  if (typeof w.__seek === 'function') w.__seek(0.72);
                } catch {
                  // ignore
                }
              });
              const shotA = Buffer.from(await page.screenshot({ type: 'jpeg', quality: 72 }));
              await page.waitForTimeout(420);
              const shotB = Buffer.from(await page.screenshot({ type: 'jpeg', quality: 72 }));
              const [ra, rb] = await Promise.all([
                sharp(shotA).resize(120, 68, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
                sharp(shotB).resize(120, 68, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
              ]);
              const totalPx = Math.min(ra.length, rb.length) / 3;
              let changed = 0;
              for (let i = 0; i < totalPx * 3; i += 3) {
                if (Math.max(Math.abs(ra[i] - rb[i]), Math.abs(ra[i + 1] - rb[i + 1]), Math.abs(ra[i + 2] - rb[i + 2])) >= 18) {
                  changed += 1;
                }
              }
              const ambientDeltaPct = totalPx > 0 ? Math.round((changed / totalPx) * 1000) / 10 : 0;
              const bestMotionPct = Math.max(motionDeltaPct, ambientDeltaPct);
              motionDeltaPct = bestMotionPct;
              if (bestMotionPct < 0.25) {
                issues.push({
                  code: 'STATIC_SIMULATION',
                  viewport: '16:9',
                  progress: 0.72,
                  messageVi: `[16:9] Mô phỏng đang đứng im gần như hoàn toàn (biến thiên hình ảnh ${bestMotionPct.toFixed(1)}% < 0.25%) — hãy bổ sung hoạt cảnh sống động 60fps theo window.__seek(p) và SimMotion.createRafLoop (dòng hạt chảy renderStreamParticles, vẽ nét drawStroke, sóng buildSineWavePath, hoặc Dim & Illuminate từng mốc)!`,
                });
              }
            }
          } catch {
            // Fallback to single screenshot if sharp stitching transiently fails
            if (opts.captureScreenshot169) {
              try {
                const buf = await page.screenshot({ type: 'jpeg', quality: 74 });
                screenshot169Base64 = buf.toString('base64');
              } catch {
                // ignore transient screenshot failure
              }
            }
          }
        }
      }

      if (opts.expectedTourCost && !pageErrors.length) {
        const observed = await page.locator('[data-vendor-viz="hospitality-tour"]').evaluateAll(els => {
          if (els.length !== 1) return null;
          const panel = els[0];
          const shown = (el: Element) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).opacity !== '0';
          if (!shown(panel)) return null;
          const pairs = (selector: string) => Array.from(panel.querySelectorAll(selector), row =>
            shown(row) ? Array.from(row.children, child => shown(child) ? (child as HTMLElement).innerText.trim() : '') : []);
          const facts = panel.querySelector('[data-tour-facts]');
          return {facts:facts && shown(facts) ? (facts as HTMLElement).innerText.trim() : '', rows:pairs('[data-tour-item]'), results:pairs('[data-tour-result]')};
        });
        const expected = tourCostDisplay(opts.expectedTourCost);
        // Currency aliases are equivalent only in monetary values, never in row names.
        const asSourceUnit = (value: string) => value.replace(/(\d)\s*(?:đồng|VND|₫|đ)(?=\/|$)/iu, '$1 ' + opts.expectedTourCost!.unit);
        if (observed) {
          for (const pair of [...observed.rows, ...observed.results]) {
            if (pair.length === 2) pair[1] = asSourceUnit(pair[1]);
          }
        }
        if (JSON.stringify(observed) !== JSON.stringify(expected)) {
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
            messageVi:'Bảng giá tour hiển thị chưa khớp học liệu về khách trả tiền, khách miễn phí, chi phí, đơn vị hoặc kết quả.'});
        }
      }

      if (opts.expectedStep && !pageErrors.length && !await renderedStepMatches(page,opts.expectedStep)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:'Đường đáp ứng bước chưa khớp mô hình, tham số hoặc khoảng quan sát của nguồn.'});
      }
      if (opts.expectedBode && !pageErrors.length && !await renderedBodeMatches(page,opts.expectedBode)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:'Chưa đối chiếu được đồ thị Bode với nguồn. Kiểm tra mô hình thông thấp bậc hai, K, ωn (rad/s), ζ và hai đường biên độ, pha.'});
      }

      if (opts.expectedErd && !pageErrors.length && !await renderedErdMatches(page,opts.expectedErd)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:'Chưa đối chiếu được lược đồ với DDL nguồn. Kiểm tra tên bảng, kiểu cột, PK và hai đầu của từng liên kết FK.'});
      }

      if (opts.expectedTiming && !pageErrors.length && !await renderedTimingMatches(page,opts.expectedTiming)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:'Giản đồ xung, cạnh đồng hồ hoặc dữ liệu bus trên hình không khớp bản ghi tín hiệu trong học liệu.'});
      }
      if (opts.expectedReplay && !pageErrors.length && !await matchesRenderedReplay(page,opts.expectedReplay)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:'Mã nguồn, biến cuối hoặc bản ghi lệnh trên hình không khớp ví dụ trong học liệu.'});
      }
      if (opts.expectedObservations && !pageErrors.length && !await renderedChartMatches(page, opts.expectedObservations)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:'Các mốc đo, đơn vị, ô thiếu hoặc giá trị biểu đồ không khớp bảng trong học liệu.'});
      }
      if (opts.expectedGlbArea !== undefined && !pageErrors.length) {
        const areas=await page.evaluate(() => (window as unknown as {__readGlbAreas?:()=>number[]}).__readGlbAreas?.() ?? []);
        const expected=opts.expectedGlbArea;
        const claims=statedGlbAreas((opts.narration ?? '')+'\n'+await page.locator('body').innerText());
        const close=(a:number)=>Number.isFinite(a) && Math.abs(a-expected)<=Math.max(a,expected)*1e-6;
        if (areas.length!==1 || !close(areas[0]) || !claims.every(close)) {
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
            messageVi:'Tổng diện tích các mặt GLB hoặc kết quả ghi trên cảnh không khớp học liệu.'});
        }
      }
      if (opts.expectedStl && !pageErrors.length) {
        const volumes = await page.evaluate(() => {
          const probe = (window as unknown as {__readStlVolumes?: () => number[]}).__readStlVolumes;
          return probe?.() ?? [];
        }).catch(() => []);
        const measured = volumes[0];
        const expected = opts.expectedStl.volume;
        const displayed = expected === undefined ? '' : await page.locator('body').innerText();
        const claims = statedStlVolumes((opts.narration ?? '')+'\n'+displayed);
        if (volumes.length !== 1 || !Number.isFinite(measured) || !(measured > 0) ||
            (expected !== undefined && (Math.abs(measured - expected) > Math.max(expected,measured)*1e-6 ||
              claims.some(value => Math.abs(value-expected)>Math.max(value,expected)*1e-6)))) {
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
            messageVi:'Bài thể tích cần lưới STL kín, nhất quán chiều mặt và khớp thể tích trong hệ tọa độ của nguồn.'});
        }
      }
      if (!pageErrors.length && opts.expectedBoq && !await renderedBoqMatches(page,opts.expectedBoq,opts.narration)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,messageVi:opts.expectedBoq.error || 'Hạng mục, số liệu, đơn vị, thuế suất hoặc tổng dự toán hiển thị khác bảng học liệu.'});
      }
      if (!pageErrors.length && opts.expectedParcel && !await renderedParcelMatches(page,opts.expectedParcel,opts.narration)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:.76,
          messageVi:opts.expectedParcel.error || 'Kích thước, khoảng lùi, tỷ lệ hoặc giới hạn xây dựng trên hình khác học liệu lô đất.'});
      }
      if (!pageErrors.length && opts.expectedZoning && !await renderedZoningMatches(page,opts.expectedZoning)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:.76,
          messageVi:opts.expectedZoning.error || 'Các chỉ tiêu, vòng thời gian hoặc khoảng cách hiển thị khác bảng quy hoạch trong học liệu.'});
      }
      if (!pageErrors.length && opts.expectedZoning && opts.narration &&
          !await zoningCursorFollowsSpeech(page,zoningTimeAnchors(opts.narration,opts.expectedZoning))) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:.76,
          messageVi:'Vị trí di chuyển khi lời giảng đọc số phút chưa khớp thời gian mô hình. Dùng LectureTiming.track với progress bằng số phút tại mốc chia cho mốc lớn nhất.'});
      }
      if (!pageErrors.length && opts.expectedRoute && !await renderedRouteMatches(page,opts.expectedRoute)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:opts.expectedRoute.error || 'Thứ tự, nhãn hoặc vị trí điểm dừng trên bản đồ khác bảng tọa độ trong học liệu.'});
      }
      if (!pageErrors.length && opts.expectedBohr && !await renderedBohrMatches(page,opts.expectedBohr)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:'Ký hiệu hạt nhân hoặc số electron trên các lớp của hình Bohr khác học liệu.'});
      }
      if (!pageErrors.length && opts.expectedBode && opts.narration && opts.beatDurationMs &&
        !await bodeCursorMatchesSpeech(page,opts.expectedBode,opts.narration,opts.beatDurationMs)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:'Lời giảng đang đọc biên độ hoặc pha tại tần số riêng. Giữ con trỏ tại ωn (setProgress(0.5)) trong toàn câu bằng hai mốc LectureTiming.track start/end.'});
      }
      if (!pageErrors.length && opts.expectedBezier && opts.narration && opts.beatDurationMs) {
        const hold = await checkBezierSpeech(page,opts.narration,opts.beatDurationMs);
        if (hold) issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,...hold});
      }
      if (!pageErrors.length && await page.locator('[data-python-lab]').count()) {
        const pythonIssues = await checkPythonLab(page, opts.teachingInteraction === 'parameter');
        for (const message of pythonIssues) issues.push({code:'INTERACTION_STATE_ERROR',viewport:vp.label,progress:.95,messageVi:message});
      } else if (!pageErrors.length && opts.teachingInteraction && opts.teachingInteraction !== 'none') {
        const interaction = await checkTeachingInteraction(page, opts.teachingInteraction);
        for (const message of interaction.issues) issues.push({code:'INTERACTION_STATE_ERROR',viewport:vp.label,progress:.95,messageVi:message});
      }
      if (!pageErrors.length && opts.expectedBezier && !await bezierRenderMatches(page,opts.expectedBezier)) {
        issues.unshift({code:'VENDOR_CONTRACT_ERROR', viewport:vp.label, progress:1, messageVi:'Điểm điều khiển, tọa độ B(t) hoặc nét Bézier không khớp học liệu.'});
      }
      if (!pageErrors.length && html.includes('data-wcag-specimen')) {
        const clipped = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-wcag-specimen="1"]')]
          .some(el => el.clientWidth > 0 && getComputedStyle(el).overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1));
        if (clipped) issues.unshift({code:'VENDOR_CONTRACT_ERROR', viewport:vp.label, progress:1,
          messageVi:'Mẫu chữ thử màu bị cắt. Dùng cùng một câu ngắn, cho xuống dòng, bỏ ellipsis.'});
      }
      if (!pageErrors.length && opts.expectedContrast?.length) {
        for (const progress of [0, 0.5, 1]) {
          const matches = await page.evaluate(async ({ pairs, progress }) => {
            (window as unknown as { __seek?: (p: number) => void }).__seek?.(progress);
            await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
            const cards = [...document.querySelectorAll('[data-design-pair]')];
            return cards.length === pairs.length && pairs.every(pair => {
              const index = cards.findIndex(card => {
                const grade = card.parentElement?.querySelector('[data-wcag-grade]');
                const result = card.parentElement?.querySelector('[data-wcag-ratio]');
                const label = {AAA:'ĐẠT AAA', AA:'ĐẠT AA', 'AA Large':'CHỮ LỚN', FAIL:'KHÔNG ĐẠT'}[pair.grade];
                const visible = (el: Element) => el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true});
                return grade && result && visible(grade) && visible(result) && visible(card) &&
                  card.textContent?.trim() && getComputedStyle(card).color === pair.foreground &&
                  getComputedStyle(card).backgroundColor === pair.background &&
                  grade.getAttribute('data-wcag-grade') === pair.grade &&
                  grade.textContent === label && result.textContent === pair.displayed;
              });
              if (index < 0) return false;
              cards.splice(index, 1);
              return true;
            });
          }, { pairs: opts.expectedContrast, progress });
          if (!matches) {
            issues.unshift({code:'VENDOR_CONTRACT_ERROR', viewport:vp.label, progress, messageVi:'Màu chữ, màu nền, tỷ lệ hoặc phân hạng WCAG hiển thị không khớp cặp màu trong học liệu.'});
            break;
          }
        }
      }
      if (!pageErrors.length && opts.expectedCashflow) {
        await page.evaluate(() => (window as Window & {__seek?:(p:number)=>void}).__seek?.(1));
        if (!await page.evaluate(cashflowMatches,opts.expectedCashflow))
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,messageVi:'['+vp.label+'] Dòng tiền, lãi suất, hiện giá hoặc kết quả trên biểu đồ khác bảng nguồn.'});
      }
      if (!pageErrors.length && opts.expectedMarket) {
        await page.evaluate(() => (window as Window & {__seek?:(p:number)=>void}).__seek?.(1));
        if (!await page.evaluate(marketMatches, opts.expectedMarket))
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
            messageVi:'['+vp.label+'] Đường cung cầu, điểm cân bằng hoặc kết quả chính sách giá khác bảng nguồn.'});
      }
      if (!pageErrors.length && opts.expectedRelations) {
        await page.evaluate(() => (window as Window & {__seek?:(p:number)=>void}).__seek?.(1));
        if (!await page.evaluate(relationsMatch,opts.expectedRelations))
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
            messageVi:'['+vp.label+'] Đối tượng, hướng mũi tên hoặc nhãn quan hệ trên hình khác bảng nguồn.'});
      }
      if (!pageErrors.length && opts.expectedWhiteboard) {
        await page.evaluate(() => (window as Window & {__seek?:(p:number)=>void}).__seek?.(1));
        if (!await page.evaluate(whiteboardMatches, opts.expectedWhiteboard))
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
            messageVi:'['+vp.label+'] Nhãn hoặc hướng mũi tên của sơ đồ bảng trắng không khớp trích đoạn nguồn.'});
      }
      if (!pageErrors.length && opts.expectedGraph) {
        const match=await page.evaluate(async ref=>{
          if(ref.issue)return false;
          (window as unknown as {__seek?:(p:number)=>void}).__seek?.(1);
          await new Promise<void>(r=>requestAnimationFrame(()=>r()));
          return Array.from(document.querySelectorAll('svg[data-graph-algorithm]')).some(svg=>{
            if(!svg.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) || svg.getAttribute('data-graph-algorithm')!==ref.algorithm || svg.getAttribute('data-graph-directed')!==String(ref.directed))return false;
            const ids=Array.from(svg.querySelectorAll('[data-node-id]'),el=>el.getAttribute('data-node-id'));
            if(ids.length!==ref.nodes.length || !ref.nodes.every(n=>ids.includes(n)))return false;
            const drawn=Array.from(svg.querySelectorAll('[data-tree-edge]'));
            if(drawn.length!==ref.edges.length || !ref.edges.every(([a,b,w],i)=>{
              const line=drawn[i],weight=svg.querySelector('[data-edge-weight="'+i+'"]')?.textContent;
              return line.getAttribute('data-from')===a && line.getAttribute('data-to')===b && (w===undefined?weight===undefined:weight!==undefined && Number(weight)===w);
            }))return false;
            const figure=svg.parentElement;
            const order=figure?.querySelector('[data-visit-order]');
            if(!order?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) || !(order.textContent||'').startsWith('Thứ tự duyệt: '+ref.start) || JSON.parse(order.getAttribute('data-visit-order')||'[]')[0]!==ref.start)return false;
            const sequence=JSON.parse(order.getAttribute('data-visit-order')||'[]') as string[];
            if(order.textContent!=='Thứ tự duyệt: '+sequence.join(' → '))return false;
            if(ref.order)return JSON.stringify(sequence)===JSON.stringify(ref.order);
            if(!ref.distances)return false;
            const reachable=ref.nodes.filter(id=>ref.distances![id]!==null);
            if(sequence.length!==reachable.length || !reachable.every(id=>sequence.includes(id)) ||
               sequence.some((id,i)=>i>0 && ref.distances![sequence[i-1]]!>ref.distances![id]!))return false;
            const result=figure?.querySelector('[data-distances]');
            return !!result?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) && result.textContent==='Khoảng cách từ '+ref.start+': '+ids.map(id=>id+' = '+(ref.distances![id!]??'∞')).join(' · ');
          });
        },opts.expectedGraph);
        if(!match)issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,messageVi:'['+vp.label+'] Mô hình đồ thị, thuật toán hoặc khoảng cách cuối không khớp học liệu.'});
      }
      if (!pageErrors.length && opts.expectedMath) {
        const mismatches = await page.evaluate(async () => {
          const w = window as unknown as {__seek?:(p:number)=>void;__lectureCheckMath?:()=>string[]};
          if (!w.__lectureCheckMath) return [];
          try {
            w.__seek?.(1);
            await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
            const mismatches = w.__lectureCheckMath();
            const surface = (window as unknown as {__checkRootSurface?:()=>boolean}).__checkRootSurface;
            if (surface && !surface()) mismatches.push('MathViz.drawSurface3D');
            return mismatches;
          } catch {return ['MathViz'];}
        });
        for (const method of mismatches) issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
          messageVi:`[${vp.label}] ${method}: mô hình ở cuối cảnh không khớp dữ liệu hoặc hình học ở nguồn.`});
      }
      if (!pageErrors.length && opts.expectedScope) {
        if (/^\s*(?:trục (?:ngang|đứng|thời gian)|(?:hãy )?quan sát (?:hai trục|máy hiện sóng))/iu.test(opts.narration??'')) {
          const visible=await page.evaluate(async()=>{
            const win=window as unknown as {__seek?:(p:number)=>void};
            win.__seek?.(.05);
            await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
            const graphs=Array.from(document.querySelectorAll('svg[data-scope-scale]'));
            const readable=graphs.some(graph=>{
              if(!graph.getBoundingClientRect().width || !graph.getBoundingClientRect().height)return false;
              let opacity=1;
              for(let el:Element|null=graph;el;el=el.parentElement){
                const style=getComputedStyle(el);
                if(style.display==='none' || style.visibility==='hidden')return false;
                opacity*=Number(style.opacity);
              }
              return opacity>=.5;
            });
            win.__seek?.(.76);
            return readable;
          });
          if(!visible)issues.unshift({code:'VENDOR_NOT_RENDERED',viewport:vp.label,progress:.05,
            messageVi:`[${vp.label}] Lời mở đầu đang chỉ các trục nhưng máy hiện sóng còn bị ẩn. Hiện trục ngay và chỉ cho đường tín hiệu quét theo lời.`});
        }
        const labels=await page.locator('svg[data-scope-scale] text').allTextContents();
        for(const detail of oscilloscopeClaimIssues(labels.join('\n'),opts.expectedScope))
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:.76,messageVi:`[${vp.label}] ${detail}`});
      }
      if (/\bHanziViz\b/.test(opts.html)) {
        const packaged = new Set(hanziStrokeCharacters(opts.html));
        const errors = await page.locator('[data-hanzi-error]').evaluateAll(nodes =>
          nodes.map(node => node.getAttribute('data-hanzi-error')));
        const chars = await page.locator('[data-hanzi-char]').evaluateAll(nodes =>
          nodes.map(node => ({char: node.getAttribute('data-hanzi-char') || '', status: node.getAttribute('data-hanzi-status')})));
        for (const item of chars) {
          if (opts.hanziSource && !opts.hanziSource.includes(item.char)) errors.push('Chữ ' + item.char + ' thiếu trong nguồn của cảnh.');
          if (item.status === 'loading' || !packaged.has(item.char)) errors.push('Chưa xác nhận được dữ liệu nét ngoại tuyến cho ' + item.char);
        }
        for (const detail of new Set(errors)) issues.unshift({code:'VENDOR_CONTRACT_ERROR', viewport:vp.label,
          progress:.76, messageVi:'[' + vp.label + '] ' + detail});
      }
      if (!pageErrors.length && opts.html.includes('data-jump')) {
        const aligned = await page.evaluate(() => {
          (window as unknown as {__seek?: (p:number)=>void}).__seek?.(1);
          const groups = new Map<string, number[][]>();
          for (const node of document.querySelectorAll('svg circle[data-jump]')) {
            const box = node.getBoundingClientRect();
            if (!box.width || !box.height) continue;
            const id = node.getAttribute('data-jump')!;
            const group = groups.get(id) ?? [];
            group.push([box.x + box.width / 2, box.y + box.height / 2]);
            groups.set(id, group);
          }
          for (const points of groups.values()) {
            if (points.length !== 2 || Math.abs(points[0][0]-points[1][0]) > 1 ||
                Math.abs(points[0][1]-points[1][1]) < 1) return false;
          }
          return groups.size > 0;
        });
        if (!aligned) issues.unshift({code:'VENDOR_CONTRACT_ERROR', viewport:vp.label, progress:1,
          messageVi:'['+vp.label+'] Hai đầu mỗi bước nhảy phải có cùng hoành độ và khác tung độ. Kiểm tra circle[data-jump] sau khi áp dụng phép biến đổi.'});
      }
      // A tall SVG element can contain a tiny horizontal drawing. Compare
      // actual label positions on portrait, not the size of the CSS viewport.
      // Use the same evidence for generation, layout alternatives and export.
      if (opts.checkPortraitFill && !pageErrors.length) {
        // Other probes rewind the scene. Settle a late frame explicitly so
        // animations and portrait refits cannot hide a missing/undersized model.
        const motion=await page.evaluate(sampleMotionEvidence);
        for(const {phase,reason} of motionConflicts(motion)){
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:phase,
            messageVi:'['+vp.label+' · '+Math.round(phase*100)+'%] '+reason});
        }
        for (const progress of [.42,.86,.92]) {
          await page.evaluate(async (phase) => {
            (window as unknown as {__seek?:(p:number)=>void}).__seek?.(phase);
            await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
          }, progress);
          if (progress!==.42 && opts.narration) for(const detail of await page.evaluate(inspectTeachingEvidence,opts.narration)) {
            const messageVi='['+vp.label+'] '+detail;
            if(!issues.some(i=>i.messageVi===messageVi))
              issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress,messageVi});
          }
          const art=await page.evaluate<ArtworkSize|undefined>(measureArtwork);
          const svg=await page.evaluate(visibleSvgLabels);
          const html=await page.evaluate(visibleHtmlLabels);
          const canvas=progress===.86 ? await page.evaluate(visibleCanvasLabels) : [];
          const labels=[...svg,...html,...canvas.filter(l=>l.text.trim())];
          if(progress===.86){
            const errors=visualClaimDrift(opts.narration??'',labels.map(label=>label.text));
            if(gridMismatch(svg,await page.evaluate(mountedGridCounts)))
              errors.push('Số ô màu trong lưới khác tỷ lệ trên nhãn. Dựng các ô từ một số đếm duy nhất hoặc dùng thanh tỷ lệ.');
            if(opts.narration && contradictsUncertainty(opts.narration,labels))
              errors.push('Lời giảng chưa đủ bằng chứng kết luận nhưng hình khẳng định giá trị sai. Giữ đúng mức độ chắc chắn.');
            for(const detail of errors)issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress,messageVi:'['+vp.label+'] '+detail});
          }
          const tiny=labels.filter(t=>t.px<14);
          if(tiny.length && !issues.some(i=>i.viewport===vp.label && i.code==='ARTWORK_TOO_SMALL')){
            issues.unshift({code:'ARTWORK_TOO_SMALL',viewport:vp.label,progress,
              messageVi:'['+vp.label+'] Nhãn nhỏ hơn 14 px kể cả hình phụ: '+tiny.slice(0,5).map(t=>t.text+' ('+t.px+' px)').join(', ')+'. Tăng vùng vẽ hoặc tách chú thích ra ngoài, giữ đủ đơn vị.'});
          }
          if(art?.labelHeight!=null && art.labelHeight<14 &&
            !issues.some(i=>i.viewport===vp.label && i.code==='ARTWORK_TOO_SMALL')){
            issues.unshift({code:'ARTWORK_TOO_SMALL',viewport:vp.label,progress,
              messageVi:'['+vp.label+'] Chiều cao trung vị nhãn hình chỉ '+art.labelHeight.toFixed(1)+' px. Cần ít nhất 14 px. Chia mô hình dày thành các bước hoặc tăng vùng vẽ, giữ đủ đơn vị và nhãn.'});
          }
          if(art?.small && !issues.some(i=>i.viewport===vp.label && i.code==='ARTWORK_TOO_SMALL'))issues.unshift({code:'ARTWORK_TOO_SMALL',viewport:vp.label,progress,
            messageVi:'['+vp.label+'] Hình thực vẽ chỉ rộng '+Math.round(art.width*100)+'% và cao '+Math.round(art.height*100)+'% khung. Tăng vùng hình, thu khoảng trống của viewBox, tách ghi chú ra HTML. Giữ đúng tỷ lệ và dành chỗ cho phụ đề.'});
        }
        // Count the painted marks, not loops in a script or comments in the prompt.
        const mismatch = await page.evaluate(() => {
          for (const svg of document.querySelectorAll('.h5-body svg')) {
            const labels=Array.from(svg.querySelectorAll('text'),t=>t.textContent||'').join(' ');
            const claims=Array.from(labels.matchAll(/\b(\d+)\s+ô(?=\s|$|[.,])/giu),m=>+m[1]);
            if (claims.length>=2 && !/mỗi ô|1 ô\s*=|minh họa|ví dụ|tượng trưng/i.test(labels)) {
              const cells=Array.from(svg.querySelectorAll('rect')).filter(el=>{
                const r=el.getBoundingClientRect();
                return r.width>1 && r.height>1 && Math.max(r.width,r.height)/Math.min(r.width,r.height)<1.6;
              });
              if (cells.length>=16 && Math.max(...claims)>cells.length)
                return 'Nhãn số ô vượt số ô được vẽ. Ghi số đối tượng theo đơn vị thật và chú giải tỷ lệ, hoặc vẽ đủ từng ô.';
            }
            if (!/bó|que tính|que rời/i.test(labels+' '+svg.parentElement?.textContent)) continue;
            const sticks=Array.from(svg.querySelectorAll('rect')).map(el=>el.getBoundingClientRect())
              .filter(r=>r.width>=1 && r.height>5*r.width && r.height>=20);
            if (sticks.length<10 || sticks.length>120) continue;
            for (let i=0;i<sticks.length;i++) for (let j=0;j<i;j++) {
              const a=sticks[i], b=sticks[j];
              if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>.25*Math.min(a.width,b.width) &&
                  Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.7*Math.min(a.height,b.height))
                return 'Các que tính đang chồng nhau. Đặt mười que liền hàng có khe hở để trẻ đếm từng que.';
            }
          }
        });
        if (mismatch) issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,messageVi:'['+vp.label+'] '+mismatch});
      }
      if (opts.checkPortraitFill && vp.label==='9:16' && !pageErrors.length) {
        const flat = await page.evaluate(()=>{
          const body=document.querySelector('.h5-stage .h5-body');
          const svg=body?.querySelector('svg[data-semantic-svg]');
          if (!body || !svg || body.querySelectorAll('svg[data-semantic-svg]').length!==1) return false;
          const rest=body.cloneNode(true) as Element;
          rest.querySelectorAll('svg,.st-caption,script,style').forEach(n=>n.remove());
          if (rest.textContent?.trim() || rest.querySelector('canvas,img,table')) return false;
          const labels=Array.from(svg.querySelectorAll('text')).map(t=>t.getBoundingClientRect()).filter(r=>r.width>0);
          const bounds=svg.getBoundingClientRect();
          if (labels.length>=3 && bounds.width<innerWidth*.63 && bounds.height<innerHeight*.30) return true;
          if (labels.length<6) return false;
          const height=Math.max(...labels.map(r=>r.bottom))-Math.min(...labels.map(r=>r.top));
          return height < innerHeight*.20 && svg.getBoundingClientRect().width>innerWidth*.7;
        });
        if(flat) issues.unshift({code:'PORTRAIT_READABILITY',viewport:vp.label,progress:1,
          messageVi:'[9:16] Sơ đồ chính hoặc vùng nhãn bị thu quá nhỏ trên màn hình dọc. Xếp các nhóm theo chiều dọc và cập nhật đường nối trong khung dọc, hoặc tách diễn giải sang HTML bên dưới.'});
      }
      if (!pageErrors.length && opts.expectedSticks?.length) {
        const actual = await page.evaluate(()=>Array.from(document.querySelectorAll('[data-stick-total]'))
          .filter(el=>el.getBoundingClientRect().width>0 && el.getBoundingClientRect().height>0)
          .map(el=>{
            const bands=Array.from(el.querySelectorAll('b'));
            const total=el.querySelectorAll('span').length;
            if(bands.length!==Math.floor(total/10)||bands.some(b=>b.parentElement?.querySelectorAll('span').length!==10))return -1;
            return total;
          }));
        countedSticks.push(vp.label+' '+actual.map(n=>Math.floor(n/10)+' bó × 10 + '+n%10+' que rời').join(' | '));
        if (actual.length!==opts.expectedSticks.length || actual.some((n,i)=>n!==opts.expectedSticks![i])) {
          issues.unshift({code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:1,
            messageVi:'['+vp.label+'] Cần đúng số que theo thứ tự các nhóm trong đề ('+opts.expectedSticks.join(', ')+
              '). Đã đếm được ('+actual.join(', ')+'). Dùng MathViz.countingSticks riêng từng nhóm, không nhân bản hình.'});
        }
      }
      if (!pageErrors.length && opts.requiredVendorMethod) {
        const vendorMounted = await page.evaluate(() => {
          const proof = (window as unknown as {__lectureVendorMounted?: () => boolean}).__lectureVendorMounted;
          return Boolean(proof?.());
        });
        if (!vendorMounted) issues.unshift({
          code:'VENDOR_NOT_RENDERED',viewport:vp.label,progress:.76,
          messageVi:`[${vp.label}] ${opts.requiredVendorMethod} chưa dựng được mô hình nhìn thấy trong cảnh.`,
        });
      }
      page.off('pageerror', onPageError);
      if (pageErrors.length) {
        // A vendor can record a specific data error and then throw during startup, before geometry checks run.
        const contractErrors = await page.evaluate(() => {
          const errors = (window as unknown as {__H5_CONTRACT_ERRORS__?:unknown}).__H5_CONTRACT_ERRORS__;
          return Array.isArray(errors) ? errors.slice(0,2).map(String) : [];
        });
        for (const detail of contractErrors) issues.unshift({
          code:'VENDOR_CONTRACT_ERROR',viewport:vp.label,progress:0,
          messageVi:`[${vp.label}] Lỗi hợp đồng dữ liệu thư viện: ${detail}`,
        });
        issues.unshift({
          code: 'JS_RUNTIME_ERROR', viewport: vp.label, progress: errorsAtLoad ? 0 : 0.76,
          messageVi: `[${vp.label}] Lỗi JavaScript lúc chạy: ${pageErrors[0].slice(0, 140)}`,
        });
      }
      if (issues.some(issue => issue.code === 'JS_RUNTIME_ERROR')) break;
    }

    // Deduplicate identical messages
    const seen = new Set<string>();
    const deduped = issues.filter((iss) => {
      const key = `${iss.code}:${iss.viewport}:${iss.messageVi}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return {
      ok: deduped.length === 0,
      durationMs: Date.now() - t0,
      issues: deduped.slice(0, 6),
      screenshot169Base64,
      filmstrip169Base64,
      visibleFrameLabels,
      motionDeltaPct,
      countedSticks:countedSticks.length===viewports.length&&!deduped.length?countedSticks:undefined,
      readingTimeCheck,
    };
  } catch {
    // Never break generation if Chromium transiently crashes — degrade gracefully
    return unavailableBrowserResult(Date.now() - t0);
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
    pool.activeChecks = Math.max(0, pool.activeChecks - 1);
    if (browser) leases.release(browser);
    pool.completedChecks = (pool.completedChecks || 0) + 1;
    if (pool.activeChecks === 0 && pool.completedChecks >= MAX_CHECKS_BEFORE_RECYCLE) {
      pool.completedChecks = 0;
      await closeBrowserH5Verifier().catch(() => {});
    } else {
      scheduleIdleClose();
    }
  }
}
