import {describe,it,expect,vi} from 'vitest';
import sharp from 'sharp';
import JSZip from 'jszip';
import {ingestUploadedFile} from './document-ingestor';
import {generateStoryboardWithSettings} from './llm-storyboard-engine';
import {createStarterReelProject} from '@/core/video-dsl';
async function scannedPdf() {
const objects:Buffer[]=[];const count=20;
objects.push(Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'));
objects.push(Buffer.from(`<< /Type /Pages /Count ${count} /Kids [${Array.from({length:count},(_,i)=>`${5+i*3} 0 R`).join(' ')}] >>`));
for(let i=0;i<count;i++){
 const jpeg=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="850"><rect width="600" height="850" fill="#fff"/><text x="40" y="130" font-size="48">PAGE ${i+1}</text><text x="40" y="300" font-size="32">UNIQUE FACT ${i+1}: ${100+i}</text><rect x="40" y="450" width="${180+i*10}" height="200" fill="rgb(${i*11},80,150)"/></svg>`)).jpeg({quality:85}).toBuffer();
 const imageId=objects.length+1;
 objects.push(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width 600 /Height 850 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`),jpeg,Buffer.from('\nendstream')]));
 const contentId=objects.length+1;const content='q 600 0 0 850 0 0 cm /Im0 Do Q';
 objects.push(Buffer.from(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
 objects.push(Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 850] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`));
}
const chunks=[Buffer.from('%PDF-1.4\n')];const offsets=[0];let length=chunks[0].length;
for(let i=0;i<objects.length;i++){offsets.push(length);const b=Buffer.concat([Buffer.from(`${i+1} 0 obj\n`),objects[i],Buffer.from('\nendobj\n')]);chunks.push(b);length+=b.length;}
const xref=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`;
chunks.push(Buffer.from(xref));const pdf=Buffer.concat(chunks);
return pdf;}
describe('Source ingestion coverage',()=>{
 it('identifies all 20 unread scan pages and blocks generation before calling AI',async()=>{
  const buffer=await scannedPdf();
  const assets=await ingestUploadedFile({name:'scan.pdf',mimeType:'application/pdf',buffer});
  const doc=assets.find(a=>a.kind==='document')!;
  expect(doc.sourceCoverage).toEqual({totalPages:20,textPages:[],unreadPages:Array.from({length:20},(_,i)=>i+1)});
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  try {await expect(generateStoryboardWithSettings({providerId:'gemini'} as any,{...createStarterReelProject(),assets})).rejects.toThrow('19, 20');expect(fetcher).not.toHaveBeenCalled();}
  finally {vi.unstubAllGlobals();}
 });
 it('retains long text and rejects an over-budget request instead of selecting only early pages',async()=>{
  const text='Nội dung chuyên môn '.repeat(40000)+'KẾT THÚC QUAN TRỌNG';
  const assets=await ingestUploadedFile({name:'long.txt',mimeType:'text/plain',buffer:Buffer.from(text)});
  expect(assets[0].extractedText).toBe(text);
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  try {await expect(generateStoryboardWithSettings({providerId:'gemini',model:'gemini-3.5-flash'} as any,{...createStarterReelProject(),assets})).rejects.toThrow('không tự bỏ nội dung');expect(fetcher).not.toHaveBeenCalled();}
  finally {vi.unstubAllGlobals();}
 });
 it('does not truncate speaker notes after 600 characters',async()=>{
  const zip=new JSZip();
  zip.file('ppt/slides/slide1.xml','<p:sld><a:t>Bài giảng</a:t></p:sld>');
  zip.file('ppt/notesSlides/notesSlide1.xml','<p:notes><a:t>'+('Kiến thức '.repeat(100))+'GHI CHÚ CUỐI QUAN TRỌNG</a:t></p:notes>');
  zip.file('ppt/slides/_rels/slide1.xml.rels','<Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/></Relationships>');
  const assets=await ingestUploadedFile({name:'notes.pptx',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',buffer:await zip.generateAsync({type:'nodebuffer'})});
  expect(assets.find(a=>a.kind==='slide')?.extractedText).toContain('GHI CHÚ CUỐI QUAN TRỌNG');
 });
});
