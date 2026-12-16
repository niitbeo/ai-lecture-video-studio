# Rà soát mức sẵn sàng phục vụ giảng dạy đại học — 11/12/2026

## Kết luận

**Hệ thống có nền tảng tốt để giảng viên soạn bản nháp, dựng hoạt hình và trình chiếu học liệu. Chưa đủ điều kiện để coi mọi đầu ra “tạo xong” là học liệu đã đạt yêu cầu dùng dạy học.** Đã tái hiện các trường hợp sai kiến thức vẫn vượt kiểm tra, thiếu trang scan, mất cảnh cuối và xuất học liệu thiếu giọng đọc.

Phạm vi theo xác nhận của người dùng: bài giảng đại học, hoạt hình giải thích, mô phỏng tương tác và video giới thiệu môn/bài học. Không đánh giá video quảng cáo sản phẩm/dịch vụ. Đây là đánh giá kỹ thuật và mức hỗ trợ thiết kế dạy học, không phải chứng nhận kiểm định của trường hay chứng nhận WCAG.

| Mục đích | Mức hiện tại | Điều kiện còn thiếu |
|---|---|---|
| Bài giảng đại học | Dùng được để tạo bản nháp và hỗ trợ giảng viên | Kiểm chứng kiến thức/nguồn, bao phủ nội dung, duyệt đúng phiên bản, đủ âm thanh và phụ đề |
| Hoạt hình mô phỏng giải thích | Có nhiều công cụ và khả năng hiển thị tốt trong bộ test | Phân biệt hình minh họa với mô hình định lượng; kiểm tra quan hệ nhân quả và công thức |
| Mô phỏng tương tác cho sinh viên | Mới có nền tảng HTML/JS và một số bộ điều khiển riêng | Hợp đồng tham số–đơn vị–mô hình–kết quả, thao tác thí nghiệm, reset, đo đạc, bài tập và kiểm thử khoa học |
| Video giới thiệu môn/bài học | Gần phù hợp nhất về chức năng trình bày | Brief có đối tượng, kiến thức tiên quyết, mục tiêu và lộ trình học; kiểm tra đầu ra theo brief |

## Cơ sở đánh giá

Không áp một “chuẩn video đại học” duy nhất khi trường chưa cung cấp bộ tiêu chí cụ thể. Dùng ba nhóm tiêu chí tham chiếu:

1. Mục tiêu học tập có thể đánh giá được, nội dung/hoạt động và cách kiểm tra mức hiểu cần khớp nhau. Tham khảo [Carnegie Mellon — Learning Objectives](https://www.cmu.edu/teaching/designteach/design/learningobjectives.html). Không bắt buộc mọi video đều có quiz: hoạt động kiểm tra có thể nằm ở bài tập hoặc LMS, nhưng cần biết video phục vụ mục tiêu nào.
2. Mô phỏng học tập cần được xem xét cả thiết kế và cách sinh viên khám phá, không chỉ có chuyển động. Tham khảo [PhET — Research](https://phet.colorado.edu/en/research). Không đồng nhất mô phỏng với thay thế toàn bộ thực hành phòng thí nghiệm.
3. Khả năng tiếp cận cần xem xét phụ đề, thông tin hình ảnh được mô tả, transcript và điều khiển player. Tham khảo [W3C WAI — Audio and Video Media](https://www.w3.org/WAI/media/av/). Các kiểm tra trong lượt này chưa đủ để tuyên bố đạt WCAG.

## Phạm vi và phương pháp

- Đọc model dữ liệu, prompt, hai luồng điều phối Studio/Public API, ingestion, grounding, engine mô phỏng, TTS/phụ đề, renderer/exporter, lưu trữ và trạng thái duyệt.
- Ưu tiên graph để tìm code; đối chiếu file hiện tại vì một số vị trí trong index đã cũ.
- Chạy lại **154 unit/integration tests** và **25 Chrome visual tests**. Chế độ `pnpm test` mặc định bỏ qua visual; bộ 25 được chạy riêng, có log.
- Chạy probe cố ý đưa nội dung sai vào bộ kiểm tra; fixture PDF scan 20 trang; probe mất cập nhật mảng cảnh và mất cảnh cuối; Chrome offline/FFmpeg bằng fixture tự soạn.
- Không sửa source ứng dụng, không đổi provider/key/cấu hình, không gọi AI trả phí, không sửa dự án thật. Chỉ thêm tài liệu, script tái hiện và bằng chứng audit. Fixture trình duyệt không phải video AI hoàn chỉnh đã được hội đồng chuyên môn duyệt.
- Không đo hiệu quả học tập của sinh viên, không nghe/chấm giọng đọc trọn một bài, không kiểm tra đầy đủ mọi ngành, không xuất MP4 dài hoặc chạy toàn tuyến với provider thật trong lượt này.

## Đối chiếu từng công đoạn

| Công đoạn | Đã có trong code | Đánh giá hiện tại |
|---|---|---|
| Nhập yêu cầu | Chủ đề, domain, thời lượng, độ sâu, tỷ lệ, phong cách, tài liệu, chuỗi bài | Hợp soạn bài; chưa có brief sư phạm có cấu trúc cho đối tượng/tiên quyết/mục tiêu/tiêu chí đạt và loại sản phẩm |
| Bóc học liệu | PDF theo trang; Word; PPTX và notes; ảnh; nén/ngân sách context | Hỗ trợ nhiều định dạng; chưa bảo đảm bao phủ toàn bộ scan và chưa lưu bảng coverage tới model |
| Chia giáo trình | Chương/mục, chia/gộp mục, memory giữa bài, dẫn sang bài kế tiếp | Là nền tảng tốt; cần xác nhận outline, coverage và không tự coi nhãn trang là trích dẫn đã xác thực |
| Viết kịch bản | Prompt sư phạm theo ngành, điều chỉnh độ sâu, ví dụ, bám nguồn, cấu trúc cảnh | Có định hướng dạy học; chưa có mapping bắt buộc mục tiêu → cảnh → hoạt động kiểm tra; có lỗi cắt cảnh |
| Chọn ảnh/H5 | Ảnh tải lên/ảnh mạng, H5, Scene DSL, ELK, các vendor 2D/3D | Có khả năng trình bày phong phú; cần giữ provenance ảnh và xác thực kiến thức trong hình |
| Kiểm định H5 | Syntax/static, grounding, Chrome hai tỷ lệ, kiểm tra ảnh bằng VLM ở các nhánh phù hợp | Tốt về lỗi render trong bộ test; không phải mọi nhánh đều là một chứng nhận khoa học hay sư phạm |
| Giọng và phụ đề | TTS, cache, ffprobe, audio clock, mastering, SRT/VTT, nhiều ngôn ngữ | Nền kỹ thuật tốt; thiếu preflight chống thiếu file; cue hiện chia theo độ dài chữ, không có căn chỉnh theo lời nói thực |
| Biên tập và duyệt | Sửa cảnh/chữ/LaTeX, đánh dấu giáo viên đã duyệt, lưu revision | Cần hủy hiệu lực duyệt khi đổi nội dung; cảnh sửa song song còn rủi ro ghi đè mảng |
| Phát/mô phỏng | Play/pause/tua/tốc độ/mục lục, iframe sandbox, JS tương tác tùy cảnh | Tốt cho video/hoạt hình; chưa phải công cụ xây thí nghiệm tương tác thống nhất |
| Xuất/chia sẻ | MP4, HTML offline/LMS, PDF, embed, phụ đề | Có đường xuất; chưa có cổng nghiệm thu học liệu chung. HTML có thể nhúng LMS nhưng chưa có bằng chứng SCORM/xAPI/điểm học tập |
| Chạy nền | Public API có task/checkpoint/worker; UI điều phối bằng các request tuần tự | Chưa thống nhất mức khôi phục và báo hoàn thành giữa UI/API |

## Các phát hiện cần xử lý

### R01 — P0: Điểm “bám nguồn” đang có thể cho qua nội dung sai

Nguồn: `src/core/source-grounding.ts:333`, `:393`, `:420`, `:542`, `:766`, `:829`; hiển thị nhãn tại `src/components/VideoStudioApp.tsx:4958`.

Probe thực tế, không gọi LLM:

| Nguồn / thay đổi cố ý | Kết quả thực tế |
|---|---|
| “Không được chia sẻ mật khẩu…” → “Được chia sẻ mật khẩu…” | `grounded`, 91 điểm |
| “300 mili giây” → “30 mili giây” | `grounded`, 91 điểm |
| Tài liệu chỉ có trang 1, gán `sourceRef = Trang 999` | `grounded`, 80 điểm |
| −19% → +19% trong H5 | `ok: true`, 100 điểm |
| F = m × a → F = m / a | `ok: true`, 100 điểm |
| Nguồn không có 85%, lời giảng tự có 85%, hình lặp lại 85% | `ok: true`, 100 điểm |
| `strict-source` nhưng sourceText rỗng | `ok: true`, 100 điểm |

Nguyên nhân: so khớp từ/thực thể không kiểm tra mệnh đề phủ định và quan hệ; chuẩn hóa phần trăm bỏ dấu; kiểm tra công thức chưa so sánh hai vế đầy đủ; phần trăm được phép lấy cả từ narration do AI sinh; sourceRef được cộng điểm chỉ vì có chuỗi. Không có nguồn cũng trả 100, trong khi từng beat có thể là `unverified`.

**Yêu cầu:** tách “chưa kiểm chứng” khỏi “đạt”; nguồn được xác thực phải độc lập với output AI; kiểm tra số/dấu/đơn vị/phủ định/công thức và trang có thật. Điểm heuristic chỉ hỗ trợ rà soát, không biểu diễn thành phần trăm đúng kiến thức. Không gắn `ready` nếu còn lỗi nguồn bắt buộc hoặc xác minh thiếu.

Bằng chứng: [adversarial-grounding.json](audit-2026-12-11/readiness/adversarial-grounding.json).

### R02 — P0 với sách scan: Có thể bỏ mất nội dung mà vẫn tiếp tục tạo bài

Nguồn: `src/server/document-ingestor.ts:335`, `:353`, `:354`, `:459`; `src/server/llm-storyboard-engine.ts:559`, `:644`, `:365`.

Fixture PDF 20 trang, mỗi trang có ảnh chứa một dữ kiện khác nhau: ingestion trả **16 ảnh của trang 1–16**, bỏ trang 17–20; extractedText không chứa dữ kiện trong ảnh, chỉ có nhãn trang/placeholder. Đây không phải OCR toàn bộ 20 trang. Nhánh Gemini tiếp tục lấy tối đa 12 ảnh; một số nhánh OpenAI-compatible lấy tối đa 3. Ngoài ra, phần văn bản đưa vào prompt có ngân sách context và cơ chế chọn phần trọng tâm.

Không kết luận mọi PDF bị mất nội dung: PDF có text và scan là hai đường cần đánh giá riêng. Test SQL PDF sẵn có kiểm tra tài liệu cụ thể, không chứng minh đầy đủ mọi sách scan.

**Yêu cầu:** lưu coverage từ trang gốc → text/OCR/ảnh → đoạn thực gửi model; hiển thị rõ phần chưa đọc; OCR hoặc chia lô scan theo phạm vi bài được chọn; không hứa đọc toàn bộ sách khi chỉ gửi mẫu ảnh. Kiểm tra đặc biệt công thức, bảng và ký hiệu.

Bằng chứng: [scan-coverage.json](audit-2026-12-11/readiness/scan-coverage.json).

### R03 — P0 trước khi gắn nhãn học liệu sẵn sàng: Thiếu cổng nghiệm thu, trạng thái duyệt và audio chưa đáng tin cậy

Nguồn: `src/components/VideoStudioApp.tsx:3224`, `:6327`; `src/app/api/export-mp4/route.ts:60`; `src/app/api/export-html/route.ts:6`; `src/server/lms-html-exporter.ts:182`; `src/server/audio-mastering.ts:225`; `src/server/public-job-runner.ts:516`, `:556`.

- Exporter HTML trả thành công cho fixture `reviewedByTeacher=false`, có lời giảng và audioId nhưng file audio không tồn tại: `embeddedAudioCount=0`.
- Audio mastering tạo đoạn 3,5 giây im lặng cho cảnh đó; không báo thiếu voice như lỗi chặn nghiệm thu.
- Probe sửa nội dung vẫn giữ `reviewedByTeacher=true`. UI sửa lời giảng có xóa audio cũ — điểm tốt — nhưng không hủy trạng thái duyệt hay tái tính báo cáo grounding.
- Public job vẫn đặt `completed` dù TTS trả null; số cảnh có audio được báo nhưng chưa có trạng thái “chưa sẵn sàng dạy”.

**Yêu cầu:** cho phép xuất bản nháp, nhưng phân biệt với bản `ready`. Preflight bản ready phải kiểm tra file âm thanh thực, độ dài, cảnh lỗi/trống, source/quality flags, và duyệt gắn với phiên bản/hash nội dung. Sửa nội dung quan trọng phải đưa về chờ duyệt. Không coi có audioId là đủ.

Bằng chứng: [runtime-evidence.json](audit-2026-12-11/readiness/runtime-evidence.json), [workflow-state.json](audit-2026-12-11/readiness/workflow-state.json).

### R04 — P1: “Toàn diện” có thể mất hai cảnh cuối

Nguồn: `src/core/video-dsl.ts:1363`, `:6294`, `:6306`; `src/server/llm-storyboard-engine.ts:788`.

Với tài liệu dài, `resolveLectureDepthPlan` chọn **26 cảnh**. Đưa đủ 26 cảnh hợp lệ vào `sanitizeBeats` chỉ nhận lại **24** do `.slice(0, 24)`. Probe đặt tổng kết/kiểm tra ở cảnh 26 và cảnh này bị loại. Đây là mất nội dung thực sự, khác với chủ ý chia bài dài thành chuỗi microlecture.

**Yêu cầu:** đồng nhất giới hạn kế hoạch/validator; không cắt âm thầm; giữ mục tiêu, tổng kết và coverage khi giảm số cảnh. Báo rõ giới hạn thời lượng một video và đề xuất chia bài khi vượt phạm vi.

Bằng chứng: [workflow-state.json](audit-2026-12-11/readiness/workflow-state.json).

### R05 — P1: Mô phỏng hiển thị chưa tương đương thí nghiệm tương tác đã kiểm định

Nguồn: `public/vendor/physics-viz.js:179`, `:463`; `src/core/video-dsl.ts:901`; `src/server/h5-generator.ts:291`; `src/core/domain-validators.ts`; `src/core/domain-validators.test.ts`.

Probe `PhysicsViz.circuit`: controller chỉ có `setProgress`/`update`, không có điều khiển tham số hay trạng thái đo dòng điện. Đổi nhãn nguồn 9V → 18V trong cấu hình component và giữ cùng progress cho vị trí 15 hạt giống nhau. Hàm này là minh họa mạch chạy theo thời gian, không phải solver I = U/R. Đây là phân loại đúng chức năng, không cáo buộc hàm vi phạm một API solver chưa từng cung cấp.

Có các phép tính chuyên ngành và test riêng (CPM, NPV/IRR, ledger, đáp ứng bậc hai…), nhưng tìm references hiện tại cho thấy `domain-validators` chỉ được import bởi test, chưa là gate chung của luồng sinh bài. Không suy rộng rằng mọi vendor đều không có tính toán: một số có công thức và update riêng.

**Yêu cầu:** tách `illustration` / `quantitative-model` / `interactive-lab`. Mỗi mô hình định lượng cần giả thiết, đơn vị, miền tham số, trạng thái đầu, output đo được, nghiệm chuẩn/invariants và giới hạn áp dụng. Lab tương tác cần chỉnh tham số, pause/step/reset, ghi nhận kết quả và nhiệm vụ khám phá. MP4 lưu diễn biến đã quay; tương tác của sinh viên phải nằm trong HTML/embed.

Bằng chứng: [runtime-evidence.json](audit-2026-12-11/readiness/runtime-evidence.json).

### R06 — P1: Hợp đồng thiết kế dạy học còn nằm chủ yếu trong prompt

Nguồn: `src/core/video-dsl.ts:1426`; `src/server/llm-storyboard-engine.ts:179`, `:257`; `src/components/VideoStudioApp.tsx:2380`.

Đã có quy tắc sư phạm theo ngành, depth, lời mở/tổng kết và memory chuỗi bài. Tuy vậy project/input chưa có trường và kiểm tra thống nhất cho đối tượng/năm học, kiến thức tiên quyết, chuẩn đầu ra đo được, khái niệm dễ nhầm, ví dụ đã kiểm chứng, mục tiêu từng cảnh và cách đánh giá mức hiểu. Giảng viên có thể ghi trong prompt, nhưng khó kiểm tra thiếu mục nào và giữ nhất quán giữa UI/API.

**Yêu cầu:** brief sư phạm có cấu trúc dùng chung. Giới thiệu môn/bài tập trung “học gì, vì sao, cần biết gì trước, học theo lộ trình nào”; bài giảng tập trung giải thích/ví dụ/tự kiểm tra; lab tập trung dự đoán–thao tác–quan sát–giải thích. Không ép mọi bài thành một template hình cố định, không bắt mọi video phải nhúng quiz.

### R07 — P1: Phụ đề và khả năng tiếp cận chưa được nghiệm thu

Nguồn: `src/core/video-dsl.ts:1809`, `:1864`, `:6199`; `src/server/lms-html-exporter.ts:1185`, `:1202`.

Cue được chia theo độ dài chữ và thời lượng beat, không có timestamp căn theo tiếng nói. Probe lời dài trong beat 1 giây tạo hai cue `startMs=endMs=1000`; phần cuối không có thời gian hiển thị. Đây là tình huống biên được chấp nhận bởi hàm hiện tại, không chứng minh mọi bài bình thường lệch phụ đề.

Player có nút play bằng button và aria-label, đổi tốc độ, mục lục, phụ đề. Trong fixture, thanh tua là div không role/tabindex; chưa thấy transcript mô tả hoặc cơ chế mô tả thông tin hình ảnh bắt buộc. Chưa kiểm thử screen reader/độ tương phản toàn sản phẩm.

**Yêu cầu:** kiểm tra cue có thời lượng dương/đọc kịp; alignment theo giọng đọc hoặc công cụ hiệu chỉnh cue; transcript có cấu trúc, mô tả biểu đồ cần thiết; điều khiển bàn phím và focus; kiểm tra các trường hợp VI/EN/JA/ZH theo giọng thật. Chưa tuyên bố WCAG chỉ dựa trên việc có phụ đề.

### R08 — P1: Hai luồng điều phối chưa cùng mức đảm bảo; mảng cảnh còn mất cập nhật

Nguồn: `src/components/VideoStudioApp.tsx:2380`; `src/server/public-job-runner.ts:269`; `src/server/durable-tasks.ts`; `src/app/api/generate-h5/route.ts:504`; `src/server/project-repository.ts:234`.

Public API đã có task/checkpoint; UI vẫn điều phối nhiều request từ tab. Không được suy ra việc đóng tab ở UI có cùng bảo đảm tiếp tục toàn job như Public API.

Khóa row và revision đã cải thiện lưu dữ liệu. Tuy nhiên các nhánh server còn đọc toàn mảng `beats` rồi gửi patch không revision. Probe hai snapshot cùng nguồn: sửa cảnh 1 rồi ghi snapshot sửa cảnh 2 làm mất sửa cảnh 1, dù revision tăng lên 2. Khóa transaction không tự giải quyết snapshot mảng cũ. Lỗi này không phủ nhận test trước về merge hai field độc lập; đó là trường hợp khác.

**Yêu cầu:** một workflow server dùng chung; mutation theo beatId bên trong transaction hoặc revision/retry hợp lệ; test hai cảnh sinh/lưu đồng thời, hủy/restart/đóng tab và phân biệt completed/partial/ready.

Bằng chứng: [workflow-state.json](audit-2026-12-11/readiness/workflow-state.json).

### R09 — P1/P2: Truy xuất nguồn và tích hợp LMS còn thiếu lớp dữ liệu

Nguồn: `src/core/video-dsl.ts:976`; `src/server/visual-asset-resolver.ts:133`; `src/server/lms-html-exporter.ts:235`; `src/components/VideoStudioApp.tsx:4958`.

Studio có sourceRef/anchor và nhãn nguồn; ảnh resolver có `creditVi`. Nhưng schema asset chưa giữ đầy đủ URL gốc/tác giả/license/provenance; payload export không chuyển sourceRef/anchor thành danh mục nguồn chuẩn. Nhãn nguồn có thể xuất hiện trong HTML AI tự sinh, nhưng chưa có bảo đảm từ dữ liệu hệ thống.

HTML offline có player hoạt động và nhúng được, chưa thấy adapter SCORM/xAPI/gradebook trong phần đã rà. Đây chỉ là yêu cầu bổ sung nếu trường cần theo dõi tiến độ/điểm; không coi thiếu SCORM là lỗi chặn xuất video.

**Yêu cầu:** bibliography/source appendix theo cảnh, nguồn ảnh đi cùng asset, đánh dấu hình AI/minh họa; xác nhận yêu cầu cụ thể của LMS trường rồi mới chọn adapter.

## Quy trình đích đề xuất

1. Chọn sản phẩm: bài giảng / hoạt hình giải thích / lab tương tác / giới thiệu môn-bài; xác định người học, kiến thức tiên quyết, thời lượng và mục tiêu.
2. Nhập và xác minh nguồn: trang/phần được chọn, text/OCR/ảnh đã đọc, phần bỏ qua; giảng viên xác nhận phạm vi.
3. Lập outline: ánh xạ mục tiêu → cảnh → ví dụ/hoạt động kiểm tra; kiểm tra coverage và dự kiến thời lượng, duyệt trước bước sinh tốn chi phí.
4. Sinh kịch bản và hình: bám nguồn đã xác minh; phân biệt phát biểu nguồn, diễn giải, ví dụ giả định và mô hình; giữ tự do thiết kế hình ảnh theo ngành.
5. Kiểm định độc lập: số/dấu/đơn vị/công thức/phủ định/citation; mô hình định lượng qua phép tính chuẩn; Chrome kiểm tra khả năng hiển thị; lỗi nào chưa kiểm chứng phải hiện rõ.
6. Sinh voice/subtitle: xác thực tệp, đo thời lượng, kiểm tra cue/tốc độ đọc và độ khớp; không dùng im lặng để giả hoàn thành voice bắt buộc.
7. Duyệt bản nháp: giảng viên duyệt nội dung, khả năng hiểu, hình–lời; lab cần thử thao tác và các giá trị biên. Duyệt gắn với phiên bản nội dung.
8. Preflight và xuất: bản nháp được phép tải với trạng thái rõ; chỉ bản đủ điều kiện mới gắn `ready`. MP4 cho xem tuyến tính, HTML cho tương tác; kiểm tra offline và thiết bị đích.

Trạng thái đề xuất: `draft → needs-review → ready`; các cờ blocker giữ riêng với trạng thái kỹ thuật của job. Job chạy xong không đồng nghĩa học liệu đã được duyệt.

## Thứ tự làm tiếp và điều kiện nghiệm thu

| Thứ tự | Hạng mục | Điều kiện kiểm chứng |
|---|---|---|
| 1 | R01–R03: nguồn, coverage, preflight/duyệt | Các probe sai nêu trên không được qua nhãn đạt; không nguồn là unverified; scan 20 trang không mất trang âm thầm; thiếu audio chặn ready; sửa nội dung hủy duyệt |
| 2 | R04 + R08: tính toàn vẹn kịch bản và lưu cảnh | 26 cảnh được giữ hoặc giảm có chủ đích và báo rõ; còn tổng kết; cập nhật hai beat song song giữ cả hai; UI/API phục hồi và báo partial thống nhất |
| 3 | R06: brief/outline sư phạm | Tạo được bài giảng, hoạt hình và giới thiệu với mục tiêu/cảnh/hoạt động kiểm tra truy vết được; không đổi ngành hoặc biến bài giới thiệu thành một bài dài ngoài yêu cầu |
| 4 | R05: bộ lab tương tác đầu tiên | Chọn 1–2 mô hình có nghiệm chuẩn; kiểm tra tham số/đơn vị/giá trị biên, reset/step; giảng viên bộ môn xác nhận đúng và sinh viên thao tác được |
| 5 | R07 + R09: phụ đề, accessibility, nguồn/LMS | Không cue rỗng thời gian; thử với audio thật; bàn phím và transcript; nguồn đi theo file export; tích hợp tiến độ/điểm nếu trường yêu cầu |
| 6 | Bộ học liệu nghiệm thu thực tế | Mỗi mục đích có ít nhất một bài với nguồn được duyệt, output từ pipeline thật, kiểm tra ở màn chiếu/laptop/điện thoại; giảng viên chấm nội dung và thử với người học. Đây là mốc kiểm tra đề xuất, không phải số mẫu đủ để khẳng định chất lượng mọi học phần |

Ưu tiên ban đầu là **đúng kiến thức, không mất nội dung và không gắn nhãn hoàn thành sai**, trước khi thêm engine hay hiệu ứng mới. Không có thay đổi triển khai nào trong báo cáo này.

## Bằng chứng và tái hiện

Thư mục [readiness](audit-2026-12-11/readiness/) chứa JSON kết quả, log, screenshot đã xem trực tiếp, HTML offline fixture và script. Xem [README bằng chứng](audit-2026-12-11/readiness/README.md) để chạy lại. Các script không gọi provider AI và không thay đổi dự án đang dùng; có ghi fixture/bằng chứng và thư mục tạm. Không dùng log “tests passed” để thay thế các tiêu chí sư phạm chưa kiểm chứng.
