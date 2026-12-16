/** Read a single explicitly specified worked example. A page may contain multiple exercises. */
export function neuronReference(text = '') {
  const source = text.replace(/−/g, '-');
  const number = /[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/i;
  function vector(key: string) {
    const matches = [...source.matchAll(new RegExp('\\b' + key + '\\s*=\\s*\\[([^\\]]*)\\]', 'gi'))];
    if (matches.length !== 1) return undefined;
    const parts = matches[0][1].split(/[,;]/).map(v => v.trim());
    const numeric = new RegExp('^' + number.source + '$', 'i');
    return parts.every(v => numeric.test(v) && Number.isFinite(Number(v))) ? parts.map(Number) : undefined;
  }
  const x = vector('x'), w = vector('w');
  const biases = [...source.matchAll(new RegExp('\\bb\\s*=\\s*(' + number.source + ')(?=[ \\t]*(?:$|[;\\n]|[.,](?=\\s|$)))', 'gi'))];
  const activations = [...new Set(Array.from(source.matchAll(/\b(relu|sigmoid|tanh|linear|identity)\b/gi), m => m[1].toLowerCase()))];
  if (x && w && x.length === w.length && biases.length === 1 && Number.isFinite(Number(biases[0][1])) && activations.length === 1) {
    return {x, w, bias:Number(biases[0][1]), activation:activations[0]};
  }
}
