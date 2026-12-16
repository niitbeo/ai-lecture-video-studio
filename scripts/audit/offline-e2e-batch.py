import pathlib,os,subprocess,concurrent.futures,json,shutil
root=pathlib.Path(__file__).resolve().parents[2];out=root/'docs/full-audit-2026-12-11/e2e-2026-12-12'
def check(lesson):
 target=out/lesson
 if (target/'offline-playback.json').exists() and not (target/'offline-playback-before-overlay-fix.json').exists():shutil.copyfile(target/'offline-playback.json',target/'offline-playback-before-overlay-fix.json')
 env=dict(os.environ,AUDIT_EXPORT_DIR=str(target))
 with open(target/'offline-run.log','w') as log:r=subprocess.run(['/opt/homebrew/bin/node','--import','tsx','scripts/audit/offline-live-playback.mts'],cwd=root,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=240)
 result={'lesson':lesson,'exitCode':r.returncode};print(json.dumps(result),flush=True);return result
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:rows=list(pool.map(check,['formula','data','diagram','animation','interactive']))
(out/'offline-final-results.json').write_text(json.dumps(rows,indent=2))
if any(r['exitCode'] for r in rows):raise SystemExit(1)
