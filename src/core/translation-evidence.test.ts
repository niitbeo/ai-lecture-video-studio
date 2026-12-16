import {describe,expect,it} from 'vitest';
import {translationEvidence} from './translation-evidence';
import {auditH5Grounding,verifyStoryboardGrounding} from './source-grounding';
import {createStarterReelProject,narrationForVoice,VOICE_OPTIONS} from './video-dsl';

const en='She has not finished yet', vi='Cô ấy vẫn chưa hoàn thành';
const pair='“'+en+'” nghĩa là “'+vi+'”';
const source='“Hello” nghĩa là “Xin chào”. '+pair+'.';
const claim=en+' có nghĩa là '+vi+'.';
describe('explicit source translation pairs',()=>{
  it('binds a two-sided match to its cited sentence and preserves short words, case and accents',()=>{
    const result=translationEvidence(source,source,claim.normalize('NFD'),'Câu 2');
    expect([...result.issues]).toEqual([]);
    expect([...result.anchors]).toEqual([pair]);
    expect(result.shortWords.has('not')).toBe(true);
    for(const ref of ['Câu 1','Câu 3','Câu 2–1'])expect(translationEvidence(source,source,claim,ref).issues.size).toBe(1);
  });
  it('flags a changed side even if the correct pair also appears, and never credits a warning as a definition',()=>{
    for(const altered of [claim.replace('not ',''),claim.replace('chưa','đã'),claim.replace('thành','thànhx')]){
      expect(translationEvidence(source,source,claim+' '+altered).issues.size).toBe(1);
      expect(auditH5Grounding({sourceText:source,html:'<p>'+altered+'</p>',mode:'strict-source'}).ok).toBe(false);
    }
    expect(translationEvidence('Sai: '+pair,'Sai: '+pair,claim).anchors.size).toBe(0);
  });
  it('checks the quoted meaning on a slide headed by one source example', () => {
    const card = '<h1>Ví dụ: '+en+'</h1><svg><text>NGHĨA TIẾNG VIỆT CHUẨN</text><text>“'+vi+'”</text></svg>';
    const check = (html:string) => auditH5Grounding({sourceText:source,html,mode:'strict-source'}).ok;
    expect(check(card)).toBe(true);
    expect(check(card.replace(vi,'Cô ấy đã hoàn thành'))).toBe(false);
    expect(check(card+'<!-- '+claim.replace('chưa','đã')+' -->')).toBe(true);
  });
  it('selects the saved narration for each installed voice language', () => {
    const beat={...createStarterReelProject().beats[0],narration:'VI',narrationEn:'EN',narrationZh:'ZH',narrationJa:'JA'};
    for(const voice of VOICE_OPTIONS) {
      expect(narrationForVoice(beat,voice.id)).toEqual(voice.lang.toUpperCase());
      expect(narrationForVoice({...beat,narrationJa:' ',narrationEn:'',narrationZh:''},voice.id)).toEqual('VI');
    }
  });
  it('resolves the named document before a shared page number and checks visible H5 text separately',()=>{
    const p=createStarterReelProject();
    const beat={...p.beats[0],sourceRef:'other.txt (Trang 1)',title:'Example',narration:claim,sourceAnchor:pair,diagramLabels:[]};
    const assets=[{id:'a',kind:'document' as const,mimeType:'text/plain',sizeBytes:100,name:'lesson.txt',extractedText:'[Trang 1]\n'+source},
      {id:'b',kind:'document' as const,mimeType:'text/plain',sizeBytes:30,name:'other.txt',extractedText:'[Trang 1]\nTài liệu khác.'}];
    expect(verifyStoryboardGrounding({beats:[beat],assets,mode:'strict-source'}).beats[0].status).toBe('review');
    expect(auditH5Grounding({sourceText:source,html:'<p>'+claim+'</p>',mode:'strict-source',sourceRef:'Câu 1'}).ok).toBe(false);
  });
});
