/** Restricted RPC: the child can edit its own DOM, never the Studio DOM. */
export const H5_FRAME_CHANNEL = 'alv:h5-frame:v1';
export interface H5Edits {
  replacements: Array<{ orig: string; next: string }>;
  latexEdits: Array<{ origTex: string; nextTex: string; targetId?: string; inline?: {left:string;index:number;count:number} }>;
}

export function requestH5Frame<T>(frame: HTMLIFrameElement, command: string, payload: Record<string, unknown> = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    const target = frame.contentWindow;
    if (!target) { reject(new Error('Slide chưa tải xong.')); return; }
    const id = crypto.randomUUID();
    const cleanup = () => { clearTimeout(timer); window.removeEventListener('message', receive); };
    const receive = (event: MessageEvent) => {
      const data = event.data;
      if (event.source !== target || data?.channel !== H5_FRAME_CHANNEL || data.id !== id || data.type !== 'reply') return;
      cleanup();
      if (data.error) reject(new Error(String(data.error))); else resolve(data.result as T);
    };
    const timer = setTimeout(() => { cleanup(); reject(new Error('Slide không phản hồi. Vui lòng tải lại cảnh.')); }, 5000);
    window.addEventListener('message', receive);
    target.postMessage({ channel: H5_FRAME_CHANNEL, id, command, payload }, '*');
  });
}

// Self-contained function serialized into the sandbox; no parent functions or eval RPC.
function frameRuntime() {
  const channel = 'alv:h5-frame:v1';
  const win = window as unknown as { __seek?: (p: number) => void; katex?: { render: (tex: string, el: HTMLElement, opts: object) => void } };
  let textNodes: Array<{ el: HTMLElement; orig: string; style: string | null }> = [];
  let formulas: Array<{ el: HTMLElement; orig: string; current: string; style: string | null; click: (e: Event) => void }> = [];
  const render = (el: HTMLElement, tex: string) => {
    if (win.katex) win.katex.render(tex, el, { throwOnError: false, trust: false, displayMode: !!el.querySelector('.katex-display') });
    else el.textContent = tex;
    if (el.hasAttribute('data-alv-latex')) el.setAttribute('data-alv-latex',tex);
  };
  const reset = (cancel: boolean) => {
    for (const t of textNodes) { if (cancel) t.el.textContent = t.orig; t.el.removeAttribute('contenteditable'); if (t.style === null) t.el.removeAttribute('style'); else t.el.setAttribute('style', t.style); }
    for (const f of formulas) { if (cancel) render(f.el, f.orig); f.el.removeEventListener('click', f.click); if (f.style === null) f.el.removeAttribute('style'); else f.el.setAttribute('style', f.style); }
    textNodes = []; formulas = [];
  };
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (event.source !== window.parent || data?.channel !== channel || typeof data.id !== 'string') return;
    const payload = data.payload || {};
    let result: unknown = null;
    try {
      if (data.command === 'seek') {
        const p = Number(payload.progress);
        if (Number.isFinite(p)) win.__seek?.(Math.min(1, Math.max(0, p)));
      } else if (data.command === 'edit-start') {
        reset(true);
        const seen = new Set<Element>();
        for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-alv-latex], .katex-display, .katex'))) {
          const container = el.closest<HTMLElement>('[data-alv-latex], .katex-display') || el;
          const parent = container.parentElement;
          const host = !container.hasAttribute('data-alv-latex') && parent?.id &&
            Array.from(parent.childNodes).every(n=>n===container || (n.nodeType===Node.TEXT_NODE && !n.textContent?.trim())) ? parent : container;
          if (seen.has(host) || formulas.some((f) => f.el.contains(host))) continue;
          const orig = host.getAttribute('data-alv-latex') || container.getAttribute('data-alv-latex') || host.querySelector('annotation[encoding="application/x-tex"]')?.textContent || '';
          if (!orig.trim()) continue;
          seen.add(host);
          const index = formulas.length;
          const click = (e: Event) => { e.preventDefault(); e.stopPropagation(); window.parent.postMessage({channel, type:'formula', result:{origTex:orig,currentTex:formulas[index].current,targetId:String(index)}}, '*'); };
          formulas.push({el:host,orig,current:orig,style:host.getAttribute('style'),click});
          host.style.outline = '2px dashed #A855F7'; host.style.cursor = 'pointer'; host.addEventListener('click',click);
        }
        for (const el of Array.from(document.querySelectorAll<HTMLElement>('h1,h2,h3,h4,p,li,td,th,span,div'))) {
          if (el.closest('svg,script,style,code,pre,.katex,.katex-display') || formulas.some((f) => f.el.contains(el) || el.contains(f.el))) continue;
          const orig = (el.textContent || '').trim();
          if (orig.length < 2 || orig.length > 260 || Array.from(el.children).some((ch) => /^(DIV|P|H[1-4]|UL|OL|LI|TABLE|SVG|SECTION|ARTICLE|PRE|CODE)$/.test(ch.tagName))) continue;
          if (el.children.length === 1 && el.children[0].textContent?.trim() === orig) continue;
          textNodes.push({el,orig,style:el.getAttribute('style')}); el.contentEditable = 'true'; el.style.outline = '1.5px dashed #38BDF8';
        }
        result = { editableCount: textNodes.length, formulaCount: formulas.length };
      } else if (data.command === 'latex-revert') {
        const formula = formulas[Number(payload.targetId)];
        if (formula) render(formula.el, formula.current);
      } else if (data.command === 'latex-preview' || data.command === 'latex-commit') {
        const formula = formulas[Number(payload.targetId)];
        if (formula && typeof payload.tex === 'string' && payload.tex.length <= 10000) {
          render(formula.el,payload.tex);
          if (data.command === 'latex-commit') formula.current = payload.tex;
        }
      } else if (data.command === 'edit-cancel') { reset(true); }
      else if (data.command === 'edit-save') {
        result = {
          replacements: textNodes.map((t) => ({orig:t.orig,next:(t.el.textContent || '').trim()})).filter((t) => t.next && t.orig !== t.next),
          latexEdits: formulas.filter((f) => f.current !== f.orig).map((f) => {
            const left=f.el.dataset.alvDelimiter;
            const peers=left ? formulas.filter(other=>other.orig===f.orig && other.el.dataset.alvDelimiter===left) : [];
            return {origTex:f.orig,nextTex:f.current,targetId:f.el.id || undefined,...(left?{inline:{left,index:peers.indexOf(f),count:peers.length}}:{})};
          }),
        };
        reset(false);
      } else { throw new Error('Lệnh iframe không hợp lệ.'); }
      window.parent.postMessage({channel,id:data.id,type:'reply',result}, '*');
    } catch (error) { window.parent.postMessage({channel,id:data.id,type:'reply',error:String(error)}, '*'); }
  });
}

export function h5FrameBridgeScript(): string {
  // esbuild keepNames may emit __name calls inside the serialized function.
  return `<script id="alv-frame-bridge">(function(){var __name=function(fn){return fn;};(${frameRuntime.toString()})();})();</script>`;
}
