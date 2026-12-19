/** Stable for retries, varied across lessons even without a series history. */
export function openingDirection(topic: string) {
  const choices = [
    'Đặt một câu hỏi dự đoán từ dữ kiện. Hình mở ở thời điểm chưa có đáp án.',
    'Bắt đầu bằng thao tác đầu tiên trên đối tượng thật của bài. Cho thấy điều còn phải tìm.',
    'Nêu một chi tiết dễ bỏ sót của đề. Phóng gần đúng chi tiết đó rồi mở ra toàn cảnh.',
    'Đưa ra hai khả năng để người học tự lựa chọn. Tạm giữ lời giải đến phần phân tích.',
    'Bắt đầu từ một tình huống cụ thể có trong đề. Cho thấy trạng thái ban đầu thay vì bảng mục tiêu.',
    'Mời người học quan sát một thay đổi. Đặt câu hỏi vì sao thay đổi ấy xảy ra.',
  ];
  let seed = 0;
  for (const c of topic.normalize('NFC')) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0;
  return [
    'Nếu phù hợp đề và nguồn, cách vào bài ưu tiên là ' + choices[seed % choices.length],
    'Không dùng câu dẫn khuôn mẫu “Sau bài này”, “Trong bài học này”, “Hôm nay chúng ta”. Tôn trọng lời mở được yêu cầu nguyên văn.',
    'Đổi thao tác trình bày theo tiến trình. Mỗi visualConcept ghi rõ vật thể, trạng thái thay đổi và cách quan sát khác cảnh trước. Không lặp khung thẻ chữ, kể cả khi đổi màu. Giữ mô hình xuyên cảnh nếu đang theo dõi cùng quá trình.',
  ].join('\n');
}

export function openingIssue(prompt: string, first?: string) {
  if (!first || /nguyên văn|mở (?:bài|đầu) bằng|sau bài này|trong bài học này|hôm nay chúng ta/i.test(prompt)) return [];
  return /^(?:sau (?:khi học xong )?bài (?:học )?này|trong bài học này|hôm nay chúng ta)(?=[\s,.!])/iu.test(first.trim())
    ? ['Câu đầu bị lặp khuôn bài giảng. Mở trực tiếp bằng câu hỏi hoặc thao tác trên dữ kiện của đề.'] : [];
}

/** A geometry retry must change the cause of failure, not the learning task. */
export function layoutDirection(durationMs: number, feedback: string[], attempt: number) {
  const text = feedback.join('\n');
  const budget = Math.max(32, Math.min(140, Math.floor((durationMs || 10000) / 1000 * 10)));
  const rules = [
    'Dùng hình theo môn học. Các thành phần chuyển động theo lời, không dựng poster tĩnh hoặc danh sách thay hình.',
    'Đặt tiêu đề, vùng diễn họa và chú thích thành các hàng riêng. Để vùng phụ đề trống. Không lặp tiêu đề trong biểu đồ.',
    'Dùng @media (orientation: portrait) để đổi hàng thành cột. Không thu cả hình ngang vào giữa khung dọc. Tách nhãn dài khỏi SVG, dùng HTML xuống dòng.',
    'Ưu tiên nhãn trục trong dải riêng, có khoảng cách với số cuối trục. Chừa hành lang riêng cho đường nối. Không vẽ mũi tên trang trí xuyên chữ.',
  ];
  if (attempt >= 2 || /DENSITY|READING|nhồi|ký tự|đọc kịp/i.test(text)) {
    rules.push('Ngân sách khoảng '+budget+' ký tự hiển thị kể cả tiêu đề. Bỏ nhãn trang trí, số trang, badge, chú thích lặp lời giảng. Giữ đủ dữ kiện, mã và công thức. Chia thao tác theo thời gian nếu cần.');
  }
  if (/COLLISION|OVERFLOW|CLIP|che khuất|đè lên/i.test(text)) {
    rules.push('Tách nhãn ra khỏi tọa độ tuyệt đối. Cho nhãn vào CSS grid với gap, minmax(0,1fr), đặt chú giải cạnh hình. Đúng tỷ lệ hai trục và đơn vị. Chỉ nối các điểm thật sự liên quan.');
  }
  if (/PORTRAIT|9:16/i.test(text)) {
    rules.push('Tạo bố cục dọc riêng với chiều rộng hình vừa màn hình. Nếu vẽ mạng, đổi trục luồng sang trên xuống. Không nhân đôi các đoạn chữ ẩn.');
  }
  if (/STAGE_CLIP|PORTRAIT_READABILITY/.test(text)) {
    rules.push('Bỏ mọi kích thước và transform tự đặt trên body, .h5-stage và .h5-body. Studio cấp sẵn khung dọc 540×960. Dành tối đa 640px cao cho mô hình ở hướng dọc. Xếp lại chính các vật thể bằng grid với min-width:0, min-height:0. Dùng một hình thay đổi trạng thái tại chỗ, tránh xếp chồng nhiều bản sao của hình.');
  }
  if (attempt >= 3 || /lặp|trùng bố cục/i.test(text)) {
    rules.push('Dựng lại từ dữ kiện bằng cách thể hiện khác, giữ mô hình và thư viện bắt buộc. Chỉ một hình chủ đạo có các trạng thái nối tiếp. Dùng nhãn ngắn cạnh đối tượng thay khối văn xuôi. Giữ nguyên tương tác được yêu cầu và window.__seek.');
  }
  if (attempt >= 5) {
    rules.push('Chỉ giữ nội dung cốt lõi. Dùng công cụ chuyên môn đã chọn. Nếu không bị ràng buộc công cụ, chọn phần tử HTML có kích thước tự nhiên cho các vật thể và nhãn. Chỉ dùng SVG cho đường, trục, hình học thực sự cần thiết. Không dùng khung chữ, đường dóng hay đường bao trang trí trong SVG. Dùng flex-wrap hoặc grid theo chiều khung, chuyển màu và vị trí để mô tả từng bước. Giữ đúng số lượng, thang đo, nhãn và dữ kiện của đề.');
  }
  if (/STUCK_INVISIBLE/.test(text)) rules.push('Hiển thị phần tử ở trạng thái ban đầu với độ mờ từ 0.5. Hoàn thành pha xuất hiện trước 70% thời gian. Dùng màu để làm nổi bật thay vì ẩn hẳn.');
  return rules.join('\n');
}
