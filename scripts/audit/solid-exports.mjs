import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const directory = resolve(process.argv[2] || 'docs/full-audit-2026-12-11/subject-plugins-2026-12-12/solids');
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});

function measure(id) {
  const original = window.MathViz.drawPolyhedron;
  let drawing;
  window.MathViz.drawPolyhedron = function (target, camera, points, faces, options) {
    const result = original.apply(this, arguments);
    const host = typeof target === 'string' ? document.querySelector(target) : target;
    const pointsByScreenPosition = new Map();
    const {cx, cy, yaw, pitch, scale, mode} = camera.options;
    if (mode !== 'orthographic') throw Error('Expected an orthographic projection');
    for (const [i, point] of points.entries()) {
      const [x, y, z] = Array.isArray(point) ? point : [point.x,point.y,point.z];
      const horizontal = x*Math.cos(yaw) - y*Math.sin(yaw);
      const vertical = (x*Math.sin(yaw) + y*Math.cos(yaw))*Math.sin(pitch) + z*Math.cos(pitch);
      const position = [(cx + horizontal*scale).toFixed(1), (cy - vertical*scale).toFixed(1)].join(',');
      pointsByScreenPosition.set(position, options.vertexLabels[i]);
    }
    const labels = Array.from(host.querySelectorAll('text'), t=>t.textContent).sort();
    const polygons = Array.from(host.querySelectorAll('polygon'), polygon =>
      polygon.getAttribute('points').trim().split(/\s+/).map(pt => pointsByScreenPosition.get(pt)).sort().join('')).sort();
    const hidden = Array.from(host.querySelectorAll('line[stroke-dasharray]'), line => {
      const end = n => pointsByScreenPosition.get(line.getAttribute('x'+n)+','+line.getAttribute('y'+n));
      return [end(1),end(2)].sort().join('');
    }).sort();
    drawing = {labels, polygons, hidden, projected:Array.from(pointsByScreenPosition.keys())};
    return result;
  };
  try {
    return [0,.5,1,0,1].map(progress=>{
      drawing = undefined;
      window.__seek(progress);
      if (!drawing) throw Error(id+' did not redraw the solid');
      return drawing;
    });
  } finally {
    window.MathViz.drawPolyhedron = original;
  }
}

try {
  for (const id of ['tetra','cuboid']) {
    for (const [key, viewport] of Object.entries({wide:{width:960,height:640},portrait:{width:390,height:693}})) {
      const context = await browser.newContext({viewport,offline:true});
      try {
        const page = await context.newPage();
        const requests = [];
        page.on('request',r=>{if (/^https?:/.test(r.url())) requests.push(r.url());});
        await page.goto(pathToFileURL(resolve(directory,id+'-'+key+'.html')).href);
        await page.frameLocator('iframe.scene-layer').locator('#sim polygon').first().waitFor({state:'attached'});
        const frame = page.frames().find(f=>f.parentFrame());
        const states = await frame.evaluate(measure,id);
        for (const state of states) {
          assert.deepEqual(state.labels,Array.from(id==='tetra'?'ABCS':'ABCDEFGH'));
          assert.deepEqual(state.polygons,id==='tetra'?['ABC','ABS','ACS','BCS']:['ABCD','ABEF','ADEH','BCFG','CDGH','EFGH']);
          assert.deepEqual(state.hidden,id==='tetra'?['BC']:['BC','CD','CG']);
        }
        assert.deepEqual(states[0],states[3]);
        assert.deepEqual(states[2],states[4]);
        assert.notDeepEqual(states[0].projected,states[2].projected);
        assert.deepEqual(requests,[]);
        console.log(id,key,'OK');
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
