# AI Lecture Video Studio — Tài liệu Tích hợp API & Nhúng Website (v1)

Tài liệu này hướng dẫn các website bên thứ ba (LMS Moodle/Canvas, trang trường học, React/Next.js, Vue, WordPress, HTML thuần) cách **nhúng trực tiếp trình phát bài giảng** và **gọi Public REST API `/api/v1/*`**.

- **Trang tài liệu tương tác & Playground:** `http://localhost:3100/api-docs`
- **Đặc tả OpenAPI 3.1.0 (import Postman / Swagger):** `http://localhost:3100/api/v1/openapi.json`
- **JS Embed SDK (không phụ thuộc thư viện):** `http://localhost:3100/sdk/lecture-embed.js`

---

## 1. Nhúng bài giảng vào Website khác trong 30 giây

### Cách A — Dán thẻ `<iframe>` (HTML / Moodle / Canvas / React)
```html
<iframe
  src="http://localhost:3100/embed/proj_8867c8061d?ratio=16:9&sub=vi&controls=1"
  title="AI Lecture Video Player"
  style="width:100%;aspect-ratio:16/9;border:0;border-radius:14px;overflow:hidden;background:#070c18;"
  allow="autoplay; fullscreen; picture-in-picture"
  allowfullscreen
></iframe>
```

**Tham số Query hỗ trợ trên `/embed/[projectId]`:**
| Tham số | Giá trị | Ý nghĩa |
| :--- | :--- | :--- |
| `ratio` | `16:9` \| `9:16` | Tỷ lệ khung hình mặc định |
| `sub` | `vi` \| `en` \| `ja` \| `bilingual` \| `bilingual-ja` \| `off` | Chế độ phụ đề ban đầu |
| `controls` | `1` \| `0` | Hiện hoặc ẩn thanh điều khiển dưới |
| `brand` | `1` \| `0` | Hiện hoặc ẩn thanh tiêu đề + nút Mục lục |
| `startBeat` | `0`, `1`, `2`... | Mở ngay tại cảnh chỉ định |
| `apiKey` | `alv_live_...` | Chỉ cần khi quản trị viên tắt chế độ mở công khai theo link |

### Cách B — Dùng JS Embed SDK (Có theo dõi tiến độ LMS)
```html
<div id="lesson-player"></div>
<script src="http://localhost:3100/sdk/lecture-embed.js"></script>
<script>
  const player = window.ALVEmbed.mount('#lesson-player', {
    projectId: 'proj_8867c8061d',
    ratio: '16:9',
    sub: 'vi',
    onReady: (e) => console.log('Ready:', e.title, e.totalBeats),
    onBeatChange: (e) => console.log('Beat:', e.beatIndex + 1, e.title),
    onProgress: (e) => console.log('Progress:', e.percent + '%'),
    onEnded: () => console.log('Completed 100%!'),
  });

  // Điều khiển từ website cha:
  // player.play(); player.pause(); player.goToBeat(2); player.setSubtitle('bilingual');
</script>
```

### Cách C — Chuẩn oEmbed 1.0 (WordPress / Notion / CMS)
```bash
curl "http://localhost:3100/api/v1/oembed?url=http%3A%2F%2Flocalhost%3A3100%2Fembed%2Fproj_8867c8061d"
```

---

## 2. Xác thực & Giới hạn tốc độ cho `/api/v1/*`

Tạo API Key mới tại `/api-docs` → mục **3. API Keys & CORS**. Gửi key qua một trong hai header:
- `Authorization: Bearer alv_live_xxxxxxxxxxxxxxxx`
- `X-API-Key: alv_live_xxxxxxxxxxxxxxxx`

Mỗi key có thể phân quyền theo `scopes` (`read`, `embed`, `export`, `generate`), giới hạn domain gọi CORS (`allowedOrigins`) và giới hạn tốc độ (`rateLimitRpm`).

---

## 3. Danh sách Endpoints `/api/v1/*`

| Method | Endpoint | Scope | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/openapi.json` | Public | Đặc tả OpenAPI 3.1.0 |
| `GET` | `/api/v1/oembed?url=...` | Public | Metadata oEmbed 1.0 |
| `GET` | `/api/v1/projects` | `read` | Danh sách bài giảng (hỗ trợ `?q=&limit=&offset=`) |
| `GET` | `/api/v1/projects/{id}` | `read` | Chi tiết bài giảng & danh sách cảnh (`?includeHtml=1`) |
| `GET` | `/api/v1/projects/{id}/embed-code` | `read` | Sinh sẵn đoạn mã `<iframe>`, JS SDK và React JSX |
| `GET` | `/api/v1/projects/{id}/subtitles` | `read` | Xuất phụ đề `?format=vtt\|srt&lang=vi\|en\|ja\|bilingual` |
| `GET` | `/api/v1/projects/{id}/html` | `export` | Xuất gói HTML5 LMS standalone chạy offline 100% |
| `POST` | `/api/v1/projects/{id}/mp4` | `export` | Khởi tạo tác vụ xuất MP4 1080p bất đồng bộ (trả `jobId`) |
| `POST` | `/api/v1/lectures/generate` | `generate` | Tạo bài giảng hoàn chỉnh từ `prompt` (JSON) hoặc upload file (multipart) + Webhook |
| `GET` | `/api/v1/jobs/{jobId}` | `read` | Tra cứu tiến độ xử lý job (`pct`, `stageVi`, `embedUrl`) |
| `GET` | `/api/v1/jobs/{jobId}/download` | `export` | Tải file MP4 sau khi job `export_mp4` hoàn tất |

---

## 4. Ví dụ Tạo Bài giảng Tự động & Nhận Webhook

```bash
curl -X POST "http://localhost:3100/api/v1/lectures/generate" \
  -H "Authorization: Bearer alv_live_YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Giải thích trực quan cơ chế Attention trong Transformer",
    "domain": "Trí tuệ nhân tạo",
    "aspectRatio": "16:9",
    "depthPreset": "balanced",
    "autoH5": true,
    "autoTts": true,
    "webhookUrl": "https://your-lms.edu.vn/webhooks/lecture-ready",
    "webhookSecret": "whsec_your_secret"
  }'
```

Khi hoàn tất, Studio gửi `POST` tới `webhookUrl` với header `X-ALV-Event: lecture.generated` và chữ ký `X-ALV-Signature: sha256=<HMAC_SHA256(rawBody, webhookSecret)>`.
