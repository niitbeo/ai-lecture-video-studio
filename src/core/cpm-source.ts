import {solveCpmSchedule,type CpmTaskInput,type CpmTaskSolved} from './domain-validators';

/** A finish-to-start schedule with explicit durations and predecessor IDs. */
export interface CpmTable {
  tasks: CpmTaskSolved[];
  unit: string;
  totalDuration: number;
  issue?: string;
}

export function sourceCpmTable(text?:string):CpmTable|undefined {
  const lines=(text??'').normalize('NFC').split(/\r?\n/);
  const invalid=(issue:string):CpmTable=>({tasks:[],unit:'',totalDuration:0,issue});
  let result:CpmTable|undefined;
  for(let i=0;i<lines.length;i++) {
    const sep=lines[i].includes('|')?'|':'\t';
    const framed=sep==='|' && lines[i].trimStart().startsWith('|');
    const fields=(line:string)=>{
      const body=framed?line.trim().replace(/^\||\|$/g,''):line;
      return body.split(sep).map(c=>c.trim());
    };
    const headers=fields(lines[i]).map(h=>h.toLowerCase());
    const id=headers.findIndex(h=>['mã','mã công việc','id'].includes(h));
    const dur=headers.findIndex(h=>/^(?:thời lượng|duration)(?:\s*\([^()]+\))?$/.test(h));
    const deps=headers.findIndex(h=>['tiền nhiệm','công việc trước','predecessors','deps'].includes(h));
    if(id<0 || dur<0 || deps<0) continue;
    if(result || new Set(headers).size!==headers.length) return invalid('Cần chỉ rõ một bảng CPM có các cột riêng biệt.');
    const name=headers.findIndex(h=>['tên','công việc','task','name'].includes(h));
    const unit=headers.findIndex(h=>['đơn vị','unit'].includes(h));
    const headerUnit=headers[dur].match(/\(([^)]+)\)/)?.[1] ?? '';
    let timeUnit:string|undefined;
    const tasks:CpmTaskInput[]=[];
    while(i+1<lines.length && lines[i+1].includes(sep)) {
      const cells=fields(lines[++i]);
      if(cells.every(c=>/^:?-+:?$/.test(c)))continue;
      if(cells.length!==headers.length || !cells[id] || !/^\d+(?:[.,]\d+)?$/.test(cells[dur]))
        return invalid('Bảng CPM thiếu mã, thời lượng hợp lệ hoặc ô dữ liệu.');
      const rowUnit=(cells[unit] ?? headerUnit).trim().toLowerCase();
      if((headerUnit && headerUnit!==rowUnit) || (timeUnit!==undefined && timeUnit!==rowUnit))
        return invalid('Cần thống nhất đơn vị thời lượng trong bảng CPM.');
      timeUnit=rowUnit;
      const prev=cells[deps];
      tasks.push({id:cells[id],name:cells[name],dur:Number(cells[dur].replace(',','.')),
        deps:/^(?:|—|–|-|không|none)$/i.test(prev)?[]:prev.split(/\s*[,;]\s*/)});
    }
    const schedule=solveCpmSchedule(tasks);
    if(!tasks.length || !schedule.validDag)return invalid('Bảng CPM trống, trùng mã, thiếu công việc tiền nhiệm hoặc có chu trình.');
    result={tasks:schedule.tasks,unit:timeUnit??'',totalDuration:schedule.totalDuration};
  }
  return result;
}

/** Check an explicitly asserted complete path, including the dependency between every two activities. */
export function cpmClaimIssues(claim:string, table?:CpmTable):string[] {
  if(!table)return [];
  if(table.issue)return /đường găng|nhánh găng|critical path|gantt|\bcpm\b/iu.test(claim)?[table.issue]:[];
  const byId=new Map(table.tasks.map(t=>[t.id,t]));
  const issues=new Set<string>();
  const epsilon=table.totalDuration*Number.EPSILON*8;
  const notation=/(?:đường găng|nhánh găng|critical path)(?:\s+\d+)?\s*(?:là|:|·|=)\s*([\p{L}\d_-]+(?:\s*(?:→|->)\s*[\p{L}\d_-]+)+)/giu;
  const negated=(index:number)=>/(?:không phải(?: là)?|ví dụ sai|incorrect example|sai|incorrect)\s*[:：]?\s*$/iu.test(claim.slice(0,index));
  for(const m of claim.matchAll(notation)) {
    if(negated(m.index))continue;
    const tasks=m[1].split(/\s*(?:→|->)\s*/).map(id=>byId.get(id));
    const first=tasks[0], last=tasks[tasks.length-1];
    const genuine = first && !first.deps?.length && last && Math.abs(last.ef-table.totalDuration)<=epsilon &&
      !table.tasks.some(t=>t.deps?.includes(last.id)) && tasks.every((t,i)=>{
        if(!t?.critical)return false;
        const prev=tasks[i-1];
        return !i || (!!prev && !!t.deps?.includes(prev.id) && Math.abs(t.es-prev.ef)<=epsilon);
      });
    if(!genuine)issues.add('Đường găng '+m[1]+' không khớp quan hệ tiền nhiệm và thời lượng trong bảng nguồn.');
  }
  const finish=/(?:thời gian hoàn thành dự án|tổng thời (?:gian|lượng) (?:của )?dự án)\s*(?:là|bằng|:|=)\s*(\d+(?:[.,]\d+)?)\s+([\p{L}]+)/giu;
  for(const m of claim.matchAll(finish)) {
    if(negated(m.index) || m[2].toLowerCase()!==table.unit.toLowerCase())continue;
    if(Math.abs(Number(m[1].replace(',','.'))-table.totalDuration)>epsilon)
      issues.add('Thời gian hoàn thành dự án '+m[1]+' '+m[2]+' không khớp thời lượng tính từ bảng CPM.');
  }
  return [...issues];
}
