# Kiểm tra Studio và bài giảng liên ngành ngày 17/12/2026

**Bản xem thử chưa duyệt** · 6 cảnh H5 có lời đọc tiếng Việt · 83,286 giây

[Mở bản ngang](../../exports/teaching-fix-2026-12-17/ngang.html) · [Mở bản dọc](../../exports/teaching-fix-2026-12-17/doc.html) · [Nguồn thử](nguon.txt) · [Lời giảng](loi-giang.md) · [Số liệu kiểm tra](kiem-tra.json) · [Nhật ký phát](phat-ngoai-tuyen.txt)

Hai tệp HTML nằm trên máy trong thư mục exports, ngoài Git. Chúng dùng giọng Nam Minh, nhúng âm thanh và có dấu xem trước. Không ghi bài mẫu vào kho dự án. Chưa phát hành MP4, PDF hoặc bài nhúng.

## Kiểm tra nội dung bài mới

Dùng CLI Google đã kết nối để viết kịch bản từ bốn trang văn bản thử tự soạn. Studio tạo H5 qua bộ lập kế hoạch, bộ dựng và bộ kiểm tra thật. Sáu kết quả cuối đều có HTML do AI dựng. Đã biên tập lời cảnh 1 và yêu cầu dựng lại cảnh 1, 5, 6 sau khi phát hiện lỗi. Các số dưới đây kiểm tra tính nhất quán với ví dụ thử. Chưa có phản biện của giảng viên chuyên ngành.

| Cảnh | Kiểm tra độc lập và nhận xét | Hình cuối |
|---|---|---|
| 1 · Bộ hạ áp | AI gọi tắt D là chu kỳ. Đã chỉnh thành tỷ lệ thời gian đóng khóa trong một chu kỳ và yêu cầu vẽ dải thời gian. Áp dụng cho mô hình Buck lý tưởng, dòng liên tục. Hình khối chỉ minh họa nguyên lý. | [Ngang](images/c1-ngang.png) · [Dọc](images/c1-doc.png) |
| 2 · Đặc tuyến | Với đầu vào 12 V, nhân lần lượt với 0,25, 0,50 và 0,75 được 3, 6 và 9 V. Đã xem trục D theo phần trăm và Vout theo vôn. | [Ngang](images/c2-ngang.png) · [Dọc](images/c2-doc.png) |
| 3 · Hai kênh | 0,1152 / 0,0192 = 6. Hình giữ cả hai số đo và thể hiện sáu phần trên thanh B. | [Ngang](images/c3-ngang.png) · [Dọc](images/c3-doc.png) |
| 4 · Chi phí | Biểu đồ thác nước dùng EChartsViz.waterfall. 50.000 − 20.000 = 30.000 đồng mỗi bộ. Quan sát một bộ bù 1/4 khoản cố định. | [Ngang](images/c4-ngang.png) · [Dọc](images/c4-doc.png) |
| 5 · Hòa vốn | 120.000 / 30.000 = 4 bộ. Bán 6 bộ thu 300.000, tổng chi 120.000 + 6 × 20.000 = 240.000, còn 60.000 đồng. Đã thay hình dọc chữ quá nhỏ bằng từng bộ xếp dọc. | [Ngang](images/c5-ngang.png) · [Dọc](images/c5-doc.png) |
| 6 · Tự kiểm tra | Lần đầu có phương án 12 V ngoài trang được dẫn. Đã giới hạn đầu vào dựng lại theo trang 4. Hình đối chiếu đúng sai, lời giải nêu rõ phần đóng góp tính trên mỗi bộ. Chưa có thao tác nhập đáp án. | [Ngang](images/c6-ngang.png) · [Dọc](images/c6-doc.png) |

[Ảnh khi phát ngang](images/lms-ngang.png) · [Ảnh khi phát dọc](images/lms-doc.png). Ảnh chụp lúc vào cảnh còn đang hiện dần các thành phần. Các liên kết trong bảng dùng mốc 96% của mỗi cảnh.

## Đối chiếu với sáu lỗi của đợt rà 30 bài

| Bản gốc | Kết quả trên bản sao |
|---|---|
| [POE201 C8](../teaching-review-2026-12-17/images/V01-C08.png) | [Chấm 60° đã về giao điểm hai đường dóng](images/POE201-C8.png). Sửa cách xử lý dịch chuyển SVG khi GSAP đã đặt tọa độ. |
| [ICN301 C8](../teaching-review-2026-12-17/images/V08-C08.png) | [Hai tốc độ không còn bị làm tròn thành 0 và 0,1](images/ICN301-C8.png). |
| [FOU216 C4](../teaching-review-2026-12-17/images/V09-C04.png) | Cảnh báo dùng mô hình dầm thay cho áp lực tiếp xúc đáy móng. |
| [Lực cắt C4](../teaching-review-2026-12-17/images/V23-C04.png) | Cảnh báo trục danh mục cho bước nhảy. Chrome còn kiểm tra cặp điểm có đánh dấu data-jump sau khi biến đổi tọa độ. |
| [Mô-men C5](../teaching-review-2026-12-17/images/V23-C05.png) | Cảnh báo dùng hộp lồng nhau để minh họa đường tổng mô-men. |
| [Buck C11](../teaching-review-2026-12-17/images/V24-C11.png) | Cảnh báo dùng giản đồ xung thay đặc tuyến. Cảnh 2 bài mới cho thấy dạng hình cần dùng. |

Bốn cảnh bị cảnh báo vẫn cần dựng lại trong dự án nếu muốn sử dụng. Không sửa dữ liệu gốc, không tự duyệt và không chạy lại toàn bộ 393 cảnh. Quy tắc nhận diện ý nghĩa dựa trên từ ngữ và cấu trúc hình, có thể bỏ sót hoặc báo sai với cách diễn đạt khác. Các vị trí không có dữ liệu hình học đủ rõ vẫn cần kiểm tra bằng mắt.

## Phạm vi kiểm thử và tương thích

- Bản gốc 52e8886 trượt 8/26 ca trong bộ Chrome mở rộng. Bản sửa qua 27/27, gồm ca mới kiểm tra tọa độ hai đầu bước nhảy. Đã sửa lỗi phóng thu kép trên điện thoại, nhãn ELK, phân biệt đường cong với đường gấp khúc, nhãn chiếu sáng 3D và lớp phủ lô đất. Các sửa đổi tập trung vào mã Studio và lớp vẽ của ứng dụng.
- TypeScript và build production qua. Bộ Vitest mặc định qua 421 ca, bỏ qua 93. Bộ 63 ca kiểm tra chuyên ngành và bộ Chrome chạy riêng, có phần trùng với danh mục Vitest. Không cộng các con số này để suy ra tỷ lệ bao phủ. Đã sửa kỳ vọng cũ về 8 nền và kiểm tệp thư viện bằng cách giải nén gói LMS thực tế.
- Kiểm tra cả hai tỷ lệ của bài mới với các mốc 5%, 50%, 100%, tua ngược 30%, trở lại 96%. Chrome phát cả hai bản HTML liên tục khi tắt mạng. Mỗi bản có đủ 6 sự kiện phát và 6 sự kiện kết thúc âm thanh. Chưa đánh giá bằng tai toàn bộ cách đọc thuật ngữ hay độ khớp từng từ. Chưa kiểm tra điện thoại vật lý.
- Trước khi duyệt, Studio kiểm tra nguồn, hình và tệp giọng đọc. Khi xuất cần dấu duyệt của nội dung hiện tại. Đã thử từ chối bản sửa dù có âm thanh hợp lệ và thử duyệt trên dự án kiểm thử riêng. Một số bài cũ dùng bộ vẽ đã thay đổi cần giảng viên duyệt lại. Dữ liệu ảnh mới có thể mang tên nguồn pexels, pixabay hoặc openverse. Vẫn đọc nhãn cũ, không cần chuyển đổi cơ sở dữ liệu.
- Bản localhost dùng lại tệp phông Be Vietnam Pro và JetBrains Mono có sẵn từ bản build trước vì trình tải phông trực tuyến của Next báo lỗi. Build từ đầu khi không có bộ nhớ đệm phông vẫn có thể gặp lỗi này.
