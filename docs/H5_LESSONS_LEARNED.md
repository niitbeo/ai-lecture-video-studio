# H5 Engine & Studio Lessons Learned (2026-12-06)

Tài liệu ghi nhận toàn bộ **10 lỗi thực tế đã phát hiện và xử lý triệt để** kèm cơ chế tự bảo vệ để AI vẽ H5 và hệ thống không bao giờ tái phạm.

| # | Triệu chứng thực tế | Nguyên nhân gốc | Cơ chế chặn & tự chữa vĩnh viễn | File áp dụng |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Cảnh `16:9` bị bóp thành 1 cột dọc ở giữa (Cảnh #2 Hình học) | `.h5-body { flex-direction: column }` ghi đè layout 2 cột của cảnh H5 | Hạ base rule thành `:where(.h5-body)` + khóa `flex-direction: row !important` ở `@media (min-aspect-ratio: 1/1)` | `src/core/video-dsl.ts` |
| 2 | 13.883 lỗi `Cannot read properties of undefined (reading 'y')` ở `drawPolyhedron` | AI truyền tia chiếu 2 đỉnh `[[0, 1]]` & alias `{ fill, stroke }` | Hỗ trợ đoạn thẳng 2 đỉnh, option alias & chặn vượt biên index | `public/vendor/math-engine.js` |
| 3 | Khung 3D trống đen / lỗi `pt.join is not a function` | AI gọi `cam.project([x,y,z])` và dùng cả `pt.x` lẫn `pt.join(",")` | `project()` nhận đủ 3 dạng input và trả về hybrid Array-Object `[x,y]` + `{x,y,depth,scale}` | `public/vendor/math-engine.js` |
| 4 | 3 điểm hình chiếu `A', B', C'` chụm về `(0, 0, 0)` | `intersectLinePlane().point` trả về `[x,y,z]` thiếu `.x/.y/.z` | `makeVec3` trả về hybrid `[x,y,z]` + `{x,y,z}` cho toàn bộ bộ giải 3D | `public/vendor/math-engine.js` |
| 5 | Nét liền/nét đứt đường xuyên mặt phẳng bị đảo ngược | So sánh `depth` trực tiếp bị ngược dấu theo trục `z` | Dùng tích vô hướng hướng nhìn camera `[-sinY*cosP, -cosY*cosP, +sinP]` với pháp tuyến mặt phẳng | `public/vendor/math-engine.js` |
| 6 | Toàn bộ bảng SVG tàng hình (Cảnh #7 SQL Server chỉ còn 1 nét đứt) | LLM gõ `<drop-shadow>` thay vì `<feDropShadow>` làm Chrome ẩn mọi khối gắn `filter="url(#shadow)"` | Tự sửa `<drop-shadow>` → `<feDropShadow>` + tự gỡ mọi `filter="url(#...)"` trỏ tới filter lỗi/rỗng | `src/core/video-dsl.ts` |
| 7 | Cảnh báo GSAP `Invalid property text / drawSVG / motionPath` & thẻ phải ẩn `opacity: 0` | LLM dùng plugin trả phí của GSAP hoặc quên gọi `tl.progress(progress)` trong `window.__seek` | Polyfill `text:` (tua tới/lui được) + dọn `drawSVG`/`morphSVG`/`motionPath` + tự đồng bộ `tl.progress` | `src/core/video-dsl.ts` |
| 8 | Lỗi `stage.createGroup is not a function` & `betaPlane.mesh.visible` trên cảnh 3D WebGL | AI tạo nhóm ẩn/hiện theo tiến độ và dùng alias `.mesh` trên `ThreeViz` | Bổ sung `stage.createGroup()`, `targetGroup`, `label` trên `addSegment`, `.mesh = self`, và tự ẩn nhãn theo `ownerGroup.visible` | `public/vendor/three-viz.js` |
| 9 | Lỗi `404 __LMS_VENDOR__/katex/katex.min.css` & ký hiệu `$S$`, `$\perp$` chưa render | Placeholder `__LMS_VENDOR__/` còn sót trong bài cũ; KaTeX chưa auto-render `$...$` inline | Tự rewrite `__LMS_VENDOR__/` về `/vendor/` + thêm `autoRenderInlineMath` an toàn (không đụng giá tiền `$100`) | `src/core/video-dsl.ts`, `public/vendor/math-engine.js` |
| 10 | AI sinh lỗi cú pháp JS hoặc khai báo đè `const MathViz/ThreeViz`; ghi song song mất cảnh H5 | Không kiểm cú pháp JS trước khi lưu DB; gọi `persist: true` song song gây ghi đè | Thêm cổng kiểm định `auditH5SceneQuality` (`new Function` + cấm mock đè) + luôn dùng `persist: false` khi chạy song song | `src/server/h5-generator.ts` |

## Tự động kiểm chứng
Toàn bộ các quy tắc trên được bảo vệ bởi bộ **37 unit tests** trong `src/core/video-dsl.test.ts` (`pnpm test`).
