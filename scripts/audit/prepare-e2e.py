"""Prepare only isolated audit drafts; never approve or touch the real project store."""
import pathlib, os, subprocess, json
root=pathlib.Path(__file__).resolve().parents[2]
out=root/'docs/full-audit-2026-12-11/e2e-2026-12-12'
fixture=pathlib.Path((out/'runtime-path.txt').read_text())
assert str(fixture).startswith('/private/tmp/lecture-audit-live-e2e-')
env=dict(os.environ)
for key in ['DATABASE_URL','POSTGRES_URL','REDIS_URL','NETLIFY','NETLIFY_LOCAL','VERCEL','AWS_LAMBDA_FUNCTION_NAME','STUDIO_ACCESS_TOKEN']:env.pop(key,None)
env.update(AUDIT_DRAFT_ONLY='1',TSX_TSCONFIG_PATH=str(root/'tsconfig.json'))
rows=json.loads((out/'prepare-results.json').read_text()) if (out/'prepare-results.json').exists() else []
for lesson in (os.environ.get('AUDIT_LESSONS') or 'formula,data,diagram,language,animation').split(','):
    with open(out/(lesson+'-prepare.log'),'w') as log:
        result=subprocess.run(['/opt/homebrew/bin/node','--import',str(root/'node_modules/tsx/dist/loader.mjs'),str(root/'scripts/audit/export-live.mts'),lesson],cwd=fixture,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=1200)
    row={'lesson':lesson,'exitCode':result.returncode}
    rows=[r for r in rows if r['lesson']!=lesson]+[row];(out/'prepare-results.json').write_text(json.dumps(rows,indent=2));print(json.dumps(row),flush=True)
if any(r['exitCode'] for r in rows):raise SystemExit(1)
