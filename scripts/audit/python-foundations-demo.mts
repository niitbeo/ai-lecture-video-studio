import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createStarterReelProject, type VideoBeat } from '../../src/core/video-dsl.ts';
import { getProjectById, createProject, updateProjectFromSnapshot } from '../../src/server/project-repository.ts';
import { buildStandaloneLmsHtml } from '../../src/server/lms-html-exporter.ts';
import { compileProjectSubtitles } from '../../src/core/openapi-spec.ts';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'docs/full-audit-2026-12-11/presentation-diversity-2026-12-12/python-foundations');
assert.equal(process.cwd(), '/private/tmp/lecture-diversity-igkvrwsu', 'Use the test project store');
await fs.mkdir(out, { recursive: true });
await fs.mkdir('data/tts-cache', { recursive: true });
const runtimeDir = path.join(import.meta.dirname, 'vendor/micropython-1.26.0');
const runtimeModule = await fs.readFile(path.join(runtimeDir, 'micropython.mjs'), 'base64');
const runtimeWasm = await fs.readFile(path.join(runtimeDir, 'micropython.wasm'), 'base64');
const runtimeLicense = await fs.readFile(path.join(runtimeDir, 'LICENSE'), 'utf8');
const pythonFunction = `def ket_qua(scores):
    total = sum(scores)
    if total >= 10:
        return total, "Đạt"
    return total, "Chưa đạt"`;
const loopLines = ['total = 0', 'for score in scores:', '    total += score'];

function highlightPython(line: string) {
  return line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"[^"\n]*"|\b(?:def|if|else|return|for|in)\b|\b\d+\b/g, token => {
      const type = token.startsWith('"') ? 'string' : /^\d/.test(token) ? 'num' : 'key';
      return `<span class="py-${type}">${token}</span>`;
    });
}

const pythonWorker = `/* MicroPython 1.26.0
${runtimeLicense.replaceAll('*/', '* /')}
*/
let python;
let errors = [];
let lines = [];
self.onmessage = async ({data}) => {
  try {
    const scores = data.scores;
    if (!Array.isArray(scores) || scores.length !== 3 || !scores.every(n => Number.isInteger(n) && n >= 0 && n <= 9)) {
      throw new Error("Điểm phải là số nguyên từ 0 đến 9.");
    }
    if (!python) {
      const {loadMicroPython} = await import("data:text/javascript;base64,${runtimeModule}");
      python = await loadMicroPython({
        url: "data:application/wasm;base64,${runtimeWasm}",
        stdout: line => lines.push(line),
        stderr: line => errors.push(line),
      });
    }
    lines = [];
    errors = [];
    python.runPython(data.source + "\\nscores = " + JSON.stringify(scores)
      + "\\ntotal, status = ket_qua(scores)\\nprint('Tổng', total, '·', status)");
    if (errors.length || lines.length !== 1) throw new Error(errors.at(-1) || "Python không trả về kết quả mong đợi.");
    const status = python.globals.get("status");
    if (status !== "Đạt" && status !== "Chưa đạt") throw new Error("Trạng thái trả về chưa hợp lệ.");
    self.postMessage({ok: true, line: lines[0], status});
  } catch (error) {
    self.postMessage({ok: false, error: String(error.message || error).slice(-160)});
  }
};`;
const packedWorker = Buffer.from(pythonWorker).toString('base64');

const icon = (drawing: string) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${drawing}"/></svg>`;
const listIcon = icon('M7 3H4v18h3m10-18h3v18h-3M8 8h2m4 0h2M8 12h8m-8 4h5');
const loopIcon = icon('M19 8a8 8 0 1 0 1 6m-1-11v5h-5');
const branchIcon = icon('M12 21v-8m0 0L5 6m7 7 7-7M5 11V6h5m4 0h5v5');
const playIcon = icon('M7 4l13 8-13 8z');

const css = `
  *,*::before,*::after{box-sizing:border-box}
  .py-stage{--ink:#15203b;--sub:#465370;--line:#c9d5e5;--paper:#f8fafc;--blue:#5143bb;--blue-soft:#edeaff;--mint:#056357;--mint-soft:#d7f4e9;--amber:#8a4506;--amber-soft:#fff3df;color:var(--ink)}
  .py-stage .h5-hdr{gap:6px}
  .py-stage .h5-title{font-weight:850;letter-spacing:-.035em;line-height:1.16}
  .py-stage .h5-body{justify-content:center;gap:18px}
  .py-model{width:min(100%,810px);margin-inline:auto;color:var(--ink)}
  .py-meta{display:inline-flex;align-items:center;gap:8px;color:var(--blue);font-weight:800;font-size:15px;letter-spacing:.06em}
  .py-meta svg{width:23px;height:23px}
  .py-note{color:var(--sub);font-size:16px;line-height:1.4;margin:0;text-align:center}
  .py-code{margin:0;background:#171b35;color:#f7f8ff;border-radius:14px;padding:18px 20px;font:600 17px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace;overflow:visible}
  .py-code code{font:inherit;color:inherit;white-space:pre;display:block}
  .py-code .py-key{color:#b7a8fb}.py-code .py-num{color:#91eacb}.py-code .py-string{color:#f8d68f}
  .py-editor{min-width:0;background:#171b35;border:1px solid #303959;border-radius:14px;overflow:hidden}
  .py-editor-head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 14px;color:#ecedff;background:#222949;font-size:13px;font-weight:750}
  .py-editor-head small{color:#9ff1db;font-size:12px}
  .py-editor .py-code{border-radius:0;padding:12px 9px 14px;font-size:clamp(13px,1.8vmin,16px);line-height:1.65}
  .py-source-line{display:inline-block;width:100%;border-left:3px solid transparent;border-radius:4px;padding-right:3px}
  .py-source-line::before{content:attr(data-line);display:inline-block;width:24px;text-align:center;color:#b4bfd8;user-select:none}
  .py-source-line[data-active]{background:#244645;border-left-color:#62e4bf}
  .py-loop-code{min-width:0}
  .py-loop-code .mk-code-txt{font-size:15px!important}
  .py-call{display:block;margin:0;color:var(--blue);font:700 13px/1.3 ui-monospace,monospace;overflow-wrap:anywhere}
  .py-array{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;padding:0 18px;margin:18px 0}
  .py-cell{display:grid;gap:8px;text-align:center;padding:19px 10px;border:2px solid var(--line);border-radius:16px;background:#fff;transition:border-color .16s ease,background-color .16s ease}
  .py-cell[data-current="true"]{border-color:var(--blue);background:var(--blue-soft)}
  .py-cell strong{font-size:43px;font-weight:850;line-height:1}
  .py-cell span{color:var(--sub);font:700 14px/1.3 ui-monospace,monospace}
  .py-index{display:flex;justify-content:center;align-items:center;gap:12px;color:var(--blue);margin:10px 0 0;font-size:18px;font-weight:750}
  .py-index code{font:inherit}
  .py-index output{color:var(--mint);font-size:25px;min-width:1.2em;text-align:center}
  .py-trace{display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:center}
  .py-trace pre{white-space:pre}
  .py-trace .py-steps{display:grid;gap:10px}
  .py-row{display:grid;grid-template-columns:28px 85px 1fr 32px;align-items:center;gap:8px;color:var(--sub);font-size:15px;font-weight:700}
  .py-row[data-current="true"]{color:var(--mint)}
  .py-meter{height:12px;border-radius:99px;background:#e4edf3;overflow:hidden}
  .py-meter i{display:block;width:var(--amount);height:100%;background:#20a48a;border-radius:99px;transform:scaleX(0);transform-origin:left}
  .py-total{margin-top:12px;display:flex;align-items:baseline;justify-content:space-between;border-top:1px solid var(--line);padding-top:10px;color:var(--mint);font-size:16px;font-weight:800}
  .py-total output{font-size:35px;line-height:1;font-weight:850}
  .py-decision{display:grid;gap:0;max-width:660px;margin-inline:auto}
  .py-condition{margin-inline:auto;background:var(--blue-soft);border:1.5px solid #9a8fe9;color:#30258e;border-radius:16px;padding:12px 28px;text-align:center;font:800 28px/1.2 ui-monospace,monospace}
  .py-fork{display:block;width:100%;height:62px;max-height:62px;overflow:visible}
  .py-outcomes{display:grid;grid-template-columns:1fr 1fr;gap:18px}
  .py-result{padding:13px 18px;border:1.5px solid var(--line);background:#fff;border-radius:14px;text-align:center}
  .py-result[data-current="true"]{border-color:#0e826a;background:var(--mint-soft)}
  .py-result small{display:block;font-size:14px;font-weight:800;color:var(--sub);margin-bottom:3px}
  .py-result strong{display:block;font-size:22px;color:var(--ink)}
  .py-decision pre{margin-top:14px;padding-block:10px}
  .py-practice{display:grid;grid-template-columns:1fr .95fr;gap:20px;align-items:center}
  .py-controls{display:grid;gap:10px;border:1px solid var(--line);border-radius:16px;padding:15px 17px;background:#fff}
  .py-controls label{display:grid;grid-template-columns:60px 1fr 24px;min-height:31px;align-items:center;gap:8px;color:var(--ink);font-size:15px;font-weight:700;white-space:nowrap}
  .py-controls input{width:100%;height:26px;min-width:0;accent-color:var(--blue);margin:0}
  .py-controls output{font-variant-numeric:tabular-nums}
  .py-actions{display:flex;gap:8px;align-items:center}
  .py-actions button{min-height:42px;border:1px solid #aeb9cc;border-radius:9px;background:#fff;color:var(--ink);padding:6px 13px;font:750 15px/1.25 system-ui;cursor:pointer}
  .py-actions button:first-child{display:inline-flex;align-items:center;gap:7px;background:#4e3dbb;color:#fff;border-color:#4e3dbb}
  .py-actions svg{width:17px;height:17px}
  .py-actions button:focus-visible,.py-controls input:focus-visible{outline:3px solid #087568;outline-offset:3px}
  .py-status{min-height:2.5em;margin:0;padding:8px 10px;border-radius:8px;background:#eff3f8;color:var(--ink);font-size:15px;line-height:1.35;font-weight:750}
  .py-status[data-learning-state="pass"]{background:var(--mint-soft);color:#03564b}
  .py-status[data-learning-state="below"]{background:var(--amber-soft);color:#754008}
  .py-status[data-learning-state="error"]{background:#fee4e2;color:#821b13}
  @media(max-aspect-ratio:1/1){
    body[data-stage-mode="fixed"] .h5-stage.py-stage{justify-content:flex-start!important;padding:53px 20px 106px!important;gap:23px!important}
    .py-stage .h5-hdr{align-items:flex-start;text-align:left;margin-inline:auto;width:100%}
    .py-stage .h5-badge{align-self:flex-start;font-size:14px}
    body[data-stage-mode="fixed"] .h5-stage.py-stage .h5-body{min-height:620px!important;justify-content:flex-start!important;gap:24px!important}
    .py-model{display:grid;gap:16px;margin-top:18px}
    .py-meta{font-size:17px}
    .py-code{font-size:17px;padding:15px 17px}
    .py-editor .py-code{font-size:16px}
    .py-loop-code .mk-code-txt{font-size:17px!important}
    .py-array{gap:10px;margin:4px 0;padding:0}
    .py-cell{padding:22px 8px}
    .py-cell strong{font-size:50px}
    .py-cell span{font-size:16px}
    .py-note{font-size:18px;text-align:left}
    .py-trace,.py-practice{grid-template-columns:1fr;gap:24px}
    .py-trace .py-steps{gap:16px}
    .py-row{font-size:17px;grid-template-columns:25px 96px 1fr 34px;min-height:48px}
    .py-meter{height:16px}
    .py-condition{font-size:29px}
    .py-outcomes{gap:12px}
    .py-result{padding:18px 12px}
    .py-fork{height:62px}
    .py-decision{gap:0;width:100%;max-width:none}
    .py-decision pre{margin-top:24px;padding-block:16px}
    .py-controls label{min-height:42px;font-size:17px;grid-template-columns:70px 1fr 24px}
    .py-actions button{min-height:44px}
    .py-status{font-size:17px}
  }`;

const slides = [
  {
    id:'danh-sach', title:'Danh sách giữ thứ tự của dữ liệu', label:'Danh sách', motif:listIcon,
    narration:'Ta có điểm của ba lượt: ba, tám và bốn. Python giữ chúng theo thứ tự trong danh sách scores. Chỉ số bắt đầu từ không. Vì vậy scores ở chỉ số một là tám. Hãy theo dõi từng ô để phân biệt giá trị với vị trí.',
    html:`<div data-learning-model="indexed-list">
      <pre class="py-code"><code>scores = [<span class="py-num">3</span>, <span class="py-num">8</span>, <span class="py-num">4</span>]</code></pre>
      <div class="py-array" aria-label="Ba phần tử theo thứ tự">
        <div class="py-cell"><strong>3</strong><span>chỉ số 0</span></div>
        <div class="py-cell"><strong>8</strong><span>chỉ số 1</span></div>
        <div class="py-cell"><strong>4</strong><span>chỉ số 2</span></div>
      </div>
      <div class="py-index"><code id="index-expression">scores[0]</code><span>→</span><output id="index-value">3</output></div>
    </div>`,
    seek:`const values = [3, 8, 4];
    const cells = [...document.querySelectorAll('.py-cell')];
    window.__seek = p => {
      const index = p < .34 ? 0 : p < .57 || p >= .80 ? 1 : 2;
      cells.forEach((cell,i) => cell.dataset.current = String(i === index));
      document.querySelector('#index-expression').textContent = 'scores[' + index + ']';
      document.querySelector('#index-value').textContent = String(values[index]);
    };`,
    caption:'Chỉ số bắt đầu từ 0. Giá trị tại chỉ số 1 là 8.',
  },
  {
    id:'vong-lap', title:'Vòng lặp cộng dồn điểm thế nào?', label:'Vòng lặp for', motif:loopIcon,
    narration:'Đặt tổng ban đầu bằng không. Vòng lặp lấy từng điểm theo thứ tự và cộng vào tổng hiện tại. Sau lượt đầu ta có ba. Cộng thêm tám thành mười một. Cộng nốt bốn thành mười lăm. Biến total giữ kết quả sau mỗi lượt.',
    html:`<div class="py-trace" data-learning-model="running-total">
      <div id="loop-code-host" class="py-loop-code"><pre class="py-code"><code>${loopLines.map(highlightPython).join('\n')}</code></pre></div>
      <div>
        <div class="py-steps">
          <div class="py-row" data-keep-columns><span>1</span><span>0 + 3</span><div class="py-meter"><i style="--amount:20%"></i></div><strong>3</strong></div>
          <div class="py-row" data-keep-columns><span>2</span><span>3 + 8</span><div class="py-meter"><i style="--amount:73.3333%"></i></div><strong>11</strong></div>
          <div class="py-row" data-keep-columns><span>3</span><span>11 + 4</span><div class="py-meter"><i style="--amount:100%"></i></div><strong>15</strong></div>
        </div>
        <div class="py-total"><span>Tổng hiện tại</span><output id="running-total">0</output></div>
      </div>
    </div>`,
    seek:`const totals = [0, 3, 11, 15];
    const steps = [.37, .53, .69];
    const rows = [...document.querySelectorAll('.py-row')];
    let walkthrough;
    if (window.MotionKit?.codeWalkthrough && window.gsap) {
      const timeline = gsap.timeline({paused:true});
      walkthrough = MotionKit.codeWalkthrough(timeline, '#loop-code-host', {
        filename:'bai-tap.py', lang:'Python', lines:${JSON.stringify(loopLines)},
        steps:[
          {lines:[1],label:'Khởi tạo',vars:{total:0}},
          ...[3,8,4].map((score,i) => ({lines:[2,3], label:'Lượt ' + (i+1), vars:{score, total:totals[i+1]}, tone:'emerald'})),
        ],
      });
      timeline.progress(1);
    }
    window.__seek = p => {
      const completed = steps.filter(step => p >= step).length;
      if (walkthrough) walkthrough.applyStep(completed);
      rows.forEach((row,i) => {
        row.dataset.current = String(completed === i+1);
        row.querySelector('i').style.transform = 'scaleX(' + Math.max(0, Math.min(1, (p - steps[i] + .09) / .09)) + ')';
      });
      document.querySelector('#running-total').textContent = String(totals[completed]);
    };`,
    caption:'Sau mỗi lượt, total giữ tổng của các phần tử đã duyệt.',
  },
  {
    id:'dieu-kien', title:'Điều kiện chọn đúng một nhánh', label:'Rẽ nhánh if', motif:branchIcon,
    narration:'Trong ví dụ này, ta tự đặt mốc đạt là mười điểm. Python so sánh tổng mười lăm với mốc mười. Vì mười lăm lớn hơn hoặc bằng mười, nhánh đúng trả về Đạt. Nếu tổng nhỏ hơn mười, chương trình đi vào nhánh còn lại.',
    html:`<div class="py-decision" data-learning-model="threshold-branch">
      <div class="py-condition">15 ≥ 10?</div>
      <svg class="py-fork" viewBox="0 0 600 62" preserveAspectRatio="none" aria-hidden="true">
        <path d="M300 0V17C300 38 148 26 148 57M300 17C300 38 452 26 452 57" fill="none" stroke="#97a7bc" stroke-width="2"/>
        <path id="branch-trace" d="M300 0V17C300 38 148 26 148 57" fill="none" stroke="#078577" stroke-width="3.2"/>
        <path id="branch-tip" d="m142 53 6 9 6-9z" fill="#078577"/>
      </svg>
      <div class="py-outcomes" data-keep-columns>
        <div id="decision-pass" class="py-result"><small>Đúng</small><strong>Đạt</strong></div>
        <div class="py-result"><small>Sai</small><strong>Chưa đạt</strong></div>
      </div>
      <pre class="py-code"><code><span class="py-key">if</span> total &gt;= <span class="py-num">10</span>:
    status = "Đạt"
<span class="py-key">else</span>:
    status = "Chưa đạt"</code></pre>
    </div>`,
    seek:`const trace = document.querySelector('#branch-trace');
    const length = trace.getTotalLength();
    trace.style.strokeDasharray = String(length);
    window.__seek = p => {
      const t = Math.max(0, Math.min(1, (p - .25) / .27));
      trace.style.strokeDashoffset = String(length * (1-t));
      document.querySelector('#branch-tip').style.opacity = t === 1 ? '1' : '0';
      document.querySelector('#decision-pass').dataset.current = String(t === 1);
    };`,
    caption:'Mốc 10 thuộc nhánh Đúng vì phép so sánh là lớn hơn hoặc bằng.',
  },
  {
    id:'chay-thu', title:'Đổi điểm và chạy thử hàm', label:'Hàm và thực hành', motif:playIcon,
    narration:'Hàm ket qua nhận danh sách điểm và trả về tổng cùng trạng thái. Khi bấm Chạy, trình duyệt thực thi chính đoạn Python trên màn hình. Hãy đổi ba điểm để có tổng đúng mười, rồi giảm một điểm và chạy lại. Dòng được tô sáng cho biết lệnh trả về nào đã được chọn.',
    html:`<div class="py-practice" data-learning-model="function-workbench">
      <div class="py-editor">
        <div class="py-editor-head"><span>bai-tap.py</span><small>MicroPython</small></div>
        <pre class="py-code"><code id="python-function">${pythonFunction.split('\n').map((line,index) => `<span class="py-source-line" data-line="${index+1}">${highlightPython(line)}</span>`).join('\n')}</code></pre>
      </div>
      <div class="py-controls" data-learning-controls>
        <label for="score-1">Lượt 1<input type="range" id="score-1" min="0" max="9" step="1" value="3"><output for="score-1">3</output></label>
        <label for="score-2">Lượt 2<input type="range" id="score-2" min="0" max="9" step="1" value="8"><output for="score-2">8</output></label>
        <label for="score-3">Lượt 3<input type="range" id="score-3" min="0" max="9" step="1" value="4"><output for="score-3">4</output></label>
        <code id="python-call" class="py-call">ket_qua([3, 8, 4])</code>
        <div class="py-actions"><button type="button" id="run-python">${playIcon}Chạy</button><button type="button" id="reset-python">Đặt lại</button></div>
        <p id="python-output" class="py-status" aria-live="polite" data-learning-state="ready">Chọn điểm rồi bấm Chạy.</p>
      </div>
    </div>`,
    seek:`const inputs = [...document.querySelectorAll('input[type="range"]')];
    const output = document.querySelector('#python-output');
    const source = document.querySelector('#python-function');
    const lineElements = [...source.querySelectorAll('.py-source-line')];
    const call = document.querySelector('#python-call');
    const run = document.querySelector('#run-python');
    const initial = inputs.map(input => input.value);
    let worker;
    let workerUrl;
    let timer;
    const readScores = () => inputs.map(input => Number(input.value));
    function stopWorker() {
      worker?.terminate();
      worker = undefined;
      if (workerUrl) URL.revokeObjectURL(workerUrl);
      workerUrl = undefined;
    }
    function updateLabels() {
      if (run.disabled) {
        clearTimeout(timer);
        stopWorker();
        run.disabled = false;
      }
      inputs.forEach(input => input.nextElementSibling.textContent = input.value);
      call.textContent = 'ket_qua([' + readScores().join(', ') + '])';
      lineElements.forEach(line => line.removeAttribute('data-active'));
      output.textContent = 'Chọn điểm rồi bấm Chạy.';
      output.dataset.learningState = 'ready';
    }
    inputs.forEach(input => input.addEventListener('input', updateLabels));
    function fail(message) {
      clearTimeout(timer);
      stopWorker();
      run.disabled = false;
      output.textContent = message;
      output.dataset.learningState = 'error';
    }
    run.addEventListener('click', () => {
      run.disabled = true;
      lineElements.forEach(line => line.removeAttribute('data-active'));
      output.textContent = 'Đang chạy Python…';
      output.dataset.learningState = 'running';
      try {
        if (!worker) {
          const script = Uint8Array.from(atob('${packedWorker}'), char => char.charCodeAt(0));
          workerUrl = URL.createObjectURL(new Blob([script], {type:'text/javascript'}));
          worker = new Worker(workerUrl);
        }
        const currentWorker = worker;
        worker.onmessage = ({data}) => {
          if (worker !== currentWorker) return;
          clearTimeout(timer);
          if (workerUrl) URL.revokeObjectURL(workerUrl);
          workerUrl = undefined;
          if (!data.ok) {
            fail('Lỗi Python: ' + data.error);
            return;
          }
          run.disabled = false;
          const passed = data.status === 'Đạt';
          output.textContent = data.line;
          output.dataset.learningState = passed ? 'pass' : 'below';
          lineElements[passed ? 3 : 4]?.setAttribute('data-active', '');
        };
        worker.onerror = () => { if (worker === currentWorker) fail('Không khởi động được bộ chạy Python.'); };
        timer = setTimeout(() => fail('Chạy Python quá thời gian. Hãy thử lại.'), 8000);
        worker.postMessage({source:source.textContent, scores:readScores()});
      } catch {
        fail('Không khởi động được bộ chạy Python.');
      }
    });
    document.querySelector('#reset-python').addEventListener('click', () => {
      inputs.forEach((input,index) => { input.value = initial[index]; });
      updateLabels();
    });
    window.__seek = () => {};`,
    caption:'Thử tổng bằng 10, rồi giảm xuống 9 để kiểm tra điều kiện.',
  },
];

function renderSlide(slide: typeof slides[number]) {
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${slide.title}</title>
<style>${css}</style></head><body data-stage-mode="fixed">
<main class="h5-stage py-stage" data-archetype="frameless-canvas">
  <header class="h5-hdr">
    <span class="py-meta h5-badge">${slide.motif} Python · ${slide.label}</span>
    <h1 class="h5-title">${slide.title}</h1>
  </header>
  <div class="h5-body">
    <div class="py-model">${slide.html}</div>
    <p class="py-note st-caption">${slide.caption}</p>
  </div>
</main>
<script>
${slide.seek}
window.addEventListener('message', e => { if(e.source === parent && e.data?.type === 'seek') window.__seek(e.data.progress); });
window.__seek(0);
</script></body></html>`;
}

const source = `# Python: Từ danh sách đến hàm
Ví dụ tự biên soạn. Mốc 10 điểm được đặt riêng cho bài thực hành.

scores = [3, 8, 4]
scores[0] == 3
scores[1] == 8
scores[2] == 4

total = 0
for score in scores:
    total += score
# 0 → 3 → 11 → 15

${pythonFunction}

if __name__ == "__main__":
    print(ket_qua(scores))
`;
await fs.writeFile(path.join(out,'bai-tap.py'), source.replace('Ví dụ tự biên soạn. Mốc 10 điểm được đặt riêng cho bài thực hành.', '# Ví dụ tự biên soạn. Mốc 10 điểm được đặt riêng cho bài thực hành.'));

const base = createStarterReelProject();
const beats: VideoBeat[] = [];
for (const slide of slides) {
  const html = renderSlide(slide);
  await fs.writeFile(path.join(out,slide.id+'.html'), html);
  const audioId = 'python-four-' + crypto.createHash('sha256').update(slide.narration).digest('hex').slice(0,16);
  const audioPath = path.join('data','tts-cache',audioId+'.mp3');
  try { await fs.access(audioPath); } catch {
    const response = await fetch('http://127.0.0.1:8018/tts',{
      method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({text:slide.narration}), signal:AbortSignal.timeout(120000),
    });
    assert.ok(response.ok, 'Local narration synthesis failed: '+response.status);
    const audio = Buffer.from(await response.arrayBuffer());
    execFileSync('ffmpeg',['-v','error','-y','-i','pipe:0','-codec:a','libmp3lame',audioPath],{input:audio});
  }
  const duration = Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',audioPath],{encoding:'utf8'}));
  assert.ok(duration>0);
  beats.push({...base.beats[0],id:slide.id,title:slide.title,narration:slide.narration,visualMode:'h5-scene',h5Html:html,h5TemplateId:'authored-python-demo',annotations:[],diagramLabels:[],sourceExcerpt:source,sourceRef:'Trang 1',audioId,durationMs:Math.ceil(duration*1000)+800});
  console.log(slide.id, duration);
}

const projectId = 'proj_qa_python_foundations';
const partial = {
  ...base,
  title:'Python nhập môn · Từ danh sách đến hàm',
  domain:'Công nghệ thông tin · Lập trình Python',
  beats,
  assets:[{id:'python-source',kind:'document' as const,name:'Bài tập Python',mimeType:'text/plain',sizeBytes:Buffer.byteLength(source),extractedText:'[Trang 1]\n'+source}],
  groundingMode:'strict-source' as const,
  aspectRatio:'16:9' as const,
  themeId:'cream-editorial' as const,
  artStyleId:'edu-whiteboard' as const,
  brandPaletteId:'tech-purple' as const,
  reviewedByTeacher:false,
};
const existing = await getProjectById(projectId);
const project = existing ? await updateProjectFromSnapshot(existing, partial) : await createProject(partial, projectId);
assert.ok(project);
await fs.writeFile(path.join(out,'project.json'),JSON.stringify(project,null,2));
await fs.writeFile(path.join(out,'lecture.srt'),compileProjectSubtitles(project,'srt'));
for(const aspectRatio of ['16:9','9:16'] as const) {
  const file = aspectRatio === '16:9' ? 'preview.html' : 'preview-portrait.html';
  const result = await buildStandaloneLmsHtml({...project,aspectRatio},{requireAudio:true});
  await fs.writeFile(path.join(out,file),result.html);
}
const practice = await buildStandaloneLmsHtml({...project,aspectRatio:'9:16',beats:[beats[3]]},{requireAudio:true});
await fs.writeFile(path.join(out,'run-python.html'),practice.html);
await fs.copyFile(path.join(runtimeDir,'LICENSE'),path.join(out,'MICROPYTHON-LICENSE.txt'));
console.log(JSON.stringify({id:projectId,scenes:beats.length,durationMs:beats.reduce((total,b)=>total+b.durationMs,0)}));
