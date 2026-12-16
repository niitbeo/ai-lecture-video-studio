"""Run the SQL chapter audit in its own local data store and restore the workspace server."""
import pathlib,os,json,subprocess,signal,time,tempfile,urllib.request,hashlib,shutil
root=pathlib.Path(__file__).resolve().parents[2];out=root/'docs/full-audit-2026-12-11/sql-chapter-2026-12-12'
marker=out/'runtime-path.txt'
if marker.exists():fixture=pathlib.Path(marker.read_text())
else:
 fixture=pathlib.Path(tempfile.mkdtemp(prefix='lecture-sql-chapter-',dir='/private/tmp'));marker.write_text(str(fixture));(fixture/'data').mkdir()
 for name in ['.next','public','node_modules','package.json']:(fixture/name).symlink_to(root/name)
 shutil.copyfile(root/'data/studio-settings.json',fixture/'data/studio-settings.json')
 (fixture/'data/projects.json').write_text('{"projects":[]}');(fixture/'data/series.json').write_text('{"series":[]}')
assert str(fixture).startswith('/private/tmp/lecture-sql-chapter-')
settings=json.loads((fixture/'data/studio-settings.json').read_text());assert settings.get('providerId')=='antigravity-cli','Do not change connected AI provider'
script=os.environ.get('AUDIT_SCRIPT','sql-chapter-generate.mts');assert script in ['sql-chapter-generate.mts','sql-chapter-repair.mts','sql-chapter-export.mts','sql-chapter-review.mts']
node='/opt/homebrew/bin/node';command=[node,str(root/'node_modules/next/dist/bin/next'),'start','-p','3100']
pid=int(subprocess.check_output(['lsof','-tiTCP:3100','-sTCP:LISTEN'],text=True).strip());cwd=subprocess.check_output(['lsof','-a','-p',str(pid),'-d','cwd','-Fn'],text=True);assert '\nn'+str(root)+'\n' in cwd
hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'data').glob('*.json')};before=hashes();env=dict(os.environ)
for key in ['DATABASE_URL','POSTGRES_URL','REDIS_URL','NETLIFY','NETLIFY_LOCAL','VERCEL','AWS_LAMBDA_FUNCTION_NAME','STUDIO_ACCESS_TOKEN']:env.pop(key,None)
env['TSX_TSCONFIG_PATH']=str(root/'tsconfig.json');child=None
try:
 os.kill(pid,signal.SIGTERM);time.sleep(1)
 with open(out/'isolated-server.log','a') as log:child=subprocess.Popen(command,cwd=fixture,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
 for _ in range(40):
  try:
   with urllib.request.urlopen('http://localhost:3100/api/projects',timeout=2) as r:
    if r.status==200:break
  except Exception:time.sleep(.5)
 else:raise RuntimeError('Isolated server failed')
 with open(out/(script+'.log'),'a') as log:subprocess.run([node,'--import',str(root/'node_modules/tsx/dist/loader.mjs'),str(root/'scripts/audit'/script)],cwd=fixture,env=env,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=7200)
finally:
 if child:
  child.terminate()
  try:child.wait(timeout=8)
  except subprocess.TimeoutExpired:child.kill();child.wait()
 with open(out/'restored-server.log','a') as log:restored=subprocess.Popen(command,cwd=root,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
 result={'restoredPid':restored.pid,'realDataUnchanged':before==hashes(),'script':script};(out/'data-integrity.json').write_text(json.dumps(result,indent=2));print(json.dumps(result),flush=True)
