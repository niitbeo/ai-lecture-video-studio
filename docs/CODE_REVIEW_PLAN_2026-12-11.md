# Kiểm tra code và kế hoạch sửa — 11/12/2026

**Kết luận:** build production và các bộ test runtime hiện tại chạy qua, nhưng chưa thể coi dự án đã đạt đầy đủ yêu cầu bảo vệ dữ liệu và vận hành nhiều người dùng. Có 11 phát hiện cụ thể dưới đây. Đây là đợt review và lập kế hoạch; chưa sửa mã ứng dụng, cấu hình, dữ liệu thật hoặc triển khai.

## Phạm vi và bằng chứng

- Kiểm kê 107 file trong `src` (~79.922 dòng, gồm test/dữ liệu/CSS), 29 file API route; đọc các luồng chính của Studio, public API, sinh H5, kiểm định, lưu trữ, queue, xuất video/LMS và sidecar Python.
- Đối chiếu `README.md`, `docs/PROJECT_MEMORY.md`, `docs/API_INTEGRATION_GUIDE.md`, `docs/H5_LESSONS_LEARNED.md` và `.agent/rules/h5-engine-guardrails.md`. Không thấy file kế hoạch riêng tên `plan`/`PLAN`; kế hoạch hiện nằm rải rác trong tài liệu.
- Dùng codebase-memory-mcp để tìm kiến trúc/symbol trước. Một số snippet có vị trí dòng cũ, nên các kết luận được đối chiếu lại với file hiện tại.
- Không phải chứng nhận đã kiểm chứng mọi dòng, mọi bài giảng hoặc mọi tổ hợp cấu hình. Không gọi AI tính phí, không thử restart job thật, không chạy tải 400 người hay kiểm tra cluster PostgreSQL/Redis thật.
- Workspace hiện không có `.git`, nên không có commit/diff nền để phân loại lỗi mới và lỗi đã tồn tại.

| Kiểm tra | Kết quả |
|---|---|
| `pnpm test` | 141 passed; 24 visual tests được skip có chủ đích |
| `pnpm exec tsc --noEmit --incremental false` | **49 lỗi**: 42 trong `episode-visual-variety.test.ts`, 7 trong `browser-h5-verifier.visual.test.ts` |
| `pnpm verify:visual` với Chrome chạy được | **24/24 passed**, khoảng 153 giây |
| Production build trên bản sao tạm, dùng dependency đã cài | **Passed**, không sửa `.next` của Studio đang chạy |
| `node --check` các JS trực tiếp trong `public/vendor` không có `.min.`/`.bundle` | 29 file passed |
| Parse cú pháp `local-tts/server.py` bằng Python AST | Passed; không suy ra model/TTS chạy đúng từ kiểm tra này |
| 5 thử nghiệm tái hiện cô lập | Đều tái hiện được hành vi lỗi: auth TTS, giữ key cũ, iframe truy cập trang cha, thiếu grounding mode, Chrome lỗi vẫn trả ok |

Lần visual đầu trong sandbox thất bại do Chrome bị chặn; kết quả 21 failed của lần đó không được dùng để kết luận có 21 lỗi giao diện. Build đầu cũng bị chặn tải Google Fonts; lần chạy có mạng đã hoàn thành. Production build passed không thay thế typecheck riêng: lỗi hiện tại nằm trong file test.

Log và mã thử nghiệm dùng dữ liệu giả nằm tại [audit-2026-12-11](./audit-2026-12-11/). Các probe được lưu đuôi `.txt` để không tự nhập vào test suite/typecheck của dự án; chúng kiểm chứng hành vi lỗi hiện tại, không phải regression test khẳng định hành vi mong muốn.

## Các phát hiện theo mức ưu tiên

### F01 — P1: Iframe H5 trong Studio truy cập được DOM trang cha

**Nguồn:** `src/components/VideoStudioApp.tsx:4640`; `src/core/video-dsl.ts:6947`.

Studio đặt `sandbox="allow-scripts allow-same-origin"` cho HTML sinh bởi AI. Bộ `sanitizeH5Html` chặn một số biểu thức bằng regex, nhưng không tạo ranh giới an toàn cho JavaScript. Biểu thức truy cập thuộc tính ghép chuỗi vượt qua regex và vẫn đọc/ghi được DOM trang cha cùng origin.

**Đã tái hiện:** chạy Chrome với HTML giả đã đi qua cả `sanitizeH5Html` và `applyThemeToH5Html`; script trong iframe thay đổi được một phần tử sentinel ở trang cha. Không gọi API thật hoặc đọc dữ liệu người dùng. Xem `iframe-probe.log` và `iframe.test.txt`.

**Sửa:** bỏ quyền same-origin cho H5 không tin cậy hoặc phục vụ H5 trên origin riêng; dùng `postMessage` có kiểm tra `source`, kiểu message và định danh frame cho seek/edit. Kiểm tra tương tự HeadlessRenderStage và các preview khác. Không cố hoàn thiện bảo mật bằng danh sách regex.

**Nghiệm thu:** cả truy cập dot, bracket và ghép chuỗi đều không chạm DOM/storage trang cha; seek, direct-edit, preview, MP4 và hai tỷ lệ khung hình vẫn hoạt động.

### F02 — P1: Mã bảo vệ Studio không bao phủ các API tác vụ và đọc dữ liệu

**Nguồn:** `src/server/security-guards.ts:206`; `src/app/api/tts/route.ts:6`; `src/app/api/generate/route.ts:24`; `src/app/api/generate-h5/route.ts:18`; `src/app/api/projects/route.ts:13`.

`STUDIO_ACCESS_TOKEN` chỉ được kiểm tra qua helper ở một số route. TTS, generate, generate-h5, dịch, resolve-visuals, export và series có đường thực thi không gọi helper này. GET projects và trang render cũng không được bảo vệ bởi token đó. Vì thế bật token không tạo được hàng rào thống nhất nếu mở Studio qua LAN/tunnel. Public API `/api/v1` có guard riêng nhưng không che được các endpoint nội bộ song song.

**Đã tái hiện:** bật token giả trong môi trường test, gọi `POST /api/tts` không có token; handler vẫn gọi hàm TTS giả và trả 200. Xem `auth-settings-probes.log`.

**Sửa:** xác định rõ route riêng tư/công khai, áp dụng auth ở biên chung; giữ chính sách riêng cho embed/media và cấp token render nội bộ. Tạo luồng đăng nhập/cookie hoặc cách cấp token cho UI; hiện không thấy UI tự cấp `studio_token`/`x-studio-token`.

**Nghiệm thu:** ma trận route × method × credential cho đủ 29 route; request thiếu/sai token bị chặn trước khi đọc DB, gọi AI hoặc chạy FFmpeg. Chế độ public embed chỉ công khai đúng tài nguyên được cho phép.

### F03 — P1: Lưu Base URL mới giữ lại API key của host cũ

**Nguồn:** `src/server/studio-settings.ts:239`, `:263`, `:298`; đối chiếu guard chỉ dùng khi probe tại `src/app/api/settings/route.ts:89`.

Khi không nhập key mới, `saveStudioSettings` giữ `current.apiKey` dù đổi host hoặc provider. URL HTTPS mới vượt qua validation sẽ được lưu cùng key cũ. Lần gọi AI tiếp theo có thể gửi key đó sang nhà cung cấp mới. Cơ chế chống gửi nhầm key đã có ở thao tác kiểm tra kết nối, nhưng chưa được áp dụng khi lưu.

**Đã tái hiện:** mock storage, lưu từ `old-provider.example` sang `new-provider.example`; settings trả về vẫn giữ secret giả cũ. Không gửi key ra mạng.

**Sửa:** dùng chung quyết định key/endpoint cho save và probe; đổi origin/provider thì xóa key cũ hoặc yêu cầu nhập key tương ứng. Áp dụng tương tự cặp TTS provider/base URL/key.

**Nghiệm thu:** fake transport xác nhận không request nào gửi secret của host A sang host B sau đổi cấu hình.

### F04 — P1: Luồng public API bỏ mất chế độ bám nguồn khi sinh H5

**Nguồn:** `src/server/public-job-runner.ts:327`, `:411`; `src/core/source-grounding.ts:767`; đối chiếu `src/app/api/generate/route.ts:233`.

Storyboard có trả `groundingMode` và `groundingReport`, nhưng public job runner chỉ lưu title/beats/assets. Khi gọi `generateH5SceneWithSettings`, runner cũng không truyền `groundingMode`. Trong khi đó `auditH5Grounding` trả đạt ngay nếu mode không phải `strict-source`. Có `beat.sourceExcerpt` vẫn không kích hoạt được nhánh kiểm định nghiêm ngặt khi thiếu mode. Luồng Studio thông thường có lưu các trường này.

**Đã kiểm chứng:** một slide chứa tỷ lệ 87% không có trong nguồn bị chặn ở strict-source nhưng được chấp nhận khi bỏ mode. Kết luận về đường truyền tham số được đối chiếu source; không gọi AI thật để tạo nội dung sai.

**Sửa:** truyền và lưu đầy đủ mode/report/source context xuyên suốt public pipeline; dùng chung orchestration với Studio để tránh lệch hành vi.

**Nghiệm thu:** test API có tài liệu nguồn, spy xác nhận H5 nhận strict-source; số liệu/công thức không có nguồn không được đánh dấu đã kiểm chứng.

### F05 — P1: Chrome lỗi hoặc vắng mặt vẫn được tính là kiểm định thành công

**Nguồn:** `src/server/browser-h5-verifier.ts:2178`, `:2445`; `src/server/h5-generator.ts:2779`, `:2795`.

Khi không khởi chạy được Chromium hoặc gặp lỗi kiểm định, verifier trả `{ ok: true, skipped: true, issues: [] }`. Generator chỉ xét `.ok`, không loại trạng thái skipped. Không có screenshot thì VLM cũng không chạy. Như vậy yêu cầu kiểm định trước khi lưu có thể bị bỏ qua mà kết quả vẫn trông như đạt.

**Đã tái hiện:** mock Chrome launch thất bại; verifier vẫn trả ok. Lần chạy visual trong sandbox cũng cho thấy đường fallback này.

**Sửa:** phân biệt `passed`, `failed`, `unavailable/skipped`. Khi không kiểm định được, có thể lưu bản nháp nhưng phải báo chưa kiểm chứng và không tự đánh dấu hoàn tất đạt chất lượng. Cho phép skip rõ ràng chỉ ở unit test hoặc chế độ được cấu hình có chủ đích.

**Nghiệm thu:** mất Chrome, lỗi context hoặc timeout không được biến thành kết quả passed; clean fixtures vẫn qua 24 visual tests.

### F06 — P1: Public job chưa phục hồi được sau restart; kết quả H5 từng đợt chưa được checkpoint

**Nguồn:** `src/server/public-job-runner.ts:260`, `:450`, `:472`, `:521`, `:595`.

Generate job chạy bằng `void (async () => ...)()` trong process web. Ghi trạng thái job vào DB không đồng nghĩa queue thực thi bền vững. Trong các đợt H5, chỉ `saveJob(job)` lưu tiến độ; HTML nằm ở `workingBeats` trong RAM cho đến cuối pipeline hoặc nhánh lỗi toàn bộ. Restart giữa chừng mất công đã sinh và có thể để job ở running. MP4 con có BullMQ nhưng bước hoàn tất public job/webhook vẫn nằm trong process gọi.

**Bằng chứng:** source review; chưa chủ động restart dịch vụ/dừng job thật.

**Sửa:** durable queue cho toàn pipeline, worker entrypoint rõ ràng, checkpoint beats/assets/usage sau từng đợt, idempotency và resume theo stage; webhook retry qua outbox hoặc queue riêng.

**Nghiệm thu:** kill worker sau một đợt H5, khởi động lại vẫn tiếp tục đúng cảnh; không mất HTML, không tính phí/ghi usage trùng và không gửi webhook thành công nhiều lần ngoài cơ chế retry có định danh.

### F07 — P2: Khóa project trong RAM không bảo vệ cập nhật qua nhiều process

**Nguồn:** `src/server/project-repository.ts:48`, `:229`; `src/server/postgres-db.ts:875`.

Read–merge–write được khóa bằng Map trên `globalThis`. Mỗi process có Map riêng. Hai process có thể cùng đọc phiên bản cũ, merge hai patch khác nhau rồi lần lượt ghi lại toàn project. Transaction ở `pgUpsertProject` đảm bảo một lần ghi nguyên tử, nhưng không bảo vệ lần đọc trước đó; patch sau có thể xóa kết quả patch trước. Điều này liên quan trực tiếp cấu hình PM2 cluster 2–4 instances trong README.

**Sửa:** optimistic concurrency với revision và conflict response, hoặc transaction khóa row/advisory lock bao trùm đọc–merge–ghi. Review cùng vấn đề ở series và JSON fallback.

**Nghiệm thu:** hai kết nối/process cập nhật title và subtitle đồng thời không làm mất một trong hai thay đổi; stale beat-array patch phải bị phát hiện.

### F08 — P2: Token usage của H5 trong public pipeline chưa được ghi ledger

**Nguồn:** `src/server/public-job-runner.ts:327`, `:450`, `:521`.

Runner ghi `storyboard.usage`, nhưng kết quả mỗi H5 chỉ được lấy HTML/template; không chuyển usage tương ứng vào repository/ledger. Cuối pipeline cũng chỉ ghi project patch. Các bài sinh qua public API vì thế có thể hiển thị chi phí thiếu phần H5 và làm sai quota dựa trên ledger.

**Sửa:** ghi usage từng stage bằng event có ID ổn định; gộp số liệu cho UI nhưng giữ chi tiết dùng cho quota, bao gồm retry và rescue.

**Nghiệm thu:** mock một storyboard và N kết quả H5 có usage cố định; ledger đủ N+1 sự kiện, retry cùng checkpoint không tạo trùng.

### F09 — P2: Cấu hình giới hạn website được nhúng chưa được thực thi

**Nguồn:** `src/server/public-api-auth.ts:371`; `next.config.ts:15`; `src/app/api/v1/projects/[id]/html/route.ts:41`.

Backend lưu `allowedFrameAncestors`, nhưng header embed và HTML vẫn cố định `frame-ancestors *`. Trang embed chỉ xét `publicByLink` và key; chưa sử dụng danh sách domain để tạo CSP. Lưu cấu hình giới hạn domain không làm trình duyệt chặn domain khác.

**Sửa:** trả CSP động từ policy ở response thích hợp; xác định thống nhất chính sách giữa embed page, HTML và oEmbed. Không coi CORS là cơ chế giới hạn iframe.

**Nghiệm thu:** nhúng từ origin được phép thành công, origin ngoài danh sách bị browser chặn bằng CSP, kể cả khi có link hợp lệ.

### F10 — P2: Multipart generation bỏ qua một số lựa chọn có hỗ trợ ở JSON

**Nguồn:** `src/app/api/v1/lectures/generate/route.ts:59`, `:112`.

Nhánh form-data đọc prompt/domain/ratio/depth/duration/voice, nhưng không đọc `stylePreset`, `visualMixMode`, `speechRate`. Người dùng upload tài liệu kèm các trường đó sẽ nhận mặc định dù cùng giá trị gửi JSON được dùng.

**Sửa:** dùng schema và bộ normalize chung cho JSON/form-data; kiểm tra enum/range và áp giới hạn số file/dung lượng đồng nhất với `/api/ingest`.

**Nghiệm thu:** hai request JSON và multipart tương đương truyền cùng cấu hình xuống runner; trường sai kiểu trả lỗi 400 có thông tin rõ ràng.

### F11 — P2: Fixture không khớp type khiến lệnh typecheck bắt buộc thất bại

**Nguồn:** `src/core/episode-visual-variety.test.ts:331`; `src/server/browser-h5-verifier.visual.test.ts:3137`; toàn bộ lỗi ở `audit-2026-12-11/typecheck.log`.

42 lỗi dùng visual mode/scene kind/simulation family ngoài union; 7 lỗi dùng theme/art-style không tồn tại trong type. Vitest chạy qua vì transpile không đồng nghĩa kiểm tra kiểu. Không có lỗi production source được báo trong lần typecheck này.

**Sửa:** đổi fixture hợp lệ sang enum hiện có; với fixture cố ý kiểm thử dữ liệu legacy/sai, mô hình hóa input đó rõ ràng tại ranh giới deserialize. Không thêm enum giả hoặc tắt strict để che lỗi.

**Nghiệm thu:** typecheck bằng 0 lỗi, unit 141/141 và visual 24/24 vẫn qua.

## Đối chiếu kế hoạch hiện có

| Nội dung tài liệu | Hiện trạng thấy trong code | Điều chỉnh kế hoạch |
|---|---|---|
| Source → storyboard → H5 → TTS → export | Các module có và test fixture chạy qua | Giữ; bổ sung kiểm thử nối toàn pipeline, đặc biệt public API |
| Kiểm định 4 lớp trước khi lưu | Có các lớp nhưng Chrome unavailable có thể bỏ qua; public API mất mode | Xem F04–F05 là điều kiện hoàn thành |
| Redis + BullMQ | Có adapter MP4/TTS; AI/full job còn chạy trong process | Đổi TODO “chuyển sang BullMQ” thành phần còn thiếu cụ thể F06 |
| Tách worker sang server 2 | Có cờ tắt embedded workers; package scripts chưa có worker riêng; MP4 dùng đường dẫn file local | Cần worker entrypoint, shared/object storage và test restart trước khi coi đã hoàn thành |
| PostgreSQL ACID và khóa từng project | Ghi có transaction; khóa ứng dụng theo process | Bổ sung chống lost update F07 trước khi bật cluster |
| SSO/owner/quota cho 400 giảng viên | Tài liệu vẫn ghi cần làm; token Studio/API key không thay thế quyền sở hữu | Đưa thành phase riêng sau sửa lỗi hiện tại |
| Phân trang thư viện | Route summary chưa nhận page/limit/q | Vẫn còn việc; đo payload và SQL với dữ liệu lớn |
| Số đo tải/chi phí trong README | Không có lần benchmark mới trong đợt review này | Ghi rõ nguồn, ngày, bộ dữ liệu; không dùng số ngoại suy làm bằng chứng đạt 400 người |
| Ngân sách system prompt | Guardrails vừa ghi <=6.500 vừa <=11.500 ký tự | Chọn một ngưỡng được thống nhất và test đúng yêu cầu |
| Mô tả grounding trong Project Memory | Ghi raw temperature 0.58; code hiện dùng 0.72 | Đồng bộ tài liệu sau khi đánh giá chất lượng, không đổi nhiệt độ chỉ để khớp tài liệu |

## Kế hoạch thực hiện đề xuất

Thứ tự dưới đây ưu tiên giữ nguyên hành vi đã qua test, rồi đóng các lỗ hổng và hoàn thiện độ bền. Chưa thực hiện các thay đổi này trong đợt review.

1. **Khôi phục cổng kiểm tra và nền đối chiếu.** Sửa F11; giữ snapshot/test fixture hiện tại. Xác định cơ chế version control/backup vì workspace chưa có Git. Hoàn thành khi typecheck, unit, visual và build đều đạt.
2. **Bảo vệ biên ứng dụng.** Sửa F01–F03 và F09; bổ sung ma trận quyền route và regression tests cho iframe/secret. Phải test lại direct-edit, seek, embed, export để không làm hỏng chức năng hợp lệ.
3. **Đồng nhất chất lượng giữa Studio và API.** Sửa F04–F05, F08, F10; tách phần orchestration dùng chung. Test với provider giả trước, sau đó nghiệm thu một bài có nguồn thật khi cần xác nhận chất lượng AI.
4. **Đảm bảo lưu và phục hồi.** Sửa F06–F07; triển khai checkpoint, idempotency, revision và worker riêng. Hoàn thành khi test restart, retry, cập nhật đồng thời và mất Redis/DB có kết quả rõ ràng, không mất hoặc nhân đôi dữ liệu.
5. **Chuẩn bị nhiều người dùng.** SSO/session, owner/faculty ACL, quota, phân trang, giới hạn upload/queue, storage dùng chung, backup/restore và benchmark. Chỉ đánh dấu đạt 400 người sau test tải và tiêu chí latency/error-rate/RAM được xác định.
6. **Đồng bộ tài liệu.** Cập nhật README và tài liệu kiến trúc theo code sau sửa; mỗi mục ghi trạng thái, bằng chứng kiểm thử và điều kiện còn thiếu. Không coi câu mô tả tính năng là bằng chứng đã nghiệm thu.

## Giới hạn còn lại

- Chưa test thực tế mô hình AI, chất lượng tri thức của bài sinh mới, toàn bộ giọng TTS/translation hoặc chuỗi MP4 xuất từ dự án thật.
- Chưa đo tải, thử failover/restart cluster hay kiểm chứng phục hồi backup; các rủi ro đa process và durable job dựa trên đường thực thi hiện tại.
- Chưa kiểm tra toàn bộ mã dependency/model/minified vendor; kiểm tra cú pháp chỉ áp dụng 29 file JS đã nêu.
- Bộ visual hiện tại có 24 test đạt; điều này chứng minh các fixture đó, không chứng minh mọi HTML sinh bởi AI đều đúng.
- Webhook/URL provider cần một vòng kiểm tra riêng về DNS/redirect/private address; validator hiện xét chuỗi hostname và webhook dùng chính sách local-provider. Không thử truy cập mạng nội bộ trong review này.


## Cập nhật sau khắc phục

Các phát hiện F01–F11 đã được xử lý trong source. Xem [báo cáo khắc phục](FIX_REPORT_2026-12-11.md) để biết thay đổi, bằng chứng kiểm thử và giới hạn vận hành. Nội dung review phía trên giữ nguyên như bản chụp trước sửa.
