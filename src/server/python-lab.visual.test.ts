import { expect, it } from 'vitest';
import { pythonLabContractIssues, requiresPythonLab } from '@/core/python-lab';
import { closeBrowserH5Verifier, verifyH5InBrowser } from './browser-h5-verifier';

const python = {domain:'Lập trình Python', projectTitle:'Python nhập môn'};
const lab = `<html><body data-stage-mode="fixed"><main class="h5-stage">
<h1 class="h5-title">Cộng dồn bằng Python</h1><div class="h5-body">
<section data-python-lab style="width:90%;max-width:560px">
<pre><code data-python-source>total = sum([3, 8, 4])
print(total)</code></pre>
<button type="button" data-python-run>Chạy Python</button>
<button type="button" data-python-reset>Đặt lại</button>
<pre data-learning-state data-python-output aria-live="polite"></pre>
</section></div></main><script>window.__seek=function(){};</script></body></html>`;

it('reserves execution for Python practice and requires actual visible exercise markup', () => {
  expect(requiresPythonLab({title:'Chạy thử hàm', narration:'Bấm Chạy.'}, python)).toBe(true);
  expect(requiresPythonLab({title:'Cấu trúc hàm', narration:'Quan sát khai báo hàm.'}, python)).toBe(false);
  expect(requiresPythonLab({title:'Chạy thử hàm', narration:'Bấm Chạy.'}, {domain:'JavaScript'})).toBe(false);
  expect(pythonLabContractIssues('<!--' + lab + '-->', true)).toHaveLength(5);
  expect(pythonLabContractIssues(lab, true)).toEqual([]);
  expect(pythonLabContractIssues(lab + '<script>AlgoViz.terminal("#fake", {})</script>', true)).toHaveLength(1);
});

it.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('accepts the bundled runner in Chrome and rejects a button with a fabricated response', async () => {
  try {
    const good = await verifyH5InBrowser({html:lab, forceRun:true});
    expect(good.issues.filter(issue=>issue.code==='INTERACTION_STATE_ERROR')).toEqual([]);
    const fake = lab.replace('</body>', `<script>
      document.querySelector('[data-python-run]').addEventListener('click', event => {
        event.stopImmediatePropagation();
        const out = document.querySelector('[data-python-output]');
        out.textContent = '15';
        out.dataset.pythonRunState = 'done';
      }, true);
    </script></body>`);
    const bad = await verifyH5InBrowser({html:fake, forceRun:true, checkBothAspectRatios:false});
    expect(bad.issues.some(issue => issue.messageVi.includes('không thực thi chính đoạn Python'))).toBe(true);
  } finally {
    await closeBrowserH5Verifier();
  }
}, 45000);
