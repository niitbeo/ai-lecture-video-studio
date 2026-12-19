import { afterEach, expect, it, vi } from 'vitest';
import { buildVerifiedFactSheet, extractFactQueryKeywords, matchesFactTopic } from './fact-sheet-grounder';

afterEach(() => vi.unstubAllGlobals());

it.each([
  ['Tỷ lệ bản vẽ kiến trúc','Hà Nội','Hà Nội là thủ đô, có nhiều công trình kiến trúc.'],
  ['Điểm nhấn bằng tương phản sáng tối','Phá thai','Thuật ngữ y học.'],
  ['Cân bằng của dầm đơn giản','Quan Vũ','Một nhân vật lịch sử.'],
  ['Doanh thu phòng khách sạn trong một đêm','Khách sạn Aladdin','Khách sạn tại Las Vegas.'],
  ['Quyết định sản lượng hòa vốn','Hà Nội','Hà Nội là thủ đô.'],
])('rejects off-topic lookup for %s', (topic,title,summary)=>{
  const query=extractFactQueryKeywords(topic+'. Hãy soạn 6 cảnh minh họa.');
  expect(query).not.toContain('cảnh');
  expect(matchesFactTopic(query,title,summary)).toBe(false);
});

it('uses Unicode word boundaries and admits actual definitions',()=>{
  const q=extractFactQueryKeywords('Soạn bài giảng về Tìm kiếm nhị phân. Cho dãy 2, 4, 6.');
  expect(q).toBe('Tìm kiếm nhị phân');
  expect(matchesFactTopic(q,'Thuật toán tìm kiếm nhị phân'.normalize('NFD'),'')).toBe(true);
  expect(matchesFactTopic('Hội An','Phố cổ Hội An','')).toBe(true);
});

it('keeps irrelevant results out of both the prompt and saved evidence',async()=>{
  const title='Hà Nội';
  vi.stubGlobal('fetch',vi.fn(async(url:string)=>Response.json(url.includes('list=search')?
    {query:{search:[{title}]}}:{title,extract:'Hà Nội là thủ đô của nước Cộng hòa xã hội chủ nghĩa Việt Nam.'})));
  const sheet=await buildVerifiedFactSheet({prompt:'Tỷ lệ bản vẽ kiến trúc. Ví dụ phòng 8 m.',forceLiveFetch:true});
  expect(sheet.factSheetAsset).toBeNull();
  expect(sheet.promptBlock).not.toContain(title);
  expect(sheet.promptBlock).toContain('Chưa có trích đoạn');
});

it('distinguishes a related object from the concept being taught',()=>{
  const topic='Tìm kiếm nhị phân mảng tăng';
  expect(matchesFactTopic(topic,'Cây tìm kiếm nhị phân','Cây tìm kiếm nhị phân có gốc và các nút.')).toBe(false);
  expect(matchesFactTopic(topic,'Tìm kiếm nhị phân','Thuật toán trên mảng đã sắp xếp.')).toBe(true);
  expect(matchesFactTopic('Tỷ lệ bản vẽ kiến trúc','Quy thức kiến trúc cổ Việt Nam','Quy cách về kích thước và tỷ lệ giữa các cấu kiện.')).toBe(false);
});
