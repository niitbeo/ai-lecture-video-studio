import { describe, expect, it } from 'vitest';
import { buildVendorHeadTags, VENDOR_GLOBAL_RE, VENDOR_MOCKUP_WINDOW_RE } from '@/core/vendor-registry';
import { auditH5SceneQuality } from '@/server/h5-generator';

describe('Layer 1 — Global SimMotion injection & audit recognition', () => {
  it('auto-injects sim-motion.js for any frameless-canvas single-stage simulation even without explicit SimMotion call', () => {
    const html = `<!doctype html><html><body><div class="h5-stage" data-archetype="frameless-canvas"><div id="sim"></div></div><script>window.__seek = function(){};</script></body></html>`;
    const tags = buildVendorHeadTags(html, '/vendor');
    expect(tags).toContain('/vendor/sim-motion.js');
    expect(tags.match(/sim-motion\.js/g)?.length).toBe(1);
  });

  it('auto-injects sim-motion.js once when both frameless-canvas and InteriorViz are present', () => {
    const html = `<!doctype html><html><body><div class="h5-stage" data-shell="frameless-canvas"><div id="sim"></div></div><script>InteriorViz.floorPlan('#sim', { preset: 'living-room' }); window.__seek = function(){};</script></body></html>`;
    const tags = buildVendorHeadTags(html, '/vendor');
    expect(tags).toContain('/vendor/sim-motion.js');
    expect(tags).toContain('/vendor/interior-viz.js');
    expect(tags.match(/sim-motion\.js/g)?.length).toBe(1);
  });

  it('recognizes SimMotion as an official offline vendor global and rejects fake window.SimMotion polyfills', () => {
    expect(VENDOR_GLOBAL_RE.test('SimMotion.renderStreamParticles(layer, pts, clk)')).toBe(true);
    expect(VENDOR_MOCKUP_WINDOW_RE.test('window.SimMotion = { createRafLoop: function(){} }')).toBe(true);

    const validCustomSim = `<!doctype html><html><body><div class="h5-stage" data-shell="frameless-canvas"><div class="st-canvas" id="sim"><svg viewBox="0 0 500 320"><g id="m"></g></svg></div></div><script>
      const m = document.getElementById('m');
      SimMotion.drawExactDim(m, { x1: 60, y1: 120, x2: 260, y2: 120, label: '200 mm' });
      SimMotion.createRafLoop(function(_dt, clk){ SimMotion.renderStreamParticles(m, [[60,120],[260,120]], clk); });
      window.__seek = function(p){ return p; };
    </script></body></html>`;
    expect(auditH5SceneQuality(validCustomSim).ok).toBe(true);

    const mockedSim = validCustomSim.replace('SimMotion.drawExactDim', 'window.SimMotion = {}; SimMotion.drawExactDim');
    expect(auditH5SceneQuality(mockedSim).ok).toBe(false);
  });
});
