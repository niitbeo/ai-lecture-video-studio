# AI Lecture Video Studio — Hệ Thống Soạn Giảng Mô Phỏng Đa Lĩnh Vực (MIT)

Nền tảng soạn thảo, mô phỏng trực quan và xuất video bài giảng `1080p` (`16:9` & `9:16`) + gói bài giảng tương tác **HTML5 LMS offline** dành cho trường đại học đa lĩnh vực: **Kiến trúc, Nội thất, CNTT / Tin đại cương, Toán học 2D/3D, Vật lý & Kỹ thuật, Kinh tế, Xây dựng, Y khoa, Du lịch, Lịch sử & Ngoại ngữ**.

---

## 1. Tính năng cốt lõi & Kiến trúc hiện tại

- **Cơ sở dữ liệu PostgreSQL 16 (ACID) + Tách tệp ảnh đĩa (`data/assets/`):**
  - 5 bảng chuẩn hóa có khóa ngoại `ON DELETE CASCADE`: `projects`, `project_beats`, `project_assets`, `token_usage_ledger`, `studio_settings`.
  - Khóa cập nhật theo từng `projectId` (không chặn chéo người dùng), API tải gọn Trang chủ `GET /api/projects?summary=1` (giảm **69%** băng thông) kết hợp tải chi tiết lười `GET /api/projects?id=<id>` khi mở dựng.
- **Đồ họa Lai Tiết Kiệm Token (Hybrid Canva Split + Ảnh Thật 0-Token + H5 SVG/GSAP):**
  - 3 chế độ chọn ở Trang chủ: **`Tự động lai`** *(mặc định)* · **`Thuần H5`** · **`Ảnh thật + Canva`**.
  - Tìm ảnh thật song song 4 nguồn (**Pexels + Pixabay** tùy chọn key miễn phí + **Wikimedia Commons + Openverse CC**, nén `sharp <= 1024px`, cache đĩa, **0 token AI**) + lưới chọn 4 ảnh trực tiếp trong Studio Editor.
  - Bộ thư viện mô phỏng nhúng sẵn 100% offline: **GSAP**, **KaTeX + MathViz 2D/3D**, **Rough.js + SketchViz**, **TechIcons**, **FlowLayout**.
- **Giọng đọc 2 chế độ (Online & 100% Offline):**
  - **Microsoft Edge Neural** (`Nam Minh / Hoài Mỹ / English`, 96kbps + FFmpeg Broadcast EQ, 0đ).
  - **VieNeu-TTS Cục bộ (`local-tts/server.py`, ONNX v3 Turbo 48kHz):** 10+ giọng Bắc · Trung · Nam (Nam & Nữ), chạy hoàn toàn offline trên máy (~2.6–3.6× thời gian thực trên Apple M2, 0đ, không cần PyTorch).
- **Phụ đề Đa ngôn ngữ (5 chế độ):** `VI` · `EN` · `JA (日本語)` · `VI+EN` · `VI+JA` (có bộ tách nhịp câu CJK không dấu cách, dịch AI 1 chạm toàn bài ~9–10s, đồng bộ Canvas / MP4 / `.SRT` / HTML5 LMS).
- **Hàng đợi điều tiết tải Redis + BullMQ (`bullmq-runtime.ts`) & Giám sát (`/api/system/metrics`):**
  - Chạy hàng đợi bền vững **Redis + BullMQ** cho `studio-mp4-render` (`concurrency = MAX_CONCURRENT_MP4`, auto-retry 2×, lưu tiến độ `%` dùng chung trên Redis) và `studio-tts-synthesis` (`concurrency = MAX_CONCURRENT_TTS`, auto-retry 2×) — tự fallback về hàng đợi bộ nhớ nếu tắt Redis.
  - Có sẵn `DISABLE_EMBEDDED_WORKERS=1` để tách Worker MP4/TTS sang máy chủ thứ 2 khi mở rộng 400+ người.

---

## 2. Khởi chạy nhanh trên máy cá nhân / Local

### Yêu cầu môi trường
- Node.js `>= 20`, `pnpm >= 9`, `ffmpeg` + `ffprobe`, Google Chrome / Chromium
- PostgreSQL `>= 15` (tạo DB `ai_lecture_video_studio`)
- *(Tùy chọn cho giọng offline)* `espeak-ng` + `uv` (Python 3.12)

### Cài đặt & chạy
```bash
# 1. Tạo file .env.local kết nối PostgreSQL & cấu hình hàng đợi
cat << 'EOF' > .env.local
DATABASE_URL=postgresql://nguyenletruong@127.0.0.1:5432/ai_lecture_video_studio
PG_POOL_MAX=30
MAX_CONCURRENT_MP4=2
MAX_CONCURRENT_AI=10
MAX_CONCURRENT_TTS=6
EOF

# 2. Cài gói, kiểm thử & build production
pnpm install
pnpm typecheck && pnpm test && pnpm build

# 3. Chạy Web Studio tại http://localhost:3100
pnpm start

# 4. (Tùy chọn) Bật server giọng đọc offline VieNeu-TTS tại http://127.0.0.1:8018
pnpm tts:local
```

---

## 3. Cẩm Nang Kỹ Thuật Triển Khai Thực Tế Cho Trường Đại Học (400 Giảng Viên)

Phần này tổng hợp từ **số liệu đo tải thực tế 10 người dùng đồng thời** trên `Apple M2 (8 cores, 16GB RAM, PostgreSQL 16.15)` và ngoại suy chuẩn kỹ thuật cho **400 giảng viên soạn bài thường xuyên**.

### 3.1. Mô hình tải thực tế cho 400 giảng viên
Với **400 tài khoản giảng viên**, lưu lượng phân bổ theo giờ cao điểm (đầu tuần / trước lịch lên lớp):
- **Online đồng thời giờ cao điểm (CCU, ~15–20%):** **60–80 người**.
- **Đang bấm tạo bài / dịch EN–JA / lồng tiếng đồng thời:** **10–20 người**.
- **Đang bấm xuất MP4 1080p đồng thời:** **4–8 người**.
- **Sản lượng trung bình:** `4–6 bài / giảng viên / tháng` ≈ **1.600 – 2.400 bài giảng / tháng** (~24.000 bài/năm).

#### Số liệu chuẩn đã đo thực tế (10 người đồng thời trên máy test)
| Tác vụ (10 người đồng thời) | Độ trễ P50 / Tổng thời gian | Băng thông / RAM | Ghi chú |
|---|---:|---|---|
| Tải Trang chủ (`?summary=1`, 10 bài) | **83ms** (160ms tổng) | **11.48 MB** (1.15 MB/người) | Giảm **69%** so với API đầy đủ (3.8 MB) |
| Ghi `PATCH` song song 10 bài trên Postgres | **11ms** (Max 15ms) | 0 lỗi khóa | Khóa theo từng `projectId`, pool 30 |
| Gọi AI đồng thời × 10 người | **12.2s** (13.2s tổng) | Node RSS **432 MB** | Qua `aiQueue(10)` |
| Dịch phụ đề EN / JA (1 bài 6–10 cảnh) | **9.5s (EN) · 10.3s (JA)** | ~1–2 KB JSON | Chỉ tốn **1 lệnh API / cả bài** |
| Edge Neural TTS × 10 câu mới | **1.13s** (2.00s tổng) | 68.4s audio | Qua `ttsQueue(6)`, cần cẩn thận IP 429 |
| VieNeu-TTS Offline × 10 câu mới (1 worker CPU) | **12.1s** (24.0s tổng) | 61.2s audio (48kHz) | ~2.6–3.3× realtime / 1 worker CPU |
| Xuất MP4 1080p × 4 người (`mp4Queue=2`) | **16.2s** (30.5s cả 4 người) | **+750–850 MB RAM / luồng** | Giới hạn luồng chặn tuyệt đối OOM |
| Xuất bài giảng HTML5 LMS offline | **3–40ms** | ~1.5–2.5 MB / file | **0 CPU render** — nên khuyến khích dùng cho Moodle/Canvas |

---

### 3.2. Cấu hình phần cứng Server & Bài toán Card màn hình (GPU)

#### Có cần Card màn hình (GPU) không?
| Trường hợp sử dụng | Có cần GPU? | Lý do kỹ thuật |
|---|---|---|
| **Chỉ dùng API AI đám mây** (Gemini / OpenAI / OpenRouter) + **giọng Edge / FPT.AI** | **Không cần GPU** | Toàn bộ suy luận AI chạy trên Cloud; server trường chỉ cần **nhiều nhân CPU + RAM** cho FFmpeg + Chromium xuất MP4. |
| **Chạy giọng offline VieNeu-TTS cho 400 giảng viên** + **xuất MP4 1080p tốc độ cao** | **Rất nên có 1 GPU tầm trung** *(RTX 4060 Ti 16GB hoặc NVIDIA L4 24GB)* | ① Tăng tốc nén video **FFmpeg NVENC (`h264_nvenc`)** nhanh gấp **3–4×**, giảm ~70% tải CPU. ② Chạy cụm **VieNeu-TTS** siêu nhanh (~0.3–0.5s/câu) không tranh CPU với Web/Chromium. |
| **Yêu cầu AI 100% nội bộ (không gửi bài giảng/đề thi ra Internet)** | **Bắt buộc GPU VRAM >= 24–48 GB** *(RTX 4090 / A10G / L40S)* | Để chạy `Qwen2.5-VL-7B/14B` + `DeepSeek-R1` cục bộ qua vLLM/Ollama cho 10–15 người đồng thời. |

#### 2 Phương án cấu hình Server khuyên dùng cho 400 giảng viên

##### Phương án A — 1 Máy chủ vật lý All-in-One (Đơn giản, dễ vận hành cho Phòng IT trường)
- **CPU:** `24–32 vCPU / cores` (AMD EPYC hoặc Intel Xeon Gold, xung cao để chạy Playwright Chromium + FFmpeg mượt)
- **RAM:** **64 GB ECC** *(Web + Postgres ~10 GB, 4–6 luồng MP4 ~5 GB, 6 worker VieNeu-TTS ~10 GB, OS/Buffer cache ~39 GB)*
- **GPU (Khuyên gắn thêm):** **1× NVIDIA RTX 4060 Ti 16GB** *(hoặc NVIDIA L4 24GB cho server rack 1U/2U)*
- **Ổ cứng:** **2× 1 TB NVMe Enterprise (RAID-1)** — tách dữ liệu Postgres + `data/assets/` + `data/tts-cache/` + bản backup hàng đêm
- **Cấu hình `.env.local`:** `PG_POOL_MAX=40`, `MAX_CONCURRENT_MP4=4`, `MAX_CONCURRENT_AI=20`, `MAX_CONCURRENT_TTS=12`

##### Phương án B — Kiến trúc tách 2 Server (Chuẩn Production, chịu tải tốt nhất khi mở rộng 400 → 1.000 người)
| Vai trò | Cấu hình đề xuất | Dịch vụ chạy bên trong |
|---|---|---|
| **Server 1: Web + DB + Load Balancer** | `8–16 vCPU` · **32 GB RAM** · `1 TB NVMe RAID-1` | **Nginx** (TLS/SSL + Gzip/Brotli + Reverse Proxy) · **Next.js App** (PM2 cluster 2–4 instances) · **PostgreSQL 16 + PgBouncer** · **Redis** (hàng đợi BullMQ) |
| **Server 2: Render MP4 + Local TTS Worker** | `16–32 vCPU` · **32–64 GB RAM** · `500 GB NVMe` · **1× GPU RTX 4060 Ti 16GB / L4 24GB** | **MP4 Render Workers** (`MAX_CONCURRENT_MP4=6..8`, Chromium + FFmpeg) · **Cụm 4–6 worker VieNeu-TTS** sau Nginx load balancer |

---

### 3.3. Đường truyền mạng, Băng thông & Cân bằng tải (Nginx)

#### Tính toán băng thông & đường truyền thực tế
- **Mạng LAN nội bộ trường (giảng viên ngồi tại trường / kết nối giữa Server 1 & 2):** **1 Gbps** (khuyến nghị **10 Gbps** link giữa App Server và Storage/Worker nếu chia tách).
- **Đường truyền Internet ra ngoài (Leased Line / FTTH doanh nghiệp):**
  - **Tối thiểu:** **300 Mbps đối xứng (Upload = Download)**.
  - **Khuyên dùng ổn định cho 400 người:** **500 Mbps – 1 Gbps đối xứng** (đủ sức đồng thời: 20 người tải MP4 `15–35 MB` + 20 người tải HTML5 LMS `1.7 MB` + 80 người duyệt Kho Video + gọi API AI/Pexels/Wikimedia mà không nghẽn đường truyền).
  - **Lưu ý quan trọng:** Ưu tiên giảng viên xuất **HTML5 LMS (`1.7 MB/bài`)** để nhúng lên Moodle/Canvas — giảm **90% băng thông** và **95% tải CPU server** so với xuất MP4 `25 MB`!

#### Cấu hình Nginx mẫu (Chống cắt timeout, nén Brotli/Gzip, Cân bằng tải TTS)
```nginx
# Cân bằng tải cụm 4 worker VieNeu-TTS cục bộ (cổng 8018..8021)
upstream vieneu_tts_pool {
    least_conn;
    server 127.0.0.1:8018 max_fails=2 fail_timeout=15s;
    server 127.0.0.1:8019 max_fails=2 fail_timeout=15s;
    server 127.0.0.1:8020 max_fails=2 fail_timeout=15s;
    server 127.0.0.1:8021 max_fails=2 fail_timeout=15s;
}

server {
    listen 443 ssl http2;
    server_name studio.truongdaihoc.edu.vn;

    # Cho phép tải slide PPTX/PDF dung lượng lớn
    client_max_body_size 100M;

    # Bắt buộc bật nén để giảm 65-75% băng thông JSON & HTML5 LMS
    gzip on;
    gzip_types application/json text/html text/css application/javascript image/svg+xml;
    gzip_min_length 1024;

    # Quan trọng: Tác vụ vẽ H5 / xuất MP4 có thể chạy 60-240s -> KHÔNG để timeout mặc định 60s!
    proxy_connect_timeout 30s;
    proxy_send_timeout    300s;
    proxy_read_timeout    300s;

    location / {
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Phục vụ trực tiếp MP3 cache & ảnh tĩnh với cache trình duyệt 30 ngày (giảm tải Node)
    location /api/tts/ {
        proxy_pass http://127.0.0.1:3100;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```

---

### 3.4. Quy hoạch API AI, Dịch Thuật (EN / JA) & Chi Phí Hàng Tháng

- **Lưu lượng đỉnh giờ cao điểm (15–20 giảng viên tạo bài + dịch đồng thời):**
  - Tạo kịch bản: `~15–20 RPM`
  - Vẽ H5 song song *(đã cắt 35–50% nhờ Canva Split 0-token)*: `~50–80 RPM`
  - Dịch phụ đề **Tiếng Anh (EN) / Tiếng Nhật (JA)**: chỉ **1 request JSON cho cả bài** (`~9–10s`, `~10–15 RPM` giờ cao điểm)
  - **Tổng yêu cầu API đỉnh:** **~80–120 RPM** và **~450K–650K TPM**.
- **Gói API bắt buộc:** Dùng **Gemini 2.5 Flash Paid Tier 1/2** (`1,000–2,000 RPM`), **Google Vertex AI**, hoặc **OpenRouter** (có fallback tự động nhiều nhà cung cấp). **Tuyệt đối không dùng Free Tier (15 RPM)** cho 400 người vì sẽ gặp lỗi `HTTP 429` ngay khi có 3–4 người tạo cùng lúc.
- **Chi phí AI ước tính cho toàn trường 400 giảng viên** *(~2.000 bài/tháng, chế độ `Tự động lai` Canva + Ảnh thật 0-token + nén PDF/PPTX cục bộ BM25)*:
  - Trung bình **~350 – 700 VNĐ / bài giảng** (kèm thêm dịch EN/JA chỉ tăng ~30–60 VNĐ/bài).
  - **Tổng ngân sách AI cả trường:** **~700.000 – 1.400.000 VNĐ / tháng** (~2.000–3.500 VNĐ / giảng viên / tháng).
- **Kho ảnh thật 0-token:** Đăng ký thêm 1 key miễn phí **Pexels (`20,000 req/tháng`)** + **Pixabay (`100 req/phút`)** nhập vào *Cài đặt AI* để tìm song song cùng Wikimedia + Openverse (có cache đĩa chung cho toàn trường nên ảnh trùng từ khóa chỉ tải 1 lần).

---

### 3.5. Quy hoạch Giọng Đọc TTS Cho 400 Giảng Viên

| Phương án TTS | Thông lượng & Độ ổn định cho 400 người | Khuyến nghị triển khai |
|---|---|---|
| **Cụm Local VieNeu-TTS (Khuyên dùng số 1 cho trường học)** | **4–6 worker** chạy song song trên cổng `8018..8023` sau Nginx `least_conn` → đạt **150–300 câu/phút (~15–30 bài/phút)**, **100% offline, 0đ, không bao giờ bị khóa IP**. | Đặt `ttsBaseUrl = http://127.0.0.1:8080` (cổng Nginx pool), `MAX_CONCURRENT_TTS=12`. |
| **Microsoft Edge Neural (0đ)** | Nhanh khi <= 20–30 người, **nhưng có rủi ro HTTP 429** nếu 400 người cùng gọi qua 1 IP tĩnh của trường. | Dùng làm **phương án dự phòng tự động** (code đã có sẵn fallback khi local TTS tắt). |
| **FPT.AI / ElevenLabs (Thương mại SLA)** | Cam kết tốc độ & bản quyền chính thức theo hợp đồng doanh nghiệp. | Bật khi trường có ngân sách thuê giọng độc quyền. |

---

### 3.6. Lưu trữ PostgreSQL, Sao lưu & 5 Hạng mục cần làm trước Go-Live 400 người

- **Ước tính tăng trưởng ổ cứng (1 năm · 24.000 bài giảng):**
  - PostgreSQL (`projects + project_beats + ledger`): **~2.5 – 4 GB / năm** (đã tách ảnh ra đĩa).
  - Ảnh `data/assets/` + Âm thanh `data/tts-cache/` (đã chống trùng theo SHA-1/SHA-256): **~30 – 60 GB / năm**.
  - **Sao lưu tự động hàng đêm (Cron Linux):**
    ```bash
    # 02:00 mỗi đêm sao lưu PostgreSQL + đồng bộ ảnh/audio sang ổ NAS/S3
    0 2 * * * pg_dump -Fc ai_lecture_video_studio > /backups/pg_studio_$(date +\%F).dump
    30 2 * * * rsync -a /srv/ai-lecture-video-studio/data/assets/ /backups/assets/
    ```
- **Giám sát sức khỏe thời gian thực:** Gọi `GET /api/system/metrics` (tích hợp Uptime Kuma / Prometheus / Grafana) để theo dõi `memory.rssMb`, `postgres.waitingCount`, và độ sâu hàng đợi `queues.mp4 / ai / tts`.
- **5 hạng mục phát triển tiếp theo trước khi mở chính thức cho 400 tài khoản:**
  1. **Đăng nhập & Phân quyền (`users`, `owner_id`, `faculty_id` — SSO/LDAP/Google Workspace trường):** Tách riêng Kho Video của từng giảng viên & thư viện dùng chung theo Khoa.
  2. **Phân trang Kho Video (`?summary=1&page=1&limit=12&q=...`):** Giữ dung lượng tải Trang chủ luôn `< 300 KB` kể cả khi DB lên 10.000 bài.
  3. **Chuyển hàng đợi in-memory (`concurrency-queue.ts`) sang `Redis + BullMQ`:** Tách Worker MP4 sang Server 2 và giữ nguyên trạng thái job khi restart server.
  4. **Chạy cụm 4–6 process `local-tts/server.py`** (systemd/supervisor) phía sau Nginx `upstream vieneu_tts_pool`.
  5. **Đặt hạn mức (Quota) theo Giảng viên / Khoa** dựa trên bảng `token_usage_ledger` có sẵn trong PostgreSQL.
