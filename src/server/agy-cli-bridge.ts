import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type AgyCliEffort = 'low' | 'medium' | 'high';

export interface AgyCliCallInput {
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  effort?: AgyCliEffort;
  binaryPath?: string;
  inlineImages?: Array<{ mimeType: string; base64: string; assetId?: string; name?: string }>;
  timeoutMs?: number;
}

export interface AgyCliCallResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
  durationSec?: number;
}

export interface AgyCliJsonEnvelope {
  status?: string;
  response?: string;
  error?: string;
  duration_seconds?: number;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    thinking_tokens?: number;
    cache_read_tokens?: number;
    total_tokens?: number;
  };
}

function buildAugmentedPath(): string {
  const home = os.homedir();
  const extra = [
    path.join(home, '.local', 'bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
  ];
  const existing = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  return Array.from(new Set([...extra, ...existing])).join(path.delimiter);
}

/**
 * Finds the installed `agy` CLI binary on the host machine (supports custom path, ~/.local/bin/agy, Homebrew, PATH).
 */
export async function resolveAgyBinary(customPath?: string): Promise<string | null> {
  const trimmed = (customPath || '').trim();
  const home = os.homedir();

  // If customPath is an explicit file path (contains / or \), check it directly first
  if (trimmed && (trimmed.includes('/') || trimmed.includes('\\'))) {
    const expanded = trimmed.startsWith('~/') ? path.join(home, trimmed.slice(2)) : trimmed;
    if (fsSync.existsSync(expanded)) return expanded;
    return null;
  }

  const candidates = [
    path.join(home, '.local', 'bin', 'agy'),
    '/opt/homebrew/bin/agy',
    '/usr/local/bin/agy',
  ];
  for (const p of candidates) {
    if (fsSync.existsSync(p)) return p;
  }

  // Fallback to PATH lookup
  try {
    const binName = trimmed && !trimmed.includes(' ') ? trimmed : 'agy';
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    const { stdout } = await execFileAsync(cmd, [binName], {
      env: { ...process.env, PATH: buildAugmentedPath() },
      timeout: 4000,
    });
    const first = stdout
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find(Boolean);
    return first || null;
  } catch {
    return null;
  }
}

/**
 * Lists models currently available to the authenticated `agy` CLI account via `agy models`.
 */
export async function listAgyCliModels(customPath?: string): Promise<{
  binaryPath: string;
  models: string[];
}> {
  const bin = await resolveAgyBinary(customPath);
  if (!bin) {
    throw new Error(
      'Không tìm thấy lệnh Antigravity CLI (agy) trên máy này. Chế độ Antigravity CLI chỉ hoạt động khi chạy trên máy local đã cài & đăng nhập `agy` — trên cloud hosting hãy chọn Google Gemini / OpenAI / DeepSeek API.',
    );
  }

  const { stdout, stderr } = await execFileAsync(bin, ['models'], {
    env: { ...process.env, PATH: buildAugmentedPath() },
    timeout: 15_000,
    maxBuffer: 2 * 1024 * 1024,
  });

  const combined = `${stdout}\n${stderr}`;
  const models: string[] = [];
  for (const line of combined.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('Fetching ') || trimmed.startsWith('Available ')) continue;
    // Lines from `agy models` look like: `gemini-4-neon-medium\tGemini 4 Neon (Medium)`
    const id = trimmed.split(/\s+/)[0];
    if (id && /^[a-z0-9][a-z0-9._-]{2,}$/i.test(id) && !models.includes(id)) {
      models.push(id);
    }
  }

  return { binaryPath: bin, models };
}

/**
 * Safely extracts the final JSON envelope printed by `agy --output-format json`,
 * even when stdout contains status/info lines before the JSON object.
 */
export function parseAgyCliJsonOutput(rawStdout: string): AgyCliJsonEnvelope | null {
  const trimmed = rawStdout.trim();
  if (!trimmed) return null;

  // Fast path: whole stdout is valid JSON
  try {
    const direct = JSON.parse(trimmed) as AgyCliJsonEnvelope;
    if (direct && typeof direct === 'object') return direct;
  } catch {
    // Fall through to line-by-line reverse scan
  }

  const lines = trimmed.split(/\r?\n/).reverse();
  for (const line of lines) {
    const s = line.trim();
    if (!s.startsWith('{') || !s.endsWith('}')) continue;
    try {
      const parsed = JSON.parse(s) as AgyCliJsonEnvelope;
      if (parsed && typeof parsed === 'object' && ('response' in parsed || 'status' in parsed)) {
        return parsed;
      }
    } catch {
      // Keep scanning
    }
  }
  return null;
}

function extFromMime(mime: string): string {
  if (mime.includes('png')) return '.png';
  if (mime.includes('webp')) return '.webp';
  return '.jpg';
}

/**
 * Smart Speed Router for Antigravity CLI (`agy`):
 * Keeps the user's heavy model (e.g. `gemini-4-neon-high`) for 1-Shot Storyboard design,
 * while automatically routing parallel H5 drawing, single-beat rewrites, suggestions & translations
 * to the ultra-fast Flash-tier `gemini-4-hydrogen-low` (3–5x faster: ~15–28s vs ~65s on neon-low!).
 */
export function resolveFastAgyModel(model?: string): string | undefined {
  const trimmed = (model || '').trim();
  if (!trimmed) return undefined;
  // An explicit Helium effort applies to drawing and review as well as writing.
  if (/^gemini-helium-(?:low|medium|high|xhigh)$/i.test(trimmed)) return trimmed;
  if (/^gemini-4-(?:neon|carbon|hydrogen)(?:-(?:low|medium|high|xhigh|max))?$/i.test(trimmed)) {
    return 'gemini-4-hydrogen-low';
  }
  if (/(?:-)(medium|high|xhigh|max)$/i.test(trimmed)) {
    return trimmed.replace(/(?:-)(medium|high|xhigh|max)$/i, '-low');
  }
  return trimmed;
}

/**
 * Builds safe argv for `agy --print`: omits `--effort` whenever the chosen model ID
 * already encodes a reasoning-effort suffix (`-low`, `-medium`, `-high`, `-xhigh`, `-max`)
 * so `agy` never rejects with `--model ... conflicts with --effort=...`.
 */
export function buildAgyCliArgs(params: {
  prompt: string;
  model?: string;
  effort?: AgyCliEffort;
  timeoutSec: number;
  addDir?: string | null;
}): string[] {
  const args: string[] = [
    '--output-format',
    'json',
    '--disable-slash-commands',
    '--print-timeout',
    `${params.timeoutSec}s`,
  ];
  const trimmedModel = (params.model || '').trim();
  const modelAlreadyEncodesEffort = /(?:^|-)(low|medium|high|xhigh|max)$/i.test(trimmedModel);
  if (trimmedModel) {
    args.push('--model', trimmedModel);
  }
  if (params.effort && !modelAlreadyEncodesEffort) {
    args.push('--effort', params.effort);
  }
  if (params.addDir) {
    args.push('--add-dir', params.addDir);
  }
  // Always place `--print=<prompt>` safely via argv array (avoids shell quoting & flag-collision issues)
  args.push(`--print=${params.prompt}`);
  return args;
}

/**
 * Executes a single non-interactive turn via local Antigravity CLI (`agy --print --output-format json`).
 * - Uses child_process.spawn with an argv array (zero shell injection).
 * - When images are provided, stages them temporarily in os.tmpdir() with `--add-dir` so `agy` can inspect them via Vision, then cleans up in `finally`.
 */
export async function callAgyCli(input: AgyCliCallInput): Promise<AgyCliCallResult> {
  if ((input.inlineImages?.length ?? 0) > 12) {
    throw new Error('Lượt gọi CLI vượt giới hạn 12 ảnh; cần chia học liệu, không tự bỏ ảnh nguồn.');
  }
  const bin = await resolveAgyBinary(input.binaryPath);
  if (!bin) {
    throw new Error(
      'Không tìm thấy Antigravity CLI (`agy`) trên máy chạy server. Hãy cài & đăng nhập `agy` trên máy local, hoặc chuyển sang Google Gemini / OpenAI / DeepSeek API.',
    );
  }

  const timeoutMs = Math.max(15_000, input.timeoutMs ?? 120_000);
  const timeoutSec = Math.max(15, Math.round(timeoutMs / 1000));
  const effort: AgyCliEffort = input.effort ?? 'low';

  let tmpVisionDir: string | null = null;
  const stagedImages: Array<{ path: string; assetId?: string; name?: string }> = [];

  try {
    if (input.inlineImages && input.inlineImages.length > 0) {
      tmpVisionDir = await fs.mkdtemp(path.join(os.tmpdir(), 'agy-studio-vision-'));
      for (let i = 0; i < input.inlineImages.length; i += 1) {
        const img = input.inlineImages[i];
        const fileName = `slide_img_${i + 1}_${crypto.randomBytes(2).toString('hex')}${extFromMime(img.mimeType)}`;
        const fullPath = path.join(tmpVisionDir, fileName);
        await fs.writeFile(fullPath, Buffer.from(img.base64, 'base64'));
        stagedImages.push({ path: fullPath, assetId: img.assetId, name: img.name });
      }
    }

    const visionBlock =
      stagedImages.length > 0
        ? [
            '',
            '=== HÌNH ẢNH THỰC TẾ ĐÍNH KÈM (HÃY DÙNG read_file ĐỂ XEM KỸ TỪNG ẢNH TRƯỚC KHI TRẢ LỜI) ===',
            ...stagedImages.map((s, idx) => {
              const meta = [
                s.assetId ? `assetId="${s.assetId}"` : '',
                s.name ? `tên="${s.name}"` : '',
              ]
                .filter(Boolean)
                .join(', ');
              return `- Ảnh ${idx + 1}${meta ? ` (${meta})` : ''}: ${s.path}`;
            }),
          ].join('\n')
        : '';

    const noToolDirective =
      stagedImages.length === 0
        ? 'KHÔNG GỌI BẤT KỲ TOOL / LỆNH / ĐỌC FILE NÀO — TRẢ THẲNG KẾT QUẢ CUỐI CÙNG NGAY LẬP TỨC.'
        : 'CHỈ ĐỌC CÁC FILE ẢNH ĐƯỢC LIỆT KÊ BÊN DƯỚI, KHÔNG TẠO/SỬA FILE TRONG WORKSPACE.';

    const combinedPrompt = [
      `=== SYSTEM INSTRUCTIONS (TUÂN THỦ TUYỆT ĐỐI, KHÔNG GIẢI THÍCH THỪA. ${noToolDirective}) ===`,
      input.systemPrompt.trim(),
      '',
      '=== USER REQUEST ===',
      input.userPrompt.trim(),
      visionBlock,
    ]
      .filter(Boolean)
      .join('\n');

    const args = buildAgyCliArgs({
      prompt: combinedPrompt,
      model: input.model,
      effort,
      timeoutSec,
      addDir: tmpVisionDir,
    });

    const { stdout, stderr, exitCode } = await new Promise<{
      stdout: string;
      stderr: string;
      exitCode: number | null;
    }>((resolve, reject) => {
      const child = spawn(bin, args, {
        cwd: tmpVisionDir ?? os.tmpdir(),
        env: { ...process.env, PATH: buildAugmentedPath() },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let out = '';
      let err = '';
      let settled = false;

      const killTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            child.kill('SIGKILL');
          } catch {
            // ignore
          }
          reject(new Error(`Antigravity CLI (agy) vượt quá thời gian chờ (${timeoutSec}s).`));
        }
      }, timeoutMs + 5000);

      child.stdout.on('data', (chunk: Buffer) => {
        out += chunk.toString('utf8');
      });
      child.stderr.on('data', (chunk: Buffer) => {
        err += chunk.toString('utf8');
      });
      child.on('error', (e) => {
        clearTimeout(killTimer);
        if (!settled) {
          settled = true;
          reject(e);
        }
      });
      child.on('close', (code) => {
        clearTimeout(killTimer);
        if (!settled) {
          settled = true;
          resolve({ stdout: out, stderr: err, exitCode: code });
        }
      });
    });

    const envelope = parseAgyCliJsonOutput(stdout);
    if (!envelope) {
      const errSnippet = (stderr || stdout).trim().slice(0, 260);
      throw new Error(
        `Antigravity CLI (agy) không trả về JSON hợp lệ (exit=${exitCode}): ${errSnippet || 'empty output'}`,
      );
    }

    if (exitCode !== 0 || (envelope.status && envelope.status !== 'SUCCESS')) {
      throw new Error(
        `Antigravity CLI (agy) trả trạng thái ${envelope.status}: ${envelope.error || stderr.slice(0, 200)}`,
      );
    }

    const text = (envelope.response ?? '').trim();
    if (!text) {
      throw new Error('Antigravity CLI (agy) trả về phản hồi rỗng.');
    }

    const u = envelope.usage ?? {};
    if (process.env.LECTURE_MODEL_TRACE === '1') {
      console.info('[agy-usage]', JSON.stringify({
        requestedModel: input.model, seconds: envelope.duration_seconds, vision: stagedImages.length>0,
        input: u.input_tokens, output: u.output_tokens, cached: u.cache_read_tokens, thinking: u.thinking_tokens,
      }));
    }
    const inputTokens = u.input_tokens ?? Math.round(combinedPrompt.length / 4);
    const outputTokens = u.output_tokens ?? Math.round(text.length / 4);

    return {
      text,
      inputTokens,
      outputTokens,
      cachedInputTokens: u.cache_read_tokens ?? 0,
      thinkingTokens: u.thinking_tokens ?? 0,
      durationSec: envelope.duration_seconds,
    };
  } finally {
    if (tmpVisionDir) {
      await fs.rm(tmpVisionDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}
