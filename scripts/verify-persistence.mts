/** Opt-in integration check: creates and removes an isolated schema, never edits public tables. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import pg from 'pg';
const require=createRequire(import.meta.url);
require(require.resolve('@next/env',{paths:[require.resolve('next/package.json')]})).loadEnvConfig(process.cwd());
const url=process.env.DATABASE_URL;
if(!url)throw new Error('DATABASE_URL is required for the opt-in PostgreSQL check.');
const admin=new pg.Pool({connectionString:url,max:1});
const schema=`audit_${crypto.randomBytes(8).toString('hex')}`;
await admin.query(`CREATE SCHEMA ${schema}`);
let pool:pg.Pool|undefined;
try {
  const isolated=new URL(url);isolated.searchParams.set('options',`-c search_path=${schema}`);process.env.DATABASE_URL=isolated.toString();
  const db=await import('../src/server/postgres-db');pool=db.getPgPool();
  const {createStarterReelProject}=await import('../src/core/video-dsl');
  const {updateProject,ProjectConflictError,getProjectById}=await import('../src/server/project-repository');
  const p={...createStarterReelProject(),id:'audit-project',revision:0};await db.pgUpsertProject(p);
  await Promise.all([updateProject(p.id,{title:'changed title'}),updateProject(p.id,{prompt:'changed prompt'})]);
  assert.equal((await getProjectById(p.id))?.title,'changed title');
  assert.equal((await getProjectById(p.id))?.prompt,'changed prompt');
  assert.equal((await getProjectById(p.id))?.revision,2);
  await assert.rejects(updateProject(p.id,{revision:0,title:'stale'}),ProjectConflictError);
  const usage={eventId:'audit-h5',provider:'fake',model:'fake',inputTokens:1,outputTokens:1,totalTokens:2,costUsd:0,costVnd:0,createdAt:new Date().toISOString()};
  await updateProject(p.id,{},usage);await updateProject(p.id,{},usage);
  assert.equal(Number((await pool.query('SELECT count(*) FROM token_usage_ledger WHERE event_id=$1',['audit-h5'])).rows[0].count),1);
  assert.equal((await getProjectById(p.id))?.tokenHistory?.filter(u=>u.eventId==='audit-h5').length,1);
  const {enqueueDurableTask,drainDurableTasks}=await import('../src/server/durable-tasks');
  await enqueueDurableTask('race',{kind:'test'});let calls=0;
  const handler=async()=>{calls++;await new Promise(r=>setTimeout(r,100));};
  await Promise.all([drainDurableTasks(handler),drainDurableTasks(handler)]);assert.equal(calls,1);
  await enqueueDurableTask('retry',{kind:'test'});
  await drainDurableTasks(async(_,ctx)=>{await ctx.saveCheckpoint({step:1});throw new Error('simulated failure');});
  const row=(await pool.query('SELECT payload FROM studio_tasks WHERE id=$1',['retry'])).rows[0].payload;
  assert.equal(row.done,false);assert.equal(row.attempts,1);row.readyAt=0;
  await pool.query('UPDATE studio_tasks SET ready_at=0,payload=$2 WHERE id=$1',['retry',JSON.stringify(row)]);
  await drainDurableTasks(async(_,ctx)=>{assert.equal(ctx.checkpoint.step,1);});
  assert.equal((await pool.query('SELECT done FROM studio_tasks WHERE id=$1',['retry'])).rows[0].done,true);
  console.log('PASS: PostgreSQL row-lock merge, stale revision rejection, usage deduplication, task exclusion and checkpoint retry.');
}finally {
  if(pool)await pool.end();await admin.query(`DROP SCHEMA ${schema} CASCADE`);await admin.end();
}
