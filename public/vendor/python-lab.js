(function () {
  'use strict';
  if (window.PythonLab) return;

  const INITIAL = 'Bấm Chạy Python để xem kết quả.';
  const CONTROL_SELECTOR = 'input[type="number"][data-python-arg],input[type="range"][data-python-arg]';
  const mounted = new WeakSet();

  function colorLine(row, text) {
    const tokens = /#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:def|if|elif|else|for|while|in|return|import|from|try|except|class|lambda|pass|break|continue|and|or|not|is|True|False|None)\b|\b\d+(?:\.\d+)?\b/g;
    let cursor = 0;
    for (const match of text.matchAll(tokens)) {
      row.append(text.slice(cursor, match.index));
      const token = document.createElement('span');
      token.className = 'py-lab-token-' + (match[0][0] === '#' ? 'comment'
        : /^['"]/.test(match[0]) ? 'string' : /^\d/.test(match[0]) ? 'number' : 'keyword');
      token.textContent = match[0];
      row.append(token);
      cursor = match.index + match[0].length;
    }
    row.append(text.slice(cursor));
  }

  function mount(lab) {
    if (mounted.has(lab)) return;
    const source = lab.querySelector('pre code[data-python-source]');
    const run = lab.querySelector('button[data-python-run]');
    const reset = lab.querySelector('button[data-python-reset]');
    const output = lab.querySelector('[data-python-output][data-learning-state]');
    if (!source || !run || !reset || !output) return;
    mounted.add(lab);

    // Render line numbers without changing the text that Python receives.
    const rawLines = source.textContent.replace(/^\s*\n|\n\s*$/g, '').split('\n');
    const indentation = Math.min(...rawLines.filter(line => line.trim()).map(line => line.match(/^\s*/)[0].length));
    source.textContent = '';
    rawLines.forEach((line, index) => {
      if (index) source.append('\n');
      const row = document.createElement('span');
      row.dataset.pythonLine = String(index + 1);
      colorLine(row, line.slice(indentation));
      source.appendChild(row);
    });

    const inputs = Array.from(lab.querySelectorAll(CONTROL_SELECTOR));
    const defaults = inputs.map(input => input.value);
    let worker, workerUrl, timer;

    function show(state, text) {
      output.dataset.pythonRunState = state;
      output.textContent = text;
    }

    function stop() {
      clearTimeout(timer);
      worker?.terminate();
      if (workerUrl) URL.revokeObjectURL(workerUrl);
      worker = undefined;
      workerUrl = undefined;
      run.disabled = false;
    }

    function updateValues() {
      const values = lab.querySelectorAll('[data-python-value]');
      for (const label of values) {
        const input = inputs.find(item => item.dataset.pythonArg === label.dataset.pythonValue);
        if (input) label.textContent = input.value;
      }
      stop();
      show('idle', INITIAL);
    }

    inputs.forEach(input => input.addEventListener('input', updateValues));
    reset.addEventListener('click', () => {
      inputs.forEach((input, index) => { input.value = defaults[index]; });
      updateValues();
    });
    run.addEventListener('click', () => {
      const args = inputs.map(input => ({ name: input.dataset.pythonArg, value: input.valueAsNumber }));
      const names = new Set(args.map(arg => arg.name));
      if (args.some(arg => !/^[A-Za-z][A-Za-z0-9_]{0,29}$/.test(arg.name) || !Number.isFinite(arg.value)) ||
          inputs.some(input => !input.checkValidity()) || names.size !== args.length) {
        show('error', 'Kiểm tra giá trị đầu vào.');
        return;
      }
      const code = source.textContent.trim();
      if (!code || code.length > 12000) {
        show('error', 'Đoạn mã trống hoặc dài quá 12.000 ký tự.');
        return;
      }

      stop();
      show('running', 'Đang chạy Python…');
      run.disabled = true;
      try {
        if (!window.__PYTHON_LAB_WORKER__) throw new Error('Missing Python runtime');
        workerUrl = URL.createObjectURL(new Blob([window.__PYTHON_LAB_WORKER__], {type:'text/javascript'}));
        const current = worker = new Worker(workerUrl);
        worker.onmessage = ({data}) => {
          if (current !== worker) return;
          stop();
          show(data.ok ? 'done' : 'error', data.ok ? (data.result || 'Chương trình kết thúc. Không có nội dung được in.') : 'Lỗi Python: ' + data.result);
        };
        worker.onerror = () => {
          if (current !== worker) return;
          stop();
          show('error', 'Không khởi động được bộ chạy Python.');
        };
        timer = setTimeout(() => {
          stop();
          show('error', 'Đã dừng Python sau 8 giây.');
        }, 8000);
        worker.postMessage({code, args});
      } catch {
        stop();
        show('error', 'Không khởi động được bộ chạy Python.');
      }
    });
    updateValues();
  }

  function install() {
    const style = document.createElement('style');
    style.textContent = [
      '[data-python-lab] pre:has([data-python-source]){overflow-x:auto;border-radius:12px;padding:12px;background:#151e35;color:#ecf2ff;white-space:pre}',
      '[data-python-lab] [data-python-source]{font:600 1em/1.6 ui-monospace,monospace;color:inherit}',
      '[data-python-line]::before{content:attr(data-python-line);display:inline-block;width:2.2em;color:#b4bdd5;user-select:none}',
      '.py-lab-token-keyword{color:#c7b3ff}.py-lab-token-string{color:#ffe198}.py-lab-token-number{color:#92edd8}.py-lab-token-comment{color:#a8b7d3}',
      '[data-python-output]{white-space:pre-wrap;overflow-wrap:anywhere;min-height:2.4em;max-height:8em;overflow:auto}',
    ].join('\n');
    document.head.appendChild(style);
    document.querySelectorAll('[data-python-lab]').forEach(mount);
  }

  window.PythonLab = Object.freeze({mount});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, {once:true});
  else install();
}());
