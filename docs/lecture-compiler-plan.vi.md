# Kế hoạch tách nội dung, tính toán và dựng bài giảng trên Studio 3100

**Triển khai đợt 1–3.** Studio giữ nguyên API và các thư viện. Các phần đã nối vào quy trình gồm

- [Kiểm lời và nguồn](../src/server/lesson-stage.ts) trước khi dựng. [Bộ lập kế hoạch](../src/core/lesson-program.ts) giải các bước trước khi chọn biến thể. [Chuỗi số học](../src/core/lesson/calculation-chain.ts) nhận hai hoặc ba phép tính có toán hạng từ đề hoặc bước trước.
- [Kế hoạch dựng](../src/core/lesson/render-plan.ts), [hình từng bước](../src/server/lesson-step-drawing.ts) và [kiểm tra quan hệ](../src/core/lesson/coverage.ts) dùng kết quả tính. Khi truy vết hàng đợi, Studio lập chuỗi trạng thái để AlgoViz hiển thị.
- [Mốc lời](../src/core/lesson/cues.ts) ưu tiên cụm duy nhất đúng thứ tự. [Bộ kiểm 16 cảnh](../scripts/audit/check-lesson-chains.mjs) đối chiếu mã nguồn, cảnh, tỷ lệ và trạng thái sau tua. Xem [cách chạy](../scripts/audit/lecture-cohort.md).

**Giới hạn.** Bảng kế hoạch bên dưới mô tả thiết kế đích. Cảnh mở, ảnh tải lên và tương tác còn có đường dựng khác. Khi thiếu mốc thật hệ thống vẫn ước tính thời gian. Bộ tính chỉ xác minh được các quan hệ đã hỗ trợ. Đợt 4–5 còn trong kế hoạch.

## 1. Điểm xuất phát trước đợt 1

- [Bộ sinh kịch bản](../src/server/llm-storyboard-engine.ts) đã yêu cầu AI tránh đặt tọa độ. Tuy nhiên kịch bản vẫn mang ý tưởng hình, chuyển động, nhãn và gợi ý thư viện. Các gợi ý này có thể mâu thuẫn với lời đọc.
- [lessonProgram](../src/core/lesson-program.ts) dòng 56–92 suy ra một cách dựng từ tiêu đề và lời. Nó trả về ngay khi gặp cách phù hợp chưa dùng. Tập `used` có thể loại cách dựng đúng trước khi xét đủ các bước của cảnh. Một cảnh có thể cần cả tổng, thương và bước kiểm tra.
- [reservedShot](../src/server/lesson-projections.ts) và [useLessonScene](../src/server/lesson-scene.ts) có điều kiện riêng cho chế độ kiến thức mở, ảnh, chỉ dẫn tùy chỉnh, kiểu dựng và tương tác. Không thể suy rộng kết quả của một nhánh cho toàn bộ đường nhập học liệu.
- [generateH5SceneInternal](../src/server/h5-generator.ts) dòng 2141 trở đi vừa định tuyến, gọi AI, chọn bộ biên dịch, thử lại và thẩm định. Khi hình sai ở bước cuối, hệ thống có thể phải làm lại nhiều công việc trước đó.

**Mốc so sánh đã lưu** trong [lần đầu](../exports/lecture43/first-pass.json) và [lô có bổ sung](../exports/lecture43-combined/first-pass.json). Lần đầu có 50 H5 trên 84 dự kiến, 3 đề bị chặn trước khi vẽ. Sau 18 yêu cầu kịch bản, có 14 kịch bản, 68 H5 và 4 bài đủ hình. [Chạy lại bộ chọn](../exports/lecture43-combined/selection.json) nhận diện được cách dựng chuyên biệt cho 25 cảnh, trong đó 11 cảnh vẫn thiếu H5. Đây là số đo của bộ chọn, không xác nhận đường vẽ thực tế hoặc số plugin đã chạy. 13 cảnh bị từ chối ở kiểm tra ảnh bằng AI, 3 ở đo trình duyệt. Cần giữ ảnh bị từ chối cho lần kiểm tra sau để xác minh cả trường hợp báo nhầm.

## 2. Ai chịu trách nhiệm

| Khâu đề xuất | Chủ thể quyết định | Kết quả phải bàn giao |
|---|---|---|
| Đọc tài liệu | Code giữ thứ tự, trang, đoạn, bảng, hình. AI giúp phân loại | Mỗi dữ kiện có mã, giá trị, đơn vị và vị trí nguồn. Tách giả định của đề, trích nguyên văn và diễn giải |
| Soạn bài | AI đề xuất mục tiêu, đối tượng học, câu hỏi, ví dụ và trình tự | Mỗi cảnh nói rõ việc sinh viên cần làm, chẳng hạn dự đoán, tính, đối chiếu hay kiểm chứng. AI có thể gợi ý hình |
| Kiểm chứng | Code chuyên ngành kiểm điều kiện, tính kết quả, truy dấu thuật toán và kiểm căn cứ. AI phản biện phần định tính | Dữ kiện đã kiểm, bước suy ra và phần chưa xác minh. Không xem hai lần AI đồng ý là bằng chứng độc lập |
| Viết lời cuối | AI diễn đạt theo trình độ, code lắp các số, đơn vị và trích dẫn đã kiểm | Từng cụm lời gắn với mã bước. Đối chiếu lại chủ thể, phủ định, điều kiện và thứ tự trước khi tạo tiếng |
| Lập kế hoạch hình | Code liệt kê đối tượng, quan hệ, phép biến đổi, trạng thái đầu và cuối của từng bước | Danh sách bắt buộc phải xuất hiện. Chưa chọn template, màu, vị trí hoặc camera |
| Chọn công cụ | Code tra khả năng thực tế của từng hàm trong 32 plugin, SVG, Canvas, HTML và 3D | Dùng plugin khi có đúng thao tác. Có thể phối hợp nhiều hàm, kết hợp vector và công thức. Ghi lại hàm thực gọi |
| Chọn template | Code so các bố cục hợp lệ trên toàn bài và các bài lân cận | Hai bố cục độc lập dùng chung dữ kiện. Chỉ thay đổi phần trình bày, giữ quan hệ và phép tính |
| Mô phỏng | Code chuyên ngành tính trạng thái theo tham số. Bộ vẽ đọc trạng thái | Phân biệt minh họa, mô hình tính toán và thí nghiệm tương tác. Đổi tham số phải tính lại, đặt lại phải tái hiện được |
| Hình động và âm thanh | TTS cấp âm thanh và mốc thời gian. Code điều khiển GSAP, camera, phụ đề và chuyển cảnh | Ở cùng thời điểm, phát, tua và xuất phải cho cùng trạng thái. Nếu thiếu mốc từ, đánh dấu thời gian ước tính |
| Kiểm tra và xuất | Code so dữ liệu, hình thực tế, nội dung và thời gian. AI thị giác là nguồn cảnh báo bổ sung | Studio hiển thị lý do lỗi và bằng chứng. Giữ nút xuất trực tiếp, không thêm bước duyệt thủ công |

## 3. Giao tiếp giữa các mô-đun

Đặt kiểu dữ liệu mới trong `src/core/lesson/`, nối qua các hàm hiện có. Khởi đầu bằng năm kiểu nhỏ. Không để mỗi mô-đun đọc lại cả đoạn văn để tự đoán ý.

| Kiểu nội bộ dự kiến | Dữ liệu cốt lõi |
|---|---|
| `Claim` | Mã phát biểu, chủ thể, giá trị và đơn vị nếu có, phạm vi, phủ định, mã nguồn, loại căn cứ, trạng thái kiểm chứng |
| `TeachingStep` | Mục đích, đầu vào, phép biến đổi, kết quả, bước phụ thuộc, mã cụm lời, giả thiết |
| `VisualRequirement` | Mã bước, vật thể, quan hệ, nhãn, trạng thái trước và sau, thông tin chưa được tiết lộ |
| `RenderPlan` | Mã bước, hàm vẽ và tham số, bố cục từng tỷ lệ, vùng an toàn, đối tượng nào thể hiện yêu cầu nào |
| `Cue` | Mã cụm lời, mốc âm thanh, mức tin cậy, thay đổi trạng thái, mốc phụ đề và chuyển động |

Điều kiện bắt buộc trước khi vẽ

1. Mỗi kết quả suy ra có đầu vào hợp lệ. Mỗi trích dẫn nguyên văn phải tìm được đoạn khớp trong nguồn. Không có nguyên văn thì ghi diễn giải. Nếu thiếu căn cứ cho kết luận trọng tâm, trả về lý do cụ thể.
2. Mỗi bước cần minh họa có ít nhất một đối tượng hoặc trạng thái thể hiện nó. Cùng một vật thể có thể được dùng tiếp ở nhiều bước.
3. Chỉ chấm điểm đa dạng giữa các phương án đã phủ đủ yêu cầu. Nếu phương án chính xác duy nhất từng được dùng, cho phép lặp có lý do. Không thay bằng sơ đồ chung chỉ để đổi mẫu.
4. Mọi nhánh, kể cả tài liệu tải lên, ảnh tham chiếu, tương tác, sửa một cảnh và xuất hàng loạt, đều đi qua kiểm tra chung. Nếu chưa có bộ giải phù hợp, cho phép minh họa có nguồn và ghi rõ giới hạn. Không dựng kết quả tính toán giả.

## 4. Ba ví dụ xuyên suốt

**Kế toán.** AI nhận nhiệm vụ giải thích đơn giá bình quân. Code lập chuỗi bước tính giá trị từng lô, cộng giá trị, cộng số lượng, chia và đối chiếu ngược. Hai lô có tổng giá trị 1.400.000 đồng và số lượng 100 cuốn. Đáp số 14.000 đồng/cuốn được ràng buộc vào lời đọc, nhãn và phép chia. Khi lời nói “chia cho tổng số cuốn”, hình phải thể hiện cả mẫu số và đơn vị. Một biểu đồ chỉ vẽ hai lô chưa thể hoàn thành cảnh.

**Toán lớp 2.** Mục tiêu “tìm số còn lại” dùng phép trừ. Mục tiêu “kiểm tra lại” dùng phép cộng. Hệ thống giữ hai bước riêng, cùng tham chiếu ba đại lượng ban đầu, đã mượn và còn lại. Mở một bó phải giữ tổng số que. Khi kiểm tra, gộp 35 và 36 thành 71, không quay về dấu hỏi của đề. Đổi dữ kiện và cách nói vẫn phải hoạt động.

**Lịch sử.** Lập quan hệ giữa sổ mượn và bài báo dẫn lại sổ. Nguồn phụ thuộc không tăng số bằng chứng độc lập. Ngày có bản ghi mượn sách không tự động trở thành ngày khánh thành. Nếu đề chỉ tóm tắt bài báo, cả lời, hình và phụ đề đều không được gắn nhãn “câu gốc”.

## 5. Chia việc trong kho mã

| Đợt | Thay đổi chung | Điều kiện chuyển đợt |
|---|---|---|
| 0. Lưu bằng chứng | Giữ nguyên lô cũ, lưu mã bản dựng, đầu vào, các bước chọn hình, lỗi, ảnh bị loại và số lần gọi. Tạo bộ kiểm thử từ các lỗi dưới đây | Tái hiện bằng dữ liệu cố định. Nếu thiếu ảnh cũ, ghi rõ chỉ tái hiện được quyết định chọn hoặc lỗi tương đương |
| 1. Nội dung và tính toán | Tách `lessonProgram` thành lập chuỗi bước và lựa chọn cách thể hiện. Tận dụng `lesson-facts`, `lesson-operations`, `lesson-relations`, `lesson-scalar`. Sửa điều kiện gắn trích dẫn ở đầu vào và sau khi sinh lời | Các ca thiếu phép tính, đảo phép, sai đơn vị, gán nhầm nguồn bị phát hiện trước khi gọi AI vẽ. Đổi số, đổi câu và đổi thứ tự cảnh vẫn đúng |
| 2. Hình và mô phỏng | Tách `lesson-scene` thành biên dịch đối tượng, quản lý trạng thái và bố cục. Nối plugin qua lớp chuyển đổi có khai báo năng lực. Giữ nguyên thư viện đóng gói | Đối chiếu hình với từng bước. Kiểm đủ đối tượng, quan hệ, trạng thái rỗng và kết quả ở cả hai tỷ lệ. Ghi nhận lời gọi plugin thực tế |
| 3. Bố cục và thời gian | Dùng `visual-composition`, `lesson-composition` và `h5-narration-timing` để đo toàn bài. Xếp lại khung dọc, kiểm cả vật thể đang chuyển động, không chỉ hộp chứa | Không mất chữ, hình nhỏ, mũi tên hụt, trùng ngoài ý muốn hoặc sai trạng thái sau khi tua. Mọi mốc không đo được được xếp riêng |
| 4. Điều phối và lưu | Thu gọn `h5-generator` thành điều phối. Lưu phiên bản dữ kiện, bước, thời gian và hình. Đổi màu chỉ dựng lại hình, đổi giọng tính lại mốc, đổi dữ kiện làm mất hiệu lực mọi bước phụ thuộc | Chạy lại có thể tiếp tục từ bước hợp lệ. Cho phép mở bài cũ mà không ghi đè. Giữ API, nút xuất trực tiếp và cơ chế kiểm tra phiên bản hiện có |
| 5. Kiểm thử trước phát hành | Chạy lại trên bản sao 24 cảnh lỗi cũ, 6 cảnh liên quan, 16 ca mới và lỗi lọt kiểm tra. Sau đó dùng bộ đề chưa dùng phát triển | Chỉ gọi AI tạo lô 14 bài mới khi các ca cố định đã đạt. Mỗi ngành một đề. Không sửa từng cảnh, không lấy kịch bản cũ, không cộng chạy bổ sung vào lần đầu |

**Giới hạn thử lại đề xuất.** Lỗi tọa độ, kích thước, font và thời gian do code xử lý cục bộ. Nếu không có bố cục hợp lệ, trả lỗi có số đo và giữ bản nháp. Lỗi phát biểu cho phép tối đa một lần yêu cầu AI sửa phần nội dung có vấn đề, sau đó kiểm chứng lại. Không lặp vô hạn. Ghi riêng sự cố dịch vụ, lỗi mô hình, sai dữ kiện, thiếu chức năng và nghi vấn bộ kiểm định báo nhầm.

**Chuyển đổi an toàn.** Chạy bộ lập kế hoạch mới trên bản sao trước, so song song với quyết định cũ mà không gọi thêm AI. Chuyển đường dựng theo khả năng đã kiểm tra, không dựa vào mã bài, ngành hoặc câu văn cố định. Bản xuất dùng đúng phiên bản dữ kiện và hình đã đo. Bản cũ được mở ở chế độ tương thích, chỉ tạo phiên bản mới khi yêu cầu dựng lại. Không tự ghi đè hoặc gắn trạng thái đạt cho bài thiếu bằng chứng.

## 6. Bộ nghiệm thu từ 16 cảnh thiếu hình

Các mã dưới đây chỉ dùng để truy tìm bằng chứng. Mỗi dòng cần một ca đúng, một ca cố tình sai và một biến thể đổi dữ liệu hoặc diễn đạt. Đáp án kiểm thử độc lập với hàm dựng.

| Bài – cảnh | Bất biến cần kiểm | Phần chịu trách nhiệm |
|---|---|---|
| 01–2 | Khi hiện kết quả, dấu hỏi đã rời vùng chữ. Kích thước và đơn vị giữ đúng tỷ lệ | Chuyển trạng thái chữ |
| 03–2 | Nhãn đầu và cuối hàng đợi không chồng tiêu đề | Bố cục plugin |
| 03–4 | Lấy phần tử cuối tạo trạng thái rỗng đọc được và phân biệt với lỗi | Mô hình trạng thái |
| 03–5 | Cảnh kiểm tra rỗng có điều kiện bảo vệ và cho thấy nhánh có thể chạy | Truy dấu thuật toán |
| 04–3 | Có đoạn AC′, mặt phẳng liên quan và quan hệ vuông góc tại C khi được nêu | Mô hình hình học |
| 05–2 | Có cả tổng giá trị, tổng lượng, phép chia và đơn giá | Chuỗi phép tính |
| 06–4 | ADR và RevPAR dùng đúng hai mẫu số khác nhau, cùng loại doanh thu | Chỉ tiêu và đơn vị |
| 06–5 | Nhãn kiểm chứng gắn đúng phép tính, giữ độ chính xác trước làm tròn | Liên kết nhãn |
| 08–3 | Thể hiện quan hệ giữa kiểu gen và kiểu hình theo giả thiết của đề | Quan hệ khái niệm |
| 08–5 | Ký hiệu xác suất của một lần thử và của một chuỗi không bị lẫn | Phạm vi ký hiệu |
| 09–2 | Cả hai nhóm cần so sánh hiện hữu, đo được và có đủ tử số, mẫu số | Đối chiếu vật thể |
| 10–4 | Đầu mũi tên trùng đích và theo tiếp tuyến. Vectơ tự do được kiểm bằng điểm cuối đã khai báo | Hình học đường nối |
| 10–6 | Phép kiểm chứng ngược có xe, mốc, chiều và kết quả theo lời | Danh sách vật thể |
| 12–1 | Nhãn nút chung trỏ đúng điểm nối trên mạch | Liên kết hình và nhãn |
| 14–4 | Mỗi hàng hiện khi được giảng. Không để nhánh bắt buộc ẩn hoặc lộ đáp án sớm | Mốc âm thanh |
| 14–6 | Kiểm tra phép trừ bằng phép cộng, đủ hai số hạng và tổng | Mục đích của bước |

Kiểm thêm các lỗi đã lọt qua khi có H5. Gồm câu gốc giả ở lịch sử 13–6, cụm so sánh thiếu nhất quán ở 11–4, cảnh 11–6 dọc có cảnh báo kích thước và vượt khung, mốc C chưa xác định ở 04–1. Đối chiếu bằng ảnh hai cặp dọc 09–3/4 và 05–1/6, cùng ba cặp dùng chung cấu trúc HTML ở tiếng Anh 2/3/4. Đếm riêng lặp có chủ đích để theo dõi cùng mô hình.

## 7. Báo cáo lần chạy tiếp theo

- Tách số đề gửi, kịch bản được lưu, cảnh đã có ở lần dựng đầu, cảnh qua sau thử lại tự động, bài đủ sáu cảnh và bài đủ âm thanh. Ghi cả số lần gọi AI thực, thời gian và chi phí có chứng cứ.
- Chạy hai tỷ lệ ở đầu, giữa, cuối, tua lùi và tại từng chuyển tiếp quan trọng. So ảnh, chữ, vị trí chú thích, thứ tự chuyển động và trạng thái mô hình. Kiểm tra lại trong Studio và bản xuất ngoại tuyến.
- Mục tiêu lô 14 × 6 là 84 cảnh đúng và đủ, 168 lượt theo tỷ lệ, 420 cặp so trong từng bài nếu đủ hình. Không tính cảnh thiếu vào nhóm đạt. Ghi riêng trường hợp chưa xác minh kiến thức, chưa có mốc âm thanh hoặc chưa so được hình.
- Không cấp kết luận đạt chỉ dựa vào số H5. Một sai kiến thức, trích dẫn không có căn cứ hoặc hình mâu thuẫn lời là lỗi ngăn nghiệm thu. Với môn định tính, phần cần chuyên gia xác nhận phải được ghi rõ.

Tham chiếu [quy tắc chất lượng hiện có](lecture-quality-rules.vi.md), [báo cáo ảnh lô 43](../exports/lecture43-combined/review.html) và [kiểm thử bố cục cũ](../exports/lecture43-pairs/gate.json). Bằng chứng trong thư mục exports chỉ có trên máy đã chạy lô kiểm tra.

## 8. Điều kiện chạy lại sau lô 44

Mỗi lời giảng có một danh sách thao tác và các câu gốc trong `lessonProgram().directions`. Một cảnh có thể vừa so sánh vừa chỉ ra giới hạn suy luận. Chỉ các mục có `shots[i]` mới có phương án dựng cụ thể. Số cảnh lập được phương án, số bản nháp biên dịch cục bộ, số cảnh được lưu và số cảnh đã xem thực tế phải báo riêng.

- `lesson/obligations.ts` xác định các yêu cầu theo lời và kiểm tra hai loại sai sót đã từng có H5. Khi chưa biết một lượt hiển thị nhận tối đa một tương tác, phép trừ hai số lượt không chứng minh được số lượt không tương tác. Nếu lời yêu cầu chạy vòng lặp deque rồi bắt lỗi, chương trình hiển thị phải có vòng lặp, thao tác thử và nhánh bắt lỗi.
- `lesson/steps.ts` tính từ nguồn. `lesson-step-drawing.ts` chiếu kết quả lên từng lớp và kiểm tra nhãn của từng bước. `lesson/coverage.ts` kiểm thêm các quan hệ hình học được hỗ trợ. Vị trí đã tính vẫn cần kiểm tra trong trình duyệt. Các quy tắc này có giới hạn về cách diễn đạt và loại bài.
- Kiểm lại bằng bản sao đầu vào trong `exports/lecture44/inputs`. Chạy bản đóng gói của `scripts/audit/replay-lecture-visuals.mts` với đối số `exports/lecture44/inputs exports/lecture45-verified/contracts --contracts`. Kiểm 18 cảnh thiếu cùng hai cảnh có nội dung sai. Bắt buộc phát hiện lại lỗi trong HTML cũ trước khi kiểm kết quả mới. Dữ liệu mẫu và ảnh nằm tại máy chạy kiểm thử.
- Trước khi sinh bài, `generate-lecture-cohort.mjs --check-only` cần đủ các đối số preflight, visuals và replays. Bộ contracts phải có đủ 20 mã cảnh, mỗi cảnh có ảnh hai tỷ lệ ở bốn mốc kể cả tua ngược, không có lỗi hoặc cặp lặp bị phát hiện. Mọi bộ kiểm thử phải có cùng dấu vân tay nguồn với bản dựng.
