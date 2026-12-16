import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const repo=process.cwd();
async function child(script:string,cwd:string) {
  const file=path.join(cwd,`child-${Math.random().toString(36).slice(2)}.mts`);
  await fs.writeFile(file,script);
  return new Promise<void>((resolve,reject)=>{
    const p=spawn(process.execPath,['--import',path.join(repo,'node_modules/tsx/dist/loader.mjs'),file],{
      cwd, env:{...process.env,TSX_TSCONFIG_PATH:path.join(repo,'tsconfig.json'),DATABASE_URL:'',POSTGRES_URL:'',NETLIFY:'',STUDIO_TASKS_DIR:path.join(cwd,'tasks')},stdio:['ignore','pipe','pipe']});
    let error='';p.stderr.on('data',b=>error+=b);p.on('error',reject);
    p.on('exit',code=>code===0?resolve():reject(new Error(error||`exit ${code}`)));
  });
}
describe('Persistent tasks across real processes',()=>{
  it('recovers a dead worker checkpoint and executes once under competing workers',async()=>{
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lecture-worker-test-'));
    const module=JSON.stringify(path.join(repo,'src/server/durable-tasks.ts'));
    try {
      await child(`import {enqueueDurableTask,drainDurableTasks} from ${module};
        await enqueueDurableTask('restart',{value:7});
        await drainDurableTasks(async(_,ctx)=>{await ctx.saveCheckpoint({finishedStep:1}); process.exit(0)});`,dir);
      const run=`import fs from 'node:fs/promises';import {drainDurableTasks} from ${module};
        for(let i=0;i<4;i++) {await drainDurableTasks(async(p,ctx)=>{
          if(ctx.checkpoint.finishedStep!==1)throw Error('lost checkpoint');
          await new Promise(r=>setTimeout(r,80));await fs.appendFile('completed.txt',String(p.value)+'\\n');
        });await new Promise(r=>setTimeout(r,40));}`;
      await Promise.all([child(run,dir),child(run,dir)]);
      expect(await fs.readFile(path.join(dir,'completed.txt'),'utf8')).toBe('7\n');
      const task=JSON.parse(await fs.readFile(path.join(dir,'tasks/restart.json'),'utf8'));
      expect(task.done).toBe(true);expect(task.checkpoint.finishedStep).toBe(1);
    }finally{await fs.rm(dir,{recursive:true,force:true});}
  },20000);
  it('atomically merges different project fields and rejects stale full snapshots',async()=>{
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lecture-repository-test-'));
    const module=JSON.stringify(path.join(repo,'src/server/project-repository.ts'));
    try {
      await fs.mkdir(path.join(dir,'data'));
      await fs.writeFile(path.join(dir,'data/projects.json'),JSON.stringify({projects:[{id:'p',title:'initial',beats:[],assets:[],revision:0}],tokenHistory:[]}));
      await Promise.all([
        child(`import {updateProject} from ${module};await updateProject('p',{title:'edited'});`,dir),
        child(`import {updateProject} from ${module};await updateProject('p',{prompt:'second edit'});`,dir),
      ]);
      const stored=JSON.parse(await fs.readFile(path.join(dir,'data/projects.json'),'utf8')).projects[0];
      expect(stored).toMatchObject({title:'edited',prompt:'second edit',revision:2});
      await child(`import {updateProject,ProjectConflictError} from ${module};let rejected=false;try{await updateProject('p',{title:'stale',revision:0})}catch(e){rejected=e instanceof ProjectConflictError}if(!rejected)throw Error('stale write accepted');`,dir);
      expect(JSON.parse(await fs.readFile(path.join(dir,'data/projects.json'),'utf8')).projects[0].title).toBe('edited');
    }finally{await fs.rm(dir,{recursive:true,force:true});}
  },20000);
});
