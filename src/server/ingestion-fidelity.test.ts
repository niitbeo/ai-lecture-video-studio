import {it,expect} from 'vitest';
import JSZip from 'jszip';
import {ingestUploadedFile} from './document-ingestor';
const ingest=async(zip:JSZip,name='source.pptx')=>(await ingestUploadedFile({name,mimeType:'',buffer:await zip.generateAsync({type:'nodebuffer'})}))[0];
it('follows presentation relationships, keeps short numeric notes and repeated teaching content',async()=>{
 const zip=new JSZip();
 zip.file('ppt/presentation.xml','<p:presentation><p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId1"/></p:sldIdLst></p:presentation>');
 zip.file('ppt/_rels/presentation.xml.rels','<Relationships><Relationship Id="rId1" Target="slides/slide1.xml"/><Relationship Id="rId2" Target="slides/slide2.xml"/></Relationships>');
 for(const i of [1,2]){
  zip.file(`ppt/slides/slide${i}.xml`,`<p:sld><a:p><a:t>NỘI DUNG ${i}</a:t></a:p><a:p><a:t>Không được bỏ qua đơn vị đo.</a:t></a:p></p:sld>`);
  zip.file(`ppt/slides/_rels/slide${i}.xml.rels`,`<Relationships><Relationship Id="rN" Target="../notesSlides/notesSlide${i}.xml"/></Relationships>`);
  zip.file(`ppt/notesSlides/notesSlide${i}.xml`,`<p:notes><p:sp><a:p><a:t>${i===1?'42':'Không'}</a:t></a:p></p:sp><p:sp><p:ph type="sldNum"/><a:p><a:t>999</a:t></a:p></p:sp></p:notes>`);
 }
 const asset=await ingest(zip),text=asset.extractedText!;
 expect(text.indexOf('NỘI DUNG 2')).toBeLessThan(text.indexOf('NỘI DUNG 1'));
 expect(text).toContain('Ghi chú giảng viên: 42');expect(text).toContain('Ghi chú giảng viên: Không');expect(text).not.toContain('999');
 expect(text.match(/Không được bỏ qua đơn vị đo\./g)).toHaveLength(2);
});
it('decodes XML entities once and preserves non-BMP and hexadecimal characters',async()=>{
 const zip=new JSZip();zip.file('word/document.xml','<w:document><w:p><w:t>&amp;lt; &#x1F600; &#128512; A &lt; B</w:t></w:p></w:document>');
 expect((await ingest(zip,'entities.docx')).extractedText).toContain('&lt; 😀 😀 A < B');
});
it('rejects corrupt Word and an unresolved PowerPoint manifest explicitly',async()=>{
 const zip=new JSZip();zip.file('unrelated','data');await expect(ingest(zip,'broken.docx')).rejects.toThrow('document.xml');
 zip.file('ppt/presentation.xml','<p:presentation/>');await expect(ingest(zip)).rejects.toThrow('thứ tự slide');
});
it('preserves split words, table columns, small original images and footnotes from Word',async()=>{
 const zip=new JSZip();
 zip.file('word/document.xml','<w:document><w:p><w:r><w:t>kh</w:t></w:r><w:r><w:t>ông được bỏ</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:t>Lớp</w:t></w:p></w:tc><w:tc><w:p><w:t>Số SV</w:t></w:p></w:tc></w:tr><w:tr><w:tc><w:p><w:t>A &amp; B</w:t></w:p></w:tc><w:tc><w:p><w:t>0</w:t></w:p></w:tc></w:tr></w:tbl><w:p><a:blip r:embed="rImg"/></w:p></w:document>');
 zip.file('word/_rels/document.xml.rels','<Relationships><Relationship Id="rImg" Target="media/image.png"/></Relationships>');
 const bytes=Buffer.from('small-image-fixture');zip.file('word/media/image.png',bytes);
 zip.file('word/footnotes.xml','<w:footnotes><w:p><w:t>Không phải số liệu thực tế.</w:t></w:p></w:footnotes>');
 const assets=await ingestUploadedFile({name:'source.docx',mimeType:'',buffer:await zip.generateAsync({type:'nodebuffer'})});
 expect(assets[0].extractedText).toContain('không được bỏ');
 expect(assets[0].extractedText).toContain('Lớp | Số SV\nA & B | 0');
 expect(assets[0].extractedText).toContain('Không phải số liệu thực tế.');
 expect(assets).toHaveLength(2);
 expect(assets[0].extractedText).toContain(assets[1].id);
 expect(Buffer.from(assets[1].dataUrl!.split(',')[1],'base64')).toEqual(bytes);
});
it('rejects structured Word formulas and unavailable image links instead of flattening or omitting them',async()=>{
 const zip=new JSZip();zip.file('word/document.xml','<w:document><m:oMath><m:f><m:num><m:t>1</m:t></m:num><m:den><m:t>2</m:t></m:den></m:f></m:oMath></w:document>');
 await expect(ingest(zip,'formula.docx')).rejects.toThrow('OMML');
 zip.file('word/document.xml','<w:document><a:blip r:link="missing"/></w:document>');
 await expect(ingest(zip,'linked.docx')).rejects.toThrow('không tự bỏ nội dung');
});
it('preserves all 20 small PowerPoint images and maps identical bytes without losing source references',async()=>{
 const zip=new JSZip();zip.file('ppt/slides/slide1.xml','<p:sld><a:p><a:t>Hình nguồn</a:t></a:p></p:sld>');
 const refs=[];
 for(let i=1;i<=21;i++){
  zip.file(`ppt/media/i${i}.png`,Buffer.from(i===21?'unique-1':`unique-${i}`));
  refs.push(`<Relationship Id="r${i}" Target="../media/i${i}.png"/>`);
 }
 zip.file('ppt/slides/_rels/slide1.xml.rels',`<Relationships>${refs.join('')}</Relationships>`);
 const assets=await ingestUploadedFile({name:'images.pptx',mimeType:'',buffer:await zip.generateAsync({type:'nodebuffer'})});
 expect(assets).toHaveLength(21);
 for(let i=1;i<=20;i++){
  expect(assets[0].extractedText).toContain(assets[i].id);
  expect(Buffer.from(assets[i].dataUrl!.split(',')[1],'base64').toString()).toBe(`unique-${i}`);
 }
 expect(assets[0].compressionStats?.droppedNoiseImages).toBe(0);
});
