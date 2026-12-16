export interface CommandRecord { cmd: string; output: string[]; exit?: number }
export interface ReplayFrame { line: number; vars: Record<string, unknown> }
export type ReplaySource =
  | {kind: 'terminal'; commands: CommandRecord[]}
  | {kind: 'code'; lines: string[]; python: boolean; variables?: Record<string, unknown>; steps?: ReplayFrame[]}
  | {kind:'both'; items:ReplaySource[]}
  | {kind: 'ambiguous'};

function examples(text: string, terminal: boolean): ReplaySource[] {
  const results: ReplaySource[] = [];
  const pattern = /^[ \t]*```([\w+-]+)[ \t]*\n([\s\S]*?)\n[ \t]*```[ \t]*(?=\n|$)/gm;
  const normalized = text.replace(/\r\n?/g, '\n');
  for (const match of normalized.matchAll(pattern)) {
    const lang = match[1].toLowerCase();
    const lines = match[2].split('\n');
    if (terminal && ['console','terminal'].includes(lang)) {
      const commands: CommandRecord[] = [];
      let current: CommandRecord | undefined;
      for (const line of lines) {
        if (line.startsWith('$ ')) {
          current = {cmd:line.slice(2), output:[]};
          commands.push(current);
        } else if (!current || current.exit !== undefined) {
          current = undefined;
          break;
        } else if (/^\[exit -?\d+\]$/i.test(line)) {
          current.exit = Number(line.slice(6,-1));
        } else current.output.push(line);
      }
      results.push(current && commands.every(c => c.cmd.trim()) ? {kind:'terminal',commands} : {kind:'ambiguous'});
    } else if (!terminal && ['py','python','js','javascript','ts','typescript'].includes(lang)) {
      const after = normalized.slice(match.index + match[0].length);
      const endState = /^\s*(?:Biến cuối|Final variables)\s*\(JSON\)\s*:\s*(\{[^\n]*\})/i.exec(after);
      let variables: Record<string, unknown> | undefined;
      if (endState) {
        try { variables = JSON.parse(endState[1]); } catch { results.push({kind:'ambiguous'}); continue; }
      }
      const annotation = after.split(/\n(?![ \t]*(?:Biến cuối|Final variables|Vết chạy|Trace)\s*\(JSON\)|[ \t]*$)/im,1)[0];
      const trace = /^(?:Vết chạy|Trace)\s*\(JSON\)\s*:\s*(\[[^\n]*\])/im.exec(annotation);
      let steps: ReplayFrame[] | undefined;
      if (trace) {
        try {
          const entries = JSON.parse(trace[1]);
          if (!Array.isArray(entries) || !entries.length || !entries.every(st => st && Number.isInteger(st.line) && st.line >= 0 &&
            st.line < lines.length && st.vars && typeof st.vars === 'object' && !Array.isArray(st.vars))) {
            results.push({kind:'ambiguous'}); continue;
          }
          steps = entries;
        } catch { results.push({kind:'ambiguous'}); continue; }
      }
      results.push({kind:'code', lines, steps, python:['python','py'].includes(lang), variables});
    }
  }
  return results;
}

export function replaySource(html: string, excerpt?: string, page?: string): ReplaySource | undefined {
  const terminal = /\bAlgoViz\s*\.\s*terminal\s*\(/.test(html);
  const stepper = /\bAlgoViz\s*\.\s*codeStepper\s*\(/.test(html);
  if (terminal && stepper) {
    const items = [replaySource('AlgoViz.terminal(', excerpt, page),replaySource('AlgoViz.codeStepper(', excerpt, page)]
      .filter((item):item is ReplaySource=>item !== undefined);
    return items.length ? {kind:'both', items} : undefined;
  }
  if (!terminal && !stepper) return;
  const matches = examples(excerpt ?? '',terminal);
  if (!matches.length) {
    const pageExamples = examples(page ?? '',terminal);
    return pageExamples.length === 1 ? pageExamples[0] : pageExamples.length ? {kind:'ambiguous'} : undefined;
  }
  if (matches.length > 1) return {kind:'ambiguous'};
  const selected = matches[0];
  if (!page || selected.kind === 'ambiguous') return selected;
  const candidates = examples(page,terminal).filter(item => {
    if (selected.kind === 'code' && item.kind === 'code') return item.python === selected.python && item.lines.join('\n') === selected.lines.join('\n');
    if (selected.kind === 'terminal' && item.kind === 'terminal') return JSON.stringify(item.commands.map(c=>c.cmd)) === JSON.stringify(selected.commands.map(c=>c.cmd));
    return false;
  });
  return candidates.length === 1 ? candidates[0] : {kind:'ambiguous'};
}
