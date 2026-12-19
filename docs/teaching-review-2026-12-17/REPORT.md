# Có thể dùng ngay video Studio để dạy đại học chưa?

**Rà soát ngày 17/12/2026 · localhost:3100 · 30 dự án video tạo gần nhất · 393 cảnh**

**Nên dùng để giảng viên soạn và trình bày có kiểm soát. Chưa nên tự động phát hành cho sinh viên.** Nhiều bài đã có hình đúng đặc thù môn, nhưng vẫn có ví dụ số đúng, hình sai, hoặc hình đẹp mà minh họa một bài toán khác. Cả 30 dự án đều chưa có bản ghi giảng viên duyệt. Chưa có cơ sở xếp bài nào đạt toàn bộ chuẩn dạy học.

[Mở mục lục 30 bài và ảnh từng cảnh](VIDEOS.md) · [Bảng dự án](videos.csv) · [Bảng 393 cảnh](scenes.csv) · [167 thông báo trước xuất](preflight.csv)

## Mẫu và phiên bản

- Lấy 30 video theo thời điểm tạo trong bảng projects, từ 10 giờ 38 ngày 16/12 đến 11 giờ 07 ngày 17/12 theo giờ Việt Nam. Đọc bản lưu qua API cổng 3100. Loại dự án mô phỏng dùng chung một sân khấu. Không dùng 11 MP4 lưu ngày 05/12 làm bằng chứng chất lượng của 30 bài này.
- Khi đang kiểm tra, mã chuyển từ 8c1049e sang **52e8886**. Đã lấy lại POE201 r13, HBS352 r18, MKM303 r7, thay ảnh và số liệu cũ trong bảng, đối chiếu lại 30/30 revision với API và chạy lại kiểm tra trước xuất trên mã mới. Mã build trả về từ trang chủ khớp tệp BUILD_ID tại lần đối chiếu. Dự án không lưu commit của lần sinh từng cảnh.
- Có hai phép thử khác nhau. Dựng lại HTML đã lưu cho biết sinh viên có thể nhìn thấy gì. Chạy lại [bộ chọn hình](../../src/core/episode-visual-variety.ts#L1561) trên cùng kịch bản cho biết mã hiện tại ưu tiên hình nào. **Chưa sinh lại 30 bài bằng AI**, nên không suy ra chất lượng của một lượt sinh mới từ một bản lưu cũ.
- Đã gọi hàm kiểm tra trên bản sao, không gọi xuất chính thức, không thay dữ liệu hoặc trạng thái duyệt. Các tệp tạm đã loại URL âm thanh, lịch sử chi phí và dữ liệu ảnh nhúng. Kiểm ảnh gốc riêng qua ID. Không dùng bản sao này để xác nhận chữ ký duyệt.

## Kết quả có thể dùng để ra quyết định

| Kiểm tra | Kết quả | Ý nghĩa |
|---|---|---|
| Âm thanh | 280/393 MP3 đo được bằng ffprobe, 113 cảnh thiếu audioId | 22 bài đủ tệp. 8 bài thiếu toàn bộ giọng, gồm hai môn ngoại ngữ. Chưa nghe và chấm phát âm. |
| Nội dung tự động | 361 cảnh được gắn verified, 32 cảnh cảnh báo. Bộ kiểm chỉ ghi 9 phép tính | Trong 361 có 193 khái niệm chung, 76 ví dụ và 92 cảnh gắn nguồn web. Đây là nhãn máy, không phải tỷ lệ kiến thức đúng. |
| Nguồn | 0/393 có sourceRef hoặc sourceExcerpt. 30/30 được xử lý ở chế độ kiến thức mở khi kiểm tra trước xuất | 9 dự án lưu báo cáo strict-source nhưng tài liệu chữ chỉ là phiếu tra cứu. [Hàm kiểm](../../src/server/lecture-preflight.ts#L64) loại phiếu này khỏi nhóm giáo trình. Chưa thể xác nhận phủ chuẩn đầu ra theo đề cương. |
| Chạy H5 | 385 cảnh có hàm tua, chạy 5%, 50%, 96% trong Chrome theo tỷ lệ lưu. 8 cảnh còn lại đã mở ảnh nguồn | Không phát hiện ngoại lệ JavaScript ở các lượt này. 5 cảnh chữ Hán yêu cầu dữ liệu bị chặn trong môi trường tách mạng. Có tệp cục bộ và [mã nhúng LMS](../../src/server/lms-html-exporter.ts#L327), chưa kết luận bản LMS bị lỗi. |
| Trước xuất với yêu cầu duyệt tắt | 8 bài dừng vì giọng, 21 bài bị chặn ở hình, **chỉ V24 qua** | 54 thông báo phần hình trên 49 cảnh. 8 bài thiếu giọng chưa vào nhánh kiểm hình tự động của hệ thống. Đã dựng H5 riêng cả 8 bài. |
| Duyệt | 0/30 có hồ sơ duyệt | Cần đóng lỗ hổng duyệt ngay cả khi mọi kiểm tra kỹ thuật khác đã qua. |

Trong 54 thông báo về hình, có 19 lượt thiếu dấu hiệu dựng đúng phương thức đồ họa yêu cầu, 17 mũi tên có đầu mút bị nghi rời, 15 cảnh nghi thiếu thời gian đọc, 1 tràn chữ và 2 va chạm. **Không mặc định cả 54 đều là lỗi nhìn thấy.** Ví dụ V01 C4 hiện bảng so sánh nhưng trình kiểm đòi mô hình MOSFET. V19 C9 có thêm một cảnh báo mũi tên ở lần chạy lại. Cần kiểm ổn định trước khi lấy số này làm chỉ tiêu.

## Sáu trường hợp nên đưa ngay vào kiểm thử hồi quy

| Bài và ảnh thật | Bằng chứng | Điều kiện chấp nhận |
|---|---|---|
| [V01 C8 · POE201](images/V01-C08.png) | 0,45 × 220 × 1,5 = 148,5 V. Giao nét đứt ở 60° nằm khoảng (323,218) nhưng chấm ghi 60° ở (393,278) trên ảnh 960×540. Lặp lại khi tua tới cuối rồi tua lùi và tiến lại. [C14](images/V01-C14.png) còn tràn nhãn. | Điểm, đường dóng và nhãn cùng tọa độ sau mỗi lần tua. Kiểm tra riêng hiệu ứng GSAP và phép dịch SVG. |
| [V08 C8 · ICN301](images/V08-C08.png) | Mảng dữ liệu chứa 0,0192 và 0,1152 Mbps. Nhãn hiện 0 và 0.1 Mbps. [formatVal](../../public/vendor/echarts-viz.js#L95) làm tròn số cách số nguyên dưới 0,05 rồi [dùng làm nhãn cột](../../public/vendor/echarts-viz.js#L730). | Bảo toàn giá trị khác 0. Hiển thị 19,2 và 115,2 kbit/s hoặc đủ chữ số thập phân. Tách tốc độ liên kết khỏi tốc độ trao đổi ứng dụng. Lời giảng cần làm rõ Modbus TCP dùng MBAP và PDU theo [hướng dẫn Modbus](https://www.modbus.org/docs/Modbus_Messaging_Implementation_Guide_V1_0b.pdf#page=4). |
| [V09 C4 · FOU216](images/V09-C04.png) | Nói về lực chân cột và phân bố áp lực dưới móng. Hình là dầm hai gối dài 6 m chịu lực giữa nhịp. Mã chọn lại ưu tiên vector thay cho dầm. Chưa có ảnh do AI sinh lại chứng minh đã hết lỗi. | Hình phải chỉ được chân cột, móng, hợp lực và phân bố áp lực. Không tự chèn thông số của dầm. |
| [V23 C4 · Lực cắt](images/V23-C04.png) | Hai phía tại x = 3 m có Q bằng +10 và −10 kN. Trục phân loại trải hai vị trí ra ngang rồi nối xiên. Người học dễ hiểu thành giảm dần qua một đoạn. | Dùng cùng hoành độ cho hai điểm và thể hiện bước nhảy 20 kN. [Tài liệu cơ học kết cấu, hình tải tập trung](https://padc-web.obspm.fr/rcsed/data1/springer_books/2013_Book_StaticsAndMechanicsOfStructure.pdf#page=110). |
| [V23 C5 · Mô-men](images/V23-C05.png) | Kết quả 45 + 30 = 75 kN·m khớp ví dụ. Hình vẽ ba hộp lồng nhau. Mã hiện tại vẫn ưu tiên MetaphorViz.nestedLayers. | Vẽ parabol, tam giác và tổng trên cùng trục nhịp. Kiểm hai đầu và giá trị giữa nhịp. |
| [V24 C11 · Mạch Buck](images/V24-C11.png) | Bài duy nhất qua kiểm tra kỹ thuật. Mục tiêu là Vout theo D nhưng trục hoành lại là thời gian T0–T11. Gợi ý lưu là MathViz.functionPlot. Bộ chọn hiện tại và hình lưu đều dùng WaveViz.timing. | Với mô hình Buck lý tưởng CCM, Vin = 12 V, vẽ D theo % trên trục ngang và Vout theo V trên trục đứng, qua ba điểm (25,3), (50,6), (75,9). Xung PWM có thể đi kèm. [Texas Instruments về mạch Buck lý tưởng](https://www.ti.com/lit/an/slyt293/slyt293.pdf#page=1). |

Cả sáu cảnh trên đều có nhãn verified. [Cách gắn nhãn](../../src/core/truth-audit.ts#L528) không xác nhận ngữ nghĩa của trục, hình và lời. Thử nghiệm ngược cho kết quả tích cực ở [V03 C13](images/V03-C13.png) với ROAS 4× đã tách khỏi CAC và LTV bằng tiền, [V20 C7](images/V20-C07.png) với ba dòng Laptop cộng đúng 50 triệu và [V19 C8–9](images/V19.jpg) với bốn mạng /26 bước 64 theo [RFC 1878](https://www.rfc-editor.org/rfc/rfc1878.html). Các kiểm chứng này chỉ áp dụng cho phần được nêu.

## Vì sao nhiều ngành vẫn giống nhau

- Thư viện chuyên ngành có được sử dụng. Có 151/385 HTML chứa cú pháp gọi trực tiếp dạng TênViz.hàm(...), thuộc 22 tên đối tượng. Phép đếm văn bản bỏ sót gọi qua biến và có thể tính cả nhánh không chạy. Không dùng làm tỷ lệ plugin đã hoạt động.
- 205 cảnh có ưu tiên tính lại khác engineHint lưu, 175 trùng, 5 không có ưu tiên. Gợi ý, hình cuối và điều kiện kiểm tra là ba dữ liệu riêng. [Preflight](../../src/server/lecture-preflight.ts#L221) tính lại yêu cầu từ kế hoạch mới, nên có thể chặn bài cũ đang hiện hình. Ở chiều ngược lại, V24 đúng yêu cầu công cụ nhưng sai đại lượng cần vẽ.
- [V15 C4](images/V15.jpg), [V17 C3](images/V17.jpg) và [V29 C5, C7](images/V29.jpg) cùng dùng căn phòng. Dải 60–30–10 lặp ở [V25](images/V25.jpg), [V28](images/V28.jpg) và [V29](images/V29.jpg). Nên giữ cùng mô hình khi muốn học viên so sánh một biến, chỉ rõ cái gì thay đổi. Khi đổi mục tiêu, đổi cách quan sát hoặc thao tác.
- 12 dự án V04–V15 lưu cùng yêu cầu về độ lún nhóm cọc, kể cả ngoại ngữ và kế toán. Đây là sai lệch siêu dữ liệu. Chưa có bằng chứng cả 12 lần gọi AI đều nhận yêu cầu này. 8 cảnh ảnh có imageSource ghi Wikimedia nhưng ID bắt đầu bằng pexels_. Cần đối chiếu nơi lấy ảnh trước khi ghi công.
- Ở các mốc đã quét, không thấy điều khiển HTML tiêu chuẩn hiện trong 385 cảnh. Không loại trừ tương tác qua SVG, canvas hoặc giao diện ngoài. Không tính diễn hoạt như bài thực hành có nhập tham số, kiểm đáp án và reset.

## Việc phải xử lý theo thứ tự

1. **P0 · Buộc duyệt đúng phiên bản.** [Tài liệu ngày 11/12](../TEACHING_SAFETY_FIXES_2026-12-11.md) yêu cầu duyệt. [Hàm dùng khi xuất](../../src/server/lecture-preflight.ts#L290) lại truyền false. Trên bản thử một cảnh tiêu đề có MP3 hợp lệ, cả trường hợp chưa duyệt lẫn trường hợp đổi tiêu đề sau khi tạo dấu duyệt đều được assertLectureReady cho qua. Gọi inspectLectureReadiness với true trả TEACHER_REVIEW_REQUIRED ở cả hai. Đã thử hàm, chưa kích hoạt xuất. Kiểm cả MP4, PDF, HTML, API và embed, tách đường xem trước. [Test hiện tại](../../src/server/teaching-public-export.test.ts#L7) giả lập không có audio nên 422 chưa chứng minh lý do từ chối.
2. **P0 · Xác định đại lượng, trục, đơn vị, điểm mốc và nguồn trước khi chọn hình.** Cấm làm tròn mất giá trị. Đối chiếu chữ, số và tọa độ sau khi dựng. Đưa sáu ca trên vào kiểm thử. Dùng phiên bản quy tắc lúc sinh để giải thích chênh lệch với bài cũ. Không tự xóa hình khi đổi thư viện.
3. **P1 · Truy nguồn và kiểm sư phạm.** Tách nhãn chưa thấy lỗi, ví dụ giả định, có trích dẫn và giảng viên đã xác nhận. Liên kết mục tiêu học phần với nguồn, cảnh minh họa, câu hỏi và phản hồi. Ngoại ngữ cần nghe mẫu. Các môn kỹ thuật cần nêu giả thiết và phiên bản tiêu chuẩn trước khi dùng làm hướng dẫn.
4. **P1 · Kiểm hình độc lập với giọng.** Hiện [preflight dừng trước nhánh hình](../../src/server/lecture-preflight.ts#L140) khi đã có lỗi. Nên báo cả hai cùng lúc. Thử lại tỷ lệ dọc, phụ đề, dữ liệu offline và từng lỗi bố cục. Cần kiểm tệp xuất cuối sau khi giảng viên duyệt.
5. **P2 · Kiểm hồi quy toàn tuyến.** Trên 52e8886, pnpm verify:domains qua 63/63. Vitest toàn bộ có 403 qua, 8 trượt, 92 bỏ qua. Năm lỗi nằm ở open-multidiscipline-architecture, ba lỗi còn lại ở vendor-registry, video-dsl và structured-h5-browser. TypeScript còn 9 lỗi trong 5 tệp kiểm thử. Các số này không phải điểm chuyên môn.

## Giới hạn

Đã xem ảnh tổng hợp tất cả cảnh, phóng to các ca nêu riêng, đọc lời văn và đối chiếu một số ví dụ. Ảnh là lớp H5 tại 96% hoặc ảnh nguồn, chưa có phụ đề và thanh phát của Studio. Chưa xem và nghe liên tục 30 MP4, chưa thử học viên thật, chưa kiểm từng câu với giáo trình hay thẩm định an toàn thiết kế. Chưa kiểm lại nhập liệu, chia chương, khôi phục job, chi phí và webhook trên phiên bản này. Không tính các phần đó là đạt. Mẫu này không có Toán lớp 2 hoặc KTHVM1.

