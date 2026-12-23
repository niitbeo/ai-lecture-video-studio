import {createHash} from 'node:crypto';
import type {VideoBeat} from '@/core/video-dsl';

// A versioned dependency marker, not an approval. Stored inside the H5 so it
// survives the job runner, project repository and older JSON readers. Exclude
// changes to aspect ratio, TTS duration and palette (reflowed by the player).
type Content=Pick<VideoBeat,'title'|'narration'|'diagramLabels'|'sourceRef'>;
const normalize=(s?:string)=>s?.normalize('NFC').trim().replace(/\s+/gu,' ')??'';
function key(beat:Content,source?:string){
  return createHash('sha256').update(JSON.stringify([
    normalize(beat.title),normalize(beat.narration),beat.diagramLabels?.map(normalize)??[],
    normalize(beat.sourceRef),normalize(source),
  ])).digest('hex');
}
const marker=/<!--lecture-input-v1:([a-f0-9]{64})-->/;
export function bindRenderedLesson(html:string,beat:Content,source?:string){
  const stamp='<!--lecture-input-v1:'+key(beat,source)+'-->';
  const clean=html.replace(new RegExp(marker.source,'g'),'');
  return clean.replace(/$|<\/body\s*>/i,token=>stamp+token);
}

export function staleLesson(html:string,beat:Content,source?:string){
  const saved=marker.exec(html);
  // Prior projects continue through the existing speech, source and visual checks.
  return !!saved&&saved[1]!==key(beat,source);
}

