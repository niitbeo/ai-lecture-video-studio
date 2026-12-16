"""Run chapter QA against an isolated localhost store; never replace the main server."""
from pathlib import Path
import os, json, subprocess, tempfile, shutil, time, urllib.request, hashlib
root=Path(__file__).resolve().parents[2]
out=root/'docs/full-audit-2026-12-11/network-chapter-2026-12-12'
marker=out/'runtime-path.txt'
if marker.exists():
    fixture=Path(marker.read_text().strip())
else:
    fixture=Path(tempfile.mkdtemp(prefix='lecture-network-chapter-',dir='/private/tmp'))
    marker.write_text(str(fixture)); (fixture/'data').mkdir()
    for name in ['.next','public','node_modules','package.json']:
        (fixture/name).symlink_to(root/name)
    shutil.copyfile(root/'data/studio-settings.json',fixture/'data/studio-settings.json')
    (fixture/'data/projects.json').write_text('{"projects":[]}')
    (fixture/'data/series.json').write_text('{"series":[]}')
assert str(fixture).startswith('/private/tmp/lecture-network-chapter-')
settings=json.loads((fixture/'data/studio-settings.json').read_text())
assert settings.get('providerId')=='antigravity-cli', 'Keep the connected provider'
script=os.environ.get('AUDIT_SCRIPT','network-chapter-generate.mts')
assert script in ['network-chapter-generate.mts','network-chapter-export.mts','network-chapter-repair.mts']
env=dict(os.environ)
for key in ['DATABASE_URL','POSTGRES_URL','REDIS_URL','NETLIFY','NETLIFY_LOCAL','VERCEL','AWS_LAMBDA_FUNCTION_NAME','STUDIO_ACCESS_TOKEN']:
    env.pop(key,None)
env['TSX_TSCONFIG_PATH']=str(root/'tsconfig.json')
def hashes():
    return {str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'data').glob('*.json')}
before=hashes(); child=None; code=1
try:
    with (out/'isolated-server.log').open('a') as log:
        child=subprocess.Popen(['node',str(root/'node_modules/next/dist/bin/next'),'start','-p','3186','-H','127.0.0.1'],cwd=fixture,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
    for _ in range(40):
        if child.poll() is not None: raise RuntimeError('Fixture server exited; inspect local log')
        try:
            with urllib.request.urlopen('http://127.0.0.1:3186/api/projects',timeout=2) as r:
                if r.status==200: break
        except Exception: time.sleep(.5)
    else: raise RuntimeError('Fixture server unavailable')
    with (out/(script+'.log')).open('a') as log:
        code=subprocess.run(['node','--import',str(root/'node_modules/tsx/dist/loader.mjs'),str(root/'scripts/audit'/script)],cwd=fixture,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=7200).returncode
finally:
    if child:
        child.terminate()
        try: child.wait(timeout=8)
        except subprocess.TimeoutExpired: child.kill(); child.wait()
    result={'realDataUnchanged':before==hashes(),'script':script,'exitCode':code,'mainServerUntouched':True}
    (out/('data-integrity-'+script+'.json')).write_text(json.dumps(result,indent=2))
    print(json.dumps(result),flush=True)
raise SystemExit(code)
