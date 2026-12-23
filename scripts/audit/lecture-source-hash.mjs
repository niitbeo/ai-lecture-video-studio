import {readFileSync,statSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

export function lectureSourceHash(built){
  const source=createHash('sha256')
  for(const root of ['src','public/vendor']){
    for(const entry of readdirSync(root,{recursive:true}).sort()){
      const path=join(root,entry)
      const stat=statSync(path)
      if(!stat.isFile())continue
      assert(Math.floor(stat.mtimeMs)<=built,'Cần dựng lại sau khi sửa '+path)
      source.update(path).update(readFileSync(path))
    }
  }
  return source.digest('hex')
}
