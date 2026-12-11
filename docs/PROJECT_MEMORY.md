# AI Lecture Video Studio — Project Architecture & Engineering Memory

> Living reference kept in sync with the codebase so future sessions never lose context, regress solved bugs, or re-introduce anti-patterns.

## 1. Runtime Environment & Hard Constraints
- **Local App URL:** `http://localhost:3100` (Next.js 15 / React / TypeScript / PostgreSQL).
- **Local TTS / Translation Sidecar:** VieNeu-TTS + NLLB-200 on `http://127.0.0.1:8018`.
- **Default AI Provider:** `gemini` (`gemini-3.5-flash` via Vertex AI Express `https://aiplatform.googleapis.com/v1/publishers/google`).
- **Deployment Rule:** Strictly local (`localhost:3100` + Cloudflare Tunnel when requested). NEVER deploy to Netlify or remote hosts unless explicitly instructed.

## 2. Core Pipeline Architecture (Source → Storyboard → H5 → Chromium Gate → TTS → Player)
1. **Document Ingestion** (`src/server/document-ingestor.ts`): Extracts up to `250,000` chars + up to 16 evenly sampled images from PDF/PPTX/DOCX; `src/core/textbook-outline.ts` parses multi-chapter books into Textbook Series episodes.
2. **Storyboard Generation** (`src/server/llm-storyboard-engine.ts`): Generates 12–16 beats with `sourceExcerpt` (up to `2,400` chars, contiguous list/table preservation), `sceneKind`, and `layoutRhythm`. Strict-source temperature = `0.22`.
3. **Creative-First Open-Design H5 Architecture + Optional Deterministic Toolbox** (`src/server/h5-generator.ts`, `public/vendor/echarts-viz.js`, `public/vendor/metaphor-viz.js`):
   - **100% Creative Freedom (NEVER force canned templates/archetypes!):** Prompts NEVER dictate rigid layouts (`rhythmHintMap`) or force canned visual metaphors (`pickCreativeVisualMetaphor`). The AI freely invents bespoke, topic-native visualizations (neural token streams, highlighted tables, isolated document sandboxes, interactive UIs, Bento summaries, custom SVGs) tailored strictly to the user's uploaded lecture (`rawH5Temp = 0.58` in `strict-source`).
   - **Optional Offline Precision Toolbox (`EChartsViz`, `ChartViz`, `DiagramKit`, `FlowLayout`, `MetaphorViz`, `MathViz`, `ThreeViz`, `SketchViz`):** Available offline without CDN when the AI chooses to use them (e.g., `EChartsViz.gauge` / `radar` / `bar` / `line` / `pie` for charts/scales/radars, `DiagramKit.connectBoxes` for edge-anchored arrows, `MetaphorViz.choreograph` for spotlight/laser cues).
   - **SVG Pivot & Stage Lock** (`src/core/video-dsl.ts`): `#studio-hybrid-lock` locks `.h5-stage` positioning; `gsapShim` converts pixel `transformOrigin` + `rotation` into true `svgOrigin` and normalizes raw SVG `transform="rotate(A,cx,cy)"`.
4. **4-Layer Pre-Save Verification Gate (Static → Grounding → Chromium → OpenMAIC VLM Screenshot Gate)**:
   - **Static Gate** (`auditH5SceneQuality` in `src/server/h5-generator.ts`): JS syntax check, anti-mockup guard (`VENDOR_MOCKUP_DECL_RE` including `const X = window.X || {` shadows + bare `EChartsViz.gauge("#viz")` empty-options check), no broken GSAP calls, no static un-animated orphan arrows.
   - **Grounding Gate** (`auditH5Grounding` in `src/core/source-grounding.ts`): Zero-token audit in `strict-source` catching hallucinated formulas, ungrounded `%`, synthetic baseline scores, plus explicit Negation Preservation rule (`không`, `chưa`, `cấm`, `nghiêm cấm`, `tránh`).
   - **Precision Headless Chromium DOM/Pixel Gate** (`verifyH5InBrowser` in `src/server/browser-h5-verifier.ts`): Warm persistent Chromium (`~250ms/scene`, 0 AI tokens) verifying `16:9` & `9:16` at `p=0.20` & `p=0.90` including `BLANK_CANVAS` pixel check, SVG edge/viewport clipping, HTML `position:absolute` text overlap, connector collisions, layout imbalance, and captures compact 16:9 JPEG (`captureScreenshot169`).
   - **OpenMAIC-Style VLM Screenshot Gate** (`auditH5ScreenshotWithVlm` in `src/server/vlm-h5-auditor.ts`): Fast Gemini Vision (`taskKind: 'light'`, `thinkingBudget: 0`) inspects the real rendered 16:9 screenshot for misaligned needles, clipped words, floating arrows, dead voids, and dropped negation words, feeding exact surgical fixes into the 3-attempt self-heal loop.
   - **Last-Resort DSL Rescue**: Scene DSL fallback fires ONLY on unfixable fatal crashes, grounding violations, blank canvas/stuck-invisible/stage-clip, or >=2 severe collisions.
5. **Anti-Freeze Wave Orchestration** (`src/components/VideoStudioApp.tsx` + `src/app/api/generate-h5/route.ts`):
   - Per-beat Gemini timeout = `50s` (`40s` DSL, `30s` rescue).
   - Route retries ONLY on transport/429/5xx errors (never double-retries internal quality-gate failures).
   - Client `fetch('/api/generate-h5')` has a hard `110s` `AbortController` timeout and caps frontend retries at `1x`, persisting each wave atomically (`persist: false` per beat → batch `PATCH /api/projects`) so TTS always runs reliably afterward.
6. **Offline Vendor Engines** (`public/vendor/` + `src/core/vendor-registry.ts`):
   - `echarts.min.js` + `echarts-viz.js` (`EChartsViz`), `metaphor-viz.js` (`MetaphorViz`), `diagram-kit.js` (`DiagramKit` with pill-backed edge labels), `chart-viz.js` (`ChartViz`), `flow-layout.js`, `tech-icons.js`, `domain-icons.js`, `math-viz.js`, `three-viz.js`, `sketch-viz.js`, `geo-viz.js`, etc.

## 3. Mandatory Verification Commands
- Typecheck: `npx tsc --noEmit`
- Unit & Grounding Suite: `pnpm test`
- Live Chromium Visual Regression Suite: `pnpm verify:visual`
- Production Build: `pnpm build`
