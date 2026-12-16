export function statedGlbAreas(text: string): number[] {
  return Array.from(text.matchAll(/(?:\b[AS]|tổng diện tích)\s*=\s*(\d+(?:[.,]\d+)?)\s*(?:m²|m\^?2\b|mét vuông|đơn vị vuông)/giu),
    m => Number(m[1].replace(',','.')));
}

// A single explicitly stated total can be compared with the rendered surface.
// Multiple part areas or unrelated examples need their own source scope.
export function glbAreaExpectation(topic: string, source = '', html = ''): number | undefined {
  if (!/\bGLB\b/i.test(topic+' '+source) && !/\.glb\b|model\/gltf-binary/i.test(html)) return;
  if (!/tổng diện tích/iu.test(topic) || !/tổng diện tích/iu.test(source)) return;
  const values=new Set(statedGlbAreas(source));
  if(values.size===1) return [...values][0];
}
