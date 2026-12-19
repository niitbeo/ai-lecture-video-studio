# Quy tắc kiểm tra bài giảng đa ngành

Một lần AI sinh bài mới là một đầu vào mới. Muốn biết sửa phần mềm có gây lỗi cũ trở lại hay không, phải chạy lại cùng dữ liệu cố định trước, sau đó mới đo khả năng sinh bài chưa gặp. Đếm riêng kết quả lần đầu, số lần chạy lại và chất lượng bản xuất cuối.

## Điều kiện theo thứ tự ưu tiên

1. **Nội dung có căn cứ.** Ghi rõ đối tượng học, câu hỏi, điều kiện, đơn vị và kết quả cần chứng minh. Với tài liệu đính kèm phải tìm lại được đoạn trích trên đúng trang hoặc hình, kể cả tiêu đề cột và đơn vị. Tách phát biểu suy ra khỏi nội dung trích nguyên văn. Kiểm phép tính hoặc đường đi thuật toán bằng một cách độc lập. Ví dụ phản chứng phải được nhận diện là ví dụ sai ngay khi xuất hiện. Nếu thiếu nguồn, ghi rõ phần nào chưa kiểm chứng.
2. **Hình chứng minh được điều đang nói.** Mỗi cảnh có một nhiệm vụ chính như nhận diện, so sánh, lần theo biến đổi hoặc kiểm tra kết quả. Xác định trạng thái đầu, thao tác và trạng thái cuối. Nếu lời nói “giảm từ A xuống B”, hình phải thể hiện cả hướng lẫn hai giá trị. Quy tắc này áp dụng cho đồng hồ, đường số, mạch điện và cả biểu đồ. Hình đúng ở cuối vẫn có thể sai trong lúc chuyển động.
3. **Chọn công cụ theo thao tác.** Dùng plugin khi hàm và dữ liệu đầu vào thật sự mô tả được thao tác. Dùng SVG khi cần minh họa riêng. Một hàm sắp xếp mảng chỉ phù hợp để minh họa tìm kiếm khi có thể giữ nguyên trật tự và đánh dấu đúng phần đang xét. Không đặt chỉ tiêu số thư viện. Đếm riêng plugin có lệnh gọi lúc chạy, tiện ích và plugin nội dung.
4. **Bố cục theo kích thước thực.** Chừa chỗ cho nhãn, tiêu đề, nhận diện và phụ đề. Bản dọc cần xếp lại vùng hình và vùng giải thích. Đo vật thể nhìn thấy thay vì chỉ đo khung chứa. Chữ chuyển cùng vật thể phải giữ khoảng cách, nhất là khi tách hoặc nhập hai vật. Trường hợp gộp nhánh, nhãn cũ phải rời vùng nhập trước khi nhãn kết quả hiện ra. Kiểm tâm, chiều và đầu mũi tên theo đường thực vẽ.
5. **Đa dạng phục vụ việc học.** Giữ nguyên mô hình khi người học phải theo dõi cùng vật thể qua nhiều bước. So trạng thái và thông tin mới, hình học của vùng nội dung và ảnh sau render. Chỉ thay màu, thay nền hoặc di chuyển camera không tạo ra cách giải thích mới. Cặp có cùng khung cần xem lại, chưa đủ để kết luận là lặp. Nếu yêu cầu đa dạng xung đột với tính đúng, giữ phép tính và quan hệ gốc.
6. **Chạy hai vòng.** Vòng hồi quy dùng lại chính HTML từng lỗi cùng trường hợp đúng tương tự. Vòng tạo mới giữ đề, cấu hình và bản dựng cố định, đổi dự án. Kiểm bản xuất ngoại tuyến ở hai tỷ lệ, khi phát và tua lùi. Lưu cả lần lỗi. Khi thử lại hết ngân sách phải báo thiếu, tránh đổi tiêu chí hoặc bỏ bài lỗi ra khỏi mẫu.

## Phần đã chạy được

Bản dựng Studio 3100 đã có kiểm tra lúc sinh, gồm kiểm tra chuyên ngành, hình học, cấu trúc lặp và trình duyệt. Bộ kiểm tra dưới đây là bước QA riêng chạy trên HTML xuất ra. Nó không đổi dự án, không gọi AI và không thêm bước duyệt khi giảng viên bấm xuất.

```sh
node --import tsx --test scripts/audit/lecture-quality-gate.test.mts
node --import tsx scripts/audit/lecture-quality-gate.mts exports/lecture-release18/01.html
node --import tsx scripts/audit/lecture-quality-gate.mts --reuse exports/lecture-release18/??.html > /tmp/lecture-rules.json
```

Đặt cạnh mỗi HTML một JSON cùng tên chứa `sha` là SHA-256 của HTML và `scenes[].narration` theo đúng thứ tự. Khi dùng `--reuse`, ba tệp có hậu tố `-tested.json`, `-marks.json`, `-labels.json` phải khớp bản HTML. Mã thoát 2 nếu có lỗi kỹ thuật chặn nghiệm thu QA, 3 khi thiếu bằng chứng và không có lỗi chặn. Mã 0 vẫn có thể có cảnh báo cần xem.

| Tín hiệu | Xử lý trong bộ kiểm tra ngoại tuyến |
|---|---|
| Lỗi phát, tua sai, cân chỉ còn nhãn giữ chỗ ở 86% hoặc 98% | Ghi lỗi kỹ thuật |
| Cùng cặp nhãn SVG giao nhau ở ít nhất hai mốc khác nhau và có mốc từ 86% trở đi, hoặc giao cùng thời điểm ở cả hai tỷ lệ | Ghi lỗi kỹ thuật, lưu nhãn và thời điểm để mở ảnh xác minh |
| Chồng thoáng qua ở một tỷ lệ, mô hình nhỏ, chữ bị cắt, ký hiệu đổi, cách bố trí giống nhau | Yêu cầu xem lại |
| Thiếu lượt đo, sai mã tệp, thiếu lời tương ứng, bộ đo không nhận ra vật thể | Chưa kiểm chứng |
| Không phát hiện lỗi tự động | Vẫn cần đối chiếu kiến thức riêng |

Nhãn SVG được lấy mẫu ở 10%, 25%, 42%, 55%, 70%, 86%, 98% rồi tua về 42%. Kích thước hình và dấu hiệu khớp lời được đo ở 42% và 86%. Không thể bảo đảm mọi khung giữa các mốc đều đúng. Đo giao khung chữ có thể báo nhầm. Văn bản thuần, Canvas, đồ thị hoặc đối tượng ngoài khả năng bộ đo cần xem ảnh riêng.

**Kiểm tra các số khi diễn hoạt.** Với nhóm ba giá trị đặt cạnh nhau trong HTML, có nhãn riêng và cùng đơn vị, bộ kiểm tra tìm quan hệ tổng đúng trên ít nhất ba bộ giá trị khác nhau. Nếu quan hệ bị phá vỡ ở một số ít thời điểm (tối đa một phần ba số mốc), nó đưa ra cảnh báo cần xác minh. Phép thử có thể phát hiện việc làm tròn từng số gây mâu thuẫn ngay trên hình. Không suy ra công thức chuyên môn chỉ từ sự trùng khớp của một vài số. Quan hệ sai nhất quán, nhãn trong Canvas và các kiểu trình bày khác cần phép kiểm riêng.

## Phạm vi kiểm chứng bằng mã

- Studio đối chiếu phát biểu có đại lượng, kết quả và đơn vị nhận diện được với dữ kiện đã tính từ đề. Phép chia ra phần trăm được kiểm theo từng mẫu số. Các phát biểu phủ định, giả định và câu hỏi cần cách đọc riêng.
- Với đoạn thẳng có nhãn đỉnh rõ, bộ kiểm tra so góc vuông được nói với tọa độ hai cạnh. Hình phối cảnh, nhiều đỉnh trùng tên hoặc thiếu đoạn nối chưa đủ để kết luận.
- Các phép chiếu bổ sung dùng lại số liệu tính cho mô hình. Ví dụ, hình dòng điện ở nút dùng dòng của từng nhánh. Với tìm kiếm nhị phân tăng dần, chỉ số từ 0, lấy giữa làm tròn xuống và khoảng đóng, Studio có thể tạo vết chạy Python từ mảng số nguyên của đề. Không chạy mã tùy ý của AI.
- Bộ dựng chờ có vùng hiển thị trước khi tính khung SVG, đo lại khi phông chữ sẵn sàng. Bộ đo ngoại tuyến kiểm tra cả chữ HTML, mẫu màu và một số mô hình DOM. Ảnh ở hai mốc bổ sung cho việc xem diễn biến liên tục.
- Cờ giống bố cục cần đối chiếu trực quan. Hai hình cùng cấu trúc HTML có thể biểu diễn hai đối tượng khác nhau. Cảnh thiếu dữ liệu đo hoặc thiếu nguồn độc lập vẫn cần kiểm chứng.

## Kiểm tra độc lập sau khi xuất HTML

Chạy từ thư mục gốc với Chrome đã cài. Mỗi tệp HTML cần tệp JSON cùng tên chứa `sha` của HTML và `scenes[].narration` để đối chiếu lời.

```sh
node --import tsx scripts/audit/lecture-quality-gate.mts exports/lecture20/??.html
node --import tsx scripts/audit/lecture-quality-gate.mts --reuse --canvas --html exports/lecture20/??.html
node --import tsx --test scripts/audit/lecture-recheck.test.mts scripts/audit/lecture-quality-gate.test.mts
```

Lệnh đầu phát lại trong Chrome ngoại tuyến. Lệnh thứ hai chỉ đọc các tệp bằng chứng đã lưu riêng có hậu tố `-tested`, `-marks`, `-labels`, `-canvas` và `-html`. Mỗi tệp phải có mã kiểm tra trùng với HTML. Lệnh đầu ghi báo cáo tổng hợp ra đầu ra chuẩn và không lưu các tệp bằng chứng riêng. Để đo lại riêng Canvas cho một bài, chạy `node --import tsx scripts/audit/lecture-canvas.mts exports/lecture20/01.html > exports/lecture20/01-canvas.json`. Đo chữ HTML bằng cùng lệnh có thêm `--html` trước tên tệp và ghi vào `01-html.json`.

- Xem từng nhãn SVG ở 42% và 86% trên hai tỷ lệ. Cỡ chữ HTML được lấy ở 86% theo cỡ phông CSS sau khi áp dụng tỷ lệ của các phần tử cha, kể cả số mũ và nhãn phụ. Cỡ chữ Canvas 2D được ước tính từ lệnh vẽ chữ, phép biến đổi và kích thước hiển thị. Chữ đã bị xóa sau khi vẽ vẫn có thể xuất hiện trong nhật ký. Ngưỡng 14 px tính trên khung bài. Cần kiểm tra riêng khi thu nhỏ ra màn hình thật.
- Khi sơ đồ có hai nhóm màu trong cùng lưới, kiểm tra số ô tô với số ô và phần trăm ghi trên hình. Hiệu ứng phóng một ô được bỏ qua khi nhóm các ô cùng kích thước. Đối chiếu cả nghĩa của kết luận. Ví dụ, một tỷ lệ chưa đủ bằng chứng kết luận vẫn có thể nằm trong khoảng khả dĩ.
- So sánh đối tượng, số liệu, các bước và vị trí nhãn thực sau khi plugin vẽ. Xem lại cảnh báo giống nhau ở cả hai tỷ lệ để phân biệt việc cùng dùng khung ngoài với việc lặp toàn bộ sơ đồ.
- Các lệnh trên chỉ đọc. Chúng không tự gọi AI, không thay đổi dự án và không cấp chứng nhận chuyên môn. Sau khi yêu cầu AI dựng lại cần xuất mới và đo lại đúng tệp mới.

## Phần còn phải triển khai để áp dụng hoàn toàn tự động

Lưu dữ kiện và trạng thái chuẩn theo từng phát biểu, xác minh quan hệ nhân quả và đối chiếu lời với vật thể theo thời gian. Phân xử xung đột giữa yêu cầu dùng công cụ với yêu cầu đổi bố cục ngay trước bước sinh lại. Tách lỗi kỹ thuật bắt buộc sửa khỏi lời khuyên về sự đa dạng. Bổ sung các kiểm tra ngoại tuyến đã xác nhận vào luồng sinh, đo thời gian tăng thêm trước khi bật rộng. Hiện kết quả kiểm tra HTML không tự sửa cảnh và không bảo chứng kiến thức.

## Đối chiếu với mã nguồn công khai

- [OpenMAIC · quy tắc bố cục](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/slide-craft/SKILL.md#L249-L267) kiểm lề, độ dài dòng, tương phản, tâm nhãn và tách lời giảng khỏi phần chữ trên hình. [Bộ chấm bảng giảng](https://github.com/THU-MAIC/OpenMAIC/blob/main/eval/whiteboard-layout/scorer.ts#L18-L60) đánh giá độ đọc được trên ảnh đã dựng. Đây là chỉ dẫn và công cụ đánh giá cho các phạm vi cụ thể.
- [DeepTutor · câu hỏi đọc hiểu](https://github.com/HKUDS/DeepTutor/blob/main/deeptutor/reading/quiz.py#L67-L79) kiểm tra đoạn bằng chứng có trong ngữ cảnh đọc sau chuẩn hóa. [Tài liệu về bằng chứng hình](https://github.com/HKUDS/DeepTutor/blob/main/docs-for-dev/SOURCE_VISUALS.md#L77-L95) tách nhận diện, quan hệ, bảng biểu và so sánh. Việc tìm được đoạn trích vẫn chưa chứng minh suy luận từ đoạn ấy đúng.
