// Reflective lake water, shimmering light path, underwater shadows, dock, angler, rod/line, bobber, and procedural 12-species fish art.

import {
  ANGLER_X, ANGLER_Y, CANVAS_HEIGHT, CANVAS_WIDTH, DEPTH_ZONES,
  DOCK_DECK_Y, DOCK_RIGHT_X, HORIZON_Y, LANTERN_X,
} from './config.js';
import { rgbCss } from './render-sky.js';

export function computeRodTip(cast, fight, elapsed) {
  const handX = ANGLER_X + 26, handY = ANGLER_Y - 46;
  let bend = 0.08 + Math.sin(elapsed * 1.8) * 0.02, whip = 0;
  if (cast.stage === 'charging') whip = -0.35 - cast.power * 0.45;
  else if (cast.rodWhip > 0) whip = cast.rodWhip * 0.48;
  if (fight && !fight.outcome) bend = 0.34 + fight.rodBend * 0.72 + Math.sin(fight.thrashPhase * 1.2) * 0.07;
  else if (cast.stage === 'biting') bend = 0.26 + Math.sin(elapsed * 22) * 0.06;

  const rodLen = 152, baseAngle = -0.66 + whip;
  return {
    handX, handY, bend,
    ctrlX: handX + Math.cos(baseAngle - 0.14) * (rodLen * 0.64),
    ctrlY: handY + Math.sin(baseAngle - 0.14) * (rodLen * 0.64) + bend * 14,
    x: handX + Math.cos(baseAngle) * rodLen + bend * 28,
    y: handY + Math.sin(baseAngle) * rodLen + bend * 68,
  };
}

export function renderLakeScene(ctx, state, skyInfo) {
  const { pal, celestial } = skyInfo;
  const { lake, weather, cast, fight, particles, selectedZoneId, elapsed, timeProgress, lanternTier, lineTier } = state;

  const isNight = timeProgress > 0.35 && timeProgress < 0.82;
  const waterGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, CANVAS_HEIGHT);
  waterGrad.addColorStop(0, rgbCss(pal.horiz, 0.88));
  waterGrad.addColorStop(0.16, rgbCss(pal.waterTop));
  waterGrad.addColorStop(0.56, rgbCss(pal.waterBot));
  waterGrad.addColorStop(1, isNight ? '#0a1632' : '#13163b');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, HORIZON_Y, CANVAS_WIDTH, CANVAS_HEIGHT - HORIZON_Y);

  if (weather.auroraStrength > 0.05) renderAuroraWaterReflection(ctx, elapsed, weather.auroraStrength);
  renderLakebedAndCaustics(ctx, celestial, elapsed, weather, timeProgress);
  renderLightPath(ctx, celestial, elapsed, weather);
  renderZoneIndicators(ctx, selectedZoneId, elapsed);
  renderDeepFishSilhouettes(ctx, elapsed, timeProgress, weather.auroraStrength, lanternTier.shadowGlow);
  renderFishShadows(ctx, lake.shadows, lanternTier.shadowGlow, elapsed);
  renderWaterRipples(ctx, lake, elapsed, weather, timeProgress);
  renderReedsAndLilies(ctx, lake, weather, elapsed);
  renderLanternWaterGlow(ctx, elapsed, lanternTier.level);

  const rodTip = computeRodTip(cast, fight, elapsed);
  renderDockAndAngler(ctx, elapsed, lanternTier.level, rodTip);

  let lineEnd = null;
  if (fight && !fight.outcome) {
    renderHookedFish(ctx, fight, elapsed);
    lineEnd = { x: fight.fishX - 18, y: fight.fishY - fight.breachHeight - 4, tension: fight.tension };
  } else if (cast.stage === 'flying' || cast.stage === 'waiting' || cast.stage === 'biting') {
    const bobOffset = cast.bobber.inWater ? Math.sin(cast.bobber.bobPhase) * 2.5 + cast.bobber.plunge * 9 : 0;
    const bx = cast.bobber.x, by = cast.bobber.y + bobOffset;
    renderBobber(ctx, bx, by, cast, elapsed);
    lineEnd = { x: bx, y: by - 6, tension: cast.stage === 'biting' ? 48 : 8 };
  }
  if (lineEnd) renderFishingLine(ctx, rodTip, lineEnd, lineTier.snapStart, fight && !fight.outcome, elapsed);
  renderWeatherEffects(ctx, weather, timeProgress);
  renderDroplets(ctx, particles.droplets);
  return rodTip;
}

function fillCircle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function fillEllipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

function strokeQuad(ctx, x1, y1, cx, cy, x2, y2, col, lw) {
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
}

function drawGlowEllipse(ctx, x, y, rx, ry, stops, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, Math.min(12, rx * 0.1), 0, 0, rx);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShimmerBar(ctx, cx, y, w, h, rgb, alpha, midScale = 0.9) {
  if (alpha <= 0.015) return;
  const g = ctx.createLinearGradient(cx - w * 0.5, y, cx + w * 0.5, y);
  g.addColorStop(0, `rgba(${rgb}, 0)`);
  g.addColorStop(0.28, `rgba(${rgb}, ${alpha.toFixed(3)})`);
  g.addColorStop(0.72, `rgba(${rgb}, ${(alpha * midScale).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function renderAuroraWaterReflection(ctx, elapsed, strength) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const s = Math.min(1, strength);

  // Broad feathered aurora color pools reflected across the lake surface
  const pools = [
    [460 + Math.sin(elapsed * 0.5) * 38, HORIZON_Y + 95, 340, 115, '64,255,204', 0.22],
    [830 + Math.cos(elapsed * 0.42) * 44, HORIZON_Y + 130, 370, 130, '116,226,255', 0.20],
    [640 + Math.sin(elapsed * 0.65 + 1.4) * 52, HORIZON_Y + 210, 390, 145, '206,98,255', 0.17],
  ];
  for (const [x, y, rx, ry, rgb, a] of pools) {
    drawGlowEllipse(ctx, x, y, rx, ry, [[0, `rgba(${rgb},${a})`], [1, `rgba(${rgb},0)`]], s);
  }

  // Undulating broken aurora wave ribbons shimmering across the water
  const cols = ['64,255,206', '104,232,255', '212,108,255'];
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const y = HORIZON_Y + 10 + Math.pow(t, 1.15) * (CANVAS_HEIGHT - HORIZON_Y - 56);
    const cx = 640 + Math.sin(elapsed * 0.85 + i * 0.55) * 90 + Math.cos(i * 1.7 + elapsed * 0.4) * 140;
    const w = 180 + (1 - t * 0.35) * 260 + Math.sin(elapsed * 1.4 + i) * 65;
    const alpha = s * (0.28 - t * 0.16) * (0.72 + 0.28 * Math.sin(elapsed * 2.1 + i * 0.9));
    drawShimmerBar(ctx, cx, y, w, 3.2 + t * 4.5, cols[i % 3], alpha);
  }
  ctx.restore();
}

function renderLakebedAndCaustics(ctx, celestial, elapsed, weather, timeProgress) {
  ctx.save();
  const isNight = timeProgress > 0.35 && timeProgress < 0.82;
  const isAurora = weather.auroraStrength > 0.25;
  const rimCol = isAurora ? 'rgba(92,248,214,0.26)' : isNight ? 'rgba(130,204,255,0.20)' : 'rgba(255,198,124,0.24)';

  // Foreground lakebed boulders with gentle top rim highlights
  const rocks = [
    [96, 678, 128, 44, '#181c45'], [268, 696, 102, 34, '#14193d'],
    [472, 706, 148, 42, '#161b42'], [642, 690, 94, 36, '#1c214e'],
    [794, 702, 136, 40, '#171c44'], [1018, 694, 126, 38, '#151a40'],
    [1210, 682, 118, 44, '#191e48'],
  ];
  for (const [x, y, rx, ry, col] of rocks) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(x + rx, CANVAS_HEIGHT);
    ctx.lineTo(x - rx, CANVAS_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 0.88, ry * 0.92, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Swaying underwater pondweed fronds rising from the lakebed
  const kelp = [[54, 112, 4], [318, 92, 4], [562, 106, 5], [716, 98, 4], [874, 86, 4], [1178, 116, 5]];
  const stemCols = isAurora ? ['rgba(40,146,134,0.42)', 'rgba(66,198,174,0.30)'] : ['rgba(42,108,114,0.40)', 'rgba(72,148,136,0.28)'];
  const leafCol = isAurora ? 'rgba(54,176,158,0.28)' : 'rgba(62,138,128,0.26)';
  ctx.lineCap = 'round';
  for (let c = 0; c < kelp.length; c++) {
    const [kx, kh, count] = kelp[c];
    for (let i = 0; i < count; i++) {
      const bx = kx + (i - (count - 1) * 0.5) * 14;
      const bh = kh * (0.72 + ((i * 37 + c * 17) % 10) * 0.042);
      const ph = c * 1.7 + i * 0.9;
      const s1 = Math.sin(elapsed * 1.35 + ph) * 12;
      const s2 = Math.sin(elapsed * 1.35 + ph + 1.1) * 18;
      ctx.strokeStyle = stemCols[i % 2];
      ctx.lineWidth = 4.2 - (i % 2) * 1.2;
      ctx.beginPath();
      ctx.moveTo(bx, CANVAS_HEIGHT + 4);
      ctx.bezierCurveTo(bx + s1 * 0.5, CANVAS_HEIGHT - bh * 0.36, bx - s1 * 0.4, CANVAS_HEIGHT - bh * 0.72, bx + s2, CANVAS_HEIGHT - bh);
      ctx.stroke();
      if (i % 2 === 0) {
        const lx = bx + s1 * 0.35, ly = CANVAS_HEIGHT - bh * 0.52;
        ctx.fillStyle = leafCol;
        ctx.beginPath();
        ctx.ellipse(lx + 7, ly, 8, 3.2, -0.45, 0, Math.PI * 2);
        ctx.ellipse(lx - 7, ly - 14, 7.5, 3, 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subsurface caustic light arcs & drifting aquatic sparkles
  ctx.globalCompositeOperation = 'screen';
  const cRgb = isAurora ? '86,255,218' : isNight ? '146,218,255' : '255,206,132';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) {
    const cx = 110 + ((i * 193 + Math.sin(elapsed * 0.6 + i) * 34) % 1080);
    const cy = 505 + (i % 5) * 34 + Math.cos(elapsed * 0.9 + i * 1.3) * 8;
    const rx = 44 + (i % 4) * 22 + Math.sin(elapsed * 1.7 + i) * 10;
    const boost = Math.max(0.45, 1.25 - Math.abs(cx - celestial.x) / 520);
    const a = (0.09 + 0.05 * Math.sin(elapsed * 2.2 + i * 1.7)) * boost * (1 - (i / 15) * 0.18);
    ctx.strokeStyle = `rgba(${cRgb},${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, 8 + (i % 3) * 3.5, Math.sin(i * 0.8) * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const u = (Math.sin(i * 91.7 + 14.3) * 43758.5453) % 1;
    const v = (Math.sin(i * 173.1 + 52.9) * 43758.5453) % 1;
    const x = 80 + (u < 0 ? u + 1 : u) * 1140 + Math.sin(elapsed * 1.2 + i) * 8;
    const y = 492 + ((((v < 0 ? v + 1 : v) * 185 - elapsed * (7 + (i % 4) * 2)) % 185) + 185) % 185;
    const tw = 0.4 + 0.6 * Math.sin(elapsed * 2.8 + i * 2.1);
    ctx.fillStyle = `rgba(${cRgb},${(0.28 * tw).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.3 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderLightPath(ctx, celestial, elapsed, weather) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const isMoon = celestial.kind === 'moon';
  const rgb = isMoon ? '176,238,255' : '255,224,134';
  const warmRgb = isMoon ? '118,224,255' : '255,168,92';
  const bottom = CANVAS_HEIGHT - 16;

  // Feathered horizon sheen + organic radial haze pools (no straight spotlight cone edges)
  drawGlowEllipse(ctx, celestial.x, HORIZON_Y + 22, 280, 67, [
    [0, `rgba(${rgb},${isMoon ? 0.34 : 0.56})`],
    [0.42, `rgba(${warmRgb},${isMoon ? 0.14 : 0.26})`],
    [1, `rgba(${warmRgb},0)`],
  ]);
  const hazes = [
    [HORIZON_Y + 76, 135, 48, isMoon ? 0.13 : 0.22],
    [HORIZON_Y + 165, 185, 74, isMoon ? 0.10 : 0.16],
    [HORIZON_Y + 275, 245, 96, isMoon ? 0.08 : 0.12],
    [HORIZON_Y + 370, 290, 92, isMoon ? 0.05 : 0.09],
  ];
  for (let h = 0; h < hazes.length; h++) {
    const [y, rx, ry, a] = hazes[h];
    drawGlowEllipse(ctx, celestial.x + Math.sin(elapsed * 0.7 + h * 1.4) * 14, y, rx, ry, [
      [0, `rgba(${rgb},${a})`],
      [0.55, `rgba(${warmRgb},${(a * 0.42).toFixed(3)})`],
      [1, `rgba(${warmRgb},0)`],
    ]);
  }

  // Shimmering broken horizontal water reflection bars & glints with soft bell dispersion
  const windy = 1 + weather.windPhase * 0.002;
  const rows = 42;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const y = HORIZON_Y + 5 + Math.pow(t, 1.24) * (bottom - HORIZON_Y - 5);
    const waveDrift = Math.sin(elapsed * 1.15 + i * 0.42) * (6 + t * 22);
    const spread = 32 + Math.pow(t, 0.9) * 235;
    for (let g = 0; g < 4 + (i % 4); g++) {
      const rnd = (n) => {
        const v = Math.sin((i + 1) * 12.9898 + (g + 1) * 78.233 + n) * 43758.5453;
        return v - Math.floor(v);
      };
      const bell = rnd(3) + rnd(4) - 1;
      const distNorm = Math.min(1, Math.abs(bell));
      const coreFade = Math.pow(1 - distNorm * 0.78, 1.5);
      const tw = 0.48 + 0.52 * Math.sin(elapsed * (1.5 + rnd(1) * 2.3) * windy + rnd(2) * 40 + i);
      const w = (16 + rnd(0) * (34 + t * 62)) * (1.15 - distNorm * 0.5);
      const a = (1 - t * 0.46) * coreFade * (isMoon ? 0.54 : 0.88) * (0.45 + 0.55 * tw * tw);
      drawShimmerBar(ctx, celestial.x + waveDrift + bell * spread, y, w, 1.6 + t * 3.1, distNorm > 0.45 ? warmRgb : rgb, a, 1.0);
    }
  }
  ctx.restore();
}

function renderZoneIndicators(ctx, selectedZoneId, elapsed) {
  const z = DEPTH_ZONES.find((item) => item.id === selectedZoneId);
  if (!z) return;
  ctx.save();
  const cx = (z.minX + z.maxX) * 0.5, cy = (z.waterYMin + z.waterYMax) * 0.5 + 16, halfW = (z.maxX - z.minX) * 0.5;
  drawGlowEllipse(ctx, cx, cy, halfW, 58, [[0, `${z.color}33`], [1, 'rgba(0,0,0,0)']]);
  ctx.strokeStyle = z.color;
  ctx.globalAlpha = 0.36 + Math.sin(elapsed * 3.2) * 0.04;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, halfW * 0.84, 42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawUnderwaterFishSilhouette(ctx, x, y, size, dir, swimPhase, bodyCol, rimCol, auraCol) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(Math.sin(swimPhase) * 0.05);
  const rx = size * 0.56, ry = size * 0.22, tail = Math.sin(swimPhase) * size * 0.14;
  if (auraCol) drawGlowEllipse(ctx, 0, 0, rx * 1.55, ry * 1.85, [[0, auraCol], [1, 'rgba(0,0,0,0)']]);

  ctx.fillStyle = bodyCol;
  ctx.beginPath();
  ctx.moveTo(-rx * 0.72, 0);
  ctx.quadraticCurveTo(-rx * 1.15, -ry * 1.05 + tail * 0.6, -rx * 1.46, -ry * 1.18 + tail);
  ctx.quadraticCurveTo(-rx * 1.16, tail * 0.4, -rx * 1.46, ry * 1.18 + tail);
  ctx.quadraticCurveTo(-rx * 1.15, ry * 1.05 + tail * 0.6, -rx * 0.72, 0);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(rx * 0.24, -ry * 0.76);
  ctx.quadraticCurveTo(-rx * 0.08, -ry * 1.62, -rx * 0.46, -ry * 0.72);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(rx, 0);
  ctx.bezierCurveTo(rx * 0.62, -ry * 1.08, -rx * 0.48, -ry * 0.96, -rx * 0.92, 0);
  ctx.bezierCurveTo(-rx * 0.48, ry * 0.96, rx * 0.62, ry * 1.08, rx, 0);
  ctx.fill();

  if (rimCol) strokeQuad(ctx, rx * 0.76, -ry * 0.26, rx * 0.08, -ry * 0.92, -rx * 0.62, -ry * 0.22, rimCol, Math.max(1.2, size * 0.036));
  ctx.restore();
}

function renderDeepFishSilhouettes(ctx, elapsed, timeProgress, auroraStrength, shadowGlow) {
  const isNight = timeProgress > 0.35 && timeProgress < 0.82;
  const isAurora = auroraStrength > 0.25;
  const pal = [
    isAurora ? ['64,255,214', '116,255,226'] : ['255,196,112', '255,214,142'],
    isAurora ? ['130,224,255', '156,238,255'] : ['255,176,104', '255,222,138'],
    isAurora ? ['202,118,255', '218,148,255'] : ['134,174,255', '178,208,255'],
    ['84,232,202', '134,255,224'],
    ['255,212,126', '255,232,164'],
  ];
  // [x0, y, speed, dir, size, depth, paletteIndex]
  const cruisers = [
    [210, 616, 15, 1, 54, 0.9, 0], [685, 604, 18, -1, 64, 0.95, 1], [1090, 626, 13, -1, 50, 0.88, 2],
    [410, 568, 22, 1, 40, 0.65, 3], [845, 556, 20, 1, 46, 0.72, 1], [1145, 542, 24, -1, 38, 0.6, 2],
    [270, 544, 28, 1, 22, 0.45, 4], [298, 556, 28, 1, 19, 0.45, 4], [256, 566, 28, 1, 20, 0.45, 4],
    [540, 638, 24, -1, 28, 0.55, 3],
  ];
  ctx.save();
  const span = CANVAS_WIDTH + 180;
  for (let i = 0; i < cruisers.length; i++) {
    const [x0, y0, spd, dir, size, depth, pi] = cruisers[i];
    const x = (((x0 + elapsed * spd * dir) % span) + span) % span - 90;
    const y = y0 + Math.sin(elapsed * 1.1 + i * 1.6) * 5;
    const a = (0.30 + (1 - depth) * 0.24 + shadowGlow * 0.14).toFixed(3);
    const bodyCol = isNight ? `rgba(10,22,54,${a})` : `rgba(22,18,56,${a})`;
    const [tRgb, rRgb] = pal[pi];
    drawUnderwaterFishSilhouette(ctx, x, y, size, dir, elapsed * 3.8 + i * 1.9, bodyCol, `rgba(${rRgb},0.38)`, `rgba(${tRgb},0.20)`);
  }
  ctx.restore();
}

function renderFishShadows(ctx, shadows, shadowGlow, elapsed) {
  ctx.save();
  for (const s of shadows) {
    const vis = Math.min(0.78, 0.28 + shadowGlow * 0.34 + s.curious * 0.16 + (s.legendary ? 0.12 : 0)).toFixed(3);
    const bodyCol = s.legendary ? `rgba(42,22,72,${vis})` : `rgba(10,20,48,${vis})`;
    const auraCol = s.legendary ? `rgba(255,206,78,${(0.26 + Math.sin(elapsed * 3) * 0.06).toFixed(3)})` : s.glowColor ? `${s.glowColor}38` : 'rgba(116,204,240,0.12)';
    const rimCol = s.legendary ? 'rgba(255,224,118,0.56)' : s.glowColor ? `${s.glowColor}88` : 'rgba(180,226,255,0.28)';
    drawUnderwaterFishSilhouette(ctx, s.x, s.y, s.size, s.vx >= 0 ? 1 : -1, s.swimPhase, bodyCol, rimCol, auraCol);
  }
  ctx.restore();
}

function renderWaterRipples(ctx, lake, elapsed, weather, timeProgress) {
  ctx.save();
  ctx.strokeStyle = `rgba(255,240,210,${timeProgress > 0.35 && timeProgress < 0.82 ? 0.13 : 0.22})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const y = HORIZON_Y + 26 + i * 18;
    const x = ((i * 197 + elapsed * (14 + weather.windPhase * 0.02)) % (CANVAS_WIDTH + 120)) - 60;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 34 + (i % 4) * 18, y);
  }
  ctx.stroke();

  ctx.globalCompositeOperation = 'screen';
  ctx.lineWidth = 1.3;
  for (const r of lake.ripples) {
    ctx.strokeStyle = r.color;
    for (const [sc, mult] of [[1, 0.55], [0.72, 0.25]]) {
      ctx.globalAlpha = r.alpha * mult;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.radius * sc, r.radius * sc * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function renderReedsAndLilies(ctx, lake, weather, elapsed) {
  ctx.save();
  // Lily pads in Shallows
  for (const pad of lake.lilies) {
    const bob = Math.sin(elapsed * 2 + pad.phase) * 1.6;
    ctx.save();
    ctx.translate(pad.x, pad.y + bob);
    ctx.fillStyle = '#1f6f58';
    ctx.beginPath();
    ctx.ellipse(0, 0, pad.rx, pad.ry, 0, pad.notch + 0.35, pad.notch + Math.PI * 2 - 0.15);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#50c994';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    if (pad.hasFlower) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        fillEllipse(ctx, Math.cos(a) * 4, -2 + Math.sin(a) * 2.5, 4.5, 2.2, '#ffd1e0', a);
      }
      fillCircle(ctx, 0, -2, 2.6, '#ffd84d');
    }
    ctx.restore();
  }

  // Swaying reeds
  const swayAmp = 4 + (weather.current === 'breeze' || weather.current === 'rain' ? 7 : 2.5);
  for (const reed of lake.reeds) {
    const sway = Math.sin(elapsed * 2.1 + reed.phase) * swayAmp;
    const tipX = reed.x + reed.lean * reed.height + sway, tipY = reed.y - reed.height;
    strokeQuad(ctx, reed.x, reed.y + 4, reed.x + sway * 0.4, reed.y - reed.height * 0.5, tipX, tipY, '#1b473f', 2.6);
    strokeQuad(ctx, reed.x + 1, reed.y + 2, reed.x + sway * 0.4 + 1, reed.y - reed.height * 0.5, tipX + 1, tipY, '#4f9c74', 1.1);
    if (reed.hasCattail) fillEllipse(ctx, tipX - sway * 0.08, tipY + 11, 3.4, 9, '#6b3b24', reed.lean * 0.5);
  }
  ctx.restore();
}

function renderLanternWaterGlow(ctx, elapsed, lanternLevel) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const flicker = 0.93 + Math.sin(elapsed * 7.5) * 0.07;
  const r = (150 + lanternLevel * 40) * flicker;
  drawGlowEllipse(ctx, LANTERN_X + 24, DOCK_DECK_Y + 76, r * 1.35, r * 0.73, [
    [0, 'rgba(255,212,108,0.52)'], [0.45, 'rgba(255,148,66,0.24)'], [1, 'rgba(255,118,40,0)'],
  ]);

  // Broken shimmering golden lantern reflections cascading down the foreground water
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const y = DOCK_DECK_Y + 26 + t * 172;
    const rx = LANTERN_X + 6 + Math.sin(elapsed * 2.2 + i * 0.85) * (8 + t * 14) + (i % 2 === 0 ? 12 : -16);
    const w = (42 + (1 - t * 0.3) * 95 + (i % 3) * 26) * flicker;
    const a = (0.46 - t * 0.34) * (0.72 + 0.28 * Math.sin(elapsed * 3.4 + i * 1.3));
    drawShimmerBar(ctx, rx, y, w, 2.2 + t * 2.4, '255,210,110', a, 0.85);
  }
  ctx.restore();
}

function renderDockAndAngler(ctx, elapsed, lanternLevel, rodTip) {
  ctx.save();
  // Dock pilings & deck planks
  for (const px of [38, 122, 208]) {
    ctx.fillStyle = 'rgba(14,10,22,0.42)';
    ctx.fillRect(px - 8, DOCK_DECK_Y + 24, 16, 130);
    ctx.fillStyle = '#3c251c';
    ctx.fillRect(px - 9, DOCK_DECK_Y - 12, 18, 126);
    ctx.fillStyle = '#633c2a';
    ctx.fillRect(px - 6, DOCK_DECK_Y - 12, 5, 122);
  }
  ctx.fillStyle = '#2d1a14';
  ctx.fillRect(0, DOCK_DECK_Y + 8, DOCK_RIGHT_X, 20);
  for (let x = 0; x < DOCK_RIGHT_X; x += 28) {
    ctx.fillStyle = x % 56 === 0 ? '#683f2b' : '#573322';
    ctx.fillRect(x, DOCK_DECK_Y - 6, 26, 16);
    ctx.fillStyle = '#99603e';
    ctx.fillRect(x, DOCK_DECK_Y - 6, 26, 3);
  }

  // Tackle crate & lantern post
  ctx.fillStyle = '#4e2e1d';
  ctx.fillRect(72, DOCK_DECK_Y - 34, 42, 28);
  ctx.strokeStyle = '#c48947';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, DOCK_DECK_Y - 34, 42, 28);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(88, DOCK_DECK_Y - 24, 10, 5);

  ctx.fillStyle = '#3b2419';
  ctx.fillRect(LANTERN_X - 24, DOCK_DECK_Y - 118, 10, 118);
  ctx.fillStyle = '#4f3021';
  ctx.fillRect(LANTERN_X - 24, DOCK_DECK_Y - 118, 32, 7);

  // Swinging brass lantern & warm halo
  ctx.save();
  ctx.translate(LANTERN_X + 2, DOCK_DECK_Y - 112);
  ctx.rotate(Math.sin(elapsed * 2.3) * 0.08);
  ctx.strokeStyle = '#d9a452';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 16);
  ctx.stroke();

  const glowR = (54 + lanternLevel * 18) * (0.94 + Math.sin(elapsed * 8.2) * 0.06);
  drawGlowEllipse(ctx, 0, 26, glowR, glowR, [
    [0, 'rgba(255,248,186,0.95)'], [0.32, 'rgba(255,186,72,0.56)'], [1, 'rgba(255,130,42,0)'],
  ]);
  ctx.fillStyle = '#2d1c16';
  ctx.fillRect(-9, 14, 18, 5);
  ctx.fillRect(-8, 34, 16, 5);
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(-6, 19, 12, 15);
  ctx.strokeStyle = '#d99a3e';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-7, 19, 14, 15);
  ctx.restore();

  // Angler silhouette with warm rim-light
  const ax = ANGLER_X, ay = ANGLER_Y;
  ctx.fillStyle = '#1b1d30';
  ctx.beginPath();
  ctx.roundRect(ax - 16, ay - 36, 13, 34, 4);
  ctx.roundRect(ax + 1, ay - 34, 13, 32, 4);
  ctx.fill();
  ctx.fillStyle = '#27304d';
  ctx.beginPath();
  ctx.moveTo(ax - 20, ay - 32);
  ctx.lineTo(ax - 14, ay - 76);
  ctx.lineTo(ax + 15, ay - 74);
  ctx.lineTo(ax + 20, ay - 32);
  ctx.fill();
  ctx.strokeStyle = '#ffb85c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(ax + 15, ay - 72);
  ctx.lineTo(ax + 19, ay - 34);
  ctx.stroke();

  ctx.strokeStyle = '#323f63';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax + 4, ay - 62);
  ctx.lineTo(rodTip.handX, rodTip.handY);
  ctx.stroke();

  fillCircle(ctx, ax + 2, ay - 86, 12, '#242538');
  fillEllipse(ctx, ax + 3, ay - 94, 24, 5.5, '#4a2b20', -0.06);
  ctx.fillStyle = '#633827';
  ctx.beginPath();
  ctx.roundRect(ax - 10, ay - 108, 24, 15, 6);
  ctx.fill();
  ctx.fillStyle = '#f5b841';
  ctx.fillRect(ax - 10, ay - 97, 24, 3);

  // Curved rod & brass reel
  strokeQuad(ctx, rodTip.handX - 10, rodTip.handY + 6, rodTip.ctrlX, rodTip.ctrlY, rodTip.x, rodTip.y, '#2b1b14', 5.5);
  strokeQuad(ctx, rodTip.handX - 6, rodTip.handY + 3, rodTip.ctrlX, rodTip.ctrlY - 1, rodTip.x, rodTip.y, '#f5c76e', 2.4);
  fillCircle(ctx, rodTip.handX + 8, rodTip.handY + 2, 6, '#f0b848');
  ctx.strokeStyle = '#5c3419';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function renderFishingLine(ctx, rodTip, lineEnd, snapStart, inFight, elapsed) {
  ctx.save();
  const tension = lineEnd.tension || 0;
  const nearSnap = inFight && tension >= snapStart - 6;
  const sag = inFight ? Math.max(2, (1 - tension / 100) * 32) : 28;
  const midX = (rodTip.x + lineEnd.x) * 0.5, midY = (rodTip.y + lineEnd.y) * 0.5 + sag;
  const glowCol = nearSnap ? `rgba(255,72,72,${(0.55 + Math.sin(elapsed * 22) * 0.25).toFixed(2)})` : 'rgba(255,236,168,0.38)';
  strokeQuad(ctx, rodTip.x, rodTip.y, midX, midY, lineEnd.x, lineEnd.y, glowCol, nearSnap ? 5.5 : 4.2);
  strokeQuad(ctx, rodTip.x, rodTip.y, midX, midY, lineEnd.x, lineEnd.y, nearSnap ? '#ff6457' : inFight ? '#fff4c4' : '#eef7ff', inFight ? 2.2 : 1.7);
  ctx.restore();
}

function renderBobber(ctx, x, y, cast, elapsed) {
  ctx.save();
  if (cast.stage === 'biting') {
    const pulse = 1 + Math.sin(elapsed * 20) * 0.22;
    ctx.strokeStyle = '#ffd84d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 28 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawGlowEllipse(ctx, x, y, 22, 22, [
    [0, cast.stage === 'biting' ? 'rgba(255,224,72,0.85)' : 'rgba(255,112,86,0.55)'],
    [1, 'rgba(255,100,70,0)'],
  ]);
  ctx.fillStyle = '#fff5dc';
  ctx.beginPath();
  ctx.arc(x, y + 2, 7.5, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#ff3f4b';
  ctx.beginPath();
  ctx.arc(x, y + 2, 7.5, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2d1219';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y + 2, 7.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#ffe97a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x, y - 15);
  ctx.stroke();
  fillCircle(ctx, x, y - 16, 3.2, '#fff8b8');
  ctx.restore();
}

function renderHookedFish(ctx, fight, elapsed) {
  const { species, fishX, fishY, breachHeight, behavior, thrashPhase, weightRatio } = fight;
  const sizeScale = 1.15 + species.rarity * 0.24 + weightRatio * 0.34;
  ctx.save();
  const ws = behavior === 'resting' ? 0.7 : 1.25;
  ctx.strokeStyle = 'rgba(255,250,232,0.78)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(fishX, fishY + 4, 42 * ws, 14 * ws, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (behavior === 'running' || behavior === 'diving') {
    const wakeCol = species.glowColor ? `${species.glowColor}aa` : 'rgba(220,248,255,0.65)';
    strokeQuad(ctx, fishX - 18, fishY + 2, fishX + 46, fishY - 14, fishX + 115, fishY - 24, wakeCol, 3.5);
    strokeQuad(ctx, fishX - 18, fishY + 4, fishX + 46, fishY + 20, fishX + 118, fishY + 28, wakeCol, 3.5);
  }

  if (breachHeight > 8) {
    fillEllipse(ctx, fishX, fishY + 6, 44 * sizeScale * 0.55, 11, 'rgba(10,18,42,0.35)');
    drawSpeciesFish(ctx, species, fishX, fishY - breachHeight, sizeScale * 1.12, -0.34 + Math.sin(thrashPhase * 0.4) * 0.14, elapsed, {
      facingLeft: true, thrash: Math.sin(thrashPhase) * 0.32, dramaticGlow: true,
    });
  } else {
    if (species.glowColor) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      drawGlowEllipse(ctx, fishX, fishY + 4, 136, 48, [
        [0, `${species.glowColor}66`], [0.55, `${species.glowColor}22`], [1, 'rgba(0,0,0,0)'],
      ]);
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = behavior === 'diving' ? 0.78 : 0.96;
    drawSpeciesFish(ctx, species, fishX, fishY + (behavior === 'diving' ? 12 : -5), sizeScale * 1.04, behavior === 'diving' ? 0.22 : -0.07, elapsed, {
      facingLeft: true, thrash: Math.sin(thrashPhase) * 0.26, dramaticGlow: true,
    });
    ctx.restore();
    for (let i = -2; i <= 2; i++) {
      fillEllipse(ctx, fishX + i * 20, fishY + 9 + Math.sin(elapsed * 12 + i) * 2, 16, 4.2, 'rgba(255,250,236,0.62)');
    }
  }
  ctx.restore();
}

export function drawSpeciesFish(ctx, species, x, y, scale = 1, angle = 0, time = 0, options = {}) {
  const { facingLeft = false, silhouette = false, thrash = 0, dramaticGlow = false } = options;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(facingLeft ? -scale : scale, scale);

  const dims = getShapeDimensions(species.shape);
  const { rx, ry } = dims;
  const tailWag = Math.sin(time * 9 + thrash * 8) * 7 + thrash * 16;

  if (!silhouette && (species.glowColor || dramaticGlow)) {
    const aura = species.glowColor || '#ffe285';
    drawGlowEllipse(ctx, 0, 0, rx * 1.5, ry * 1.5, [[0, `${aura}66`], [1, 'rgba(0,0,0,0)']]);
  }

  // Tail, dorsal, and ventral fins
  ctx.fillStyle = silhouette ? '#1c294d' : species.finColor;
  ctx.beginPath();
  ctx.moveTo(-rx * 0.78, 0);
  ctx.quadraticCurveTo(-rx * 1.12, -ry * 0.9 + tailWag * 0.5, -rx * 1.48, -ry * 0.98 + tailWag);
  ctx.quadraticCurveTo(-rx * 1.18, tailWag * 0.35, -rx * 1.48, ry * 0.98 + tailWag);
  ctx.quadraticCurveTo(-rx * 1.12, ry * 0.9 + tailWag * 0.5, -rx * 0.78, 0);
  ctx.fill();

  ctx.beginPath();
  if (species.shape === 'leviathan' || species.shape === 'ribbon') {
    ctx.moveTo(rx * 0.45, -ry * 0.72);
    ctx.quadraticCurveTo(0, -ry * 1.65, -rx * 0.85, -ry * 0.78);
    ctx.lineTo(-rx * 0.55, -ry * 0.36);
  } else {
    ctx.moveTo(rx * 0.32, -ry * 0.76);
    ctx.quadraticCurveTo(-rx * 0.06, -ry * 1.55, -rx * 0.48, -ry * 0.68);
  }
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-rx * 0.05, ry * 0.74);
  ctx.lineTo(-rx * 0.44, ry * 1.24);
  ctx.lineTo(-rx * 0.52, ry * 0.62);
  ctx.fill();

  // Main fish body silhouette
  ctx.beginPath();
  if (species.shape === 'ribbon') {
    ctx.moveTo(rx * 1.04, 0);
    ctx.bezierCurveTo(rx * 0.55, -ry * 1.1, -rx * 0.2, -ry * 0.45, -rx * 0.95, -ry * 0.5 + tailWag * 0.25);
    ctx.lineTo(-rx * 0.95, ry * 0.5 + tailWag * 0.25);
    ctx.bezierCurveTo(-rx * 0.2, ry * 0.95, rx * 0.55, ry * 1.1, rx * 1.04, 0);
  } else if (species.shape === 'sturgeon' || species.shape === 'torpedo') {
    ctx.moveTo(rx * 1.12, 2);
    ctx.quadraticCurveTo(rx * 0.32, -ry * 1.05, -rx * 0.92, -ry * 0.32);
    ctx.lineTo(-rx * 0.92, ry * 0.32);
    ctx.quadraticCurveTo(rx * 0.32, ry * 0.95, rx * 1.12, 2);
  } else {
    ctx.moveTo(rx, 0);
    ctx.bezierCurveTo(rx * 0.74, -ry * 1.12, -rx * 0.48, -ry * 1.05, -rx * 0.92, 0);
    ctx.bezierCurveTo(-rx * 0.48, ry * 1.05, rx * 0.74, ry * 1.12, rx, 0);
  }
  ctx.closePath();

  if (silhouette) {
    ctx.fillStyle = '#15203e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(130,178,255,0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
    return;
  }

  const bodyGrad = ctx.createLinearGradient(0, -ry, 0, ry);
  bodyGrad.addColorStop(0, species.bodyColor);
  bodyGrad.addColorStop(0.62, species.bodyColor);
  bodyGrad.addColorStop(1, species.bellyColor);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  renderFishPattern(ctx, species, dims);
  ctx.restore();

  ctx.strokeStyle = 'rgba(18,12,30,0.72)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  strokeQuad(ctx, rx * 0.58, -ry * 0.46, 0, -ry * 0.72, -rx * 0.52, -ry * 0.34, 'rgba(255,255,255,0.55)', 2);

  // Gill curve + pectoral fin
  ctx.strokeStyle = 'rgba(24,16,32,0.45)';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(rx * 0.42, 0, ry * 0.58, Math.PI * 0.65, Math.PI * 1.35);
  ctx.stroke();

  ctx.fillStyle = species.finColor;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.moveTo(rx * 0.25, ry * 0.22);
  ctx.quadraticCurveTo(rx * 0.02, ry * 0.92, -rx * 0.16, ry * 0.56);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (species.pattern === 'crown') {
    ctx.fillStyle = '#ffe56b';
    ctx.beginPath();
    ctx.moveTo(rx * 0.68, -ry * 0.62);
    ctx.lineTo(rx * 0.52, -ry * 1.24);
    ctx.lineTo(rx * 0.34, -ry * 0.82);
    ctx.lineTo(rx * 0.18, -ry * 1.32);
    ctx.lineTo(rx * 0.02, -ry * 0.80);
    ctx.fill();
  }

  if (species.whiskers) {
    const wc = species.glowColor || species.accentColor;
    strokeQuad(ctx, rx * 0.84, ry * 0.24, rx * 1.12, ry * 0.55, rx * 1.26, ry * 0.36, wc, 1.8);
    strokeQuad(ctx, rx * 0.78, ry * 0.34, rx * 1.0, ry * 0.82, rx * 1.18, ry * 0.74, wc, 1.8);
  }

  const eyeX = rx * 0.64, eyeY = -ry * 0.18;
  fillCircle(ctx, eyeX, eyeY, Math.max(3.6, ry * 0.22), species.glowColor ? '#fff7a8' : '#ffffff');
  fillCircle(ctx, eyeX + 1.1, eyeY, Math.max(2.0, ry * 0.12), '#121226');
  fillCircle(ctx, eyeX + 2.0, eyeY - 1.2, 1.1, '#ffffff');
  ctx.restore();
}

const SHAPE_DIMS = {
  deep: { rx: 40, ry: 22 }, plump: { rx: 42, ry: 21 }, torpedo: { rx: 50, ry: 15 },
  catfish: { rx: 46, ry: 18 }, ribbon: { rx: 54, ry: 13 }, sturgeon: { rx: 54, ry: 16 },
  leviathan: { rx: 56, ry: 23 },
};

function getShapeDimensions(shape) {
  return SHAPE_DIMS[shape] || { rx: 40, ry: 15 };
}

function renderFishPattern(ctx, species, dims) {
  ctx.fillStyle = species.accentColor;
  if (species.pattern === 'stripes') {
    ctx.globalAlpha = 0.48;
    for (let i = -3; i <= 2; i++) {
      ctx.beginPath();
      ctx.roundRect(i * 12 - 3, -dims.ry, 6, dims.ry * 1.45, 3);
      ctx.fill();
    }
  } else if (species.pattern === 'spots') {
    ctx.globalAlpha = 0.85;
    for (const [sx, sy, sr] of [[-16, -6, 6], [-2, 2, 7.5], [14, -7, 5.5], [-24, 4, 4.5], [4, -9, 4.5]]) {
      fillCircle(ctx, sx, sy, sr, species.accentColor);
    }
  } else if (species.pattern === 'scales' || species.pattern === 'scutes') {
    ctx.strokeStyle = species.accentColor;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.65;
    for (let x = -dims.rx * 0.65; x < dims.rx * 0.4; x += 11) {
      for (let y = -dims.ry * 0.45; y <= dims.ry * 0.3; y += 9) {
        ctx.beginPath();
        ctx.arc(x, y, 5, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
      }
    }
  } else if (species.pattern === 'glowband') {
    ctx.globalAlpha = 0.82;
    strokeQuad(ctx, -dims.rx * 0.85, 0, 0, -dims.ry * 0.45, dims.rx * 0.72, 0, species.accentColor, 4.5);
  } else if (species.pattern === 'crown') {
    ctx.globalAlpha = 0.72;
    fillEllipse(ctx, -4, -dims.ry * 0.62, dims.rx * 0.76, dims.ry * 0.48, species.accentColor);
    ctx.globalAlpha = 0.88;
    strokeQuad(ctx, -dims.rx * 0.78, 2, 0, -dims.ry * 0.28, dims.rx * 0.74, -2, '#fff394', 3);
  } else if (species.pattern === 'mottled') {
    ctx.globalAlpha = 0.35;
    for (let i = -2; i <= 2; i++) fillEllipse(ctx, i * 15, (i % 2) * 5 - 3, 9, 5, species.accentColor, 0.3);
  } else {
    ctx.globalAlpha = 0.55;
    ctx.fillRect(-dims.rx, -3, dims.rx * 2, 5);
  }
  ctx.globalAlpha = 1;
}

function renderWeatherEffects(ctx, weather, timeProgress) {
  ctx.save();
  if (weather.rainStrength > 0.04) {
    ctx.strokeStyle = `rgba(184,224,255,${(weather.rainStrength * 0.52).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of weather.raindrops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.24, d.y + d.len);
    }
    ctx.stroke();
  }
  if (weather.rainStrength < 0.5) {
    const flyAlpha = timeProgress > 0.85 ? 0.35 : 0.78;
    for (const f of weather.fireflies) {
      const pulse = 0.35 + 0.65 * Math.sin(f.phase * 2.2);
      fillCircle(ctx, f.x, f.y, f.size, `rgba(255,234,128,${(flyAlpha * pulse).toFixed(3)})`);
    }
  }
  ctx.restore();
}

function renderDroplets(ctx, droplets) {
  ctx.save();
  for (const p of droplets) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    if (p.sparkle) {
      ctx.fillStyle = p.color;
      const a = p.size * 1.5, b = p.size * 0.45;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - a);
      ctx.lineTo(p.x + b, p.y - b);
      ctx.lineTo(p.x + a, p.y);
      ctx.lineTo(p.x + b, p.y + b);
      ctx.lineTo(p.x, p.y + a);
      ctx.lineTo(p.x - b, p.y + b);
      ctx.lineTo(p.x - a, p.y);
      ctx.lineTo(p.x - b, p.y - b);
      ctx.fill();
    } else {
      fillCircle(ctx, p.x, p.y, p.size, p.color);
    }
  }
  ctx.restore();
}
