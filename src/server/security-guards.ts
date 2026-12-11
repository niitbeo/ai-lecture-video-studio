import { NextRequest, NextResponse } from 'next/server';
import type { ProviderId } from '@/core/video-dsl';

const BLOCKED_INTERNAL_PORTS = new Set([
  21, 22, 23, 25, 53, 111, 135, 137, 139, 389, 445,
  1433, 1521, 2049, 2375, 2376, 3306, 3389, 5432, 5672,
  5984, 6379, 7000, 9042, 9200, 11211, 27017,
]);

const CLOUD_METADATA_HOSTS = new Set([
  '169.254.169.254',
  '169.254.170.2',
  '100.100.100.200',
  'metadata.google.internal',
  'metadata',
  'instance-data',
]);

function isLinkLocalOrMetadataHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (CLOUD_METADATA_HOSTS.has(h)) return true;
  if (h.startsWith('169.254.')) return true;
  if (h.startsWith('fe80:') || h.startsWith('fd00:ec2:')) return true;
  return false;
}

function isLoopbackHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '127.0.0.1' || h === '::1';
}

function isPrivateLanHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  const m172 = h.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return h === '0.0.0.0' || h.endsWith('.local') || h.endsWith('.internal');
}

export interface SafeUrlValidationResult {
  ok: boolean;
  normalizedUrl: string;
  errorVi?: string;
}

/**
 * Validates provider `baseUrl` / `ttsBaseUrl` against SSRF, cloud metadata endpoints,
 * dangerous internal service ports (Postgres 5432, Redis 6379, SSH 22, etc.), and protocol downgrade.
 */
export function validateSafeProviderBaseUrl(
  providerId: ProviderId | string,
  rawBaseUrl?: string | null,
): SafeUrlValidationResult {
  const trimmed = (rawBaseUrl || '').trim();
  if (!trimmed) {
    return { ok: true, normalizedUrl: '' };
  }
  if (providerId === 'antigravity-cli') {
    // For local CLI binary path, forbid shell metacharacters or URL injection
    if (/[;&|`$<>!\n\r]/.test(trimmed)) {
      return {
        ok: false,
        normalizedUrl: '',
        errorVi: 'Đường dẫn tệp thực thi CLI chứa ký tự điều khiển không hợp lệ.',
      };
    }
    return { ok: true, normalizedUrl: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      normalizedUrl: '',
      errorVi: 'Base URL không đúng định dạng URL hợp lệ (VD: https://api.openai.com/v1).',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      normalizedUrl: '',
      errorVi: `Giao thức "${parsed.protocol}" bị chặn vì lý do bảo mật (chỉ chấp nhận http/https).`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      normalizedUrl: '',
      errorVi: 'Base URL không được nhúng thông tin tài khoản user:pass bên trong URL.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (isLinkLocalOrMetadataHost(host)) {
    return {
      ok: false,
      normalizedUrl: '',
      errorVi: 'Địa chỉ IP Metadata / Link-Local nội bộ bị chặn để chống tấn công SSRF.',
    };
  }

  const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
  if (!Number.isFinite(port) || port < 1 || port > 65535 || BLOCKED_INTERNAL_PORTS.has(port)) {
    return {
      ok: false,
      normalizedUrl: '',
      errorVi: `Cổng mạng ${port} thuộc dịch vụ hệ thống nội bộ nhạy cảm và đã bị khóa bảo mật.`,
    };
  }

  const isLocalProvider =
    providerId === 'ollama-local' ||
    providerId === 'lmstudio-local' ||
    providerId === 'vllm-local' ||
    providerId === 'local-vieneu';

  if (!isLocalProvider) {
    if (isLoopbackHost(host) || isPrivateLanHost(host)) {
      return {
        ok: false,
        normalizedUrl: '',
        errorVi: 'Nhà cung cấp AI Cloud không được trỏ Base URL vào địa chỉ mạng nội bộ / localhost. Hãy chọn chế độ Ollama / LM Studio / vLLM Local nếu chạy mô hình cục bộ.',
      };
    }
    if (parsed.protocol !== 'https:') {
      return {
        ok: false,
        normalizedUrl: '',
        errorVi: 'Nhà cung cấp AI Cloud bắt buộc sử dụng kết nối mã hóa HTTPS để bảo vệ API Key.',
      };
    }
  }

  return {
    ok: true,
    normalizedUrl: trimmed.replace(/\/+$/, ''),
  };
}

/**
 * Prevents API key exfiltration when probing a custom `baseUrl`:
 * Never send the stored `savedApiKey` to a NEW hostname unless the user explicitly supplied a fresh `candidateApiKey`.
 */
export function resolveSafeApiKeyForProbe(params: {
  savedBaseUrl: string;
  candidateBaseUrl: string;
  savedApiKey: string;
  candidateApiKey?: string;
  defaultBaseUrl?: string;
}): { ok: boolean; apiKeyToUse: string; errorVi?: string } {
  const provided = (params.candidateApiKey || '').trim();
  if (provided) {
    return { ok: true, apiKeyToUse: provided };
  }
  const savedKey = (params.savedApiKey || '').trim();
  if (!savedKey) {
    return { ok: true, apiKeyToUse: '' };
  }
  const origBase = (params.savedBaseUrl || params.defaultBaseUrl || '').trim();
  const nextBase = (params.candidateBaseUrl || params.defaultBaseUrl || '').trim();
  if (!origBase || !nextBase) {
    return { ok: true, apiKeyToUse: savedKey };
  }
  try {
    const origHost = new URL(origBase).hostname.toLowerCase();
    const nextHost = new URL(nextBase).hostname.toLowerCase();
    if (origHost !== nextHost) {
      return {
        ok: false,
        apiKeyToUse: '',
        errorVi:
          'Bạn vừa đổi Base URL sang tên miền mới — vì lý do bảo mật chống lộ khóa, vui lòng nhập lại API Key cho tên miền mới trước khi bấm Kiểm tra kết nối.',
      };
    }
  } catch {
    return {
      ok: false,
      apiKeyToUse: '',
      errorVi: 'Base URL không hợp lệ.',
    };
  }
  return { ok: true, apiKeyToUse: savedKey };
}

function normalizeLoopbackHostPort(hostPort: string): string {
  return hostPort
    .trim()
    .toLowerCase()
    .replace(/^(?:127\.0\.0\.1|\[::1\])(?=:|$)/, 'localhost');
}

/**
 * Protects local Studio admin mutation routes (`/api/settings`, `/api/keys`, `/api/projects`, `/api/ingest`, `/api/assets-3d`)
 * against cross-site request forgery (CSRF from random websites visited in the same browser)
 * and enforces optional `STUDIO_ACCESS_TOKEN` when exposed over LAN.
 */
export function verifyStudioAdminMutation(req: NextRequest): NextResponse | null {
  const requiredToken = (process.env.STUDIO_ACCESS_TOKEN || '').trim();
  if (requiredToken) {
    const headerToken = (req.headers.get('x-studio-token') || '').trim();
    const cookieToken = (req.cookies.get('studio_token')?.value || '').trim();
    if (headerToken !== requiredToken && cookieToken !== requiredToken) {
      return NextResponse.json(
        { error: 'Truy cập bị từ chối: thiếu hoặc sai mã bảo vệ STUDIO_ACCESS_TOKEN.' },
        { status: 401 },
      );
    }
  }

  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (normalizeLoopbackHostPort(originHost) !== normalizeLoopbackHostPort(host)) {
        return NextResponse.json(
          { error: `Yêu cầu bị chặn bởi bộ bảo vệ CSRF (Origin "${originHost}" khác Host "${host}").` },
          { status: 403 },
        );
      }
    } catch {
      return NextResponse.json(
        { error: 'Header Origin không hợp lệ.' },
        { status: 403 },
      );
    }
  }

  return null;
}

/** Validates 3D file binary/text headers so arbitrary executables cannot be disguised as .glb/.stl/.obj */
export function validate3dModelMagicBytes(ext: string, buf: Buffer): { ok: boolean; errorVi?: string } {
  const cleanExt = ext.toLowerCase();
  if (cleanExt === '.glb') {
    if (buf.byteLength < 20 || buf.readUInt32LE(0) !== 0x46546c67) {
      return {
        ok: false,
        errorVi: 'Tệp .glb không đúng chuẩn nhị phân glTF 2.0 (thiếu chữ ký magic "glTF").',
      };
    }
    return { ok: true };
  }
  if (cleanExt === '.obj') {
    // Reject NUL bytes or MZ/ELF executable signatures disguised as .obj
    const sample = buf.subarray(0, Math.min(buf.byteLength, 4096));
    if (sample.includes(0x00)) {
      return {
        ok: false,
        errorVi: 'Tệp .obj không hợp lệ (chứa dữ liệu nhị phân NUL thay vì văn bản tọa độ 3D).',
      };
    }
    return { ok: true };
  }
  if (cleanExt === '.stl') {
    if (buf.byteLength < 16) {
      return { ok: false, errorVi: 'Tệp .stl quá nhỏ hoặc bị hỏng.' };
    }
    const headAscii = buf.subarray(0, 80).toString('utf8').trimStart();
    if (/^solid\b/i.test(headAscii) && !buf.subarray(0, Math.min(buf.byteLength, 512)).includes(0x00)) {
      return { ok: true };
    }
    if (buf.byteLength >= 84) {
      const triCount = buf.readUInt32LE(80);
      const expected = 84 + triCount * 50;
      if (expected === buf.byteLength) {
        return { ok: true };
      }
    }
    return {
      ok: false,
      errorVi: 'Tệp .stl không khớp cấu trúc lưới tam giác chuẩn (ASCII hoặc Binary STL).',
    };
  }
  return { ok: false, errorVi: 'Định dạng 3D chưa được hỗ trợ.' };
}
