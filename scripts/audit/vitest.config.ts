import path from 'node:path';
import {defineConfig} from 'vitest/config';
export default defineConfig({test:{environment:'node',include:['src/server/browser-h5-verifier.visual.test.ts','src/core/h5-frame-bridge.visual.test.ts'],setupFiles:['scripts/audit/trace.setup.ts']},resolve:{alias:{'@':path.resolve('src')}}});
