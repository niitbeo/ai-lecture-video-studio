#!/usr/bin/env node
/**
 * Builds `public/vendor/tech-icons-lucide.js` — an offline ISC-licensed pack of 350+
 * Networking, Security, OS/Hardware, Programming, Database, Cloud & AI vector icons
 * extracted directly from local `node_modules/lucide-react/dist/esm/icons/`.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const iconsDir = path.join(root, 'node_modules/lucide-react/dist/esm/icons');
const outFile = path.join(root, 'public/vendor/tech-icons-lucide.js');

const INCLUDE_PATTERNS = [
  // Networking, Telecom, Cloud & Infrastructure
  /^(antenna|bluetooth|brick-wall|cable|cast|cloud|earth|ethernet-port|globe|link|network|nfc|plug|podcast|radar|radio|route|router|rss|satellite|screen-share|server|share|signal|unplug|usb|waypoints|webhook|wifi)/,
  // Cybersecurity & Crypto
  /^(badge-check|book-key|book-lock|eye|fingerprint|key|lock|octagon-alert|scan|shield|siren|triangle-alert)/,
  // Hardware, OS, Programming, Git, Algorithms & Architecture
  /^(app-window|binary|blocks|braces|brackets|bug|circuit-board|code|cog|command|component|computer|container|cpu|diff|disc|dock|file-code|file-cog|file-diff|file-digit|file-json|file-key|file-lock|file-search|file-spreadsheet|file-terminal|file-text|folder|function-square|git-|gpu|hard-drive|hash|keyboard|laptop|layers|layout|list-tree|memory-stick|merge|microchip|monitor|mouse|package|panel|pc-case|printer|puzzle|qr-code|regex|repeat|refresh|scroll|settings|sliders|smartphone|split|square-code|square-function|square-pi|square-sigma|square-terminal|tablet|terminal|toggle|tool|tv|workflow|wrench|zap)/,
  // Databases, Data Structures, AI, ML & Charts
  /^(activity|atom|audio-waveform|bar-chart|bot|brain|calculator|chart-|database|filter|gauge|grid|infinity|lightbulb|line-chart|message|microscope|percent|pi|pie-chart|search|sigma|sparkles|table|target|test-tube|trending|user|users|variable|wand)/,
];

// Exclude bloated / unrelated variants to keep the bundle crisp (~70-95 KB)
const EXCLUDE_PATTERNS = [
  /(?:^|-)(?:off|minus|plus|x|pen|heart|star|music|video|image|audio|camera|phone-call|phone-forwarded|phone-incoming|phone-missed|phone-outgoing|smile|frown|meh|cake|coffee|pizza|wine|shirt|car|bus|bike|train|plane|ship|home|house|tree|flower|leaf|sun|moon|umbrella|snowflake|thermometer|clock|watch|alarm|calendar|bell|mail|inbox|archive|trash|copy|clipboard|download|upload|save|bookmark|flag|tag|pin|map|compass|navigation|award|trophy|crown|gift|shopping|credit|wallet|coins|dollar|euro|pound|yen|receipt|ticket|briefcase|building|factory|store|warehouse|hospital|school|graduation|church|landmark|scale|gavel|hammer|axe|shovel|sword|flame|droplet|wind|rainbow|footprints|paw|bird|cat|dog|fish|rabbit|turtle|worm|snail|squirrel|rat|pig|cow|egg|milk|wheat|apple|banana|cherry|grape|carrot|salad|soup|utensils|bed|bath|sofa|lamp|door|window|fence|tent|mountain|waves|anchor|compass|binoculars|flashlight|lantern|battery-low|battery-medium|battery-full|battery-warning|volume|headphones|speaker|mic|radio-receiver|tv-minimal-play)$/,
  /^chart-(?:candlestick|gantt|no-axes|spline)/,
  /^message-circle-(?:dashed|dotted|more|question|reply|warning)/,
  /^square-(?:activity|arrow|asterisk|bottom|center|chart|check|chevron|dashed|divide|dot|equal|kanban|library|m|menu|mouse|parking|pen|percent|play|power|radical|round|scissors|slash|split|stack|star|stop|user|x)/,
  /^folder-(?:archive|check|clock|closed|cog|dot|down|git-2|heart|input|kanban|key|lock|open-dot|output|pen|root|search-2|symlink|sync|up|x)/,
  /^file-(?:archive|audio|axis|badge|box|chart|check|clock|down|heart|image|input|minus|music|output|pen|play|plus|question|scan|sliders|stack|symlink|type|up|video|volume|warning|x)/,
  /^user-(?:check|cog|minus|pen|plus|round-check|round-cog|round-minus|round-pen|round-plus|round-search|round-x|search|x)/,
  /^cloud-(?:alert|cog|download|drizzle|fog|hail|lightning|moon|off|rain|snow|sun|upload)/,
  /^shield-(?:ban|ellipsis|half|minus|off|plus|question|user|x)/,
  /^lock-(?:keyhole-open|open)$/,
  /^layout-(?:dashboard|grid|list|panel-left|panel-top|template)$/,
  /^panel-/,
];

// Category-based accent strokes that read crisply on BOTH dark (#0F172A) and cream (#FAF6EE) stages
function accentFor(name) {
  if (/^(shield|lock|key|fingerprint|siren|brick-wall|octagon-alert|triangle-alert|book-key|book-lock|file-key|file-lock|scan)/.test(name)) {
    return '#F97316'; // Security orange-amber
  }
  if (/^(brain|bot|sparkles|atom|wand|sigma|pi|variable|function|chart-network|activity|trending|lightbulb)/.test(name)) {
    return '#8B5CF6'; // AI / ML violet
  }
  if (/^(database|table|hard-drive|server|container|layers|blocks|boxes|package|memory-stick)/.test(name)) {
    return '#10B981'; // Data / Storage / Infra emerald
  }
  if (/^(bug|git-|code|braces|brackets|terminal|binary|regex|diff|workflow|split|merge|repeat|refresh|cpu|gpu|microchip|circuit-board|wrench|cog|settings|sliders)/.test(name)) {
    return '#38BDF8'; // CS / Dev / Hardware sky blue
  }
  return '#0EA5E9'; // Networking & general tech cyan-blue
}

function attrsToSvg(attrs) {
  return Object.entries(attrs)
    .filter(([k]) => k !== 'key')
    .map(([k, v]) => `${k}="${String(v).replace(/"/g, '&quot;')}"`)
    .join(' ');
}

function parseLucideIcon(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const m = src.match(/const __iconNode = (\[[\s\S]*?\n\]);/);
  if (!m) return null;
  // Safe JSON-like parse via Function on static array literal from node_modules/lucide-react
  const nodes = Function(`"use strict"; return (${m[1]});`)();
  if (!Array.isArray(nodes) || !nodes.length) return null;
  const parts = nodes
    .map(([tag, attrs]) => `<${tag} ${attrsToSvg(attrs)}/>`)
    .join('');
  return parts;
}

const files = fs.readdirSync(iconsDir).filter((f) => f.endsWith('.js') && !f.endsWith('.map'));
const pack = {};
let count = 0;

for (const file of files.sort()) {
  const name = file.slice(0, -3);
  if (!INCLUDE_PATTERNS.some((re) => re.test(name))) continue;
  if (EXCLUDE_PATTERNS.some((re) => re.test(name))) continue;
  const inner = parseLucideIcon(path.join(iconsDir, file));
  if (!inner) continue;
  pack[name] = [accentFor(name), inner];
  count += 1;
}

const banner = `/* AI Lecture Video Studio — Offline Extended IT/Network/Security/CS/AI Vector Icon Pack (${count} icons)
 * Extracted from lucide-react (ISC License, https://lucide.dev/license) for 100% offline H5 & MP4 rendering.
 * Auto-registers into window.TechIcons as Tier-2 icons without overriding Tier-1 multi-color Cisco/ByteByteGo hero icons.
 */
(function (global) {
  'use strict';
  var PACK = ${JSON.stringify(pack)};
  if (global.TechIcons && typeof global.TechIcons.registerLucidePack === 'function') {
    global.TechIcons.registerLucidePack(PACK);
  } else {
    global.__TECH_ICONS_LUCIDE_PENDING__ = PACK;
  }
})(typeof window !== 'undefined' ? window : globalThis);
`;

fs.writeFileSync(outFile, banner, 'utf8');
const kb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`Generated ${outFile}: ${count} icons (${kb} KB)`);
