/** Inspect copies of saved H5 scenes using Studio's actual theme and vendor injection. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';
import { applyThemeToH5Html } from '../../src/core/video-dsl';
import { VENDOR_REGISTRY } from '../../src/core/vendor-registry';

const dir = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12');
const registry = JSON.parse(await fs.readFile(path.join(dir, 'language/registry-3100.json'), 'utf8'));
const methods = Object.fromEntries(registry.plugins.map(p => [p.global, p.functions]));
const control = process.argv.includes('--controls');
const diagnose = process.argv.includes('--diagnose');
async function loadProjects() {
  if (control) return [{ themeId:'cream-editorial', aspectRatio:'16:9', beats:[
    {h5Html:await fs.readFile(path.join(dir,'parcel/generated.h5.html'),'utf8')},
    {h5Html:'<html><body><svg><rect width="20" height="20"/></svg></body></html>'},
  ] }];
  const response = await fetch('http://127.0.0.1:3100/api/projects');
  if (!response.ok) throw new Error('Studio project list is unavailable');
  return (await response.json()).projects;
}
const projects = await loadProjects();
const allScenes = projects.flatMap(p => p.beats.filter(b => b.h5Html).map(b => ({
  html: b.h5Html, theme: p.themeId, aspect: p.aspectRatio, narration: b.narration, duration: b.durationMs,
})));
const anomalous = diagnose ? new Set(JSON.parse(await fs.readFile(path.join(dir,'saved-scenes-runtime.json'),'utf8')).records
  .filter(r=>r.errors.length || r.seekError || r.incomplete).map(r=>r.sha256)) : undefined;
const scenes = anomalous ? allScenes.filter(s=>anomalous.has(createHash('sha256').update(s.html).digest('hex'))) : allScenes;
const allowedFiles = new Set(VENDOR_REGISTRY.flatMap(v => [...v.jsFiles, ...(v.cssFiles ?? [])]));
allowedFiles.add('gsap.min.js');
const files = new Map(await Promise.all([...allowedFiles].map(async file =>
  [file, file.endsWith('.js')
    ? (await fs.readFile(path.join('public/vendor', file), 'utf8')) + '\n;window.__pluginAuditInstall();'
    : await fs.readFile(path.join('public/vendor', file))] as const)));
const host = 'http://studio-audit.invalid';
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const seen: any[] = [];
let index = 0;

function attachMonitor(catalog) {
  const tapped = new WeakSet();
  const calls = new Set();
  Object.defineProperty(window, '__pluginAuditReads', { value: () => Array.from(calls) });
  Object.defineProperty(window, '__pluginAuditInstall', { value: function () {
    for (const [name, entries] of Object.entries(catalog)) {
      const api = window[name];
      if (!api) continue;
      for (const key of entries as string[]) {
        const original = api[key];
        if (typeof original !== 'function' || tapped.has(original)) continue;
        const wrapped = new Proxy(original, { apply(fn, self, args) {
          calls.add(name + '.' + key);
          return Reflect.apply(fn, self, args);
        } });
        try { api[key] = wrapped; tapped.add(wrapped); } catch { /* Frozen APIs keep original semantics. */ }
      }
    }
  } });
}

async function inspect() {
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false });
  await context.addInitScript({content: '{const __name=fn=>fn;(' + attachMonitor.toString() + ')(' + JSON.stringify(methods) + ')}'});
  let documentHtml = '';
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.href === host + '/__scene_audit__' && route.request().isNavigationRequest()) {
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: documentHtml });
    }
    if (url.origin === host && url.pathname.startsWith('/vendor/')) {
      const name = url.pathname.slice('/vendor/'.length);
      if (files.has(name)) return route.fulfill({
        contentType: name.endsWith('.css') ? 'text/css' : 'application/javascript', body: files.get(name),
      });
      if (/^katex\/fonts\/[\w.-]+\.woff2?$/.test(name)) {
        try { return await route.fulfill({ path: path.join('public/vendor', name) }); } catch {}
      }
    }
    return route.abort();
  });
  try {
    while (index < scenes.length) {
      const i = index++;
      const scene = scenes[i];
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', e => errors.push((control || diagnose) ? e.message.slice(0,350) : e.name));
      page.on('dialog', d => d.dismiss());
      const row: any = { index: i, sha256: createHash('sha256').update(scene.html).digest('hex'), calls: [], errors };
      const scripts = Array.from(scene.html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi), m => m[1]).join('\n');
      row.literal = Object.entries(methods).some(([g, keys]) => (keys as string[]).some(k =>
        new RegExp('\\b' + g + '\\s*\\.\\s*' + k + '\\s*\\(').test(scripts)));
      try {
        const themed = applyThemeToH5Html(scene.html, scene.theme, { aspectRatio: scene.aspect,
          narration: scene.narration, beatDurationMs: scene.duration, gsapUrl: host + '/vendor/gsap.min.js', mathVendorBaseUrl: host + '/vendor' });
        documentHtml = themed;
        await page.setViewportSize(scene.aspect === '9:16' ? {width:360,height:640} : {width:960,height:540});
        await page.goto(host + '/__scene_audit__', { waitUntil: 'load', timeout: 7000 });
        const observation = await page.evaluate(async () => {
          let seekError = '';
          for (const progress of [0, .5, 1]) {
            if (typeof window.__seek === 'function') {
              try { window.__seek(progress); } catch (error) { seekError = error.name; }
            }
            await new Promise(r => setTimeout(r, 20));
          }
          return { calls: window.__pluginAuditReads().sort(), seekError, svg: !!document.querySelector('svg'),
            canvas: !!document.querySelector('canvas'), table: !!document.querySelector('table') };
        });
        Object.assign(row, observation);
      } catch (e) { row.incomplete = control ? e.message : e.name; }
      finally { await page.close(); }
      seen.push(row);
      if (seen.length % 100 === 0) console.log(seen.length + '/' + scenes.length);
    }
  } finally { await context.close(); }
}
try {
  await Promise.all(Array.from({length: 4}, inspect));
  seen.sort((a, b) => a.index - b.index);
  const observed = seen.filter(r => r.calls.length);
  const result = { projects: projects.length, scenes: seen.length, literalCalls: seen.filter(r=>r.literal).length,
    observedCalls: observed.length, observedWithoutLiteral: observed.filter(r=>!r.literal).length,
    libraries: [...new Set(observed.flatMap(r=>r.calls.map(c=>c.split('.')[0])))].sort(),
    incomplete: seen.filter(r=>r.incomplete).length, withPageErrors: seen.filter(r=>r.errors.length).length,
    records: seen };
  if (control && (!seen[0]?.calls.includes('InteriorViz.lotSetback') || seen[1]?.calls.length || result.incomplete)) {
    throw new Error('Unexpected monitoring controls: '+JSON.stringify(seen));
  }
  await fs.writeFile(path.join(dir,control ? 'saved-scenes-controls.json' : diagnose ? 'saved-scenes-errors.json' : 'saved-scenes-runtime.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({...result,records:undefined}));
} finally { await browser.close(); }
