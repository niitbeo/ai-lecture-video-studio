import type {GenerateH5Result} from './h5-generator';
import {compositionSimilarity,fingerprintH5Composition} from '@/core/visual-composition';
import {verifyH5InBrowser,type VerifyH5InBrowserOptions} from './browser-h5-verifier';
import {extractUsedSimEngines,reflowRepeatedWidget,redirectRepeatedLayout,type BeatVarietyPlan} from '@/core/episode-visual-variety';
import {inspectRenderedPresentation,sameTeachingLayout} from './presentation-render-audit';
import {panelAlternatives,retainsArtwork,samePanelLayout,type ScreenLayouts} from './presentation-layout';

type Verification=Omit<VerifyH5InBrowserOptions,'html'>;

/** Resolve ambiguous markup after plugins mount. Alternatives only rearrange
 * two complete panels. Never accept a clipped, unchanged, or repeated result. */
async function diversifyPanels(
  first:GenerateH5Result, references:string[], verification:Verification,
  renderedRepeat:(html:string)=>Promise<unknown>,
):Promise<GenerateH5Result|undefined>{
  const {themeId,artStyleId,brandPaletteId}=verification;
  const inspect=async(html:string)=>(await inspectRenderedPresentation(html,{themeId,artStyleId,brandPaletteId})).layout;
  const layout=await inspect(first.h5Html);
  if(!layout)return;
  const previous:ScreenLayouts[]=[];
  for(const html of references){
    const other=await inspect(html);
    if(other)previous.push(other);
  }
  if(!previous.some(other=>samePanelLayout(layout,other))){
    return previous.length===references.length && layout.wide.readable && layout.portrait.readable ? first : undefined;
  }
  for(const html of panelAlternatives(first.h5Html,layout)){
    const next=await inspect(html);
    if(!next?.wide.readable || !next.portrait.readable ||
        !retainsArtwork(layout,next) ||
        next.wide.family!==layout.wide.family || next.portrait.family!==layout.portrait.family ||
        next.wide.placement===layout.wide.placement || next.portrait.placement===layout.portrait.placement ||
        previous.some(other=>samePanelLayout(next,other)))continue;
    const audit=await verifyH5InBrowser({...verification,html,checkBothAspectRatios:true,checkPortraitFill:true});
    if(audit.ok && !audit.skipped && !await renderedRepeat(html))
      return {...first,h5Html:html,browserAudit:audit};
  }
  return {...first,warningVi:[first.warningVi,'Hai cảnh có bố cục tương tự. Giữ bản đã kiểm tra vì chưa có phương án thay thế đạt ở cả hai tỷ lệ.'].filter(Boolean).join(' ')};
}

/** HTML may be a nearly empty plugin mount. Ask for one alternative view, but
 * never lose an already verified scene on the strength of a tag count alone.
 * Fixed renderers, SVG geometry and browser duplicates keep their hard checks. */
export async function diversifyHtmlLayout(
  first:GenerateH5Result, plan:BeatVarietyPlan|undefined,
  generate:(next:BeatVarietyPlan)=>Promise<GenerateH5Result>,
  renderedRepeat:(html:string)=>Promise<unknown>,
  verification?:Verification,
  layoutHistory?:ReadonlyMap<string,string>,
):Promise<GenerateH5Result>{
  if(!plan?.priorCompositions?.length || plan.continuityFromBeatId || first.usedFallback)return first;
  const prior=plan.priorCompositions;
  function matches(html:string){
    const fp=fingerprintH5Composition(html);
    if (!fp) return;
    const hits=prior.filter(p=>compositionSimilarity(fp,p.fingerprint)>=.92);
    if (!hits.length) return;
    return {kind:fp.kind,local:hits.some(p=>!p.otherLesson),hits};
  }
  const initial=matches(first.h5Html);
  let repeatedGrid:string|undefined;
  // A recap can repeat the exact plugin even when wrapper and panel order differ.
  // A dedicated renderer required by the lesson still takes priority.
  const engines=extractUsedSimEngines(first.h5Html);
  const used=plan.teachingPurposeVi?.startsWith('Tổng hợp') && plan.teachingDesign?.interaction==='none'
    ? new Set(plan.priorScenes?.flatMap(s=>extractUsedSimEngines(s.html))) : new Set<string>();
  const reused=engines.find(e=>used.has(e) && e!==plan.teachingDesign?.engine);
  if(verification && layoutHistory && (!process.env.VITEST || verification.forceRun)){
    if(plan.teachingDesign?.interaction && plan.teachingDesign.interaction!=='none')return first;
    const local=new Map(plan.priorScenes?.map(s=>[s.beatId,s.html]));
    // Different SVGs, plugin mounts and markup can result in the same two panels.
    // Compare every local sibling, then a bounded sample from other lessons.
    const siblings=prior.filter(h=>!h.otherLesson).flatMap(h=>local.get(h.beatId)??[]);
    const recent=(initial?.hits??[]).filter(h=>h.otherLesson).flatMap(h=>layoutHistory.get(h.beatId)??[]);
    const refs=[...new Set([...siblings,...[...new Set([...recent,...Array.from(layoutHistory.values()).slice(0,4)])].slice(0,6)])];
    if(siblings.length){
      const inspect=(html:string)=>inspectRenderedPresentation(html,verification);
      const current=await inspect(first.h5Html).catch(()=>undefined);
      if(current && (current.modelSet || current.artwork?.grid || current.artwork?.pairedBars))for(const sibling of siblings){
        const other=await inspect(sibling).catch(()=>undefined);
        if(other && sameTeachingLayout(current,other)){
          repeatedGrid=current.modelSet || current.artwork?.grid || current.artwork?.pairedBars;
          break;
        }
      }
    }
    if(refs.length && !repeatedGrid && !reused){
      const result=await diversifyPanels(first,refs,verification,renderedRepeat).catch(()=>undefined);
      if(result && (result.h5Html!==first.h5Html || !initial?.local))return result;
      // Compiled lessons share the same scaffolding. Only skip a paid
      // alternative after measuring every reference and both viewports.
      if(result===first && initial?.kind==='html-structure' && first.browserAudit?.ok &&
         !first.browserAudit.skipped && first.h5Html.includes('data-lesson-compiler="1"') &&
         !await renderedRepeat(first.h5Html))return first;
    }
    // An empty mount, different visual forms, or unavailable measurement
    // does not justify paying for a redraw based on HTML tags alone.
    if(!reused && !repeatedGrid && !initial?.local)return first;
  }
  if((!reused && !repeatedGrid && initial?.kind!=='html-structure')||first.compiledFromDsl)return first;
  // Parallel scenes in the same wave did not yet see one another during
  // generation. A simple widget has a lossless layout alternative.
  const arranged=reused||repeatedGrid?first.h5Html:reflowRepeatedWidget(first.h5Html,plan);
  if(verification && arranged!==first.h5Html){
    const browserAudit=await verifyH5InBrowser({...verification,html:arranged,checkBothAspectRatios:true}).catch(()=>undefined);
    if(browserAudit?.ok && !browserAudit.skipped && !await renderedRepeat(arranged)){
      return {...first,h5Html:arranged,browserAudit};
    }
  }
  let other:GenerateH5Result;
  try {
    const alternative=redirectRepeatedLayout(plan,first.h5Html);
    if(reused){
      alternative.varietyPromptVi+=' Kết bài đã lặp '+reused+'. Thay bảng có sẵn bằng phép kiểm chứng ngược trực quan với chính dữ kiện của đề. Giữ thư viện bắt buộc nếu có.';
    }
    if(repeatedGrid){
      alternative.varietyPromptVi+=' Đã có bố cục '+repeatedGrid+' trong bài. Giữ dữ kiện và đơn vị, thể hiện thao tác hiện tại bằng một phép kiểm tra ngược, thước tỷ lệ hoặc phân nhóm. Không chỉ đảo vị trí các khung. Nếu bắt buộc phải dùng lưới theo đề thì giữ đúng mô hình.';
    }
    other=await generate(alternative);
  } catch {
    return {...first,warningVi:[first.warningVi,'Chưa tạo được bố cục thay thế. Cấu trúc HTML có thể lặp.'].filter(Boolean).join(' ')};
  }
  const next=matches(other.h5Html);
  // A common HTML scaffold in another lesson is preferable to an identical
  // scaffold in the same lesson. Keep the rendered and SVG checks hard.
  const improvesLocal = initial?.local && next?.kind==='html-structure' && !next.local;
  const stillRepeated=repeatedGrid && await inspectRenderedPresentation(other.h5Html,verification)
    .then(a=>a.modelSet===repeatedGrid || a.artwork?.grid===repeatedGrid || a.artwork?.pairedBars===repeatedGrid || !a.measurable).catch(()=>true);
  const keepFirst=(reused && extractUsedSimEngines(other.h5Html).includes(reused)) || stillRepeated || other.usedFallback || other.browserAudit?.ok===false || other.groundingAudit?.ok===false ||
    (next && !improvesLocal) || await renderedRepeat(other.h5Html);
  const selected=keepFirst?first:other;
  const usage={...selected.usage};
  for(const k of ['inputTokens','outputTokens','cachedInputTokens','thinkingTokens','totalTokens','costUsd','costVnd'] as const){
    usage[k]=(first.usage[k]??0)+(other.usage[k]??0);
  }
  return {...selected,usage,warningVi:keepFirst?
    [first.warningVi,'Đã thử bố cục khác, vẫn cần xem lại cấu trúc HTML.'].filter(Boolean).join(' '):
    improvesLocal ? [other.warningVi,'Cấu trúc HTML gần giống một bài khác.'].filter(Boolean).join(' ') : selected.warningVi};
}
