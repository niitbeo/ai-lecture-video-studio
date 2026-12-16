/** An authoring hint for player chrome. Readiness still tests the real controls in a browser. */
export function declaresBezierControls(html: string): boolean {
  return /\bDesignViz\s*\.\s*bezierLab\s*\(/.test(html) && /["']?\binteractive["']?\s*:\s*true\b/.test(html);
}

export function hasLearningControls(html: string): boolean {
  return /<(?:input|button|select|textarea)\b/i.test(html) || declaresBezierControls(html);
}
