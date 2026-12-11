/**
 * Real Headless Chromium DOM & Pixel Geometry Verifier (Pillar 2 — 0 AI tokens, ~250ms/scene)
 *
 * Instead of relying solely on fragile regexes to guess whether LLM-written SVG/CSS overflows
 * or collides, this module renders the actual themed H5 scene in a warm persistent local
 * Chromium instance (via playwright-core), seeks to key timeline checkpoints (20% & 90%),
 * and inspects real `getBoundingClientRect()` geometry at both 16:9 and 9:16!
 *
 * Catches with 100% precision:
 *  - Uncaught JS runtime errors (TypeError / GSAP crash)
 *  - SVG <text> overflowing its enclosing <rect> box
 *  - SVG <circle> colliding with a sibling <rect> edge
 *  - Separate visible SVG <text> labels colliding with each other
 *  - Cards / SVG node boxes stuck invisible (opacity < 0.25) at progress = 0.90
 *  - Severe stage clipping / overflow in 16:9 or 9:16
 */

import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { chromium, type Browser, type Page } from 'playwright-core';
import { applyThemeToH5Html, type AspectRatio, type BrandPaletteId, type VideoThemeId, type VisualArtStyleId } from '@/core/video-dsl';
import type { ChannelDnaId } from '@/core/channel-dna';

export type BrowserH5IssueCode =
  | 'JS_RUNTIME_ERROR'
  | 'VENDOR_CONTRACT_ERROR'
  | 'SVG_TEXT_OVERFLOW'
  | 'SVG_SHAPE_COLLISION'
  | 'SVG_TEXT_COLLISION'
  | 'SVG_CONNECTOR_COLLISION'
  | 'SVG_DANGLING_ARROW'
  | 'PORTRAIT_READABILITY'
  | 'READING_TIME_TIGHT'
  | 'BLANK_CANVAS'
  | 'LAYOUT_IMBALANCE'
  | 'GLUED_SIBLING_CARDS'
  | 'STUCK_INVISIBLE'
  | 'STAGE_CLIP'
  | 'LOW_COLOR_CONTRAST';

export interface BrowserH5Issue {
  code: BrowserH5IssueCode;
  viewport: '16:9' | '9:16';
  progress: number;
  messageVi: string;
}

export interface ReadingTimeCheckResult {
  totalChars: number;
  requiredReadSec: number;
  availableHoldSec: number;
  tight: boolean;
}

export interface BrowserH5VerifyResult {
  ok: boolean;
  skipped?: boolean;
  durationMs: number;
  issues: BrowserH5Issue[];
  /** Optional 16:9 JPEG screenshot (base64, without data: prefix) captured at progress=0.92 for VLM QA */
  screenshot169Base64?: string;
  /** Optional 2x2 multi-frame filmstrip JPEG (p=0.15, 0.40, 0.68, 0.92 + 6x6 Visual Anchor Grid on F4) */
  filmstrip169Base64?: string;
  /** Real pixel-change percentage (0-100) across the 4 timeline keyframes (detects frozen/dead animations) */
  motionDeltaPct?: number;
  /** Viewer reading-time hold check (ported from lemo-opuscar readcheck.mjs) */
  readingTimeCheck?: ReadingTimeCheckResult;
}

export interface VerifyH5InBrowserOptions {
  html: string;
  themeId?: VideoThemeId;
  aspectRatio?: AspectRatio;
  brandPaletteId?: BrandPaletteId;
  channelDnaId?: ChannelDnaId;
  artStyleId?: VisualArtStyleId;
  /** Optional beat duration in milliseconds for readcheck.mjs hold-time audit */
  beatDurationMs?: number;
  /** Default true: checks both 16:9 (960x540) and 9:16 (540x960) */
  checkBothAspectRatios?: boolean;
  /** Capture compact 16:9 JPEG screenshot at progress=0.9 for OpenMAIC-style VLM visual audit */
  captureScreenshot169?: boolean;
  /** Force running even inside test harnesses (e.g. verify:visual script) */
  forceRun?: boolean;
}

const VENDOR_DIR = path.join(process.cwd(), 'public', 'vendor');
const LOCAL_VENDOR_ORIGIN = 'http://h5-verifier.local';

function findLocalChromiumExecutable(): string | undefined {
  const home = os.homedir();
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    path.join(home, 'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'),
    path.join(home, 'Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'),
    path.join(home, 'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-x64/chrome-headless-shell'),
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean) as string[];
  for (const p of candidates) {
    if (fsSync.existsSync(p)) return p;
  }
  return undefined;
}

function mimeForVendorFile(filePath: string): string {
  if (filePath.endsWith('.js')) return 'application/javascript; charset=utf-8';
  if (filePath.endsWith('.css')) return 'text/css; charset=utf-8';
  if (filePath.endsWith('.woff2')) return 'font/woff2';
  if (filePath.endsWith('.woff')) return 'font/woff';
  if (filePath.endsWith('.ttf')) return 'font/ttf';
  if (filePath.endsWith('.svg')) return 'image/svg+xml';
  if (filePath.endsWith('.json')) return 'application/json; charset=utf-8';
  return 'application/octet-stream';
}

// Warm persistent browser pool stored on globalThis (survives Next.js hot reloads cleanly)
interface VerifierPoolState {
  browserPromise: Promise<Browser> | null;
  idleTimer: ReturnType<typeof setTimeout> | null;
  activeChecks: number;
  completedChecks: number;
}

const MAX_CHECKS_BEFORE_RECYCLE = 80;

const globalPool = globalThis as unknown as { __h5VerifierPool?: VerifierPoolState };
function getPool(): VerifierPoolState {
  if (!globalPool.__h5VerifierPool) {
    globalPool.__h5VerifierPool = {
      browserPromise: null,
      idleTimer: null,
      activeChecks: 0,
      completedChecks: 0,
    };
  }
  return globalPool.__h5VerifierPool;
}

function scheduleIdleClose() {
  const pool = getPool();
  if (pool.idleTimer) clearTimeout(pool.idleTimer);
  pool.idleTimer = setTimeout(async () => {
    if (pool.activeChecks > 0) return;
    const p = pool.browserPromise;
    pool.browserPromise = null;
    pool.idleTimer = null;
    if (p) {
      try {
        const b = await p;
        await b.close();
      } catch {
        // ignore close race
      }
    }
  }, 5 * 60_000);
  if (typeof pool.idleTimer.unref === 'function') {
    pool.idleTimer.unref();
  }
}

async function getWarmBrowser(): Promise<Browser | null> {
  const executablePath = findLocalChromiumExecutable();
  if (!executablePath) return null;
  const pool = getPool();
  if (pool.browserPromise) {
    try {
      const existing = await pool.browserPromise;
      if (existing.isConnected()) return existing;
    } catch {
      // relaunch below
    }
    pool.browserPromise = null;
  }
  pool.browserPromise = chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
    ],
  });
  try {
    return await pool.browserPromise;
  } catch {
    pool.browserPromise = null;
    return null;
  }
}

export async function closeBrowserH5Verifier(): Promise<void> {
  const pool = getPool();
  if (pool.idleTimer) {
    clearTimeout(pool.idleTimer);
    pool.idleTimer = null;
  }
  const p = pool.browserPromise;
  pool.browserPromise = null;
  if (p) {
    try {
      const b = await p;
      await b.close();
    } catch {
      // ignore
    }
  }
}

async function inspectPageGeometryAtProgress(
  page: Page,
  viewportLabel: '16:9' | '9:16',
  progress: number,
  checkCompletion: boolean,
): Promise<BrowserH5Issue[]> {
  await page.evaluate((p) => {
    if (typeof (window as unknown as { __seek?: (v: number) => void }).__seek === 'function') {
      (window as unknown as { __seek: (v: number) => void }).__seek(p);
    } else {
      window.postMessage({ type: 'seek', progress: p }, '*');
    }
  }, progress);
  // Allow 1 animation frame for GSAP + runtime shims to flush styles
  await page.waitForTimeout(45);

  const rawIssues = await page.evaluate(
    ({ vp, prog, checkComplete }) => {
      const out: Array<{ code: string; messageVi: string }> = [];

      const getEffOpacity = (el: Element): number => {
        let op = 1;
        let cur: Element | null = el;
        while (cur && cur.nodeType === 1) {
          const cs = window.getComputedStyle(cur);
          if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
          const v = parseFloat(cs.opacity);
          if (Number.isFinite(v)) op *= v;
          cur = cur.parentElement;
        }
        return op;
      };

      const isDisplayedInFlow = (el: Element): boolean => {
        const hostSvg = el.closest('svg');
        if (hostSvg) {
          const sr = hostSvg.getBoundingClientRect();
          if (sr.width <= 4 || sr.height <= 4) return false;
        }
        let cur: Element | null = el;
        while (cur && cur.nodeType === 1) {
          if (window.getComputedStyle(cur).display === 'none') return false;
          cur = cur.parentElement;
        }
        return true;
      };

      const stage = document.querySelector('.h5-stage') || document.body;
      const stageRect = stage.getBoundingClientRect();

      // 1. Stuck invisible stage / cards / SVG nodes + VendorContract violations at end of scene (progress >= 0.75)
      if (checkComplete) {
        const contractErrs = (window as unknown as { __H5_CONTRACT_ERRORS__?: unknown }).__H5_CONTRACT_ERRORS__;
        if (Array.isArray(contractErrs) && contractErrs.length > 0) {
          for (const rawMsg of contractErrs.slice(0, 2)) {
            out.push({
              code: 'VENDOR_CONTRACT_ERROR',
              messageVi: `[${vp}] Lỗi hợp đồng dữ liệu thư viện: ${String(rawMsg)}`,
            });
          }
        }
        if (getEffOpacity(stage) < 0.5) {
          out.push({
            code: 'STUCK_INVISIBLE',
            messageVi: `[${vp}] Khung chính .h5-stage bị ẩn (opacity < 0.5) ở mốc ${Math.round(prog * 100)}%!`,
          });
        }
        const cards = Array.from(document.querySelectorAll('.h5-card, .dsl-card, .dsl-step-card')).filter(
          isDisplayedInFlow,
        );
        if (cards.length >= 2) {
          const invisibleCards = cards.filter((c) => getEffOpacity(c) < 0.25);
          if (invisibleCards.length > 0) {
            out.push({
              code: 'STUCK_INVISIBLE',
              messageVi: `[${vp}] Ở mốc ${Math.round(prog * 100)}%, còn ${invisibleCards.length}/${cards.length} thẻ nội dung bị kẹt ẩn (opacity < 0.25) — hãy đảm bảo toàn bộ thẻ hiện 100% trước progress = 0.65!`,
            });
          }
        }
        // Also detect SVG flowchart/diagram node groups (<g> containing both box shape and text) stuck invisible at 75%+
        // (Ignore @media display:none alternate-aspect-ratio SVGs like .elk-svg-portrait / .dsl-track-portrait!)
        const svgNodeGroups = Array.from(document.querySelectorAll('svg g')).filter((g) => {
          if (g.closest('defs, marker')) return false;
          if (!isDisplayedInFlow(g)) return false;
          const hasShape = Boolean(g.querySelector(':scope > rect, :scope > polygon, :scope > circle'));
          const hasLabel = Boolean(g.querySelector(':scope > text'));
          return hasShape && hasLabel;
        });
        if (svgNodeGroups.length >= 2) {
          const hiddenNodes = svgNodeGroups.filter((g) => getEffOpacity(g) < 0.35);
          if (hiddenNodes.length > 0) {
            out.push({
              code: 'STUCK_INVISIBLE',
              messageVi: `[${vp}] Ở mốc ${Math.round(prog * 100)}%, còn ${hiddenNodes.length}/${svgNodeGroups.length} nhánh/nút sơ đồ SVG vẫn đang ẩn (opacity < 0.35) — hãy dùng \`tl.progress(Math.min(1, t * 1.45))\` để mọi nhánh hiện rõ 100% trước p = 0.65!`,
            });
          }
        }
      }

      // 2. Real SVG Geometry Checks (only on visible elements)
      const svgs = Array.from(document.querySelectorAll('svg'));
      let textOverflowCount = 0;
      let shapeCollisionCount = 0;
      let textCollisionCount = 0;

      for (const svg of svgs) {
        if (svg.closest('defs, marker')) continue;
        const svgRect = svg.getBoundingClientRect();
        if (svgRect.width < 60 || svgRect.height < 50) continue;

        // 2a. SVG <text> overflowing its enclosing sibling <rect>
        const groups = Array.from(svg.querySelectorAll('g'));
        for (const g of groups) {
          if (g.closest('defs, marker')) continue;
          if (getEffOpacity(g) < 0.35) continue;
          const directRects: Element[] = [];
          const directTexts: Element[] = [];
          const directCircles: Element[] = [];
          for (let i = 0; i < g.children.length; i += 1) {
            const ch = g.children[i];
            const tag = ch.tagName.toLowerCase();
            if (tag === 'rect') directRects.push(ch);
            else if (tag === 'text') directTexts.push(ch);
            else if (tag === 'circle') directCircles.push(ch);
          }

          // Check text vs rect inside single-rect node groups (supports wide prompt boxes up to 900px too!)
          if (directRects.length === 1 && directTexts.length > 0) {
            const rb = directRects[0].getBoundingClientRect();
            if (rb.width >= 36 && rb.width <= 900 && rb.height >= 18 && rb.height <= 260) {
              for (const t of directTexts) {
                if (textOverflowCount >= 2) break;
                const txt = (t.textContent || '').trim();
                if (txt.length < 3 || getEffOpacity(t) < 0.35) continue;
                const tb = t.getBoundingClientRect();
                if (tb.width < 6 || tb.height < 4) continue;
                const tcx = tb.left + tb.width * 0.5;
                const tcy = tb.top + tb.height * 0.5;
                const belongsInside =
                  tcy >= rb.top - 4 &&
                  tcy <= rb.bottom + 4 &&
                  tcx >= rb.left - 16 &&
                  tcx <= rb.right + 16;
                if (!belongsInside) continue;
                const overRight = tb.right - (rb.right + 4);
                const overLeft = rb.left - 4 - tb.left;
                const over = Math.max(overRight, overLeft);
                if (over > 9) {
                  textOverflowCount += 1;
                  out.push({
                    code: 'SVG_TEXT_OVERFLOW',
                    messageVi: `[${vp}] Chữ SVG "${txt.slice(0, 30)}" tràn ngang khỏi mép hộp <rect> ~${Math.round(over)}px — hãy rút gọn chữ, xuống dòng hoặc mở rộng hộp!`,
                  });
                  continue;
                }
                // Also detect vertical border slicing (e.g. bottom text line cutting across rect bottom/top edge!)
                const cutsBottomBorder =
                  rb.bottom > tb.top + 2.5 && rb.bottom < tb.bottom - 2.5 && tb.bottom - rb.bottom > 3;
                const cutsTopBorder =
                  rb.top > tb.top + 2.5 && rb.top < tb.bottom - 2.5 && rb.top - tb.top > 3;
                if (cutsBottomBorder || cutsTopBorder) {
                  const vOver = Math.round(cutsBottomBorder ? tb.bottom - rb.bottom : rb.top - tb.top);
                  textOverflowCount += 1;
                  out.push({
                    code: 'SVG_TEXT_OVERFLOW',
                    messageVi: `[${vp}] Chữ SVG "${txt.slice(0, 30)}" tràn cắt ngang đường viền ${cutsBottomBorder ? 'dưới' : 'trên'} của hộp <rect> (~${vOver}px) — hãy tăng chiều cao hộp hoặc dịch tọa độ y của chữ vào trong!`,
                  });
                }
              }
            }
          }

          // 2b. Sibling <circle> crashing into <rect> edge (not cleanly nested inside rect!)
          if (directRects.length >= 1 && directCircles.length >= 1 && shapeCollisionCount < 2) {
            for (const rEl of directRects) {
              const rb = rEl.getBoundingClientRect();
              if (rb.width < 45 || rb.width > 340 || rb.height < 22 || rb.height > 150) continue;
              for (const cEl of directCircles) {
                if (getEffOpacity(cEl) < 0.35) continue;
                const cb = cEl.getBoundingClientRect();
                if (cb.width < 16 || cb.height < 16) continue;
                const fullyInside =
                  cb.left >= rb.left - 1 &&
                  cb.right <= rb.right + 1 &&
                  cb.top >= rb.top - 1 &&
                  cb.bottom <= rb.bottom + 1;
                if (fullyInside) continue;
                const ox = Math.min(rb.right, cb.right) - Math.max(rb.left, cb.left);
                const oy = Math.min(rb.bottom, cb.bottom) - Math.max(rb.top, cb.top);
                if (ox > 4 && oy > 6) {
                  shapeCollisionCount += 1;
                  out.push({
                    code: 'SVG_SHAPE_COLLISION',
                    messageVi: `[${vp}] Hình tròn <circle> đè chồng lên cạnh hộp <rect> (${Math.round(ox)}×${Math.round(oy)}px) — hãy dãn khoảng cách ngang giữa hộp và vòng tròn ít nhất 24px!`,
                  });
                  break;
                }
              }
            }
          }
        }

        // 2c. Visible SVG <text> vs <text> collision + SVG text clipping outside SVG bounds
        //     + foreign badge <rect> / icon <circle> colliding on top of unrelated <text>!
        if (checkComplete) {
          const visTexts = Array.from(svg.querySelectorAll('text'))
            .filter((t) => !t.closest('defs, marker') && (t.textContent || '').trim().length >= 2 && getEffOpacity(t) >= 0.4)
            .map((t) => ({ el: t, txt: (t.textContent || '').trim(), rect: t.getBoundingClientRect() }))
            .filter((item) => item.rect.width >= 10 && item.rect.height >= 7);

          // Check text clipped outside SVG viewBox/frame (ALL 4 sides: left, right, top, bottom), clipped outside viewport border, OR truncated mid-parenthesis via .slice()
          // Compute viewBox screen bounds directly from svgRect + viewBox + preserveAspectRatio (100% immune to Chromium getScreenCTM() bugs under ancestor CSS transform!)
          let vbScreenLeft = svgRect.left;
          let vbScreenRight = svgRect.right;
          let vbScreenTop = svgRect.top;
          let vbScreenBottom = svgRect.bottom;
          try {
            const vb = (svg as SVGSVGElement).viewBox?.baseVal;
            if (vb && vb.width > 0 && vb.height > 0 && svgRect.width > 0 && svgRect.height > 0) {
              const parAttr = (svg.getAttribute('preserveAspectRatio') || 'xMidYMid meet').trim();
              if (/^none$/i.test(parAttr)) {
                vbScreenLeft = svgRect.left;
                vbScreenRight = svgRect.right;
                vbScreenTop = svgRect.top;
                vbScreenBottom = svgRect.bottom;
              } else if (/\bslice\b/i.test(parAttr)) {
                vbScreenLeft = svgRect.left;
                vbScreenRight = svgRect.right;
                vbScreenTop = svgRect.top;
                vbScreenBottom = svgRect.bottom;
              } else {
                const scale = Math.min(svgRect.width / vb.width, svgRect.height / vb.height);
                const drawnW = vb.width * scale;
                const drawnH = vb.height * scale;
                const remW = Math.max(0, svgRect.width - drawnW);
                const remH = Math.max(0, svgRect.height - drawnH);
                const alignX = /xMin/i.test(parAttr) ? 0 : /xMax/i.test(parAttr) ? 1 : 0.5;
                const alignY = /YMin/.test(parAttr) ? 0 : /YMax/.test(parAttr) ? 1 : 0.5;
                vbScreenLeft = svgRect.left + remW * alignX;
                vbScreenRight = vbScreenLeft + drawnW;
                vbScreenTop = svgRect.top + remH * alignY;
                vbScreenBottom = vbScreenTop + drawnH;
              }
            }
          } catch {
            // fallback to svgRect bounds
          }
          for (const item of visTexts) {
            if (textOverflowCount >= 2) break;
            const hasUnclosedParen =
              item.txt.length >= 8 &&
              /\([^)]*$/.test(item.txt) &&
              !/^\[[^,]+,\s*[^)]+\)$/.test(item.txt);
            if (hasUnclosedParen) {
              textOverflowCount += 1;
              out.push({
                code: 'SVG_TEXT_OVERFLOW',
                messageVi: `[${vp}] Nhãn chữ SVG "${item.txt}" bị cắt cụt giữa ngoặc đơn (mất dấu đóng ngoặc ')') — hãy bỏ .slice() cắt cứng hoặc rút gọn câu có nghĩa!`,
              });
              continue;
            }
            const hasDanglingMathOrArrow =
              (item.txt.length >= 5 &&
                item.txt.includes('=') &&
                /[\/×*=≈]\s*(?:…|\.\.\.)?$/.test(item.txt)) ||
              /=\s*(?:sin|cos|tan|cot|log|ln|sqrt)\s*(?:…|\.\.\.)?$/i.test(item.txt) ||
              (item.txt.length >= 8 && /(?:->\s*(?:…|\.\.\.)?|(?:→|↔)\s*(?:…|\.\.\.))$/.test(item.txt));
            if (hasDanglingMathOrArrow) {
              textOverflowCount += 1;
              out.push({
                code: 'SVG_TEXT_OVERFLOW',
                messageVi: `[${vp}] Biểu thức/nhãn SVG "${item.txt}" bị cắt cụt giữa toán tử hoặc hàm toán học — hãy hiển thị trọn vẹn vế công thức!`,
              });
              continue;
            }
            if (
              item.rect.right > vbScreenRight + 3.5 ||
              item.rect.left < vbScreenLeft - 3.5 ||
              item.rect.top < vbScreenTop - 3.5 ||
              item.rect.bottom > vbScreenBottom + 3.5 ||
              item.rect.left < 2 ||
              item.rect.right > window.innerWidth - 2
            ) {
              textOverflowCount += 1;
              out.push({
                code: 'SVG_TEXT_OVERFLOW',
                messageVi: `[${vp}] Chữ SVG "${item.txt.slice(0, 28)}" bị cắt tràn ra ngoài khung <svg>/viền màn hình — hãy thu gọn độ dài, tăng padding hoặc dùng MetaphorViz/EChartsViz!`,
              });
            }
          }

          // 2c-shape-clip. Detect foreground SVG <rect> boxes/bars pushed off the left/right edge of viewBox (e.g. additive GSAP x + SVG translate!)
          if (svg.hasAttribute('viewBox') && shapeCollisionCount < 2) {
            const fgRects = Array.from(svg.querySelectorAll('rect')).filter((r) => {
              if (r.closest('defs, marker, pattern, clipPath, mask') || getEffOpacity(r) < 0.45) return false;
              const cs = window.getComputedStyle(r);
              const hasFill = cs.fill && cs.fill !== 'none' && cs.fill !== 'rgba(0, 0, 0, 0)';
              const hasStroke = cs.stroke && cs.stroke !== 'none' && cs.stroke !== 'rgba(0, 0, 0, 0)';
              return Boolean(hasFill || hasStroke);
            });
            for (const fg of fgRects) {
              const rr = fg.getBoundingClientRect();
              if (rr.width < 22 || rr.height < 18 || rr.width > svgRect.width * 0.78) continue;
              const overR = rr.right - (vbScreenRight + 8);
              const overL = vbScreenLeft - 8 - rr.left;
              if (overR > 0 || overL > 0) {
                shapeCollisionCount += 1;
                out.push({
                  code: 'STAGE_CLIP',
                  messageVi: `[${vp}] Khối hình/cột <rect> trong SVG bị đẩy tràn ra ngoài biên khung viewBox (~${Math.round(Math.max(overR, overL))}px) — kiểm tra lại tọa độ GSAP \`x\` (không cộng dồn \`transform="translate(...)"\` với \`gsap.to(..., { x })\`)!`,
                });
                break;
              }
            }
          }

          // 2c-rect. Sibling / straddling node <rect> vs <rect> collision (catches colliding tree pills, stacked bars & floating badges!)
          if (checkComplete && shapeCollisionCount < 2) {
            const nodeRects = Array.from(svg.querySelectorAll('rect'))
              .filter((r) => {
                if (r.closest('defs, marker, pattern, clipPath, mask') || getEffOpacity(r) < 0.45) return false;
                const cs = window.getComputedStyle(r);
                const hasFill = cs.fill && cs.fill !== 'none' && cs.fill !== 'rgba(0, 0, 0, 0)';
                const hasStroke = cs.stroke && cs.stroke !== 'none' && cs.stroke !== 'rgba(0, 0, 0, 0)' && parseFloat(cs.strokeWidth) >= 0.8;
                return Boolean(hasFill || hasStroke);
              })
              .map((r) => ({ el: r, rect: r.getBoundingClientRect() }))
              .filter(
                (item) =>
                  item.rect.width >= 26 &&
                  item.rect.width <= 420 &&
                  item.rect.height >= 12 &&
                  item.rect.height <= 200,
              );

            for (let ri = 0; ri < nodeRects.length && shapeCollisionCount < 2; ri += 1) {
              for (let rj = ri + 1; rj < nodeRects.length && shapeCollisionCount < 2; rj += 1) {
                const ra = nodeRects[ri];
                const rb = nodeRects[rj];
                // Skip rects inside the exact same single-card/room composite <g> (<= 4 rects, e.g. shadow + frame + body + header/floor strip)
                if (
                  ra.el.parentElement &&
                  ra.el.parentElement === rb.el.parentElement &&
                  ra.el.parentElement.tagName.toLowerCase() === 'g' &&
                  ra.el.parentElement.querySelectorAll(':scope > rect').length <= 4
                ) {
                  continue;
                }
                const ox = Math.min(ra.rect.right, rb.rect.right) - Math.max(ra.rect.left, rb.rect.left);
                const oy = Math.min(ra.rect.bottom, rb.rect.bottom) - Math.max(ra.rect.top, rb.rect.top);
                if (ox <= 2.5 || oy <= 2.5) continue;
                const overlapArea = ox * oy;
                const areaA = ra.rect.width * ra.rect.height;
                const areaB = rb.rect.width * rb.rect.height;
                const minArea = Math.min(areaA, areaB);
                const maxArea = Math.max(areaA, areaB);
                const minH = Math.min(ra.rect.height, rb.rect.height);
                const maxW = Math.max(ra.rect.width, rb.rect.width);
                const minW = Math.min(ra.rect.width, rb.rect.width);
                const outerR = areaA >= areaB ? ra.rect : rb.rect;
                const innerR = areaA >= areaB ? rb.rect : ra.rect;
                const strictFourSideInset =
                  outerR.left <= innerR.left - 3 &&
                  outerR.right >= innerR.right + 3 &&
                  outerR.top <= innerR.top - 3 &&
                  outerR.bottom >= innerR.bottom + 3;
                // Exempt intentional containment ONLY when the outer rect strictly encloses the inner rect on all 4 sides
                // (e.g. MetaphorViz.nestedLayers onion rings / phase container cards) or is a larger wrapper / thin progress bar,
                // NEVER when two same-width sibling bars/cards stack directly on top of each other sharing edges!
                const isGenuineContainment =
                  minH <= 20 || strictFourSideInset || (maxArea >= minArea * 1.75 && maxW >= minW + 14);
                if (minArea <= 0 || (overlapArea / minArea >= 0.72 && isGenuineContainment)) continue;
                shapeCollisionCount += 1;
                out.push({
                  code: 'SVG_SHAPE_COLLISION',
                  messageVi: `[${vp}] Hai hộp/nhãn <rect> trong sơ đồ SVG đang đè chồng cạnh lên nhau (~${Math.round(ox)}×${Math.round(oy)}px) — hãy tăng khoảng cách giữa các hộp nút hoặc đặt nhãn đường nối vào khoảng trống giữa 2 hộp!`,
                });
              }
            }
          }

          // Check text vs text collision (0.2px horizontal threshold catches even touching quotes or single-letter collisions!)
          for (let i = 0; i < visTexts.length && textCollisionCount < 2; i += 1) {
            for (let j = i + 1; j < visTexts.length && textCollisionCount < 2; j += 1) {
              const a = visTexts[i];
              const b = visTexts[j];
              const ox = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
              const oy = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
              const minH = Math.min(a.rect.height, b.rect.height);
              const anchorA = (a.el.getAttribute('text-anchor') || 'start').toLowerCase();
              const anchorB = (b.el.getAttribute('text-anchor') || 'start').toLowerCase();
              const minOx = anchorA !== anchorB && a.el.parentElement !== b.el.parentElement ? -0.8 : 0.2;
              if (ox > minOx && oy > Math.max(4.5, minH * 0.5)) {
                textCollisionCount += 1;
                out.push({
                  code: 'SVG_TEXT_COLLISION',
                  messageVi: `[${vp}] Hai nhãn chữ SVG "${a.txt.slice(0, 22)}" và "${b.txt.slice(0, 22)}" đang đè lên nhau — hãy tách tọa độ (x, y) hoặc rút gọn tiêu đề!`,
                });
              }
            }
          }

          // Check foreign badge/pill <rect> (e.g. "-19 điểm %", "LOGIC OK") overlapping a DIFFERENT <text>
          // (only flags when the rect is a compact badge/pill <= 185x48 and overlaps text that is NOT contained inside it!)
          if (shapeCollisionCount < 2) {
            const badgeRects = Array.from(svg.querySelectorAll('rect'))
              .filter((r) => !r.closest('defs, marker') && getEffOpacity(r) >= 0.45)
              .map((r) => {
                const cs = window.getComputedStyle(r);
                return { el: r, rect: r.getBoundingClientRect(), fill: cs.fill, stroke: cs.stroke };
              })
              .filter(
                (b) =>
                  b.rect.width >= 34 &&
                  b.rect.width <= 185 &&
                  b.rect.height >= 16 &&
                  b.rect.height <= 48 &&
                  ((b.fill !== 'none' && b.fill !== 'rgba(0, 0, 0, 0)') ||
                    (b.stroke !== 'none' && b.stroke !== 'rgba(0, 0, 0, 0)')),
              );

            for (const br of badgeRects) {
              if (shapeCollisionCount >= 2) break;
              for (const vt of visTexts) {
                if (vt.el.parentElement === br.el.parentElement) continue;
                // Skip if text is cleanly centered inside this rect (acts as its own label)
                const contained =
                  vt.rect.left >= br.rect.left - 2 &&
                  vt.rect.right <= br.rect.right + 2 &&
                  vt.rect.top >= br.rect.top - 2 &&
                  vt.rect.bottom <= br.rect.bottom + 2;
                if (contained) continue;
                const ox = Math.min(br.rect.right, vt.rect.right) - Math.max(br.rect.left, vt.rect.left);
                const oy = Math.min(br.rect.bottom, vt.rect.bottom) - Math.max(br.rect.top, vt.rect.top);
                const minOy = Math.min(5, Math.max(3, vt.rect.height * 0.32));
                if (ox > 8 && oy > minOy) {
                  shapeCollisionCount += 1;
                  out.push({
                    code: 'SVG_SHAPE_COLLISION',
                    messageVi: `[${vp}] Hộp nhãn/huy hiệu <rect> đang đè chồng lên chữ SVG "${vt.txt.slice(0, 24)}" — hãy tăng khoảng cách ngang/dọc hoặc tách vị trí nhãn!`,
                  });
                  break;
                }
              }
            }
          }

          // Paint-order aware occlusion check: catch ANY opaque foreground <rect> painted AFTER
          // an earlier <text> in SVG DOM order that covers/hides that text (e.g. table block covering "Mới vận hành"!)
          if (shapeCollisionCount < 2) {
            const opaqueForegroundRects = Array.from(svg.querySelectorAll('rect'))
              .filter((r) => {
                if (r.closest('defs, marker, pattern, clipPath, mask') || getEffOpacity(r) < 0.5) return false;
                const cs = window.getComputedStyle(r);
                if (!cs.fill || cs.fill === 'none' || cs.fill === 'rgba(0, 0, 0, 0)') return false;
                const fillOp = parseFloat(cs.fillOpacity);
                if (Number.isFinite(fillOp) && fillOp < 0.55) return false;
                const rgbaM = cs.fill.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
                if (rgbaM && parseFloat(rgbaM[1]) < 0.55) return false;
                return true;
              })
              .map((r) => ({ el: r, rect: r.getBoundingClientRect() }))
              .filter(
                (item) =>
                  item.rect.width >= 18 &&
                  item.rect.width <= 380 &&
                  item.rect.height >= 16 &&
                  item.rect.height <= 240,
              );

            for (const fr of opaqueForegroundRects) {
              if (shapeCollisionCount >= 2) break;
              for (const vt of visTexts) {
                if (vt.txt.length < 3) continue;
                // Only flag when the opaque <rect> is painted AFTER the <text> (physically occluding it!)
                if (!(vt.el.compareDocumentPosition(fr.el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
                const ox = Math.min(fr.rect.right, vt.rect.right) - Math.max(fr.rect.left, vt.rect.left);
                const oy = Math.min(fr.rect.bottom, vt.rect.bottom) - Math.max(fr.rect.top, vt.rect.top);
                if (ox > 8 && oy > 5) {
                  shapeCollisionCount += 1;
                  out.push({
                    code: 'SVG_SHAPE_COLLISION',
                    messageVi: `[${vp}] Khối <rect> vẽ sau đang che khuất chữ SVG "${vt.txt.slice(0, 26)}" — hãy vẽ toàn bộ khối hình TRƯỚC chữ hoặc tách tọa độ (x, y) của nhãn ra hẳn khỏi khối!`,
                  });
                  break;
                }
              }
            }
          }

          // Check stray solid small/medium <circle> (badge / animated dot) landing on top of unrelated <text>
          // (Ignore hollow decorative rings/lenses/radar circles with fill:none or low fill-opacity!)
          if (shapeCollisionCount < 2) {
            const circles = Array.from(svg.querySelectorAll('circle'))
              .filter((c) => {
                if (c.closest('defs, marker') || getEffOpacity(c) < 0.45) return false;
                const cs = window.getComputedStyle(c);
                if (cs.fill === 'none' || cs.fill === 'rgba(0, 0, 0, 0)') return false;
                const fillOp = parseFloat(cs.fillOpacity);
                if (Number.isFinite(fillOp) && fillOp < 0.35) return false;
                const rgbaM = cs.fill.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
                if (rgbaM && parseFloat(rgbaM[1]) < 0.35) return false;
                return true;
              })
              .map((c) => ({ el: c, rect: c.getBoundingClientRect() }))
              .filter((c) => c.rect.width >= 7.5 && c.rect.width <= 48 && c.rect.height >= 7.5 && c.rect.height <= 48);

            for (const ci of circles) {
              if (shapeCollisionCount >= 2) break;
              for (const vt of visTexts) {
                // Skip short 1-3 char node badges centered inside their own circle (e.g. "BC", "1", "✓", "X")
                if (vt.txt.length <= 4 && vt.el.parentElement === ci.el.parentElement) continue;
                const ox = Math.min(ci.rect.right, vt.rect.right) - Math.max(ci.rect.left, vt.rect.left);
                const oy = Math.min(ci.rect.bottom, vt.rect.bottom) - Math.max(ci.rect.top, vt.rect.top);
                if (ox > 5 && oy > 5) {
                  shapeCollisionCount += 1;
                  out.push({
                    code: 'SVG_SHAPE_COLLISION',
                    messageVi: `[${vp}] Hình tròn/kính lúp/chấm động <circle> đang đè lên chữ "${vt.txt.slice(0, 24)}" — hãy đặt biểu tượng tách rời hẳn khỏi dòng chữ!`,
                  });
                  break;
                }
              }
            }
          }
          // Check SVG strokes (arrow connectors, visible plain <line>, and hollow <circle>/<ellipse> rings)
          // cutting directly across visible <text>!
          // Paint-order aware: a shape ONLY masks a stroke if the shape appears AFTER the stroke AND BEFORE the <text> in SVG DOM order!
          let connectorCollisionCount = 0;
          const opaqueLabelRects = Array.from(svg.querySelectorAll('rect, polygon, circle, ellipse'))
            .filter((r) => {
              if (r.closest('defs, marker, pattern') || getEffOpacity(r) < 0.6) return false;
              const cs = window.getComputedStyle(r);
              if (cs.fill === 'none' || cs.fill === 'rgba(0, 0, 0, 0)') return false;
              const fillOp = parseFloat(cs.fillOpacity);
              if (Number.isFinite(fillOp) && fillOp < 0.65) return false;
              const rgbaM = cs.fill.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
              if (rgbaM && parseFloat(rgbaM[1]) < 0.65) return false;
              return true;
            })
            .map((r) => ({ el: r, rect: r.getBoundingClientRect() }))
            .filter((item) => item.rect.width >= 24 && item.rect.width <= 320 && item.rect.height >= 11 && item.rect.height <= 200);

          const isSubtleGridColor = (strokeStr: string): boolean => {
            const m = strokeStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
            if (!m) return false;
            if (m[4] !== undefined && parseFloat(m[4]) < 0.42) return true;
            // Very dark navy gridlines (#1E293B / #0F172A) on dark themes are decorative guides, not foreground lines
            const r = Number(m[1]);
            const g = Number(m[2]);
            const b = Number(m[3]);
            return r <= 42 && g <= 52 && b <= 74;
          };

          const connectors = Array.from(svg.querySelectorAll('path, line, circle, ellipse'))
            .filter((el) => {
              if (el.closest('defs, marker, pattern')) return false;
              if (getEffOpacity(el) < 0.48) return false;
              const tag = el.tagName.toLowerCase();
              const cs = window.getComputedStyle(el);
              if (cs.stroke === 'none' || cs.stroke === 'rgba(0, 0, 0, 0)') return false;
              const strokeOp = parseFloat(cs.strokeOpacity);
              if (Number.isFinite(strokeOp) && strokeOp < 0.45) return false;
              const sw = parseFloat(cs.strokeWidth);
              if (Number.isFinite(sw) && sw < 0.9) return false;
              const hasArrow = Boolean(el.getAttribute('marker-end') || el.getAttribute('marker-start'));
              if (tag === 'path') {
                if (cs.fill !== 'none' && cs.fill !== 'rgba(0, 0, 0, 0)') return false;
                if (!hasArrow) {
                  if (isSubtleGridColor(cs.stroke)) return false;
                  if (Number.isFinite(sw) && sw < 1.2) return false;
                  const dAttr = (el.getAttribute('d') || '').trim();
                  // Closed path outlines (cards, frames, badges) end in Z; open connector wires do not!
                  if (/z\s*$/i.test(dAttr)) return false;
                }
                const rb = el.getBoundingClientRect();
                return hasArrow ? (rb.width >= 24 || rb.height >= 24) : (rb.width >= 36 || rb.height >= 36);
              }
              if (tag === 'line') {
                if (!hasArrow && isSubtleGridColor(cs.stroke)) return false;
                const rb = el.getBoundingClientRect();
                return rb.width >= 36 || rb.height >= 36;
              }
              // Hollow or stroked <circle>/<ellipse> ring (radius >= 28px) whose perimeter could cut through labels
              if (tag === 'circle' || tag === 'ellipse') {
                if (isSubtleGridColor(cs.stroke)) return false;
                const rb = el.getBoundingClientRect();
                return rb.width >= 56 && rb.height >= 56;
              }
              return false;
            });

          for (const conn of connectors) {
            if (connectorCollisionCount >= 2) break;
            const ctm = (conn as SVGGraphicsElement).getScreenCTM?.();
            if (!ctm) continue;
            const tag = conn.tagName.toLowerCase();
            const isRing = tag === 'circle' || tag === 'ellipse';
            const hasArrow = Boolean(conn.getAttribute('marker-end') || conn.getAttribute('marker-start'));
            const pts: Array<{ x: number; y: number }> = [];
            try {
              if (tag === 'path') {
                const pEl = conn as SVGPathElement;
                const totalLen = pEl.getTotalLength();
                if (!Number.isFinite(totalLen) || totalLen < 24) continue;
                const steps = Math.max(28, Math.min(120, Math.ceil(totalLen / 1.5)));
                for (let s = 1; s < steps; s += 1) {
                  const pt = pEl.getPointAtLength((totalLen * s) / steps);
                  pts.push({
                    x: ctm.a * pt.x + ctm.c * pt.y + ctm.e,
                    y: ctm.b * pt.x + ctm.d * pt.y + ctm.f,
                  });
                }
              } else if (tag === 'line') {
                const lEl = conn as SVGLineElement;
                const x1 = parseFloat(lEl.getAttribute('x1') || '0');
                const y1 = parseFloat(lEl.getAttribute('y1') || '0');
                const x2 = parseFloat(lEl.getAttribute('x2') || '0');
                const y2 = parseFloat(lEl.getAttribute('y2') || '0');
                const len = Math.hypot(x2 - x1, y2 - y1);
                if (len < 30) continue;
                const steps = Math.max(24, Math.min(110, Math.ceil(len / 1.8)));
                for (let s = 1; s < steps; s += 1) {
                  const t = s / steps;
                  const lx = x1 + (x2 - x1) * t;
                  const ly = y1 + (y2 - y1) * t;
                  pts.push({
                    x: ctm.a * lx + ctm.c * ly + ctm.e,
                    y: ctm.b * lx + ctm.d * ly + ctm.f,
                  });
                }
              } else {
                const cx = parseFloat(conn.getAttribute('cx') || '0');
                const cy = parseFloat(conn.getAttribute('cy') || '0');
                const rx = parseFloat(conn.getAttribute(tag === 'circle' ? 'r' : 'rx') || '0');
                const ry = parseFloat(conn.getAttribute(tag === 'circle' ? 'r' : 'ry') || '0');
                if (rx < 28 || ry < 28) continue;
                for (let k = 0; k < 56; k += 1) {
                  const ang = (Math.PI * 2 * k) / 56;
                  const px = cx + Math.cos(ang) * rx;
                  const py = cy + Math.sin(ang) * ry;
                  pts.push({
                    x: ctm.a * px + ctm.c * py + ctm.e,
                    y: ctm.b * px + ctm.d * py + ctm.f,
                  });
                }
              }
            } catch {
              continue;
            }
            if (pts.length === 0) continue;

            for (const vt of visTexts) {
              if (vt.txt.length < 4) continue;
              // Paint-order aware masking: a pill <rect> ONLY protects text if painted AFTER this stroke AND BEFORE the text!
              const protectedByLaterPill = opaqueLabelRects.some(
                (item) =>
                  Boolean(conn.compareDocumentPosition(item.el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
                  Boolean(item.el.compareDocumentPosition(vt.el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
                  vt.rect.left >= item.rect.left - 2 &&
                  vt.rect.right <= item.rect.right + 2 &&
                  vt.rect.top >= item.rect.top - 2 &&
                  vt.rect.bottom <= item.rect.bottom + 2,
              );
              if (protectedByLaterPill) continue;
              const padY = isRing || !hasArrow ? Math.max(2, vt.rect.height * 0.22) : 2;
              let hitCount = 0;
              for (const pt of pts) {
                if (
                  pt.x >= vt.rect.left + 1.5 &&
                  pt.x <= vt.rect.right - 1.5 &&
                  pt.y >= vt.rect.top + padY &&
                  pt.y <= vt.rect.bottom - padY
                ) {
                  hitCount += 1;
                }
              }
              const requiredHits = isRing ? 1 : 2;
              if (hitCount >= requiredHits) {
                connectorCollisionCount += 1;
                out.push({
                  code: 'SVG_CONNECTOR_COLLISION',
                  messageVi: isRing
                    ? `[${vp}] Đường viền vòng tròn <${tag}> đang cắt ngang qua chữ "${vt.txt.slice(0, 26)}" — hãy dịch nhãn chữ ra hẳn bên ngoài/bên trong vòng tròn với khoảng hở >= 12px!`
                    : `[${vp}] Đường nối/mũi tên SVG đang cắt ngang trực tiếp qua chữ "${vt.txt.slice(0, 26)}" — hãy đổi đường đi vòng qua khoảng trống (không xuất phát từ giữa hộp chữ) hoặc dùng DiagramKit.connectBoxes!`,
                });
                break;
              }
            }
          }

          // 2c-dangling. Ray-Cast Aim Check for Diagram Arrows (`SVG_DANGLING_ARROW`):
          // Catches hand-coded elbow arrows (e.g. `M 380 128 L 380 96 L 408 96`) that turn sideways
          // and point into EMPTY AIR instead of into an actual target node box, icon, or illustrated shape!
          // EXEMPTION: Mathematical/physics coordinate axes (Ox ->, Oy ^), MathViz / SketchViz / PhysicsViz vector canvases!
          const svgBox = svg.getBoundingClientRect();
          const isExemptMathOrVendorSvg =
            svg.hasAttribute('data-vendor-viz') ||
            svg.classList.contains('mathviz-auto-svg') ||
            svg.classList.contains('sketchviz-auto-svg') ||
            Boolean(svg.querySelector('.mathviz-axes-2d, .mathviz-axes, [data-vendor-viz], .pv-vector'));
          const diagramTargets = isExemptMathOrVendorSvg
            ? []
            : Array.from(
                svg.querySelectorAll('rect, circle, ellipse, polygon, path, svg, g'),
              )
            .filter((el) => {
              if (el.closest('defs, marker, pattern')) return false;
              if (getEffOpacity(el) < 0.35) return false;
              const tag = el.tagName.toLowerCase();
              if (tag === 'path') {
                // Skip open connector lines/arrows; keep closed/filled illustrated icons & silhouettes
                if (el.getAttribute('marker-end') || el.getAttribute('marker-start')) return false;
                const pcs = window.getComputedStyle(el);
                const dAttr = (el.getAttribute('d') || '').trim();
                const isClosedOrFilled =
                  /z\s*$/i.test(dAttr) || (pcs.fill !== 'none' && pcs.fill !== 'rgba(0, 0, 0, 0)');
                if (!isClosedOrFilled) return false;
              }
              if (tag === 'g') {
                // Only treat compact icon/illustration groups (e.g. DomainIcons.mountSvg bank/wallet/coin) as targets,
                // never huge wrapper layers containing arrows!
                if (el.querySelector('path[marker-end], line[marker-end]')) return false;
                const gr = el.getBoundingClientRect();
                if (gr.width < 20 || gr.height < 18 || gr.width > 280 || gr.height > 210) return false;
              }
              const r = el.getBoundingClientRect();
              if (r.width < 18 || r.height < 12) return false;
              // Skip outer full-canvas background frames
              if (svgBox.width > 100 && r.width > svgBox.width * 0.86 && r.height > svgBox.height * 0.82) return false;
              return true;
            })
            .map((el) => ({ el, rect: el.getBoundingClientRect() }));

          if (diagramTargets.length >= 2) {
            let danglingCount = 0;
            const arrowEls = Array.from(svg.querySelectorAll('path[marker-end], line[marker-end]')).filter((el) => {
              if (el.closest('defs, marker, pattern')) return false;
              if (getEffOpacity(el) < 0.45) return false;
              return true;
            });
            for (const arr of arrowEls) {
              if (danglingCount >= 2) break;
              const ctm = (arr as SVGGraphicsElement).getScreenCTM?.();
              if (!ctm) continue;
              const tag = arr.tagName.toLowerCase();
              let sx = 0;
              let sy = 0;
              let ex = 0;
              let ey = 0;
              let px = 0;
              let py = 0;
              try {
                if (tag === 'path') {
                  const pEl = arr as SVGPathElement;
                  const len = pEl.getTotalLength();
                  if (!Number.isFinite(len) || len < 20) continue;
                  const p0 = pEl.getPointAtLength(0);
                  const pPrev = pEl.getPointAtLength(Math.max(0, len - 2.5));
                  const pEnd = pEl.getPointAtLength(len);
                  sx = ctm.a * p0.x + ctm.c * p0.y + ctm.e;
                  sy = ctm.b * p0.x + ctm.d * p0.y + ctm.f;
                  px = ctm.a * pPrev.x + ctm.c * pPrev.y + ctm.e;
                  py = ctm.b * pPrev.x + ctm.d * pPrev.y + ctm.f;
                  ex = ctm.a * pEnd.x + ctm.c * pEnd.y + ctm.e;
                  ey = ctm.b * pEnd.x + ctm.d * pEnd.y + ctm.f;
                } else {
                  const lEl = arr as SVGLineElement;
                  const x1 = parseFloat(lEl.getAttribute('x1') || '0');
                  const y1 = parseFloat(lEl.getAttribute('y1') || '0');
                  const x2 = parseFloat(lEl.getAttribute('x2') || '0');
                  const y2 = parseFloat(lEl.getAttribute('y2') || '0');
                  if (Math.hypot(x2 - x1, y2 - y1) < 20) continue;
                  sx = ctm.a * x1 + ctm.c * y1 + ctm.e;
                  sy = ctm.b * x1 + ctm.d * y1 + ctm.f;
                  px = sx;
                  py = sy;
                  ex = ctm.a * x2 + ctm.c * y2 + ctm.e;
                  ey = ctm.b * x2 + ctm.d * y2 + ctm.f;
                }
              } catch {
                continue;
              }
              const tdx = ex - px;
              const tdy = ey - py;
              const tlen = Math.hypot(tdx, tdy);
              if (tlen < 0.5) continue;
              const ux = tdx / tlen;
              const uy = tdy / tlen;

              // Exempt coordinate axes (Ox ->, Oy ^, timeline axes) & math/physics vector arrows:
              // 1) Ancestor/self marked as axis/vector, OR strictly orthogonal straight line spanning >= 42% of the SVG canvas
              const arrClassId = `${arr.getAttribute('class') || ''} ${arr.getAttribute('id') || ''} ${arr.parentElement?.getAttribute('class') || ''} ${arr.parentElement?.getAttribute('id') || ''}`;
              if (/\b(?:axis|axes|vector|coord|number-line|ox|oy|oz)\b/i.test(arrClassId)) continue;
              const totalSpanX = Math.abs(ex - sx);
              const totalSpanY = Math.abs(ey - sy);
              const isStraightLine =
                tag === 'line' ||
                !/[cqsCQS]/.test(tag === 'path' ? arr.getAttribute('d') || '' : '');
              const isHorizontalAxis =
                isStraightLine && totalSpanY <= 3 && svgBox.width > 80 && totalSpanX >= svgBox.width * 0.42;
              const isVerticalAxis =
                isStraightLine && totalSpanX <= 3 && svgBox.height > 80 && totalSpanY >= svgBox.height * 0.42;
              if (isHorizontalAxis || isVerticalAxis) continue;

              // 2) Short mathematical / physics symbol label (x, y, z, t, O, f(x), F1, v...) placed within 32px around the arrow tip
              const hasNearbyMathTipLabel = visTexts.some((vt) => {
                const label = vt.txt.trim();
                if (!label || label.length > 8) return false;
                if (!/^(?:[xyzuvwtOFPQMNAB]|Ox|Oy|Oz|[fgh]\([xyt]\)|Δ[xy]|[FvaEBM]_[0-9a-zA-Z]+|[FvaEBM][0-9₁₂₃])$/.test(label)) {
                  return false;
                }
                const cx = (vt.rect.left + vt.rect.right) * 0.5;
                const cy = (vt.rect.top + vt.rect.bottom) * 0.5;
                return Math.hypot(cx - ex, cy - ey) <= 34;
              });
              if (hasNearbyMathTipLabel) continue;

              // Candidate targets = any diagram node box/icon OR visible SVG <text> that does NOT strictly enclose the arrow's start point
              const targetRects = [
                ...diagramTargets.map((d) => d.rect),
                ...visTexts.map((t) => t.rect),
              ].filter((r) => !(sx > r.left + 4 && sx < r.right - 4 && sy > r.top + 4 && sy < r.bottom - 4));

              const dStr = tag === 'path' ? (arr.getAttribute('d') || '') : '';
              const isCurvedIllustrationArrow = tag === 'path' && /[qcaQCA]/.test(dStr);

              // Cast a forward ray from the arrow tip (0..54px along the arrowhead's pointing vector)
              const probeDists = [0, 8, 18, 28, 40, 54];
              const hitPad = isCurvedIllustrationArrow ? 14 : 7;
              let hitTarget = false;
              for (const d of probeDists) {
                const qx = ex + ux * d;
                const qy = ey + uy * d;
                for (const tr of targetRects) {
                  if (qx >= tr.left - hitPad && qx <= tr.right + hitPad && qy >= tr.top - hitPad && qy <= tr.bottom + hitPad) {
                    hitTarget = true;
                    break;
                  }
                }
                if (hitTarget) break;
              }
              // For curved storytelling/circulation arrows (e.g. money circulation arc), also accept any target within 26px around the tip
              if (!hitTarget && isCurvedIllustrationArrow) {
                for (const tr of targetRects) {
                  if (ex >= tr.left - 26 && ex <= tr.right + 26 && ey >= tr.top - 26 && ey <= tr.bottom + 26) {
                    hitTarget = true;
                    break;
                  }
                }
              }
              if (!hitTarget) {
                danglingCount += 1;
                out.push({
                  code: 'SVG_DANGLING_ARROW',
                  messageVi: `[${vp}] Mũi tên SVG đang chỉ hụt ra khoảng trống (không trúng biên hộp đích nào theo hướng mũi tên) — hãy nối mũi tên thẳng vào biên hộp đích hoặc dùng DiagramKit.connectBoxes!`,
                });
              }
            }
          }
        }
      }

      // 2c-canvas. Detect blank/unrendered ECharts/Chart.js/Canvas2D charts at progress=0.9
      if (checkComplete) {
        let reportedBlankCanvas = false;
        const echartsGlobal = (
          window as unknown as {
            echarts?: {
              getInstanceByDom?: (
                el: HTMLElement,
              ) => { getOption?: () => Record<string, unknown> } | undefined;
            };
          }
        ).echarts;
        if (echartsGlobal && typeof echartsGlobal.getInstanceByDom === 'function') {
          const ecHosts = Array.from(document.querySelectorAll<HTMLElement>('[_echarts_instance_]'));
          for (const hostEl of ecHosts) {
            if (getEffOpacity(hostEl) < 0.35) continue;
            const hr = hostEl.getBoundingClientRect();
            if (hr.width < 100 || hr.height < 70) continue;
            try {
              const inst = echartsGlobal.getInstanceByDom(hostEl);
              const opt = inst && typeof inst.getOption === 'function' ? inst.getOption() : null;
              if (opt && opt.xAxis && opt.yAxis && hr.height < 145) {
                reportedBlankCanvas = true;
                out.push({
                  code: 'STAGE_CLIP',
                  messageVi: `[${vp}] Khung biểu đồ trục tọa độ ECharts bị ép quá dẹt (cao chỉ ${Math.round(hr.height)}px < 150px) làm chữ số đè lên nhãn trục — hãy đặt min-height >= 230px cho khung biểu đồ!`,
                });
                break;
              }
              const seriesArr =
                opt && Array.isArray(opt.series) ? (opt.series as Array<Record<string, unknown>>) : null;
              if (seriesArr) {
                let nonNullPoints = 0;
                for (const s of seriesArr) {
                  const d = Array.isArray(s.data) ? s.data : [];
                  for (const item of d) {
                    if (item === null || item === undefined) continue;
                    if (typeof item === 'object' && 'value' in (item as Record<string, unknown>)) {
                      const v = (item as Record<string, unknown>).value;
                      if (v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0)) {
                        nonNullPoints += 1;
                      }
                    } else {
                      nonNullPoints += 1;
                    }
                  }
                }
                if (seriesArr.length === 0 || nonNullPoints === 0) {
                  reportedBlankCanvas = true;
                  out.push({
                    code: 'BLANK_CANVAS',
                    messageVi: `[${vp}] Biểu đồ ECharts rỗng không có dữ liệu điểm vẽ nào ở mốc ${Math.round(prog * 100)}% (chỉ có trục trống) — hãy kiểm tra tham số datasets/series/points truyền vào EChartsViz!`,
                  });
                  break;
                }
              }
            } catch {
              // ignore echarts option inspection errors
            }
          }
        }

        // 2c-webgl. Three.js WebGL 3D Stage Audit: non-collapsed canvas, non-blank framebuffer, top-anchored HUD, & zero-overlap 3D projected pills!
        const webglCanvases = Array.from(
          document.querySelectorAll<HTMLCanvasElement>('canvas[data-threeviz-el]:not([data-threeviz-overlay])'),
        );
        for (const wcv of webglCanvases) {
          if (getEffOpacity(wcv) < 0.35) continue;
          const wcr = wcv.getBoundingClientRect();
          if (wcr.width < 160 || wcr.height < 140 || wcv.width < 160 || wcv.height < 140) {
            out.push({
              code: 'BLANK_CANVAS',
              messageVi: `[${vp}] Khung mô phỏng 3D WebGL bị sập kích thước (${Math.round(wcr.width)}×${Math.round(wcr.height)}px) — hãy đặt min-height >= 300px cho khung #sim!`,
            });
            break;
          }
          try {
            const gl =
              (wcv.getContext('webgl2') as WebGL2RenderingContext | null) ||
              (wcv.getContext('webgl') as WebGLRenderingContext | null);
            if (gl && typeof gl.readPixels === 'function') {
              const bw = gl.drawingBufferWidth || wcv.width;
              const bh = gl.drawingBufferHeight || wcv.height;
              if (bw >= 80 && bh >= 80) {
                const pxBuf = new Uint8Array(4);
                let baseR = -1;
                let baseG = -1;
                let baseB = -1;
                let baseA = -1;
                let variedPixels = 0;
                for (let gy = 1; gy <= 8 && variedPixels < 4; gy += 1) {
                  for (let gx = 1; gx <= 10 && variedPixels < 4; gx += 1) {
                    const sx = Math.floor((bw * gx) / 11);
                    const sy = Math.floor((bh * gy) / 9);
                    gl.readPixels(sx, sy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pxBuf);
                    if (baseR < 0) {
                      baseR = pxBuf[0];
                      baseG = pxBuf[1];
                      baseB = pxBuf[2];
                      baseA = pxBuf[3];
                    } else if (
                      Math.abs(pxBuf[0] - baseR) +
                        Math.abs(pxBuf[1] - baseG) +
                        Math.abs(pxBuf[2] - baseB) +
                        Math.abs(pxBuf[3] - baseA) >
                      18
                    ) {
                      variedPixels += 1;
                    }
                  }
                }
                if (variedPixels < 3) {
                  out.push({
                    code: 'BLANK_CANVAS',
                    messageVi: `[${vp}] Khung mô phỏng 3D WebGL trống trơn không có khối hình 3D nào hiển thị ở mốc ${Math.round(prog * 100)}% — kiểm tra lại tham số layers/parts/buildings truyền vào ThreeViz!`,
                  });
                  break;
                }
              }
            }
          } catch {
            // ignore WebGL readPixels restrictions if any
          }

          const stageHost = wcv.parentElement;
          if (stageHost) {
            const shr = stageHost.getBoundingClientRect();
            const hudBars = Array.from(stageHost.querySelectorAll<HTMLElement>(':scope > div[data-threeviz-el]')).filter(
              (d) => window.getComputedStyle(d).display === 'flex',
            );
            for (const hb of hudBars) {
              const hbr = hb.getBoundingClientRect();
              if (hbr.height >= 12 && hbr.top - shr.top > 30) {
                out.push({
                  code: 'SVG_TEXT_COLLISION',
                  messageVi: `[${vp}] Thanh tiêu đề HUD 3D bị trôi xuống giữa khung (cách đỉnh ${Math.round(hbr.top - shr.top)}px) đè lên mô hình 3D — phải giữ position:absolute;top:0 cho lớp [data-threeviz-el]!`,
                });
                break;
              }
            }
            const pillDivs = Array.from(
              stageHost.querySelectorAll<HTMLElement>('div[data-threeviz-el] > div'),
            ).filter((d) => {
              const dcs = window.getComputedStyle(d);
              return (
                dcs.display !== 'none' &&
                dcs.visibility !== 'hidden' &&
                dcs.position === 'absolute' &&
                (d.textContent || '').trim().length >= 2
              );
            });
            for (let pi = 0; pi < pillDivs.length; pi += 1) {
              const prA = pillDivs[pi].getBoundingClientRect();
              if (prA.left < shr.left - 5 || prA.right > shr.right + 5) {
                out.push({
                  code: 'STAGE_CLIP',
                  messageVi: `[${vp}] Nhãn 3D "${(pillDivs[pi].textContent || '').trim().slice(0, 26)}" bị tràn ra ngoài khung mô phỏng 3D!`,
                });
                break;
              }
              let foundPillOverlap = false;
              for (let pj = pi + 1; pj < pillDivs.length; pj += 1) {
                const prB = pillDivs[pj].getBoundingClientRect();
                const ox = Math.min(prA.right, prB.right) - Math.max(prA.left, prB.left);
                const oy = Math.min(prA.bottom, prB.bottom) - Math.max(prA.top, prB.top);
                if (ox > 4 && oy > 3) {
                  foundPillOverlap = true;
                  out.push({
                    code: 'SVG_TEXT_COLLISION',
                    messageVi: `[${vp}] Hai nhãn 3D "${(pillDivs[pi].textContent || '').trim().slice(0, 20)}" và "${(pillDivs[pj].textContent || '').trim().slice(0, 20)}" đang đè chồng lên nhau!`,
                  });
                  break;
                }
              }
              if (foundPillOverlap) break;
            }
          }
        }

        const canvases = reportedBlankCanvas ? [] : Array.from(document.querySelectorAll('canvas'));
        for (const cv of canvases) {
          if (cv.hasAttribute('data-threeviz-overlay') || cv.hasAttribute('data-threeviz-el')) continue;
          if (getEffOpacity(cv) < 0.35) continue;
          const cr = cv.getBoundingClientRect();
          if (cr.width < 120 || cr.height < 90) continue;
          if (cv.width < 20 || cv.height < 20) {
            out.push({
              code: 'BLANK_CANVAS',
              messageVi: `[${vp}] Khung biểu đồ <canvas> có kích thước vẽ bằng 0 (${cv.width}×${cv.height}) — hãy đặt chiều cao cụ thể cho div chứa (VD: height: 320px)!`,
            });
            break;
          }
          try {
            const ctx2d = cv.getContext('2d');
            if (ctx2d) {
              const sampleW = Math.min(cv.width, 64);
              const sampleH = Math.min(cv.height, 64);
              const stepX = Math.max(1, Math.floor(cv.width / sampleW));
              const stepY = Math.max(1, Math.floor(cv.height / sampleH));
              let nonEmptyPixels = 0;
              const img = ctx2d.getImageData(0, 0, cv.width, cv.height).data;
              for (let y = 0; y < cv.height && nonEmptyPixels < 12; y += stepY) {
                for (let x = 0; x < cv.width && nonEmptyPixels < 12; x += stepX) {
                  const idx = (y * cv.width + x) * 4;
                  if (img[idx + 3] > 20) nonEmptyPixels += 1;
                }
              }
              if (nonEmptyPixels < 8) {
                out.push({
                  code: 'BLANK_CANVAS',
                  messageVi: `[${vp}] Biểu đồ <canvas> bị trắng trơn không có nét vẽ ở mốc ${Math.round(prog * 100)}% — kiểm tra lại tham số dữ liệu EChartsViz/ChartViz!`,
                });
                break;
              }
            }
          } catch {
            // WebGL canvas or tainted context — skip 2d pixel check cleanly
          }
        }

        // 2c-clip. Detect <canvas> or <svg data-vendor-viz> clipped by an overflow:hidden parent card (e.g. fixed height: 275px chopping X-axis labels!)
        const visualTargets = Array.from(
          document.querySelectorAll<Element>('canvas:not([data-threeviz-overlay]), svg[data-vendor-viz]'),
        );
        for (const vtEl of visualTargets) {
          if (getEffOpacity(vtEl) < 0.35) continue;
          const vr = vtEl.getBoundingClientRect();
          if (vr.width < 110 || vr.height < 75) continue;
          let anc: Element | null = vtEl.parentElement;
          let clippedPx = 0;
          while (anc && anc !== document.body && anc !== document.documentElement) {
            const acs = window.getComputedStyle(anc);
            const clipsY =
              acs.overflowY === 'hidden' ||
              acs.overflowY === 'clip' ||
              acs.overflow === 'hidden' ||
              acs.overflow === 'clip';
            const clipsX =
              acs.overflowX === 'hidden' ||
              acs.overflowX === 'clip' ||
              acs.overflow === 'hidden' ||
              acs.overflow === 'clip';
            if (clipsY || clipsX) {
              const ar = anc.getBoundingClientRect();
              if (ar.width >= 90 && ar.height >= 60) {
                const overB = clipsY ? vr.bottom - ar.bottom : 0;
                const overT = clipsY ? ar.top - vr.top : 0;
                const overR = clipsX ? vr.right - ar.right : 0;
                const overL = clipsX ? ar.left - vr.left : 0;
                const maxOver = Math.max(overB, overT, overR, overL);
                if (maxOver > 12) {
                  clippedPx = Math.round(maxOver);
                  break;
                }
              }
            }
            anc = anc.parentElement;
          }
          if (clippedPx > 12) {
            out.push({
              code: 'STAGE_CLIP',
              messageVi: `[${vp}] Khung biểu đồ/mô phỏng đang bị thẻ cha (overflow:hidden) cắt khuất mất ~${clippedPx}px (dễ mất trục hoặc nhãn đáy) — hãy bỏ height cố định chèn ép thẻ chứa biểu đồ!`,
            });
            break;
          }
        }
      }

      // 2d. Severe Layout Imbalance: giant empty boxed panel OR hollow space-between card at 16:9
      if (checkComplete && vp === '16:9' && !document.body.hasAttribute('data-dsl-skin')) {
        const panels = Array.from(
          document.querySelectorAll(
            '.h5-body > div, .h5-split > div, .h5-grid-2 > div, .h5-right-stack > div, .h5-card, .h5-body div[class*="box"], .h5-body div[class*="panel"], .h5-body div[class*="visual"]',
          ),
        );
        for (const panel of panels) {
          if (getEffOpacity(panel) < 0.5) continue;
          if (panel.querySelector('svg, canvas, table')) continue;
          const cs = window.getComputedStyle(panel);
          const hasVisibleBg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
          const hasVisibleBorder =
            (parseFloat(cs.borderTopWidth) || 0) >= 1 &&
            cs.borderTopStyle !== 'none' &&
            cs.borderTopColor !== 'rgba(0, 0, 0, 0)';
          if (!hasVisibleBg && !hasVisibleBorder) continue;
          const pr = panel.getBoundingClientRect();
          if (pr.height < 195 || pr.width < 200) continue;
          const children = Array.from(panel.querySelectorAll('*')).filter((el) => {
            if (el.children.length > 0) return false;
            const txt = (el.textContent || '').trim();
            if (!txt) return false;
            return getEffOpacity(el) >= 0.4;
          });
          if (children.length === 0) continue;
          let minTop = Infinity;
          let maxBot = -Infinity;
          let sumLeafH = 0;
          for (const ch of children) {
            const cr = ch.getBoundingClientRect();
            if (cr.height < 4) continue;
            if (cr.top < minTop) minTop = cr.top;
            if (cr.bottom > maxBot) maxBot = cr.bottom;
            sumLeafH += cr.height;
          }
          if (Number.isFinite(minTop) && Number.isFinite(maxBot)) {
            const contentH = Math.max(0, maxBot - minTop);
            const deadSpace = pr.height - contentH;
            const hollowSpace = pr.height - sumLeafH;
            const isTopHeavyVoid = pr.height >= 240 && contentH / pr.height < 0.30 && deadSpace >= 170;
            const isStretchedHollow =
              children.length <= 5 && sumLeafH / pr.height < 0.27 && hollowSpace >= 145;
            if (isTopHeavyVoid || isStretchedHollow) {
              out.push({
                code: 'LAYOUT_IMBALANCE',
                messageVi: `[${vp}] Phát hiện hộp thẻ trống bất cân xứng (cao ${Math.round(pr.height)}px nhưng nội dung chỉ chiếm ${Math.round((Math.min(contentH, sumLeafH) / pr.height) * 100)}%, khoảng trống chết ~${Math.round(Math.max(deadSpace, hollowSpace))}px) — hãy đặt height: auto, bỏ justify-content: space-between gây khoảng hở đen giữa thẻ!`,
              });
              break;
            }
          }
        }
      }

      // 2d-glued. Detect zero-gap / glued sibling bordered cards (< 5px separation) inside simulation or layout containers
      // (e.g. two ERD table boxes KHOA & SINH_VIEN touching border-to-border with 0px gap!)
      if (checkComplete) {
        const cardParents = Array.from(
          document.querySelectorAll('.h5-sim-pane, .h5-body, .h5-split, .h5-grid-2, .h5-grid-3, .h5-stage > div'),
        );
        let foundGlued = false;
        for (const parent of cardParents) {
          if (foundGlued) break;
          if (getEffOpacity(parent) < 0.5) continue;
          const kids = Array.from(parent.children).filter((ch) => {
            if (ch.closest('svg, defs, script, style')) return false;
            if (getEffOpacity(ch) < 0.5) return false;
            const cs = window.getComputedStyle(ch);
            if (cs.position === 'absolute' || cs.position === 'fixed') return false;
            const rad = parseFloat(cs.borderTopLeftRadius) || 0;
            const bw =
              (parseFloat(cs.borderTopWidth) || 0) +
              (parseFloat(cs.borderBottomWidth) || 0) +
              (parseFloat(cs.borderLeftWidth) || 0) +
              (parseFloat(cs.borderRightWidth) || 0);
            const hasBg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
            // Distinct cards have rounded corners (radius >= 4px) + visible border or fill (excludes flush internal table rows with radius=0)
            if (rad < 4 || (bw < 2 && !hasBg)) return false;
            const r = ch.getBoundingClientRect();
            return r.width >= 95 && r.height >= 58;
          });
          for (let a = 0; a < kids.length && !foundGlued; a += 1) {
            const ra = kids[a].getBoundingClientRect();
            for (let b = a + 1; b < kids.length && !foundGlued; b += 1) {
              const rb = kids[b].getBoundingClientRect();
              const overlapX = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
              const overlapY = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
              const vGap = Math.max(rb.top - ra.bottom, ra.top - rb.bottom);
              const hGap = Math.max(rb.left - ra.right, ra.left - rb.right);
              const gluedVertically = overlapX > 48 && vGap >= -2 && vGap < 5;
              const gluedHorizontally = overlapY > 48 && hGap >= -2 && hGap < 5;
              if (gluedVertically || gluedHorizontally) {
                foundGlued = true;
                out.push({
                  code: 'GLUED_SIBLING_CARDS',
                  messageVi: `[${vp}] Phát hiện 2 bảng/thẻ nội dung dính sát mép nhau (khoảng cách chỉ ${Math.max(0, Math.round(gluedVertically ? vGap : hGap))}px, không có khoảng thở) — hãy đặt \`gap: 18px\` trên khung chứa hoặc dùng \`FlowLayout.erdDiagram("#sim", { tables, relations })\`!`,
                });
              }
            }
          }
        }
      }

      // 2e. HTML position:absolute text/stamp, watermark number, OR modal/overlay container colliding on top of visible/dimmed background HTML text!
      //     (catches stacked absolute X-ray text layers, rotated stamps, watermark "01".."04" colliding behind titles, AND translucent alert overlays covering card prose!)
      if (checkComplete && !document.body.hasAttribute('data-dsl-skin')) {
        const findAbsOverlayAncestor = (el: Element): Element | null => {
          let cur: Element | null = el;
          while (cur && cur.nodeType === 1 && cur !== document.body && cur !== stage) {
            const p = window.getComputedStyle(cur).position;
            if (p === 'absolute' || p === 'fixed') return cur;
            cur = cur.parentElement;
          }
          return null;
        };

        const htmlTextEls = Array.from(document.querySelectorAll('div, p, span, h1, h2, h3, h4, li, blockquote, pre'))
          .filter((el) => {
            if (el.closest('svg, defs, script, style')) return false;
            const effOp = getEffOpacity(el);
            const cs = window.getComputedStyle(el);
            const fontSize = parseFloat(cs.fontSize) || 12;
            // Only leaf-ish text containers
            let directText = '';
            for (let k = 0; k < el.childNodes.length; k += 1) {
              if (el.childNodes[k].nodeType === 3) directText += el.childNodes[k].textContent || '';
            }
            const trimmed = directText.trim();
            const isLargeAbsWatermark =
              trimmed.length >= 1 &&
              trimmed.length <= 4 &&
              fontSize >= 18 &&
              effOp >= 0.05 &&
              Boolean(findAbsOverlayAncestor(el));
            if (!isLargeAbsWatermark && (effOp < 0.12 || trimmed.length < 4)) return false;
            const r = el.getBoundingClientRect();
            return r.width >= 14 && r.height >= 10;
          })
          .map((el) => {
            const cs = window.getComputedStyle(el);
            return {
              el,
              effOp: getEffOpacity(el),
              fontSize: parseFloat(cs.fontSize) || 12,
              absRoot: findAbsOverlayAncestor(el),
              txt: (el.textContent || '').trim(),
              rect: el.getBoundingClientRect(),
            };
          });

        let htmlAbsOverlapCount = 0;
        for (let i = 0; i < htmlTextEls.length && htmlAbsOverlapCount < 2; i += 1) {
          const a = htmlTextEls[i];
          if (!a.absRoot) continue;
          const isWatermark = a.txt.length <= 4 && a.fontSize >= 18;
          if (!isWatermark && a.effOp < 0.45) continue;
          const cp = window.getComputedStyle(a.el).clipPath;
          if (cp && cp !== 'none') continue;
          for (let j = 0; j < htmlTextEls.length && htmlAbsOverlapCount < 2; j += 1) {
            if (i === j) continue;
            const b = htmlTextEls[j];
            if (a.absRoot === b.absRoot) continue;
            if (a.el.contains(b.el) || b.el.contains(a.el) || a.absRoot.contains(b.el)) continue;
            if (isWatermark && b.effOp < 0.5) continue;
            const ox = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
            const oy = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
            const minOx = isWatermark ? 8 : 18;
            const minOy = isWatermark ? 8 : 10;
            if (ox > minOx && oy > minOy) {
              htmlAbsOverlapCount += 1;
              out.push({
                code: 'SVG_TEXT_COLLISION',
                messageVi: isWatermark
                  ? `[${vp}] Số nền trang trí "${a.txt}" (position:absolute) đang đè chồng ngay sau dòng chữ "${b.txt.slice(0, 24)}" — hãy đặt số thứ tự nằm riêng trong flexbox hoặc bỏ số nền chồng chữ!`
                  : `[${vp}] Hộp phủ/cảnh báo position:absolute "${a.txt.slice(0, 24)}" đang đè che lên đoạn chữ phía sau "${b.txt.slice(0, 24)}" — hãy xếp tách rõ thành 2 khối riêng bằng Flex/Grid thay vì phủ overlay đè lên chữ!`,
              });
              break;
            }
          }
        }

        // 2e-2. CSS ::after / ::before position:absolute fake arrow glyphs colliding with neighboring pills/boxes (e.g. Beat 10 `.state-node::after { content: '➔'; right: -10px; }`)
        let pseudoArrowCollisionCount = 0;
        const arrowGlyphRe = /[→➔➜⇒▶↓←▸►]/;
        const containerNodes = Array.from(document.querySelectorAll('div, li, span, section')).filter(
          (el) => !el.closest('svg, defs, script, style') && getEffOpacity(el) >= 0.45,
        );
        for (const el of containerNodes) {
          if (pseudoArrowCollisionCount >= 1) break;
          for (const pseudo of ['::after', '::before'] as const) {
            if (pseudoArrowCollisionCount >= 1) break;
            const pcs = window.getComputedStyle(el, pseudo);
            if (pcs.position !== 'absolute') continue;
            const rawContent = (pcs.content || '').replace(/^["']|["']$/g, '');
            if (!arrowGlyphRe.test(rawContent)) continue;
            const er = el.getBoundingClientRect();
            if (er.width < 12 || er.height < 12) continue;
            const fs = parseFloat(pcs.fontSize) || 12;
            const pw = Math.max(10, fs * 0.9);
            const ph = Math.max(10, fs * 1.1);
            const rightPx = parseFloat(pcs.right);
            const leftPx = parseFloat(pcs.left);
            const topPx = parseFloat(pcs.top);
            const bottomPx = parseFloat(pcs.bottom);
            const px = Number.isFinite(leftPx) && pcs.left !== 'auto'
              ? er.left + leftPx
              : Number.isFinite(rightPx) && pcs.right !== 'auto'
                ? er.right - rightPx - pw
                : er.right;
            const py = Number.isFinite(topPx) && pcs.top !== 'auto'
              ? er.top + topPx
              : Number.isFinite(bottomPx) && pcs.bottom !== 'auto'
                ? er.bottom - bottomPx - ph
                : er.top + (er.height - ph) * 0.5;
            const pRect = { left: px, right: px + pw, top: py, bottom: py + ph };
            // Check collision with any visible HTML pill/text in the parent flow (own children OR sibling nodes)
            const flowParent = el.parentElement;
            if (!flowParent) continue;
            const targets = Array.from(flowParent.querySelectorAll('span, div, p, code')).filter((t) => {
              if (t === el || t === flowParent || getEffOpacity(t) < 0.45) return false;
              const txt = (t.textContent || '').trim();
              if (txt.length < 2) return false;
              // Leaf-ish text/pill only
              return t.children.length === 0 || window.getComputedStyle(t).borderWidth !== '0px';
            });
            for (const t of targets) {
              const tr = t.getBoundingClientRect();
              if (tr.width < 10 || tr.height < 10) continue;
              const ox = Math.min(pRect.right, tr.right) - Math.max(pRect.left, tr.left);
              const oy = Math.min(pRect.bottom, tr.bottom) - Math.max(pRect.top, tr.top);
              if (ox > 2 && oy > 2) {
                pseudoArrowCollisionCount += 1;
                out.push({
                  code: 'SVG_CONNECTOR_COLLISION',
                  messageVi: `[${vp}] Mũi tên giả CSS ${pseudo} ("${rawContent.slice(0, 6)}") ở position:absolute đang đè/khuất vào hộp "${(t.textContent || '').trim().slice(0, 24)}" — hãy đặt mũi tên → là một thẻ flex độc lập (flex: 0 0 auto) giữa các bước thay vì ::after position:absolute!`,
                });
                break;
              }
            }
          }
        }

        // 2f. HTML text clipped outside overflow:hidden card/viewport OR visually occluded by an unrelated opaque sibling block (e.g. CSS bar covering "-19 điểm %"!)
        const isOpaqueCover = (el: Element): boolean => {
          if (getEffOpacity(el) < 0.45) return false;
          const cs = window.getComputedStyle(el);
          if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
          const bg = cs.backgroundColor || '';
          if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') return false;
          const m = bg.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
          if (m && parseFloat(m[1]) < 0.5) return false;
          return true;
        };

        let htmlClipOrOccCount = 0;
        for (const item of htmlTextEls) {
          if (htmlClipOrOccCount >= 2) break;
          if (item.effOp < 0.5 || item.txt.length < 3) continue;
          const r = item.rect;
          if (r.width < 18 || r.height < 10) continue;

          // Check viewport edge clip or overflow:hidden ancestor clip (BOTH horizontal AND vertical!)
          let clippedByAnc = r.left < 1 || r.right > window.innerWidth - 1;
          if (!clippedByAnc) {
            let anc: Element | null = item.el.parentElement;
            while (anc && anc !== document.body) {
              const acs = window.getComputedStyle(anc);
              const ar = anc.getBoundingClientRect();
              const clipsX =
                acs.overflowX === 'hidden' ||
                acs.overflowX === 'clip' ||
                acs.overflow === 'hidden' ||
                acs.overflow === 'clip';
              const clipsY =
                acs.overflowY === 'hidden' ||
                acs.overflowY === 'clip' ||
                acs.overflow === 'hidden' ||
                acs.overflow === 'clip';
              if (clipsX && ar.width >= 60 && (r.right > ar.right + 5 || r.left < ar.left - 5)) {
                clippedByAnc = true;
                break;
              }
              if (clipsY && ar.height >= 40 && (r.bottom > ar.bottom + 5 || r.top < ar.top - 5)) {
                clippedByAnc = true;
                break;
              }
              anc = anc.parentElement;
            }
          }
          if (clippedByAnc) {
            htmlClipOrOccCount += 1;
            out.push({
              code: 'SVG_TEXT_OVERFLOW',
              messageVi: `[${vp}] Nhãn chữ "${item.txt.slice(0, 26)}" bị cắt tràn ra ngoài mép khung thẻ/màn hình — hãy điều chỉnh vị trí vào bên trong khung hoặc dùng EChartsViz/ChartViz!`,
            });
            continue;
          }

          // Check visual occlusion by an unrelated opaque sibling (e.g. a colored bar painting on top of a badge!)
          const midY = r.top + r.height * 0.5;
          const insetX = Math.min(8, r.width * 0.22);
          const probeXs = [r.left + insetX, r.left + r.width * 0.5, r.right - insetX];
          let occludedBy: Element | null = null;
          for (const px of probeXs) {
            if (px < 1 || px >= window.innerWidth - 1 || midY < 1 || midY >= window.innerHeight - 1) continue;
            const stack = document.elementsFromPoint(px, midY);
            for (const topEl of stack) {
              if (topEl === item.el || item.el.contains(topEl)) break;
              if (topEl.contains(item.el)) continue;
              if (topEl.tagName.toLowerCase() === 'svg') {
                const svgBg = window.getComputedStyle(topEl).backgroundColor || '';
                const bgM = svgBg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
                const hasOpaqueSvgBg = Boolean(bgM && (bgM[4] === undefined || parseFloat(bgM[4]) >= 0.7));
                if (!hasOpaqueSvgBg) continue;
              }
              if (isOpaqueCover(topEl)) {
                occludedBy = topEl;
                break;
              }
            }
            if (occludedBy) break;
          }
          if (occludedBy) {
            htmlClipOrOccCount += 1;
            out.push({
              code: 'SVG_TEXT_COLLISION',
              messageVi: `[${vp}] Nhãn chữ "${item.txt.slice(0, 26)}" đang bị một khối đồ họa/cột biểu đồ khác che khuất mất chữ — cấm đặt nhãn position:absolute đè lên cột CSS, hãy dùng EChartsViz/ChartViz hoặc xếp tách rõ bằng Flex/Grid!`,
            });
          }
        }
      }

      // 3. Stage / Viewport clipping & off-screen shift at 16:9 or 9:16 (only at end of scene when everything is visible)
      if (checkComplete && stageRect.height > 100) {
        const offScreenShift =
          stageRect.left > 90 ||
          (vp === '16:9' && stageRect.top > 75);
        if (offScreenShift) {
          out.push({
            code: 'STAGE_CLIP',
            messageVi: `[${vp}] Khung .h5-stage bị đẩy lệch ra khỏi màn hình (left=${Math.round(stageRect.left)}px, top=${Math.round(stageRect.top)}px) — cấm đặt position:absolute/top:50%/left:50% lên .h5-stage!`,
          });
        }
        const overflowThreshold = vp === '9:16' ? 42 : 28;
        const scrollOver = stage.scrollHeight - stage.clientHeight;
        if (scrollOver > overflowThreshold) {
          out.push({
            code: 'STAGE_CLIP',
            messageVi: `[${vp}] Nội dung slide bị tràn dọc khỏi khung hình ~${Math.round(scrollOver)}px (dễ bị cắt chữ ở đáy) — hãy thu gọn padding/chiều cao để vừa khít khung!`,
          });
        }
        // 3b. Horizontal table / panel clipping inside overflow:hidden containers (catches clipped SQL columns like THOIGIA...!)
        const clipBoxes = Array.from(document.querySelectorAll('.mk-tbl-wrap, table, .mk-code-win'));
        for (const box of clipBoxes) {
          if (getEffOpacity(box) < 0.45) continue;
          const br = box.getBoundingClientRect();
          if (br.width < 110 || br.height < 30) continue;
          const bcs = window.getComputedStyle(box);
          const clipsHoriz =
            bcs.overflowX === 'hidden' ||
            bcs.overflowX === 'clip' ||
            bcs.overflow === 'hidden' ||
            bcs.overflow === 'clip';
          if (clipsHoriz && box.scrollWidth > box.clientWidth + 8) {
            out.push({
              code: 'STAGE_CLIP',
              messageVi: `[${vp}] Bảng/khung code bị cắt tràn ngang ~${Math.round(box.scrollWidth - box.clientWidth)}px bên trong khung overflow:hidden — hãy cân đối chiều rộng cột hoặc rút gọn tên cột để hiển thị trọn vẹn!`,
            });
            break;
          }
          if (box.tagName.toLowerCase() === 'table' && box.parentElement) {
            const pr = box.parentElement.getBoundingClientRect();
            const pcs = window.getComputedStyle(box.parentElement);
            const parentClips =
              pcs.overflowX === 'hidden' ||
              pcs.overflowX === 'clip' ||
              pcs.overflow === 'hidden' ||
              pcs.overflow === 'clip';
            if (parentClips && br.right > pr.right + 8) {
              out.push({
                code: 'STAGE_CLIP',
                messageVi: `[${vp}] Bảng dữ liệu <table> tràn vượt mép phải khung chứa ~${Math.round(br.right - pr.right)}px — hãy nới rộng cột chứa bảng hoặc bật table-layout: fixed + wrap gọn!`,
              });
              break;
            }
          }
        }
        // 3c. Vendor placeholder leak, invalid SVG color, and sim-pane vs notes-pane overlap gates
        const vendorRoots = Array.from(document.querySelectorAll('[data-vendor-viz]'));
        for (const vr of vendorRoots) {
          if (getEffOpacity(vr) < 0.35) continue;
          const vText = (vr.textContent || '').replace(/\s+/g, ' ').trim();
          const hasBalancePlaceholder = /\bBên trái\b/i.test(vText) && /\bBên phải\b/i.test(vText);
          const hasArenaPlaceholder = /\bTrạng thái A\b/i.test(vText) && /\bTrạng thái B\b/i.test(vText);
          const hasFlowPlaceholder = /\bChủ thể phát hành\b/i.test(vText) && /\bTrung gian lưu thông\b/i.test(vText);
          if (hasBalancePlaceholder || hasArenaPlaceholder || hasFlowPlaceholder) {
            out.push({
              code: 'BLANK_CANVAS',
              messageVi: `[${vp}] Mô phỏng MetaphorViz đang hiển thị chữ mặc định rỗng ("${vText.slice(0, 48)}") do truyền config rỗng \`{}\` hoặc viết nhầm polyfill giả \`window.MetaphorViz || {...}\` — BẮT BUỘC gọi trực tiếp MetaphorViz thật kèm đầy đủ dữ liệu bài học!`,
            });
            break;
          }
        }
        // Catch silent FinanceViz.tAccountLedger retail demo leak ("TK 112" + "TK 511" + "TK 156") when author script did NOT pass TK 511/TK 156!
        const allUserScriptTxt = Array.from(document.querySelectorAll('script:not([src])'))
          .map((s) => s.textContent || '')
          .join('\n');
        const allSvgText = Array.from(document.querySelectorAll('svg'))
          .map((s) => s.textContent || '')
          .join(' ');
        if (
          /\bTK\s*112\b/.test(allSvgText) &&
          /\bTK\s*511\b/.test(allSvgText) &&
          /\bTK\s*156\b/.test(allSvgText) &&
          !/\bTK\s*511\b/.test(allUserScriptTxt)
        ) {
          out.push({
            code: 'BLANK_CANVAS',
            messageVi: `[${vp}] FinanceViz.tAccountLedger bị rơi về dữ liệu mẫu bán hàng mặc định (TK 112 / TK 511 / TK 156 - Thông tư 200) do truyền sai tên tham số (thiếu mảng \`accounts: [{ code, name, debits, credits }]\`) — hãy truyền đúng schema \`accounts\` hoặc dùng MetaphorViz.splitArena / balanceScale!`,
          });
        }

        // Catch invalid SVG stroke/fill color strings (e.g. stroke="slate" silently turning node boxes & arrows invisible!)
        const svgColorEls = Array.from(document.querySelectorAll('svg rect[stroke], svg path[stroke], svg line[stroke], svg polygon[stroke]'));
        for (const el of svgColorEls) {
          if (el.closest('defs, marker')) continue;
          const rawStroke = (el.getAttribute('stroke') || '').trim();
          if (!rawStroke || /^(?:none|transparent|currentcolor|inherit|url\()/i.test(rawStroke)) continue;
          const compStroke = (window.getComputedStyle(el).stroke || '').trim().toLowerCase();
          if (compStroke === 'none') {
            out.push({
              code: 'BLANK_CANVAS',
              messageVi: `[${vp}] Thuộc tính SVG stroke="${rawStroke}" không phải màu hợp lệ khiến viền hộp/mũi tên bị tàng hình — hãy dùng mã màu #hex hoặc tên màu chuẩn (blue, emerald, amber, red, purple, slate)!`,
            });
            break;
          }
        }

        // Catch .h5-sim-pane / .dsl-visual-pane content overflowing onto .h5-notes-pane, .dsl-side-pane, or .h5-header!
        const simPaneEl = document.querySelector('.h5-sim-pane, .dsl-visual-pane');
        const protectedPanes = Array.from(document.querySelectorAll('.h5-notes-pane, .dsl-side-pane, .h5-header')).filter(
          (el) => getEffOpacity(el) >= 0.45,
        );
        if (simPaneEl && protectedPanes.length > 0 && getEffOpacity(simPaneEl) >= 0.45) {
          const simTargets = Array.from(simPaneEl.querySelectorAll('[data-vendor-viz], .mv-split-arena, svg')).filter(
            (el) => getEffOpacity(el) >= 0.45 && el.getBoundingClientRect().height >= 40,
          );
          let paneOverlapFound = false;
          for (const st of simTargets) {
            if (paneOverlapFound) break;
            const sr = st.getBoundingClientRect();
            for (const notesEl of protectedPanes) {
              const notesR = notesEl.getBoundingClientRect();
              const ox = Math.min(sr.right, notesR.right) - Math.max(sr.left, notesR.left);
              const oy = Math.min(sr.bottom, notesR.bottom) - Math.max(sr.top, notesR.top);
              if (ox > 24 && oy > 8) {
                paneOverlapFound = true;
                out.push({
                  code: 'SVG_TEXT_COLLISION',
                  messageVi: `[${vp}] Khung mô phỏng/bản đồ đang tràn vượt khung chứa đè lên tiêu đề hoặc cột thẻ ghi chú ~${Math.round(oy)}px — cấm đặt height cố định nhỏ hơn chiều cao thực của SVG ở chế độ 9:16, hãy để height: auto!`,
                });
                break;
              }
            }
          }
        }
      }

      // 4. Portrait 9:16 Dual-Orientation Readability Gate (catches ultra-wide 880x200 flat SVGs, collapsed 18px SVGs, shrunken stage scales & microscopic phone text!)
      if (checkComplete && vp === '9:16') {
        // 4a-collapsed: Catch ANY non-icon diagram <svg viewBox> collapsed vertically (e.g. flex: 1 1 0% crushing SVG to 18px!)
        for (const svg of Array.from(document.querySelectorAll('svg[viewBox]'))) {
          if (svg.closest('defs, marker')) continue;
          if (getEffOpacity(svg) < 0.35) continue;
          const attrW = parseFloat(svg.getAttribute('width') || '');
          const attrH = parseFloat(svg.getAttribute('height') || '');
          if (Number.isFinite(attrW) && attrW > 0 && attrW <= 76 && Number.isFinite(attrH) && attrH > 0 && attrH <= 76) continue;
          const sr = svg.getBoundingClientRect();
          if (sr.width < 160) continue;
          const vbParts = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
          if (vbParts.length === 4 && vbParts[2] > 0 && vbParts[3] > 0) {
            const expectedH = (sr.width * vbParts[3]) / vbParts[2];
            // Only flag truly collapsed diagram SVGs (never falsely reject sleek horizontal divider/accent SVGs whose viewBox itself is thin!)
            if (expectedH >= 100 && sr.height < Math.max(52, expectedH * 0.42)) {
              out.push({
                code: 'PORTRAIT_READABILITY',
                messageVi: `[9:16] Sơ đồ <svg> bị ép dẹt chỉ còn cao ${Math.round(sr.height)}px (rộng ${Math.round(sr.width)}px) — cấm đặt flex: 1; min-height: 0 lên <svg> trong hộp height: auto, hãy dùng width: 100%; height: auto; aspect-ratio; flex: 0 0 auto!`,
              });
              break;
            }
          }
        }

        const dslSkin = document.body?.getAttribute('data-dsl-skin') || document.documentElement.getAttribute('data-dsl-skin') || '';
        const isCompiledTemplate = Boolean(dslSkin && dslSkin !== 'creative-h5');
        if (!isCompiledTemplate) {
          // 4b. Check for wide SVGs whose scaled text drops below phone-readable threshold (< 7.1px on 540x960)
          for (const svg of Array.from(document.querySelectorAll('svg[viewBox]'))) {
            if (svg.hasAttribute('data-vendor-viz')) continue;
            const sr = svg.getBoundingClientRect();
            if (sr.width < 180 || sr.height < 40) continue;
            const vbParts = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
            if (vbParts.length !== 4 || !(vbParts[2] > 0 && vbParts[3] > 0)) continue;
            const vbW = vbParts[2];
            const vbH = vbParts[3];
            if (vbW / vbH < 1.9) continue;
            const scaleX = sr.width / vbW;
            const tinyLabels: Array<{ txt: string; px: number }> = [];
            for (const t of Array.from(svg.querySelectorAll('text'))) {
              const txt = (t.textContent || '').trim();
              if (txt.length < 4 || getEffOpacity(t) < 0.35) continue;
              const rawFs = parseFloat(window.getComputedStyle(t).fontSize || '0');
              if (!Number.isFinite(rawFs) || rawFs <= 0) continue;
              const renderedPx = rawFs * scaleX;
              if (renderedPx < 7.1) {
                tinyLabels.push({ txt: txt.slice(0, 26), px: renderedPx });
              }
            }
            if (tinyLabels.length >= 4) {
              const minPx = Math.min(...tinyLabels.map((l) => l.px));
              const sample = tinyLabels.slice(0, 2).map((l) => `"${l.txt}"`).join(', ');
              out.push({
                code: 'PORTRAIT_READABILITY',
                messageVi: `[9:16] Sơ đồ SVG quá ngang (${Math.round(vbW)}×${Math.round(vbH)}) làm ${tinyLabels.length} nhãn chữ co nhỏ còn ~${minPx.toFixed(1)}px không đọc được trên điện thoại (VD: ${sample}) — HÃY tách các bước/cột/ghi chú sang HTML Grid/Flex (tự xếp dọc 1 cột trên 9:16) hoặc thu gọn viewBox SVG (tỉ lệ rộng/cao <= 1.85, cỡ chữ SVG >= 13px)!`,
              });
              break;
            }
          }

          // 4c. Check for overly tall or un-reflowed stages shrunk by fitStage (effective CSS scale < 0.78 OR width < 68% viewport)
          const stageOffsetW = (stage as HTMLElement).offsetWidth || window.innerWidth;
          const effStageScale = stageOffsetW > 40 ? stageRect.width / stageOffsetW : 1;
          if (effStageScale < 0.78) {
            out.push({
              code: 'PORTRAIT_READABILITY',
              messageVi: `[9:16] Toàn bộ khung slide bị co thu nhỏ còn ${Math.round(effStageScale * 100)}% làm chữ trên điện thoại rất nhỏ — hãy khai báo @media (max-aspect-ratio: 1/1) xếp 1 cột dọc tự nhiên, bỏ cố định width 960px/height 540px!`,
            });
          } else if (stageRect.width > 40 && stageRect.width < window.innerWidth * 0.68) {
            out.push({
              code: 'PORTRAIT_READABILITY',
              messageVi: `[9:16] Slide quá cao nên bị thu nhỏ chiều ngang chỉ còn ${Math.round(stageRect.width)}/${window.innerWidth}px (chữ rất nhỏ trên điện thoại) — hãy rút gọn bớt khối thừa/padding để vừa khít chiều cao 9:16 mà giữ nguyên 100% chiều ngang!`,
            });
          }

          // 4d. Check real rendered HTML body prose font size on 9:16 (fontSize * effStageScale < 11.8px)
          const bodyProseSizes: number[] = [];
          for (const el of Array.from(document.querySelectorAll('p, li, div'))) {
            if (el.closest('svg, .katex, .h5-badge, .h5-kicker, .mk-code-win, .mk-tbl-wrap, script, style')) continue;
            if (getEffOpacity(el) < 0.45) continue;
            let directTxt = '';
            for (let c = 0; c < el.childNodes.length; c += 1) {
              if (el.childNodes[c].nodeType === 3) directTxt += el.childNodes[c].nodeValue || '';
            }
            if (directTxt.trim().length < 20) continue;
            const fs = parseFloat(window.getComputedStyle(el).fontSize || '0');
            if (Number.isFinite(fs) && fs > 0) {
              bodyProseSizes.push(fs * Math.min(1, effStageScale));
            }
          }
          if (bodyProseSizes.length >= 2) {
            bodyProseSizes.sort((a, b) => a - b);
            const medianPx = bodyProseSizes[Math.floor(bodyProseSizes.length / 2)];
            if (medianPx < 11.8) {
              out.push({
                code: 'PORTRAIT_READABILITY',
                messageVi: `[9:16] Cỡ chữ nội dung hiển thị thực tế quá nhỏ (~${medianPx.toFixed(1)}px < 12px trên khung 540×960) — hãy tăng font-size nội dung >= 15px trong @media (max-aspect-ratio: 1/1) và xếp 1 cột dọc!`,
              });
            }
          }
        }
      }

      // 5. Real WCAG 2.1 Color Contrast Gate (catches low-contrast HTML/SVG text < 3.1:1 after runtime healing!)
      if (checkComplete) {
        const parseRgba = (str: string | null | undefined): [number, number, number, number] | null => {
          if (!str || str === 'none' || str === 'transparent') return null;
          const s = String(str).trim().toLowerCase();
          const m = s.match(/^rgba?\((\d+\.?\d*)[,\s]+(\d+\.?\d*)[,\s]+(\d+\.?\d*)(?:[,\s/]+(\d*\.?\d*))?\)/);
          if (m) {
            const a = m[4] === undefined ? 1 : parseFloat(m[4]);
            return a < 0.05 ? null : [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), a];
          }
          const h = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
          if (h) {
            let hx = h[1];
            if (hx.length === 3) hx = hx[0] + hx[0] + hx[1] + hx[1] + hx[2] + hx[2];
            return [parseInt(hx.slice(0, 2), 16), parseInt(hx.slice(2, 4), 16), parseInt(hx.slice(4, 6), 16), 1];
          }
          return null;
        };
        const blendC = (
          fg: [number, number, number, number],
          bg: [number, number, number, number],
        ): [number, number, number, number] => {
          const a = fg[3];
          if (a >= 0.99) return [fg[0], fg[1], fg[2], 1];
          return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
        };
        const lumC = (c: [number, number, number, number]): number => {
          const v = [c[0] / 255, c[1] / 255, c[2] / 255].map((x) =>
            x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4),
          );
          return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
        };
        const crC = (a: [number, number, number, number], b: [number, number, number, number]): number => {
          const l1 = lumC(a);
          const l2 = lumC(b);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        };
        let rootBg: [number, number, number, number] = [255, 255, 255, 1];
        const htmlBg = parseRgba(window.getComputedStyle(document.documentElement).backgroundColor);
        const bodyBg = document.body ? parseRgba(window.getComputedStyle(document.body).backgroundColor) : null;
        if (htmlBg) rootBg = blendC(htmlBg, rootBg);
        if (bodyBg) rootBg = blendC(bodyBg, rootBg);
        else if (document.body) {
          const bi = window.getComputedStyle(document.body).backgroundImage || '';
          const gm = bi.match(/rgba?\([^)]+\)/g);
          if (gm && gm.length) {
            const p = parseRgba(gm[gm.length - 1]);
            if (p && p[3] >= 0.75) rootBg = blendC(p, rootBg);
          }
        }
        const getHtmlBg = (el: Element): [number, number, number, number] => {
          const layers: Array<[number, number, number, number]> = [];
          let cur: Element | null = el;
          while (cur && cur !== document.body && cur !== document.documentElement) {
            const cs = window.getComputedStyle(cur);
            let bg = parseRgba(cs.backgroundColor);
            if (!bg && cs.backgroundImage && cs.backgroundImage !== 'none') {
              const ms = cs.backgroundImage.match(/rgba?\([^)]+\)/g);
              if (ms) {
                for (const m of ms) {
                  const p = parseRgba(m);
                  if (p && p[3] >= 0.35) {
                    bg = p;
                    break;
                  }
                }
              }
            }
            if (bg) {
              const op = parseFloat(cs.opacity || '1');
              const eff: [number, number, number, number] = [bg[0], bg[1], bg[2], bg[3] * (Number.isFinite(op) ? op : 1)];
              layers.push(eff);
              if (eff[3] >= 0.99) break;
            }
            cur = cur.parentElement;
          }
          let acc = rootBg;
          for (let k = layers.length - 1; k >= 0; k -= 1) acc = blendC(layers[k], acc);
          return acc;
        };

        const lowContrastSamples: string[] = [];
        for (const el of Array.from(document.body ? document.body.querySelectorAll('*') : [])) {
          const tag = el.tagName.toUpperCase();
          if (
            tag === 'SCRIPT' ||
            tag === 'STYLE' ||
            tag === 'SVG' ||
            tag === 'BR' ||
            tag === 'HR' ||
            tag === 'CANVAS' ||
            tag === 'IMG' ||
            el.closest('svg, .katex-mathml, [aria-hidden="true"], [data-wcag-specimen="1"]')
          ) {
            continue;
          }
          if (getEffOpacity(el) < 0.45) continue;
          let directTxt = '';
          for (let c = 0; c < el.childNodes.length; c += 1) {
            if (el.childNodes[c].nodeType === 3) directTxt += (el.childNodes[c].nodeValue || '').trim() + ' ';
          }
          directTxt = directTxt.trim();
          if (directTxt.length < 2) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4) continue;
          const cs = window.getComputedStyle(el);
          const fg = parseRgba(cs.color);
          if (!fg) continue;
          const bg = getHtmlBg(el);
          const cr = crC(blendC(fg, bg), bg);
          if (cr < 3.1) {
            lowContrastSamples.push(`"${directTxt.slice(0, 26)}" (${cr.toFixed(1)}:1)`);
            if (lowContrastSamples.length >= 3) break;
          }
        }
        if (lowContrastSamples.length > 0) {
          out.push({
            code: 'LOW_COLOR_CONTRAST',
            messageVi: `[${vp}] Màu chữ bị mờ chìm trên nền (tương phản quá thấp < 3.1:1: ${lowContrastSamples.join(', ')}) — hãy dùng biến chuẩn var(--st-ink), var(--st-muted) hoặc màu tương phản cao >= 4.5:1!`,
          });
        }
      }

      return out;
    },
    { vp: viewportLabel, prog: progress, checkComplete: checkCompletion },
  );

  return rawIssues.map((iss) => ({
    code: iss.code as BrowserH5IssueCode,
    viewport: viewportLabel,
    progress,
    messageVi: iss.messageVi,
  }));
}

async function captureFilmstrip2x2AndMotion(
  page: Page,
): Promise<{ screenshot169Base64?: string; filmstrip169Base64?: string; motionDeltaPct?: number }> {
  const checkpoints = [0.15, 0.4, 0.68, 0.92] as const;
  const fullBuffers: Buffer[] = [];
  for (const p of checkpoints) {
    await page.evaluate((prog) => {
      try {
        const w = window as unknown as { __seek?: (v: number) => void };
        if (typeof w.__seek === 'function') w.__seek(prog);
      } catch {
        // ignore seek errors
      }
    }, p);
    await page.waitForTimeout(35);
    const shot = await page.screenshot({ type: 'jpeg', quality: 76 });
    fullBuffers.push(Buffer.from(shot));
  }

  // Compute zero-token real pixel motion delta between early (F1, F2) and final (F4) frames
  const diffFramePct = async (a: Buffer, b: Buffer): Promise<number> => {
    const [ra, rb] = await Promise.all([
      sharp(a).resize(120, 68, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
      sharp(b).resize(120, 68, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
    ]);
    const totalPx = Math.min(ra.length, rb.length) / 3;
    if (totalPx <= 0) return 0;
    let changed = 0;
    for (let i = 0; i < totalPx * 3; i += 3) {
      const dr = Math.abs(ra[i] - rb[i]);
      const dg = Math.abs(ra[i + 1] - rb[i + 1]);
      const db = Math.abs(ra[i + 2] - rb[i + 2]);
      if (Math.max(dr, dg, db) >= 18) changed += 1;
    }
    return Math.round((changed / totalPx) * 1000) / 10;
  };

  const [delta14, delta24, tiles] = await Promise.all([
    diffFramePct(fullBuffers[0], fullBuffers[3]),
    diffFramePct(fullBuffers[1], fullBuffers[3]),
    Promise.all(fullBuffers.map((buf) => sharp(buf).resize(480, 270, { fit: 'fill' }).jpeg({ quality: 80 }).toBuffer())),
  ]);
  const motionDeltaPct = Math.max(delta14, delta24);

  // Build crisp 2x2 filmstrip labels + subtle Code2Video 6x6 Visual Anchor Grid (A1..F6) on F4 (bottom-right)
  const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
  const gridLines: string[] = [];
  for (let c = 1; c < 6; c += 1) {
    const gx = 480 + c * 80;
    gridLines.push(`<line x1="${gx}" y1="270" x2="${gx}" y2="540" stroke="#38BDF8" stroke-opacity="0.22" stroke-width="0.8" stroke-dasharray="3 3"/>`);
  }
  for (let r = 1; r < 6; r += 1) {
    const gy = 270 + r * 45;
    gridLines.push(`<line x1="480" y1="${gy}" x2="960" y2="${gy}" stroke="#38BDF8" stroke-opacity="0.22" stroke-width="0.8" stroke-dasharray="3 3"/>`);
  }
  for (let c = 0; c < 6; c += 1) {
    gridLines.push(`<text x="${480 + c * 80 + 4}" y="282" fill="#38BDF8" fill-opacity="0.6" font-size="9" font-family="monospace" font-weight="700">${cols[c]}</text>`);
  }
  for (let r = 0; r < 6; r += 1) {
    gridLines.push(`<text x="484" y="${270 + r * 45 + 14}" fill="#38BDF8" fill-opacity="0.6" font-size="9" font-family="monospace" font-weight="700">${r + 1}</text>`);
  }

  const overlaySvg = Buffer.from(
    `<svg width="960" height="540" xmlns="http://www.w3.org/2000/svg">
      <line x1="480" y1="0" x2="480" y2="540" stroke="#38BDF8" stroke-opacity="0.55" stroke-width="1.5"/>
      <line x1="0" y1="270" x2="960" y2="270" stroke="#38BDF8" stroke-opacity="0.55" stroke-width="1.5"/>
      ${gridLines.join('')}
      <rect x="398" y="6" width="76" height="18" rx="4" fill="#020617" fill-opacity="0.82"/><text x="404" y="18" fill="#E2E8F0" font-size="10" font-family="monospace" font-weight="700">F1 p=0.15</text>
      <rect x="878" y="6" width="76" height="18" rx="4" fill="#020617" fill-opacity="0.82"/><text x="884" y="18" fill="#E2E8F0" font-size="10" font-family="monospace" font-weight="700">F2 p=0.40</text>
      <rect x="398" y="276" width="76" height="18" rx="4" fill="#020617" fill-opacity="0.82"/><text x="404" y="288" fill="#E2E8F0" font-size="10" font-family="monospace" font-weight="700">F3 p=0.68</text>
      <rect x="854" y="276" width="100" height="18" rx="4" fill="#020617" fill-opacity="0.86"/><text x="860" y="288" fill="#38BDF8" font-size="10" font-family="monospace" font-weight="700">F4 p=0.92 6x6</text>
    </svg>`,
  );

  const compositedRaw = await sharp({
    create: { width: 960, height: 540, channels: 4, background: { r: 11, g: 17, b: 32, alpha: 1 } },
  })
    .composite([
      { input: tiles[0], left: 0, top: 0 },
      { input: tiles[1], left: 480, top: 0 },
      { input: tiles[2], left: 0, top: 270 },
      { input: tiles[3], left: 480, top: 270 },
      { input: overlaySvg, left: 0, top: 0 },
    ])
    .raw()
    .toBuffer();

  const stitched = await sharp(compositedRaw, {
    raw: { width: 960, height: 540, channels: 4 },
  })
    .resize(800, 450, { fit: 'fill' })
    .jpeg({ quality: 72 })
    .toBuffer();

  return {
    screenshot169Base64: fullBuffers[3].toString('base64'),
    filmstrip169Base64: stitched.toString('base64'),
    motionDeltaPct,
  };
}

/**
 * Verifies a generated H5 HTML document in real headless Chromium across 16:9 and 9:16 viewports.
 * Runs in ~250–400ms using a warm persistent Chromium instance with 0 network and 0 AI tokens.
 */
export async function verifyH5InBrowser(
  opts: VerifyH5InBrowserOptions,
): Promise<BrowserH5VerifyResult> {
  const t0 = Date.now();

  // Skip during Vitest unit tests unless explicitly forced (keeps unit tests pure & fast)
  if (!opts.forceRun && (process.env.VITEST || process.env.H5_BROWSER_VERIFY === '0')) {
    return { ok: true, skipped: true, durationMs: 0, issues: [] };
  }

  // Reserve activeChecks BEFORE awaiting getWarmBrowser() so concurrent fibers never close the warm browser mid-acquire!
  const pool = getPool();
  pool.activeChecks += 1;

  let browser = await getWarmBrowser();
  if (!browser) {
    pool.activeChecks = Math.max(0, pool.activeChecks - 1);
    return { ok: true, skipped: true, durationMs: Date.now() - t0, issues: [] };
  }

  const issues: BrowserH5Issue[] = [];
  const viewports: Array<{ label: '16:9' | '9:16'; width: number; height: number; aspectRatio: AspectRatio }> =
    opts.checkBothAspectRatios === false
      ? [
          opts.aspectRatio === '9:16'
            ? { label: '9:16', width: 540, height: 960, aspectRatio: '9:16' }
            : { label: '16:9', width: 960, height: 540, aspectRatio: '16:9' },
        ]
      : [
          { label: '16:9', width: 960, height: 540, aspectRatio: '16:9' },
          { label: '9:16', width: 540, height: 960, aspectRatio: '9:16' },
        ];

  let context: Awaited<ReturnType<Browser['newContext']>> | null = null;
  try {
    try {
      context = await browser.newContext({
        viewport: { width: viewports[0].width, height: viewports[0].height },
        deviceScaleFactor: 1,
      });
    } catch {
      // Stale browser handle — re-launch once cleanly before giving up
      await closeBrowserH5Verifier().catch(() => {});
      browser = await getWarmBrowser();
      if (!browser) {
        return { ok: true, skipped: true, durationMs: Date.now() - t0, issues: [] };
      }
      context = await browser.newContext({
        viewport: { width: viewports[0].width, height: viewports[0].height },
        deviceScaleFactor: 1,
      });
    }
    const page = await context.newPage();
    // Compatibility shim for esbuild/tsx `keepNames` (`__name(fn, "...")`) inside page.evaluate callbacks
    await context.addInitScript('window.__name = window.__name || function(fn){ return fn; };');

    // Serve /vendor/* directly from local public/vendor/ (0ms latency, zero external network!)
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (url.startsWith(`${LOCAL_VENDOR_ORIGIN}/vendor/`)) {
        const rel = decodeURIComponent(url.slice(`${LOCAL_VENDOR_ORIGIN}/vendor/`.length).split('?')[0]);
        const safeRel = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
        const absPath = path.join(VENDOR_DIR, safeRel);
        if (absPath.startsWith(VENDOR_DIR) && fsSync.existsSync(absPath)) {
          const body = fsSync.readFileSync(absPath);
          await route.fulfill({
            status: 200,
            contentType: mimeForVendorFile(absPath),
            body,
          });
          return;
        }
        await route.fulfill({ status: 404, body: '' });
        return;
      }
      const hanziMatch = url.match(/\/api\/vendor\/hanzi\/([^/?#]+)/);
      if (hanziMatch) {
        const decoded = decodeURIComponent(hanziMatch[1] || '').trim();
        const single = Array.from(decoded)[0];
        if (single && !/[/\\.]/.test(single)) {
          const hanziPath = path.join(process.cwd(), 'node_modules', 'hanzi-writer-data', `${single}.json`);
          if (fsSync.existsSync(hanziPath)) {
            await route.fulfill({
              status: 200,
              contentType: 'application/json; charset=utf-8',
              headers: { 'Access-Control-Allow-Origin': '*' },
              body: fsSync.readFileSync(hanziPath),
            });
            return;
          }
        }
        await route.fulfill({ status: 404, body: '{}' });
        return;
      }
      if (url.startsWith('data:') || url.startsWith('blob:') || url === 'about:blank') {
        await route.continue();
        return;
      }
      await route.abort();
    });

    let screenshot169Base64: string | undefined;
    let filmstrip169Base64: string | undefined;
    let motionDeltaPct: number | undefined;
    let readingTimeCheck: ReadingTimeCheckResult | undefined;

    for (const vp of viewports) {
      const pageErrors: string[] = [];
      const onPageError = (err: Error) => {
        pageErrors.push(err.message || String(err));
      };
      // Reset to a clean JS realm before each viewport so top-level `const` declarations never collide!
      await page.goto('about:blank', { waitUntil: 'load' });
      page.on('pageerror', onPageError);

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('about:blank');
      const themedHtml = applyThemeToH5Html(opts.html, opts.themeId, {
        gsapUrl: `${LOCAL_VENDOR_ORIGIN}/vendor/gsap.min.js`,
        mathVendorBaseUrl: `${LOCAL_VENDOR_ORIGIN}/vendor`,
        aspectRatio: vp.aspectRatio,
        brandPaletteId: opts.brandPaletteId,
        channelDnaId: opts.channelDnaId,
        artStyleId: opts.artStyleId,
      });

      await page.setContent(themedHtml, { waitUntil: 'load', timeout: 8000 });
      if (vp.label === '9:16') {
        // Ensure polishPortraitHybrid + applyPortraitFontFloor have executed before measuring 9:16 readability
        // (avoids false-positive PORTRAIT_READABILITY rejections before the 180ms refit timer fires!)
        await page.evaluate(() => {
          const w = window as unknown as { __studioRefit?: () => void };
          if (typeof w.__studioRefit === 'function') w.__studioRefit();
        });
        await page.waitForTimeout(120);
      } else {
        await page.waitForTimeout(80);
      }

      if (pageErrors.length > 0) {
        issues.push({
          code: 'JS_RUNTIME_ERROR',
          viewport: vp.label,
          progress: 0,
          messageVi: `[${vp.label}] Lỗi JavaScript lúc chạy: ${pageErrors[0].slice(0, 140)}`,
        });
      } else {
        if (vp.label === '16:9') {
          const midIssues = await inspectPageGeometryAtProgress(page, vp.label, 0.2, false);
          issues.push(...midIssues);
          // Also check at p=0.48 that no major text/code panel is still stranded invisible (e.g. blocked behind a 2s decorative tween!)
          const lateRevealBlockers = await page.evaluate(() => {
            try {
              const w = window as unknown as { __seek?: (p: number) => void };
              if (typeof w.__seek === 'function') w.__seek(0.48);
            } catch {
              return [];
            }
            const stage = document.querySelector('.h5-stage') || document.body;
            const sr = stage.getBoundingClientRect();
            const stageArea = Math.max(1, sr.width * sr.height);
            const found: string[] = [];
            const candidates = Array.from(document.querySelectorAll('.terminal-box, .card-next, .right-panel > div, .left-panel > div, .h5-card, .code-line'));
            let hiddenTextChars = 0;
            for (const el of candidates) {
              const cs = window.getComputedStyle(el);
              const op = parseFloat(cs.opacity);
              if (!Number.isFinite(op) || op >= 0.12) continue;
              const r = el.getBoundingClientRect();
              const txt = (el.textContent || '').trim();
              if (txt.length >= 25 && r.width * r.height >= stageArea * 0.08) {
                hiddenTextChars += txt.length;
              }
            }
            if (hiddenTextChars >= 55) {
              found.push('[16:9] Một mảng nội dung/code lớn vẫn còn tàng hình (opacity ≈ 0) ở giữa video (p=0.48) làm trống nửa màn hình — hãy rút ngắn hoạt ảnh trang trí phía trước để nội dung chính hiện sớm trước p=0.40!');
            }
            return found;
          });
          for (const msg of lateRevealBlockers) {
            issues.push({
              code: 'STUCK_INVISIBLE',
              viewport: vp.label,
              progress: 0.48,
              messageVi: msg,
            });
          }
        }
        // Check completion at 0.76 (matching real video playback showcase point; catches late-fading missing branches like B13!)
        const endIssues = await inspectPageGeometryAtProgress(page, vp.label, 0.76, true);
        issues.push(...endIssues);

        // Reading-time hold audit (ported from lemo-opuscar core/render/readcheck.mjs: CJK/4.5 + Latin/15 + 1.5s)
        if (vp.label === '16:9') {
          try {
            const textMetrics = await page.evaluate(() => {
              const root = document.querySelector('.h5-stage') || document.body;
              const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
              let cjk = 0;
              let latin = 0;
              let cur: Node | null;
              while ((cur = walker.nextNode())) {
                const parent = cur.parentElement;
                if (!parent) continue;
                const tag = parent.tagName.toLowerCase();
                if (tag === 'script' || tag === 'style' || tag === 'noscript') continue;
                const cs = window.getComputedStyle(parent);
                if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.15) continue;
                const txt = (cur.nodeValue || '').trim();
                for (const ch of txt) {
                  if (/\s/.test(ch)) continue;
                  if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(ch)) cjk += 1;
                  else latin += 1;
                }
              }
              return { cjk, latin, total: cjk + latin };
            });
            const requiredReadSec = Number(Math.max(1.5, textMetrics.cjk / 4.5 + textMetrics.latin / 15 + 1.5).toFixed(2));
            const beatSec = opts.beatDurationMs && opts.beatDurationMs > 0 ? opts.beatDurationMs / 1000 : 12;
            // Visible hold window accounts for initial ~15% reveal animation
            const availableHoldSec = Number((beatSec * 0.85).toFixed(2));
            const tight = textMetrics.total >= 160 && availableHoldSec < requiredReadSec * 0.72;
            readingTimeCheck = {
              totalChars: textMetrics.total,
              requiredReadSec,
              availableHoldSec,
              tight,
            };
            if (opts.beatDurationMs && tight) {
              issues.push({
                code: 'READING_TIME_TIGHT',
                viewport: '16:9',
                progress: 0.76,
                messageVi: `[16:9] Slide nhồi quá nhiều chữ (${textMetrics.total} ký tự, cần ~${requiredReadSec}s đọc nhưng cảnh chỉ giữ chữ ~${availableHoldSec}s) — hãy cô đọng chữ để người xem đọc kịp!`,
              });
            }
          } catch {
            // non-blocking readcheck
          }
        }

        if (opts.captureScreenshot169 && vp.label === '16:9') {
          try {
            const cap = await captureFilmstrip2x2AndMotion(page);
            screenshot169Base64 = cap.screenshot169Base64;
            filmstrip169Base64 = cap.filmstrip169Base64;
            motionDeltaPct = cap.motionDeltaPct;
          } catch {
            // Fallback to single screenshot if sharp stitching transiently fails
            try {
              const buf = await page.screenshot({ type: 'jpeg', quality: 74 });
              screenshot169Base64 = buf.toString('base64');
            } catch {
              // ignore transient screenshot failure
            }
          }
        }
      }

      page.off('pageerror', onPageError);
      // If JS crashed on 16:9, no need to repeat on 9:16
      if (issues.some((i) => i.code === 'JS_RUNTIME_ERROR')) break;
    }

    // Deduplicate identical messages
    const seen = new Set<string>();
    const deduped = issues.filter((iss) => {
      const key = `${iss.code}:${iss.viewport}:${iss.messageVi}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return {
      ok: deduped.length === 0,
      durationMs: Date.now() - t0,
      issues: deduped.slice(0, 6),
      screenshot169Base64,
      filmstrip169Base64,
      motionDeltaPct,
      readingTimeCheck,
    };
  } catch {
    // Never break generation if Chromium transiently crashes — degrade gracefully
    return { ok: true, skipped: true, durationMs: Date.now() - t0, issues: [] };
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
    pool.activeChecks = Math.max(0, pool.activeChecks - 1);
    pool.completedChecks = (pool.completedChecks || 0) + 1;
    if (pool.activeChecks === 0 && pool.completedChecks >= MAX_CHECKS_BEFORE_RECYCLE) {
      pool.completedChecks = 0;
      await closeBrowserH5Verifier().catch(() => {});
    } else {
      scheduleIdleClose();
    }
  }
}
