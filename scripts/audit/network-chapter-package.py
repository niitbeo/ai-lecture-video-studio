from pathlib import Path
import json,zipfile,hashlib
out=Path(__file__).resolve().parents[2]/'docs/full-audit-2026-12-11/network-chapter-2026-12-12'
files=[out/n for n in ['index.html','REPORT.md','SOURCES.md','chapter.txt','coverage.csv','oracle.json','chapter-manifest.json','presentation-summary.json','review-notes.json','interaction-results.json','playback-results.json','visual-results.json','final-duration-check.json','cross-lesson-compositions.json','editorial-changes.json','data-integrity-network-chapter-generate.mts.json','switch-interaction-results.json','quiz-interaction-results.json','tcp-interaction-results.json','offline-interaction-results.json'] if (out/n).exists()]
for i in range(1,5):
    directory=out/f'lesson-{i}'
    for name in ['preview.html','project.json','lecture.srt','lecture.vtt','readiness.json','playback.json']:
        p=directory/name
        if p.exists():files.append(p)
    if directory.exists():files.extend(directory.glob('*-contact.jpg'))
    overview=out/f'lesson-{i}-overview.jpg'
    if overview.exists():files.append(overview)
files.extend((out/'first-pass').glob('lesson-2-project.json'))
files.extend((out/'first-pass').glob('switch-step-2-*.png'))
for i in range(1,5):
    files.extend((out/f'lesson-{i}').glob('offline-*.png'))
def scan(value):
    if isinstance(value,dict):
        for k,v in value.items():
            if k.lower() in ['apikey','access_token','refresh_token','password','secret'] and v:raise RuntimeError('Credential field found: '+k)
            scan(v)
    elif isinstance(value,list):
        for v in value:scan(v)
for f in files:
    if f.suffix=='.json':scan(json.loads(f.read_text()))
archive=out/'network-4-lessons-review.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for f in files:z.write(f,str(f.relative_to(out)))
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert all(f'lesson-{i}/preview.html' in z.namelist() for i in range(1,5))
result={'files':len(files),'bytes':archive.stat().st_size,'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'zipCrc':'passed','credentialFieldScan':'passed'}
(out/'package-verification.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result))
