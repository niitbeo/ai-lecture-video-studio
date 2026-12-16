from pathlib import Path
import json,re,zipfile,hashlib
p=Path(__file__).resolve().parents[2]/'docs/full-audit-2026-12-11/sql-chapter-2026-12-12'
files=[f for f in p.iterdir() if f.is_file() and (f.suffix in ['.json','.jpg'] or f.name in ['index.html','REPORT.md','coverage.csv','chapter.txt','sql-chapter-generate.mts.log']) and f.name!='package-verification.json']
for n in range(1,5):
 d=p/f'lesson-{n}';files.extend(f for f in d.iterdir() if f.name in ['preview.html','project.json','lecture.srt','lecture.vtt','motion-preview.mp4','playback.json','readiness.json','scene-1-16x9-1.png'] or f.name.endswith('-contact.jpg') or f.name.startswith('offline-interaction-'))
links=[]
for n in ['index.html','REPORT.md']:
 s=(p/n).read_text();urls=re.findall(r'(?:href|src)="([^"]+)"',s)if n.endswith('html')else re.findall(r'\]\(([^)]+)\)',s)
 links.extend((n,u)for u in urls if not u.startswith(('https:','http:','#')))
missing=[x for x in links if not(p/x[1]).exists()];assert not missing,missing
sensitive=[]
def scan(o,file):
 if isinstance(o,dict):
  for k,v in o.items():
   if k.lower() in ['apikey','access_token','refresh_token','password','secret'] and v:sensitive.append((file,k))
   scan(v,file)
 elif isinstance(o,list):
  for v in o:scan(v,file)
for f in files:
 if f.suffix=='.json':scan(json.loads(f.read_text()),str(f.relative_to(p)))
assert not sensitive, 'Credential fields present; stop packaging'
archive=p/'sql-4-lessons-review.zip'
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6)as z:
 for f in files:z.write(f,str(f.relative_to(p)))
with zipfile.ZipFile(archive)as z:
 assert z.testzip() is None
 names=set(z.namelist());assert all(u in names for _,u in links)
result={'files':len(files),'bytes':archive.stat().st_size,'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'brokenLinks':missing,'credentialFieldsFound':len(sensitive),'zipCrc':'passed'}
(p/'package-verification.json').write_text(json.dumps(result,indent=2));print(json.dumps(result))
