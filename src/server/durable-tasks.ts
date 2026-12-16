import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { ensurePgSchema, getPgPool, hasPostgresConfigured } from '@/server/postgres-db';

export interface DurableTask {
  id: string;
  payload: Record<string, unknown>;
  checkpoint: Record<string, unknown>;
  done: boolean;
  attempts: number;
  readyAt: number;
  lastError?: string;
}
export interface TaskContext {
  checkpoint: Record<string, unknown>;
  saveCheckpoint: (value: Record<string, unknown>) => Promise<void>;
}
type Handler = (payload: Record<string, unknown>, context: TaskContext) => Promise<void>;
const runtime = globalThis as unknown as { __durableTaskState?: {handler:Handler;timer?:ReturnType<typeof setInterval>;busy:boolean} };
const dir = () => process.env.STUDIO_TASKS_DIR || path.join(process.cwd(),'data','durable-tasks');
const taskPath = (id: string) => path.join(dir(),`${id.replace(/[^\w-]/g,'_')}.json`);

async function saveTask(task: DurableTask): Promise<void> {
  if (hasPostgresConfigured()) {
    await ensurePgSchema();
    await getPgPool().query(`INSERT INTO studio_tasks (id,payload,done,ready_at) VALUES ($1,$2,$3,$4)
      ON CONFLICT(id) DO UPDATE SET payload=EXCLUDED.payload,done=EXCLUDED.done,ready_at=EXCLUDED.ready_at`,[task.id,JSON.stringify(task),task.done,task.readyAt]);
  } else {
    await fs.mkdir(dir(),{recursive:true});
    const dest=taskPath(task.id), tmp=`${dest}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tmp,JSON.stringify(task),{mode:0o600}); await fs.rename(tmp,dest);
  }
}
export async function enqueueDurableTask(id:string,payload:Record<string,unknown>):Promise<void> {
  const task:DurableTask={id,payload,checkpoint:{},done:false,attempts:0,readyAt:0};
  if(hasPostgresConfigured()) {
    await ensurePgSchema();
    await getPgPool().query('INSERT INTO studio_tasks(id,payload,done,ready_at) VALUES ($1,$2,false,0) ON CONFLICT(id) DO NOTHING',[id,JSON.stringify(task)]);
  } else {
    await fs.mkdir(dir(),{recursive:true});
    // Hard-link a fully written file: readers never see a partially serialized task.
    const temp=taskPath(id)+'.'+crypto.randomUUID()+'.tmp';
    await fs.writeFile(temp,JSON.stringify(task),{mode:0o600});
    try {await fs.link(temp,taskPath(id));} catch(err) {if((err as NodeJS.ErrnoException).code!=='EEXIST')throw err;}
    finally {await fs.unlink(temp).catch(()=>{});}
  }
}

async function pendingTasks(): Promise<DurableTask[]> {
  if (hasPostgresConfigured()) {
    await ensurePgSchema();
    const r=await getPgPool().query('SELECT payload FROM studio_tasks WHERE done=false AND ready_at <= $1 ORDER BY ready_at,id LIMIT 100',[Date.now()]);
    return r.rows.map((r)=>r.payload);
  }
  await fs.mkdir(dir(),{recursive:true});
  const entries=await fs.readdir(dir());
  const tasks=await Promise.all(entries.filter((n)=>n.endsWith('.json')).map(async(n)=>JSON.parse(await fs.readFile(path.join(dir(),n),'utf8')) as DurableTask));
  return tasks.filter((t)=>!t.done && t.readyAt<=Date.now());
}
async function withTaskLock(id:string,run:(task:DurableTask)=>Promise<void>):Promise<void> {
  if (hasPostgresConfigured()) {
    const client=await getPgPool().connect();
    let locked=false;
    try {
      const r=await client.query('SELECT pg_try_advisory_lock(hashtext($1)) AS locked',[`studio-task:${id}`]);
      locked=r.rows[0].locked;
      if (!locked) return;
      const row=await client.query('SELECT payload FROM studio_tasks WHERE id=$1 AND done=false',[id]);
      if (row.rows[0]) await run(row.rows[0].payload);
    } finally {
      if (locked) await client.query('SELECT pg_advisory_unlock(hashtext($1))',[`studio-task:${id}`]).catch(()=>{});
      client.release();
    }
    return;
  }
  const lock=taskPath(id)+'.lock';
  try { await fs.writeFile(lock,JSON.stringify({pid:process.pid,host:os.hostname()}),{flag:'wx',mode:0o600}); }
  catch(err) {
    if ((err as NodeJS.ErrnoException).code!=='EEXIST') throw err;
    try {
      const owner=JSON.parse(await fs.readFile(lock,'utf8'));
      if (owner.host===os.hostname()) {
        try { process.kill(owner.pid,0); }
        catch(e) { if ((e as NodeJS.ErrnoException).code==='ESRCH') await fs.unlink(lock); }
      }
    } catch { /* Another worker may have released its lock. */ }
    return;
  }
  try {
    const current=JSON.parse(await fs.readFile(taskPath(id),'utf8')) as DurableTask;
    if (!current.done) await run(current);
  } finally { await fs.unlink(lock).catch(()=>{}); }
}
/** Public for deterministic restart/retry tests and the standalone worker. */
export async function drainDurableTasks(handler:Handler):Promise<void> {
  for (const candidate of await pendingTasks()) {
    await withTaskLock(candidate.id,async(task)=>{
      if (task.readyAt>Date.now()) return;
      const ctx:TaskContext={checkpoint:task.checkpoint,saveCheckpoint:async(value)=>{
        task.checkpoint={...value}; ctx.checkpoint=task.checkpoint; await saveTask(task);
      }};
      try {
        await handler(task.payload,ctx);
        task.done=true; task.lastError=undefined;
      } catch(err) {
        task.attempts++; task.lastError=err instanceof Error?err.message:String(err);
        task.readyAt=Date.now()+Math.min(300_000,2000*2**Math.min(task.attempts,8));
      }
      await saveTask(task);
    });
  }
}
export function startDurableTaskWorker(handler:Handler,force=false):void {
  if (!force && (process.env.VITEST || process.env.DISABLE_EMBEDDED_WORKERS==='1')) return;
  if (runtime.__durableTaskState) {runtime.__durableTaskState.handler=handler;return;}
  const state={handler,busy:false,timer:undefined as ReturnType<typeof setInterval>|undefined};
  runtime.__durableTaskState=state;
  const tick=async()=>{
    if(state.busy)return; state.busy=true;
    try {await drainDurableTasks(state.handler);} catch(err){console.error('[studio-worker]',err instanceof Error?err.message:'storage unavailable');}
    finally {state.busy=false;}
  };
  state.timer=setInterval(()=>void tick(),2000);
  if(!force)state.timer.unref();
  void tick();
}
