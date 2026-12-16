/** A Python topic alone never turns a concept slide into a lab. */
export function requiresPythonLab(
  beat: { title: string; narration: string; visualConcept?: string; animationAction?: string },
  project: { domain?: string; projectTitle?: string; customInstruction?: string },
): boolean {
  const lesson = [beat.title, beat.narration, beat.visualConcept, beat.animationAction].join(' ');
  const instruction = project.customInstruction ?? '';
  if (/chỉ (?:minh họa|mô phỏng)|không (?:cần )?chạy mã/i.test(instruction)) return false;
  const context = [lesson, project.domain, project.projectTitle, instruction].join(' ');
  if (!/\b(?:micro)?python(?:\s*3)?\b/i.test(context)) return false;
  return /(?:chạy thử|chạy mã|chạy (?:đoạn|chương trình|code|python|hàm)|thực thi|bấm\s*chạy|bài thực hành|thực hành tương tác)/i.test(lesson + ' ' + instruction);
}

export const PYTHON_LAB_DIRECTIVE = `CẢNH THỰC HÀNH PYTHON THẬT. Bố cục phải theo thao tác của bài và có khung mã đọc được ở cả 16:9 và 9:16. Studio tự nối bộ chạy Python offline với HTML sau, không tự viết JS tính kết quả hoặc tự cài runtime. Không dùng MotionKit/AlgoViz thay bộ chạy; có thể dùng chúng làm hình minh họa bên cạnh.
- Dùng một vùng <section data-python-lab>. Trong vùng này đặt <pre><code data-python-source>ĐOẠN PYTHON SẼ CHẠY</code></pre>, <button type="button" data-python-run>Chạy Python</button>, <button type="button" data-python-reset>Đặt lại</button> và <pre data-python-output data-learning-state aria-live="polite"></pre>. Mã có print(...) ghi kết quả và giữ đúng dữ kiện. Escape dấu <, >, & theo HTML trong code, xuống dòng thật và giữ thụt lề Python. Chỉ dùng cú pháp Python cơ bản, không input(), mạng hoặc gói ngoài.
- Nếu có tham số người học đổi, dùng <input type="range" data-python-arg="n" min="..." max="..." value="..."> hoặc input type="number". Giá trị được gán vào biến Python trước khi chạy; không gán cứng lại biến đó trong code. Có thể đặt <output data-python-value="n"></output> để hiện giá trị. Để một ca cụ thể chạy được ngay với giá trị mặc định. Không dùng bộ chọn quiz thay bài chạy mã.
- Để Studio quản lý nút, đầu ra và reset. __seek(p) không thay/làm ẩn đầu ra, mã hoặc điều khiển khi người học thao tác. Giữ phần mã và mô hình theo bố cục cột ở ngang (grid 2 cột, tổng chiều cao <= 410px trên 16:9), xếp theo chiều dọc trên điện thoại. BẮT BUỘC đặt max-height: 220px; overflow: auto; font-size: 11.5px; line-height: 1.38; margin: 0 cho thẻ <pre> chứa data-python-source và max-height: 115px; overflow: auto; font-size: 11.5px cho thẻ <pre data-python-output> để mã dài không bao giờ tràn chiều cao sân khấu hay đè lên khung kết quả! Chỉ đặt một khung mã và một đầu ra thật, không gọi AlgoViz.terminal, AlgoViz.codeStepper hoặc MotionKit.codeWalkthrough để vẽ thêm khung mã/terminal thứ hai. Dùng sơ đồ, biểu tượng hoặc chú thích ngắn cạnh vùng luyện tập nếu cần giải thích.`;

export function pythonLabContractIssues(html: string, required: boolean): string[] {
  const body = html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const region = /<(?:section|div|article)\b[^>]*\bdata-python-lab(?=[\s=>])[^>]*>/i;
  if (!required && !region.test(body)) return [];
  const fields: Array<[RegExp, string]> = [
    [region, 'vùng data-python-lab'],
    [/<pre\b[^>]*>\s*<code\b[^>]*\bdata-python-source(?=[\s=>])[^>]*>[\s\S]*?\S[\s\S]*?<\/code>/i, 'đoạn mã Python trong pre/code'],
    [/<button\b[^>]*\bdata-python-run(?=[\s=>])/i, 'nút Chạy Python'],
    [/<button\b[^>]*\bdata-python-reset(?=[\s=>])/i, 'nút Đặt lại'],
    [/<(?:pre|output|div)\b(?=[^>]*\bdata-python-output(?=[\s=>]))(?=[^>]*\bdata-learning-state(?=[\s=>]))[^>]*>/i, 'vùng kết quả Python'],
  ];
  const issues = fields.filter(([pattern]) => !pattern.test(body)).map(([, label]) => 'Cảnh chạy Python thiếu ' + label + '.');
  const scripts = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi), match => match[1]).join('\n');
  if (/\b(?:AlgoViz\s*\.\s*(?:terminal|codeStepper)|MotionKit\s*\.\s*codeWalkthrough)\s*\(/.test(scripts)) {
    issues.push('Cảnh thực hành chỉ dùng một khung mã và một đầu ra thật. Bỏ terminal hoặc khung mã minh họa thứ hai; phần bên cạnh dùng sơ đồ, biểu tượng hoặc chú thích ngắn đúng chủ đề.');
  }
  return issues;
}
