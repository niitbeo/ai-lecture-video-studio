export interface H5TemplateSpec {
  id: string;
  domain: string;
  nameVi: string;
  descriptionVi: string;
  accentColor: string;
  buildHtml: (params?: { title?: string; subtitle?: string }) => string;
}

function escapeH5Text(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function wrapH5Document(title: string, css: string, body: string, script: string): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeH5Text(title)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    font-family: "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: linear-gradient(180deg, #F8F3E8 0%, #F2EBDD 60%, #EAE0CE 100%);
    color: #1C1917;
  }
  .stage {
    position: relative;
    width: 100%;
    height: 100%;
    padding: 3.5vh 4vw 12vh 4vw;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    gap: 1.5vh;
    background-image:
      linear-gradient(rgba(130, 114, 90, 0.06) 1px, transparent 1px),
      linear-gradient(90deg, rgba(130, 114, 90, 0.06) 1px, transparent 1px);
    background-size: 36px 36px;
  }
  .hdr {
    position: relative;
    flex-shrink: 0;
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 4px;
    z-index: 2;
  }
  .pill {
    font-size: clamp(10px, 1.9vmin, 16px);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 4px 12px;
    border-radius: 999px;
    color: #FFFDF9;
  }
  .h-title {
    font-size: clamp(15px, 3.2vmin, 30px);
    font-weight: 800;
    line-height: 1.2;
    color: #1C1917;
  }
  .illustration-note { font-size: clamp(10px, 1.8vmin, 15px); text-align: center; color: #57534E; flex-shrink: 0; }
  .viz-wrap {
    width: 100%;
    max-width: 920px;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  svg { width: 100%; height: 100%; max-width: 100%; max-height: 100%; display: block; }
  ${css}
</style>
</head>
<body>
  <div class="stage">
    ${body}
    <div class="illustration-note">Dữ liệu mẫu phục vụ minh họa; không phải kết quả đo thực tế.</div>
  </div>
<script>
${script}
// Direct seek, export seeking and message seeking share the same finite domain.
var seekFrame = window.__seek;
window.__seek = function(value) {
  var p = Number(value);
  return seekFrame(Number.isFinite(p) ? Math.max(0, Math.min(1, p)) : 0);
};
window.addEventListener('message', function(e) {
  if (e && e.data && e.data.type === 'seek' && typeof window.__seek === 'function') {
    var p = Number(e.data.progress);
    if (!Number.isFinite(p)) p = 0;
    window.__seek(Math.max(0, Math.min(1, p)));
  }
});
if (typeof window.__seek === 'function') { window.__seek(0.45); }
</script>
</body>
</html>`;
}

export const H5_MULTIDOMAIN_TEMPLATES: readonly H5TemplateSpec[] = [
  {
    id: 'h5-civil-pile-group',
    domain: 'Xây dựng & Nền móng',
    nameVi: 'Tương tác Nhóm cọc & Móng ảo (H5 SVG)',
    descriptionVi: 'Bóng ứng suất đổi màu vàng → đỏ, khung nét đứt khoanh nhóm cọc và lớp đất yếu võng xuống động.',
    accentColor: '#B91C1C',
    buildHtml: ({ title = 'Hiệu ứng Nhóm cọc & Móng ảo' } = {}) =>
      wrapH5Document(
        title,
        ``,
        `
        <div class="hdr">
          <span class="pill" style="background:#B91C1C;">Xây dựng & Nền móng</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <svg viewBox="0 0 600 540">
            <line x1="50" y1="64" x2="550" y2="64" stroke="#3F3B36" stroke-width="3"/>
            <text x="58" y="52" font-size="18" font-weight="700" fill="#292524">Đáy tầng hầm</text>
            <g id="loadArrow">
              <line x1="300" y1="78" x2="300" y2="128" stroke="#B91C1C" stroke-width="5" stroke-linecap="round"/>
              <polygon points="300,138 290,122 310,122" fill="#B91C1C"/>
            </g>
            <path id="soilFill" d="M50 385 Q300 385 550 385 L550 515 L50 515 Z" fill="rgba(148,168,144,0.38)"/>
            <path id="soilLine" d="M50 385 Q300 385 550 385" fill="none" stroke="#4D5F4A" stroke-width="3.5"/>
            <g id="bulbs"></g>
            <rect x="148" y="156" width="304" height="32" rx="4" fill="#292C29"/>
            <rect x="172" y="188" width="38" height="190" fill="#2F3330"/>
            <rect x="242" y="188" width="38" height="190" fill="#2F3330"/>
            <rect x="312" y="188" width="38" height="190" fill="#2F3330"/>
            <rect x="382" y="188" width="38" height="190" fill="#2F3330"/>
            <rect id="virtualBox" x="136" y="148" width="328" height="274" fill="none" stroke="#B91C1C" stroke-width="3.5" stroke-dasharray="14 9" opacity="0"/>
            <text id="virtualLbl" x="550" y="52" text-anchor="end" font-size="24" font-weight="800" fill="#B91C1C" opacity="0">Phạm vi nhóm cọc</text>
            <text id="deflectLbl" x="300" y="502" text-anchor="middle" font-size="23" font-weight="700" fill="#3F4F3C">Biến dạng phóng đại để minh họa</text>
          </svg>
        </div>`,
        `
        var pileX = [191, 261, 331, 401];
        var bulbsG = document.getElementById('bulbs');
        window.__seek = function(p) {
          var ease = 1 - Math.pow(1 - p, 3);
          var deflect = Math.round(ease * 56);
          document.getElementById('soilFill').setAttribute('d', 'M50 385 Q300 ' + (385 + deflect) + ' 550 385 L550 515 L50 515 Z');
          document.getElementById('soilLine').setAttribute('d', 'M50 385 Q300 ' + (385 + deflect) + ' 550 385');
          document.getElementById('loadArrow').setAttribute('transform', 'translate(0,' + (Math.sin(p * Math.PI * 6) * 5).toFixed(1) + ')');
          var vBox = document.getElementById('virtualBox');
          vBox.setAttribute('opacity', String(Math.min(1, Math.max(0, (p - 0.2) * 2.5))));
          vBox.setAttribute('stroke-dashoffset', String(-p * 120));
          document.getElementById('virtualLbl').setAttribute('opacity', String(Math.min(1, Math.max(0, (p - 0.25) * 2.5))));
          document.getElementById('deflectLbl').textContent = 'Biến dạng phóng đại để minh họa';

          var html = '';
          var rScale = 0.65 + 0.42 * ease;
          var r = Math.round(234 + (220 - 234) * p);
          var g = Math.round(179 - 140 * p);
          var b = Math.round(8 + 30 * p);
          for (var i = 0; i < pileX.length; i++) {
            var cx = pileX[i];
            for (var ring = 3; ring >= 1; ring--) {
              var rx = (28 + ring * 20) * rScale;
              var ry = (34 + ring * 22) * rScale;
              var op = (0.14 + (4 - ring) * 0.08).toFixed(2);
              html += '<ellipse cx="' + cx + '" cy="368" rx="' + rx.toFixed(1) + '" ry="' + ry.toFixed(1) + '" fill="rgba(' + r + ',' + g + ',' + b + ',' + op + ')"/>';
            }
          }
          bulbsG.innerHTML = html;
        };`,
      ),
  },
  {
    id: 'h5-medical-circulation',
    domain: 'Y khoa & Sinh học',
    nameVi: 'Tuần hoàn Máu & Nhịp Tim Động (H5 SVG)',
    descriptionVi: 'Sơ đồ minh họa dòng máu: cơ thể → tim phải → phổi → tim trái → cơ thể; không mô tả giải phẫu hay nhịp tim thực.',
    accentColor: '#DC2626',
    buildHtml: ({ title = 'Vòng Tuần Hoàn Máu & Cơ Chế Bơm Tim' } = {}) =>
      wrapH5Document(
        title,
        ``,
        `
        <div class="hdr">
          <span class="pill" style="background:#DC2626;">Y khoa & Sinh học</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <svg viewBox="0 0 600 540">
            <!-- Lungs (Top) -->
            <rect x="190" y="42" width="220" height="72" rx="36" fill="#E0F2FE" stroke="#0284C7" stroke-width="3.5"/>
            <text x="300" y="84" text-anchor="middle" font-size="20" font-weight="800" fill="#0369A1">PHỔI (Trao đổi O₂)</text>
            <!-- Body organs (Bottom) -->
            <rect x="165" y="420" width="270" height="74" rx="20" fill="#FEF3C7" stroke="#D97706" stroke-width="3.5"/>
            <text x="300" y="463" text-anchor="middle" font-size="20" font-weight="800" fill="#B45309">CƠ QUAN & MÔ TẾ BÀO</text>
            <!-- Simplified topology: body -> right heart -> lungs -> left heart -> body.
                 Source: https://www.nhlbi.nih.gov/health/heart/blood-flow -->
            <path id="bodyToRight" d="M220 420 C130 390 110 350 180 300" fill="none" stroke="#2563EB" stroke-width="9"/>
            <path id="rightToLungs" d="M180 220 C110 170 140 130 230 114" fill="none" stroke="#2563EB" stroke-width="9"/>
            <path id="lungsToLeft" d="M370 114 C460 130 490 170 420 220" fill="none" stroke="#DC2626" stroke-width="9"/>
            <path id="leftToBody" d="M420 300 C490 350 470 390 380 420" fill="none" stroke="#DC2626" stroke-width="9"/>
            <g id="heartG">
              <rect x="100" y="220" width="160" height="80" rx="24" fill="#DBEAFE" stroke="#2563EB" stroke-width="3"/>
              <text x="180" y="267" text-anchor="middle" font-size="20" font-weight="800" fill="#1E40AF">TIM PHẢI</text>
              <rect x="340" y="220" width="160" height="80" rx="24" fill="#FEE2E2" stroke="#DC2626" stroke-width="3"/>
              <text x="420" y="267" text-anchor="middle" font-size="20" font-weight="800" fill="#991B1B">TIM TRÁI</text>
            </g>
            <g id="cells"></g>
            <text x="150" y="22" text-anchor="middle" font-size="15" font-weight="700" fill="#1D4ED8">Máu nghèo O₂</text>
            <text x="450" y="22" text-anchor="middle" font-size="15" font-weight="700" fill="#B91C1C">Máu giàu O₂</text>
            <text id="bpmText" x="300" y="524" text-anchor="middle" font-size="15" font-weight="700" fill="#44403C">Sơ đồ dòng máu; không mô tả giải phẫu</text>
          </svg>
        </div>`,
        `
        var flowPaths = ['bodyToRight','rightToLungs','lungsToLeft','leftToBody'].map(function(id) { return document.getElementById(id); });
        var cellsG = document.getElementById('cells');
        window.__seek = function(p) {
          var out = '';
          flowPaths.forEach(function(path, index) {
            var len = path.getTotalLength();
            for (var i = 0; i < 3; i++) {
              var pt = path.getPointAtLength(((p * 1.8 + i / 3) % 1) * len);
              out += '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="6" fill="#FFFFFF" stroke="' + (index < 2 ? '#2563EB' : '#DC2626') + '" stroke-width="2"/>';
            }
          });
          cellsG.innerHTML = out;
        };`,
      ),
  },
  {
    id: 'h5-physics-wave',
    domain: 'Vật lý & Điện tử',
    nameVi: 'Giao thoa Sóng & Cộng hưởng (H5 Canvas)',
    descriptionVi: 'Vẽ trực tiếp 2 sóng thành phần và sóng tổng hợp cộng hưởng theo phương trình lượng giác 60fps.',
    accentColor: '#0F766E',
    buildHtml: ({ title = 'Nguyên lý Chồng chất & Giao thoa Sóng' } = {}) =>
      wrapH5Document(
        title,
        `canvas { width: 100%; height: 100%; border-radius: 16px; background: #FFFDF8; border: 2px solid #D6CEBE; }`,
        `
        <div class="hdr">
          <span class="pill" style="background:#0F766E;">Vật lý & Điện tử</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <canvas id="c" width="760" height="520"></canvas>
        </div>`,
        `
        var c = document.getElementById('c');
        var ctx = c.getContext('2d');
        window.__seek = function(p) {
          var w = c.width, h = c.height;
          ctx.clearRect(0, 0, w, h);
          ctx.strokeStyle = 'rgba(120,113,108,0.16)';
          ctx.lineWidth = 1;
          for (var gx = 60; gx < w; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 20); ctx.lineTo(gx, h - 20); ctx.stroke(); }
          for (var gy = 60; gy < h; gy += 60) { ctx.beginPath(); ctx.moveTo(20, gy); ctx.lineTo(w - 20, gy); ctx.stroke(); }
          var phase = p * Math.PI * 6;
          function drawWave(cy, amp, freq, shift, color, lw, label) {
            ctx.beginPath();
            for (var x = 40; x <= w - 40; x += 4) {
              var t = (x - 40) / (w - 80);
              var y = cy - Math.sin(t * Math.PI * 2 * freq - phase + shift) * amp;
              if (x === 40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke();
            ctx.fillStyle = color; ctx.font = '700 18px sans-serif'; ctx.fillText(label, 48, cy - amp - 12);
          }
          drawWave(115, 38, 3, 0, '#0284C7', 3.5, 'Sóng 1: y₁ = A·sin(kx - ωt)');
          drawWave(245, 38, 3, p * Math.PI * 1.2, '#D97706', 3.5, 'Sóng 2: y₂ (Lệch pha Δφ = ' + Math.round(p * 216) + '°)');
          ctx.beginPath();
          for (var x = 40; x <= w - 40; x += 4) {
            var t = (x - 40) / (w - 80);
            var y1 = Math.sin(t * Math.PI * 6 - phase) * 38;
            var y2 = Math.sin(t * Math.PI * 6 - phase + p * Math.PI * 1.2) * 38;
            var y = 395 - (y1 + y2);
            if (x === 40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = '#B91C1C'; ctx.lineWidth = 5; ctx.stroke();
          ctx.fillStyle = '#B91C1C'; ctx.font = '800 20px sans-serif';
          ctx.fillText('Sóng tổng hợp: y = y₁ + y₂ (Biên độ biến thiên theo Δφ)', 48, 326);
        };`,
      ),
  },
  {
    id: 'h5-finance-growth',
    domain: 'Kinh tế & Tài chính',
    nameVi: 'Biểu đồ Tăng trưởng Lãi kép & Dòng tiền (H5 SVG)',
    descriptionVi: 'So sánh đường tuyến tính vs đường cong hàm mũ tăng dần theo năm kèm nhãn số liệu nhảy trực tiếp.',
    accentColor: '#047857',
    buildHtml: ({ title = 'Sức mạnh Hàm mũ của Lãi kép theo Thời gian' } = {}) =>
      wrapH5Document(
        title,
        ``,
        `
        <div class="hdr">
          <span class="pill" style="background:#047857;">Kinh tế & Tài chính</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <svg viewBox="0 0 640 500">
            <line x1="70" y1="420" x2="590" y2="420" stroke="#3F3B36" stroke-width="3"/>
            <line x1="70" y1="60" x2="70" y2="420" stroke="#3F3B36" stroke-width="3"/>
            <g id="bars"></g>
            <path id="linPath" d="M90 386 L560 304.4" fill="none" stroke="#64748B" stroke-width="4" stroke-dasharray="10 7"/>
            <path id="expPath" d="M90 400 Q310 375 440 245 T560 72" fill="none" stroke="#047857" stroke-width="6" stroke-linecap="round"/>
            <circle id="dot" cx="90" cy="400" r="10" fill="#EA580C" stroke="#FFFFFF" stroke-width="3"/>
            <rect id="valBox" x="100" y="75" width="225" height="68" rx="12" fill="#FFFDF8" stroke="#047857" stroke-width="2.5"/>
            <text id="valYear" x="212" y="102" text-anchor="middle" font-size="16" font-weight="700" fill="#57534E">Năm thứ 1</text>
            <text id="valMoney" x="212" y="130" text-anchor="middle" font-size="22" font-weight="800" fill="#047857">100 triệu VNĐ</text>
            <text x="560" y="345" text-anchor="end" font-size="15" font-weight="700" fill="#64748B">Lãi đơn (Tuyến tính)</text>
          </svg>
        </div>`,
        `
        var expPath = document.getElementById('expPath');
        var dot = document.getElementById('dot');
        var barsG = document.getElementById('bars');
        window.__seek = function(p) {
          // The geometry and numeric label use the same compound-interest model.
          // Example only: principal 100 million, fixed annual rate 12%, no fees.
          var yr = p * 20;
          var amount = 100 * Math.pow(1.12, yr);
          var curve = '';
          for (var n = 0; n <= 100; n++) {
            var t = yr * n / 100;
            curve += (n === 0 ? 'M' : 'L') + (90 + t / 20 * 470).toFixed(2) + ' ' + (420 - 100 * Math.pow(1.12, t) / 1000 * 340).toFixed(2) + ' ';
          }
          expPath.setAttribute('d', curve);
          dot.setAttribute('cx', String(90 + p * 470));
          dot.setAttribute('cy', String(420 - amount / 1000 * 340));
          document.getElementById('valYear').textContent = 'Năm ' + yr.toFixed(1) + ' (12%/năm)';
          document.getElementById('valMoney').textContent = amount.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' triệu VNĐ';
          barsG.innerHTML = '';

        };`,
      ),
  },
  {
    id: 'h5-cs-neural-flow',
    domain: 'CNTT & Trí tuệ nhân tạo',
    nameVi: 'Luồng Dữ liệu Mạng Nơ-ron & AI (H5 SVG)',
    descriptionVi: 'Tín hiệu lan truyền tiến (Forward Pass) phát sáng lần lượt qua lớp Input → Hidden → Output.',
    accentColor: '#4F46E5',
    buildHtml: ({ title = 'Cơ chế Lan truyền Tiến trong Mạng Nơ-ron' } = {}) =>
      wrapH5Document(
        title,
        ``,
        `
        <div class="hdr">
          <span class="pill" style="background:#4F46E5;">CNTT & Trí tuệ nhân tạo</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <svg viewBox="0 0 640 480">
            <g id="edges"></g>
            <g id="nodes"></g>
            <text x="110" y="445" text-anchor="middle" font-size="17" font-weight="800" fill="#374151">Input Layer</text>
            <text x="320" y="445" text-anchor="middle" font-size="17" font-weight="800" fill="#4F46E5">Hidden Layers</text>
            <text x="530" y="445" text-anchor="middle" font-size="17" font-weight="800" fill="#0F766E">Output (Dự đoán)</text>
          </svg>
        </div>`,
        `
        var layers = [
          { x: 110, ys: [130, 240, 350] },
          { x: 260, ys: [95, 190, 285, 380] },
          { x: 390, ys: [130, 240, 350] },
          { x: 530, ys: [185, 295] }
        ];
        var edgesG = document.getElementById('edges');
        var nodesG = document.getElementById('nodes');
        window.__seek = function(p) {
          var stage = p * 3.4;
          var eHtml = '';
          for (var l = 0; l < layers.length - 1; l++) {
            var activeEdge = Math.max(0, Math.min(1, stage - l));
            for (var i = 0; i < layers[l].ys.length; i++) {
              for (var j = 0; j < layers[l + 1].ys.length; j++) {
                var x1 = layers[l].x, y1 = layers[l].ys[i];
                var x2 = layers[l + 1].x, y2 = layers[l + 1].ys[j];
                eHtml += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (activeEdge > 0.1 ? 'rgba(79,70,229,' + (0.18 + 0.65 * activeEdge).toFixed(2) + ')' : 'rgba(148,163,184,0.35)') + '" stroke-width="' + (activeEdge > 0.2 ? 3 : 1.8) + '"/>';
                if (activeEdge > 0.02 && activeEdge < 0.98) {
                  var px = x1 + (x2 - x1) * activeEdge;
                  var py = y1 + (y2 - y1) * activeEdge;
                  eHtml += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4.5" fill="#F97316"/>';
                }
              }
            }
          }
          edgesG.innerHTML = eHtml;
          var nHtml = '';
          for (var l = 0; l < layers.length; l++) {
            var lit = stage >= l - 0.15;
            var fill = l === 3 ? (lit ? '#0F766E' : '#E2E8F0') : lit ? '#4F46E5' : '#FFFFFF';
            for (var k = 0; k < layers[l].ys.length; k++) {
              nHtml += '<circle cx="' + layers[l].x + '" cy="' + layers[l].ys[k] + '" r="22" fill="' + fill + '" stroke="#1E1B4B" stroke-width="3"/>';
            }
          }
          nodesG.innerHTML = nHtml;
        };`,
      ),
  },
  {
    id: 'h5-history-timeline',
    domain: 'Lịch sử & Quy trình',
    nameVi: 'Trục Thời gian & Chuỗi Sự kiện Động (H5 SVG)',
    descriptionVi: 'Đường tiến trình tự vẽ nối 4 mốc sự kiện, từng thẻ kiến thức nổi sáng lần lượt theo lời giảng.',
    accentColor: '#9A3412',
    buildHtml: ({ title = 'Tiến trình 4 Giai đoạn Cốt lõi' } = {}) =>
      wrapH5Document(
        title,
        ``,
        `
        <div class="hdr">
          <span class="pill" style="background:#9A3412;">Lịch sử & Tổng hợp</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <svg viewBox="0 0 600 520">
            <line x1="110" y1="60" x2="110" y2="465" stroke="#D6CEBE" stroke-width="6" stroke-linecap="round"/>
            <line id="progLine" x1="110" y1="60" x2="110" y2="60" stroke="#C2410C" stroke-width="6" stroke-linecap="round"/>
            <g id="milestones"></g>
          </svg>
        </div>`,
        `
        var items = [
          { y: 80, tag: 'Giai đoạn 1', text: 'Bối cảnh hình thành & nguyên nhân khởi phát' },
          { y: 195, tag: 'Giai đoạn 2', text: 'Bước ngoặt chuyển biến & yếu tố quyết định' },
          { y: 310, tag: 'Giai đoạn 3', text: 'Cao trào tác động & mở rộng quy mô' },
          { y: 425, tag: 'Giai đoạn 4', text: 'Kết quả lịch sử & bài học ứng dụng hiện nay' }
        ];
        var progLine = document.getElementById('progLine');
        var g = document.getElementById('milestones');
        window.__seek = function(p) {
          progLine.setAttribute('y2', String(60 + 405 * p));
          var html = '';
          for (var i = 0; i < items.length; i++) {
            var act = Math.max(0, Math.min(1, p * 4.2 - i * 0.85));
            var it = items[i];
            var dx = (1 - act) * 28;
            html += '<circle cx="110" cy="' + it.y + '" r="' + (12 + act * 5).toFixed(1) + '" fill="' + (act > 0.2 ? '#C2410C' : '#FAF8F4') + '" stroke="#9A3412" stroke-width="3.5"/>';
            html += '<g opacity="' + (0.25 + 0.75 * act).toFixed(2) + '" transform="translate(' + dx.toFixed(1) + ',0)">';
            html += '<rect x="148" y="' + (it.y - 36) + '" width="410" height="76" rx="14" fill="#FFFFFF" stroke="' + (act > 0.6 ? '#C2410C' : '#D6CEBE') + '" stroke-width="2.5"/>';
            html += '<text x="168" y="' + (it.y - 10) + '" font-size="14" font-weight="800" fill="#C2410C">' + it.tag + '</text>';
            html += '<text x="168" y="' + (it.y + 18) + '" font-size="16" font-weight="600" fill="#1C1917">' + it.text + '</text>';
            html += '</g>';
          }
          g.innerHTML = html;
        };`,
      ),
  },
  {
    id: 'h5-arch-blueprint',
    domain: 'Kiến trúc & Quy hoạch',
    nameVi: 'Mặt cắt Thông gió & Giếng trời Kiến trúc (H5 SVG)',
    descriptionVi: 'Mô phỏng tia nắng chiếu góc nghiêng, lam chắn nắng và luồng đối lưu gió mát thoát nhiệt qua giếng trời.',
    accentColor: '#0369A1',
    buildHtml: ({ title = 'Thông gió & Chiếu sáng Tự nhiên' } = {}) =>
      wrapH5Document(
        title,
        ``,
        `
        <div class="hdr">
          <span class="pill" style="background:#0369A1;">Kiến trúc & Quy hoạch</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <svg viewBox="0 0 600 500">
            <defs>
              <linearGradient id="sunG" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.7"/>
                <stop offset="100%" stop-color="#FDE047" stop-opacity="0.05"/>
              </linearGradient>
            </defs>
            <!-- Ground & House Section -->
            <line x1="36" y1="430" x2="564" y2="430" stroke="#334155" stroke-width="4"/>
            <rect x="90" y="130" width="420" height="300" fill="#FFFFFF" fill-opacity="0.72" stroke="#1E293B" stroke-width="4" rx="4"/>
            <!-- Floor slab -->
            <line x1="90" y1="280" x2="265" y2="280" stroke="#1E293B" stroke-width="5"/>
            <line x1="345" y1="280" x2="510" y2="280" stroke="#1E293B" stroke-width="5"/>
            <!-- Skylight / Atrium gap -->
            <rect x="265" y="116" width="80" height="22" fill="#BAE6FD" stroke="#0284C7" stroke-width="3" rx="4"/>
            <text x="340" y="60" text-anchor="start" font-size="16" font-weight="800" fill="#0369A1">GIẾNG TRỜI</text>
            <!-- Louver shading on West facade -->
            <g stroke="#B45309" stroke-width="4" stroke-linecap="round">
              <line x1="76" y1="168" x2="94" y2="178"/>
              <line x1="76" y1="194" x2="94" y2="204"/>
              <line x1="76" y1="220" x2="94" y2="230"/>
            </g>
            <text x="42" y="108" text-anchor="start" font-size="13" font-weight="700" fill="#B45309">Lam chắn nắng</text>
            <!-- Animated Sun Beam -->
            <polygon id="sunCone" points="270,136 340,136 420,425 210,425" fill="url(#sunG)"/>
            <!-- Animated Airflow Paths -->
            <path id="airPath1" d="M 55 375 C 150 375, 230 350, 290 270 C 312 225, 305 160, 305 78" fill="none" stroke="#0284C7" stroke-width="5" stroke-dasharray="14 10" stroke-linecap="round"/>
            <path id="airPath2" d="M 545 360 C 460 360, 385 330, 322 260 C 308 210, 305 155, 305 78" fill="none" stroke="#0EA5E9" stroke-width="4.5" stroke-dasharray="12 10" stroke-linecap="round"/>
            <g id="airParticles"></g>
            <!-- Telemetry badges -->
            <rect x="112" y="305" width="136" height="54" rx="10" fill="#FFFBEB" stroke="#D97706" stroke-width="2"/>
            <text x="180" y="328" text-anchor="middle" font-size="13" font-weight="700" fill="#92400E">MINH HỌA</text>
            <text id="tempDrop" x="180" y="350" text-anchor="middle" font-size="19" font-weight="800" fill="#B45309">Đối lưu khí</text>
          </svg>
        </div>`,
        `
        var p1 = document.getElementById('airPath1');
        var p2 = document.getElementById('airPath2');
        var sun = document.getElementById('sunCone');
        var particles = document.getElementById('airParticles');
        var tempDrop = document.getElementById('tempDrop');
        window.__seek = function(p) {
          p1.style.strokeDashoffset = String(-p * 260);
          p2.style.strokeDashoffset = String(-p * 240);
          sun.setAttribute('opacity', (0.25 + 0.65 * Math.sin(p * Math.PI * 0.8 + 0.2)).toFixed(2));
          tempDrop.textContent = 'Đối lưu khí';
          var html = '';
          for (var i = 0; i < 6; i++) {
            var t = (p * 1.4 + i / 6) % 1;
            var x = i % 2 === 0 ? (70 + t * 235) : (530 - t * 225);
            var y = 370 - Math.pow(t, 1.35) * 290;
            var col = t > 0.65 ? '#EA580C' : '#0284C7';
            html += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6" fill="' + col + '" opacity="0.9"/>';
          }
          particles.innerHTML = html;
        };`,
      ),
  },
  {
    id: 'h5-interior-moodboard',
    domain: 'Thiết kế Nội thất',
    nameVi: 'Moodboard 60–30–10 & Before–After Nội thất (H5 SVG)',
    descriptionVi: 'Tỷ lệ phối màu 60-30-10 động, bảng mẫu vật liệu (Gỗ, Mây, Đồng) và thanh trượt so sánh ánh sáng Trước–Sau.',
    accentColor: '#B45309',
    buildHtml: ({ title = 'Quy tắc Phối màu 60–30–10 Nội thất' } = {}) =>
      wrapH5Document(
        title,
        ``,
        `
        <div class="hdr">
          <span class="pill" style="background:#B45309;">Thiết kế Nội thất</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <svg viewBox="0 0 600 500">
            <!-- 60-30-10 Proportional Bar -->
            <text x="48" y="54" font-size="16" font-weight="800" fill="#1C1917">TỶ LỆ PHỐI MÀU CHUẨN KHÔNG GIAN</text>
            <rect x="48" y="68" width="504" height="58" rx="14" fill="#E7E5E4"/>
            <rect id="bar60" x="48" y="68" width="0" height="58" rx="14" fill="#F5EFE6" stroke="#A8A29E" stroke-width="2"/>
            <rect id="bar30" x="350" y="68" width="0" height="58" fill="#78350F"/>
            <rect id="bar10" x="501" y="68" width="0" height="58" rx="10" fill="#D97706"/>
            <text x="198" y="103" text-anchor="middle" font-size="17" font-weight="800" fill="#44403C">60% Nền ấm</text>
            <text x="425" y="103" text-anchor="middle" font-size="16" font-weight="800" fill="#FEF3C7">30% Gỗ</text>
            <text x="526" y="103" text-anchor="middle" font-size="14" font-weight="800" fill="#FFFFFF">10%</text>

            <!-- Material Swatch Cards -->
            <g id="swatches"></g>

            <!-- Before / After Lighting Comparison Box -->
            <text x="48" y="308" font-size="15" font-weight="800" fill="#1C1917">SO SÁNH TRƯỚC – SAU XỬ LÝ ÁNH SÁNG</text>
            <text x="48" y="490" font-size="13" font-weight="700" fill="#334155">TRƯỚC: Ánh sáng phẳng lạnh</text>
            <text x="552" y="490" text-anchor="end" font-size="13" font-weight="700" fill="#92400E">SAU: Ánh sáng ấm 3000K</text>
            <g clip-path="url(#roomClip)">
              <defs><clipPath id="roomClip"><rect x="48" y="322" width="504" height="145" rx="16"/></clipPath><clipPath id="beforeClip" clipPathUnits="userSpaceOnUse"><rect id="beforeMask" x="48" y="322" width="252" height="145"/></clipPath><clipPath id="afterClip" clipPathUnits="userSpaceOnUse"><rect id="afterMask" x="300" y="322" width="252" height="145"/></clipPath></defs>
              <!-- Before (Flat Cold Room) -->
              <g clip-path="url(#beforeClip)">
              <rect x="48" y="322" width="504" height="145" fill="#CBD5E1"/>
              <rect x="110" y="388" width="160" height="54" rx="8" fill="#94A3B8"/>
              </g>
              <!-- After (Warm Layered Lighting Room) -->
              <g id="afterClipGroup" clip-path="url(#afterClip)">
                <rect x="48" y="322" width="504" height="145" fill="#FEF3C7"/>
                <circle cx="430" cy="360" r="78" fill="#F59E0B" opacity="0.28"/>
                <rect x="330" y="384" width="175" height="58" rx="10" fill="#78350F"/>
                <rect x="348" y="366" width="138" height="22" rx="6" fill="#D97706"/>

              </g>
              <line id="sliderLine" x1="300" y1="322" x2="300" y2="467" stroke="#FFFFFF" stroke-width="5"/>
              <circle id="sliderKnob" cx="300" cy="395" r="16" fill="#B45309" stroke="#FFFFFF" stroke-width="3"/>
            </g>
          </svg>
        </div>`,
        `
        var bar60 = document.getElementById('bar60');
        var bar30 = document.getElementById('bar30');
        var bar10 = document.getElementById('bar10');
        var swatches = document.getElementById('swatches');
        var afterG = document.getElementById('afterClipGroup');
        var sliderLine = document.getElementById('sliderLine');
        var sliderKnob = document.getElementById('sliderKnob');
        var mats = [
          { x: 48, col: '#F5EFE6', border: '#A8A29E', title: 'Tường Kem Ấm', sub: '60% Chủ đạo' },
          { x: 222, col: '#78350F', border: '#451A03', title: 'Gỗ Óc Chó', sub: '30% Thứ cấp' },
          { x: 396, col: '#D97706', border: '#92400E', title: 'Đồng & Mây', sub: '10% Điểm nhấn' }
        ];
        window.__seek = function(p) {
          bar60.setAttribute('width', String(302 * Math.min(1, p * 2.2)));
          bar30.setAttribute('width', String(151 * Math.max(0, Math.min(1, p * 2.2 - 0.35))));
          bar10.setAttribute('width', String(51 * Math.max(0, Math.min(1, p * 2.2 - 0.7))));
          var sHtml = '';
          for (var i = 0; i < mats.length; i++) {
            var a = Math.max(0, Math.min(1, p * 3 - i * 0.45));
            var m = mats[i];
            var dy = (1 - a) * 20;
            sHtml += '<g opacity="' + a.toFixed(2) + '" transform="translate(0,' + dy.toFixed(1) + ')">';
            sHtml += '<rect x="' + m.x + '" y="152" width="156" height="122" rx="14" fill="#FFFFFF" stroke="#E7E5E4" stroke-width="2"/>';
            sHtml += '<rect x="' + (m.x + 14) + '" y="166" width="128" height="52" rx="10" fill="' + m.col + '" stroke="' + m.border + '" stroke-width="2"/>';
            sHtml += '<text x="' + (m.x + 78) + '" y="242" text-anchor="middle" font-size="15" font-weight="800" fill="#1C1917">' + m.title + '</text>';
            sHtml += '<text x="' + (m.x + 78) + '" y="262" text-anchor="middle" font-size="13" font-weight="600" fill="#78716C">' + m.sub + '</text>';
            sHtml += '</g>';
          }
          swatches.innerHTML = sHtml;
          var splitX = 110 + p * 380;
          document.getElementById('beforeMask').setAttribute('width', String(splitX - 48));
          document.getElementById('afterMask').setAttribute('x', String(splitX));
          document.getElementById('afterMask').setAttribute('width', String(552 - splitX));
          sliderLine.setAttribute('x1', splitX.toFixed(1));
          sliderLine.setAttribute('x2', splitX.toFixed(1));
          sliderKnob.setAttribute('cx', splitX.toFixed(1));
        };`,
      ),
  },
  {
    id: 'h5-tourism-route-map',
    domain: 'Du lịch & Khách sạn',
    nameVi: 'Bản đồ Lộ trình Tour & Điểm đến Động (H5 SVG)',
    descriptionVi: 'Tuyến hành trình nét đứt tự chạy qua các ghim di sản kèm thẻ thông tin điểm đến & khoảng cách.',
    accentColor: '#047857',
    buildHtml: ({ title = 'Lộ trình Khám phá Di sản Văn hóa' } = {}) =>
      wrapH5Document(
        title,
        ``,
        `
        <div class="hdr">
          <span class="pill" style="background:#047857;">Du lịch & Lữ hành</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <svg viewBox="0 0 600 500">
            <!-- Stylized Map Backdrop -->
            <rect x="34" y="34" width="532" height="432" rx="22" fill="#ECFDF5" stroke="#10B981" stroke-width="3"/>
            <path d="M 34 335 Q 190 295 320 355 T 566 320 L 566 466 L 34 466 Z" fill="#BAE6FD" opacity="0.65"/>
            <text x="480" y="445" font-size="14" font-weight="700" fill="#0369A1">Sông Hoài</text>
            <!-- Route Curve -->
            <path d="M 110 155 C 210 110, 260 240, 320 205 C 390 165, 430 270, 485 280" fill="none" stroke="#D1D5DB" stroke-width="7" stroke-linecap="round"/>
            <path id="routeLine" d="M 110 155 C 210 110, 260 240, 320 205 C 390 165, 430 270, 485 280" fill="none" stroke="#047857" stroke-width="7" stroke-linecap="round" stroke-dasharray="520" stroke-dashoffset="520"/>
            <g id="pins"></g>
            <circle id="traveler" cx="110" cy="155" r="10" fill="#F97316" stroke="#FFFFFF" stroke-width="3"/>
            <!-- Distance HUD -->
            <rect x="54" y="388" width="248" height="58" rx="14" fill="#FFFFFF" stroke="#047857" stroke-width="2.5"/>
            <text x="72" y="412" font-size="13" font-weight="700" fill="#065F46">HÀNH TRÌNH ĐI BỘ</text>
            <text id="distHud" x="72" y="435" font-size="19" font-weight="800" fill="#047857">Sơ đồ tuyến minh họa</text>
          </svg>
        </div>`,
        `
        var routeLine = document.getElementById('routeLine');
        var pinsG = document.getElementById('pins');
        var traveler = document.getElementById('traveler');
        var distHud = document.getElementById('distHud');
        var stops = [
          { x: 110, y: 155, name: '1. Chùa Cầu', sub: 'Biểu tượng 400 năm' },
          { x: 320, y: 205, name: '2. Nhà cổ Tấn Ký', sub: 'Giao thoa Việt–Nhật–Hoa' },
          { x: 485, y: 280, name: '3. Bến Sông Hoài', sub: 'Thả hoa đăng chiều tối' }
        ];
        window.__seek = function(p) {
          routeLine.setAttribute('stroke-dashoffset', String(Math.max(0, 520 * (1 - p))));
          var len = routeLine.getTotalLength ? routeLine.getTotalLength() : 520;
          if (routeLine.getPointAtLength) {
            var pt = routeLine.getPointAtLength(len * p);
            traveler.setAttribute('cx', pt.x.toFixed(1));
            traveler.setAttribute('cy', pt.y.toFixed(1));
          }
          distHud.textContent = 'Sơ đồ tuyến minh họa';
          var html = '';
          for (var i = 0; i < stops.length; i++) {
            var s = stops[i];
            var lit = p >= i * 0.42;
            html += '<circle cx="' + s.x + '" cy="' + s.y + '" r="' + (lit ? 14 : 9) + '" fill="' + (lit ? '#047857' : '#94A3B8') + '" stroke="#FFFFFF" stroke-width="3"/>';
            var bx = Math.max(46, Math.min(378, s.x - 86));
            var by = i === 2 ? 310 : s.y - 74;
            html += '<g opacity="' + (lit ? '1' : '0.4') + '">';
            html += '<rect x="' + bx + '" y="' + by + '" width="176" height="50" rx="10" fill="#FFFFFF" stroke="' + (lit ? '#047857' : '#CBD5E1') + '" stroke-width="2"/>';
            html += '<text x="' + (bx + 12) + '" y="' + (by + 21) + '" font-size="14" font-weight="800" fill="#064E3B">' + s.name + '</text>';
            html += '<text x="' + (bx + 12) + '" y="' + (by + 40) + '" font-size="12" font-weight="600" fill="#475569">' + s.sub + '</text>';
            html += '</g>';
          }
          pinsG.innerHTML = html;
        };`,
      ),
  },
  {
    id: 'h5-code-excel-stepper',
    domain: 'Tin học Đại cương',
    nameVi: 'Mô phỏng Chạy Hàm Excel / Code Từng Bước (H5 SVG)',
    descriptionVi: 'Con trỏ sáng quét từng hàng bảng tính minh hoạ hàm XLOOKUP / thuật toán tìm kiếm dữ liệu trực quan.',
    accentColor: '#1D4ED8',
    buildHtml: ({ title = 'Mô phỏng Hàm XLOOKUP trong Excel' } = {}) =>
      wrapH5Document(
        title,
        ``,
        `
        <div class="hdr">
          <span class="pill" style="background:#1D4ED8;">Tin học Đại cương</span>
          <div class="h-title">${escapeH5Text(title)}</div>
        </div>
        <div class="viz-wrap">
          <svg viewBox="0 0 600 500">
            <!-- Formula Bar -->
            <rect x="44" y="34" width="512" height="52" rx="12" fill="#0F172A" stroke="#38BDF8" stroke-width="2.5"/>
            <text x="64" y="66" font-size="16" font-weight="700" font-family="monospace" fill="#38BDF8">=XLOOKUP("SV03", A2:A5, C2:C5)</text>
            <!-- Spreadsheet Table -->
            <g id="sheetRows"></g>
            <!-- Result Card -->
            <rect x="44" y="382" width="512" height="76" rx="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="3"/>
            <text x="68" y="410" font-size="14" font-weight="700" fill="#1E40AF">KẾT QUẢ TRẢ VỀ TỰ ĐỘNG:</text>
            <text id="resultText" x="68" y="440" font-size="22" font-weight="800" fill="#1D4ED8">Đang dò tìm dòng...</text>
          </svg>
        </div>`,
        `
        var sheetG = document.getElementById('sheetRows');
        var resultText = document.getElementById('resultText');
        var rows = [
          { id: 'SV01', name: 'Nguyễn An', score: '8.2' },
          { id: 'SV02', name: 'Trần Bình', score: '7.5' },
          { id: 'SV03', name: 'Lê Minh Châu', score: '9.4' },
          { id: 'SV04', name: 'Phạm Dũng', score: '8.0' }
        ];
        window.__seek = function(p) {
          var step = Math.min(3, Math.floor(p * 3.6));
          var matched = step >= 2;
          var html = '<rect x="44" y="106" width="512" height="44" rx="8" fill="#1E293B"/>';
          html += '<text x="90" y="134" font-size="15" font-weight="800" fill="#F8FAFC">Mã SV (A)</text>';
          html += '<text x="270" y="134" font-size="15" font-weight="800" fill="#F8FAFC">Họ Tên (B)</text>';
          html += '<text x="470" y="134" font-size="15" font-weight="800" fill="#F8FAFC">Điểm (C)</text>';
          for (var i = 0; i < rows.length; i++) {
            var y = 158 + i * 52;
            var isCur = i === Math.min(2, step);
            var isTarget = i === 2 && matched;
            var bg = isTarget ? '#DCFCE7' : isCur ? '#FEF3C7' : '#FFFFFF';
            var bd = isTarget ? '#16A34A' : isCur ? '#D97706' : '#CBD5E1';
            html += '<rect x="44" y="' + y + '" width="512" height="44" rx="8" fill="' + bg + '" stroke="' + bd + '" stroke-width="' + (isTarget || isCur ? 3 : 1.5) + '"/>';
            html += '<text x="90" y="' + (y + 28) + '" font-size="16" font-weight="800" fill="#0F172A">' + rows[i].id + '</text>';
            html += '<text x="270" y="' + (y + 28) + '" font-size="16" font-weight="600" fill="#334155">' + rows[i].name + '</text>';
            html += '<text x="480" y="' + (y + 28) + '" font-size="18" font-weight="800" fill="' + (isTarget ? '#15803D' : '#1D4ED8') + '">' + rows[i].score + '</text>';
          }
          sheetG.innerHTML = html;
          resultText.textContent = matched
            ? 'Khớp SV03 (Lê Minh Châu) → Trả về: 9.4 điểm ✓'
            : 'Đang kiểm tra hàng ' + (step + 1) + ' (' + rows[step].id + ' ≠ SV03)...';
        };`,
      ),
  },
];
