from pathlib import Path
from collections import Counter
import json,csv,html,zipfile
OUT=Path(__file__).resolve().parents[2]/'docs/full-audit-2026-12-11/sql-chapter-2026-12-12'
load=lambda n:json.loads((OUT/n).read_text())
visual=load('visual-results.json'); exports=sorted(load('export-results.json'),key=lambda r:r['lesson'])
# Aggregate completed per-lesson evidence; concurrent workers must not lose another worker's row.
playbacks=[]
for n in range(1,5):
 r=load(f'lesson-{n}/playback.json');playbacks.append(dict(lesson=n,passed=r['passed'],seen=r['seenBeats'],durationMs=r['durationMs'],errors=r['errors'],failedRequests=r['failedRequests']))
(OUT/'playback-results.json').write_text(json.dumps(playbacks,ensure_ascii=False,indent=2))
notes={
(1,1):'Sơ đồ ELK nhỏ trong khung lớn; bản dọc cần phóng to.',(1,2):'Bảng SinhVien và PK khớp dữ liệu mẫu.',(1,3):'Đúng khóa ngoại/khóa ghép; mô-típ bộ lọc lặp ở B2-C2.',(1,4):'Đối chiếu hợp lệ/vi phạm; lặp hợp lý hai phía.',(1,5):'Đúng An=2, Bình=1, Chi=0; tiêu đề lặp hai lần.',(1,6):'Lỗi: INSERT thiếu INTO; chèn lại Chi trùng PK nhưng gắn nhãn hợp lệ; không có nút thực hành.',(1,7):'Cầu nối đúng bài kế tiếp; cùng kiểu thẻ tổng kết như B3/B4.',
(2,1):'Nhắc bài trước và báo bài JOIN kế tiếp đúng chuỗi.',(2,2):'Bộ lọc lặp B1-C3; sơ đồ rất nhỏ, nhất là bản dọc.',(2,3):'Truy vấn và kết quả (2,9),(1,8) đúng; codeStepper lặp xuyên 4 bài.',(2,4):'Đúng: không ORDER BY thì không cam kết thứ tự; dữ liệu gốc không đổi.',(2,5):'Đúng SQL=2, WEB=1; 3 đăng ký khác 2 sinh viên.',(2,6):'22/22 ngưỡng đúng và reset đúng; tua ghi đè tham số người học cả trong HTML offline.',(2,7):'Ba lớp dữ liệu/điều kiện/kết quả; phối cảnh giúp đổi hình nhưng vẫn model + ghi chú.',
(3,1):'Mẫu comparison-vs giống cảnh kế tiếp; mở bài đã đưa phần lớn kết luận.',(3,2):'Dữ liệu và khóa nối đúng; không có animation ghép hàng như ý định.',(3,3):'SQL ON ma_sv đúng; lời đọc “theo ma_sv và môn” cần sửa để không lẫn điều kiện nối với ORDER BY.',(3,4):'LEFT JOIN giữ Chi với NULL, không đổi thành 0; xrayDiff là so sánh minh họa.',(3,5):'INNER 3/LEFT 4 đúng; bản dọc giữ hai bảng cạnh nhau nên chữ nhỏ.',(3,6):'8/8 kết quả/đúng-sai đúng; lộ đáp án trước khi đoán và giữ phản hồi cũ khi đổi JOIN.',(3,7):'Cầu nối đúng giao dịch; lặp cấu trúc thẻ tổng kết.',
(4,1):'Sơ đồ chương đúng; chữ bản dọc nhỏ.',(4,2):'Đồng hồ chỉ trạng thái cố định; không phải số liệu tính toán. Sơ đồ trạng thái phù hợp hơn.',(4,3):'Dữ liệu 5/0 đúng; ELK nhỏ, đặc biệt bản dọc.',(4,4):'BEGIN/UPDATE/INSERT INTO/COMMIT và 4/1 đúng; cửa sổ code lặp.',(4,5):'ROLLBACK trước chốt về 5/0, không đảo COMMIT: đúng.',(4,6):'72/72 đối chiếu trạng thái đúng; giữ thao tác khi tua. Mô hình hữu hạn 5/0 ↔ 4/1, không phải máy SQL.',(4,7):'Kết chương đúng 4 phần, không tạo bài thứ 5; cùng thẻ tổng kết.'}
findings=[
{'id':'F01','priority':'Cao','where':'Bài 1 · cảnh 6','title':'SQL sai và diễn giải trạng thái sai','detail':"AI viết INSERT SinhVien VALUES (3,'Chi','CNTT2') thiếu INTO. Sửa cú pháp vẫn trùng ma_sv=3 đã có; nhãn ‘Hợp lệ’ sai trong trạng thái nguồn. Không được dùng nguyên bản để dạy.",'evidence':'generated-sql-findings.json'},
{'id':'F02','priority':'Cao','where':'Bài 1 · cảnh 6','title':'Nói thực hành nhưng không có điều khiển','detail':'Lời hướng dẫn yêu cầu chọn/thử, nhưng H5 chỉ chạy tô dòng code; số input/button/select là 0 ở cả hai tỷ lệ.','evidence':'lesson-1/scene-6-contact.jpg'},
{'id':'F03','priority':'Cao','where':'Bài 2 · cảnh 6','title':'Tua ghi đè tham số của người học','detail':'Bộ lọc đúng ở 11 ngưỡng trên mỗi tỷ lệ. Chọn 10 rồi tua 35% bị đổi thành 9; lỗi tái hiện cả HTML offline. Reset trả 8 đúng.','evidence':'interaction-results.json'},
{'id':'F04','priority':'Vừa','where':'Bài 3 · cảnh 6','title':'Bài dự đoán hiện sẵn đáp án; phản hồi cũ không xóa','detail':'Tiêu đề/biểu đồ/bảng đã hiện 3 và 4 hàng trước khi kiểm tra. Sau đáp án LEFT đúng, đổi sang INNER vẫn hiện “Chính xác! LEFT JOIN trả về 4 hàng.”','evidence':'interaction-join-results.json'},
{'id':'F05','priority':'Vừa','where':'Cả chương','title':'Luân phiên engine chưa đủ chống lặp cách giảng','detail':'codeStepper có ở cả 4 bài; 4 cảnh kết đều chung nhóm editorial-takeaway. B3-C1 và B3-C2 cùng comparison-vs liên tiếp. Đổi bên hình/ghi chú hoặc màu không tạo hoạt động học mới.','evidence':'repetition-code-panels.jpg'},
{'id':'F06','priority':'Vừa','where':'B1-C1, B2-C2, B3-C5, B4-C1/C3','title':'Bản dọc thu nhỏ sơ đồ quá nhiều','detail':'Không thấy chữ vượt khung ở lần kiểm cuối, nhưng nhìn toàn cảnh 9:16 vẫn phải phóng to để đọc mã/nhãn. Không thể lấy “không overflow” làm tiêu chí đủ cho giảng dạy.','evidence':'lesson-4/scene-3-contact.jpg'},
{'id':'F07','priority':'Vừa','where':'Bài 3 · cảnh 3','title':'Lời giảng dễ nhầm khóa JOIN với thứ tự sắp xếp','detail':'Câu “Chạy INNER JOIN theo ma_sv và môn” cần sửa: điều kiện nối chỉ ma_sv; môn nằm trong ORDER BY. SQL hiển thị có ON đúng.','evidence':'lesson-3/scene-3-contact.jpg'},
{'id':'F08','priority':'Theo dõi','where':'Bài 4 · cảnh 2','title':'Đổi sang đồng hồ nhưng chưa tăng giá trị giải thích','detail':'Đồng hồ có vùng trạng thái, không đo một đại lượng tính toán. Nên dùng đồ thị chuyển trạng thái và nhánh rollback để giải thích giao dịch; không ép đổi hình chỉ để tăng số loại.','evidence':'lesson-4/scene-2-contact.jpg'},
{'id':'F09','priority':'Vừa','where':'Các đoạn chuyển bài','title':'Kiểm nguồn cần biết phạm vi chương','detail':'6 cảnh bị SOURCE_REVIEW vì nhắc thuật ngữ bài trước/sau. Trong học liệu chương, các thuật ngữ này có nguồn. Giữ yêu cầu duyệt và bổ sung liên kết nguồn liên bài; không bỏ qua cảnh báo hàng loạt.','evidence':'export-results.json'},
{'id':'F10','priority':'Vừa','where':'Kịch bản → H5','title':'Ý tưởng tương tác bị cắt ngắn trong dữ liệu cảnh','detail':'sanitizeBeats cắt visualConcept 260 và animationAction 220 ký tự. Có 15/28 visualConcept chạm giới hạn; cả 4 cảnh thực hành có animationAction dài 220. Đây là rủi ro mất yêu cầu; chưa chứng minh riêng việc cắt là nguyên nhân duy nhất của F02.','evidence':'lesson-1-storyboard.json'}]
findings.append({'id':'F11','priority':'Vừa','where':'Bài 3 · cảnh 6 · 9:16','title':'Refit sau tua chưa cho bố cục ổn định','detail':'Ở cùng mốc 35%, lượt đầu và lượt quay lại đổi vị trí/chiều cao bảng điều khiển, khoảng 22,46% pixel mẫu khác nhau. Tái hiện khi __seek đi kèm __studioRefit; chưa kết luận mọi đường phát HTML đều gặp. Số hàng không đổi.','evidence':'join-rewind-comparison.jpg'})
# Count from current artifacts, not a hand-entered coverage percentage.
trunc=sum(len(b.get('visualConcept',''))==260 for n in range(1,5) for b in load(f'lesson-{n}-project.json')['beats'])
findings[-1]['detail']=findings[-1]['detail'].replace('15/28',f'{trunc}/28')
(OUT/'findings.json').write_text(json.dumps(findings,ensure_ascii=False,indent=2))
rows=[]
for r in sorted(visual,key=lambda r:(r['lesson'],r['scene'])):
 n,i=r['lesson'],r['scene'];rows.append({'lesson':n,'scene':i,'title':r['title'],'code_read':'Đã đọc logic tương tác' if i==6 and n in [2,3,4] else 'Chưa đọc toàn bộ JS; đã phân tích cấu trúc/engine và nội dung liên quan','run':'Đã chạy Chrome 16:9 + 9:16; tua 0/35/70/100% và quay lại 35%','image_viewed':'Đã xem contact sheet 0/70/100% của hai tỷ lệ','content_verified':notes[n,i],'controls':len(r['aspects'][0]['controls']),'engine':', '.join(e for e in r['engines'] if '.' in e) or r['template'],'actual_shell':r.get('actualShell') or 'Không có metadata shell','evidence':f'lesson-{n}/scene-{i}-contact.jpg'})
with (OUT/'coverage.csv').open('w') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
usage=[]
for n in range(1,5):
 for h in load(f'lesson-{n}-project.json').get('tokenHistory',[]):usage.append({k:h.get(k) for k in ['stage','provider','model','inputTokens','outputTokens','totalTokens','costUsd']}|{'lesson':n})
(OUT/'usage-summary.json').write_text(json.dumps({'records':usage,'reportedTokens':sum(x['totalTokens']or 0 for x in usage),'costNote':'costUsd=0 là số ứng dụng ghi cho CLI, không chứng minh miễn phí hay hóa đơn Google bằng 0.'},ensure_ascii=False,indent=2))
links='\n'.join(f"| {r['lesson']} | [{r['title'].split('— ',1)[-1]}](lesson-{r['lesson']}/preview.html) | {r['durationMs']/1000:.2f} giây | 7 | {'0' if r['lesson']==1 else '1'} |"for r in exports)
findtext='\n\n'.join(f"### {f['id']} — {f['title']} ({f['priority']})\n\n{f['where']}. {f['detail']} [Bằng chứng]({f['evidence']})."for f in findings)
coverage='\n'.join(f"| {r['lesson']}.{r['scene']} | {r['code_read']} | Đã chạy | Đã xem | {r['content_verified']} | [Ảnh]({r['evidence']}) |"for r in rows)
report=f'''# Đánh giá 4 bài SQL sinh thật — 12/12/2026

**Kết luận: đa dạng hình thức ở mức vừa; tương tác chưa ổn định; chưa đủ điều kiện dùng nguyên bản để giảng.** Tạo được 4 bài liên tiếp, 28/28 cảnh H5. Lỗi nội dung SQL, mất tương tác và lặp bố cục vẫn lọt qua quá trình sinh. Đây là phép thử một chương CNTT, không phải nghiệm thu toàn hệ thống.

## Mở sản phẩm

Mở [trang xem và đối chiếu](index.html). Bấm **Mở bài có lời đọc** để phát đủ bài, đổi 16:9/9:16, tua và thử thao tác khi dừng. 4 HTML tự chứa thư viện và âm thanh. Tất cả là **bản QA chưa được giảng viên duyệt**. Lỗi được giữ nguyên để đánh giá; không sửa đầu ra rồi coi là năng lực tự sinh.

| Bài | Nội dung / bản xem | Thời lượng thực | Cảnh | Cảnh có điều khiển thật |
|---|---|---:|---:|---:|
{links}

Tổng **358,42 giây (~5 phút 58 giây)**. Đây là 4 bài ngắn thử nghiệm, không phải 4 tiết 45–50 phút. Mỗi MP4 `motion-preview.mp4` chỉ là **montage 28 giây, 4 giây/cảnh, không lời đọc**; không dùng thay video bài giảng đủ thời lượng. Nội dung có lời đọc nằm trong HTML. Có SRT/VTT riêng trong từng thư mục.

## Cách sinh và kiểm

- Một chương tự soạn có 4 mục, cùng bộ dữ liệu sinh viên giả lập. Chia mục bằng parser cục bộ; không gọi AI phân chương. Xem [học liệu nguồn](chapter.txt), [outline](outline.json) và [tiêu chí chốt trước khi chạy](evaluation-protocol.json).
- Gọi AI thật qua provider/model được ứng dụng ghi là `antigravity-cli / gemini-4-neon-high`: 4 lượt tạo kịch bản và 4 batch H5 cho 28 cảnh, có retry/rescue. Không đánh đồng 8 request API ứng dụng với 8 lượt gọi mô hình. Xem [log](sql-chapter-generate.mts.log), [thống kê usage](usage-summary.json). Giá 0 trong metadata CLI không chứng minh không phát sinh chi phí nhà cung cấp.
- Sinh bài tuần tự qua `/api/series`, `/api/projects`, `/api/generate`, `/api/generate-h5` batch-all. Bộ nhớ hình ảnh của bài trước được ghi trước khi sinh bài sau (`series-after-1..4.json`). Không dùng 4 project độc lập bỏ qua ngữ cảnh chương.
- Mỗi bài yêu cầu tự chọn diện mạo (`userPickedTheme:false`). Không kiểm đường Home tự kế thừa khóa thương hiệu của series. Đây là đường batch-all API, không phải kiểm toàn bộ thao tác Home/Studio.
- Chạy trên kho dữ liệu bản sao localhost. [Bằng chứng toàn vẹn](data-integrity.json): dữ liệu dự án thật giữ nguyên; server workspace đã khôi phục. Không triển khai hosting. Không sửa code sản phẩm trong đợt đo này.

## Mức linh động và sự lặp lại

| Khía cạnh | Quan sát thực tế | Đánh giá |
|---|---|---|
| Mạch chương | Bảng/khóa → truy vấn → JOIN → giao dịch; có cầu nối, giữ dữ liệu; kết ở bài 4 | Có ích, khá tốt trong mẫu này |
| Loại hình | Có bảng, flow, so sánh, cột, code, lớp phối cảnh, đồng hồ, mô hình trạng thái | Có biến đổi; chưa khai thác sâu cách học |
| Plugin thực dùng | 7 phương thức được phát hiện trong 13 cảnh; 5 cảnh dùng DSL cứu hộ và 10 cảnh HTML/SVG tùy biến không gọi các phương thức này | Không lấy tên engine dự kiến làm bằng chứng đã dùng |
| Chạy code | `AlgoViz.codeStepper` tại B1-C6, B2-C3, B3-C3, B4-C4 | Lặp hợp lý với SQL, nhưng cả 4 đều cửa sổ + tô dòng; thiếu thay đổi theo mục tiêu |
| Kết bài | 4/4 thuộc nhóm `editorial-takeaway`; B1/B3/B4 cùng thẻ cột và kết luận, B2 thay bằng phối cảnh | Nhịp kết bài dễ đoán |
| Lặp liền nhau | B3-C1 và B3-C2 đều `dsl:comparison-vs` | Lặp rõ, làm yếu tiến trình mở bài → giải thích |
| Lặp có mục đích | Bộ dữ liệu An/Bình/Chi; bảng code; cột so sánh số đăng ký | Nên giữ sự nhất quán; không ép mỗi cảnh thành loại hình khác |
| Lặp cần cải thiện | Prism ở B1-C3/B2-C2; khung hình + ghi chú; thẻ tổng kết | Đổi màu hoặc đảo trái/phải chưa đủ |
| Màu tự động | Cả 4 `midnight-tech / edu-dark-keynote`; B1/B4 `trust-blue`, B2/B3 `tech-purple` | Có tự đổi palette nhưng tổng thể vẫn tối/cyan rất giống nhau |

Xem [4 cửa sổ code đặt cạnh nhau](repetition-code-panels.jpg) và [4 cảnh tổng kết](repetition-summary-panels.jpg). Kiểm tra cấu trúc tự động phát hiện 15 cặp gần nhau ([JSON](all-lessons-compositions.json)); **không kết luận cả 15 là trùng nội dung**: cùng wrapper của biểu đồ và so sánh cũng có thể tạo điểm tương đồng. Kết luận trên dựa cả ảnh thực.

Màu nền/chủ đạo và màu nhấn nên tách vai trò, đồng thời giữ màu đúng/sai/cảnh báo độc lập. Trong chương này, giữ một nền chung là hợp lý; cần đổi điểm nhấn theo vai trò nội dung và thay bố cục/thao tác học. Chuyển mỗi bài sang một nền khác chỉ để tránh chán có thể làm mất nhận diện chương. Chưa có A/B light/dark trong phép thử này.

## Mô phỏng nào thực sự tương tác?

- **25/28 cảnh không có input/button/select:** hoạt hình trình bày hoặc tô dòng/hiện số. Không gọi đây là thí nghiệm tương tác. Chuyển động khác 0 pixel không chứng minh có mô hình tính toán.
- **B2-C6:** lọc bảng theo ngưỡng 0..10 bằng quy tắc trên dữ liệu cố định. 22/22 ngưỡng đúng, reset về 8 đúng; tua vẫn làm mất lựa chọn. [Kết quả](interaction-results.json).
- **B3-C6:** bài dự đoán JOIN, 5 nút. 8/8 trường hợp INNER/LEFT × đoán 3/4 × hai tỷ lệ trả bảng và chấm đúng/sai đúng. Có lỗi lộ đáp án và phản hồi cũ. [Kết quả](interaction-join-results.json).
- **B4-C6:** mô hình trạng thái hữu hạn, 4 nút. 72/72 đối chiếu qua 3 chu kỳ/tỷ lệ: đầu 5/0; làm việc 4/1 trong khi đã chốt 5/0; COMMIT 4/1; ROLLBACK trước chốt 5/0; khóa rollback sau COMMIT; reset và tua giữ hành động. [Kết quả](interaction-transaction-results.json). Các giá trị được dựng cố định; đây không phải máy thực thi SQL hoặc mô phỏng đồng thời PostgreSQL.
- Cả 3 cảnh tương tác được thử lại bằng chuột/bàn phím trong HTML đóng gói, ngoại tuyến, hai tỷ lệ. [Kết quả](offline-interaction-results.json). Ban đầu Playwright locator tính sai tọa độ iframe có scale; đã đối chiếu rect và bấm bằng tọa độ màn hình thật, giữ [log chẩn đoán](offline-interaction-locator-diagnostic.json), không dùng force-click hay gọi handler để giả thao tác người dùng.

## Lỗi và điểm cần sửa

{findtext}

Các lỗi trên **chưa sửa trong sản phẩm/bài AI** ở lượt này. Trạng thái sau kiểm tra là đã tái hiện, chưa khắc phục; không phải báo cáo “đã sửa hết”.

## Kiểm chứng nội dung và nguồn

21 kiểm tra độc lập bằng SQLite cho phần SQL chung đều đạt: PK/FK, lọc/sắp xếp, đếm nhóm, INNER/LEFT JOIN/NULL, COMMIT/ROLLBACK ([oracle](oracle.json)). Đây là oracle cho dữ liệu kỳ vọng, **không chứng minh toàn bộ câu AI viết đều đúng**. F01 là ví dụ AI vẫn sai dù oracle đúng. Không dùng SQLite để suy ra hành vi cô lập/đồng thời riêng của PostgreSQL.

Nguồn chính thức đã đối chiếu: [tạo bảng](https://www.postgresql.org/docs/current/tutorial-table.html), [ràng buộc](https://www.postgresql.org/docs/current/ddl-constraints.html), [truy vấn](https://www.postgresql.org/docs/current/tutorial-select.html), [sắp xếp](https://www.postgresql.org/docs/current/queries-order.html), [tổng hợp](https://www.postgresql.org/docs/current/tutorial-agg.html), [JOIN](https://www.postgresql.org/docs/current/tutorial-join.html), [giao dịch](https://www.postgresql.org/docs/current/tutorial-transactions.html), [INSERT](https://www.postgresql.org/docs/current/sql-insert.html). Cú pháp PostgreSQL INSERT yêu cầu INTO; không nên bỏ từ này như B1-C6.

Đã đọc lời giảng, xem chữ trong 28 cảnh và so với dữ liệu nguồn. Chưa có người dạy CNTT độc lập thẩm định trọn chương. 6 SOURCE_REVIEW ở đoạn chuyển bài vẫn giữ trạng thái cần duyệt. Không đặt `reviewedByTeacher=true` để vượt cổng xuất bản.

## Bảng bằng chứng theo cảnh

“Đã xem” dưới đây nghĩa là xem contact sheet 0/70/100% ở hai tỷ lệ và overview của từng bài; không đồng nghĩa xem bằng mắt liên tục toàn bộ video. Mốc 35% cũng được chụp và dùng kiểm tra tua lặp. “Đã chạy” là Chrome và phát HTML, không phải toàn bộ Studio UI. [CSV tải xuống](coverage.csv), [JSON đo hình/runtime](visual-results.json).

| Cảnh | Đọc code | Chạy | Xem hình | Đối chiếu nội dung / giới hạn | Bằng chứng |
|---|---|---|---|---|---|
{coverage}

## Những gì đã chạy và những gì chưa kiểm chứng

- 28 cảnh × 2 tỷ lệ; chụp 224 khung ở 0/35/70/100%, xem 168 khung trong contact sheet; 55/56 lượt rewind 35% không đổi pixel mẫu; B3-C6 bản dọc thay đổi 22,46% và đã tái hiện refit dao động (F11). Không có lỗi JavaScript trong 56 lượt render cuối.
- Bộ kiểm tra trình duyệt báo 16 cảnh cần thêm thời gian đọc ở thời lượng storyboard trước TTS; đây là cảnh báo, không coi là đạt về khả năng đọc. Chưa đo lại ngưỡng thời gian đọc sau TTS; thời lượng cuối theo audio thực tế trong bảng trên.
- 4/4 HTML phát hết 7 cảnh theo đồng hồ audio, dừng/tua hoạt động, không cần mạng và không lỗi request/JS trong lượt kiểm ([playback](playback-results.json)). Đã tạo đủ 28 đoạn speech cục bộ. **Chưa nghe thủ công hết 28 đoạn**, chưa nghiệm thu phát âm thuật ngữ/đồng bộ từng câu.
- Có 4 montage MP4 để xem nhanh chuyển động. **Chưa render MP4 đủ lời đủ thời lượng**, chưa kiểm PDF/embed/LMS thực tế, chưa thử thiết bị thật/touch/Safari, chưa thao tác toàn bộ Studio, chưa đánh giá học tập với sinh viên.
- Không có nội dung 3D tính toán trong chương SQL này; phối cảnh lớp không chứng minh engine 3D. Không suy rộng thành đã kiểm tất cả template/plugin hay mọi ngành.

## Ưu tiên sửa code sau phép thử

1. **Chặn nội dung kỹ thuật sai trước duyệt:** thực thi các đoạn SQL trên fixture chỉ đọc/bản sao phù hợp; so kết quả và trạng thái, không chỉ dò keyword nguồn. Bắt F01 trước khi đóng gói.
2. **Hợp đồng tương tác rõ ràng:** lưu loại điều khiển, miền giá trị, trạng thái, expected outputs và reset ở trường cấu trúc. Kiểm tra theo yêu cầu cảnh, không chỉ chuỗi “thanh trượt” + “đặt lại” trong customInstruction (`src/server/h5-generator.ts:4270`). Tách timeline tự diễn với trạng thái người học; lấy B4 làm trường hợp hồi quy tốt và B2 làm lỗi hồi quy.
3. **Đa dạng ở cấp chương theo mục tiêu học:** theo dõi hình thực sau rescue, wrapper, kiểu chuyển động và thao tác người học; dành lặp có chủ đích cho dữ liệu/code. Thay B3-C2 bằng ghép từng hàng, B2-C2 bằng lọc hàng thực, B4-C2 bằng nhánh trạng thái. Không chỉ tăng số tên engine.
4. **Không cắt mất ý đồ tương tác:** thay cắt thô visualConcept/animationAction ở `src/core/video-dsl.ts:6523` bằng mô tả cấu trúc hoặc rút gọn có bảo toàn điều kiện. Kiểm tra bài cũ tương thích; chưa đổi schema trong lượt đo này.
5. **Đo khả năng đọc và nguồn liên bài:** bản dọc tách/zoom nội dung theo nhịp thay vì thu toàn sơ đồ; đối chiếu nguồn theo scene + chương; nối bằng chứng trước–sau rồi mới giảng viên duyệt.
'''
(OUT/'REPORT.md').write_text(report)
esc=html.escape
cards=[]
for r in exports:
 n=r['lesson'];description=['SQL sai ở cảnh thực hành; chưa có điều khiển.','Bộ lọc đúng, nhưng tua làm mất ngưỡng đã chọn.','JOIN đúng dữ liệu; bài đoán lộ đáp án và giữ phản hồi cũ.','Mô hình giao dịch hoạt động đúng trong phạm vi dữ liệu cố định.'][n-1]
 cards.append(f'''<article><div class="lesson-no">BÀI 0{n} · 7 CẢNH · {r['durationMs']/1000:.0f} GIÂY</div><h2>{esc(r['title'].split('— ',1)[-1])}</h2><a href="lesson-{n}-overview.jpg"><img loading="lazy" src="lesson-{n}-overview.jpg" alt="Toàn bộ 7 cảnh bài {n}"></a><p>{description}</p><div class="actions"><a class="primary" href="lesson-{n}/preview.html" target="_blank">Mở bài có lời đọc ↗</a><a href="lesson-{n}/lecture.srt">Phụ đề SRT</a></div><details><summary>Xem nhanh chuyển động — 28 giây, không lời</summary><video controls preload="none" poster="lesson-{n}/scene-1-16x9-1.png" src="lesson-{n}/motion-preview.mp4"></video></details></article>''')
findhtml=''.join(f'<li><strong>{f["id"]} · {esc(f["title"])}</strong><p>{esc(f["where"])} — {esc(f["detail"])} <a href="{f["evidence"]}">Bằng chứng ↗</a></p></li>'for f in findings)
rowhtml=''.join(f'<tr><td>{r["lesson"]}.{r["scene"]}</td><td>{esc(r["title"])}</td><td>{r["controls"]}</td><td>{esc(r["content_verified"])}</td><td><a href="{r["evidence"]}">Ảnh hai tỷ lệ</a></td></tr>'for r in rows)
page=f'''<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>4 bài SQL — đánh giá khả năng tự sinh</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#f4f5f3;color:#182526;font:16px/1.6 system-ui,sans-serif}}main{{max-width:1300px;margin:auto;padding:40px 24px 80px}}a{{color:#0d5961}}.eyebrow,.lesson-no{{font-size:12px;font-weight:750;letter-spacing:.1em;color:#426668}}h1{{font-size:clamp(32px,5vw,54px);line-height:1.12;max-width:950px;margin:16px 0 24px}}h2{{line-height:1.25}}.intro{{max-width:920px;font-size:19px}}.notice{{border-left:4px solid #bd633d;background:#fff2e8;padding:15px 20px;margin:24px 0}}.stats{{display:flex;gap:16px;flex-wrap:wrap;margin:28px 0}}.stats span{{background:white;border:1px solid #d4ddda;border-radius:10px;padding:16px 24px}}.stats b{{font-size:28px;display:block}}.grid{{display:grid;grid-template-columns:1fr 1fr;gap:24px}}article{{background:white;padding:24px;border:1px solid #d4ddda;border-radius:16px}}article img{{width:100%;border-radius:6px}}.actions{{display:flex;gap:20px;align-items:center;margin:16px 0}}.primary{{background:#15585d;color:white;padding:10px 16px;border-radius:7px;text-decoration:none}}summary{{cursor:pointer;color:#426668}}video{{width:100%;margin-top:12px}}section{{margin-top:48px}}.compare{{width:100%;border-radius:12px}}li{{margin:20px 0}}li p{{margin:6px 0}}table{{border-collapse:collapse;width:100%;background:white;font-size:14px}}td,th{{text-align:left;padding:12px;border-bottom:1px solid #d4ddda;vertical-align:top}}.scroll{{overflow:auto}}footer{{margin-top:40px;color:#526565;font-size:14px}}@media(max-width:800px){{.grid{{grid-template-columns:1fr}}main{{padding:24px 14px}}.actions{{flex-wrap:wrap}}}}
</style><main><div class="eyebrow">KIỂM THỬ THỰC TẾ · 12/12/2026 · LOCALHOST</div><h1>AI có làm bốn bài giảng<br>thành bốn trải nghiệm khác nhau?</h1><p class="intro">Đã sinh thật một chương <b>Cơ sở dữ liệu quan hệ & SQL</b>. Kết quả: có đổi hình, nhưng nhịp giảng và bố cục còn lặp; tương tác chưa đáng tin cậy ở mọi bài.</p><div class="notice"><b>BẢN THỬ — CHƯA NGHIỆM THU GIẢNG DẠY.</b> Giữ nguyên đầu ra AI để thấy cả lỗi. Bài 1 có SQL sai. HTML có lời đọc và chạy ngoại tuyến; video 28 giây chỉ để xem nhanh chuyển động.</div><div class="stats"><span><b>4 / 28</b>bài / cảnh đã sinh</span><span><b>5′58″</b>tổng lời giảng ngắn</span><span><b>3 / 4</b>bài có điều khiển thật</span><span><b>4 / 4</b>phát hết HTML ngoại tuyến</span></div><p><a href="REPORT.md">Báo cáo đầy đủ</a> · <a href="coverage.csv">Bảng bằng chứng 28 cảnh</a> · <a href="chapter.txt">Học liệu và nguồn</a></p><div class="grid">{''.join(cards)}</div><section><h2>Cùng một kiểu cửa sổ code xuất hiện ở cả bốn bài</h2><p>Lặp code là hợp lý với môn SQL; vấn đề là cả bốn đều chủ yếu tô dòng và hiện trạng thái. Cần thêm ghép hàng, lọc trực tiếp và nhánh giao dịch có mục đích, thay vì chỉ đổi màu hoặc đảo bố cục.</p><a href="repetition-code-panels.jpg"><img class="compare" src="repetition-code-panels.jpg" alt="Bốn cảnh chạy code có cấu trúc giống nhau"></a><p><a href="repetition-summary-panels.jpg">Đối chiếu thêm bốn cảnh tổng kết ↗</a></p></section><section><h2>Màu tự động: có đổi nhấn, tổng thể vẫn tương tự</h2><p>Cả chương chọn nền tối midnight-tech. Bài 1/4 dùng trust-blue, bài 2/3 dùng tech-purple. Nên giữ nhận diện chương, tách màu nền/chủ đạo và màu nhấn, giữ màu đúng/sai độc lập; đa dạng hoạt động học mới là phần còn thiếu.</p></section><section><h2>Các vấn đề quan sát được</h2><ol>{findhtml}</ol></section><section><h2>Xem từng cảnh và bằng chứng</h2><p>Đã xem ảnh đầu–giữa–cuối ở 16:9 và 9:16, chạy tua/lùi và phát HTML. Chưa nghe thủ công toàn bộ lời đọc; chưa xuất MP4 đủ lời, PDF hoặc nghiệm thu LMS/Studio toàn tuyến.</p><div class="scroll"><table><thead><tr><th>Cảnh</th><th>Nội dung</th><th>Điều khiển</th><th>Nhận xét</th><th>Bằng chứng</th></tr></thead><tbody>{rowhtml}</tbody></table></div></section><footer>Thử nghiệm trên dữ liệu giả lập/bản sao. Không sửa bài đang dùng, không triển khai hosting. Nguồn PostgreSQL và giới hạn kiểm chứng được ghi trong REPORT.md. Để thử bài 4, dừng ở cảnh 6, bấm Đặt lại rồi Bắt đầu.</footer></main></html>'''
(OUT/'index.html').write_text(page)
print(json.dumps({'scenes':len(rows),'duration':sum(r['durationMs']for r in exports)/1000,'playbacks':len(playbacks),'allOfflinePassed':all(r['passed']for r in playbacks),'truncatedVisualConcepts':trunc}))
