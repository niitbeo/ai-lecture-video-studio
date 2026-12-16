/**
 * Restore missing `$...$` math delimiters around bare LaTeX fragments extracted
 * from textbook PDFs / OCR / Markdown — idempotent, 0 AI tokens.
 *
 * Ported & extended from HKUDS/DeepTutor `reading/latex_delimit.py` to support
 * Vietnamese, English, and CJK academic textbooks while strictly protecting:
 *  - Fenced & inline code blocks (```...```, ~~~...~~~, `...`)
 *  - Already-delimited math (`$$...$$`, `$...$`, `\(...\)`, `\[...\]`)
 *  - Currency prices (`$100`, `$45.50`, `$12,000`)
 *  - Markdown links & bare URLs (`https://...`, `http://...`)
 *  - Code / asset identifiers (`asset_abc_img_1`, `user_id`, `C:\Users\...`)
 */

const LATEX_COMMANDS = [
  'Delta', 'Downarrow', 'Gamma', 'Lambda', 'Leftarrow', 'Leftrightarrow', 'Omega', 'Phi', 'Pi',
  'Psi', 'Rightarrow', 'Sigma', 'Theta', 'Uparrow', 'Upsilon', 'Xi', 'alpha', 'angle', 'approx',
  'arccos', 'arcsin', 'arctan', 'ast', 'bar', 'because', 'beta', 'bigcap', 'bigcup', 'bigoplus',
  'bigotimes', 'binom', 'boldsymbol', 'bullet', 'cap', 'cdot', 'cdots', 'cfrac', 'chi', 'circ',
  'cong', 'coprod', 'cos', 'cot', 'csc', 'cup', 'dbinom', 'ddot', 'ddots', 'deg', 'degree',
  'delta', 'dfrac', 'div', 'dot', 'dots', 'downarrow', 'emptyset', 'epsilon', 'equiv', 'eta',
  'exists', 'exp', 'forall', 'frac', 'gamma', 'ge', 'geq', 'gets', 'hat', 'iiint', 'iint', 'in',
  'infty', 'int', 'iota', 'kappa', 'lambda', 'land', 'ldots', 'le', 'leftarrow', 'leftrightarrow',
  'leq', 'lg', 'lim', 'ln', 'log', 'lor', 'mapsto', 'mathbf', 'mathcal', 'mathit', 'mathrm',
  'max', 'measuredangle', 'min', 'mp', 'mu', 'nabla', 'ne', 'neg', 'neq', 'nexists', 'ni',
  'notin', 'nu', 'odot', 'oint', 'omega', 'omicron', 'ominus', 'operatorname', 'oplus', 'oslash',
  'otimes', 'overbrace', 'overleftarrow', 'overline', 'overrightarrow', 'parallel', 'partial',
  'perp', 'phi', 'pi', 'pm', 'pmb', 'prime', 'prod', 'propto', 'psi', 'rho', 'rightarrow', 'sec',
  'sigma', 'sim', 'simeq', 'sin', 'sqrt', 'square', 'star', 'subset', 'subseteq', 'substack',
  'sum', 'supset', 'supseteq', 'tan', 'tau', 'text', 'tfrac', 'therefore', 'theta', 'tilde',
  'times', 'to', 'triangle', 'underbrace', 'underline', 'uparrow', 'upsilon', 'varepsilon',
  'varnothing', 'varphi', 'varpi', 'varrho', 'varsigma', 'vartheta', 'vdots', 'vec', 'widehat',
  'widetilde', 'xi', 'zeta',
].sort((a, b) => b.length - a.length);

// Nested braces up to 3 levels deep: \frac{\sqrt{a^{2}+b^{2}}}{2}
const BRACE_GROUP = String.raw`\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}`;
const FRAG_CMD = LATEX_COMMANDS.join('|');
const FRAG_ARGS = String.raw`(?:\s*${BRACE_GROUP}){1,2}`;
const FRAG_SUBS = String.raw`(?:[\^_](?:${BRACE_GROUP}|[0-9A-Za-z]))*`;
const FRAGMENT_RE = new RegExp(
  String.raw`\\(?:${FRAG_CMD})(?:${FRAG_ARGS})?${FRAG_SUBS}`,
  'g',
);
const FRAGMENT_STICKY_RE = new RegExp(
  String.raw`\\(?:${FRAG_CMD})(?:${FRAG_ARGS})?${FRAG_SUBS}`,
  'y',
);

// Bare superscript (x^2, e^{-x}) or braced/adjacent subscript (x_{n+1}, a_1)
const CARET_SUP_RE = new RegExp(
  String.raw`(?<![0-9A-Za-z$\\_])([A-Za-z]\^(?:${BRACE_GROUP}|[0-9A-Za-z]{1,3}))`,
  'g',
);
const BRACED_SUB_RE = new RegExp(
  String.raw`(?<![0-9A-Za-z$\\_])([A-Za-z]_(?:${BRACE_GROUP}))`,
  'g',
);
const ADJACENT_SUB_RE = new RegExp(
  String.raw`(?<![0-9A-Za-z$\\_])([A-Za-z]_[0-9]{1,3})`,
  'g',
);

// CJK + Vietnamese diacritic characters (non-ASCII prose signal)
const NON_ASCII_PROSE_RE = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef\u00c0-\u024f\u1e00-\u1eff]/;
const LOWERCASE_WORD_RE = /(?<![A-Za-z\\])[a-z]{2,}/;
const NON_CJK_RUN_RE = /[^\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/g;

const MD_LINK_STICKY_RE = /!?\[[^\]]*\]\([^)\s]*\)/y;
const BARE_URL_STICKY_RE = /https?:\/\/\S+/y;
const CURRENCY_STICKY_RE = /\$\d[\d,.]*(?:[kKmMbB](?![A-Za-z]))?(?![A-Za-z_^\\{])/y;

function isAsciiLetter(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isAsciiAlnum(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (code >= 48 && code <= 57) || isAsciiLetter(ch);
}

function leftOk(chunk: string, start: number): boolean {
  if (start === 0) return true;
  const prev = chunk[start - 1];
  // Block escaped/delimiter/brace/path contexts (e.g. C:\sin, foo\bar, {\frac)
  if (prev === '\\' || prev === '$' || prev === '{' || prev === ':') return false;
  if (isAsciiAlnum(prev)) return false;
  return true;
}

function rightOk(chunk: string, end: number): boolean {
  if (end >= chunk.length) return true;
  const nxt = chunk[end];
  if (nxt === '\\') {
    FRAGMENT_STICKY_RE.lastIndex = end;
    if (FRAGMENT_STICKY_RE.test(chunk)) return true;
  }
  return !(isAsciiLetter(nxt) || nxt === '\\' || nxt === '$' || nxt === '{');
}

function isMathDominantRun(run: string): boolean {
  if (!run.includes('=') || run.includes('://')) return false;
  const matches = run.match(FRAGMENT_RE);
  if (!matches || matches.length < 2) return false;
  const stripped = run.replace(FRAGMENT_RE, ' ');
  return !LOWERCASE_WORD_RE.test(stripped) && !NON_ASCII_PROSE_RE.test(stripped);
}

function wrapMathRuns(line: string): string | null {
  let out = '';
  let pos = 0;
  let changed = false;
  NON_CJK_RUN_RE.lastIndex = 0;
  for (let m = NON_CJK_RUN_RE.exec(line); m; m = NON_CJK_RUN_RE.exec(line)) {
    const run = m[0];
    const core = run.trim();
    if (!core || !isMathDominantRun(core)) continue;
    changed = true;
    const leadLen = run.length - run.trimStart().length;
    const trailLen = run.length - run.trimEnd().length;
    const left = run.slice(0, leadLen);
    const right = trailLen > 0 ? run.slice(run.length - trailLen) : '';
    out += line.slice(pos, m.index) + `${left}$${core}$${right}`;
    pos = m.index + run.length;
  }
  if (!changed) return null;
  out += line.slice(pos);
  return out;
}

function wrapCommands(chunk: string): string {
  if (!chunk.includes('\\')) return chunk;
  let out = '';
  let pos = 0;
  let depth = 0;
  let cursor = 0;
  FRAGMENT_RE.lastIndex = 0;
  for (let m = FRAGMENT_RE.exec(chunk); m; m = FRAGMENT_RE.exec(chunk)) {
    const start = m.index;
    const end = start + m[0].length;
    while (cursor < start) {
      const ch = chunk[cursor];
      if (ch === '\\') {
        cursor += 2;
        continue;
      }
      if (ch === '{') depth += 1;
      else if (ch === '}') depth = Math.max(0, depth - 1);
      cursor += 1;
    }
    if (depth > 0 || !leftOk(chunk, start) || !rightOk(chunk, end)) {
      continue;
    }
    out += chunk.slice(pos, start) + `$${m[0]}$`;
    pos = end;
  }
  if (pos === 0) return chunk;
  out += chunk.slice(pos);
  return out;
}

function hasAdjacentNonAsciiProse(chunk: string, pos: number, step: -1 | 1): boolean {
  let j = pos;
  if (j >= 0 && j < chunk.length && chunk[j] === ' ') j += step;
  // Inspect the immediately adjacent token (up to 8 non-space chars) so Vietnamese words
  // ending in ASCII letters (e.g. "dãy a_1", "biến x_0") still register as Vietnamese prose!
  for (let steps = 0; steps < 8 && j >= 0 && j < chunk.length; steps += 1) {
    const ch = chunk[j];
    if (/\s/.test(ch)) break;
    if (NON_ASCII_PROSE_RE.test(ch)) return true;
    j += step;
  }
  return false;
}

function wrapSubSup(chunk: string): string {
  if (!chunk.includes('^') && !chunk.includes('_')) return chunk;

  const replacePattern = (input: string, re: RegExp, requireNonAsciiAdjacency: boolean): string => {
    let out = '';
    let pos = 0;
    re.lastIndex = 0;
    for (let m = re.exec(input); m; m = re.exec(input)) {
      const frag = m[1];
      const start = m.index;
      const end = start + frag.length;
      if (!rightOk(input, end)) continue;
      if (requireNonAsciiAdjacency) {
        const leftHit = hasAdjacentNonAsciiProse(input, start - 1, -1);
        const rightHit = hasAdjacentNonAsciiProse(input, end, 1);
        if (!leftHit && !rightHit) continue;
      }
      out += input.slice(pos, start) + `$${frag}$`;
      pos = end;
    }
    if (pos === 0) return input;
    return out + input.slice(pos);
  };

  let res = replacePattern(chunk, CARET_SUP_RE, false);
  res = replacePattern(res, BRACED_SUB_RE, false);
  if (NON_ASCII_PROSE_RE.test(res)) {
    res = replacePattern(res, ADJACENT_SUB_RE, true);
  }
  return res;
}

function splitSegments(text: string): Array<{ chunk: string; protected: boolean }> {
  const out: Array<{ chunk: string; protected: boolean }> = [];
  let plainStart = 0;
  let i = 0;
  const n = text.length;

  const flushPlain = (endIdx: number) => {
    if (endIdx > plainStart) {
      out.push({ chunk: text.slice(plainStart, endIdx), protected: false });
    }
  };

  while (i < n) {
    const ch = text[i];

    // 1. Inline / fenced code (`...`, ```...```, ~~~...~~~)
    if (ch === '`' || (ch === '~' && text.startsWith('~~~', i))) {
      let endMarker = i + 1;
      while (endMarker < n && text[endMarker] === ch) endMarker += 1;
      const delimiter = text.slice(i, endMarker);
      const end = text.indexOf(delimiter, endMarker);
      const nextPos = end !== -1 ? end + delimiter.length : n;
      flushPlain(i);
      out.push({ chunk: text.slice(i, nextPos), protected: true });
      i = nextPos;
      plainStart = i;
      continue;
    }

    // 2. Display math $$...$$, currency ($100), or inline math $...$
    if (ch === '$') {
      if (text.startsWith('$$', i)) {
        const end = text.indexOf('$$', i + 2);
        const nextPos = end !== -1 ? end + 2 : n;
        flushPlain(i);
        out.push({ chunk: text.slice(i, nextPos), protected: true });
        i = nextPos;
        plainStart = i;
        continue;
      }

      // Check standalone currency token first so "$100 và $120" never merges into math!
      CURRENCY_STICKY_RE.lastIndex = i;
      const currMatch = CURRENCY_STICKY_RE.exec(text);
      if (currMatch) {
        const nextPos = i + currMatch[0].length;
        flushPlain(i);
        out.push({ chunk: currMatch[0], protected: true });
        i = nextPos;
        plainStart = i;
        continue;
      }

      // Inline $...$ math (stops at unescaped $ on same line/paragraph)
      let j = i + 1;
      while (j < n && text[j] !== '$' && text[j] !== '\n') {
        if (text[j] === '\\') j += 1;
        j += 1;
      }
      if (j < n && text[j] === '$' && j > i + 1) {
        const nextPos = j + 1;
        flushPlain(i);
        out.push({ chunk: text.slice(i, nextPos), protected: true });
        i = nextPos;
        plainStart = i;
        continue;
      }
      i += 1;
      continue;
    }

    // 3. \(...\) and \[...\] delimited math
    if (ch === '\\' && (text[i + 1] === '(' || text[i + 1] === '[')) {
      const close = text[i + 1] === '(' ? '\\)' : '\\]';
      const end = text.indexOf(close, i + 2);
      const nextPos = end !== -1 ? end + 2 : n;
      flushPlain(i);
      out.push({ chunk: text.slice(i, nextPos), protected: true });
      i = nextPos;
      plainStart = i;
      continue;
    }

    // 4. Markdown links / images & bare URLs
    if (ch === '[' || ch === '!' || ch === 'h') {
      MD_LINK_STICKY_RE.lastIndex = i;
      BARE_URL_STICKY_RE.lastIndex = i;
      const m = MD_LINK_STICKY_RE.exec(text) || BARE_URL_STICKY_RE.exec(text);
      if (m) {
        flushPlain(i);
        out.push({ chunk: m[0], protected: true });
        i += m[0].length;
        plainStart = i;
        continue;
      }
    }

    i += 1;
  }

  flushPlain(n);
  return out;
}

function processPlainLine(line: string): string {
  if (!line || (!line.includes('\\') && !line.includes('^') && !line.includes('_'))) {
    return line;
  }
  const wrapped = wrapMathRuns(line);
  if (wrapped !== null) {
    return splitSegments(wrapped)
      .map((seg) => (seg.protected ? seg.chunk : wrapSubSup(wrapCommands(seg.chunk))))
      .join('');
  }
  const withCommands = wrapCommands(line);
  // Protect newly wrapped command spans before wrapping bare sub/superscripts
  if (withCommands !== line) {
    return splitSegments(withCommands)
      .map((seg) => (seg.protected ? seg.chunk : wrapSubSup(seg.chunk)))
      .join('');
  }
  return wrapSubSup(line);
}

/**
 * Wraps bare LaTeX math fragments in `$...$` for reliable KaTeX & H5 formula extraction.
 * Strictly idempotent: calling `delimitBareLatex(delimitBareLatex(x))` returns identical output.
 */
export function delimitBareLatex(text: string): string {
  if (!text || (!text.includes('\\') && !text.includes('^') && !text.includes('_'))) {
    return text;
  }
  return splitSegments(text)
    .map((seg) => {
      if (seg.protected) return seg.chunk;
      if (!seg.chunk.includes('\n')) return processPlainLine(seg.chunk);
      return seg.chunk.split('\n').map(processPlainLine).join('\n');
    })
    .join('');
}
