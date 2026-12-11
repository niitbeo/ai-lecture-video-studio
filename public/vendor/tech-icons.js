/* AI Lecture Video Studio — Clean Offline Tech & Brand Vector Icons (MIT / Official Geometry) */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  // Verified accurate vector paths (viewBox 0 0 128 128 for brand precision)
  var ICONS = {
    // Official Python interlocking blue & yellow twin snakes geometry (viewBox 0 0 128 128)
    python: {
      vb: '0 0 128 128',
      markup:
        '<defs>' +
        '<linearGradient id="pyBlue" x1="19%" y1="12%" x2="79%" y2="78%">' +
        '<stop offset="0%" stop-color="#387EB8"/><stop offset="100%" stop-color="#366994"/>' +
        '</linearGradient>' +
        '<linearGradient id="pyGold" x1="20%" y1="20%" x2="82%" y2="85%">' +
        '<stop offset="0%" stop-color="#FFE052"/><stop offset="100%" stop-color="#FFC331"/>' +
        '</linearGradient>' +
        '</defs>' +
        '<path fill="url(#pyBlue)" d="M63.4 9.5c-27.7 0-26 12-26 12v12.5h26.5v3.7H26.9s-17.8-2-17.8 26c0 28 15.5 27 15.5 27h9.3V77.5s-.5-15.5 15.3-15.5h26.3s14.8.2 14.8-14.3V23.8s2.2-14.3-26.9-14.3zM48.6 17.8a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4z"/>' +
        '<path fill="url(#pyGold)" d="M64.6 118.5c27.7 0 26-12 26-12V94H64.1v-3.7h37s17.8 2 17.8-26c0-28-15.5-27-15.5-27h-9.3v13.2s.5 15.5-15.3 15.5H52.5s-14.8-.2-14.8 14.3v23.9s-2.2 14.3 26.9 14.3zm14.8-8.3a4.7 4.7 0 1 1 0-9.4 4.7 4.7 0 0 1 0 9.4z"/>',
    },
    windows: {
      vb: '0 0 128 128',
      markup:
        '<path fill="#00ADEF" d="M12 24.5l46.5-6.4v44.4H12V24.5zm52.5-7.3L116 10v52.5H64.5V17.2zM12 67.5h46.5v44.4L12 105.5v-38zm52.5 0H116V118l-51.5-7.2V67.5z"/>',
    },
    macos: {
      vb: '0 0 128 128',
      markup:
        '<rect x="14" y="18" width="100" height="72" rx="10" fill="none" stroke="#E2E8F0" stroke-width="7"/>' +
        '<path d="M46 108h36M64 90v18" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>' +
        '<circle cx="64" cy="54" r="14" fill="#38BDF8" opacity="0.22"/><path d="M58 54l4 4 9-10" fill="none" stroke="#38BDF8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    linux: {
      vb: '0 0 128 128',
      markup:
        '<rect x="14" y="20" width="100" height="88" rx="14" fill="#1E293B" stroke="#FACC15" stroke-width="6"/>' +
        '<path d="M36 52l18 14-18 14" fill="none" stroke="#FACC15" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<line x1="62" y1="80" x2="92" y2="80" stroke="#38BDF8" stroke-width="7" stroke-linecap="round"/>',
    },
    terminal: {
      vb: '0 0 128 128',
      markup:
        '<rect x="12" y="20" width="104" height="88" rx="14" fill="#0F172A" stroke="#38BDF8" stroke-width="6"/>' +
        '<path d="M36 52l18 14-18 14" fill="none" stroke="#22C55E" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<line x1="62" y1="80" x2="92" y2="80" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round"/>',
    },
    database: {
      vb: '0 0 128 128',
      markup:
        '<ellipse cx="64" cy="28" rx="42" ry="15" fill="#0EA5E9"/>' +
        '<path d="M22 28v26c0 8.3 18.8 15 42 15s42-6.7 42-15V28" fill="none" stroke="#38BDF8" stroke-width="6"/>' +
        '<path d="M22 54v26c0 8.3 18.8 15 42 15s42-6.7 42-15V54" fill="none" stroke="#38BDF8" stroke-width="6"/>' +
        '<path d="M22 80v20c0 8.3 18.8 15 42 15s42-6.7 42-15V80" fill="none" stroke="#38BDF8" stroke-width="6"/>',
    },
    sql: {
      vb: '0 0 128 128',
      markup:
        '<ellipse cx="64" cy="28" rx="42" ry="15" fill="#2563EB"/>' +
        '<path d="M22 28v72c0 8.3 18.8 15 42 15s42-6.7 42-15V28" fill="rgba(37,99,235,0.22)" stroke="#60A5FA" stroke-width="6"/>' +
        '<text x="64" y="82" text-anchor="middle" fill="#FFFFFF" font-family="ui-monospace,monospace" font-weight="800" font-size="28">SQL</text>',
    },
    django: {
      vb: '0 0 128 128',
      markup:
        '<rect x="10" y="10" width="108" height="108" rx="22" fill="#092E20" stroke="#2BA977" stroke-width="5"/>' +
        '<text x="64" y="82" text-anchor="middle" fill="#FFFFFF" font-family="Georgia,serif" font-weight="800" font-size="56">dj</text>',
    },
    fastapi: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="52" fill="#009688"/>' +
        '<path d="M68 24L38 72h24l-4 32 32-48H66l2-32z" fill="#FFFFFF"/>',
    },
    flask: {
      vb: '0 0 128 128',
      markup:
        '<path d="M48 18h32M54 18v28L26 98c-3 6 1 12 8 12h60c7 0 11-6 8-12L74 46V18" fill="rgba(56,189,248,0.16)" stroke="#E2E8F0" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M38 84h52" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>',
    },
    numpy: {
      vb: '0 0 128 128',
      markup:
        '<polygon points="64,14 110,40 64,66 18,40" fill="#4DABCF"/>' +
        '<polygon points="18,40 64,66 64,114 18,88" fill="#4D77CF"/>' +
        '<polygon points="110,40 64,66 64,114 110,88" fill="#3B5998"/>',
    },
    pandas: {
      vb: '0 0 128 128',
      markup:
        '<rect x="28" y="16" width="14" height="36" rx="4" fill="#38BDF8"/>' +
        '<rect x="28" y="60" width="14" height="16" rx="4" fill="#FACC15"/>' +
        '<rect x="28" y="84" width="14" height="28" rx="4" fill="#38BDF8"/>' +
        '<rect x="57" y="28" width="14" height="84" rx="4" fill="#E2E8F0"/>' +
        '<rect x="86" y="16" width="14" height="28" rx="4" fill="#E70488"/>' +
        '<rect x="86" y="52" width="14" height="60" rx="4" fill="#38BDF8"/>',
    },
    chart: {
      vb: '0 0 128 128',
      markup:
        '<path d="M20 104h88M20 22v82" stroke="#94A3B8" stroke-width="6" stroke-linecap="round"/>' +
        '<rect x="34" y="66" width="14" height="32" rx="3" fill="#38BDF8"/>' +
        '<rect x="58" y="46" width="14" height="52" rx="3" fill="#22C55E"/>' +
        '<rect x="82" y="30" width="14" height="68" rx="3" fill="#F59E0B"/>',
    },
    ai: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="20" fill="rgba(168,85,247,0.25)" stroke="#C084FC" stroke-width="6"/>' +
        '<circle cx="28" cy="34" r="10" fill="#38BDF8"/><circle cx="100" cy="34" r="10" fill="#38BDF8"/>' +
        '<circle cx="28" cy="94" r="10" fill="#22C55E"/><circle cx="100" cy="94" r="10" fill="#22C55E"/>' +
        '<path d="M36 40l14 12M92 40L78 52M36 88l14-12M92 88L78 76" stroke="#94A3B8" stroke-width="5" stroke-linecap="round"/>',
    },
    web: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="46" fill="none" stroke="#38BDF8" stroke-width="6"/>' +
        '<ellipse cx="64" cy="64" rx="22" ry="46" fill="none" stroke="#38BDF8" stroke-width="5"/>' +
        '<path d="M18 64h92M26 42h76M26 86h76" stroke="#38BDF8" stroke-width="5"/>',
    },
    gear: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="32" fill="none" stroke="#F59E0B" stroke-width="10" stroke-dasharray="14 11"/>' +
        '<circle cx="64" cy="64" r="14" fill="#F59E0B"/>',
    },
    javascript: {
      vb: '0 0 128 128',
      markup:
        '<rect x="10" y="10" width="108" height="108" rx="16" fill="#F7DF1E"/>' +
        '<text x="98" y="102" text-anchor="end" fill="#111827" font-family="system-ui,sans-serif" font-weight="900" font-size="56">JS</text>',
    },
    typescript: {
      vb: '0 0 128 128',
      markup:
        '<rect x="10" y="10" width="108" height="108" rx="16" fill="#3178C6"/>' +
        '<text x="98" y="102" text-anchor="end" fill="#FFFFFF" font-family="system-ui,sans-serif" font-weight="900" font-size="56">TS</text>',
    },
    rust: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="46" fill="rgba(249,115,22,0.16)" stroke="#F97316" stroke-width="11" stroke-dasharray="14 8"/>' +
        '<circle cx="64" cy="64" r="34" fill="#1E293B" stroke="#FB923C" stroke-width="4"/>' +
        '<text x="64" y="81" text-anchor="middle" fill="#F8FAFC" font-family="Georgia,serif" font-weight="900" font-size="52">R</text>',
    },
    cpp: {
      vb: '0 0 128 128',
      markup:
        '<polygon points="64,10 112,37 112,91 64,118 16,91 16,37" fill="#00599C" stroke="#659AD2" stroke-width="5"/>' +
        '<text x="64" y="78" text-anchor="middle" fill="#FFFFFF" font-family="system-ui,sans-serif" font-weight="900" font-size="40">C++</text>',
    },
    git: {
      vb: '0 0 128 128',
      markup:
        '<rect x="26" y="26" width="76" height="76" rx="12" transform="rotate(45 64 64)" fill="#F05032"/>' +
        '<circle cx="64" cy="44" r="8" fill="#FFFFFF"/><circle cx="64" cy="86" r="8" fill="#FFFFFF"/><circle cx="84" cy="64" r="8" fill="#FFFFFF"/>' +
        '<path d="M64 44v42M64 52l20 12" stroke="#FFFFFF" stroke-width="6"/>',
    },
    docker: {
      vb: '0 0 128 128',
      markup:
        '<rect x="28" y="48" width="14" height="12" rx="2" fill="#2496ED"/><rect x="46" y="48" width="14" height="12" rx="2" fill="#2496ED"/><rect x="64" y="48" width="14" height="12" rx="2" fill="#2496ED"/>' +
        '<rect x="46" y="32" width="14" height="12" rx="2" fill="#2496ED"/><rect x="64" y="32" width="14" height="12" rx="2" fill="#2496ED"/>' +
        '<path d="M16 66h86c4 0 10-4 12-10-4 20-16 38-46 38-30 0-52-14-52-28z" fill="#0DB7ED"/>',
    },
    react: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="10" fill="#61DAFB"/>' +
        '<ellipse cx="64" cy="64" rx="48" ry="18" fill="none" stroke="#61DAFB" stroke-width="5"/>' +
        '<ellipse cx="64" cy="64" rx="48" ry="18" transform="rotate(60 64 64)" fill="none" stroke="#61DAFB" stroke-width="5"/>' +
        '<ellipse cx="64" cy="64" rx="48" ry="18" transform="rotate(120 64 64)" fill="none" stroke="#61DAFB" stroke-width="5"/>',
    },
    cloud: {
      vb: '0 0 128 128',
      markup:
        '<path d="M36 96h60a20 20 0 0 0 4-39.6A28 28 0 0 0 46 46a22 22 0 0 0-10 50z" fill="rgba(56,189,248,0.22)" stroke="#38BDF8" stroke-width="6" stroke-linejoin="round"/>',
    },
    lock: {
      vb: '0 0 128 128',
      markup:
        '<rect x="26" y="56" width="76" height="56" rx="12" fill="rgba(34,197,94,0.2)" stroke="#22C55E" stroke-width="6"/>' +
        '<path d="M42 56V40a22 22 0 0 1 44 0v16" fill="none" stroke="#22C55E" stroke-width="7" stroke-linecap="round"/>' +
        '<circle cx="64" cy="82" r="7" fill="#22C55E"/>',
    },
    // === System Architecture & Distributed Systems Icons (ByteByteGo / Stripe Dev Grade) ===
    server: {
      vb: '0 0 128 128',
      markup:
        '<rect x="18" y="16" width="92" height="28" rx="7" fill="#1E293B" stroke="#38BDF8" stroke-width="4.5"/>' +
        '<circle cx="34" cy="30" r="5" fill="#22C55E"/><line x1="48" y1="30" x2="94" y2="30" stroke="#94A3B8" stroke-width="5" stroke-linecap="round"/>' +
        '<rect x="18" y="50" width="92" height="28" rx="7" fill="#1E293B" stroke="#38BDF8" stroke-width="4.5"/>' +
        '<circle cx="34" cy="64" r="5" fill="#38BDF8"/><line x1="48" y1="64" x2="94" y2="64" stroke="#94A3B8" stroke-width="5" stroke-linecap="round"/>' +
        '<rect x="18" y="84" width="92" height="28" rx="7" fill="#1E293B" stroke="#38BDF8" stroke-width="4.5"/>' +
        '<circle cx="34" cy="98" r="5" fill="#22C55E"/><line x1="48" y1="98" x2="94" y2="98" stroke="#94A3B8" stroke-width="5" stroke-linecap="round"/>',
    },
    'server-down': {
      vb: '0 0 128 128',
      markup:
        '<rect x="14" y="20" width="84" height="26" rx="7" fill="#2B1419" stroke="#F87171" stroke-width="4.5"/>' +
        '<circle cx="29" cy="33" r="4.5" fill="#EF4444"/><line x1="42" y1="33" x2="84" y2="33" stroke="#FCA5A5" stroke-width="4.5" stroke-linecap="round"/>' +
        '<rect x="14" y="52" width="84" height="26" rx="7" fill="#2B1419" stroke="#F87171" stroke-width="4.5"/>' +
        '<circle cx="29" cy="65" r="4.5" fill="#EF4444"/><line x1="42" y1="65" x2="84" y2="65" stroke="#FCA5A5" stroke-width="4.5" stroke-linecap="round"/>' +
        '<rect x="14" y="84" width="84" height="26" rx="7" fill="#2B1419" stroke="#F87171" stroke-width="4.5"/>' +
        '<circle cx="29" cy="97" r="4.5" fill="#EF4444"/><line x1="42" y1="97" x2="72" y2="97" stroke="#FCA5A5" stroke-width="4.5" stroke-linecap="round"/>' +
        '<circle cx="96" cy="94" r="22" fill="#DC2626" stroke="#FEE2E2" stroke-width="4"/>' +
        '<path d="M88 86l16 16M104 86l-16 16" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round"/>',
    },
    'server-cluster': {
      vb: '0 0 128 128',
      markup:
        '<rect x="10" y="22" width="56" height="22" rx="6" fill="#0F172A" stroke="#38BDF8" stroke-width="4"/>' +
        '<circle cx="22" cy="33" r="3.5" fill="#22C55E"/><line x1="32" y1="33" x2="56" y2="33" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>' +
        '<rect x="10" y="50" width="56" height="22" rx="6" fill="#0F172A" stroke="#38BDF8" stroke-width="4"/>' +
        '<circle cx="22" cy="61" r="3.5" fill="#22C55E"/><line x1="32" y1="61" x2="56" y2="61" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>' +
        '<rect x="10" y="78" width="56" height="22" rx="6" fill="#0F172A" stroke="#38BDF8" stroke-width="4"/>' +
        '<circle cx="22" cy="89" r="3.5" fill="#22C55E"/><line x1="32" y1="89" x2="56" y2="89" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>' +
        '<rect x="74" y="34" width="44" height="48" rx="8" fill="rgba(16,185,129,0.22)" stroke="#34D399" stroke-width="4.5" stroke-dasharray="6 4"/>' +
        '<path d="M96 47v22M85 58h22" stroke="#34D399" stroke-width="6" stroke-linecap="round"/>',
    },
    'load-balancer': {
      vb: '0 0 128 128',
      markup:
        '<circle cx="42" cy="64" r="24" fill="rgba(14,165,233,0.24)" stroke="#38BDF8" stroke-width="5.5"/>' +
        '<circle cx="42" cy="64" r="8" fill="#38BDF8"/>' +
        '<path d="M66 56l36-26M66 64h40M66 72l36 26" fill="none" stroke="#34D399" stroke-width="5.5" stroke-linecap="round"/>' +
        '<polygon points="108,24 94,26 102,38" fill="#34D399"/>' +
        '<polygon points="114,64 100,56 100,72" fill="#34D399"/>' +
        '<polygon points="108,104 102,90 94,102" fill="#34D399"/>',
    },
    'api-gateway': {
      vb: '0 0 128 128',
      markup:
        '<polygon points="64,12 110,38 110,90 64,116 18,90 18,38" fill="rgba(56,189,248,0.18)" stroke="#38BDF8" stroke-width="5.5" stroke-linejoin="round"/>' +
        '<path d="M40 64h48M64 40v48" stroke="#0EA5E9" stroke-width="4" opacity="0.5"/>' +
        '<circle cx="64" cy="64" r="14" fill="#0EA5E9" stroke="#E0F2FE" stroke-width="4"/>' +
        '<text x="64" y="69" text-anchor="middle" fill="#FFFFFF" font-family="ui-monospace,monospace" font-weight="900" font-size="14">API</text>',
    },
    redis: {
      vb: '0 0 128 128',
      markup:
        '<polygon points="64,20 112,42 64,64 16,42" fill="#EF4444" stroke="#FCA5A5" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M16 62l48 22 48-22" fill="none" stroke="#F87171" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M16 84l48 22 48-22" fill="none" stroke="#DC2626" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M72 24L52 54h16l-6 26 24-34H68l4-22z" fill="#FDE047"/>',
    },
    cache: {
      vb: '0 0 128 128',
      markup:
        '<rect x="20" y="20" width="88" height="88" rx="18" fill="rgba(245,158,11,0.18)" stroke="#FBBF24" stroke-width="5.5"/>' +
        '<path d="M70 28L40 68h22l-6 32 32-42H66l4-30z" fill="#FBBF24"/>',
    },
    client: {
      vb: '0 0 128 128',
      markup:
        '<rect x="20" y="24" width="88" height="60" rx="8" fill="#1E293B" stroke="#38BDF8" stroke-width="5.5"/>' +
        '<rect x="30" y="34" width="68" height="38" rx="4" fill="rgba(56,189,248,0.2)"/>' +
        '<path d="M10 92h108l-8 12H18l-8-12z" fill="#38BDF8"/>',
    },
    users: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="40" r="17" fill="#38BDF8"/>' +
        '<path d="M34 102c0-18 13-30 30-30s30 12 30 30" fill="rgba(56,189,248,0.28)" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>' +
        '<circle cx="28" cy="52" r="12" fill="#818CF8"/>' +
        '<path d="M10 96c0-12 8-20 18-20" fill="none" stroke="#818CF8" stroke-width="5.5" stroke-linecap="round"/>' +
        '<circle cx="100" cy="52" r="12" fill="#34D399"/>' +
        '<path d="M118 96c0-12-8-20-18-20" fill="none" stroke="#34D399" stroke-width="5.5" stroke-linecap="round"/>',
    },
    microservice: {
      vb: '0 0 128 128',
      markup:
        '<polygon points="64,14 90,29 90,59 64,74 38,59 38,29" fill="rgba(56,189,248,0.24)" stroke="#38BDF8" stroke-width="5" stroke-linejoin="round"/>' +
        '<polygon points="36,62 62,77 62,107 36,122 10,107 10,77" fill="rgba(52,211,153,0.24)" stroke="#34D399" stroke-width="5" stroke-linejoin="round"/>' +
        '<polygon points="92,62 118,77 118,107 92,122 66,107 66,77" fill="rgba(168,85,247,0.24)" stroke="#C084FC" stroke-width="5" stroke-linejoin="round"/>',
    },
    monolith: {
      vb: '0 0 128 128',
      markup:
        '<rect x="20" y="16" width="88" height="96" rx="12" fill="rgba(239,68,68,0.16)" stroke="#F87171" stroke-width="5.5"/>' +
        '<line x1="20" y1="48" x2="108" y2="48" stroke="#F87171" stroke-width="4"/>' +
        '<line x1="20" y1="80" x2="108" y2="80" stroke="#F87171" stroke-width="4"/>' +
        '<path d="M68 24l-10 22 14 14-12 28" fill="none" stroke="#FBBF24" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    kubernetes: {
      vb: '0 0 128 128',
      markup:
        '<polygon points="64,12 108,34 118,82 88,116 40,116 10,82 20,34" fill="#2563EB" stroke="#93C5FD" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<circle cx="64" cy="64" r="18" fill="none" stroke="#FFFFFF" stroke-width="6"/>' +
        '<path d="M64 26v20M64 82v20M30 46l18 10M80 74l18 10M98 46L80 56M48 74L30 84" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round"/>',
    },
    shield: {
      vb: '0 0 128 128',
      markup:
        '<path d="M64 12l44 18v34c0 28-19 46-44 54-25-8-44-26-44-54V30l44-18z" fill="rgba(16,185,129,0.22)" stroke="#34D399" stroke-width="5.5" stroke-linejoin="round"/>' +
        '<path d="M46 64l13 13 24-26" fill="none" stroke="#34D399" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    'circuit-breaker': {
      vb: '0 0 128 128',
      markup:
        '<rect x="14" y="24" width="100" height="80" rx="16" fill="#0F172A" stroke="#FBBF24" stroke-width="5"/>' +
        '<line x1="22" y1="68" x2="46" y2="68" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="82" y1="68" x2="106" y2="68" stroke="#34D399" stroke-width="6" stroke-linecap="round"/>' +
        '<circle cx="46" cy="68" r="6" fill="#38BDF8"/><circle cx="82" cy="68" r="6" fill="#34D399"/>' +
        '<line x1="46" y1="68" x2="76" y2="40" stroke="#F59E0B" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M72 34l8-8M84 44l10-3" stroke="#FBBF24" stroke-width="4" stroke-linecap="round"/>',
    },
    queue: {
      vb: '0 0 128 128',
      markup:
        '<rect x="12" y="34" width="104" height="60" rx="14" fill="rgba(168,85,247,0.16)" stroke="#C084FC" stroke-width="5"/>' +
        '<rect x="24" y="48" width="18" height="32" rx="4" fill="#38BDF8"/>' +
        '<rect x="50" y="48" width="18" height="32" rx="4" fill="#34D399"/>' +
        '<rect x="76" y="48" width="18" height="32" rx="4" fill="#FBBF24"/>' +
        '<path d="M100 54l10 10-10 10" fill="none" stroke="#E2E8F0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    monitor: {
      vb: '0 0 128 128',
      markup:
        '<rect x="14" y="18" width="100" height="72" rx="10" fill="#0F172A" stroke="#38BDF8" stroke-width="5.5"/>' +
        '<path d="M26 64h18l10-22 14 34 12-20 8 8h14" fill="none" stroke="#34D399" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M48 108h32M64 90v18" stroke="#94A3B8" stroke-width="6" stroke-linecap="round"/>',
    },
    bot: {
      vb: '0 0 128 128',
      markup:
        '<rect x="24" y="36" width="80" height="64" rx="16" fill="rgba(239,68,68,0.2)" stroke="#F87171" stroke-width="5.5"/>' +
        '<line x1="64" y1="16" x2="64" y2="36" stroke="#F87171" stroke-width="5.5" stroke-linecap="round"/>' +
        '<circle cx="64" cy="14" r="6" fill="#EF4444"/>' +
        '<circle cx="48" cy="64" r="7" fill="#FCA5A5"/><circle cx="80" cy="64" r="7" fill="#FCA5A5"/>' +
        '<line x1="46" y1="84" x2="82" y2="84" stroke="#FCA5A5" stroke-width="5" stroke-linecap="round"/>',
    },
    network: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="28" r="13" fill="#38BDF8"/><circle cx="28" cy="92" r="13" fill="#34D399"/><circle cx="100" cy="92" r="13" fill="#C084FC"/>' +
        '<path d="M57 39L35 80M71 39l22 41M41 92h46" stroke="#94A3B8" stroke-width="5" stroke-linecap="round"/>' +
        '<circle cx="64" cy="68" r="9" fill="#FBBF24"/>',
    },
    // === Electrical & Electronics Engineering Icons (Branch Education / Engineering Mindset Grade) ===
    mcu: {
      vb: '0 0 128 128',
      markup:
        '<path d="M40 12v14M56 12v14M72 12v14M88 12v14M40 102v14M56 102v14M72 102v14M88 102v14M12 40h14M12 56h14M12 72h14M12 88h14M102 40h14M102 56h14M102 72h14M102 88h14" stroke="#FBBF24" stroke-width="5.5" stroke-linecap="round"/>' +
        '<rect x="26" y="26" width="76" height="76" rx="10" fill="#0F172A" stroke="#38BDF8" stroke-width="5"/>' +
        '<rect x="42" y="42" width="44" height="44" rx="6" fill="rgba(56,189,248,0.22)" stroke="#38BDF8" stroke-width="3.5"/>' +
        '<text x="64" y="70" text-anchor="middle" fill="#F8FAFC" font-family="ui-monospace,monospace" font-weight="900" font-size="18">MCU</text>',
    },
    mosfet: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="48" fill="rgba(14,165,233,0.14)" stroke="#38BDF8" stroke-width="4.5"/>' +
        '<line x1="18" y1="64" x2="46" y2="64" stroke="#FBBF24" stroke-width="5.5" stroke-linecap="round"/>' +
        '<line x1="46" y1="36" x2="46" y2="92" stroke="#FBBF24" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="58" y1="34" x2="58" y2="50" stroke="#34D399" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="58" y1="56" x2="58" y2="72" stroke="#34D399" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="58" y1="78" x2="58" y2="94" stroke="#34D399" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M58 42h28V20M58 86h28v22M58 64h28v22" fill="none" stroke="#34D399" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<polygon points="62,64 74,57 74,71" fill="#34D399"/>',
    },
    resistor: {
      vb: '0 0 128 128',
      markup:
        '<line x1="8" y1="64" x2="28" y2="64" stroke="#94A3B8" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="100" y1="64" x2="120" y2="64" stroke="#94A3B8" stroke-width="6" stroke-linecap="round"/>' +
        '<rect x="28" y="42" width="72" height="44" rx="10" fill="#1E293B" stroke="#E2E8F0" stroke-width="4.5"/>' +
        '<rect x="42" y="44" width="9" height="40" fill="#EF4444"/><rect x="58" y="44" width="9" height="40" fill="#A855F7"/><rect x="76" y="44" width="9" height="40" fill="#FBBF24"/>',
    },
    capacitor: {
      vb: '0 0 128 128',
      markup:
        '<line x1="12" y1="64" x2="52" y2="64" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="76" y1="64" x2="116" y2="64" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="52" y1="26" x2="52" y2="102" stroke="#38BDF8" stroke-width="9" stroke-linecap="round"/>' +
        '<line x1="76" y1="26" x2="76" y2="102" stroke="#FBBF24" stroke-width="9" stroke-linecap="round"/>' +
        '<text x="34" y="44" fill="#34D399" font-family="system-ui,sans-serif" font-weight="900" font-size="22">+</text>',
    },
    inductor: {
      vb: '0 0 128 128',
      markup:
        '<line x1="10" y1="74" x2="24" y2="74" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="104" y1="74" x2="118" y2="74" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M24 74a13 20 0 0 1 26 0a13 20 0 0 1 27 0a13 20 0 0 1 27 0" fill="none" stroke="#F59E0B" stroke-width="7" stroke-linecap="round"/>' +
        '<line x1="26" y1="36" x2="102" y2="36" stroke="#94A3B8" stroke-width="5" stroke-linecap="round"/>',
    },
    led: {
      vb: '0 0 128 128',
      markup:
        '<line x1="12" y1="68" x2="42" y2="68" stroke="#94A3B8" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="86" y1="68" x2="116" y2="68" stroke="#94A3B8" stroke-width="6" stroke-linecap="round"/>' +
        '<polygon points="42,40 84,68 42,96" fill="rgba(52,211,153,0.28)" stroke="#34D399" stroke-width="5.5" stroke-linejoin="round"/>' +
        '<line x1="84" y1="40" x2="84" y2="96" stroke="#34D399" stroke-width="6.5" stroke-linecap="round"/>' +
        '<path d="M72 34l14-14M88 42l14-14" stroke="#FDE047" stroke-width="5" stroke-linecap="round"/>',
    },
    battery: {
      vb: '0 0 128 128',
      markup:
        '<rect x="18" y="34" width="84" height="60" rx="10" fill="#0F172A" stroke="#34D399" stroke-width="5.5"/>' +
        '<rect x="102" y="50" width="12" height="28" rx="4" fill="#34D399"/>' +
        '<rect x="30" y="46" width="24" height="36" rx="4" fill="#22C55E"/>' +
        '<path d="M72 48L58 66h12l-4 18 16-20H70l2-16z" fill="#FDE047"/>',
    },
    motor: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="44" fill="rgba(56,189,248,0.16)" stroke="#38BDF8" stroke-width="6"/>' +
        '<circle cx="64" cy="64" r="32" fill="#0F172A" stroke="#34D399" stroke-width="3.5" stroke-dasharray="10 6"/>' +
        '<text x="64" y="76" text-anchor="middle" fill="#F8FAFC" font-family="system-ui,sans-serif" font-weight="900" font-size="38">M</text>' +
        '<line x1="6" y1="64" x2="20" y2="64" stroke="#FBBF24" stroke-width="7" stroke-linecap="round"/>' +
        '<line x1="108" y1="64" x2="122" y2="64" stroke="#FBBF24" stroke-width="7" stroke-linecap="round"/>',
    },
    oscilloscope: {
      vb: '0 0 128 128',
      markup:
        '<rect x="12" y="20" width="104" height="88" rx="12" fill="#0F172A" stroke="#38BDF8" stroke-width="5"/>' +
        '<rect x="22" y="30" width="84" height="52" rx="6" fill="#06202B" stroke="#0EA5E9" stroke-width="2.5"/>' +
        '<path d="M26 68h14V44h18v24h14V44h18v24h12" fill="none" stroke="#34D399" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<circle cx="34" cy="94" r="5" fill="#FBBF24"/><circle cx="54" cy="94" r="5" fill="#38BDF8"/><rect x="72" y="90" width="32" height="8" rx="4" fill="#334155"/>',
    },
    sensor: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="72" r="20" fill="rgba(168,85,247,0.24)" stroke="#C084FC" stroke-width="5.5"/>' +
        '<circle cx="64" cy="72" r="7" fill="#C084FC"/>' +
        '<path d="M38 46a36 36 0 0 1 52 0M26 34a52 52 0 0 1 76 0" fill="none" stroke="#38BDF8" stroke-width="5.5" stroke-linecap="round"/>' +
        '<path d="M52 92v18M64 92v18M76 92v18" stroke="#FBBF24" stroke-width="5" stroke-linecap="round"/>',
    },
    inverter: {
      vb: '0 0 128 128',
      markup:
        '<rect x="16" y="22" width="96" height="84" rx="12" fill="#0F172A" stroke="#F59E0B" stroke-width="5"/>' +
        '<line x1="22" y1="100" x2="106" y2="28" stroke="#475569" stroke-width="3.5"/>' +
        '<path d="M28 44h24M28 54h8M44 54h8" stroke="#38BDF8" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M68 82q9-16 18 0t18 0" fill="none" stroke="#34D399" stroke-width="5.5" stroke-linecap="round"/>',
    },
    transformer: {
      vb: '0 0 128 128',
      markup:
        '<path d="M22 30h14a12 12 0 0 1 0 22a12 12 0 0 1 0 22a12 12 0 0 1 0 22H22" fill="none" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="58" y1="24" x2="58" y2="104" stroke="#94A3B8" stroke-width="5.5" stroke-linecap="round"/>' +
        '<line x1="70" y1="24" x2="70" y2="104" stroke="#94A3B8" stroke-width="5.5" stroke-linecap="round"/>' +
        '<path d="M106 30H92a12 12 0 0 0 0 22a12 12 0 0 0 0 22a12 12 0 0 0 0 22h14" fill="none" stroke="#FBBF24" stroke-width="6" stroke-linecap="round"/>',
    },
  };

  function resolveKey(name) {
    var k = String(name || 'python').toLowerCase().trim();
    if (ICONS[k]) return k;
    if (k.indexOf('rust') !== -1 || k.indexOf('cargo') !== -1) return 'rust';
    if (k.indexOf('py') === 0) return 'python';
    if (k.indexOf('win') !== -1) return 'windows';
    if (k.indexOf('mac') !== -1 || k.indexOf('apple') !== -1) return 'macos';
    if (k.indexOf('lin') !== -1 || k.indexOf('ubuntu') !== -1) return 'linux';
    if (k.indexOf('db') !== -1 || k.indexOf('data') !== -1 || k.indexOf('sql') !== -1 || k.indexOf('table') !== -1 || k.indexOf('storage') !== -1 || k.indexOf('disk') !== -1 || k.indexOf('query') !== -1 || k.indexOf('record') !== -1 || k.indexOf('postgres') !== -1 || k.indexOf('mysql') !== -1) return 'database';
    if (k.indexOf('redis') !== -1) return 'redis';
    if (k.indexOf('cache') !== -1 || k.indexOf('memcache') !== -1 || k.indexOf('optim') !== -1 || k.indexOf('fast') !== -1 || k.indexOf('speed') !== -1 || k.indexOf('zap') !== -1 || k.indexOf('bolt') !== -1 || k.indexOf('index') !== -1 || k.indexOf('tune') !== -1) return 'cache';
    if (k.indexOf('balanc') !== -1 || k.indexOf('nginx') !== -1 || k.indexOf('haproxy') !== -1) return 'load-balancer';
    if (k.indexOf('gateway') !== -1 || k.indexOf('api') !== -1) return 'api-gateway';
    if (k.indexOf('breaker') !== -1 || k.indexOf('switch') !== -1) return 'circuit-breaker';
    if (k.indexOf('cluster') !== -1 || k.indexOf('scale') !== -1 || k.indexOf('autoscale') !== -1 || k.indexOf('grow') !== -1) return 'server-cluster';
    if (k.indexOf('down') !== -1 || k.indexOf('crash') !== -1 || k.indexOf('fail') !== -1 || k.indexOf('slow') !== -1 || k.indexOf('lag') !== -1 || k.indexOf('bottleneck') !== -1 || k.indexOf('warn') !== -1 || k.indexOf('alert') !== -1 || k.indexOf('clock') !== -1 || k.indexOf('hourglass') !== -1 || k.indexOf('error') !== -1) return 'server-down';
    if (k.indexOf('server') !== -1 || k.indexOf('node') !== -1 || k.indexOf('host') !== -1 || k.indexOf('engine') !== -1) return 'server';
    if (k.indexOf('micro') !== -1 || k.indexOf('service') !== -1) return 'microservice';
    if (k.indexOf('mono') !== -1) return 'monolith';
    if (k.indexOf('k8s') !== -1 || k.indexOf('kube') !== -1 || k.indexOf('pod') !== -1) return 'kubernetes';
    if (k.indexOf('shield') !== -1 || k.indexOf('firewall') !== -1 || k.indexOf('waf') !== -1 || k.indexOf('limit') !== -1 || k.indexOf('lock') !== -1 || k.indexOf('secur') !== -1) return 'shield';
    if (k.indexOf('queue') !== -1 || k.indexOf('kafka') !== -1 || k.indexOf('broker') !== -1 || k.indexOf('rabbit') !== -1) return 'queue';
    if (k.indexOf('monitor') !== -1 || k.indexOf('grafana') !== -1 || k.indexOf('prometh') !== -1 || k.indexOf('metric') !== -1 || k.indexOf('gauge') !== -1 || k.indexOf('perf') !== -1) return 'monitor';
    if (k.indexOf('user') !== -1 || k.indexOf('traffic') !== -1 || k.indexOf('dba') !== -1 || k.indexOf('dev') !== -1 || k.indexOf('admin') !== -1 || k.indexOf('person') !== -1) return 'users';
    if (k.indexOf('client') !== -1 || k.indexOf('browser') !== -1 || k.indexOf('laptop') !== -1 || k.indexOf('app') !== -1 || k.indexOf('rocket') !== -1 || k.indexOf('web') !== -1 || k.indexOf('start') !== -1) return 'client';
    if (k.indexOf('bot') !== -1 || k.indexOf('spam') !== -1 || k.indexOf('ddos') !== -1) return 'bot';
    if (k.indexOf('net') !== -1 || k.indexOf('mesh') !== -1 || k.indexOf('cdn') !== -1) return 'network';
    if (k.indexOf('mcu') !== -1 || k.indexOf('esp32') !== -1 || k.indexOf('stm32') !== -1 || k.indexOf('arduino') !== -1 || k.indexOf('chip') !== -1 || k.indexOf('cpu') !== -1) return 'mcu';
    if (k.indexOf('mosfet') !== -1 || k.indexOf('transistor') !== -1 || k.indexOf('igbt') !== -1 || k.indexOf('bjt') !== -1) return 'mosfet';
    if (k.indexOf('resist') !== -1) return 'resistor';
    if (k.indexOf('capacit') !== -1) return 'capacitor';
    if (k.indexOf('induct') !== -1 || k.indexOf('coil') !== -1) return 'inductor';
    if (/(?:^|[-_\s])(?:led|diode)(?:$|[-_\s])/.test(k)) return 'led';
    if (k.indexOf('batt') !== -1 || k.indexOf('power') !== -1 || k.indexOf('vcc') !== -1) return 'battery';
    if (k.indexOf('motor') !== -1 || k.indexOf('bldc') !== -1 || k.indexOf('rotor') !== -1) return 'motor';
    if (k.indexOf('oscill') !== -1 || k.indexOf('scope') !== -1 || k.indexOf('pwm') !== -1 || k.indexOf('wave') !== -1) return 'oscilloscope';
    if (k.indexOf('sens') !== -1 || k.indexOf('iot') !== -1) return 'sensor';
    if (k.indexOf('invert') !== -1 || k.indexOf('buck') !== -1 || k.indexOf('boost') !== -1) return 'inverter';
    if (k.indexOf('transform') !== -1) return 'transformer';
    if (k.indexOf('matplot') !== -1 || k.indexOf('graph') !== -1 || k.indexOf('plot') !== -1 || k.indexOf('chart') !== -1) return 'chart';
    if (k.indexOf('ml') !== -1 || k.indexOf('deep') !== -1 || k.indexOf('neural') !== -1) return 'ai';
    if (k.indexOf('auto') !== -1 || k.indexOf('setting') !== -1) return 'gear';
    return 'server';
  }

  var _uid = 0;

  function uniqueMarkup(markup) {
    _uid += 1;
    var suffix = '_' + _uid;
    return markup
      .replace(/id="pyBlue"/g, 'id="pyBlue' + suffix + '"')
      .replace(/url\(#pyBlue\)/g, 'url(#pyBlue' + suffix + ')')
      .replace(/id="pyGold"/g, 'id="pyGold' + suffix + '"')
      .replace(/url\(#pyGold\)/g, 'url(#pyGold' + suffix + ')');
  }

  function svgString(name, size) {
    var key = resolveKey(name);
    var spec = ICONS[key];
    var s = Number(size) || 48;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
      spec.vb +
      '" width="' +
      s +
      '" height="' +
      s +
      '" style="display:inline-block;vertical-align:middle;flex-shrink:0">' +
      uniqueMarkup(spec.markup) +
      '</svg>'
    );
  }

  function mount(el, name, opts) {
    var target = typeof el === 'string' ? document.querySelector(el) : el;
    if (!target) return null;
    var size = (opts && opts.size) || 48;
    target.innerHTML = svgString(name, size);
    return target.firstChild;
  }

  function getAncestorSvgTranslate(node) {
    var tx = 0;
    var ty = 0;
    var cur = node;
    while (cur && cur.tagName && cur.tagName.toLowerCase() !== 'svg') {
      var tf = (cur.getAttribute && cur.getAttribute('transform')) || '';
      var m = tf.match(/translate\(\s*([+-]?\d*\.?\d+)(?:[\s,]+([+-]?\d*\.?\d+))?\s*\)/i);
      if (m) {
        tx += parseFloat(m[1]) || 0;
        ty += parseFloat(m[2]) || 0;
      }
      cur = cur.parentNode;
    }
    return { tx: tx, ty: ty };
  }

  function mountSvg(svgParent, name, opts) {
    var parent = typeof svgParent === 'string' ? document.querySelector(svgParent) : svgParent;
    if (!parent) return null;
    var key = resolveKey(name);
    var spec = ICONS[key];
    var size = (opts && opts.size) || 48;
    var x = opts && typeof opts.x === 'number' ? opts.x : 0;
    var y = opts && typeof opts.y === 'number' ? opts.y : 0;
    // Smart auto-compensation: if caller passed global viewBox coordinates (e.g. x=792 inside <g transform="translate(655,55)">),
    // convert to local coordinates automatically so the icon NEVER flies off-screen!
    var anc = getAncestorSvgTranslate(parent);
    if (anc.tx > 60 && x >= anc.tx) {
      x = x - anc.tx;
    }
    if (anc.ty > 20 && y >= anc.ty) {
      var ownerSvg = parent.ownerSVGElement;
      var vb = ownerSvg && ownerSvg.viewBox && ownerSvg.viewBox.baseVal;
      var maxH = vb && vb.height ? vb.height : 440;
      if (anc.ty + y > maxH - 30) {
        y = y - anc.ty;
      }
    }
    var hasExplicitCoords = opts && (typeof opts.x === 'number' || typeof opts.y === 'number');
    var centered =
      opts && typeof opts.centered === 'boolean'
        ? opts.centered
        : hasExplicitCoords || (anc.tx === 0 && anc.ty === 0);
    var nested = document.createElementNS(SVG_NS, 'svg');
    nested.setAttribute('viewBox', spec.vb);
    nested.setAttribute('width', String(size));
    nested.setAttribute('height', String(size));
    nested.setAttribute('x', String(centered ? x - size / 2 : x));
    nested.setAttribute('y', String(centered ? y - size / 2 : y));
    nested.innerHTML = uniqueMarkup(spec.markup);
    parent.appendChild(nested);
    return nested;
  }

  global.TechIcons = {
    keys: Object.keys(ICONS),
    svg: svgString,
    mount: mount,
    mountSvg: mountSvg,
  };
})(typeof window !== 'undefined' ? window : globalThis);
