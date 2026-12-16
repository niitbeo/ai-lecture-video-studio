# Sửa lỗi kiểm chứng nguồn, giữ nội dung và duyệt trước khi xuất — 11/12/2026

Đã triển khai nhóm ưu tiên từ báo cáo rà soát: R01–R04 và lỗi mất cập nhật cảnh R08. Có thêm sửa cue phụ đề thời lượng 0 thuộc R07. Bài giảng phải được giảng viên duyệt đúng phiên bản trước khi xuất MP4, HTML, PDF hoặc chia sẻ qua embed. Tạo xong bằng AI chỉ là bản nháp. Bản production đã được khởi động lại trên `http://localhost:3100`; dịch vụ TTS cục bộ cổng 8018 vẫn đang chạy.

## Hành vi sau sửa

| Trường hợp | Hành vi mới |
|---|---|
| Nguồn rỗng | Trạng thái chưa kiểm chứng, không còn điểm 100 hay số cảnh grounded giả |
| Đảo phủ định, thay số/đơn vị, đảo dấu phần trăm, bịa trang | Các ca đã tái hiện bị đưa về cần đối chiếu; trang trích dẫn phải có trong nguồn |
| Công thức đổi vế phải; lời AI tự bịa số rồi hình lặp lại | So sánh công thức đã chuẩn hóa; chỉ tài liệu nguồn quyết định số được phép, không dùng narration làm bằng chứng độc lập |
| Đọc sách scan chưa đủ | Lưu số trang có text/chưa đọc. Dừng tạo trước khi gọi AI, nêu trang cần OCR hoặc yêu cầu chọn lại phạm vi |
| Vượt ngân sách văn bản/ảnh của lần tạo | Báo lỗi và yêu cầu chia phạm vi; không âm thầm chọn/cắt bớt nội dung gửi model |
| Văn bản dài, ghi chú slide dài | Bỏ cắt text ở 650.000 ký tự và ghi chú ở 600 ký tự; giữ dữ liệu nhập trước khi kiểm tra phạm vi tạo |
| Kế hoạch 26 cảnh | Giữ toàn bộ cảnh hợp lệ và tổng kết; cảnh thiếu narration gây lỗi rõ thay vì bị lọc mất |
| Hai kết quả sinh cảnh từ snapshot cũ | Ghép thay đổi theo ID trong transaction. Hai cảnh khác nhau giữ được cả hai; thay đổi cạnh tranh cùng cảnh bị từ chối |
| PATCH cả mảng không có revision / revision cũ | Từ chối để tránh ghi đè dữ liệu mới |
| Sửa bài đã duyệt | Tự hủy dấu duyệt theo hash nội dung; cập nhật lại kiểm tra nguồn. Không cho tự gán cờ reviewedByTeacher bằng PATCH |
| Sửa lời giảng/giọng/tốc độ nhưng giữ audio cũ | Hủy audioId cũ để không dùng lời đọc của phiên bản trước |
| Thiếu/hỏng tệp MP3 hoặc audio dài hơn cảnh | Không duyệt/không xuất. Kiểm tra byte thật và thời lượng qua ffprobe |
| MP3 mất giữa preflight và đóng gói/render | HTML yêu cầu audio sẽ dừng; mastering không thay lời giảng bị thiếu bằng im lặng |
| Xuất qua Public API hoặc embed | Cùng kiểm tra nguồn, nội dung, âm thanh và dấu duyệt; MP4 worker kiểm tra lại trước khi render |
| Cảnh bị sửa khi renderer sắp tải trang | Trang render kiểm tra revision yêu cầu; không âm thầm render phiên bản mới chưa được duyệt |
| Lời dài trong cảnh 1 giây | Cue vẫn có thời lượng dương, giữ đủ chữ và không vượt cảnh; đây chưa phải căn phụ đề theo từng từ trong audio |

## Cách sử dụng

1. Nhập tài liệu có text/OCR và chọn phạm vi phù hợp; xử lý cảnh báo trang chưa đọc nếu có.
2. Tạo/sửa nội dung và hoàn tất giọng đọc.
3. Trong **Lồng tiếng & Xuất MP4**, giảng viên đối chiếu nguồn, công thức, hình và nghe lời giảng.
4. Bấm **Tôi đã kiểm tra — duyệt để xuất bài giảng**. Server lưu hash nội dung cùng thời điểm duyệt sau khi các kiểm tra đạt.
5. Xuất MP4/HTML/PDF hoặc dùng embed. Sửa nội dung sau bước duyệt sẽ cần duyệt lại.

Bài cũ chỉ có checkbox `reviewedByTeacher=true` cần duyệt lại một lần vì chưa có dấu duyệt gắn với nội dung. File đã tải trước đây không thể được thu hồi tự động. Phụ đề SRT/VTT rời vẫn là công cụ biên tập; cổng kiểm duyệt áp dụng cho bài giảng xuất/chia sẻ.

## Kiểm chứng đã thực hiện

- **172 kiểm thử unit/integration đạt**. Trong đó 18 ca mới kiểm tra sai nguồn, thiếu trang, giữ 26 cảnh, phụ đề, revision/duyệt và Public API.
- **25 kiểm thử Chrome đạt**, gồm hiển thị 16:9/9:16 và sandbox iframe. Lần chạy trong sandbox ban đầu không mở được Chrome; đã chạy lại ngoài sandbox thành công, không nới ngưỡng kiểm định.
- `pnpm build` kiểm tra TypeScript và tạo bản production.
- Integration dùng repository thật trong thư mục tạm, FFmpeg tạo audio mẫu, gọi các route thật: chưa duyệt bị chặn; đủ audio + duyệt xuất HTML có hai tệp audio; sửa bài/thiếu audio/corrupt audio bị chặn; ghi hai cảnh giữ đủ thay đổi. Không sửa dự án thật.
- Fixture scan 20 trang xác nhận đủ 20 trang được đánh dấu chưa có text, AI không được gọi. Ảnh trích xuất vẫn có giới hạn, được chọn trải đều; không coi tập ảnh đó là OCR đầy đủ.
- Playwright kiểm tra nút duyệt và thông báo thiếu giọng đọc ở desktop/mobile với API giả lập; không có page error. Đây là kiểm tra UI, tách biệt với integration route thật ở trên.

Lệnh chạy lại:

```sh
pnpm test
H5_VISUAL_REGRESSION=1 pnpm exec vitest run src/server/browser-h5-verifier.visual.test.ts src/core/h5-frame-bridge.visual.test.ts
pnpm build
```

## Giới hạn cần hiểu đúng

- Kiểm chứng tự động là các quy tắc bảo thủ, không chứng minh toàn bộ ý nghĩa khoa học. Phép biến đổi tương đương hoặc đổi đơn vị chưa được hỗ trợ có thể cần chỉnh nguồn/cách trình bày để đối chiếu rõ. Giảng viên vẫn chịu trách nhiệm kiểm tra chuyên môn trước khi xác nhận.
- Chưa thêm OCR toàn bộ sách scan. Cách xử lý hiện tại là **không cho bỏ trang âm thầm**: cần tài liệu đã OCR hoặc phạm vi nhỏ có văn bản xác minh được.
- Chế độ không đính kèm nguồn giữ trạng thái chưa kiểm chứng nguồn; vẫn cho giảng viên tự kiểm tra và duyệt, không gắn nhãn tự động bám nguồn 100%.
- Các hạng mục thiết kế sản phẩm trong audit như bộ lab định lượng, brief sư phạm có cấu trúc, căn thời gian phụ đề theo audio, transcript/accessibility đầy đủ và SCORM/xAPI chưa được coi là hoàn tất trong bản sửa nhóm lỗi ưu tiên này.
- Chưa chạy toàn tuyến với provider AI/TTS thật hoặc xuất MP4 dài. Không gọi AI trả phí, không đổi provider/key, không triển khai lên hosting.

## Các phần chính trong code

- [Kiểm chứng nguồn](../src/core/source-grounding.ts), [kiểm tra mệnh đề](../src/core/source-validation.ts), [coverage](../src/core/source-coverage.ts).
- [Preflight trước duyệt/xuất](../src/server/lecture-preflight.ts), [API duyệt](../src/app/api/projects/review/route.ts), [lưu snapshot và hủy duyệt](../src/server/project-repository.ts).
- [Kiểm thử luồng thật](../src/server/teaching-workflow.test.ts), [Public API](../src/server/teaching-public-export.test.ts), [ingestion](../src/server/source-coverage.test.ts), [quy tắc nguồn/nội dung](../src/core/teaching-readiness.test.ts).
- [Log và ảnh kiểm tra](audit-2026-12-11/teaching-fixes/).
