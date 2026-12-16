// Used by Studio, MP4 and the embedded offline Canvas player.
function drawPileGroup(ctx, width, height, beat, progress, theme) {
  const stage = beat.diagramStage ?? 2;
  const labels = beat.diagramLabels ?? ['Đáy tầng hầm', 'Vùng ứng suất', 'Móng ảo'];
  const anim = 1 - Math.pow(1 - Math.min(1, Math.max(0, progress * 1.5)), 3);
  const pulse = 1 + 0.04 * Math.sin(progress * Math.PI * 5);
  const minSide = Math.min(width, height);

  const datumY = height * 0.21;
  const soilY = height * 0.66;
  const marginX = width * 0.11;

  ctx.save();
  // Datum line ("Đáy tầng hầm")
  ctx.strokeStyle = theme.isDark ? '#94A3B8' : '#3F3B36';
  ctx.lineWidth = Math.max(2, minSide * 0.003);
  ctx.beginPath();
  ctx.moveTo(marginX, datumY);
  ctx.lineTo(width - marginX, datumY);
  ctx.stroke();

  ctx.font = `600 ${Math.round(minSide * (height > width ? 0.043 : 0.031))}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  ctx.textAlign = 'left';
  ctx.fillText(labels[0] || 'Đáy tầng hầm', marginX + 6, datumY - 12, width - 2 * marginX);

  // Soft sage-green soil layer (deflects downward smoothly at stage >= 2!)
  const deflection =
    stage >= 3
      ? height * 0.052 * anim
      : stage === 2
        ? height * 0.018 * anim
        : 0;
  ctx.beginPath();
  ctx.moveTo(marginX, soilY);
  ctx.bezierCurveTo(
    width * 0.34,
    soilY,
    width * 0.4,
    soilY + deflection,
    width * 0.5,
    soilY + deflection,
  );
  ctx.bezierCurveTo(
    width * 0.6,
    soilY + deflection,
    width * 0.66,
    soilY,
    width - marginX,
    soilY,
  );
  ctx.lineTo(width - marginX, height * 0.88);
  ctx.lineTo(marginX, height * 0.88);
  ctx.closePath();
  ctx.fillStyle = 'rgba(155, 169, 152, 0.38)';
  ctx.fill();

  ctx.strokeStyle = theme.isDark ? '#AEC3A9' : '#526050';
  ctx.lineWidth = Math.max(2, minSide * 0.003);
  ctx.beginPath();
  ctx.moveTo(marginX, soilY);
  ctx.bezierCurveTo(
    width * 0.34,
    soilY,
    width * 0.4,
    soilY + deflection,
    width * 0.5,
    soilY + deflection,
  );
  ctx.bezierCurveTo(
    width * 0.6,
    soilY + deflection,
    width * 0.66,
    soilY,
    width - marginX,
    soilY,
  );
  ctx.stroke();

  // Single pile (stage 0-1) vs 4-pile group (stage 2-3)
  const pileTopY = height * 0.36;
  const pileH = height * 0.255;
  const pileW = minSide * 0.055;
  const pileCenters =
    stage <= 1
      ? [width * 0.5]
      : [width * 0.33, width * 0.443, width * 0.556, width * 0.67];

  // Concentric breathing stress bulbs ("củ hành áp lực")
  const bulbRxBase = minSide * (stage <= 1 ? 0.13 : 0.115) * (0.68 + 0.32 * anim) * pulse;
  const bulbRyBase = height * (stage <= 1 ? 0.105 : 0.088) * (0.68 + 0.32 * anim) * pulse;
  const isOverlapping = stage >= 2;
  const isCritical = stage >= 3;

  for (const cx of pileCenters) {
    const cy = pileTopY + pileH * 0.84;
    for (let ring = 3; ring >= 1; ring -= 1) {
      const s = 0.45 + ring * 0.28;
      ctx.beginPath();
      ctx.ellipse(cx, cy, bulbRxBase * s, bulbRyBase * s, 0, 0, Math.PI * 2);
      if (isCritical) {
        ctx.fillStyle =
          ring === 3
            ? 'rgba(239, 68, 68, 0.22)'
            : ring === 2
              ? 'rgba(220, 38, 38, 0.28)'
              : 'rgba(185, 28, 28, 0.36)';
      } else if (isOverlapping) {
        ctx.fillStyle =
          ring === 3
            ? 'rgba(245, 158, 11, 0.22)'
            : ring === 2
              ? 'rgba(234, 88, 12, 0.28)'
              : 'rgba(194, 65, 12, 0.34)';
      } else {
        ctx.fillStyle =
          ring === 3
            ? 'rgba(250, 204, 21, 0.24)'
            : ring === 2
              ? 'rgba(245, 158, 11, 0.28)'
              : 'rgba(217, 119, 6, 0.34)';
      }
      ctx.fill();
    }
  }

  // Pile cap
  if (stage >= 2) {
    const capLeft = pileCenters[0] - pileW * 0.85;
    const capRight = pileCenters[pileCenters.length - 1] + pileW * 0.85;
    const capH = height * 0.042;
    ctx.fillStyle = theme.isDark ? '#A1AEAC' : '#2A2D2A';
    ctx.fillRect(capLeft, pileTopY - capH * 0.78, capRight - capLeft, capH);
  }

  // Charcoal concrete piles
  ctx.fillStyle = theme.isDark ? '#CED6D5' : '#2F3330';
  for (const cx of pileCenters) {
    ctx.fillRect(cx - pileW / 2, pileTopY, pileW, pileH);
  }

  // Animated downward load indicator arrow at top center
  const bob = Math.sin(progress * Math.PI * 6) * 5;
  const loadY1 = datumY + height * 0.025 + bob;
  const loadY2 = datumY + height * 0.08 + bob;
  ctx.strokeStyle = '#B91C1C';
  ctx.fillStyle = '#B91C1C';
  ctx.lineWidth = Math.max(3, minSide * 0.005);
  ctx.beginPath();
  ctx.moveTo(width * 0.5, loadY1);
  ctx.lineTo(width * 0.5, loadY2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width * 0.5, loadY2 + 8);
  ctx.lineTo(width * 0.5 - 8, loadY2 - 4);
  ctx.lineTo(width * 0.5 + 8, loadY2 - 4);
  ctx.closePath();
  ctx.fill();

  ctx.font = `600 ${Math.max(14, Math.round(minSide * (height > width ? 0.044 : 0.032)))}px system-ui, sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  ctx.textAlign = 'center';
  ctx.fillText('Biến dạng phóng đại để minh họa', width / 2, height * 0.79, width * 0.9);
  ctx.restore();
}

if (typeof module !== "undefined") module.exports = drawPileGroup;
