import {readFileSync,statSync} from 'node:fs'
import {narrationIssues} from '../../src/core/lesson-contract'
import {factConflicts} from '../../src/core/lesson-evidence'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lectureSourceHash} from './lecture-source-hash.mjs'

// This command reads a fixed cohort and the running server. It never creates
// projects, submits prompts or modifies saved lessons.
const fixture=process.argv[2]
assert(fixture,'Chỉ định thư mục chứa 14 kịch bản gốc.')
const buildId=readFileSync('.next/BUILD_ID','utf8').trim()
const built=statSync('.next/BUILD_ID').mtimeMs
const response=await fetch('http://127.0.0.1:3100/',{redirect:'error'})
assert(response.ok && (await response.text()).includes(buildId),'3100 chưa chạy đúng bản dựng.')
const sourceHash=lectureSourceHash(built)
const changes=[
 [2,'bằng 8 cm','bằng 80 cm','800 / 100 = 8'],
 [3,'1,36 trên 1','4,36 trên 1','(1 + 0,05) / (0,723 + 0,05) ≈ 1,36'],
 [4,'chỉ số 5 bằng 31','chỉ số 6 bằng 31','Mảng gốc có A[5] = 31, A[6] = 46'],
 [4,'13 cm','17 cm','√(25 + 144) = 13'],
 [5,'180.000 đồng','280.000 đồng','2.880.000 − 2.700.000 = 180.000'],
 [4,'560.000 đồng','800.000 đồng','28.000.000 / 50 = 560.000'],
 [4,'8 kN','9 kN','12 − 4 = 8'],
 [4,'Hoa trắng là 1 phần 4','Hoa trắng là 3 phần 4','aa có xác suất 1/2 × 1/2 = 1/4'],
 [2,'75%','60%','60 / 80 = 75%'],
 [4,'được 1 giờ','được 2 giờ','20 / (60 − 40) = 1'],
 [2,'giữ nguyên mẫu visit','chia ở quá khứ thành visited','did not visit'],
 [5,'ra 2 ôm','ra 9 ôm','18 / 9 = 2'],
 [3,'42 năm','52 năm','1950 − 1908 = 42'],
 [5,'47 bằng 5','47 bằng 6','52 − 47 = 5']
] as const
const rows=changes.map(([scene,from,to,expected],i)=>{
 const id=String(i+1).padStart(2,'0')
 const r=JSON.parse(readFileSync(join(fixture,id+'.json'),'utf8'))
 const lines=r.scenes.map((x:{narration:string})=>x.narration)
 const bad=lines.slice()
 assert.equal(lines[scene-1].split(from).length,2, id)
 bad[scene-1]=bad[scene-1].replace(from,to)
 const before=narrationIssues(r.prompt,lines)
 const after=narrationIssues(r.prompt,bad)
 const flagged=after.some(x=>!before.includes(x))
 const auditBefore=factConflicts(r.prompt,[lines[scene-1]])
 const auditAfter=factConflicts(r.prompt,[bad[scene-1]])
 return {id,scene,subject:r.domain,from,to,expected,flagged,auditFlag:auditAfter.some(x=>!auditBefore.includes(x)),before,after,auditBefore,auditAfter}
})
const variants=[
  ["09","60 / 80 = 60%","Lấy 60 chia 80 người trả lời bằng 60%."],
  ["12","Điện trở tương đương bằng 9 ôm.","Chia 18 cho 9 ra 9 ôm."],
  ["07","Ay bằng 9 kN.","Ay hướng lên bằng 9 kN."]
].map(([id,short,spoken])=>{
  const {prompt}=JSON.parse(readFileSync(join(fixture,id+'.json'),'utf8'))
  return {id,short,spoken,shortIssues:narrationIssues(prompt,[short]),spokenIssues:narrationIssues(prompt,[spoken])}
})
const verified=rows.every(r=>r.flagged&&r.auditFlag&&!r.before.length&&!r.auditBefore.length) &&
  variants.every(r=>r.shortIssues.length&&r.spokenIssues.length)
if(!verified)process.exitCode=1
console.log(JSON.stringify({buildId,built:new Date(built),verified,checkedAt:new Date(),sourceHash,variants,total:rows.length,originalAlerts:rows.filter(x=>x.before.length).length,flagged:rows.filter(x=>x.flagged).length,auditFlag:rows.filter(x=>x.auditFlag).length,rows},null,2))
