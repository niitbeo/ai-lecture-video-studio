"""Use an isolated store on localhost:3100 and always restore the original server."""
import os,pathlib,signal,subprocess,time,urllib.request,json,hashlib
root=pathlib.Path(__file__).resolve().parents[2]
out=root/'docs/full-audit-2026-12-11/e2e-2026-12-12'
fixture=pathlib.Path((out/'runtime-path.txt').read_text())
if os.environ.get('AUDIT_SCRIPT') == 'appearance-studio.mts':
 out=root/'docs/full-audit-2026-12-11/appearance-fix-2026-12-12'
assert str(fixture).startswith('/private/tmp/lecture-audit-live-e2e-')
node='/opt/homebrew/bin/node'
command=[node,str(root/'node_modules/next/dist/bin/next'),'start','-p','3100']
pid=int(subprocess.check_output(['lsof','-tiTCP:3100','-sTCP:LISTEN'],text=True).strip())
cwd=subprocess.check_output(['lsof','-a','-p',str(pid),'-d','cwd','-Fn'],text=True)
assert '\nn'+str(root)+'\n' in cwd,'Port 3100 is not the workspace server'
hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'data').glob('*.json')}
before=hashes();env=dict(os.environ)
for k in ['DATABASE_URL','POSTGRES_URL','REDIS_URL','NETLIFY','NETLIFY_LOCAL','VERCEL','AWS_LAMBDA_FUNCTION_NAME','STUDIO_ACCESS_TOKEN']:env.pop(k,None)
child=None
script=os.environ.get('AUDIT_SCRIPT','studio-live-e2e.mts')
assert script in ['studio-live-e2e.mts','export-approved-html.mts','appearance-studio.mts']
try:
 os.kill(pid,signal.SIGTERM);time.sleep(1)
 with open(out/'isolated-server.log','w') as log:child=subprocess.Popen(command,cwd=fixture,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
 for _ in range(50):
  try:
   with urllib.request.urlopen('http://localhost:3100/api/projects',timeout=1) as r:
    if r.status==200:break
  except Exception:time.sleep(.5)
 else:raise RuntimeError('Isolated server did not start')
 with open(out/('html-reexport.log' if script=='export-approved-html.mts' else 'studio-run.log'),'w') as log:
  subprocess.run([node,'--import','tsx',str(root/'scripts/audit'/script)],cwd=root,env=env,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=5400)
finally:
 if child:
  child.terminate()
  try:child.wait(timeout=8)
  except subprocess.TimeoutExpired:child.kill();child.wait()
 with open(out/'restored-server.log','w') as log:restored=subprocess.Popen(command,cwd=root,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
 (out/'restored-server.pid').write_text(str(restored.pid));after=hashes()
 (out/'data-integrity.json').write_text(json.dumps({'unchanged':before==after,'before':before,'after':after},indent=2))
 print(json.dumps({'restoredPid':restored.pid,'realDataUnchanged':before==after}),flush=True)
