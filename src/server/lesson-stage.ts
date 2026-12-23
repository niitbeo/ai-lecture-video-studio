import {calculationChain} from '@/core/lesson/calculation-chain';
import {knowledgePlan} from '@/core/lesson/steps';
import {scopeSourceAssets} from '@/core/source-validation';
import type {VideoBeat} from '@/core/video-dsl';
import {lessonFacts,bindLessonFacts} from '@/core/lesson-facts';
import {narrationIssues} from '@/core/lesson-contract';
import {factConflicts} from '@/core/lesson-evidence';
import {visualClaimDrift} from '@/core/lesson-claims';
import {openingIssue} from '@/core/lesson-presentation';
import {scopeErrors} from '@/core/lesson-checks';

// Only source material supplied by the caller may authorize facts. A quote
// invented by the model must not become its own source.
export function scopedTeachingFacts(assets:Parameters<typeof scopeSourceAssets>[0],beat:Partial<VideoBeat>){
  if(!assets.length||beat.sourceRef!=null&&typeof beat.sourceRef!=='string')return '';
  const scoped=scopeSourceAssets(assets,beat.sourceRef);
  if(scoped.issues.length)return '';
  const quote=typeof beat.sourceExcerpt==='string'?beat.sourceExcerpt.trim():'';
  // A snippet cannot remove constraints from a short cited problem.
  if(scoped.text.length<=8000)return scoped.text;
  if(!quote)return '';
  const start=scoped.text.indexOf(quote);
  if(start<0||start!==scoped.text.lastIndexOf(quote))return '';
  // Keep the complete paragraph containing the quote. A cropped excerpt
  // cannot turn an exercise with extra constraints into a simpler model.
  const begin=scoped.text.lastIndexOf('\n\n',start);
  const end=scoped.text.indexOf('\n\n',start+quote.length);
  const paragraph=scoped.text.slice(begin<0?0:begin+2,end<0?undefined:end);
  return paragraph.length<=8000?paragraph:'';
}

export function prepareTeachingStage(
  prompt:string, beats:Partial<VideoBeat>[], open:boolean,
  sourceFor?:(beat:Partial<VideoBeat>)=>string,
){
  const global=open?lessonFacts(prompt):undefined;
  const errors:string[]=[];
  const bindings:string[][]=[];
  const scenes=beats.map((draft,i)=>{
    if(!draft||typeof draft!=='object'||Array.isArray(draft))
      throw new Error('Cảnh '+(i+1)+' thiếu cấu trúc dữ liệu.');
    const source=open?prompt:sourceFor?.(draft)??'';
    const facts=global??lessonFacts(source);
    const {beat,used,missing,issues:bindingIssues}=bindLessonFacts(draft,facts);
    bindings.push(used);
    const issues=new Set<string>(bindingIssues);
    if(!open&&sourceFor&&!source.trim()&&typeof draft.sourceRef==='string'&&
       /\.(?:pdf|docx?|pptx?|txt|md)(?!\p{L})/iu.test(draft.sourceRef)&&
       [draft.narration,draft.title,...(Array.isArray(draft.diagramLabels)?draft.diagramLabels:[])].some(s=>typeof s==='string'&&/\d/u.test(s)))
      issues.add('Không đối chiếu được số liệu với đoạn nguồn đã dẫn. Kiểm tra tên tài liệu và chỉ rõ trang, mục hoặc trích đoạn duy nhất.');
    if(missing.length)issues.add('Thiếu dữ kiện có căn cứ cho '+missing.join(', ')+'.');
    const line=typeof beat.narration==='string'?beat.narration.trim():'';
    if(open && facts.breakEven && !/\bTK\s*\d+|kế toán|định khoản|bút toán/iu.test(source)
      && /\bTK\s*\d+|bút toán|định khoản/iu.test([line,beat.title,beat.visualConcept].join(' ')))
      issues.add('Không mở rộng bài toán sản lượng sang tài khoản hoặc bút toán chưa được đề yêu cầu.');
    if(!line)issues.add('Thiếu lời giảng.');
    if(i===0&&open)for(const issue of openingIssue(prompt,line))issues.add(issue);
    const speech=open||source?narrationIssues(source,[line]):scopeErrors([line]);
    for(const issue of speech)issues.add(issue.replace(/^Cảnh 1\. /,''));
    if(beat.diagramLabels!=null&&(!Array.isArray(beat.diagramLabels)||beat.diagramLabels.some(v=>typeof v!=='string')))
      issues.add('Nhãn hình phải là danh sách chuỗi văn bản.');
    const labels=Array.isArray(beat.diagramLabels)?beat.diagramLabels.filter(s=>typeof s==='string'):[];
    for(const issue of visualClaimDrift(line,labels,source))issues.add('Nhãn hình — '+issue);
    if(open&&facts.breakEven&&!/đóng cửa|mở xưởng|ngừng (?:sản xuất|hoạt động)|chi phí (?:cơ hội|tránh được)/iu.test(source)
       &&/đóng mở|mở lợi hơn đóng|đóng cửa|chi phí tránh được|ngừng sản xuất/iu.test(line))
      issues.add('Giữ đúng phạm vi hòa vốn. Đề không cho chi phí tránh được để bàn quyết định đóng hay mở xưởng.');
    const brief=[beat.visualConcept,beat.animationAction,'keyTakeaway' in beat?beat.keyTakeaway:null]
      .filter((s):s is string=>typeof s==='string');
    const chain=calculationChain(source,line);
    if(chain?.error)issues.add(chain.error);
    const knowledge=knowledgePlan(source,{title:String(beat.title??''),narration:line},[...labels,...brief]);
    for(const issue of knowledge.issues)issues.add(issue);
    for(const issue of factConflicts(source,brief))issues.add('Mô tả hình — '+issue);
    for(const issue of factConflicts(source,[String(beat.title??''),...labels]))issues.add('Nhãn hình — '+issue);
    for(const issue of issues)errors.push('Cảnh '+(i+1)+' — '+issue);
    return beat;
  });
  return {scenes,errors,bindings};
}
