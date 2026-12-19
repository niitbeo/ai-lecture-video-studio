/**
 * AI Lecture Video Studio — Official Lightweight Embed SDK (v1.0.0)
 * Zero dependencies · Works in HTML, WordPress, Moodle, React, Next.js, Vue.
 *
 * Declarative usage:
 *   <div data-alv-project="proj_8867c8061d" data-ratio="16:9" data-sub="vi"></div>
 *   <script src="http://localhost:3100/sdk/lecture-embed.js" async></script>
 *
 * Programmatic usage:
 *   const player = ALVEmbed.mount('#lesson', {
 *     projectId: 'proj_8867c8061d',
 *     ratio: '16:9',
 *     sub: 'vi',
 *     onProgress: ({ percent }) => console.log(percent),
 *     onEnded: () => console.log('Lesson completed!'),
 *   });
 */
(function (global) {
  'use strict';

  var currentScript = document.currentScript;
  var defaultBaseUrl = '';
  if (currentScript && currentScript.src) {
    try {
      defaultBaseUrl = new URL(currentScript.src).origin;
    } catch (_e) {
      defaultBaseUrl = window.location.origin;
    }
  } else {
    defaultBaseUrl = window.location.origin;
  }

  function buildEmbedUrl(opts) {
    var base = (opts.baseUrl || defaultBaseUrl).replace(/\/+$/, '');
    var qs = new URLSearchParams();
    if (opts.version) qs.set('version', opts.version);
    if (opts.ratio) qs.set('ratio', opts.ratio);
    if (opts.sub) qs.set('sub', opts.sub);
    if (opts.controls === false || opts.controls === '0') qs.set('controls', '0');
    if (opts.brand === false || opts.brand === '0') qs.set('brand', '0');
    if (opts.startBeat) qs.set('startBeat', String(opts.startBeat));
    if (opts.apiKey) qs.set('apiKey', opts.apiKey);
    var query = qs.toString();
    return base + '/embed/' + encodeURIComponent(opts.projectId) + (query ? '?' + query : '');
  }

  function mount(target, options) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) {
      throw new Error('[ALVEmbed] Container element not found: ' + target);
    }
    var opts = options || {};
    if (!opts.projectId) {
      throw new Error('[ALVEmbed] Missing required option: projectId');
    }

    var ratio = opts.ratio === '9:16' ? '9:16' : '16:9';
    var iframe = document.createElement('iframe');
    iframe.src = buildEmbedUrl(opts);
    iframe.title = opts.title || 'AI Lecture Video Player';
    iframe.allow = 'autoplay; fullscreen; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.style.width = '100%';
    iframe.style.maxWidth = opts.maxWidth || (ratio === '9:16' ? '420px' : '100%');
    iframe.style.aspectRatio = ratio === '9:16' ? '9 / 16' : '16 / 9';
    iframe.style.border = '0';
    iframe.style.borderRadius = opts.borderRadius || '14px';
    iframe.style.overflow = 'hidden';
    iframe.style.display = 'block';
    iframe.style.background = '#070c18';

    el.innerHTML = '';
    el.appendChild(iframe);

    var listeners = {};
    function emit(name, payload) {
      var list = listeners[name] || [];
      for (var i = 0; i < list.length; i++) {
        try {
          list[i](payload);
        } catch (_err) {}
      }
    }

    var onMessage = function (event) {
      if (event.source !== iframe.contentWindow) return;
      var msg = event.data;
      if (!msg || msg.source !== 'alv-embed' || typeof msg.type !== 'string') return;
      if (msg.type === 'alv:ready') {
        if (typeof opts.onReady === 'function') opts.onReady(msg);
        emit('ready', msg);
      } else if (msg.type === 'alv:play') {
        if (typeof opts.onPlay === 'function') opts.onPlay(msg);
        emit('play', msg);
      } else if (msg.type === 'alv:pause') {
        if (typeof opts.onPause === 'function') opts.onPause(msg);
        emit('pause', msg);
      } else if (msg.type === 'alv:beatChange') {
        if (typeof opts.onBeatChange === 'function') opts.onBeatChange(msg);
        emit('beatChange', msg);
      } else if (msg.type === 'alv:progress') {
        if (typeof opts.onProgress === 'function') opts.onProgress(msg);
        emit('progress', msg);
      } else if (msg.type === 'alv:ended') {
        if (typeof opts.onEnded === 'function') opts.onEnded(msg);
        emit('ended', msg);
      }
    };
    window.addEventListener('message', onMessage);

    function send(type, extra) {
      if (!iframe.contentWindow) return;
      var payload = Object.assign({ type: type }, extra || {});
      iframe.contentWindow.postMessage(payload, '*');
    }

    return {
      iframe: iframe,
      play: function () { send('alv:play'); },
      pause: function () { send('alv:pause'); },
      seek: function (ms) { send('alv:seek', { ms: ms }); },
      goToBeat: function (index) { send('alv:goToBeat', { index: index }); },
      setSubtitle: function (mode) { send('alv:setSubtitle', { mode: mode }); },
      setRate: function (rate) { send('alv:setRate', { rate: rate }); },
      setRatio: function (r) {
        send('alv:setRatio', { ratio: r });
        iframe.style.aspectRatio = r === '9:16' ? '9 / 16' : '16 / 9';
      },
      on: function (eventName, cb) {
        if (!listeners[eventName]) listeners[eventName] = [];
        listeners[eventName].push(cb);
      },
      destroy: function () {
        window.removeEventListener('message', onMessage);
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      },
    };
  }

  function autoMount() {
    var nodes = document.querySelectorAll('[data-alv-project]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.getAttribute('data-alv-mounted') === '1') continue;
      node.setAttribute('data-alv-mounted', '1');
      mount(node, {
        projectId: node.getAttribute('data-alv-project'),
        version: node.getAttribute('data-alv-version'),
        baseUrl: node.getAttribute('data-base-url') || defaultBaseUrl,
        ratio: node.getAttribute('data-ratio') || '16:9',
        sub: node.getAttribute('data-sub') || 'vi',
        controls: node.getAttribute('data-controls') !== '0',
        brand: node.getAttribute('data-brand') !== '0',
        startBeat: Number(node.getAttribute('data-start-beat') || 0) || 0,
        apiKey: node.getAttribute('data-api-key') || undefined,
      });
    }
  }

  global.ALVEmbed = {
    version: '1.0.0',
    mount: mount,
    autoMount: autoMount,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount);
  } else {
    autoMount();
  }
})(window);
