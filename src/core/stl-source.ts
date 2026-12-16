// STL coordinates carry no unit. Only compare numbers explicitly given in cubic
// coordinate units, since a CAD export can use a different scale from a drawing.
export function statedStlVolumes(text: string): number[] {
  const volumes: number[] = [];
  for (const match of text.matchAll(/(?:\bV\s*=|thể tích\s*(?:=|bằng|là))\s*(\d+(?:[.,]\d+)?)\s*(?:đơn vị khối|cubic units)/giu)) {
    const prefix = text.slice(Math.max(0,match.index-22),match.index);
    if (!/(?:không(?: phải)?|chưa biết|khác|ví dụ sai)\s*[:(]?\s*$/iu.test(prefix)) {
      volumes.push(Number(match[1].replace(',','.')));
    }
  }
  return volumes;
}

export function stlVolumeExpectation(topic: string, source = '', html = ''): {volume?: number} | undefined {
  if (!/\bstl\b/i.test(topic+' '+source) && !/\.stl\b|model\/stl|\bstlText\b|['"]stl['"]/i.test(html)) return;
  if (!/thể tích|\bvolume\b/iu.test(topic)) return;
  // A lesson may ask why an open surface has no enclosed volume.
  if (/(?:lưới|khối|mặt) hở|open (?:mesh|surface)|(?:không phải|chưa phải) (?:là )?(?:một )?khối kín/iu.test(topic)) return;
  if (!/khối kín|lưới kín|closed (?:mesh|solid)/iu.test(source || topic)) return;
  const values = new Set(statedStlVolumes(source));
  return values.size === 1 ? {volume:[...values][0]} : {};
}
