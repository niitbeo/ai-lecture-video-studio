/** A single explicitly written real square-root surface in the cited text. */
export interface RootSurface {
  variable: 'x' | 'y';
  steps?: number;
  xRange?: [number, number];
  yRange?: [number, number];
}

export function rootSurfaceSource(text: string): RootSurface | undefined {
  const formulas = [...text.matchAll(/(?:^|[;\n])\s*z\s*=\s*([^;\n]+)/gim)];
  if (formulas.length !== 1) return;
  const rhs = formulas[0][1].trim().replace(/\.$/,'').trim();
  const match = /^(?:√\s*([xy])|(?:√|sqrt)\s*\(\s*([xy])\s*\))$/i.exec(rhs);
  if (!match) return;
  const surface: RootSurface = {variable:(match[1] || match[2]).toLowerCase() as 'x' | 'y'};
  const ranges = /^\s*([xy])\s*∈\s*\[\s*([−+-]?\d+(?:[.,]\d+)?)\s*;\s*([−+-]?\d+(?:[.,]\d+)?)\s*\]\s*\.?\s*$/gim;
  for (const [,axis,lo,hi] of text.matchAll(ranges)) {
    const key = axis.toLowerCase() === 'x' ? 'xRange' : 'yRange';
    if (surface[key]) return;
    surface[key] = [lo,hi].map(s=>Number(s.replace('−','-').replace(',','.'))) as [number,number];
  }
  const steps = [...text.matchAll(/chia mỗi chiều thành (\d+) khoảng(?=\s|[.,;]|$)/giu)].map(m=>Number(m[1]));
  if (steps.length && steps.every(n=>n===steps[0])) surface.steps=steps[0];
  return surface;
}
