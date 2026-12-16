/** Parse a bounded DDL example as text. Uploaded SQL is never executed. */
export interface ErdSchema {
  tables: {id: string; cols: {name: string; type: string; key: string}[]}[];
  relations: {from: string; fromColumn: string; to: string; toColumn: string}[];
}
export type ErdReference = ErdSchema | {invalid: true};
export const ERD_CALL = /\bFlowLayout\s*\.\s*erdDiagram\s*\(/;
export const ERD_TOPIC = /\bERD\b|sơ đồ thực thể|lược đồ (?:cơ sở dữ liệu|quan hệ)/i;

function parseDDL(sql: string): ErdReference {
  const tables: ErdSchema['tables'] = [], relations: ErdSchema['relations'] = [];
  for (const stmt of sql.split(';').map(s => s.trim()).filter(Boolean)) {
    const create = /^CREATE\s+TABLE\s+([\w]+)\s*\(([\s\S]+)\)$/i.exec(stmt);
    if (!create || tables.some(t => t.id === create[1])) return {invalid:true};
    const cols: ErdSchema['tables'][number]['cols'] = [];
    const keys = new Set<string>();
    for (const part of create[2].split(/,(?![^()]*\))/).map(s => s.trim())) {
      const pk = /^PRIMARY\s+KEY\s*\(([\w,\s]+)\)$/i.exec(part);
      if (pk) { pk[1].split(',').forEach(k => keys.add(k.trim())); continue; }
      const fk = /^FOREIGN\s+KEY\s*\((\w+)\)\s+REFERENCES\s+(\w+)\s*\((\w+)\)$/i.exec(part);
      if (fk) {
        relations.push({from:create[1],fromColumn:fk[1],to:fk[2],toColumn:fk[3]});
        continue;
      }
      const col = /^(\w+)\s+([a-z]\w*(?:\s*\(\s*\d+(?:\s*,\s*\d+)?\s*\))?)(?:\s+(PRIMARY\s+KEY))?(?:\s+REFERENCES\s+(\w+)\s*\((\w+)\))?$/i.exec(part);
      if (!col || /^(?:constraint|unique|check|foreign|primary)$/i.test(col[1]) || cols.some(c=>c.name===col[1])) return {invalid:true};
      cols.push({name:col[1],type:col[2],key:''});
      if (col[3]) keys.add(col[1]);
      if (col[4]) relations.push({from:create[1],fromColumn:col[1],to:col[4],toColumn:col[5]});
    }
    if ([...keys].some(k=>!cols.some(c=>c.name===k))) return {invalid:true};
    for (const col of cols) {
      col.key = [keys.has(col.name) ? 'PK' : '', relations.some(r=>r.from===create[1] && r.fromColumn===col.name) ? 'FK' : ''].filter(Boolean).join('/');
    }
    tables.push({id:create[1],cols});
  }
  const exists=(table:string,column:string)=>tables.some(t=>t.id===table && t.cols.some(c=>c.name===column));
  if (!tables.length || relations.some(r=>{
    const keys=tables.find(t=>t.id===r.to)?.cols.filter(c=>c.key.split('/').includes('PK'));
    return !exists(r.from,r.fromColumn) || keys?.length!==1 || keys[0].name!==r.toColumn;
  })) return {invalid:true};
  return {tables,relations};
}

function ddlBlocks(text = ''): string[] {
  const blocks = [...text.matchAll(/^`{3}sql\s*\r?\n([\s\S]*?)\r?\n`{3}/gim)].map(m=>m[1]);
  if (blocks.length) return blocks.filter(b=>/^\s*create\s+table\b/i.test(b));
  return /^\s*create\s+table\b/i.test(text) ? [text] : [];
}

export function citedErdSchema(excerpt?: string, page?: string): ErdReference | undefined {
  const cited = ddlBlocks(excerpt);
  const originals = page ? ddlBlocks(page) : cited;
  if (!cited.length && !originals.length) return;
  if (cited.length > 1) return {invalid:true};
  // The cited block selects the example, while the original is authoritative.
  if (page && cited.length && !originals.some(b=>b.trim()===cited[0].trim())) return {invalid:true};
  const selected = cited.length ? cited : originals;
  return selected.length === 1 ? parseDDL(selected[0]) : {invalid:true};
}
