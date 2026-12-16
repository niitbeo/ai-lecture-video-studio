# Báo cáo khắc phục code review — 11/12/2026

Đã sửa các phát hiện F01–F11 trong `CODE_REVIEW_PLAN_2026-12-11.md`. Phạm vi xác minh: source hiện tại, production build tạm, Chrome và PostgreSQL cục bộ. Bản sửa đang chạy tại localhost:3100. Không gọi AI trả phí, không triển khai lên hosting.

| Mã | Thay đổi | Xác minh |
|---|---|---|
| F01 | Studio/Headless iframe chỉ có `allow-scripts`; sửa chữ, LaTeX và seek qua RPC giới hạn, kiểm tra `event.source`/request ID. | Chrome chặn truy cập parent DOM; sửa/lưu/hủy chữ và công thức, seek; ảnh chụp thực tế. |
| F02 | Middleware Node bảo vệ toàn bộ API nội bộ và render khi có `STUDIO_ACCESS_TOKEN`; login cookie HttpOnly; render/media dùng chữ ký giới hạn tài nguyên và thời hạn. | Unit kiểm tra các nhóm route; bản production thực trả 401; login/redirect, cookie, media riêng, public API key boundary. |
| F03 | Xóa key cũ khi đổi provider hoặc origin mà không nhập key mới; áp dụng cả TTS và probe. | Kiểm thử đổi provider/origin/port, giữ key khi chỉ đổi path, và thay key chủ động. |
| F04 | Public job lưu `groundingMode`/`groundingReport`, truyền mode/source excerpt sang H5. | Pipeline với provider giả xác minh đầu vào và project đã lưu. |
| F05 | Chrome không khả dụng hoặc bị tắt trả failed/skipped với `VERIFIER_UNAVAILABLE`; generator chặn trả thành công chưa kiểm chứng; các rescue dùng audit Chrome thật. | Test Chrome launch lỗi; 24 bài visual regression hiện có chạy Chrome thật đều qua. |
| F06 | Thay fire-and-forget bằng task/checkpoint bền vững, worker tự chạy hoặc `pnpm worker`; persist storyboard/H5/TTS theo wave, webhook outbox/retry. | Tiến trình con dừng sau checkpoint, tiến trình mới tiếp tục; hai worker cạnh tranh; PostgreSQL retry/checkpoint; replay H5 không gọi AI lại. |
| F07 | PostgreSQL khóa row trước read–merge–write; file fallback có khóa liên tiến trình. Revision chống snapshot cũ; autosave trong tab tuần tự; bảo toàn history do server quản lý. | Hai tiến trình cập nhật hai field, stale revision bị từ chối; integration PostgreSQL; production HTTP 409. |
| F08 | Public H5 ghi usage từng kết quả, stable event ID; unique ledger index và dedupe file/history. | Pipeline ghi storyboard/H5 events; PostgreSQL cùng event chỉ có một ledger row. |
| F09 | CSP `frame-ancestors` đọc chính sách lưu trữ cho embed và HTML export; bỏ header wildcard cố định. | Unit và response của production server. |
| F10 | JSON/multipart dùng chung schema cho style, visual mix, tốc độ, duration, voice, enum/boolean; kiểm tra số lượng/kích thước file. | Test tương đương JSON/form và giá trị không hợp lệ. |
| F11 | Sửa enum lỗi trong fixtures visual/variety để phù hợp các type thật. | TypeScript không lỗi và bộ test qua. |

## Kết quả kiểm tra

- `pnpm test`: **154 passed**, 25 visual tests được bỏ qua ở chế độ mặc định.
- Chạy visual riêng với Chrome: **25 passed** (24 bài regression 16:9/9:16 và 1 bài sandbox/RPC). Bài sandbox được chạy lại sau sửa hành vi hủy bản nháp công thức.
- `pnpm exec tsc --noEmit --incremental false`: qua.
- `next build` trong thư mục tạm: qua, gồm Node middleware và trang đăng nhập.
- `scripts/verify-persistence.mts`: qua trên PostgreSQL thật trong schema tạm; schema được xóa sau kiểm thử.
- Smoke production với dữ liệu giả ở localhost:3100: quyền API, đăng nhập/cookie, chặn redirect ra ngoài, media ký, loại token trước khi lưu, stale revision 409, CSP động, HeadlessRenderStage seek và iframe opaque đều qua. Máy chủ cũ được khôi phục sau bài kiểm tra tạm. Sau đó bản build cuối đã được đưa vào chạy ở localhost:3100; kiểm tra tải dự án hiện có và route đăng nhập đều qua. Bản build trước được giữ trong bản sao lưu tạm.

Bằng chứng tại `docs/audit-2026-12-11/fixes/`, gồm log kiểm thử và ảnh đã kiểm tra trực tiếp:

- `isolated-h5-editing.png`
- `production-headless-render.png`
- `production-studio.png`

## Giới hạn vận hành

- Bảo vệ Studio yêu cầu cấu hình `STUDIO_ACCESS_TOKEN`; để trống vẫn là chế độ local. Không thay đổi token/key/provider hiện có của người dùng.
- Task mới được tiếp tục từ checkpoint gần nhất; job tồn đọng từ bản cũ chưa có payload/checkpoint cần gửi lại yêu cầu. Một cuộc gọi provider đã chạy nhưng chưa checkpoint có thể lặp lại sau sự cố. Webhook là at-least-once, bên nhận cần dedupe `X-ALV-Event-Id`.
- File fallback cần đĩa bền vững trên cùng máy. Nhiều máy/worker riêng cần PostgreSQL, media dùng chung và secret ký đồng nhất. Worker phải được supervisor khởi động lại; không có bảo đảm chạy nền khi mọi tiến trình Node đều tắt.
- Revision phát hiện xung đột full snapshot; các patch server nội bộ không có revision vẫn dùng merge dưới khóa. Không tự hòa giải các chỉnh sửa xung đột của hai người.
- Không đo tải production, không kiểm tra nhà cung cấp AI trả phí, không xuất một video dài thật và không triển khai remote trong lượt sửa này.
