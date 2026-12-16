"""Temporarily use port 3100 for a fixture store, then restore the real store."""
import os, pathlib, signal, subprocess, time, urllib.request, json, hashlib
root = pathlib.Path(__file__).resolve().parents[2]
audit = root / 'docs/full-audit-2026-12-11/live-2026-12-12'
fixture = pathlib.Path((audit / 'runtime-path.txt').read_text())
assert str(fixture).startswith('/private/tmp/lecture-audit-live-')
node = '/opt/homebrew/bin/node'
command = [node, str(root / 'node_modules/next/dist/bin/next'), 'start', '-p', '3100']
pid = int(subprocess.check_output(['lsof','-tiTCP:3100','-sTCP:LISTEN'],text=True).strip())
cwd = subprocess.check_output(['lsof','-a','-p',str(pid),'-d','cwd','-Fn'],text=True)
assert '\nn'+str(root)+'\n' in cwd, 'Existing server is not the workspace server'
before = {str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'data').glob('*.json')}
env = dict(os.environ)
for k in ['DATABASE_URL','POSTGRES_URL','REDIS_URL','NETLIFY','NETLIFY_LOCAL','VERCEL','AWS_LAMBDA_FUNCTION_NAME','STUDIO_ACCESS_TOKEN']:
    env.pop(k,None)
child = None
try:
    os.kill(pid, signal.SIGTERM)
    time.sleep(1)
    with open(audit/'isolated-server.log','w') as log:
        child = subprocess.Popen(command,cwd=fixture,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
    for _ in range(30):
        try:
            with urllib.request.urlopen('http://localhost:3100/api/projects',timeout=1) as r:
                if r.status==200: break
        except Exception: time.sleep(.5)
    else: raise RuntimeError('Fixture server failed to start')
    with open(audit/'export-routes.log','w') as log:
        subprocess.run([str(root/'node_modules/.bin/tsx'),str(root/'scripts/audit/export-live-routes.mts')],cwd=root,env=env,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=800)
finally:
    if child:
        child.terminate()
        try: child.wait(timeout=8)
        except subprocess.TimeoutExpired: child.kill();child.wait()
    with open(audit/'restored-server.log','w') as log:
        restored = subprocess.Popen(command,cwd=root,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
    (audit/'restored-server.pid').write_text(str(restored.pid))
    after = {str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'data').glob('*.json')}
    (audit/'live-data-integrity.json').write_text(json.dumps({'unchanged':before==after,'before':before,'after':after},indent=2))
    print(json.dumps({'restoredPid':restored.pid,'realDataUnchanged':before==after}),flush=True)
