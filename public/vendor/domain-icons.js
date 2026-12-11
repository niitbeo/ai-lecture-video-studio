/* AI Lecture Video Studio — Offline Multi-Faculty Vector Icons (Medical, Finance, Tourism, Law, Design, Civil) */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  var ICONS = {
    // === MEDICAL · PHARMACY · BIOLOGY (BioRender / Osmosis Grade) ===
    heart: {
      vb: '0 0 128 128',
      markup:
        '<path d="M64 108S20 80 20 46c0-15 11-26 25-26 9 0 16 5 19 12 3-7 10-12 19-12 14 0 25 11 25 26 0 34-44 62-44 62z" fill="rgba(239,68,68,0.22)" stroke="#EF4444" stroke-width="6" stroke-linejoin="round"/>' +
        '<path d="M36 58h14l7-14 10 26 8-16h17" fill="none" stroke="#F87171" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    lungs: {
      vb: '0 0 128 128',
      markup:
        '<path d="M64 20v44M64 46L46 60M64 46l18 14" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M52 44c-16 4-32 22-32 46 0 12 8 18 18 18 10 0 16-8 16-20V44z" fill="rgba(56,189,248,0.22)" stroke="#0EA5E9" stroke-width="5.5" stroke-linejoin="round"/>' +
        '<path d="M76 44c16 4 32 22 32 46 0 12-8 18-18 18-10 0-16-8-16-20V44z" fill="rgba(56,189,248,0.22)" stroke="#0EA5E9" stroke-width="5.5" stroke-linejoin="round"/>',
    },
    dna: {
      vb: '0 0 128 128',
      markup:
        '<path d="M36 16c0 30 56 30 56 48s-56 18-56 48" fill="none" stroke="#0EA5E9" stroke-width="6.5" stroke-linecap="round"/>' +
        '<path d="M92 16c0 30-56 30-56 48s56 18 56 48" fill="none" stroke="#10B981" stroke-width="6.5" stroke-linecap="round"/>' +
        '<line x1="44" y1="30" x2="84" y2="30" stroke="#F59E0B" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="44" y1="98" x2="84" y2="98" stroke="#F59E0B" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="50" y1="64" x2="78" y2="64" stroke="#A855F7" stroke-width="5" stroke-linecap="round"/>',
    },
    cell: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="46" fill="rgba(16,185,129,0.18)" stroke="#10B981" stroke-width="6"/>' +
        '<circle cx="60" cy="60" r="18" fill="rgba(139,92,246,0.32)" stroke="#8B5CF6" stroke-width="5"/>' +
        '<circle cx="60" cy="60" r="6" fill="#8B5CF6"/>' +
        '<ellipse cx="88" cy="78" rx="9" ry="5" transform="rotate(-35 88 78)" fill="#F59E0B"/>' +
        '<circle cx="38" cy="82" r="5" fill="#0EA5E9"/>',
    },
    virus: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="30" fill="rgba(239,68,68,0.22)" stroke="#EF4444" stroke-width="5.5"/>' +
        '<path d="M64 16v18M64 94v18M16 64h18M94 64h18M30 30l13 13M85 85l13 13M98 30L85 43M43 85L30 98" stroke="#EF4444" stroke-width="5.5" stroke-linecap="round"/>' +
        '<circle cx="64" cy="14" r="5" fill="#EF4444"/><circle cx="64" cy="114" r="5" fill="#EF4444"/>' +
        '<circle cx="14" cy="64" r="5" fill="#EF4444"/><circle cx="114" cy="64" r="5" fill="#EF4444"/>' +
        '<circle cx="54" cy="58" r="5" fill="#FCA5A5"/><circle cx="74" cy="72" r="4" fill="#FCA5A5"/>',
    },
    pill: {
      vb: '0 0 128 128',
      markup:
        '<g transform="rotate(-40 64 64)">' +
        '<rect x="24" y="42" width="80" height="44" rx="22" fill="#0EA5E9" stroke="#0284C7" stroke-width="4"/>' +
        '<path d="M64 42h18a22 22 0 0 1 0 44H64V42z" fill="#10B981"/>' +
        '<line x1="64" y1="42" x2="64" y2="86" stroke="#FFFFFF" stroke-width="4"/>' +
        '</g>',
    },
    stethoscope: {
      vb: '0 0 128 128',
      markup:
        '<path d="M32 24v30a24 24 0 0 0 48 0V24" fill="none" stroke="#0284C7" stroke-width="6.5" stroke-linecap="round"/>' +
        '<path d="M56 78v16a18 18 0 0 0 36 0V74" fill="none" stroke="#0284C7" stroke-width="6.5" stroke-linecap="round"/>' +
        '<circle cx="92" cy="64" r="12" fill="rgba(16,185,129,0.28)" stroke="#10B981" stroke-width="5.5"/>',
    },
    microscope: {
      vb: '0 0 128 128',
      markup:
        '<rect x="52" y="20" width="20" height="44" rx="4" transform="rotate(-20 62 42)" fill="#0EA5E9"/>' +
        '<path d="M74 52a28 28 0 0 1 6 52H30" fill="none" stroke="#475569" stroke-width="8" stroke-linecap="round"/>' +
        '<line x1="36" y1="84" x2="72" y2="84" stroke="#10B981" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="22" y1="108" x2="106" y2="108" stroke="#0F172A" stroke-width="8" stroke-linecap="round"/>',
    },
    ecg: {
      vb: '0 0 128 128',
      markup:
        '<rect x="14" y="24" width="100" height="80" rx="12" fill="#0F172A" stroke="#10B981" stroke-width="5"/>' +
        '<path d="M24 68h18l8-24 12 46 12-36 8 14h22" fill="none" stroke="#34D399" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    hospital: {
      vb: '0 0 128 128',
      markup:
        '<rect x="24" y="22" width="80" height="86" rx="10" fill="rgba(14,165,233,0.16)" stroke="#0284C7" stroke-width="5.5"/>' +
        '<path d="M64 42v32M48 58h32" stroke="#EF4444" stroke-width="9" stroke-linecap="round"/>' +
        '<rect x="52" y="84" width="24" height="24" rx="4" fill="#0284C7"/>',
    },
    // === ACCOUNTING · FINANCE · BANKING · ECONOMICS ===
    bank: {
      vb: '0 0 128 128',
      markup:
        '<polygon points="64,16 112,44 16,44" fill="rgba(29,78,216,0.22)" stroke="#1D4ED8" stroke-width="5.5" stroke-linejoin="round"/>' +
        '<line x1="32" y1="46" x2="32" y2="92" stroke="#1D4ED8" stroke-width="8" stroke-linecap="round"/>' +
        '<line x1="54" y1="46" x2="54" y2="92" stroke="#1D4ED8" stroke-width="8" stroke-linecap="round"/>' +
        '<line x1="74" y1="46" x2="74" y2="92" stroke="#1D4ED8" stroke-width="8" stroke-linecap="round"/>' +
        '<line x1="96" y1="46" x2="96" y2="92" stroke="#1D4ED8" stroke-width="8" stroke-linecap="round"/>' +
        '<rect x="16" y="94" width="96" height="14" rx="4" fill="#1D4ED8"/>',
    },
    coin: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="46" fill="rgba(245,158,11,0.22)" stroke="#D97706" stroke-width="6"/>' +
        '<circle cx="64" cy="64" r="34" fill="none" stroke="#F59E0B" stroke-width="3" stroke-dasharray="6 5"/>' +
        '<text x="64" y="78" text-anchor="middle" fill="#D97706" font-family="Georgia,serif" font-weight="900" font-size="44">₫</text>',
    },
    ledger: {
      vb: '0 0 128 128',
      markup:
        '<rect x="20" y="16" width="88" height="96" rx="10" fill="rgba(2,132,199,0.14)" stroke="#0284C7" stroke-width="5.5"/>' +
        '<line x1="22" y1="44" x2="106" y2="44" stroke="#0284C7" stroke-width="5"/>' +
        '<line x1="64" y1="44" x2="64" y2="108" stroke="#0284C7" stroke-width="5"/>' +
        '<line x1="34" y1="62" x2="54" y2="62" stroke="#059669" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="34" y1="78" x2="52" y2="78" stroke="#059669" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="74" y1="62" x2="94" y2="62" stroke="#DC2626" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="74" y1="78" x2="92" y2="78" stroke="#DC2626" stroke-width="5" stroke-linecap="round"/>',
    },
    'chart-up': {
      vb: '0 0 128 128',
      markup:
        '<path d="M18 106h92M18 22v84" stroke="#64748B" stroke-width="5.5" stroke-linecap="round"/>' +
        '<path d="M28 88l24-22 18 12 32-40" fill="none" stroke="#059669" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<polygon points="108,30 90,34 102,48" fill="#059669"/>',
    },
    'chart-down': {
      vb: '0 0 128 128',
      markup:
        '<path d="M18 106h92M18 22v84" stroke="#64748B" stroke-width="5.5" stroke-linecap="round"/>' +
        '<path d="M28 38l24 22 18-12 32 40" fill="none" stroke="#DC2626" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<polygon points="108,94 102,76 90,88" fill="#DC2626"/>',
    },
    wallet: {
      vb: '0 0 128 128',
      markup:
        '<rect x="16" y="30" width="96" height="72" rx="14" fill="rgba(5,150,105,0.18)" stroke="#059669" stroke-width="5.5"/>' +
        '<rect x="76" y="54" width="38" height="24" rx="8" fill="#059669"/>' +
        '<circle cx="90" cy="66" r="5" fill="#FFFFFF"/>',
    },
    briefcase: {
      vb: '0 0 128 128',
      markup:
        '<rect x="16" y="38" width="96" height="68" rx="12" fill="rgba(30,64,175,0.18)" stroke="#1E40AF" stroke-width="5.5"/>' +
        '<path d="M46 38V26a8 8 0 0 1 8-8h20a8 8 0 0 1 8 8v12" fill="none" stroke="#1E40AF" stroke-width="6"/>' +
        '<line x1="16" y1="68" x2="112" y2="68" stroke="#1E40AF" stroke-width="4.5"/>' +
        '<rect x="56" y="60" width="16" height="16" rx="4" fill="#F59E0B"/>',
    },
    target: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="46" fill="none" stroke="#DC2626" stroke-width="7"/>' +
        '<circle cx="64" cy="64" r="28" fill="none" stroke="#0284C7" stroke-width="7"/>' +
        '<circle cx="64" cy="64" r="12" fill="#F59E0B"/>',
    },
    // === TOURISM · HOSPITALITY · HERITAGE ===
    plane: {
      vb: '0 0 128 128',
      markup:
        '<path d="M110 22L20 58l34 14 14 34 42-84z" fill="rgba(14,165,233,0.24)" stroke="#0284C7" stroke-width="5.5" stroke-linejoin="round"/>' +
        '<path d="M54 72l56-50" stroke="#0284C7" stroke-width="4.5"/>',
    },
    compass: {
      vb: '0 0 128 128',
      markup:
        '<circle cx="64" cy="64" r="46" fill="rgba(217,119,6,0.14)" stroke="#D97706" stroke-width="5.5"/>' +
        '<polygon points="64,26 76,64 64,56 52,64" fill="#DC2626"/>' +
        '<polygon points="64,102 76,64 64,72 52,64" fill="#0284C7"/>' +
        '<circle cx="64" cy="64" r="6" fill="#FFFFFF"/>',
    },
    hotel: {
      vb: '0 0 128 128',
      markup:
        '<rect x="26" y="22" width="76" height="88" rx="8" fill="rgba(217,119,6,0.16)" stroke="#B45309" stroke-width="5.5"/>' +
        '<rect x="40" y="38" width="14" height="14" rx="2" fill="#F59E0B"/><rect x="74" y="38" width="14" height="14" rx="2" fill="#F59E0B"/>' +
        '<rect x="40" y="62" width="14" height="14" rx="2" fill="#F59E0B"/><rect x="74" y="62" width="14" height="14" rx="2" fill="#F59E0B"/>' +
        '<rect x="54" y="84" width="20" height="26" rx="3" fill="#B45309"/>',
    },
    'map-pin': {
      vb: '0 0 128 128',
      markup:
        '<path d="M64 14c-22 0-38 16-38 38 0 28 38 62 38 62s38-34 38-62c0-22-16-38-38-38z" fill="rgba(220,38,38,0.2)" stroke="#DC2626" stroke-width="6" stroke-linejoin="round"/>' +
        '<circle cx="64" cy="52" r="14" fill="#DC2626"/>',
    },
    lotus: {
      vb: '0 0 128 128',
      markup:
        '<path d="M64 24c14 20 18 40 0 64-18-24-14-44 0-64z" fill="rgba(236,72,153,0.28)" stroke="#DB2777" stroke-width="5"/>' +
        '<path d="M32 48c20 4 32 18 32 40-22-4-34-18-32-40z" fill="rgba(236,72,153,0.2)" stroke="#DB2777" stroke-width="5"/>' +
        '<path d="M96 48c-20 4-32 18-32 40 22-4 34-18 32-40z" fill="rgba(236,72,153,0.2)" stroke="#DB2777" stroke-width="5"/>' +
        '<path d="M24 94h80" stroke="#059669" stroke-width="6" stroke-linecap="round"/>',
    },
    // === LAW · HISTORY · SOCIAL SCIENCES ===
    scales: {
      vb: '0 0 128 128',
      markup:
        '<line x1="64" y1="20" x2="64" y2="104" stroke="#B45309" stroke-width="6.5" stroke-linecap="round"/>' +
        '<line x1="36" y1="104" x2="92" y2="104" stroke="#B45309" stroke-width="7" stroke-linecap="round"/>' +
        '<line x1="24" y1="38" x2="104" y2="38" stroke="#D97706" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M28 38L16 70h24L28 38zM100 38L88 70h24L100 38z" fill="rgba(217,119,6,0.22)" stroke="#D97706" stroke-width="4.5" stroke-linejoin="round"/>',
    },
    gavel: {
      vb: '0 0 128 128',
      markup:
        '<g transform="rotate(-38 56 56)">' +
        '<rect x="34" y="26" width="48" height="26" rx="6" fill="#92400E" stroke="#D97706" stroke-width="4.5"/>' +
        '<rect x="52" y="52" width="12" height="54" rx="5" fill="#B45309"/>' +
        '</g>' +
        '<rect x="22" y="96" width="54" height="14" rx="5" fill="#475569"/>',
    },
    contract: {
      vb: '0 0 128 128',
      markup:
        '<rect x="24" y="16" width="76" height="96" rx="10" fill="rgba(59,130,246,0.14)" stroke="#2563EB" stroke-width="5.5"/>' +
        '<line x1="40" y1="38" x2="84" y2="38" stroke="#2563EB" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="40" y1="56" x2="84" y2="56" stroke="#64748B" stroke-width="4.5" stroke-linecap="round"/>' +
        '<line x1="40" y1="72" x2="72" y2="72" stroke="#64748B" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M68 92l10 10 18-20" fill="none" stroke="#059669" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    // === DESIGN · ARCHITECTURE · CIVIL · INFRASTRUCTURE ===
    palette: {
      vb: '0 0 128 128',
      markup:
        '<path d="M64 16c-28 0-48 20-48 46s20 46 46 46c10 0 16-6 16-14 0-5-3-8-3-12 0-5 4-8 10-8h11c10 0 16-7 16-18 0-24-22-40-48-40z" fill="rgba(245,158,11,0.18)" stroke="#D97706" stroke-width="5.5"/>' +
        '<circle cx="44" cy="48" r="7" fill="#EF4444"/><circle cx="64" cy="36" r="7" fill="#0EA5E9"/>' +
        '<circle cx="86" cy="48" r="7" fill="#10B981"/><circle cx="42" cy="72" r="7" fill="#8B5CF6"/>',
    },
    bridge: {
      vb: '0 0 128 128',
      markup:
        '<line x1="12" y1="78" x2="116" y2="78" stroke="#0284C7" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M18 78c14-36 32-36 46 0 14-36 32-36 46 0" fill="none" stroke="#0EA5E9" stroke-width="5.5"/>' +
        '<line x1="36" y1="42" x2="36" y2="104" stroke="#475569" stroke-width="6.5" stroke-linecap="round"/>' +
        '<line x1="92" y1="42" x2="92" y2="104" stroke="#475569" stroke-width="6.5" stroke-linecap="round"/>',
    },
    building: {
      vb: '0 0 128 128',
      markup:
        '<rect x="24" y="20" width="48" height="90" rx="6" fill="rgba(14,165,233,0.18)" stroke="#0284C7" stroke-width="5.5"/>' +
        '<rect x="72" y="48" width="34" height="62" rx="6" fill="rgba(16,185,129,0.18)" stroke="#059669" stroke-width="5.5"/>' +
        '<rect x="36" y="34" width="10" height="10" fill="#0284C7"/><rect x="52" y="34" width="10" height="10" fill="#0284C7"/>' +
        '<rect x="36" y="54" width="10" height="10" fill="#0284C7"/><rect x="52" y="54" width="10" height="10" fill="#0284C7"/>' +
        '<rect x="84" y="62" width="10" height="10" fill="#059669"/><rect x="84" y="82" width="10" height="10" fill="#059669"/>',
    },
    'leaf-eco': {
      vb: '0 0 128 128',
      markup:
        '<path d="M26 102C26 52 58 24 104 22c-2 46-30 78-78 80z" fill="rgba(16,185,129,0.22)" stroke="#059669" stroke-width="6" stroke-linejoin="round"/>' +
        '<path d="M26 102L86 42" stroke="#059669" stroke-width="5.5" stroke-linecap="round"/>',
    },
    'water-drop': {
      vb: '0 0 128 128',
      markup:
        '<path d="M64 16S26 60 26 82a38 38 0 0 0 76 0c0-22-38-66-38-66z" fill="rgba(14,165,233,0.24)" stroke="#0284C7" stroke-width="6" stroke-linejoin="round"/>' +
        '<path d="M46 84a18 18 0 0 0 16 14" fill="none" stroke="#38BDF8" stroke-width="5" stroke-linecap="round"/>',
    },
  };

  function resolveKey(name) {
    var k = String(name || 'ledger').toLowerCase().trim();
    if (ICONS[k]) return k;
    if (k.indexOf('heart') !== -1 || k.indexOf('tim') !== -1) return 'heart';
    if (k.indexOf('lung') !== -1 || k.indexOf('phoi') !== -1) return 'lungs';
    if (k.indexOf('dna') !== -1 || k.indexOf('adn') !== -1 || k.indexOf('gen') !== -1) return 'dna';
    if (k.indexOf('cell') !== -1 || k.indexOf('tebao') !== -1) return 'cell';
    if (k.indexOf('virus') !== -1 || k.indexOf('bact') !== -1) return 'virus';
    if (k.indexOf('pill') !== -1 || k.indexOf('drug') !== -1 || k.indexOf('thuoc') !== -1) return 'pill';
    if (k.indexOf('steth') !== -1 || k.indexOf('doctor') !== -1) return 'stethoscope';
    if (k.indexOf('micro') !== -1 || k.indexOf('lab') !== -1) return 'microscope';
    if (k.indexOf('ecg') !== -1 || k.indexOf('pulse') !== -1) return 'ecg';
    if (k.indexOf('hosp') !== -1 || k.indexOf('clinic') !== -1) return 'hospital';
    if (k.indexOf('bank') !== -1 || k.indexOf('nganhang') !== -1) return 'bank';
    if (k.indexOf('coin') !== -1 || k.indexOf('money') !== -1 || k.indexOf('tien') !== -1) return 'coin';
    if (k.indexOf('ledger') !== -1 || k.indexOf('account') !== -1 || k.indexOf('ketoan') !== -1) return 'ledger';
    if (k.indexOf('down') !== -1 || k.indexOf('loss') !== -1) return 'chart-down';
    if (k.indexOf('chart') !== -1 || k.indexOf('grow') !== -1 || k.indexOf('profit') !== -1) return 'chart-up';
    if (k.indexOf('wallet') !== -1 || k.indexOf('cash') !== -1) return 'wallet';
    if (k.indexOf('brief') !== -1 || k.indexOf('biz') !== -1) return 'briefcase';
    if (k.indexOf('target') !== -1 || k.indexOf('kpi') !== -1) return 'target';
    if (k.indexOf('plane') !== -1 || k.indexOf('flight') !== -1 || k.indexOf('tour') !== -1) return 'plane';
    if (k.indexOf('compass') !== -1 || k.indexOf('nav') !== -1) return 'compass';
    if (k.indexOf('hotel') !== -1 || k.indexOf('resort') !== -1) return 'hotel';
    if (k.indexOf('pin') !== -1 || k.indexOf('map') !== -1) return 'map-pin';
    if (k.indexOf('lotus') !== -1 || k.indexOf('herit') !== -1) return 'lotus';
    if (k.indexOf('scale') !== -1 || k.indexOf('law') !== -1 || k.indexOf('just') !== -1) return 'scales';
    if (k.indexOf('gavel') !== -1 || k.indexOf('court') !== -1) return 'gavel';
    if (k.indexOf('contract') !== -1 || k.indexOf('doc') !== -1) return 'contract';
    if (k.indexOf('palett') !== -1 || k.indexOf('color') !== -1 || k.indexOf('design') !== -1) return 'palette';
    if (k.indexOf('bridge') !== -1 || k.indexOf('cau') !== -1) return 'bridge';
    if (k.indexOf('build') !== -1 || k.indexOf('arch') !== -1) return 'building';
    if (k.indexOf('leaf') !== -1 || k.indexOf('eco') !== -1 || k.indexOf('green') !== -1) return 'leaf-eco';
    if (k.indexOf('water') !== -1 || k.indexOf('drain') !== -1 || k.indexOf('flood') !== -1) return 'water-drop';
    return 'ledger';
  }

  function svgString(name, size) {
    var key = resolveKey(name);
    var spec = ICONS[key];
    var s = Number(size) || 44;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
      spec.vb +
      '" width="' +
      s +
      '" height="' +
      s +
      '" style="display:inline-block;vertical-align:middle;flex-shrink:0">' +
      spec.markup +
      '</svg>'
    );
  }

  function mount(el, name, opts) {
    var target = typeof el === 'string' ? document.querySelector(el) : el;
    if (!target) return null;
    var size = (opts && opts.size) || 44;
    target.innerHTML = svgString(name, size);
    return target.firstChild;
  }

  function mountSvg(svgParent, name, opts) {
    var parent = typeof svgParent === 'string' ? document.querySelector(svgParent) : svgParent;
    if (!parent) return null;
    var key = resolveKey(name);
    var spec = ICONS[key];
    var size = (opts && opts.size) || 44;
    var x = opts && typeof opts.x === 'number' ? opts.x : 0;
    var y = opts && typeof opts.y === 'number' ? opts.y : 0;
    var hasCoords = opts && (typeof opts.x === 'number' || typeof opts.y === 'number');
    var centered = opts && typeof opts.centered === 'boolean' ? opts.centered : hasCoords;
    var nested = document.createElementNS(SVG_NS, 'svg');
    nested.setAttribute('viewBox', spec.vb);
    nested.setAttribute('width', String(size));
    nested.setAttribute('height', String(size));
    nested.setAttribute('x', String(centered ? x - size / 2 : x));
    nested.setAttribute('y', String(centered ? y - size / 2 : y));
    nested.innerHTML = spec.markup;
    parent.appendChild(nested);
    return nested;
  }

  global.DomainIcons = {
    keys: Object.keys(ICONS),
    svg: svgString,
    mount: mount,
    mountSvg: mountSvg,
  };
})(typeof window !== 'undefined' ? window : globalThis);
