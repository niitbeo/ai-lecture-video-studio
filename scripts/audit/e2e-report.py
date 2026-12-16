import pathlib,json,hashlib,html,csv
root=pathlib.Path(__file__).resolve().parents[2];out=root/'docs/full-audit-2026-12-11/e2e-2026-12-12';live=out.parent/'live-2026-12-12'
names={'formula':'Công thức','data':'Số liệu','diagram':'Sơ đồ','language':'Ngoại ngữ','animation':'Hoạt hình','interactive':'Tương tác'}
rows=[];cards=[];manifest={}
for key,label in names.items():
 d=out/key;r=json.loads((d/'result.json').read_text());executed=r['status']=='exported'
 row={'item':key,'codeRead':'Studio save/review, preflight, HTML/PDF/MP4 routes and renderer','executed':r['status'],'visualReview':'6 sampled MP4 frames + Studio images; not full continuous video' if executed else 'Studio source-review gate; no exported video','contentVerified':'PDF all narration/source + SRT all narration + MP4 duration/frame count; synthetic source only' if executed else 'blocked lexical source match 66/100; original content preserved','evidence':f'{key}/result.json'}
 if executed:
  v=json.loads((d/'export-validation.json').read_text());o=json.loads((d/'offline-playback.json').read_text());p=json.loads((d/'project.json').read_text())
  row.update(mp4Seconds=v['mp4']['videoSeconds'],frames=v['mp4']['frames'],pdfPages=v['pdf']['pages'],offlineSeenScenes=len(o['seenBeats']),offlineFinished=o['finished']['globalMs']==sum(b['durationMs']for b in p['beats']))
  links=' · '.join(f'<a href="{key}/{file}">{text}</a>'for file,text in [('route-lecture.html','HTML offline'),('lecture.pdf','PDF'),('lecture.srt','SRT'),('lecture.vtt','VTT'),('result.json','Studio/API'),('export-validation.json','Đối chiếu'),('offline-playback.json','Phát trọn HTML')])
  cards.append(f'<article><h2>{label}</h2><p>6 cảnh · {row["mp4Seconds"]:.2f} giây · {row["frames"]} khung hình · {row["pdfPages"]} trang PDF</p><video controls preload="metadata" poster="{key}/mp4-contact.jpg" src="{key}/lecture.mp4"></video><p>{links}</p></article>')
  for file in ['project.json','route-lecture.html','lecture.mp4','lecture.pdf','lecture.srt','lecture.vtt']:
   manifest[f'{key}/{file}']=hashlib.sha256((d/file).read_bytes()).hexdigest()
 else:cards.append(f'<article><h2>{label} — chưa xuất</h2><p>Kiểm nguồn chặn cảnh “She has not finished yet” vì mức khớp từ ngữ 66/100. Không sửa hoặc bỏ lời giảng để vượt cửa kiểm.</p><a href="language/result.json">Bằng chứng HTTP 422</a></article>')
 rows.append(row)
(out/'coverage.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
with open(out/'coverage.csv','w')as f:
 w=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for r in rows for k in r)));w.writeheader();w.writerows(rows)
(out/'artifact-sha256.json').write_text(json.dumps(manifest,indent=2))
interaction=json.loads((out/'interactive/offline-interaction.json').read_text())
summary={'date':'2026-12-12','fullSystemAccepted':False,'realTeacherApproval':False,'studioLessonsExercised':6,'exportedLessons':5,'blockedLessons':['language'],'exportedScenes':30,'mp4Frames':sum(r.get('frames',0)for r in rows),'pdfPages':sum(r.get('pdfPages',0)for r in rows),'interactiveOfflineCases':len(interaction['cases']),'interactiveOfflinePassed':sum(r['status']=='passed'for r in interaction['cases']),'realProjectDataUnchanged':json.loads((out/'data-integrity.json').read_text())['unchanged'],'cost':'CLI usage recorded; invoiced cost/quota unverified. Zero USD in usage is not evidence of free calls.'}
(out/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
(out/'gallery.html').write_text('<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Bằng chứng kiểm học liệu</title><style>body{font:16px/1.6 system-ui;margin:auto;max-width:1100px;padding:28px;background:#f5f3ee;color:#182b35}h1{font-size:30px}article{background:white;padding:24px;border-radius:16px;margin:24px 0;border:1px solid #ddd}video{width:100%;max-height:620px;background:#151515;border-radius:8px}a{color:#165a9c}.note{padding:18px;background:#fff1d6;border-left:5px solid #bb6a1a}</style><h1>Kiểm Studio → duyệt → xuất · 12/12/2026</h1><p class="note"><b>Chưa nghiệm thu toàn hệ thống.</b> Chỉ dùng học liệu kiểm thử tự soạn và duyệt giả lập. Video đã giải mã toàn tệp và xem ảnh theo cảnh; chưa xác nhận xem/nghe trọn toàn bộ. Không sửa bài đang sử dụng.</p><p><a href="REPORT.md">Báo cáo</a> · <a href="coverage.csv">Bảng bao phủ</a> · <a href="interactive/offline-interaction.json">12 phép thử tương tác offline</a></p>'+''.join(cards)+'</html>')
print(json.dumps(summary,ensure_ascii=False))
