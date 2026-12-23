# Kiểm tra hồi quy 14 ngành ở cổng 3100

Mỗi lô dùng 14 đề riêng trong `01-input.json` đến `14-input.json`. Mỗi tệp có `domain`, `prompt` và mốc đối chiếu `expected`. Phần tạo chỉ đọc ngành và đề để gửi cho mô hình. Chỉ chạy với dự án thử nghiệm của chính lô này trên localhost. Dùng thư mục mới cho mỗi bản dựng và giữ nguyên các tệp bằng chứng của lần trước.

## Kiểm tra trước khi gọi AI

Sửa mã, chạy kiểm thử cục bộ, dựng production và khởi động lại 3100 trước. Lệnh dưới đây đọc 14 bài gốc trong bộ hồi quy cố định và thay một dữ kiện trên từng bản sao trong bộ nhớ. Cả bộ kiểm lời và bộ kiểm nhãn phải phát hiện thay đổi, đồng thời giữ sạch đối chứng. Lệnh sinh lô kiểm lại mã phiên bản trên 3100 và dấu kiểm của mã nguồn cùng thư viện. Chạy lại sau mỗi lần sửa và dựng. Quy tắc này chỉ áp dụng cho lô QA 14 bài.

## Giữ đầu vào cố định khi sửa lỗi

1. Gọi AI tạo lô mới đúng một lần. Lưu lại mã dự án, tiêu đề, lời giảng và kết quả từng cảnh. Đo cả các bài thiếu hình. Lần sau dùng đúng lô đó để xác định lỗi cũ có tái diễn.
2. Chỉ dùng `--resume-missing` sau khi đổi bản dựng. Lệnh dựng lại theo danh sách tự tính từ những cảnh lỗi, cảnh còn thiếu và cặp lặp trong kết quả đã đo. Lệnh cập nhật các dự án QA đã tạo. Lời và tiêu đề phải khớp tuyệt đối. Phần HTML đã đạt ngoài danh sách phải không đổi.
3. Nếu chỉ sửa hiển thị, dùng thêm `--verify-only`. Lúc này thiếu cảnh hay âm thanh sẽ dừng bài đó. Không gọi AI viết, vẽ hay tạo giọng. Cả 14 bài được xuất qua API.
4. Khi đã qua kiểm tra hồi quy, dùng một lô độc lập để đánh giá khả năng sinh mới. Không dùng kết quả trên đầu vào được giữ cố định làm tỷ lệ thành công khi sinh từ đầu.

## Kiểm tra hình, giọng và tua lại trước khi tạo bài

Dùng bản sao dự án QA trước khi sửa trong `exports/lecture25-check/inputs`. Các tệp 02, 04, 05, 07, 08, 09, 12 và 14 chứa đối tượng dự án, gồm cả H5 đã lưu để so với hình dựng lại. Bước này chỉ dùng Chrome cục bộ. Nếu đầu vào thay đổi, không dùng lại kết quả cũ. Cờ `--visuals` ở bước tạo mới kiểm tra kết quả và mã nguồn khớp với bản dựng. Mở các ảnh và đọc nội dung trước khi khởi động lô có gọi AI.

```sh
set -e
qa=$(mktemp -d exports/replay-XXXXXX)
node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild scripts/audit/replay-lecture-visuals.mts --platform=node --bundle --packages=external --format=esm --outfile="$qa/replay.mjs"
node "$qa/replay.mjs" exports/lecture43-combined/inputs "$qa/chains" --chains
node "$qa/replay.mjs" exports/lecture25-check/inputs "$qa/base"
node "$qa/replay.mjs" exports/lecture26-check/inputs "$qa/additional" --additional
node "$qa/replay.mjs" exports/lecture27-check/inputs "$qa/program" --program
node "$qa/replay.mjs" exports/lecture28-check/inputs "$qa" --bound
node "$qa/replay.mjs" exports/lecture28/inputs "$qa/blocked" --blocked
node "$qa/replay.mjs" exports/lecture32/inputs "$qa/recent" --recent
node "$qa/replay.mjs" exports/lecture33/inputs "$qa/cohort" --cohort
node "$qa/replay.mjs" exports/lecture33/inputs "$qa/proofs" --proofs
node "$qa/replay.mjs" exports/lecture35/inputs "$qa/heldout" --heldout
node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild scripts/audit/check-lecture-annotations.mts --platform=node --bundle --packages=external --format=esm --outfile="$qa/annotations.mjs"
node "$qa/annotations.mjs" exports/lecture35/inputs "$qa"
node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild scripts/audit/replay-lecture-openings.mts --platform=node --bundle --packages=external --format=esm --outfile="$qa/early.mjs"
node "$qa/early.mjs" "$qa/openings"
node --import tsx scripts/audit/replay-lecture-player.mts "$qa" exports/lecture28-check/inputs/11.json exports/lecture27-final/11.json
node --import tsx scripts/audit/lecture-quality-gate.mts "$qa/language.html" > "$qa/offline.json"
```

Nhóm `chains` kiểm 16 cảnh thiếu H5 bằng trình dựng thật với dịch vụ mô hình bị ngắt. Bộ kiểm đối chiếu danh sách cảnh cố định, giá trị trên hình, hai tỷ lệ, các ảnh đã ghi, kích thước, trạng thái sau khi tua và mã nguồn. Nhóm này và 9 nhóm cũ phải có cùng mã nguồn với bản chạy trên 3100. Nhóm `proofs` kiểm thêm 20 trường hợp dựng theo dữ kiện, gồm cả so sánh tỷ lệ và khoảng cách giữa các mốc năm. Tách kiểm tra 27 trường hợp mở cảnh từ `exports/lecture34-check/combined` theo đúng tỷ lệ từng gặp lỗi ở tiến độ 15% và 95%. Cần có `summary.json` và `snapshots` gốc. Nhóm `heldout` dùng 14 bản sao từ lần sinh mới 35, gồm 14 hình bị từ chối và ba mẫu chữ giữ chỗ. Dùng lại ảnh và báo cáo từ lần 35 sẽ bị chặn khi mã nguồn đã đổi. Chứng cứ riêng cho bản dựng tiếp theo ở `exports/lecture36-check`.

Nhóm cohort kiểm 16 cảnh thiếu H5, hình minh họa, mẫu chữ và câu hỏi từ lô thử kế tiếp. Nhóm recent kiểm 8 cảnh thiếu và 6 cảnh liên quan đến cách biểu diễn, đơn vị và mức độ khẳng định. Nhóm blocked tự chọn cảnh thiếu, mẫu chữ giữ chỗ và cảnh lợi nhuận lặp cách trình bày của số dư đảm phí. Kiểm tra trước bằng cờ `--check-only` để tránh gọi mô hình khi đang xem bằng chứng. Bộ đầu vào gồm dự án và tệp tiếng cục bộ, cần giữ riêng khỏi mã nguồn.

Ví dụ chạy từ thư mục dự án với máy chủ production đang mở ở 127.0.0.1:3100, có Chrome và bộ đề thử. Mỗi lần chỉ chọn một lệnh tạo lô.

```sh
set -e
input=exports/lecture35-input
proof=exports/lecture-preflight.json
node --import tsx scripts/audit/verify-lecture-build.mts exports/lecture23-release > "$proof"
out=exports/qa-new
node scripts/audit/generate-lecture-cohort.mjs "$input" "$out" --preflight="$proof" --replays="${qa:?}" --visuals="$qa/base/visuals.json" --check-only
node scripts/audit/generate-lecture-cohort.mjs "$input" "$out" --preflight="$proof" --replays="${qa:?}" --visuals="$qa/base/visuals.json"
# Bản kế tiếp, sửa lỗi còn thiếu
# node scripts/audit/generate-lecture-cohort.mjs "$input" exports/qa-repaired --resume-missing="$out" --preflight="$proof"
# Bản kế tiếp, chỉ kiểm tra hiển thị và xuất lại
# node scripts/audit/generate-lecture-cohort.mjs "$input" exports/qa-render --resume-missing=exports/qa-repaired --verify-only --preflight="$proof"
```

### Đánh giá lại cùng một lô sau khi sửa trình dựng

Lưu bản chụp dữ liệu của mỗi dự án thử bằng API đọc vào `inputs/01.json` đến `inputs/14.json` trong thư mục của lô gốc. Giữ nguyên `id` và toàn bộ `beats`. Bỏ mã truy cập tạm thời ở cuối đường dẫn âm thanh nội bộ trước khi lưu. Kiểm tra tiếp tục so khớp đường dẫn tệp tiếng, lời, HTML và mọi trường khác. Giữ bản chụp ở máy cục bộ.

Dùng `--resume-missing` trên các dự án QA vừa tạo khi còn thiếu hình. Tuỳ chọn `--recheck-placeholders` còn tìm các mẫu chữ “Aa” bằng dấu hiệu trong HTML. Chỉ dùng lựa chọn này với lô bài yêu cầu nội dung mẫu cụ thể. Lệnh kiểm phiên bản, toàn bộ các nhóm hồi quy và đối chiếu các cảnh gốc với bản sao trong thư mục `inputs` trước khi dựng. Các cảnh ngoài phạm vi phải giữ nguyên HTML. So sánh riêng mã dự án, lời, mã kịch bản và mã bản dựng ở 2 lần đo. Đây là kiểm tra khả năng tiếp tục dựng, không được báo là một lần viết kịch bản mới.

```sh
# Thay thư mục đích bằng thư mục mới khi tái hiện trên một bản sao độc lập
node scripts/audit/generate-lecture-cohort.mjs "$input" exports/qa-resumed --preflight="$proof" --replays="${qa:?}" --visuals="$qa/base/visuals.json" --resume-missing=exports/lecture35 --recheck-placeholders --check-only
```

## Đo trực tiếp và đối chiếu bản xuất

Đặt `out` trỏ vào thư mục cần kiểm, `baseline` trỏ vào lô gốc và `trace` trỏ vào nhật ký máy chủ của các lần chạy liên quan có bật `LECTURE_MODEL_TRACE=1`. Biên dịch script đo với esbuild để tránh tsx chèn hàm trợ giúp vào mã chạy trong trình duyệt.

```sh
node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild scripts/audit/measure-lecture-cohort.mts --platform=node --bundle --format=esm --packages=external --outfile="$out/check.mjs"
node "$out/check.mjs" "$out"
for file in "$out"/??.html; do
  node --import tsx scripts/audit/lecture-quality-gate.mts "$file" > "${file%.html}-offline.json" || echo "Cần xem lại $file"
done
node --import tsx scripts/audit/lecture-structure.mts "$out"
node scripts/audit/check-lecture-audio.mjs "$out" > "$out/audio.json"
node scripts/audit/check-lecture-regression.mjs "$baseline" "$out" > "$out/regression.json"
node scripts/audit/report-lecture-cohort.mjs "$input" "$out" "$trace"
```

Mã thoát khác 0 ở bước hồi quy nghĩa là chưa đủ bằng chứng hoặc có lỗi. Xem `regression.json` kể cả khi báo cáo hiển thị 0 cặp lặp. Bộ đo so từng cặp **trong một bài**, không đo độ giống giữa các ngành. Đối chiếu mã và hình riêng vì cùng mã khung có thể tạo đồ thị, bảng hay hình chiếu khác nhau. Kiểm tra bằng mắt các tờ ảnh, số liệu, giả thiết, lời đọc và khả năng dùng khi giảng dạy. Các ngưỡng kích thước chỉ gợi ý. Kết quả kỹ thuật không xác nhận nội dung học thuật.

## Khi bộ kiểm chứng chuyên môn thay đổi

Chạy `node --import tsx scripts/audit/check-lecture-content.mts "$baseline" > "$baseline/content.json"` sau khi cả lô đã dừng. Mã thoát 1 nghĩa là có bài chưa đủ hoặc có mâu thuẫn. Xem căn cứ và lỗi trong tệp. Phép kiểm này chỉ đọc đề, tiêu đề và lời giảng đã lưu.

Khi dùng thêm `--recheck-content` với `--resume-missing`, bộ chạy đối chiếu mã băm của dữ liệu gốc. Bài bị chặn được tạo mới toàn bộ trong một dự án thử khác với đề cũ. Các bài còn lại tiếp tục dùng kịch bản gốc. Không dùng cờ này với `--verify-only`. Phép so sánh hồi quy vẫn đánh dấu dự án và kịch bản thay đổi. Lưu cả hai lô để phân biệt kết quả lần đầu với kết quả sau sửa.

## Kiểm tra 21 cảnh thiếu và một cảnh lệch lời của lô 45

Đặt thư mục kết quả mới dưới `exports`. Chạy từ thư mục gốc của Studio, trên máy có các bản sao QA. Lệnh sau đóng gói bộ kiểm tra Chrome, chạy các nhóm cũ và nhóm `alignment`, kiểm tra chú thích và trình phát ngoại tuyến. Lệnh chỉ đọc các bản sao, không gọi nhà cung cấp AI. Tên nhóm sau đường dẫn cho phép chạy riêng một nhóm để chẩn đoán.

```sh
qa=exports/lecture46-verified
node scripts/audit/run-lecture-regressions.mjs "$qa"
```

Nhóm `alignment` lấy danh sách cảnh thiếu từ `exports/lecture45-review/inputs`. Bộ kiểm tra đối chiếu thêm hình cảnh phủ kín và giữ trọn ảnh với hai mốc lời giảng, tua ngược rồi đếm lại các vùng còn nhìn thấy. Lịch sử hình của bài cùng ngành trong lô 44 được dùng để phát hiện hình lặp. Mọi nhóm bắt buộc phải thuộc cùng bản mã nguồn với ứng dụng chạy tại 3100.

Các phép kiểm chỉ đối chiếu các đặc điểm đã khai báo. Một ca qua kiểm tra hình học cục bộ vẫn cần được so với giọng thật và đánh giá nội dung khi sinh bài mới. Số cảnh lưu thành công sau khi gọi nhà cung cấp cần được báo riêng.

## Kiểm tra chuỗi thao tác và nhãn vật thể

Chạy `node scripts/audit/run-lecture-regressions.mjs exports/lecture47-verified` trên các bản sao QA. Nhóm `actions` đọc 25 cảnh thiếu H5 của lô 46, đối chiếu với các hình còn lại trong bài và nạp lịch sử lô 45 khi lập kế hoạch. Nhóm này dùng trình tạo của Studio với địa chỉ mô hình cục bộ không có dịch vụ lắng nghe. Mỗi ca phải dựng được bằng mã, qua kiểm tra Chrome và giữ đúng kết quả chuẩn. Bộ đo chụp ở 15%, 55%, 95%, sau đó tua về 55% cho cả 16:9 và 9:16.

Cảnh vừa đổi chục vừa trừ phải bảo toàn que, hiện phép trừ đơn vị trước hàng chục, hiện nhãn kết quả theo lời và khôi phục đúng khi tua ngược. Bộ đo đọc cả màu điểm ảnh trên từng que để phát hiện nét bị che dù phần tử SVG vẫn còn trong tài liệu. Lệnh tạo 14 bài kiểm tra đối chiếu mã băm bản dựng, đủ mã cảnh, ảnh, kích thước và kết quả tua trước khi ghi dự án đầu tiên. Dùng `--check-only` để kiểm tra điều kiện này mà chưa gọi mô hình.

## Kiểm tra những cảnh còn thiếu sau lượt sinh đầu

Giữ nguyên bản sao đầu vào trong `inputs` và kết quả lượt đầu. Lập tệp JSON gồm các mã cảnh còn trống và danh sách nhãn bắt buộc của từng cảnh theo đề bài. Chẳng hạn, với bài có hai lượt tương tác 20 và 30 trên 100 và 300 lượt hiển thị, nhãn kiểm chứng tỷ lệ gộp cần có `50 / 400 = 12,5%`. Trình chạy đối chiếu bộ mã với toàn bộ cảnh thiếu trước khi dựng, chỉ đọc đáp án để kiểm tra chữ thực sự hiển thị. Các nhãn kiểm chứng không đi vào lời giảng hoặc lệnh dựng hình.

Sau khi chạy hồi quy, dùng chương trình đã đóng gói của cùng bản dựng, ở đây minh họa với lô 47. Dùng thư mục kết quả mới khi chạy lại.

```sh
node exports/lecture47-release/replay-lecture-visuals.mjs \
  exports/lecture47-review/inputs exports/lecture47-release/current \
  --recovery exports/lecture47-review/expected.json exports/lecture46-review/inputs
```

Kết quả trong `visuals.json` chỉ chứng minh khả năng dựng cục bộ theo các tiêu chí đã đo. Bộ đo đối chiếu hình với cảnh khác trong bài, kiểm tra hai tỷ lệ, tua ngược, nhãn hiện tại và sự chồng lấn giữa lớp câu hỏi với đáp án. Việc gọi AI kiểm lại hình, lưu dự án và xuất bài phải có bằng chứng riêng. Khi chạy `--resume-missing`, chỉ dùng dự án thử của chính lượt sinh vừa chụp. Giữ riêng hai thư mục để tính được cả tỷ lệ thành công ban đầu.

### Kiểm tra nhãn và thời điểm sau lượt bổ sung

Lô 47 có ba ảnh chụp dữ liệu độc lập. Thư mục `lecture47-review` giữ kịch bản sinh mới và H5 ban đầu. Thư mục `lecture47-live` giữ kết quả sau lần bổ sung thứ nhất. Lượt sau chỉ được bổ sung H5 còn thiếu trên cùng dự án kiểm thử. Không suy tỷ lệ sinh mới từ số bài hoàn chỉnh sau khi thử lại.

Trên bản mã cần thử, chạy lại nhóm `actions` và `base` cùng với 21 cảnh lỗi của lượt sinh mới. Các lệnh sau dành cho bộ dữ liệu lịch sử 47 ở máy phát triển. Các bản chụp và đáp án độc lập phải có sẵn trong `exports`. Đối với một lô sinh mới, vẫn cần chạy đầy đủ các nhóm hồi quy bên trên.

```sh
qa=exports/lecture47-closure
node scripts/audit/run-lecture-regressions.mjs "$qa" actions base
node "$qa/replay-lecture-visuals.mjs" exports/lecture47-review/inputs "$qa/current" \
  --recovery exports/lecture47-review/expected.json exports/lecture46-review/inputs
node --import tsx scripts/audit/check-lecture-bindings.mts "$qa/current" > "$qa/bindings.json"
```

Kiểm tra cuối mở Chromium không có mạng và đối chiếu trạng thái trước, sau và khi tua về đầu. Bốn phép kiểm lần lượt phát hiện chú thích trùng tên thao tác đặt ngoài hàng, thiếu nhãn độ dài của đường trực tiếp hoặc đường gấp khúc, đại từ hiện trước động từ và đường gióng hoặc mũi tên sai ở mạch nối tiếp. Đây là phép thử trên dữ liệu cố định. Phải đối chiếu thêm H5 đã lưu và tệp xuất của từng lô.
