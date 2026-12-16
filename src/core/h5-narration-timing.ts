type Cue = {text:string; startMs:number; endMs:number};
type Anchor = {phrase:string; edge?:'start'|'end'; progress:number};

// Serialized into each frame. Use the same subtitle clock in Studio, LMS and the renderer.
function installNarrationTiming(cues: Cue[], durationMs: number) {
  const normalize = (value: string) => value.normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
  const parts = cues.map(cue => normalize(cue.text));
  const text = parts.join(' ');
  let offset = 0;
  const ranges = parts.map((part,i) => {
    const start = offset;
    offset += part.length + 1;
    return {start, end:start + part.length, begin:cues[i].startMs / durationMs, finish:cues[i].endMs / durationMs};
  });
  function phraseWindow(phrase: string) {
    if (typeof phrase !== 'string') return;
    const needle = normalize(phrase);
    if (!needle) return;
    let found = -1;
    for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
      if ((/[\p{L}\p{N}_]/u.test(needle[0]) && /[\p{L}\p{N}_]/u.test(text[i-1] || '')) ||
          (/[\p{L}\p{N}_]/u.test(needle.at(-1)!) && /[\p{L}\p{N}_]/u.test(text[i + needle.length] || ''))) continue;
      if (found !== -1) return;
      found = i;
    }
    if (found < 0) return;
    const first = ranges.find(r=>r.end > found);
    const last = ranges.find(r=>r.end >= found + needle.length);
    if (first && last) return {start:first.begin, end:last.finish};
  }
  function track(anchors: Anchor[]) {
    const identity = (p:number) => p;
    if (!cues.length) return identity;
    const points = [{at:0, value:0}];
    function invalid(phrase: unknown) {
      const win = window as unknown as {__H5_CONTRACT_ERRORS__?:string[]};
      (win.__H5_CONTRACT_ERRORS__ ??= []).push('Mốc đồng bộ cần cụm lời giảng duy nhất, đúng thứ tự: ' + String(phrase ?? ''));
      return identity;
    }
    if (!Array.isArray(anchors)) return invalid('');
    for (const anchor of anchors) {
      if (!anchor || typeof anchor !== 'object') return invalid('');
      const range = phraseWindow(anchor.phrase);
      const at = range?.[anchor.edge ?? 'start'];
      const previous = points[points.length-1];
      if (at === undefined || at < previous.at || !Number.isFinite(anchor.progress) ||
          anchor.progress < 0 || anchor.progress > 1 || (points.length > 1 && at === previous.at && previous.value !== anchor.progress)) {
        return invalid(anchor.phrase);
      }
      if (at === previous.at) previous.value = anchor.progress;
      else points.push({at, value:anchor.progress});
    }
    if (points[points.length-1].at < 1) points.push({at:1,value:1});
    return (p:number) => {
      if (!(p > 0)) return points[0].value;
      for (let i=1;i<points.length;i++) {
        const right = points[i];
        if (p <= right.at) {
          const left = points[i-1];
          return left.value + (right.value-left.value) * (p-left.at) / (right.at-left.at);
        }
      }
      return points[points.length-1].value;
    };
  }
  Object.assign(window, {LectureTiming:{text, phraseWindow, track}});
}

export function h5NarrationTimingScript(cues: Cue[], durationMs: number): string {
  const payload = JSON.stringify(cues.map(({text,startMs,endMs}) => ({text,startMs,endMs}))).replace(/</g,'\\u003c');
  return '<script id="alv-narration-timing">(function(){var __name=function(fn){return fn;};(' +
    installNarrationTiming.toString() + ')(' + payload + ',' + (Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 1) + ');})();</script>';
}

export function usesNarrationTiming(html: string): boolean {
  return /\bLectureTiming\b|\bAlgoViz\s*\.\s*arraySort\b/.test(html);
}
