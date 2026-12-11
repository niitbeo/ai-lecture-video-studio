import {
  formatSrtTime,
  splitVietnameseCaptions,
  type LectureVideoProject,
  type SubtitleLanguageMode,
} from '@/core/video-dsl';

export interface PublicApiEndpointDoc {
  id: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  tag: 'Projects' | 'Embed & Discovery' | 'Generation & Jobs' | 'Exports & Subtitles';
  scope: 'public' | 'read' | 'generate' | 'export' | 'embed';
  summaryVi: string;
  descriptionVi: string;
  queryParams?: Array<{
    name: string;
    type: string;
    required?: boolean;
    defaultVal?: string;
    descriptionVi: string;
  }>;
  pathParams?: Array<{
    name: string;
    type: string;
    descriptionVi: string;
  }>;
  requestBodyExample?: Record<string, unknown>;
  responseExample: Record<string, unknown>;
  responseContentType?: string;
}

export const PUBLIC_API_ENDPOINTS: PublicApiEndpointDoc[] = [
  {
    id: 'list-projects',
    method: 'GET',
    path: '/api/v1/projects',
    tag: 'Projects',
    scope: 'read',
    summaryVi: 'Lấy danh sách bài giảng trong kho',
    descriptionVi:
      'Trả về danh sách các bài giảng đã soạn kèm số cảnh, trạng thái âm thanh, thời lượng và đường dẫn nhúng iframe/HTML5 sẵn dùng.',
    queryParams: [
      { name: 'q', type: 'string', descriptionVi: 'Từ khóa tìm theo tiêu đề hoặc chủ đề bài giảng' },
      { name: 'limit', type: 'integer', defaultVal: '20', descriptionVi: 'Số lượng kết quả mỗi trang (tối đa 100)' },
      { name: 'offset', type: 'integer', defaultVal: '0', descriptionVi: 'Vị trí bắt đầu phân trang' },
    ],
    responseExample: {
      ok: true,
      data: {
        items: [
          {
            id: 'proj_8867c8061d',
            title: 'Unsloth: Tối Ưu Hóa Tinh Chỉnh LLM Siêu Tốc',
            domain: 'Trí tuệ nhân tạo',
            aspectRatio: '16:9',
            beatCount: 14,
            audioReadyCount: 14,
            durationMs: 199000,
            embedUrl: 'http://localhost:3100/embed/proj_8867c8061d',
            htmlExportUrl: 'http://localhost:3100/api/v1/projects/proj_8867c8061d/html',
            subtitlesUrl: 'http://localhost:3100/api/v1/projects/proj_8867c8061d/subtitles?format=vtt',
            updatedAt: '2026-12-06T11:00:00.000Z',
          },
        ],
        total: 1,
        limit: 20,
        offset: 0,
      },
      meta: { requestId: 'req_a1b2c3d4', timestamp: '2026-12-06T14:00:00.000Z' },
    },
  },
  {
    id: 'get-project',
    method: 'GET',
    path: '/api/v1/projects/{id}',
    tag: 'Projects',
    scope: 'read',
    summaryVi: 'Lấy chi tiết một bài giảng & danh sách cảnh',
    descriptionVi:
      'Trả về đầy đủ thông tin bài giảng, lời thoại Tiếng Việt / Tiếng Anh / Tiếng Nhật, thời lượng từng cảnh, đường dẫn audio MP3 và URL nhúng.',
    pathParams: [{ name: 'id', type: 'string', descriptionVi: 'Mã bài giảng (ví dụ: proj_8867c8061d)' }],
    queryParams: [
      {
        name: 'includeHtml',
        type: 'boolean',
        defaultVal: 'false',
        descriptionVi: 'Truyền 1 hoặc true nếu muốn nhận cả mã nguồn H5 HTML từng cảnh',
      },
    ],
    responseExample: {
      ok: true,
      data: {
        id: 'proj_8867c8061d',
        title: 'Unsloth: Tối Ưu Hóa Tinh Chỉnh LLM Siêu Tốc',
        aspectRatio: '16:9',
        voiceId: 'vi-VN-NamMinhNeural',
        durationMs: 199000,
        embedUrl: 'http://localhost:3100/embed/proj_8867c8061d',
        beats: [
          {
            index: 0,
            id: 'beat_1',
            title: 'Giới thiệu Unsloth',
            visualMode: 'h5-scene',
            durationMs: 11680,
            narration: 'Chào mừng bạn đến với bài giảng về Unsloth...',
            audioUrl: 'http://localhost:3100/api/tts/83048095e2ae77c6d8bd',
          },
        ],
      },
    },
  },
  {
    id: 'get-embed-code',
    method: 'GET',
    path: '/api/v1/projects/{id}/embed-code',
    tag: 'Embed & Discovery',
    scope: 'read',
    summaryVi: 'Lấy mã nhúng <iframe>, JS SDK & React cho website khác',
    descriptionVi:
      'Sinh sẵn đoạn mã HTML <iframe>, mã JS SDK và component React đã cấu hình đúng tỷ lệ khung hình, ngôn ngữ phụ đề và thanh điều khiển.',
    pathParams: [{ name: 'id', type: 'string', descriptionVi: 'Mã bài giảng cần nhúng' }],
    queryParams: [
      { name: 'ratio', type: 'string', defaultVal: '16:9', descriptionVi: 'Tỷ lệ khung hình: 16:9 | 9:16 | auto' },
      { name: 'sub', type: 'string', defaultVal: 'vi', descriptionVi: 'Phụ đề mặc định: vi | en | ja | bilingual | off' },
      { name: 'controls', type: 'string', defaultVal: '1', descriptionVi: '1 = hiện thanh điều khiển, 0 = tối giản' },
      { name: 'startBeat', type: 'integer', defaultVal: '0', descriptionVi: 'Chỉ số cảnh bắt đầu (tính từ 0)' },
    ],
    responseExample: {
      ok: true,
      data: {
        projectId: 'proj_8867c8061d',
        embedUrl: 'http://localhost:3100/embed/proj_8867c8061d?ratio=16:9&sub=vi&controls=1',
        iframeHtml:
          '<iframe src="http://localhost:3100/embed/proj_8867c8061d?ratio=16:9&sub=vi&controls=1" width="100%" style="aspect-ratio:16/9;border:0;border-radius:14px;" allow="autoplay; fullscreen" allowfullscreen></iframe>',
        sdkHtml:
          '<div data-alv-project="proj_8867c8061d" data-ratio="16:9" data-sub="vi"></div>\n<script src="http://localhost:3100/sdk/lecture-embed.js" async></script>',
      },
    },
  },
  {
    id: 'oembed',
    method: 'GET',
    path: '/api/v1/oembed',
    tag: 'Embed & Discovery',
    scope: 'public',
    summaryVi: 'Chuẩn oEmbed 1.0 (WordPress, Notion, Moodle, CMS)',
    descriptionVi:
      'Endpoint chuẩn oEmbed 1.0 không yêu cầu API Key cho bài giảng mở công khai theo link. Dán URL bài giảng vào WordPress/CMS sẽ tự dựng khung player.',
    queryParams: [
      {
        name: 'url',
        type: 'string',
        required: true,
        descriptionVi: 'URL trang nhúng, ví dụ http://localhost:3100/embed/proj_8867c8061d',
      },
      { name: 'maxwidth', type: 'integer', defaultVal: '960', descriptionVi: 'Chiều rộng tối đa (px)' },
      { name: 'maxheight', type: 'integer', defaultVal: '540', descriptionVi: 'Chiều cao tối đa (px)' },
    ],
    responseExample: {
      version: '1.0',
      type: 'rich',
      provider_name: 'AI Lecture Video Studio',
      provider_url: 'http://localhost:3100',
      title: 'Unsloth: Tối Ưu Hóa Tinh Chỉnh LLM Siêu Tốc',
      width: 960,
      height: 540,
      html: '<iframe src="http://localhost:3100/embed/proj_8867c8061d" width="960" height="540" frameborder="0" allow="autoplay; fullscreen" allowfullscreen></iframe>',
    },
  },
  {
    id: 'generate-lecture',
    method: 'POST',
    path: '/api/v1/lectures/generate',
    tag: 'Generation & Jobs',
    scope: 'generate',
    summaryVi: 'Tạo tự động 1 bài giảng hoàn chỉnh từ web ngoài (Async + Webhook)',
    descriptionVi:
      'Nhận prompt (JSON) hoặc upload file tài liệu PDF/PPTX/DOCX (multipart/form-data), tự chạy trọn pipeline Kịch bản → Vẽ H5 → Lồng tiếng Neural TTS ở nền, trả về jobId ngay lập tức và gọi webhookUrl khi hoàn tất.',
    requestBodyExample: {
      prompt: 'Giải thích trực quan cơ chế Attention trong Transformer cho sinh viên năm 2',
      domain: 'Khoa học máy tính',
      aspectRatio: '16:9',
      depthPreset: 'balanced',
      voiceId: 'vi-VN-NamMinhNeural',
      autoH5: true,
      autoTts: true,
      webhookUrl: 'https://lms.example.edu.vn/webhooks/lecture-ready',
      webhookSecret: 'whsec_my_secret_key',
    },
    responseExample: {
      ok: true,
      data: {
        jobId: 'job_8a7b6c5d4e',
        status: 'queued',
        pct: 5,
        stageVi: 'Đã tiếp nhận yêu cầu sinh bài giảng...',
        statusUrl: 'http://localhost:3100/api/v1/jobs/job_8a7b6c5d4e',
      },
    },
  },
  {
    id: 'get-job-status',
    method: 'GET',
    path: '/api/v1/jobs/{jobId}',
    tag: 'Generation & Jobs',
    scope: 'read',
    summaryVi: 'Tra cứu tiến độ xử lý tác vụ bất đồng bộ (Generate / Export MP4)',
    descriptionVi:
      'Polling mỗi 2-3 giây để theo dõi phần trăm tiến độ (pct), giai đoạn hiện tại (stageVi), và nhận projectId + embedUrl + downloadUrl khi status = "completed".',
    pathParams: [{ name: 'jobId', type: 'string', descriptionVi: 'Mã tác vụ trả về từ POST /lectures/generate hoặc /mp4' }],
    responseExample: {
      ok: true,
      data: {
        id: 'job_8a7b6c5d4e',
        type: 'generate_lecture',
        status: 'completed',
        pct: 100,
        stageVi: 'Hoàn tất bài giảng (12 cảnh · 12/12 âm thanh)',
        projectId: 'proj_99a1b2c3d4',
        embedUrl: 'http://localhost:3100/embed/proj_99a1b2c3d4',
        htmlExportUrl: 'http://localhost:3100/api/v1/projects/proj_99a1b2c3d4/html',
        webhookStatus: 'delivered (200)',
      },
    },
  },
  {
    id: 'export-html',
    method: 'GET',
    path: '/api/v1/projects/{id}/html',
    tag: 'Exports & Subtitles',
    scope: 'export',
    summaryVi: 'Tải / lấy gói bài giảng HTML5 LMS chạy offline 100%',
    descriptionVi:
      'Trả về 1 file HTML duy nhất chứa trọn bộ hoạt hình H5, âm thanh MP3 (Base64), bộ chuyển 16:9↔9:16 và phụ đề đa ngôn ngữ. Có thể lưu lên S3/LMS hoặc mở trực tiếp không cần server.',
    pathParams: [{ name: 'id', type: 'string', descriptionVi: 'Mã bài giảng cần xuất HTML5' }],
    queryParams: [
      {
        name: 'download',
        type: 'string',
        defaultVal: '0',
        descriptionVi: '1 = đính kèm Content-Disposition: attachment để tải file về máy',
      },
    ],
    responseContentType: 'text/html; charset=utf-8',
    responseExample: {
      note: 'Trả về trực tiếp mã HTML5 hoàn chỉnh (Content-Type: text/html; charset=utf-8)',
    },
  },
  {
    id: 'export-subtitles',
    method: 'GET',
    path: '/api/v1/projects/{id}/subtitles',
    tag: 'Exports & Subtitles',
    scope: 'read',
    summaryVi: 'Xuất phụ đề chuẩn WebVTT (.vtt) hoặc SRT (.srt)',
    descriptionVi:
      'Dùng trực tiếp cho thẻ <track kind="subtitles"> của trình phát HTML5 hoặc nhập vào YouTube / LMS.',
    pathParams: [{ name: 'id', type: 'string', descriptionVi: 'Mã bài giảng' }],
    queryParams: [
      { name: 'format', type: 'string', defaultVal: 'vtt', descriptionVi: 'Định dạng: vtt | srt' },
      { name: 'lang', type: 'string', defaultVal: 'vi', descriptionVi: 'Ngôn ngữ: vi | en | zh | ja | bilingual | bilingual-zh | bilingual-ja' },
    ],
    responseContentType: 'text/vtt; charset=utf-8',
    responseExample: {
      note: 'WEBVTT\\n\\n00:00:00.000 --> 00:00:04.200\\nChào mừng bạn đến với bài giảng...',
    },
  },
  {
    id: 'export-mp4',
    method: 'POST',
    path: '/api/v1/projects/{id}/mp4',
    tag: 'Exports & Subtitles',
    scope: 'export',
    summaryVi: 'Khởi tạo tác vụ kết xuất Video MP4 1080p',
    descriptionVi:
      'Đẩy tác vụ render Playwright + FFmpeg vào hàng đợi nền và trả về jobId. Khi job hoàn tất, tải tệp MP4 qua GET /api/v1/jobs/{jobId}/download.',
    pathParams: [{ name: 'id', type: 'string', descriptionVi: 'Mã bài giảng cần xuất MP4' }],
    requestBodyExample: {
      fps: 24,
      webhookUrl: 'https://lms.example.edu.vn/webhooks/mp4-ready',
    },
    responseExample: {
      ok: true,
      data: {
        jobId: 'job_mp4_1f2e3d4c',
        status: 'queued',
        pct: 5,
        stageVi: 'Đang chuẩn bị kết xuất MP4 1080p...',
        statusUrl: 'http://localhost:3100/api/v1/jobs/job_mp4_1f2e3d4c',
        downloadUrl: 'http://localhost:3100/api/v1/jobs/job_mp4_1f2e3d4c/download',
      },
    },
  },
];

export function formatVttTime(ms: number): string {
  return formatSrtTime(ms).replace(',', '.');
}

export function compileProjectSubtitles(
  project: LectureVideoProject,
  format: 'srt' | 'vtt' = 'vtt',
  lang: SubtitleLanguageMode = 'vi',
): string {
  const lines: string[] = [];
  if (format === 'vtt') {
    lines.push('WEBVTT', '');
  }
  let cursorMs = 0;
  let cueIndex = 1;
  const fmt = format === 'vtt' ? formatVttTime : formatSrtTime;

  for (const beat of project.beats) {
    const dur = Math.max(1000, beat.durationMs || 5000);
    const viChunks = splitVietnameseCaptions(beat.id, beat.narration || beat.title, cursorMs, dur);
    const enChunks = beat.narrationEn?.trim()
      ? splitVietnameseCaptions(beat.id, beat.narrationEn, cursorMs, dur)
      : [];
    const jaChunks = beat.narrationJa?.trim()
      ? splitVietnameseCaptions(beat.id, beat.narrationJa, cursorMs, dur)
      : [];
    const zhChunks = beat.narrationZh?.trim()
      ? splitVietnameseCaptions(beat.id, beat.narrationZh, cursorMs, dur)
      : [];

    const primaryChunks =
      lang === 'en' && enChunks.length > 0
        ? enChunks
        : lang === 'ja' && jaChunks.length > 0
          ? jaChunks
          : lang === 'zh' && zhChunks.length > 0
            ? zhChunks
            : viChunks;

    primaryChunks.forEach((chunk, idx) => {
      const start = chunk.startMs;
      const end = chunk.endMs;
      const textLines: string[] = [chunk.text];
      if (lang === 'bilingual' && enChunks[idx]?.text) {
        textLines.push(enChunks[idx].text);
      } else if (lang === 'bilingual-ja' && jaChunks[idx]?.text) {
        textLines.push(jaChunks[idx].text);
      } else if (lang === 'bilingual-zh' && zhChunks[idx]?.text) {
        textLines.push(zhChunks[idx].text);
      }

      if (format === 'srt') {
        lines.push(String(cueIndex));
      }
      lines.push(`${fmt(start)} --> ${fmt(end)}`);
      lines.push(...textLines);
      lines.push('');
      cueIndex += 1;
    });

    cursorMs += dur;
  }

  return lines.join('\n');
}

export function buildOpenApiSpec(baseUrl: string): Record<string, unknown> {
  const cleanBase = baseUrl.replace(/\/+$/, '') || 'http://localhost:3100';
  const paths: Record<string, Record<string, unknown>> = {};

  for (const ep of PUBLIC_API_ENDPOINTS) {
    const methodKey = ep.method.toLowerCase();
    if (!paths[ep.path]) paths[ep.path] = {};

    const parameters: Array<Record<string, unknown>> = [];
    for (const pp of ep.pathParams ?? []) {
      parameters.push({
        name: pp.name,
        in: 'path',
        required: true,
        description: pp.descriptionVi,
        schema: { type: pp.type === 'integer' ? 'integer' : 'string' },
      });
    }
    for (const qp of ep.queryParams ?? []) {
      parameters.push({
        name: qp.name,
        in: 'query',
        required: Boolean(qp.required),
        description: qp.descriptionVi,
        schema: {
          type: qp.type === 'integer' ? 'integer' : qp.type === 'boolean' ? 'boolean' : 'string',
          ...(qp.defaultVal !== undefined ? { default: qp.defaultVal } : {}),
        },
      });
    }

    const operation: Record<string, unknown> = {
      operationId: ep.id,
      tags: [ep.tag],
      summary: ep.summaryVi,
      description: ep.descriptionVi,
      ...(ep.scope !== 'public'
        ? { security: [{ BearerAuth: [] }, { ApiKeyHeader: [] }] }
        : { security: [] }),
      ...(parameters.length > 0 ? { parameters } : {}),
      responses: {
        '200': {
          description: 'Thành công',
          content: {
            [ep.responseContentType || 'application/json']: {
              example: ep.responseExample,
            },
          },
        },
        ...(ep.scope !== 'public'
          ? {
              '401': { description: 'Thiếu hoặc sai API Key' },
              '403': { description: 'Không đủ scope hoặc sai allowedOrigins' },
              '429': { description: 'Vượt giới hạn tốc độ (Rate Limit)' },
            }
          : {}),
      },
    };

    if (ep.requestBodyExample) {
      operation.requestBody = {
        required: true,
        content: {
          'application/json': {
            example: ep.requestBodyExample,
          },
        },
      };
    }

    paths[ep.path][methodKey] = operation;
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'AI Lecture Video Studio — Public Integration & Embed API',
      version: '1.0.0',
      description:
        'Public REST API v1 và bộ công cụ nhúng bài giảng tương tác H5/Video (iframe, JS SDK, postMessage, oEmbed, Webhook) dành cho LMS, website trường học và ứng dụng bên thứ ba.',
    },
    servers: [{ url: cleanBase, description: 'Active AI Lecture Video Studio Server' }],
    tags: [
      { name: 'Projects', description: 'Đọc danh sách và chi tiết bài giảng' },
      { name: 'Embed & Discovery', description: 'Lấy mã nhúng iframe/SDK và chuẩn oEmbed' },
      { name: 'Generation & Jobs', description: 'Tạo bài giảng tự động qua AI (bất đồng bộ + Webhook)' },
      { name: 'Exports & Subtitles', description: 'Xuất gói HTML5 LMS offline, phụ đề VTT/SRT và video MP4' },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'API Key (alv_live_...)',
          description: 'Gửi API Key trong header: Authorization: Bearer alv_live_xxx',
        },
        ApiKeyHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'Hoặc gửi trực tiếp trong header: X-API-Key: alv_live_xxx',
        },
      },
    },
    paths,
  };
}
