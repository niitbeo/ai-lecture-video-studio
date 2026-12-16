from pathlib import Path
from collections import Counter
import json, html, csv

out=Path(__file__).resolve().parents[2]/'docs/full-audit-2026-12-11/network-chapter-2026-12-12'
def load(name,default=None):
    p=out/name
    return json.loads(p.read_text()) if p.exists() else default
exports=load('export-results.json',[])
visual=load('visual-results.json',[])
notes=load('review-notes.json',{})
final_checks=load('final-duration-check.json',[])
chapters=[]
for i in range(1,5):
    project=load(f'lesson-{i}-project.json',{})
    if not project: continue
    scenes=project.get('beats',[])
    chapter={'lesson':i,'title':project.get('title'),'sceneCount':len(scenes),'h5Count':sum(bool(b.get('h5Html')) for b in scenes),'titleCardCount':sum(b.get('visualMode')=='title-card' for b in scenes),'durationSec':round(sum(b.get('durationMs',0) for b in scenes)/1000,1),'approved':bool(project.get('reviewedByTeacher')),'previewExists':(out/f'lesson-{i}/preview.html').exists()}
    chapters.append(chapter)
(out/'chapter-manifest.json').write_text(json.dumps(chapters,ensure_ascii=False,indent=2))
with (out/'coverage.csv').open('w') as f:
    writer=csv.writer(f);writer.writerow(['lesson','scene','title','h5','code_read','run','visual_review','content_review','notes','evidence'])
    for c in chapters:
        for j,b in enumerate(load(f'lesson-{c["lesson"]}-project.json')['beats'],1):
            v=next((x for x in visual if x['lesson']==c['lesson'] and x['scene']==j),{})
            n=notes.get(f'{c["lesson"]}:{j}',{})
            checks=next((x for x in final_checks if x['lesson']==c['lesson'] and x['scene']==j),{})
            is_interactive=(c['lesson'],j) in [(2,6),(3,6),(4,5)]
            read='Controller source read and independent state oracle checked' if is_interactive else 'Narration and rendered data reviewed; full renderer source not exhaustively read'
            issues=','.join(sorted(set(x['code'] for x in checks.get('issues',[]))))
            run=('Chrome both ratios; '+(issues or 'no issue reported by verifier')) if b.get('h5Html') else 'Built-in title card run in complete offline HTML playback'
            evidence=f"lesson-{c['lesson']}/project.json; lesson-{c['lesson']}/scene-{j}-contact.jpg" if b.get('h5Html') else f"lesson-{c['lesson']}/offline-scene-{j}.png"
            writer.writerow([c['lesson'],j,b['title'],bool(b.get('h5Html')),read,run,n.get('visual','chưa xem'),n.get('content','chưa kiểm chứng'),n.get('note',''),evidence])

parts=['''<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mạng máy tính · Chương mẫu 4 bài</title><style>body{font:16px/1.65 system-ui;background:#f3f5f9;color:#17243b;margin:0}main{max-width:1160px;margin:40px auto;padding:0 22px}h1{font-size:38px;line-height:1.2}h2{font-size:23px}.badge{font-size:12px;letter-spacing:.1em;color:#325eb1}.note{padding:16px 22px;border-left:4px solid #d69a25;background:#fff7df}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}article{background:white;border:1px solid #dce2ec;border-radius:16px;padding:22px}article img{width:100%;border-radius:6px}a{color:#2256b5}button{background:#153e79;color:#fff;border:0;border-radius:8px;padding:12px 18px;cursor:pointer;font-size:15px}iframe{width:100%;height:850px;border:1px solid #dce2ec;background:white;border-radius:12px}.links a{margin-right:18px}.muted{color:#5a6679}@media(max-width:720px){.grid{grid-template-columns:1fr}h1{font-size:29px}iframe{height:750px}}</style><main><p class="badge">BẢN THỬ HỌC LIỆU ĐẠI HỌC · 12/12/2026</p><h1>Mạng máy tính<br>Hành trình dữ liệu qua các lớp</h1><p>Từ đóng gói thông điệp, học bảng MAC và định tuyến IPv4 đến phục hồi dữ liệu ở TCP.</p><p class="note">Được tạo bằng AI qua ứng dụng. Đây là bản thử để xem cách trình bày, chưa được giáo viên duyệt để dùng chính thức. Các mô hình dùng dữ liệu lab, không phát gói tin thật.</p><p class="links"><a href="REPORT.md">Đánh giá và hướng tiếp theo</a><a href="SOURCES.md">Nguồn đối chiếu</a><a href="chapter.txt">Học liệu đầu vào</a><a href="coverage.csv">Bảng kiểm từng cảnh</a><a href="network-4-lessons-review.zip">Tải cả chương ZIP</a></p><div class="grid">''']
for c in chapters:
    i=c['lesson']; title=html.escape(c['title']); minutes=f'{int(c["durationSec"]//60)}:{int(c["durationSec"]%60):02d}'
    parts.append(f'<article><p class="badge">BÀI {i}/4</p><h2>{title}</h2><p class="muted">{c["sceneCount"]} cảnh: {c["h5Count"]} H5 + {c["titleCardCount"]} thẻ mở bài · {minutes}</p>')
    if (out/f'lesson-{i}-overview.jpg').exists():parts.append(f'<a href="lesson-{i}-overview.jpg"><img loading="lazy" src="lesson-{i}-overview.jpg" alt="Các cảnh của bài {i}"></a>')
    if c['previewExists']:parts.append(f'<p><button onclick="show({i})">Xem và nghe bài {i}</button> <a href="lesson-{i}/preview.html" target="_blank">Mở riêng / lưu HTML</a></p><p><a href="lesson-{i}/lecture.srt">Phụ đề SRT</a> · <a href="lesson-{i}/project.json">Dữ liệu dự án</a></p>')
    else:parts.append('<p>Chưa có bản xem đầy đủ. Xem trạng thái trong báo cáo.</p>')
    parts.append('</article>')
parts.append('''</div><section id="viewer" hidden><h2 id="viewtitle">Bài giảng</h2><p>Trong khung bên dưới, bấm Phát để nghe lời giảng. Có thể chọn cảnh, tua, đổi tỷ lệ và sử dụng điều khiển của mô hình.</p><iframe id="player" title="Bài giảng tương tác" allow="autoplay"></iframe></section><p class="muted">HTML chứa học liệu và thư viện nhúng để kiểm thử offline. Các liên kết nguồn bên ngoài cần Internet.</p></main><script>function show(n){const s=document.getElementById('viewer');s.hidden=false;document.getElementById('viewtitle').textContent='Bài '+n+' / 4';document.getElementById('player').src='lesson-'+n+'/preview.html';s.scrollIntoView({behavior:'smooth'})}</script></html>''')
(out/'index.html').write_text('\n'.join(parts))
engines=Counter(e for v in visual for e in v.get('engines',[]))
(out/'presentation-summary.json').write_text(json.dumps({'chapters':chapters,'renderedSourceEngineCounts':engines,'visualRows':len(visual),'reviewedRows':len(notes),'limitations':'Engine names are not evidence of rendered diversity or scientific correctness.'},ensure_ascii=False,indent=2))
print(json.dumps(chapters,ensure_ascii=False))
