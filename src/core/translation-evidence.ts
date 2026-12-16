/** An explicit bilingual definition can be checked without asking another model to translate it. */
interface TranslationPair { term:string; meaning:string; quotation:string }

const plain = (s:string) => s.normalize('NFC').toLowerCase().replace(/[ \t]+/g,' ').trim();
const escaped = (s:string) => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

function pairsIn(text:string): TranslationPair[] {
  const pairs: TranslationPair[]=[];
  // Quotes delimit each side, including multi-word meanings and diacritics.
  const pattern=/[“"]([^"“”\n]{1,240})[”"]\s*(?:(?:có\s+)?nghĩa là|dịch là|means|=)\s*[“"]([^"“”\n]{1,240})[”"]/giu;
  const normalized=text.normalize('NFC');
  for(const m of normalized.matchAll(pattern)){
    const before=normalized.slice(Math.max(0,m.index!-60),m.index);
    if(/(?:ví dụ sai|dịch sai|incorrect|không dịch|sai)\s*[:：]?\s*$/iu.test(before))continue;
    if(/^\s*(?:là sai|is incorrect|is wrong)(?![\p{L}])/iu.test(normalized.slice(m.index!+m[0].length))) continue;
    pairs.push({term:plain(m[1]),meaning:plain(m[2]),quotation:m[0]});
  }
  return pairs;
}

export function citedSentences(text:string, ref?:string):string {
  if(!ref || !/\bcâu\s+\d/iu.test(ref))return text;
  // ICU keeps a lower-case variable following a period in the preceding sentence.
  // A stand-alone equation after a sentence is a separate source reference.
  const segmenter = new Intl.Segmenter('vi',{granularity:'sentence'});
  const sentences = text.split(/(?<=[.!?])\s+(?=\p{L}\s*=)/u)
    .flatMap(part => Array.from(segmenter.segment(part), item => item.segment.trim()).filter(Boolean));
  const selected=new Set<number>();
  for(const m of ref.matchAll(/\bcâu\s+(\d+)(?:\s*[-–—]\s*(\d+))?/giu)){
    const first=Number(m[1]),last=Number(m[2]??m[1]);
    if(first<1 || first>last || last>sentences.length) return '';
    for(let i=first;i<=last;i++)selected.add(i-1);
  }
  return Array.from(selected,i=>sentences[i]).join('\n');
}

export function translationEvidence(document:string, citedPage:string, claim:string, ref?:string, headings?:string) {
  const issues=new Set<string>(), anchors=new Set<string>(), shortWords=new Set<string>();
  const known=pairsIn(document);
  if(!known.length) return {issues,anchors,shortWords};
  const scoped=citedSentences(citedPage,ref);
  const cited=scoped===document?known:pairsIn(scoped);
  const definitions=new Map<string,TranslationPair[]>();
  const variants=new Map<string,string>();
  for(const pair of known){
    const meanings=definitions.get(pair.term)??[];
    meanings.push(pair);
    definitions.set(pair.term,meanings);
    const affirmative=pair.term.replace(/\b(?:do(?:es)? not|did not|not|never)\s+/gu,'').trim();
    if(affirmative!==pair.term) variants.set(affirmative,pair.term);
  }
  let text=plain(claim);
  if (headings) {
    // A card may put the source sentence in its heading and the explicitly labelled meaning in SVG.
    const terms = [...definitions.keys(), ...variants.keys()].filter(term =>
      new RegExp('(?<![\\p{L}\\p{N}])' + escaped(term) + '(?![\\p{L}\\p{N}])', 'u').test(plain(headings)));
    if (terms.length === 1) {
      for (const label of plain(claim).matchAll(/(?:nghĩa tiếng việt(?: chuẩn)?|bản dịch đúng)\s*[:：]?\s*[“"]([^“”"\n]{1,240})[”"]/gu)) {
        text += ' ' + terms[0] + ' nghĩa là “' + label[1] + '”.';
      }
    }
  }
  for(const term of new Set([...definitions.keys(),...variants.keys()])){
    if(!text.includes(term))continue;
    const relation=new RegExp('(?<![\\p{L}\\p{N}_])'+escaped(term)+'[”"]?\\s+(?:(?:có\\s+)?nghĩa là|dịch là|means|là|=)\\s*[“"]?','gu');
    // The equals sign also occurs with no surrounding whitespace on lesson cards.
    const compact=new RegExp('(?<![\\p{L}\\p{N}_])'+escaped(term)+'[”"]?=\\s*[“"]?','gu');
    for(const m of [...text.matchAll(relation),...text.matchAll(compact)]){
      const after=text.slice(m.index!+m[0].length);
      const matches=(pairs:TranslationPair[])=>pairs.filter(p=>p.term===term&&after.startsWith(p.meaning)&&
        !/^[\p{L}\p{M}\p{N}_]/u.test(after.slice(p.meaning.length)));
      const onPage=matches(cited);
      if(onPage.length){
        for(const pair of onPage){
          anchors.add(pair.quotation);
          for(const word of (pair.term+' '+pair.meaning).match(/[\p{L}\p{M}\p{N}]+/gu)??[])
            if(word.length<4)shortWords.add(word);
        }
      } else if(matches(known).length) issues.add(`Cặp dịch “${term}” nằm ngoài phần nguồn được dẫn.`);
      else {
        const actual=after.split(/[”"\n.;!?]/u)[0].slice(0,80);
        issues.add(`Cần đối chiếu cặp dịch “${term}” → “${actual}” với trích dẫn gốc.`);
      }
    }
  }
  return {issues,anchors,shortWords};
}
