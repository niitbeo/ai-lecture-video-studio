export const BOHR_CALL = /\bChemViz\s*\.\s*bohrAtom\s*\(/;

export interface BohrReference {
  symbol: string;
  z: number;
  charge: number;
  shells?: number[];
}

/** Recognize an explicitly identified atom in the cited passage. A multi-species table needs a narrower citation. */
export function citedBohrAtom(excerpt?: string, page?: string): BohrReference | undefined {
  const source = (page && excerpt && page.includes(excerpt) ? excerpt : page ?? excerpt) || '';
  const normalized = source.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻−]/g, c => '0123456789+--'['⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻−'.indexOf(c)]);
  const identities = [...normalized.matchAll(/\b([A-Z][a-z]?)(?:(\d*)([+-]))?\s*[(,;·:]\s*Z\s*=\s*(\d+)\b/g)];
  const ids = new Set(identities.map(m => [m[1],m[2],m[3],m[4]].join('|')));
  if (ids.size !== 1) return undefined;
  const [,symbol,amount,sign,z] = identities[0];
  const charge = sign ? (sign === '+' ? 1 : -1) * Number(amount || 1) : 0;
  const lists = [...source.matchAll(/(?:từng lớp|phân bố theo lớp|cấu hình lớp(?:\s+e⁻)?|shells)\s*[:=]?\s*\[\s*(\d+(?:\s*[,;]\s*\d+)*)?\s*\]/giu)];
  const populations = new Set(lists.map(m => (m[1] || '').replace(/\s/g,'').replace(/;/g,',')));
  if (populations.size > 1) return undefined;
  const list = populations.values().next().value;
  return {symbol,z:Number(z),charge,shells:list === undefined ? undefined : list ? list.split(',').map(Number) : []};
}
