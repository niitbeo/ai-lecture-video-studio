# Studio 3100 · Lỗi còn mở sau lô 48

**Bản đã kiểm tra** [59328bd](https://github.com/niitbeo/ai-lecture-video-studio/commit/59328bd6b88e6d14e2e87b9873ee398789aa0f0b) · 23/12/2026 · Antigravity CLI, Gemini Helium High · 14 ngành, mỗi bài 6 cảnh.

**Lượt đầu chỉ lưu được 46/84 H5 (54,8%).** Chỉ Kiến trúc và Lịch sử đủ 6 cảnh và xuất được HTML. Lô 47 trước đó lưu được 63/84 ở lượt đầu. Hai lần chạy dùng cùng bộ đề, khác kịch bản và bản dựng. Chênh lệch 17 cảnh chưa đủ để quy nguyên nhân cho riêng mô hình hay một thay đổi mã.

## Cách đọc số liệu

- Tạo 14 dự án mới trên localhost. Mỗi dự án yêu cầu một kịch bản mới. Với mỗi kịch bản được lưu, gửi một yêu cầu dựng theo lô. Một yêu cầu có thể tự thử lại nhiều lần. Không chỉnh tay cảnh. Không gửi đáp án kiểm thử cho AI.
- **3 bài bị chặn ở kịch bản** nên chưa đến bước dựng 18 cảnh. Trong **11 bài có kịch bản**, có 20/66 cảnh không lưu được H5. Tổng thiếu 38 cảnh.
- Phân loại theo lý do chặn cuối cùng của 20 cảnh đó, gồm 10 do bộ thẩm định ảnh, 5 do chống lặp, 4 do kích thước hoặc chữ và 1 do không khớp mốc lời. Đây là quyết định của hệ thống. Các hình bị loại chưa được xác minh độc lập đầy đủ.
- **Lượt bổ sung tách riêng** chỉ tạo dự án mới cho bài chưa có kịch bản. Sinh học thêm 5 H5, Tiếng Anh thêm 4. Kết quả cộng dồn 13/14 kịch bản và 55/84 H5. Toán lớp 2 vẫn thiếu. Chưa có 14 bài hoàn chỉnh.
- Trước khi gọi AI, 263 ca hồi quy cố định đã qua kiểm tra. Dữ liệu cố định không phản ánh đầy đủ rủi ro khi AI tự diễn đạt lại đề bài.

## Đối chiếu từng bài ở lượt đầu

Số cảnh tính từ 1. Cột cuối ghi cả các lỗi còn lọt qua ở hình đã lưu.

| Mã | Ngành | H5 | Cảnh thiếu và nhận xét |
|---|---|---:|---|
| 01 | Kiến trúc | 6/6 | Đúng diện tích 72 và 63 m². Lời chưa nói rõ vùng bàn trên giấy là 8 × 4 cm. |
| 02 | Thiết kế | 4/6 | Cảnh 3 hình ngang chỉ chiếm 29% chiều rộng và 40% chiều cao. Cảnh 4 nhãn xa hình. Cần phân biệt cắt 125 px gốc mỗi mép trên và dưới với khoảng trống 100 px màn hình mỗi bên trái và phải. |
| 03 | Lập trình Python | 5/6 | Cảnh 1 bị chặn vì nhãn `deque() = []` dễ bị hiểu là phép gán sai. Cảnh 5 được lưu dù hình lệch lời. |
| 04 | Hình học | 2/6 | Cảnh 1, 2, 3, 6 đều bị chặn do lặp. Mất hình hộp, bước tính đường chéo đáy, đường chéo không gian và phép kiểm ngược. |
| 05 | Kế toán | 4/6 | Cảnh 3 nhãn “Xuất” đè 490.000 ở 9:16. Cảnh 6 bị chặn vì biểu đồ cột giống cảnh 5. |
| 06 | Khách sạn | 4/6 | Cảnh 1 còn nhãn giữ chỗ. Cảnh 6 đặt “Phòng đã bán” cạnh RevPAR, dễ nhầm 36 phòng đã bán với 48 phòng sẵn bán. |
| 07 | Xây dựng | 5/6 | Cảnh 4 nói 10,8 − 1,08 = 9,72 m³ nhưng bộ thẩm định báo hình lặp cách 54 × 0,18. Cảnh 3 nói chiều dày song vẫn dùng mặt bằng. |
| 08 | Sinh học | 0/6 | Chặn kịch bản vì mô tả hình khái quát quá mức về sự phát triển của bào tử. Lượt mới tính đúng 3/8, thiếu cảnh 4 do đường nối sát chữ. |
| 09 | Truyền thông | 5/6 | Cảnh 3 báo biểu thức SVG kết thúc tại “× 100 % =”. Cần phân biệt 4 và 6 điểm phần trăm đóng góp vào tỷ lệ gộp với 40% và 60% số lượt tương tác. |
| 10 | Vật lý | 4/6 | Cảnh 3 hiện điểm (7 s, 17 m) trước khi vẽ xong đoạn ngang. Cảnh 6 thiếu phép kiểm ngược 5 + 12 − 15 = 2 m. |
| 11 | Tiếng Anh | 0/6 | Chặn kịch bản vì nhầm hậu tố so sánh -er với mọi từ tận cùng bằng er. Lượt mới thiếu cảnh 5 do đường cắt chữ “more”, cảnh 6 do thiếu hai câu ví dụ trên hình. |
| 12 | Điện | 1/6 | Cảnh 1 không khớp mốc “R₂ 9 Ω”. Cảnh 2 hiện I trước khi đóng mạch. Cảnh 3 bị báo hở mạch. Cảnh 5 nhãn công suất lệch điện trở. Cảnh 6 hình dọc chỉ cao 19%. Cảnh 4 lưu được, 4,8 + 7,2 = 12 V. |
| 13 | Lịch sử | 6/6 | Đúng khi chưa suy ngày khánh thành từ sổ mượn. Cảnh 1 và 3 đảo chiều mũi tên giữa sổ và báo, cần ghi rõ chiều trích dẫn. |
| 14 | Toán lớp 2 | 0/6 | Hai dự án bị chặn ở mô tả số bó chục sau đổi. Những lần sau gặp một lỗi chọn model và hai lần hết thời gian chờ 180 giây. |

## Ba việc cần kiểm tra trước

### 1. Hình sai trạng thái dù H5 đã lưu

**Đã quan sát ở 03, cảnh 5, cả 16:9 và 9:16.** Lời yêu cầu thực hành với hàng đợi rỗng, kiểm tra `if q` hoặc bắt `IndexError` để báo rỗng an toàn. Ở mốc 15% hình lại lấy P và còn Q. Đến 95% hình lần lượt lấy P, Q rồi dừng ở `IndexError`. Ghi chú nhắc xử lý ngoại lệ nhưng diễn biến vẫn là bài tập trước.

**Tiêu chí kiểm lại** với đầu vào rỗng, hình không được lấy ra P hay Q. Phải thể hiện nhánh bỏ qua thao tác hoặc bắt ngoại lệ và đi tới trạng thái báo rỗng. Giữ thêm ca đối chứng với hàng [P, Q] thực sự cần lấy hai phần tử. So cả khi tua ngược.

Đọc [lập kế hoạch](../src/core/lesson-program.ts), [chuỗi thao tác](../src/core/lesson/action-sequence.ts), [dựng thao tác](../src/server/lesson-action-drawing.ts) và [đối chiếu hình](../src/server/teaching-evidence.ts). Cần truy xem trạng thái đầu lấy từ toàn đề hay từ yêu cầu của cảnh. Chưa xác định chính xác bước gây sai.

### 2. Bộ kiểm có thể bác đúng đáp án 35

**Đã tái hiện độc lập** ở [relationConflicts](../src/core/lesson-relations.ts#L188-L191). Khi một dòng nhắc đổi chục rồi trừ, hàm so cả cụm “còn 3 bó chục và 5 que rời” với trạng thái trung gian 6 bó và 11 que. Không có bản mô tả gốc bị loại để khẳng định đây là nguyên nhân của cả hai dự án Toán.

Chạy từ gốc kho sau khi cài phụ thuộc. Lệnh chỉ đọc mã, không cần khóa AI hay dữ liệu dự án.

```sh
node --import tsx --input-type=module <<'JS'
const m = await import('./src/core/lesson-relations.ts')
const {relationConflicts, solvedRelations} = m.default || m
const source = 'Toán lớp 2, phép trừ có nhớ. Thư viện có 71 cuốn sách. Các bạn mượn 36 cuốn. Thư viện còn bao nhiêu cuốn sách? Giải thích việc đổi chục bằng que tính.'
const lines = [
  'Đổi 1 bó chục thành 10 que rời, còn 6 bó chục và 11 que rời.',
  'Đổi 1 bó chục thành 10 que rời, còn 7 bó chục và 11 que rời.',
  'Đổi 1 bó chục để có 6 bó chục và 11 que rời, rồi bớt 3 bó chục và 6 que rời, còn 3 bó chục và 5 que rời.',
  'Bớt 3 bó chục và 6 que rời, còn 3 bó chục và 5 que rời.'
]
console.log(solvedRelations(source).regroup)
console.log(lines.map(line => relationConflicts(source, [line]).length))
JS
```

Bản kiểm tra trả về `[0, 1, 2, 0]`. Mong đợi `[0, 1, 0, 0]`. Cần giữ khả năng bác câu thứ hai. Kiểm riêng từng trạng thái trước đổi, sau đổi và sau trừ. Bổ sung ca sai ở bước cuối để tránh bỏ lọt khi tách câu.

### 3. Chống lặp làm mất các bước cần thiết

**Đã ghi nhận quyết định chặn** ở 04 và 05. Với hộp 9 × 12 × 20 cm, đường chéo đáy 15 cm, đường chéo không gian 25 cm và đường gấp khúc 35 cm có thể cùng dùng tam giác. Cần so thao tác, cạnh đang xét và kết luận của từng cảnh. Chưa có đủ ảnh bị loại để kết luận cả năm quyết định đều sai.

Đọc [so bố cục](../src/server/presentation-render-audit.ts), [đa dạng hóa](../src/core/episode-visual-variety.ts) và [luồng sinh H5](../src/server/h5-generator.ts). Khi phải đổi bố cục, giữ dữ kiện và quan hệ đối tượng. Kiểm thêm ca âm tính trong đó hai cảnh chỉ thay màu, giữ nguyên thao tác và vị trí, để vẫn phát hiện lặp thật.

## Giới hạn kiểm chứng

- Lượt đầu đo 46 H5 × 2 tỷ lệ × 4 mốc (15%, 55%, 95%, tua về 55%) = **368 ảnh**. Không phát hiện hình nhỏ ở nhóm đã lưu. Một số hình quá nhỏ đã bị loại trước khi lưu.
- Bộ so hình đánh dấu **0/85 cặp** trong từng bài. Nếu đủ hình sẽ có 210 cặp. Kiểm tra cấu trúc HTML báo 10 cặp. Đọc ảnh thấy bốn cặp gần nhau về bố cục gồm Python 3–4, Khách sạn 4–5, Xây dựng 1–3 và Vật lý 4–5. Các phép đo này dùng tiêu chí khác nhau.
- Có 9/564 mốc không thấy ghi chú phụ ở bản ngang, thuộc Python 3–4 và Truyền thông 2. Các lớp chính vẫn xuất hiện. Chưa xác nhận đây là chín lỗi đồng bộ âm thanh.
- Chỉ hai bản HTML hoàn chỉnh được kiểm tra ngoại tuyến. Chưa nghe trọn bài, duyệt chuyên môn độc lập, thử điện thoại thật hoặc kiểm MP4.
- Xem [quy trình kiểm thử](../scripts/audit/lecture-cohort.md) và [kế hoạch bộ biên dịch](lecture-compiler-plan.vi.md). Lô đầy đủ cần dữ liệu thử cục bộ. Kho công khai không kèm dự án, ảnh chụp, khóa, nhật ký thô hay tệp xuất. Đây là báo cáo phát hiện, chưa phải bản sửa.
