import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {citedErdSchema} from './erd-source';

const ddl=readFileSync('scripts/audit/erd-university.sql','utf8').trim();
const page='Sơ đồ thực thể và quan hệ\n```sql\n'+ddl+'\n```';
describe('đối chiếu lược đồ nguồn',()=>{
  it('preserves precision, compound primary keys and distinct foreign keys to the same table',()=>{
    const schema=citedErdSchema(page,page);
    expect(schema && 'tables' in schema).toBe(true);
    if(!schema || 'invalid' in schema)throw Error('Missing reference');
    expect(schema.tables).toHaveLength(5);
    expect(schema.relations).toHaveLength(6);
    expect(schema.tables[2].cols.at(-1)).toEqual({name:'so_tin_chi_tich_luy',type:'DECIMAL(12,4)',key:''});
    expect(schema.tables[4].cols.map(c=>c.key)).toEqual(['PK/FK','PK/FK']);
    expect(schema.relations.filter(r=>r.to==='giang_vien').map(r=>r.fromColumn)).toEqual(['nguoi_huong_dan','nguoi_phan_bien']);
  });
  it('rejects an edited example, unsupported constraints and ambiguous citations',()=>{
    expect(citedErdSchema(page.replace('12,4','12,2'),page)).toEqual({invalid:true});
    expect(citedErdSchema(page.replace('INTEGER PRIMARY KEY','INTEGER NOT NULL DEFAULT 0'))).toEqual({invalid:true});
    expect(citedErdSchema(undefined,page+'\n'+page)).toEqual({invalid:true});
    expect(citedErdSchema('Xem ví dụ ở bài sau.')).toBeUndefined();
  });
});
